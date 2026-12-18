# IconState

The iPhone home screen editor Apple removed from iTunes, brought back — and it
sorts your apps into folders for you.

Plug the phone in over USB, read the whole layout, get a folder structure
proposed for it, preview it, apply it in one write, roll it back if you hate it.

<img src=".github/assets/icon.png" width="96" align="right" alt="">

<a href="https://alternativeto.net/software/iconstate/about/"><img src="https://alternativeto.net/static/badges/badge-compact-color.svg" alt="IconState on AlternativeTo" width="160"></a>

<img src=".github/assets/social-preview.png" alt="IconState: rearrange your iPhone home screen from your Mac. Drag icons and folders, sort apps into folders, write it back.">

The icons are the phone's own PNGs and the grid is the size SpringBoard reports
— every page is drawn as its own device, side by side, and you drag between
them.

## Features

- **Drag and drop** icons, folders and the dock, across pages, with undo
- **Sort into folders** for you, from a built-in table for Apple's apps and, if
  you ask, the App Store's own category for everything else
- **Make this layout my rules** remembers your folders, so the next sort files
  new apps where you would have
- **Review changes** shows every move before anything is written, a backup is
  taken first, and **Undo last write to iPhone** puts the old layout back

## Architecture

```mermaid
flowchart LR
    ui[React editor in Tauri] -->|commands| rust[Rust core]
    cli[iconstate CLI, same binary] --> rust
    ui --> engine[Layout engine app/src/lib]
    rust --> plan[plan.rs validator]
    rust --> backup[Backups ~/.iconstate]
    rust --> catalog[iTunes lookup, cached]
    rust --> device[device: connection, springboard, icons]
    device -->|USB lockdown, idevice crate| phone[iPhone SpringBoard]
```

