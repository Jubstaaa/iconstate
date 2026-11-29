//! Finding the phone and opening the services on it.

use idevice::provider::UsbmuxdProvider;
use idevice::services::lockdown::LockdownClient;
use idevice::services::springboardservices::SpringBoardServicesClient;
use idevice::usbmuxd::{Connection, UsbmuxdAddr, UsbmuxdConnection};
use idevice::IdeviceService;
use serde::Serialize;

use super::Result;

const LABEL: &str = "iconstate";

#[derive(Debug, Serialize)]
pub struct DeviceRow {
    pub serial: String,
    pub connection: String,
    pub device_id: u32,
}

#[derive(Debug, Default, Serialize)]
pub struct DeviceInfo {
    pub name: Option<String>,
    pub ios: Option<String>,
    pub model: Option<String>,
    pub serial: Option<String>,
}

async fn muxer() -> Result<UsbmuxdConnection> {
    UsbmuxdConnection::default()
        .await
        .map_err(|error| format!("usbmuxd is not answering: {error}"))
}

pub async fn devices() -> Result<Vec<DeviceRow>> {
    let found = muxer()
        .await?
        .get_devices()
        .await
        .map_err(|error| format!("could not list devices: {error}"))?;

    Ok(found
        .into_iter()
        .map(|device| DeviceRow {
            serial: device.udid,
            connection: match device.connection_type {
                Connection::Usb => "USB".into(),
                Connection::Network(address) => address.to_string(),
                Connection::Unknown(what) => what,
            },
            device_id: device.device_id,
        })
        .collect())
}

pub(super) async fn provider(serial: Option<&str>) -> Result<UsbmuxdProvider> {
    let mut muxer = muxer().await?;
    let found = muxer
        .get_devices()
        .await
        .map_err(|error| format!("could not list devices: {error}"))?;

    let device = match serial {
        Some(serial) => found.into_iter().find(|device| device.udid == serial),
        None => found.into_iter().next(),
    }
    .ok_or_else(|| "no iPhone is plugged in".to_string())?;

    let addr = UsbmuxdAddr::from_env_var().unwrap_or_default();
    Ok(device.to_provider(addr, LABEL))
}

pub async fn info(provider: &UsbmuxdProvider) -> Result<DeviceInfo> {
    let mut lockdown = LockdownClient::connect(provider)
        .await
        .map_err(|error| format!("could not reach the device over USB: {error}"))?;

    let values = lockdown
        .get_value(None, None)
        .await
        .map_err(|error| format!("the device would not say what it is: {error}"))?;

    let read = |key: &str| {
        values
            .as_dictionary()
            .and_then(|map| map.get(key))
            .and_then(plist::Value::as_string)
            .map(str::to_owned)
    };

    Ok(DeviceInfo {
        name: read("DeviceName"),
        ios: read("ProductVersion"),
        model: read("ProductType"),
        serial: read("UniqueDeviceID"),
    })
}

pub(super) async fn springboard(provider: &UsbmuxdProvider) -> Result<SpringBoardServicesClient> {
    SpringBoardServicesClient::connect(provider)
        .await
        .map_err(|error| format!("SpringBoard would not open: {error}"))
}
