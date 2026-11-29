//! The same binary without the window: every command prints JSON, so a script or
//! an agent can drive the phone through the device layer the app uses.

use std::path::PathBuf;

use clap::{Parser, Subcommand};
use serde_json::{json, Value};

use crate::{backup, device, plan, write};

const FAILED: i32 = 1;
const REFUSED: i32 = 2;

type Outcome = Result<(Value, i32), String>;

/// Finder used to launch apps with a `-psn_` argument; anything else is a command.
pub fn wanted(args: &[String]) -> bool {
    args.first()
        .is_some_and(|first| !first.starts_with("-psn_"))
}

/// Drives the iPhone home screen without the window: every command prints JSON.
#[derive(Debug, Parser)]
#[command(
    name = "iconstate",
    after_help = "Run without a command to open the app. Exit status: 0 done, 1 failed, 2 refused."
)]
struct Cli {
    /// Which iPhone to use (the first one found by default)
    #[arg(long, global = true, value_name = "UDID")]
    device: Option<String>,

    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// List connected iPhones
    Devices,
    /// Save the current layout (stdout without --output)
    Snapshot {
        #[arg(short, long, value_name = "FILE")]
        output: Option<PathBuf>,
    },
    /// Validate a layout file against the phone
    Check {
        #[arg(value_name = "PLAN")]
        plan: String,
    },
    /// Back up, write, read back; rolls back if an app goes missing
    Apply {
        #[arg(value_name = "PLAN")]
        plan: String,
    },
    /// Write a backup back (the last one before a write by default)
    Restore {
        #[arg(value_name = "BACKUP")]
        backup: Option<PathBuf>,
    },
    /// List saved backups, newest first
    Backups,
}

fn read_json(path: &str) -> Result<Value, String> {
    let body =
        std::fs::read_to_string(path).map_err(|error| format!("could not read {path}: {error}"))?;
    serde_json::from_str(&body).map_err(|error| format!("{path} is not JSON: {error}"))
}

fn pretty(value: &Value) -> String {
    serde_json::to_string_pretty(value).unwrap_or_else(|_| value.to_string())
}

pub fn run(args: &[String]) -> i32 {
    let cli = match Cli::try_parse_from(
        std::iter::once("iconstate").chain(args.iter().map(String::as_str)),
    ) {
        Ok(cli) => cli,
        Err(error) => {
            let code = if error.use_stderr() { REFUSED } else { 0 };
            let _ = error.print();
            return code;
        }
    };

    let runtime = match tokio::runtime::Runtime::new() {
        Ok(runtime) => runtime,
        Err(error) => {
            eprintln!(
                "{}",
                json!({ "error": format!("could not start: {error}") })
            );
            return FAILED;
        }
    };

    match runtime.block_on(dispatch(&cli)) {
        Ok((answer, code)) => {
            println!("{}", pretty(&answer));
            code
        }
        Err(error) => {
            eprintln!("{}", pretty(&json!({ "error": error })));
            FAILED
        }
    }
}

async fn dispatch(cli: &Cli) -> Outcome {
    let serial = cli.device.as_deref();
    match &cli.command {
        Command::Devices => Ok((json!(device::devices().await?), 0)),
        Command::Snapshot { output } => snapshot(serial, output.as_ref()).await,
        Command::Check { plan } => check(serial, plan).await,
        Command::Apply { plan } => apply(serial, plan).await,
        Command::Restore { backup } => restore(serial, backup.clone()).await,
        Command::Backups => Ok((json!(backup::history()), 0)),
    }
}

async fn snapshot(serial: Option<&str>, output: Option<&PathBuf>) -> Outcome {
    let (about, state, _) = device::icon_state(serial).await?;
    let Some(output) = output else {
        return Ok((state, 0));
    };

    crate::atomic::write(output, pretty(&state).as_bytes(), None)
        .map_err(|error| format!("could not write {}: {error}", output.display()))?;
    Ok((
        json!({ "device": about, "apps": plan::keys(&state).len(), "file": output }),
        0,
    ))
}

async fn check(serial: Option<&str>, file: &str) -> Outcome {
    let layout = read_json(file)?;
    let (_, current, metrics) = device::icon_state(serial).await?;
    let report = plan::check(&layout, &current, &plan::Limits::from_metrics(&metrics));
    let code = if report.ok { 0 } else { REFUSED };
    Ok((json!(report), code))
}

async fn apply(serial: Option<&str>, file: &str) -> Outcome {
    let layout = read_json(file)?;
    let (about, current, metrics) = device::icon_state(serial).await?;

    let report = plan::check(&layout, &current, &plan::Limits::from_metrics(&metrics));
    if !report.ok {
        return Ok((json!({ "applied": false, "report": report }), REFUSED));
    }

    let applied = write::apply(serial, &current, &layout, quiet).await?;
    Ok((
        json!({ "applied": true, "device": about, "backup": applied.backup }),
        0,
    ))
}

async fn restore(serial: Option<&str>, file: Option<PathBuf>) -> Outcome {
    let restored = write::restore(serial, file, quiet).await?;
    Ok((
        json!({
            "restored": restored.from,
            "apps": plan::keys(&restored.settled).len(),
            "replaced_layout_saved_to": restored.replaced,
        }),
        0,
    ))
}

/// Progress is for the window; the command line prints only the outcome.
fn quiet(_: Value) {}

#[cfg(test)]
mod tests {
    use clap::Parser;

    use super::{wanted, Cli, Command};

    fn args(words: &[&str]) -> Vec<String> {
        words.iter().map(|word| word.to_string()).collect()
    }

    fn parse(words: &[&str]) -> Result<Cli, clap::Error> {
        Cli::try_parse_from(std::iter::once("iconstate").chain(words.iter().copied()))
    }

    #[test]
    fn a_bare_launch_opens_the_window() {
        assert!(!wanted(&[]));
        assert!(!wanted(&args(&["-psn_0_12345"])));
        assert!(wanted(&args(&["snapshot"])));
    }

    #[test]
    fn options_go_anywhere() {
        let parsed = parse(&["--device", "ABC", "snapshot", "-o", "now.json"]).unwrap();
        assert_eq!(parsed.device.as_deref(), Some("ABC"));
        match parsed.command {
            Command::Snapshot { output } => assert_eq!(output.unwrap().to_str(), Some("now.json")),
            other => panic!("{other:?}"),
        }

        let after = parse(&["snapshot", "--device", "ABC"]).unwrap();
        assert_eq!(after.device.as_deref(), Some("ABC"));
    }

    #[test]
    fn a_flag_without_its_value_is_refused() {
        assert!(parse(&["snapshot", "--output"]).is_err());
        assert!(parse(&["snapshot", "--force"]).is_err());
        assert!(parse(&["--device"]).is_err());
    }

    #[test]
    fn commands_take_the_arguments_they_name() {
        assert!(matches!(
            parse(&["check", "plan.json"]).unwrap().command,
            Command::Check { plan } if plan == "plan.json"
        ));
        assert!(matches!(
            parse(&["restore"]).unwrap().command,
            Command::Restore { backup: None }
        ));
        assert!(parse(&["apply"]).is_err());
        assert!(parse(&["bogus"]).is_err());
    }

    #[test]
    fn help_is_not_an_error() {
        let error = parse(&["--help"]).unwrap_err();
        assert!(!error.use_stderr());
        assert!(parse(&["help"]).is_err());
    }
}
