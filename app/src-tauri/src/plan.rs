use std::collections::{BTreeMap, BTreeSet};

use serde::Serialize;
use serde_json::Value;

#[derive(Debug, Serialize)]
pub struct Limits {
    pub dock: usize,
    pub page: usize,
    pub folder_page: usize,
    pub pages: usize,
}

impl Limits {
    pub fn from_metrics(metrics: &Value) -> Self {
        let pick = |key: &str, fallback: usize| {
            metrics
                .get(key)
                .and_then(Value::as_f64)
                .filter(|value| *value > 0.0)
                .map(|value| value.round() as usize)
                .unwrap_or(fallback)
        };

        Limits {
            dock: pick("homeScreenIconDockMaxCount", 4),
            page: pick("homeScreenIconRows", 6) * pick("homeScreenIconColumns", 4),
            folder_page: pick("homeScreenIconFolderRows", 3)
                * pick("homeScreenIconFolderColumns", 3),
            pages: pick("homeScreenIconMaxPages", 15),
        }
    }
}

#[derive(Debug, Default, Serialize)]
pub struct Report {
    pub ok: bool,
    pub missing: Vec<String>,
    pub unknown: Vec<String>,
    pub duplicated: Vec<String>,
    pub issues: Vec<String>,
}

fn is_folder(item: &Value) -> bool {
    item.get("iconLists").is_some()
}

fn key_of(app: &Value) -> Option<&str> {
    app.get("bundleIdentifier")
        .or_else(|| app.get("displayIdentifier"))
        .and_then(Value::as_str)
}

fn pages_of(state: &Value) -> impl Iterator<Item = &Vec<Value>> {
    state
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_array)
}

fn folder_pages(folder: &Value) -> impl Iterator<Item = &Vec<Value>> {
    folder
        .get("iconLists")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(Value::as_array)
}

fn apps(state: &Value) -> Vec<&Value> {
    let mut found = Vec::new();
    for item in pages_of(state).flatten() {
        if is_folder(item) {
            found.extend(folder_pages(item).flatten());
        } else {
            found.push(item);
        }
    }
    found
}

pub fn keys(state: &Value) -> Vec<String> {
    apps(state)
        .into_iter()
        .filter_map(key_of)
        .map(str::to_owned)
        .collect()
}

fn keeps_every_app(written: &Value, settled: &Value) -> bool {
    let settled: BTreeSet<String> = keys(settled).into_iter().collect();
    keys(written).iter().all(|key| settled.contains(key))
}

#[derive(Debug, PartialEq, Eq)]
pub enum Readback {
    Exact,
    Unchanged,
    Adjusted,
    MissingApps,
}

fn same_layout(left: &Value, right: &Value) -> bool {
    if let (Value::Array(a), Value::Array(b)) = (left, right) {
        return a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same_layout(a, b));
    }
    match (left.get("iconLists"), right.get("iconLists")) {
        (Some(a), Some(b)) => {
            left.get("displayName") == right.get("displayName") && same_layout(a, b)
        }
        (None, None) if key_of(left).is_some() => key_of(left) == key_of(right),
        _ => left == right,
    }
}

pub fn readback(before: &Value, planned: &Value, settled: &Value) -> Readback {
    if !keeps_every_app(planned, settled) {
        Readback::MissingApps
    } else if same_layout(planned, settled) {
        Readback::Exact
    } else if same_layout(before, settled) {
        Readback::Unchanged
    } else {
        Readback::Adjusted
    }
}

pub fn check(plan: &Value, inventory: &Value, limits: &Limits) -> Report {
    let mut report = Report::default();
    if !plan.is_array() {
        report.issues.push("the plan is not a list of pages".into());
        return report;
    }

    check_placement(&mut report, plan, inventory);
    check_pages(&mut report, plan, limits);
    check_folders(&mut report, plan, limits);

    report.ok = report.issues.is_empty();
    report
}

pub fn ensure_valid(plan: &Value, inventory: &Value, limits: &Limits) -> Result<(), String> {
    let report = check(plan, inventory, limits);
    if report.ok {
        return Ok(());
    }
    Err(format!(
        "the layout was not written: {}. Read from iPhone again and retry.",
        report.issues.join("; ")
    ))
}

pub fn restorable(backup: &Value, inventory: &Value, limits: &Limits) -> Result<Value, String> {
    if !backup.is_array() {
        return Err("the backup is not a list of pages".into());
    }

    let mut report = Report::default();
    check_placement(&mut report, backup, inventory);

    let mut problems = Vec::new();
    if !report.unknown.is_empty() {
        problems.push(format!(
            "it holds apps the phone does not have: {}",
            report.unknown.join(", ")
        ));
    }
    if !report.duplicated.is_empty() {
        problems.push(format!(
            "it places apps more than once: {}",
            report.duplicated.join(", ")
        ));
    }
    if !problems.is_empty() {
        return Err(format!(
            "the backup was not restored: {}",
            problems.join("; ")
        ));
    }

    let missing: BTreeSet<&str> = report.missing.iter().map(String::as_str).collect();
    let added: Vec<Value> = apps(inventory)
        .into_iter()
        .filter(|app| key_of(app).is_some_and(|key| missing.contains(key)))
        .cloned()
        .collect();

    let mut layout = backup.clone();
    if let Some(pages) = layout.as_array_mut() {
        pages.extend(
            added
                .chunks(limits.page.max(1))
                .map(|chunk| Value::Array(chunk.to_vec())),
        );
    }
    Ok(layout)
}

