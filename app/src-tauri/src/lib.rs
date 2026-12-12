mod atomic;
mod backup;
mod catalog;
pub mod cli;
pub mod device;
mod paths;
mod plan;
mod reporting;
mod rules;
mod write;

use std::path::PathBuf;

use serde_json::json;
use tauri::menu::{CheckMenuItem, Menu, MenuItemKind, HELP_SUBMENU_ID};
use tauri::{AppHandle, Emitter, Runtime, State};

const PROGRESS_EVENT: &str = "iconstate://progress";

type Answer<T> = Result<T, String>;

#[derive(Default)]
struct Writer(tokio::sync::Mutex<()>);

impl Writer {
    fn claim(&self) -> Answer<tokio::sync::MutexGuard<'_, ()>> {
        self.0.try_lock().map_err(|_| {
            "another write to the iPhone is still running; wait for it to finish".into()
        })
    }
}

fn say(app: &AppHandle, event: serde_json::Value) {
    let _ = app.emit(PROGRESS_EVENT, event);
}

#[tauri::command]
fn user_rules() -> Answer<Option<rules::UserRules>> {
    rules::load()
}

#[tauri::command]
fn save_rules(rules: rules::UserRules) -> Answer<String> {
    rules::save(&rules).map(|path| path.to_string_lossy().into_owned())
}

fn icon_cache() -> PathBuf {
    paths::data_dir().join("icons")
}

async fn connect(app: &AppHandle, serial: Option<&str>) -> Answer<serde_json::Value> {
    say(app, json!({ "event": "connecting" }));
    let (about, state) = device::layout(serial).await?;

    say(
        app,
        json!({
            "event": "connected",
            "name": about.name,
            "ios": about.ios,
            "model": about.model,
            "serial": about.serial,
        }),
    );

    let pages = state.as_array().map(|pages| pages.len().saturating_sub(1));
    say(app, json!({ "event": "icon-state-read", "pages": pages }));

    Ok(state)
}

#[tauri::command]
async fn list_devices() -> Answer<Vec<device::DeviceRow>> {
    device::devices().await
}

#[tauri::command]
async fn read_icon_state(app: AppHandle, serial: Option<String>) -> Answer<serde_json::Value> {
    connect(&app, serial.as_deref()).await
}

#[tauri::command]
async fn fetch_metrics(serial: Option<String>) -> Answer<serde_json::Value> {
    device::metrics(serial.as_deref()).await
}

#[tauri::command]
async fn fetch_icons(
    app: AppHandle,
    serial: Option<String>,
    keys: Option<Vec<String>>,
) -> Answer<std::collections::BTreeMap<String, String>> {
    let wanted = match keys {
        Some(keys) => keys,
        None => {
            let (_, state, _) = device::icon_state(serial.as_deref()).await?;
            let mut wanted = plan::keys(&state.view);
            let mut seen = std::collections::HashSet::new();
            wanted.retain(|key| seen.insert(key.clone()));
            wanted
        }
    };

    say(
        &app,
        json!({ "event": "icons-wanted", "count": wanted.len() }),
    );
    let handle = app.clone();
    let manifest = device::icons(
        serial.as_deref(),
        &wanted,
        &icon_cache(),
        |_, done, total| {
            say(
                &handle,
                json!({ "event": "icon", "done": done, "total": total }),
            );
        },
    )
    .await?;
    say(&app, json!({ "event": "icons-ready" }));

    Ok(manifest
        .into_iter()
        .map(|(key, path)| (key, path.to_string_lossy().into_owned()))
        .collect())
}

#[tauri::command]
async fn lookup_genres(
    app: AppHandle,
    bundle_ids: Vec<String>,
    country: Option<String>,
) -> Answer<catalog::Genres> {
    say(
        &app,
        json!({ "event": "looking-up", "count": bundle_ids.len() }),
    );

    let handle = app.clone();
    let found = catalog::lookup(
        &bundle_ids,
        country.as_deref().unwrap_or("us"),
        |_, done, total| {
            say(
                &handle,
                json!({ "event": "looked-up", "done": done, "total": total }),
            );
        },
    )
    .await?;

    let resolved = found.values().filter(|genres| !genres.is_empty()).count();
    say(
        &app,
        json!({ "event": "looked-up-done", "resolved": resolved }),
    );
    Ok(found)
}

#[tauri::command]
async fn apply_layout(
    app: AppHandle,
    writer: State<'_, Writer>,
    serial: Option<String>,
    plan: serde_json::Value,
) -> Answer<serde_json::Value> {
    let _writing = writer.claim()?;
    let (_, current, metrics) = device::icon_state(serial.as_deref()).await?;
    plan::ensure_valid(&plan, &current.view, &plan::Limits::from_metrics(&metrics))?;
    let applied =
        write::apply(serial.as_deref(), &current, &plan, |event| say(&app, event)).await?;
    Ok(applied.settled)
}

#[tauri::command]
async fn restore_backup(
    app: AppHandle,
    writer: State<'_, Writer>,
    serial: Option<String>,
) -> Answer<serde_json::Value> {
    let _writing = writer.claim()?;
    let restored = write::restore(serial.as_deref(), None, |event| say(&app, event)).await?;
    Ok(restored.settled)
}

fn error_reports_menu<R: Runtime>(app: &AppHandle<R>, on: bool) -> tauri::Result<Menu<R>> {
    let menu = Menu::default(app)?;
    let toggle = CheckMenuItem::with_id(
        app,
        reporting::MENU_ID,
        "Send Error Reports",
        true,
        on,
        None::<&str>,
    )?;
    if let Some(MenuItemKind::Submenu(help)) = menu.get(HELP_SUBMENU_ID) {
        help.append(&toggle)?;
    }
    Ok(menu)
}

fn toggle_error_reports<R: Runtime>(app: &AppHandle<R>) {
    let mut settings = reporting::load();
    settings.send_error_reports = !settings.send_error_reports;
    let payload = match reporting::save(&settings) {
        Ok(()) => json!({ "on": settings.send_error_reports }),
        Err(error) => json!({ "error": error }),
    };
    let _ = app.emit(reporting::CHANGED_EVENT, payload);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let settings = reporting::load();
    let reporting = reporting::start(&settings);
    let mut builder = tauri::Builder::default();
    if let Some(reporting) = &reporting {
        builder = builder.plugin(reporting.plugin.clone());
    }

    builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(Writer::default())
        .menu(move |app| error_reports_menu(app, settings.send_error_reports))
        .on_menu_event(|app, event| {
            if event.id() == reporting::MENU_ID {
                toggle_error_reports(app);
            }
        })
        .setup(|_app| {
            #[cfg(debug_assertions)]
            {
                use tauri::Manager;
                if let Some(window) = _app.get_webview_window("main") {
                    window.open_devtools();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_devices,
            user_rules,
            save_rules,
            read_icon_state,
            fetch_metrics,
            fetch_icons,
            lookup_genres,
            apply_layout,
            restore_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::Writer;

    #[test]
    fn a_second_write_is_refused_until_the_first_ends() {
        let writer = Writer::default();
        let first = writer.claim().expect("the first write runs");
        assert!(writer.claim().unwrap_err().contains("still running"));
        drop(first);
        assert!(writer.claim().is_ok());
    }
}