One Tauri binary is both the window and the command line. The layout engine (sorting, planning, diffing) is TypeScript in `app/src/lib/`: pure JSON in and out, no device, fully tested. The Rust side talks to the phone over the [`idevice`](https://github.com/jkcoxson/idevice) crate, keeps backups and the App Store cache, and runs the one validator.

- CI has no phone, so everything testable without one lives in `app/src/lib/` and never imports a Tauri command; the device layer is thin on purpose and tested by hand.
- There is one validator: `plan.rs` rejects a plan that loses or duplicates an app or overflows a page, dock or folder, for both the window and the CLI. Shared vectors in `reference/fixtures/` keep the Rust and TypeScript grid maths equal.
- The order of `RULES` and of the genre table is the algorithm (first match wins), so they are ordered lists, not objects a linter may sort.
- It used to be a frozen Python sidecar: 46 MB and a second process for a few hundred lines of code.
- The window frame is drawn by hand: `devices.css` flattens grids and has a fixed size, MagicUI's iPhone takes only an image, and Apple's device art cannot be redistributed. Transparency needs Tauri's `macOSPrivateApi`, which is fine outside the Mac App Store.

## Getting started

macOS arm64 only, over USB; no jailbreak, it speaks the same lockdown service Finder uses for backups.

```bash
curl -fsSL https://raw.githubusercontent.com/Jubstaaa/iconstate/main/scripts/install.sh | bash
```

The [install script](scripts/install.sh) downloads the latest release, checks its SHA-256 against the one GitHub publishes, moves it to `/Applications`, links `iconstate` onto your `PATH` and clears the quarantine flag: the build is not signed with an Apple certificate (that costs $99 a year), so recent macOS calls it damaged instead of asking. After that the app updates itself.

By hand: take the `.dmg` from [releases](https://github.com/Jubstaaa/iconstate/releases), compare `shasum -a 256` with the published SHA-256, drag the app across and run `xattr -dr com.apple.quarantine /Applications/IconState.app`.

## Usage

### The desktop app

Plug the phone in, tap Trust, and the window shows every home screen page side by side with the phone's own icons on the grid SpringBoard reports. Press and hold to drag; drop on the middle of an icon to make a folder, on its edge to slot beside it, on a folder to file it. ⌘-click or shift-click selects several, ⌘G folds them into one folder, arrow keys or a two-finger swipe change pages, ⌘Z undoes. Nothing is written until Review changes, which lists every move; a backup is taken first and **Undo last write to iPhone** puts it back.

The wallpaper is the app's own: on iOS 26 `getHomeScreenWallpaperPNGData` returns a stale copy and `getWallpaperInfo` closes the connection, and Apple's wallpapers cannot be redistributed.

### From the command line

The same binary runs without the window when it is given a command. Every
command prints JSON, so a script or an agent can do what the editor does:

```bash
iconstate snapshot --output now.json   # save the layout
# edit now.json — or have something edit it for you
iconstate check now.json               # every app placed once, fits the grid
iconstate apply now.json               # back up, write, read back
iconstate restore                      # put the layout before the last write back
```

`devices` and `backups` list what they say; `--device UDID` picks a phone when
more than one is plugged in. Exit status is 0 when it worked, 1 when something
failed and 2 when a plan was refused.

If you requested a change and the phone still reports the previous layout,
`apply` and `restore` exit with status 1. Read the phone again before retrying.
On success, `adjusted: false` means the arrangement matches the plan.
`adjusted: true` means all requested apps are present but the layout differs,
for example because iOS added icons. Use `snapshot` to see the result.

`apply` will not write a plan that drops an app, places one twice, names one
that is not installed or overflows the grid the phone reports. IconState sends
the layout as a binary plist and waits up to two seconds for SpringBoard's
optional reply. It then reads the layout back on a fresh connection. If an app
went missing on the way, the backup goes straight back on.

Without the install script, link it yourself: `ln -s /Applications/IconState.app/Contents/MacOS/iconstate /usr/local/bin/iconstate`.

### How apps get sorted

`app/src/lib/rules.ts` maps bundle identifiers to folders and ships with Apple's apps only. **Make this layout my rules** in the right-click menu saves your own folders to `~/.iconstate/rules.json` for every later sort. Bundle identifiers, not display names, because two apps can share a name and WhatsApp's carries an invisible character.

Unknown apps go to `Unsorted`, or, with "Sort, looking up unknown apps", to a folder from their App Store genre through the public iTunes lookup (no account or key, cached in `~/.iconstate/genres.json`). `app/src/lib/genres.ts` reads the genres from specific to generic, because the store's primary genre is often the vaguer one: Instagram leads with Photo & Video, not Social Networking.

### What the device will and will not do

Measured on a real iPhone, not guessed:

**Works** — reading the whole layout, writing it back atomically, creating and
naming folders, moving apps between them, editing the dock, adding an app that
is installed but not on any page.

**Does not work** — widgets (the icon state does not carry them), removing an
app from the home screen (iOS puts it back on a new page), free icon placement,
tinted/clear/large icon modes, anything over the network, Screen Time usage data.

Free placement is worth spelling out, because the format looks like it should
support it. Since iOS 18 an icon can sit anywhere on a page with gaps around it,
but `getIconState` never reports one: `formatVersion` 2 returns a flat list, and
1 and 3 return a fixed grid whose trailing cells are `false` — filler, not gaps,
and they stay `false` no matter where the icon actually sits. Writing a gap was
tried four ways (a `false` in the flat list, and a row matrix under formatVersion
1, 3 and 4); SpringBoard accepts every one of them and left-aligns the icons
anyway. Formats 1 and 3 also report every folder as an empty cell, so they carry
strictly less than format 2. The placement lives somewhere this service cannot
see.

## Error reports

Off unless you turn them on: **Help → Send Error Reports**. The choice is kept
in `~/.iconstate/settings.json` and applies the next time IconState opens.

When on, a Rust panic or an error in the window sends a report to the
maintainer's [Sentry](https://sentry.io) project in its EU region, through the
official Sentry SDK and
[`tauri-plugin-sentry`](https://github.com/getsentry/sentry-tauri). A report
holds the error, where in the code it happened, and the app, macOS and webview
versions. It never holds your name, your Mac's name or home folder path, the
iPhone's layout or serial number, breadcrumbs or a memory dump; `app/src-tauri/src/reporting.rs`
removes them before anything is sent. Builds without the `SENTRY_DSN`
variable, such as your own, have no address to send to.

## Development

Everything except the desktop window runs in Docker.

```bash
docker compose up --watch
```

This installs the frontend dependencies inside the container and runs the frontend tests in watch mode. The first run also installs the lefthook hooks, which run in the container: before every commit ESLint and Prettier fix the staged files, and before every push `bun run typecheck` runs; if the hooks are missing, write them with `docker compose run --rm dev bunx lefthook install`. CI is the full check; `bun run verify` runs the same steps locally (format, lint, typecheck, test, knip, jscpd, depcruise and build, then `cargo fmt`, `cargo clippy` and `cargo test` against the Linux build of the crate), so run it before pushing a large change:

```bash
docker compose run --rm dev bun run verify
```

`tauri dev` is the one exception, because a container cannot open a macOS window. It runs on the host with Bun and rustup; rustup installs the Rust version pinned in `rust-toolchain.toml` on first use:

```bash
cd app && bun install && bun run tauri dev
```

CI also runs the checks on macOS, where clippy sees the macOS-only code, and a dependency audit for each side. The load-bearing tests run the real fixtures in `reference/fixtures/` through the planner: planning is idempotent, every app is placed exactly once, and a state does not differ from itself. If those fail, nothing may be written to a phone. `cargo run --example probe` pokes a real phone during development.

## Deployment

Releases come from release-please, the `release` job of `ci.yml` that runs once `check` passed: merging its release pull request sets the version in `app/package.json` (which `tauri.conf.json` reads), `Cargo.toml` and `Cargo.lock` (`release-please-config.json`), writes `app/CHANGELOG.md` from the conventional commits, and opens a draft GitHub release with its tag. The tag runs `release.yml`, which builds the app and `.dmg` with the signed updater manifest into that draft puts the install notes (`.github/release-notes.md`) above the changes and publishes the release once every step passed; installed copies then see the update. A failed build leaves the draft unpublished.

## Sponsoring

[GitHub Sponsors][sponsor] · [Buy me a coffee][coffee]

Coffee keeps the thing being written. Ninety-nine dollars' worth of coffee gets
it signed, and then nobody has to run `xattr` again.

[sponsor]: https://github.com/sponsors/Jubstaaa
[coffee]: https://buymeacoffee.com/jubstaa

## License

[MIT](LICENSE)