fn check_placement(report: &mut Report, plan: &Value, inventory: &Value) {
    let mut placed: BTreeMap<String, usize> = BTreeMap::new();
    for key in keys(plan) {
        *placed.entry(key).or_default() += 1;
    }
    let installed: BTreeSet<String> = keys(inventory).into_iter().collect();

    for (key, count) in &placed {
        if *count > 1 {
            report.duplicated.push(key.clone());
            report.issues.push(format!("{key} is placed {count} times"));
        }
        if !installed.contains(key) {
            report.unknown.push(key.clone());
            report.issues.push(format!(
                "{key} is in the plan but not installed on the phone"
            ));
        }
    }
    for key in installed.iter().filter(|key| !placed.contains_key(*key)) {
        report.missing.push(key.clone());
        report
            .issues
            .push(format!("{key} is on the phone but not in the plan"));
    }
}

fn overflow(report: &mut Report, what: String, holds: usize, takes: usize) {
    if holds > takes {
        report.issues.push(format!(
            "{what} holds {holds} items, the phone takes {takes}"
        ));
    }
}

fn check_pages(report: &mut Report, plan: &Value, limits: &Limits) {
    let mut pages = pages_of(plan);
    if let Some(dock) = pages.next() {
        overflow(report, "the dock".into(), dock.len(), limits.dock);
    }

    let pages: Vec<&Vec<Value>> = pages.collect();
    if pages.len() > limits.pages {
        report.issues.push(format!(
            "the layout has {} pages, the phone takes {}",
            pages.len(),
            limits.pages
        ));
    }
    for (index, page) in pages.iter().enumerate() {
        overflow(
            report,
            format!("page {}", index + 1),
            page.len(),
            limits.page,
        );
    }
}

