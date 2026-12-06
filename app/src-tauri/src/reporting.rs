use std::path::{Path, PathBuf};

use sentry::protocol::Event;
use serde::{Deserialize, Serialize};

use crate::paths;

pub const MENU_ID: &str = "send-error-reports";
pub const CHANGED_EVENT: &str = "iconstate://error-reports";

const DSN: Option<&str> = option_env!("GLITCHTIP_DSN");

#[derive(Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub send_error_reports: bool,
}

pub struct Reporting {
    _guard: sentry::ClientInitGuard,
    pub plugin: tauri_plugin_sentry::Sentry,
}

fn file() -> PathBuf {
    paths::data_dir().join("settings.json")
}

fn load_from(path: &Path) -> Settings {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|body| serde_json::from_str(&body).ok())
        .unwrap_or_default()
}

fn save_to(path: &Path, settings: &Settings) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|error| format!("could not make the settings folder: {error}"))?;
    }
    let body = serde_json::to_string_pretty(settings)
        .map_err(|error| format!("could not write the settings: {error}"))?;
    crate::atomic::write(path, body.as_bytes(), None)
        .map_err(|error| format!("could not write the settings: {error}"))
}

pub fn load() -> Settings {
    load_from(&file())
}

pub fn save(settings: &Settings) -> Result<(), String> {
    save_to(&file(), settings)
}

pub fn start(settings: &Settings) -> Option<Reporting> {
    let dsn = DSN
        .filter(|_| settings.send_error_reports)
        .filter(|dsn| dsn.parse::<sentry::types::Dsn>().is_ok())?;
    let plugin = tauri_plugin_sentry::Sentry::new();
    let home = dirs::home_dir().map(|home| home.to_string_lossy().into_owned());
    let options = sentry::ClientOptions::new()
        .dsn(dsn)
        .maybe_release(sentry::release_name!())
        .send_default_pii(false)
        .before_send(move |event| Some(scrub(event, home.as_deref())))
        .add_integration(plugin.clone());

    Some(Reporting {
        _guard: sentry::init(options),
        plugin,
    })
}

fn without_home(text: &str, home: Option<&str>) -> String {
    match home.filter(|home| !home.is_empty()) {
        Some(home) => text.replace(home, "~"),
        None => text.to_owned(),
    }
}

fn scrub(mut event: Event<'static>, home: Option<&str>) -> Event<'static> {
    event.user = None;
    event.server_name = None;
    event.breadcrumbs = Default::default();
    event.message = event.message.map(|message| without_home(&message, home));
    for exception in &mut event.exception.values {
        exception.value = exception
            .value
            .as_deref()
            .map(|value| without_home(value, home));
    }
    if let Some(request) = event.request.as_mut() {
        request.cookies = None;
        request.data = None;
        request.headers.clear();
        request.query_string = None;
        if let Some(url) = request.url.as_mut() {
            url.set_query(None);
            url.set_fragment(None);
        }
    }
    event
}

#[cfg(test)]
mod tests {
    use super::{load_from, save_to, scrub, Settings};
    use sentry::protocol::{Breadcrumb, Event, Exception, Request, User};

    #[test]
    fn reports_stay_off_without_a_settings_file() {
        let dir = tempfile::tempdir().expect("temp dir");
        assert_eq!(
            load_from(&dir.path().join("settings.json")),
            Settings::default()
        );
        assert!(!Settings::default().send_error_reports);
    }

    #[test]
    fn a_saved_choice_reads_back() {
        let dir = tempfile::tempdir().expect("temp dir");
        let path = dir.path().join("settings.json");
        save_to(
            &path,
            &Settings {
                send_error_reports: true,
            },
        )
        .expect("saved");
        assert!(load_from(&path).send_error_reports);
    }

    #[test]
    fn a_damaged_settings_file_keeps_reports_off() {
        let dir = tempfile::tempdir().expect("temp dir");
        let path = dir.path().join("settings.json");
        std::fs::write(&path, "not json").expect("written");
        assert!(!load_from(&path).send_error_reports);
    }

    #[test]
    fn personal_fields_never_leave_the_machine() {
        let mut event = Event {
            server_name: Some("ilkers-mac".into()),
            user: Some(User {
                username: Some("ilker".into()),
                ..Default::default()
            }),
            request: Some(Request {
                url: "tauri://localhost/editor?serial=abc#top".parse().ok(),
                query_string: Some("serial=abc".into()),
                ..Default::default()
            }),
            ..Default::default()
        };
        event.breadcrumbs.values.push(Breadcrumb::default());
        event.exception.values.push(Exception {
            value: Some("could not read /Users/ilker/.iconstate/rules.json".into()),
            ..Default::default()
        });

        let scrubbed = scrub(event, Some("/Users/ilker"));

        assert!(scrubbed.user.is_none());
        assert!(scrubbed.server_name.is_none());
        assert!(scrubbed.breadcrumbs.values.is_empty());
        assert_eq!(
            scrubbed.exception.values[0].value.as_deref(),
            Some("could not read ~/.iconstate/rules.json")
        );
        let request = scrubbed.request.expect("request");
        assert!(request.query_string.is_none());
        assert_eq!(
            request.url.map(|url| url.to_string()).as_deref(),
            Some("tauri://localhost/editor")
        );
    }
}
