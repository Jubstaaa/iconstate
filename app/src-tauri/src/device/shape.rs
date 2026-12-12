use std::collections::HashMap;

use base64::Engine as _;

use super::Result;

pub struct Layout {
    pub raw: plist::Value,
    pub view: serde_json::Value,
}

impl Layout {
    pub(super) fn from_raw(raw: plist::Value) -> Self {
        let view = to_json(&raw);
        Layout { raw, view }
    }
}

pub(super) fn to_json(value: &plist::Value) -> serde_json::Value {
    match value {
        plist::Value::String(text) => serde_json::Value::String(text.clone()),
        plist::Value::Boolean(flag) => serde_json::Value::Bool(*flag),
        plist::Value::Integer(number) => number
            .as_signed()
            .map(serde_json::Value::from)
            .or_else(|| number.as_unsigned().map(serde_json::Value::from))
            .unwrap_or(serde_json::Value::Null),
        plist::Value::Real(number) => serde_json::Number::from_f64(*number)
            .map(serde_json::Value::Number)
            .unwrap_or(serde_json::Value::Null),
        plist::Value::Data(bytes) => {
            serde_json::Value::String(base64::engine::general_purpose::STANDARD.encode(bytes))
        }
        plist::Value::Date(date) => serde_json::Value::String(date.to_xml_format()),
        plist::Value::Uid(uid) => serde_json::Value::from(uid.get()),
        plist::Value::Array(items) => serde_json::Value::Array(items.iter().map(to_json).collect()),
        plist::Value::Dictionary(map) => serde_json::Value::Object(
            map.iter()
                .map(|(key, item)| (key.clone(), to_json(item)))
                .collect(),
        ),
        _ => serde_json::Value::Null,
    }
}

fn key_of(item: &serde_json::Value) -> Option<&str> {
    item.get("bundleIdentifier")
        .or_else(|| item.get("displayIdentifier"))
        .and_then(serde_json::Value::as_str)
}

struct Originals<'a> {
    by_key: HashMap<String, &'a plist::Value>,
    by_view: HashMap<String, &'a plist::Value>,
}

impl<'a> Originals<'a> {
    fn of(live: &'a plist::Value) -> Self {
        let mut originals = Originals {
            by_key: HashMap::new(),
            by_view: HashMap::new(),
        };
        originals.collect(live);
        originals
    }

    fn collect(&mut self, value: &'a plist::Value) {
        match value {
            plist::Value::Array(items) => items.iter().for_each(|item| self.collect(item)),
            plist::Value::Dictionary(map) => {
                let view = to_json(value);
                if let Some(key) = key_of(&view) {
                    self.by_key.entry(key.to_owned()).or_insert(value);
                }
                self.by_view.entry(view.to_string()).or_insert(value);
                if let Some(lists) = map.get("iconLists") {
                    self.collect(lists);
                }
            }
            _ => {}
        }
    }

    fn find(&self, item: &serde_json::Value) -> Option<&'a plist::Value> {
        key_of(item)
            .and_then(|key| self.by_key.get(key))
            .or_else(|| self.by_view.get(&item.to_string()))
            .copied()
    }
}

fn shape(value: &serde_json::Value, originals: &Originals) -> Result<plist::Value> {
    if let Some(original) = originals.find(value) {
        return Ok(original.clone());
    }
    match value {
        serde_json::Value::Array(items) => items
            .iter()
            .map(|item| shape(item, originals))
            .collect::<Result<Vec<_>>>()
            .map(plist::Value::Array),
        serde_json::Value::Object(map) => map
            .iter()
            .map(|(key, item)| {
                let item = if key == "iconLists" {
                    shape(item, originals)?
                } else {
                    plain(item)?
                };
                Ok((key.clone(), item))
            })
            .collect::<Result<plist::Dictionary>>()
            .map(plist::Value::Dictionary),
        other => plain(other),
    }
}

fn plain(value: &serde_json::Value) -> Result<plist::Value> {
    plist::to_value(value)
        .map_err(|error| format!("the layout holds a value the phone cannot take: {error}"))
}

pub fn rebuild(plan: &serde_json::Value, live: &plist::Value) -> Result<plist::Value> {
    shape(plan, &Originals::of(live))
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, SystemTime};

    use serde_json::json;

    use super::{rebuild, to_json};

    fn app(key: &str, stamp: u64) -> plist::Value {
        let mut app = plist::Dictionary::new();
        app.insert("bundleIdentifier".into(), key.into());
        app.insert("displayName".into(), key.to_uppercase().into());
        app.insert(
            "iconModDate".into(),
            plist::Value::Date((SystemTime::UNIX_EPOCH + Duration::from_secs(stamp)).into()),
        );
        app.insert(
            "iconData".into(),
            plist::Value::Data(vec![0, 159, 255, stamp as u8]),
        );
        app.insert("owner".into(), plist::Value::Uid(plist::Uid::new(stamp)));
        plist::Value::Dictionary(app)
    }

    fn folder(name: &str, apps: Vec<plist::Value>) -> plist::Value {
        let mut folder = plist::Dictionary::new();
        folder.insert("displayName".into(), name.into());
        folder.insert("listType".into(), "folder".into());
        folder.insert(
            "iconLists".into(),
            plist::Value::Array(vec![plist::Value::Array(apps)]),
        );
        plist::Value::Dictionary(folder)
    }

    fn live() -> plist::Value {
        plist::Value::Array(vec![
            plist::Value::Array(vec![app("a", 1_700_000_000)]),
            plist::Value::Array(vec![
                app("b", 1_700_000_100),
                folder("Tools", vec![app("c", 1_700_000_200)]),
            ]),
        ])
    }

    #[test]
    fn an_unchanged_layout_goes_back_byte_for_byte() {
        let live = live();
        assert_eq!(rebuild(&to_json(&live), &live), Ok(live));
    }

    #[test]
    fn moved_apps_keep_their_data_date_and_uid() {
        let live = live();
        let view = to_json(&live);
        let plan = json!([
            [view[1][1]["iconLists"][0][0]],
            [
                { "displayName": "New", "listType": "folder", "iconLists": [[view[0][0], view[1][0]]] }
            ]
        ]);

        let mut folder = plist::Dictionary::new();
        folder.insert("displayName".into(), "New".into());
        folder.insert(
            "iconLists".into(),
            plist::Value::Array(vec![plist::Value::Array(vec![
                app("a", 1_700_000_000),
                app("b", 1_700_000_100),
            ])]),
        );
        folder.insert("listType".into(), "folder".into());
        let expected = plist::Value::Array(vec![
            plist::Value::Array(vec![app("c", 1_700_000_200)]),
            plist::Value::Array(vec![plist::Value::Dictionary(folder)]),
        ]);

        assert_eq!(rebuild(&plan, &live), Ok(expected));
    }
}
