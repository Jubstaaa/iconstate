# IconState

The iPhone home screen editor Apple removed from iTunes, brought back — and it
sorts your apps into folders for you.

Plug the phone in over USB, read the whole layout, get a folder structure
proposed for it, preview it, apply it in one write, roll it back if you hate it.

<img src="docs/icon.png" width="96" align="right" alt="">

<a href="https://alternativeto.net/software/iconstate/about/"><img src="https://alternativeto.net/static/badges/badge-compact-color.svg" alt="IconState on AlternativeTo" width="160"></a>

<img src="docs/social-preview.png" alt="IconState: rearrange your iPhone home screen from your Mac. Drag icons and folders, sort apps into folders, write it back.">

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

## Getting started

> macOS arm64 only for now. USB only — SpringBoard's layout service is not
> reachable over the network. No jailbreak: this speaks the same lockdown
> service Finder uses to back your phone up.

```bash
curl -fsSL https://raw.githubusercontent.com/Jubstaaa/iconstate/main/scripts/install.sh | bash
```

That downloads the latest release, checks it against the SHA-256 checksum GitHub
publishes for the asset, puts it in `/Applications` and opens it. Then plug an
iPhone in over USB and tap Trust on the phone.

The script is [sixty lines you can read first][install]. It exists because of
the last thing it does: the build is not signed with an Apple developer
certificate, and recent macOS calls unsigned downloads *damaged* rather than
asking, so the quarantine flag has to be cleared.

Signing properly needs a paid Apple Developer membership, which costs $99 a year
— exactly $99 more than this project has ever had. Until then, this is the honest
version of "double-click to install". There is a sponsor button at the top of
this page. I am not saying the two facts are related. I am saying one of them is
$99.

After that the app updates itself: when a new release is out it says so and
installs it in place.

Prefer to do it by hand? Take the `.dmg` from [releases][releases], compare
`shasum -a 256` of it with the SHA-256 shown next to the asset, drag the app
across, then run:

```bash
xattr -dr com.apple.quarantine /Applications/IconState.app
```

[install]: scripts/install.sh
[releases]: https://github.com/Jubstaaa/iconstate/releases

## Usage

### The desktop app

The app is the point: a real iPhone home screen you can rearrange with a mouse.
The icons are the device's own PNGs and the grid is the size SpringBoard says it
is — four columns by six rows on this phone, not a number someone typed in.

The wallpaper is not read from the device at all. `getHomeScreenWallpaperPNGData`
returns a stale copy on iOS 26 — the same bytes every time, verified by hashing
repeated fetches, and not what is actually on the phone. Wallpapers moved to the
poster system in iOS 16 and this SpringBoard command never followed;
`getWallpaperInfo` is worse, it closes the connection for every name. Since the
answer is wrong anyway, the editor ships one of its own in
`app/src/assets/wallpaper.svg`. Apple's own wallpapers are not an option: they
are copyrighted and cannot be redistributed here.

The window *is* the phone. It has no decorations and no background: the title
bar and the device are two floating pieces with the desktop showing between
them, the way the Simulator does it. The title bar carries the device name, the
iOS version, and three buttons — sort into folders, read the phone again, review
changes. Everything else lives in the right-click menu.

Transparency on macOS needs Tauri's `macOSPrivateApi`, which rules out the Mac
App Store; this ships through GitHub Releases, so that is not a constraint.

Drawing the frame by hand was a choice, not a gap. `devices.css` has a good
iPhone 14 Pro, but it resets `.device *` to `display: block`, which flattens
every grid and flex box on the screen, and its frame is a fixed 428x868 that
cannot take the grid dimensions the device reports. MagicUI's iPhone is an SVG
that accepts an image or a video, not a live surface to drag icons around in.
Apple's Design Resources are Sketch and Figma files, and shipping Apple's device
art in an open source repo is a licensing problem.

Press and hold to drag; a quick click opens a folder. Drop an icon on the middle
of another to make a folder, on its edge to slot in beside it, on a folder to
file it there. Click to select, ⌘-click or shift-click for several, ⌘G to fold
the selection into one folder. Arrow keys or a two-finger swipe move between
pages, ⌘Z undoes.

Pages sit side by side behind one native horizontal scroller with CSS scroll
snapping, so the swipe, the momentum and the settle are the browser's own. An
earlier version animated the transition by hand and it never felt right; the fix
was to delete it rather than tune it.

Nothing is written until Review changes, which lists every app that moves and
where to.

```bash
cd app && bun install && bun run tauri dev
```

One binary, nothing to stage beside it.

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

`apply` will not write a plan that drops an app, places one twice, names one
that is not installed or overflows the grid the phone reports. SpringBoard
answers a write with nothing, so after writing it reads the layout back; if an
app went missing on the way, the backup goes straight back on.

The install script links the binary to `iconstate` on your `PATH`. By hand:

```bash
ln -s /Applications/IconState.app/Contents/MacOS/iconstate /usr/local/bin/iconstate
```

### How apps get sorted

