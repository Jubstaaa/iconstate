mod connection;
mod icons;
mod shape;
mod springboard;

pub use connection::{devices, DeviceInfo, DeviceRow};
pub use icons::icons;
pub use shape::{rebuild, Layout};
pub use springboard::{
    icon_state, icon_state_as, layout, metrics, write_icon_state, write_icon_state_as,
};

pub type Result<T> = std::result::Result<T, String>;
