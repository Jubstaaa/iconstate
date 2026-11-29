//! The SpringBoard conversation: framing, reading and writing the icon state.

use base64::Engine as _;
use idevice::services::springboardservices::SpringBoardServicesClient;

use super::connection::{info, provider, springboard, DeviceInfo};
use super::Result;

const FORMAT_VERSION: &str = "2";

/// SpringBoard answers in plist types; everything above this module sees JSON.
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

fn to_plist(value: &serde_json::Value) -> plist::Value {
    match value {
        serde_json::Value::Bool(flag) => plist::Value::Boolean(*flag),
        serde_json::Value::String(text) => plist::Value::String(text.clone()),
        serde_json::Value::Number(number) => number
            .as_i64()
            .map(plist::Value::from)
            .or_else(|| number.as_f64().map(plist::Value::from))
            .unwrap_or_else(|| plist::Value::Integer(0.into())),
        serde_json::Value::Array(items) => {
            plist::Value::Array(items.iter().map(to_plist).collect())
        }
        serde_json::Value::Object(map) => plist::Value::Dictionary(
            map.iter()
                .map(|(key, item)| (key.clone(), to_plist(item)))
                .collect(),
        ),
        serde_json::Value::Null => plist::Value::String(String::new()),
    }
}

pub(super) fn command(name: &str) -> plist::Dictionary {
    let mut request = plist::Dictionary::new();
    request.insert("command".into(), plist::Value::String(name.into()));
    request
}

/// SpringBoard frames every message with a big-endian length. The crate wraps
/// this in private methods, so the framing is done here against its public raw
/// socket — which also keeps the commands we send in one place, rather than
/// spread between our code and the crate's.
async fn tell(
    client: &mut SpringBoardServicesClient,
    request: plist::Dictionary,
    what: &str,
) -> Result<()> {
    let mut body = Vec::new();
    plist::Value::Dictionary(request)
        .to_writer_xml(&mut body)
        .map_err(|error| format!("could not build the request for {what}: {error}"))?;

    let mut message = (body.len() as u32).to_be_bytes().to_vec();
    message.extend_from_slice(&body);

    client
        .idevice
        .send_raw(&message)
        .await
        .map_err(|error| format!("could not ask for {what}: {error}"))
}

pub(super) async fn ask(
    client: &mut SpringBoardServicesClient,
    request: plist::Dictionary,
    what: &str,
) -> Result<plist::Value> {
    tell(client, request, what).await?;

    let head = client
        .idevice
        .read_raw(4)
        .await
        .map_err(|error| format!("could not read {what}: {error}"))?;
    let length = u32::from_be_bytes(
        head.as_slice()
            .try_into()
            .map_err(|_| format!("{what} came back truncated"))?,
    ) as usize;

    let body = client
        .idevice
        .read_raw(length)
        .await
        .map_err(|error| format!("could not read {what}: {error}"))?;

    plist::from_bytes(&body).map_err(|error| format!("{what} came back malformed: {error}"))
}

async fn read_state_as(
    client: &mut SpringBoardServicesClient,
    format: Option<&str>,
) -> Result<serde_json::Value> {
    let mut request = command("getIconState");
    if let Some(format) = format {
        request.insert("formatVersion".into(), plist::Value::String(format.into()));
    }
    let state = ask(client, request, "the home screen").await?;
    Ok(to_json(&state))
}

async fn read_state(client: &mut SpringBoardServicesClient) -> Result<serde_json::Value> {
    read_state_as(client, Some(FORMAT_VERSION)).await
}

/// Ask SpringBoard for a specific icon state format, to see what each one says.
pub async fn icon_state_as(
    serial: Option<&str>,
    format: Option<&str>,
) -> Result<serde_json::Value> {
    let provider = provider(serial).await?;
    read_state_as(&mut springboard(&provider).await?, format).await
}

async fn read_metrics(client: &mut SpringBoardServicesClient) -> Result<serde_json::Value> {
    let metrics = ask(
        client,
        command("getHomeScreenIconMetrics"),
        "the home screen grid",
    )
    .await?;
    Ok(to_json(&metrics))
}

/// The layout alone; the window asks for the grid separately and in parallel.
pub async fn layout(serial: Option<&str>) -> Result<(DeviceInfo, serde_json::Value)> {
    let provider = provider(serial).await?;
    let about = info(&provider).await?;
    let state = read_state(&mut springboard(&provider).await?).await?;
    Ok((about, state))
}

/// The layout and the device's own grid, over one connection.
pub async fn icon_state(
    serial: Option<&str>,
) -> Result<(DeviceInfo, serde_json::Value, serde_json::Value)> {
    let provider = provider(serial).await?;
    let about = info(&provider).await?;
    let mut client = springboard(&provider).await?;

    let state = read_state(&mut client).await?;
    let metrics = read_metrics(&mut client).await?;
    Ok((about, state, metrics))
}

pub async fn metrics(serial: Option<&str>) -> Result<serde_json::Value> {
    let provider = provider(serial).await?;
    let mut client = springboard(&provider).await?;
    read_metrics(&mut client).await
}

/// Send a layout and read back what SpringBoard actually settled on.
///
/// setIconState answers nothing and the socket is spent once it lands, so the
/// read back has to happen over a connection of its own.
pub async fn write_icon_state(
    serial: Option<&str>,
    state: &serde_json::Value,
) -> Result<(DeviceInfo, serde_json::Value)> {
    write_icon_state_as(serial, state, None).await
}

pub async fn write_icon_state_as(
    serial: Option<&str>,
    state: &serde_json::Value,
    format: Option<&str>,
) -> Result<(DeviceInfo, serde_json::Value)> {
    let provider = provider(serial).await?;
    let about = info(&provider).await?;

    let mut request = command("setIconState");
    request.insert("iconState".into(), to_plist(state));
    if let Some(format) = format {
        request.insert("formatVersion".into(), plist::Value::String(format.into()));
    }
    tell(&mut springboard(&provider).await?, request, "the write").await?;

    let settled = read_state(&mut springboard(&provider).await?).await?;
    Ok((about, settled))
}