`app/src/lib/rules.ts` maps bundle identifiers to folder names. It ships with
Apple's own apps only: they are on every iPhone, and which ones a person has says
nothing about them. Arrange a home screen the way you like it, pick **Make this
layout my rules** from the right-click menu, and your folders are written to
`~/.iconstate/rules.json` and used for every sort after that.

Keying on bundle identifiers rather than display names matters more than it
looks: a phone can carry two apps with the same display name, and WhatsApp ships
with an invisible character in its.

Apps the table does not know go into an `Unsorted` folder. Assignments are a
plain `{"com.example.app": "Games"}` map layered on top of the offline table,
and the plan is rebuilt with them.

"Sort, looking up unknown apps" fills those in from the App Store's own category, through the public
iTunes lookup endpoint. No account, no API key, no model — every user gets the
same answer, and answers are cached in `~/.iconstate/genres.json` so a bundle
identifier is only ever asked about once.

`app/src/lib/genres.ts` maps a store genre to a folder. The table is
ordered from specific to generic and that order *is* the algorithm: an app lists
several genres and the one the store calls primary is regularly the vaguer of
them — Instagram leads with Photo & Video rather than Social Networking. Reading
table in order rather than trusting the app's own ordering puts both under
Social, which is where a person would look for them.

## What the device will and will not do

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
maintainer's self-hosted [GlitchTip](https://glitchtip.com), through the
official Sentry SDK and
[`tauri-plugin-sentry`](https://github.com/getsentry/sentry-tauri). A report
holds the error, where in the code it happened, and the app, macOS and webview
versions. It never holds your name, your Mac's name or home folder path, the
iPhone's layout or serial number, breadcrumbs or a memory dump; `app/src-tauri/src/reporting.rs`
removes them before anything is sent. Builds without the `GLITCHTIP_DSN`
variable, such as your own, have no address to send to.

## Development

### Where things live

| Path | What it is |
|---|---|
| `app/src/lib/` | the layout engine: pure JSON in, JSON out, no device, fully tested |
| `app/src/features/` | the editor — the phone frames, drag and drop, the diff sheet |
| `app/src/hooks/` | the app's state split into hooks: busy guard, device polling, progress feed, layout, planner, updates |
| `app/test/` | test support: loads the real fixtures from `reference/fixtures/` |
| `app/src-tauri/src/device/` | `connection` finds the phone, `springboard` speaks to it, `icons` keeps the icon cache; thin on purpose, tested by hand |
| `app/src-tauri/src/cli.rs` | the command line, parsed with `clap` |
| `app/src-tauri/src/atomic.rs` | replacing a file through a temporary file and a rename, used for backups, rules and caches |
| `app/src-tauri/examples/` | `probe` and `restore`: developer tools for poking a real phone (`cargo run --example probe`), not part of the app |
| `app/src-tauri/src/` | backups and the App Store lookup, next to the Tauri shell |
| `reference/` | real-device fixtures the tests run against |
| `scripts/` | the install script, bundle verification and version stamping |

There is one validator. What SpringBoard would reject (an app lost or placed twice, a page, dock or folder over capacity) is checked in `app/src-tauri/src/plan.rs`, which the window's `apply_layout` command and the command line both run before anything is written; TypeScript has no second copy. The grid counts both sides derive from the phone's metrics are pinned by `reference/fixtures/grid-limits.vectors.json`, which a Rust test and a TypeScript test both read, and `reference/fixtures/planned-from-sorted-two-pages.json` is the TypeScript planner's output that a Rust test runs through the validator.

The order of `RULES` and of the genre table is part of the algorithm (the first matching genre wins, and rules rank by position), which is why they are ordered lists rather than objects whose keys a linter may sort.

The split is the whole architecture: CI has no phone, so everything that can be
tested without one lives in `app/src/lib/` and never imports a Tauri command.

It used to be a frozen Python CLI running as a sidecar. That worked, but it put
46MB and a second process between the window and the phone for code that is a
few hundred lines. The device layer is Rust now, over the [`idevice`][idevice]
crate, and the layout engine is TypeScript in the app itself.

[idevice]: https://github.com/jkcoxson/idevice

### Tests

```bash
cd app && bun run format:check && bun run lint && bun run typecheck && bun run test && bun run knip && bun run jscpd && bun run depcruise
cd app/src-tauri && cargo test   # the backup, command line and plan checks
```

CI runs both on every pull request, along with clippy, `rustfmt` and a
dependency audit for each side.

The load-bearing ones run the real fixtures in `reference/fixtures/` through the
planner and assert that planning is idempotent, that every app is placed exactly
once, and that a state does not differ from itself. If those ever fail, nothing
may be written to a phone.

## Sponsoring

[GitHub Sponsors][sponsor] · [Buy me a coffee][coffee]

Coffee keeps the thing being written. Ninety-nine dollars' worth of coffee gets
it signed, and then nobody has to run `xattr` again.

[sponsor]: https://github.com/sponsors/Jubstaaa
[coffee]: https://buymeacoffee.com/jubstaa

## License

MIT
