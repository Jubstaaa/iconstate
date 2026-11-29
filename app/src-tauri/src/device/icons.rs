//! The icon cache: what is fetched from the phone and where it is kept.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use super::connection::{provider, springboard};
use super::springboard::{ask, command};
use super::Result;

/// Where an app's icon is cached. Keys arrive from the window, so one that is
/// not a plain file name — and could write outside the cache — gets no file.
fn icon_file(directory: &Path, key: &str) -> Option<PathBuf> {
    let plain = !key.is_empty() && !key.contains(['/', '\\', '\0']);
    plain.then(|| directory.join(format!("{key}.png")))
}

/// Pull each app's icon into the cache directory, skipping what is already there.
pub async fn icons(
    serial: Option<&str>,
    wanted: &[String],
    directory: &Path,
    mut on_icon: impl FnMut(&str, usize, usize),
) -> Result<BTreeMap<String, PathBuf>> {
    std::fs::create_dir_all(directory)
        .map_err(|error| format!("could not make the icon cache: {error}"))?;

    let mut manifest = BTreeMap::new();
    let mut missing = Vec::new();

    for key in wanted {
        let Some(path) = icon_file(directory, key) else {
            continue;
        };
        if path.is_file() {
            manifest.insert(key.clone(), path);
        } else {
            missing.push(key.clone());
        }
    }

    if missing.is_empty() {
        return Ok(manifest);
    }

    let provider = provider(serial).await?;
    let mut client = springboard(&provider).await?;

    for (index, key) in missing.iter().enumerate() {
        let mut request = command("getIconPNGData");
        request.insert("bundleId".into(), plist::Value::String(key.clone()));

        if let Ok(answer) = ask(&mut client, request, "an app icon").await {
            let png = answer
                .as_dictionary()
                .and_then(|map| map.get("pngData"))
                .and_then(plist::Value::as_data);

            if let Some((png, path)) = png.zip(icon_file(directory, key)) {
                if crate::atomic::write(&path, png, None).is_ok() {
                    manifest.insert(key.clone(), path);
                }
            }
        }
        on_icon(key, index + 1, missing.len());
    }

    Ok(manifest)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::icon_file;

    #[test]
    fn an_icon_is_cached_only_under_a_plain_file_name() {
        let cache = Path::new("/cache");
        assert_eq!(
            icon_file(cache, "com.apple.mobilesafari"),
            Some(cache.join("com.apple.mobilesafari.png"))
        );
        assert_eq!(icon_file(cache, "../../Library/LaunchAgents/x"), None);
        assert_eq!(icon_file(cache, "a/b"), None);
        assert_eq!(icon_file(cache, ""), None);
    }
}
