use std::path::PathBuf;

use serde_json::{json, Value};

use crate::{backup, device, plan};

pub type Result<T> = std::result::Result<T, String>;

pub struct Applied {
    pub backup: PathBuf,
    pub settled: Value,
}

pub struct Restored {
    pub from: PathBuf,
    pub replaced: PathBuf,
    pub settled: Value,
}

pub async fn apply(
    serial: Option<&str>,
    current: &device::Layout,
    layout: &Value,
    say: impl Fn(Value),
) -> Result<Applied> {
    let shaped = device::rebuild(layout, &current.raw)?;
    let saved = backup::save_before_write(&current.view, serial)?;
    say(json!({ "event": "backed-up", "file": saved.to_string_lossy() }));

    say(json!({ "event": "writing" }));
    let (_, settled) = device::write_icon_state(serial, &shaped).await?;
    if plan::keeps_every_app(layout, &settled.view) {
        say(json!({ "event": "written" }));
        return Ok(Applied {
            backup: saved,
            settled: settled.view,
        });
    }

    say(json!({ "event": "rolling-back" }));
    let (_, restored) = device::write_icon_state(serial, &current.raw).await?;
    let outcome = if plan::keeps_every_app(&current.view, &restored.view) {
        "the previous layout is back"
    } else {
        "putting the previous layout back did not take either"
    };
    Err(format!(
        "the phone did not keep every app in the plan; {outcome} (backup: {})",
        saved.display()
    ))
}

pub async fn restore(
    serial: Option<&str>,
    file: Option<PathBuf>,
    say: impl Fn(Value),
) -> Result<Restored> {
    let from = match file {
        Some(file) => file,
        None => backup::latest().ok_or_else(|| "there is nothing to undo to".to_string())?,
    };

    say(json!({ "event": "reading-file", "file": from.to_string_lossy() }));
    let state = backup::read(&from)?;

    let (_, current, _) = device::icon_state(serial).await?;
    let shaped = device::rebuild(&state, &current.raw)?;
    let replaced = backup::mark_restore(&current.view, serial)?;

    say(json!({ "event": "writing" }));
    let (_, settled) = device::write_icon_state(serial, &shaped).await?;
    say(json!({ "event": "written" }));

    Ok(Restored {
        from,
        replaced,
        settled: settled.view,
    })
}
