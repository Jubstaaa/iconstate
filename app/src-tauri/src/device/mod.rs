//! Everything that talks to the phone, and nothing else.
//!
//! No layout rules live here: `connection` finds the phone, `springboard` speaks
//! to SpringBoard and turns its answers into JSON, `icons` keeps the icon cache.

mod connection;
mod icons;
mod springboard;

pub use connection::{devices, DeviceInfo, DeviceRow};
pub use icons::icons;
pub use springboard::{
    icon_state, icon_state_as, layout, metrics, write_icon_state, write_icon_state_as,
};

pub type Result<T> = std::result::Result<T, String>;
