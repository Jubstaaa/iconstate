//! What the command line checks before it lets a layout near the phone.
//!
//! The window and the command line both go through this one validator: the
//! window's `apply_layout` command checks the plan here before anything reaches
//! the phone, so there is no second copy of the rules in TypeScript.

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
    /// The grid SpringBoard reports, with fallbacks for what it leaves out.
    /// `reference/fixtures/grid-limits.vectors.json` pins the numbers for both
    /// this and `app/src/lib/limits.ts`, which derives the same counts for drawing.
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

/// Bundle identifier first; a few system icons only carry a display identifier.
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

/// Every app in the layout, in order, folders opened up.
pub fn keys(state: &Value) -> Vec<String> {
    let mut found = Vec::new();
    for item in pages_of(state).flatten() {
        if is_folder(item) {
            for app in folder_pages(item).flatten() {
                found.extend(key_of(app).map(str::to_owned));
            }
        } else {
            found.extend(key_of(item).map(str::to_owned));
        }
    }
    found
}

/// Whether every app that was written is still on the home screen. More is fine:
/// iOS puts apps that only lived in the App Library back on a new page.
pub fn keeps_every_app(written: &Value, settled: &Value) -> bool {
    let settled: BTreeSet<String> = keys(settled).into_iter().collect();
    keys(written).iter().all(|key| settled.contains(key))
}

/// A plan passes when it places every installed app exactly once and fits the grid.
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

/// The window's way in: a plan that fails the check never reaches the phone.
/// The command line reports the same check as JSON instead, so it calls
/// `check` itself.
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

    use super::{check, ensure_valid, keeps_every_app, keys, Limits};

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
    fn the_read_back_only_minds_lost_apps() {
        let written = json!([[app("a")], [app("b"), app("c")]]);
        let reordered = json!([[app("a")], [app("c")], [app("b")]]);
        let library_apps_returned = json!([[app("a")], [app("b"), app("c")], [app("d")]]);
        assert!(keeps_every_app(&written, &reordered));
        assert!(keeps_every_app(&written, &library_apps_returned));
        assert!(!keeps_every_app(&written, &json!([[app("a")], [app("b")]])));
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
}
