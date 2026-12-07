Rearrange an iPhone home screen from a Mac. Plug the phone in over USB, drag icons and folders with a mouse, and write it back — after a backup and a diff you have to confirm.

**Install it with one line.** The build is unsigned, and recent macOS calls unsigned downloads _damaged_ rather than asking, so the quarantine flag has to be cleared:

```bash
curl -fsSL https://raw.githubusercontent.com/Jubstaaa/iconstate/main/scripts/install.sh | bash
```

**Needs** macOS 12 or later, Apple silicon, and a USB cable.
