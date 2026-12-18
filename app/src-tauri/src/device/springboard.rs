use idevice::services::springboardservices::SpringBoardServicesClient;

use super::connection::{info, provider, springboard, DeviceInfo};
use super::shape::{to_json, Layout};
use super::Result;

const FORMAT_VERSION: &str = "2";

pub(super) fn command(name: &str) -> plist::Dictionary {
    let mut request = plist::Dictionary::new();
    request.insert("command".into(), plist::Value::String(name.into()));
    request
}

async fn tell(
    client: &mut SpringBoardServicesClient,
    request: plist::Dictionary,
    what: &str,
) -> Result<()> {
    let writing = request.get("command").and_then(plist::Value::as_string) == Some("setIconState");
    let request = plist::Value::Dictionary(request);
    let mut body = Vec::new();
    if writing {
        request.to_writer_binary(&mut body)
    } else {
        request.to_writer_xml(&mut body)
    }
    .map_err(|error| format!("could not build the request for {what}: {error}"))?;

    let mut message = (body.len() as u32).to_be_bytes().to_vec();
    message.extend_from_slice(&body);

    client
        .idevice
        .send_raw(&message)
        .await
        .map_err(|error| format!("could not ask for {what}: {error}"))?;

    if writing {
        // Keep the connection open for an optional empty reply. A fresh read checks the write.
        let _ = tokio::time::timeout(
            std::time::Duration::from_secs(2),
            client.idevice.read_raw(4),
        )
        .await;
    }
    Ok(())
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
) -> Result<plist::Value> {
    let mut request = command("getIconState");
    if let Some(format) = format {
        request.insert("formatVersion".into(), plist::Value::String(format.into()));
    }
    ask(client, request, "the home screen").await
}

async fn read_state(client: &mut SpringBoardServicesClient) -> Result<Layout> {
    read_state_as(client, Some(FORMAT_VERSION))
        .await
        .map(Layout::from_raw)
}

pub async fn icon_state_as(
    serial: Option<&str>,
    format: Option<&str>,
) -> Result<serde_json::Value> {
    let provider = provider(serial).await?;
    let state = read_state_as(&mut springboard(&provider).await?, format).await?;
    Ok(to_json(&state))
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

pub async fn layout(serial: Option<&str>) -> Result<(DeviceInfo, serde_json::Value)> {
    let provider = provider(serial).await?;
    let about = info(&provider).await?;
    let state = read_state(&mut springboard(&provider).await?).await?;
    Ok((about, state.view))
}

pub async fn icon_state(serial: Option<&str>) -> Result<(DeviceInfo, Layout, serde_json::Value)> {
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

pub async fn write_icon_state(
    serial: Option<&str>,
    state: &plist::Value,
) -> Result<(DeviceInfo, Layout)> {
    write_icon_state_as(serial, state, None).await
}

pub async fn write_icon_state_as(
    serial: Option<&str>,
    state: &plist::Value,
    format: Option<&str>,
) -> Result<(DeviceInfo, Layout)> {
    let provider = provider(serial).await?;
    let about = info(&provider).await?;

    let mut request = command("setIconState");
    request.insert("iconState".into(), state.clone());
    if let Some(format) = format {
        request.insert("formatVersion".into(), plist::Value::String(format.into()));
    }
    tell(&mut springboard(&provider).await?, request, "the write").await?;

    let settled = read_state(&mut springboard(&provider).await?).await?;
    Ok((about, settled))
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use idevice::Idevice;
    use tokio::io::{duplex, AsyncReadExt, AsyncWriteExt, DuplexStream};
    use tokio::time::{sleep, timeout};

    use super::{command, tell, SpringBoardServicesClient};

    fn pair() -> (SpringBoardServicesClient, DuplexStream) {
        let (socket, peer) = duplex(256 * 1024);
        let device = Idevice::new(Box::new(socket), "test");
        (SpringBoardServicesClient::new(device), peer)
    }

    #[tokio::test]
    async fn a_large_write_round_trips_as_one_binary_plist() {
        let (mut client, mut peer) = pair();
        let mut request = command("setIconState");
        let apps = (0..300)
            .map(|index| {
                let id = format!("com.example.app{index}");
                serde_json::json!({ "bundleIdentifier": id, "displayIdentifier": id, "displayName": id })
            })
            .collect::<Vec<_>>();
        let mut pages = vec![&apps[..4]];
        pages.extend(apps[4..].chunks(24));
        request.insert("iconState".into(), plist::to_value(&pages).unwrap());
        peer.write_u32(0).await.unwrap();

        tell(&mut client, request.clone(), "the write")
            .await
            .unwrap();

        let len = peer.read_u32().await.unwrap();
        let mut body = vec![0; len as usize];
        peer.read_exact(&mut body).await.unwrap();
        assert!(body.starts_with(b"bplist00"));
        assert_eq!(
            plist::from_bytes::<plist::Dictionary>(&body).unwrap(),
            request
        );
    }

    #[tokio::test(start_paused = true)]
    async fn the_writer_stays_connected_for_a_delayed_empty_reply() {
        let (mut client, mut peer) = pair();
        let send = async move { tell(&mut client, command("setIconState"), "the write").await };
        let reply = async {
            let len = peer.read_u32().await.unwrap();
            peer.read_exact(&mut vec![0; len as usize]).await.unwrap();
            sleep(Duration::from_millis(10)).await;
            peer.write_u32(0).await.unwrap();
        };
        let (sent, ()) = tokio::join!(timeout(Duration::from_secs(1), send), reply);
        sent.unwrap().unwrap();
    }

    #[tokio::test(start_paused = true)]
    async fn a_silent_phone_does_not_block_readback() {
        let (mut client, _peer) = pair();
        let send = tell(&mut client, command("setIconState"), "the write");
        timeout(Duration::from_secs(3), send)
            .await
            .unwrap()
            .unwrap();
    }
}