fn check_folders(report: &mut Report, plan: &Value, limits: &Limits) {
    for folder in pages_of(plan).flatten().filter(|item| is_folder(item)) {
        let name = folder
            .get("displayName")
            .and_then(Value::as_str)
            .unwrap_or("a folder");
        if folder_pages(folder).all(Vec::is_empty) {
            report.issues.push(format!("folder '{name}' is empty"));
        }
        for (index, page) in folder_pages(folder).enumerate() {
            overflow(
                report,
                format!("folder '{name}' page {}", index + 1),
                page.len(),
                limits.folder_page,
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{json, Value};

    use super::{check, ensure_valid, keys, readback, restorable, Limits, Readback};

    fn fixture() -> Value {
        fixture_named("sorted-one-page-a.json")
    }

    fn limits() -> Limits {
        Limits::from_metrics(&Value::Null)
    }

    fn fixture_named(name: &str) -> Value {
        let path = format!(
            "{}/../../reference/fixtures/{name}",
            env!("CARGO_MANIFEST_DIR")
        );
        serde_json::from_str(&std::fs::read_to_string(path).expect("fixture")).expect("json")
    }

    fn app(key: &str) -> Value {
        json!({ "bundleIdentifier": key, "displayIdentifier": key })
    }

    #[test]
    fn a_real_layout_passes_against_itself() {
        let state = fixture();
        let report = check(&state, &state, &limits());
        assert!(report.ok, "{:?}", report.issues);
        assert!(!keys(&state).is_empty());
    }

    #[test]
    fn the_limits_match_the_shared_vectors() {
        let vectors = fixture_named("grid-limits.vectors.json");
        for vector in vectors.as_array().expect("a list of vectors") {
            let got = Limits::from_metrics(&vector["metrics"]);
            let expected = &vector["limits"];
            let name = &vector["name"];
            assert_eq!(json!(got.dock), expected["dock"], "{name}");
            assert_eq!(json!(got.page), expected["page"], "{name}");
            assert_eq!(json!(got.folder_page), expected["folderPage"], "{name}");
            assert_eq!(json!(got.pages), expected["pages"], "{name}");
        }
    }

    #[test]
    fn the_plan_the_typescript_planner_makes_passes() {
        let inventory = fixture_named("sorted-two-pages.json");
        let planned = fixture_named("planned-from-sorted-two-pages.json");
        let report = check(&planned, &inventory, &limits());
        assert!(report.ok, "{:?}", report.issues);
    }

    #[test]
    fn folders_are_opened_up() {
        let state = json!([
            [app("a")],
            [app("b"), { "displayName": "F", "listType": "folder", "iconLists": [[app("c")], [app("d")]] }]
        ]);
        assert_eq!(keys(&state), ["a", "b", "c", "d"]);
    }

    #[test]
    fn a_lost_or_doubled_app_is_refused() {
        let phone = json!([[app("a")], [app("b"), app("c")]]);
        let plan = json!([[app("a")], [app("b"), app("b"), app("x")]]);
        let report = check(&plan, &phone, &limits());
        assert!(!report.ok);
        assert_eq!(report.missing, ["c"]);
        assert_eq!(report.duplicated, ["b"]);
        assert_eq!(report.unknown, ["x"]);
    }

    #[test]
    fn the_grid_comes_from_the_phone() {
        let metrics = json!({ "homeScreenIconRows": 2.0, "homeScreenIconColumns": 2.0, "homeScreenIconDockMaxCount": 1.0 });
        let phone = json!([
            [app("a"), app("b")],
            [app("c"), app("d"), app("e"), app("f"), app("g")]
        ]);
        let report = check(&phone, &phone, &Limits::from_metrics(&metrics));
        assert!(!report.ok);
        assert_eq!(report.issues.len(), 2);
    }

    #[test]
    fn only_lost_apps_need_a_rollback() {
        let written = json!([[app("a")], [app("b"), app("c")]]);
        let reordered = json!([[app("a")], [app("c")], [app("b")]]);
        let library_apps_returned = json!([[app("a")], [app("b"), app("c")], [app("d")]]);
        let before = json!([[app("b")], [app("a"), app("c")]]);
        assert_eq!(readback(&before, &written, &reordered), Readback::Adjusted);
        assert_eq!(
            readback(&before, &written, &library_apps_returned),
            Readback::Adjusted
        );
        let missing = json!([[app("a")], [app("b")]]);
        assert_eq!(readback(&before, &written, &missing), Readback::MissingApps);
    }

    #[test]
    fn the_old_layout_is_only_a_success_if_it_was_requested() {
        let before = json!([[app("a")], [app("b"), app("c")]]);
        let mut settled = before.clone();
        settled[1][0]["iconModDate"] = json!("later");
        assert_eq!(readback(&before, &before, &settled), Readback::Exact);
        for plan in [
            json!([[], [app("a"), app("b"), app("c")]]),
            json!([[app("a")], [app("c"), app("b")]]),
            json!([[app("a")], [app("b")], [app("c")]]),
            json!([[app("a")], [{ "displayName": "Work", "iconLists": [[app("b"), app("c")]] }]]),
        ] {
            assert_eq!(readback(&before, &plan, &settled), Readback::Unchanged);
            assert_eq!(readback(&before, &plan, &plan), Readback::Exact);
        }
    }

    #[test]
    fn folder_names_and_inner_pages_count_as_changes() {
        let folder =
            |name: &str, pages: Value| json!([[], [{ "displayName": name, "iconLists": pages }]]);
        let before = folder("Work", json!([[app("a"), app("b")]]));
        let renamed = folder("Tools", json!([[app("a"), app("b")]]));
        let split = folder("Work", json!([[app("a")], [app("b")]]));
        let reversed = folder("Work", json!([[app("b"), app("a")]]));
        assert_eq!(readback(&before, &renamed, &before), Readback::Unchanged);
        assert_eq!(readback(&before, &split, &before), Readback::Unchanged);
        assert_eq!(readback(&before, &reversed, &before), Readback::Unchanged);
    }

    #[test]
    fn the_window_cannot_write_a_plan_that_loses_an_app() {
        let phone = json!([[app("a")], [app("b"), app("c")]]);
        let refused = ensure_valid(&json!([[app("a")], [app("b")]]), &phone, &limits());
        assert!(refused
            .unwrap_err()
            .contains("c is on the phone but not in the plan"));
        assert!(ensure_valid(&phone, &phone, &limits()).is_ok());
    }

    #[test]
    fn a_backup_with_an_app_the_phone_lacks_is_refused() {
        let phone = json!([[app("a")], [app("b")]]);
        let refused = restorable(
            &json!([[app("a")], [app("b"), app("x")]]),
            &phone,
            &limits(),
        );
        assert!(refused.unwrap_err().contains("does not have: x"));
    }

    #[test]
    fn a_backup_that_places_an_app_twice_is_refused() {
        let phone = json!([[app("a")], [app("b")]]);
        let refused = restorable(
            &json!([[app("a")], [app("b"), app("a")]]),
            &phone,
            &limits(),
        );
        assert!(refused.unwrap_err().contains("more than once: a"));
    }

    #[test]
    fn apps_installed_since_the_backup_go_on_new_pages() {
        let metrics = json!({ "homeScreenIconRows": 1.0, "homeScreenIconColumns": 2.0 });
        let phone = json!([
            [app("a")],
            [app("b"), app("c")],
            [app("d"), app("e"), app("f")]
        ]);
        let backup = json!([[app("a")], [app("b")]]);
        let layout = restorable(&backup, &phone, &Limits::from_metrics(&metrics)).unwrap();
        assert_eq!(
            layout,
            json!([
                [app("a")],
                [app("b")],
                [app("c"), app("d")],
                [app("e"), app("f")]
            ])
        );
        assert!(check(&layout, &phone, &Limits::from_metrics(&metrics))
            .missing
            .is_empty());
    }
}
