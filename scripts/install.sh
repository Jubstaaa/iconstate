#!/usr/bin/env bash
set -euo pipefail

REPO="Jubstaaa/iconstate"
APP="IconState.app"
TARGET="/Applications/$APP"

[ "$(uname -s)" = "Darwin" ] || { echo "IconState is macOS only."; exit 1; }
[ "$(uname -m)" = "arm64" ] || { echo "IconState needs an Apple silicon Mac."; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "Looking up the latest release…"
RELEASE="$WORK/release.json"
curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" -o "$RELEASE"

DMG_URL=""
DMG_SHA256=""
i=0
while NAME="$(plutil -extract "assets.$i.name" raw "$RELEASE" 2>/dev/null)"; do
    if [[ "$NAME" == *.dmg ]]; then
        DMG_URL="$(plutil -extract "assets.$i.browser_download_url" raw "$RELEASE")"
        DMG_SHA256="$(plutil -extract "assets.$i.digest" raw "$RELEASE")"
        DMG_SHA256="${DMG_SHA256#sha256:}"
        break
    fi
    i=$((i + 1))
done

[ -n "$DMG_URL" ] || { echo "No .dmg in the latest release."; exit 1; }
[ -n "$DMG_SHA256" ] || { echo "The release has no checksum for the .dmg."; exit 1; }

echo "Downloading $(basename "$DMG_URL")…"
curl -fsSL "$DMG_URL" -o "$WORK/iconstate.dmg"

echo "Checking the SHA-256 checksum…"
echo "$DMG_SHA256  $WORK/iconstate.dmg" | shasum -a 256 -c - >/dev/null \
    || { echo "Checksum mismatch: the download is not the published release."; exit 1; }

MOUNT="$(hdiutil attach -nobrowse -readonly "$WORK/iconstate.dmg" | sed -n 's|.*\(/Volumes/.*\)|\1|p' | tail -1)"
trap 'hdiutil detach "$MOUNT" -quiet >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT

if [ -d "$TARGET" ]; then
    echo "Replacing the copy already in /Applications…"
    rm -rf "$TARGET"
fi

echo "Installing to ${TARGET}…"
cp -R "$MOUNT/$APP" /Applications/
xattr -dr com.apple.quarantine "$TARGET"

for BIN in /opt/homebrew/bin /usr/local/bin; do
    if [ -d "$BIN" ] && [ -w "$BIN" ]; then
        ln -sf "$TARGET/Contents/MacOS/iconstate" "$BIN/iconstate"
        echo "Linked the command line tool to $BIN/iconstate."
        break
    fi
done

echo
echo "Installed. Plug an iPhone in over USB, tap Trust on it, and open IconState."
open "$TARGET"
