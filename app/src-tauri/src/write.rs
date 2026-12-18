use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use crate::plan::Readback;
use crate::{backup, device, plan};

pub type Result<T> = std::result::Result<T, String>;

pub struct Applied {
    pub backup: PathBuf,
    pub settled: Value,
    pub adjusted: bool,
}

pub struct Restored {
    pub from: PathBuf,
    pub replaced: PathBuf,
    pub settled: Value,
    pub adjusted: bool,
}

async fn write_checked(
    serial: Option<&str>,
    current: &device::Layout,
    layout: &Value,
    saved: &Path,
    say: &impl Fn(Value),
) -> Result<(Value, bool)> {
    let shaped = device::rebuild(layout, &current.raw)?;

    say(json!({ "event": "writing" }));
    let (_, settled) = device::write_icon_state(serial, &shaped).await?;
    match plan::readback(&current.view, layout, &settled.view) {
        Readback::Exact => {
            say(json!({ "event": "written" }));
            return Ok((settled.view, false));
        }
        Readback::Adjusted => {
            say(json!({ "event": "adjusted" }));
            return Ok((settled.view, true));
        }
        Readback::Unchanged => {
            return Err(format!(
                "the iPhone still reports the previous layout. Read from iPhone again before retrying (backup: {})",
                saved.display()
            ));
        }
        Readback::MissingApps => {}
    }

    say(json!({ "event": "rolling-back" }));
    let (_, restored) = device::write_icon_state(serial, &current.raw).await?;
    let outcome = match plan::readback(&settled.view, &current.view, &restored.view) {
        Readback::Exact => "the previous layout is back",
        Readback::Adjusted => "the previous apps are back but the layout differs",
        Readback::MissingApps | Readback::Unchanged => {
            "putting the previous layout back did not take either"
        }
    };
    Err(format!(
        "the phone did not keep every app in the layout; {outcome} (backup: {})",
        saved.display()
    ))
}

pub async fn apply(
    serial: Option<&str>,
    current: &device::Layout,
    layout: &Value,
    say: impl Fn(Value),
) -> Result<Applied> {
    let saved = backup::save_before_write(&current.view, serial)?;
    say(json!({ "event": "backed-up", "file": saved.to_string_lossy() }));

    let (settled, adjusted) = write_checked(serial, current, layout, &saved, &say).await?;
    Ok(Applied {
        backup: saved,
        settled,
        adjusted,
    })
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

    let (_, current, metrics) = device::icon_state(serial).await?;
    let layout = plan::restorable(&state, &current.view, &plan::Limits::from_metrics(&metrics))?;
    let replaced = backup::mark_restore(&current.view, serial)?;

    let (settled, adjusted) = write_checked(serial, &current, &layout, &replaced, &say).await?;
    Ok(Restored {
        from,
        replaced,
        settled,
        adjusted,
    })
}
