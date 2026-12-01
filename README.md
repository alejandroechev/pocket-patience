# Pocket Patience

[Download the signed Android APK](https://github.com/alejandroechev/pocket-patience/releases/latest/download/Pocket-Patience.apk). Open the download and, if Android asks, allow your browser or file manager to install this app.

Play draw-one **Klondike** or **Pyramid** offline. Tap a card and then its destination or partner. **Games** switches between two independently saved deals or starts a fresh deal after confirmation. The last 40 moves can be undone, including after relaunch. **Display** adjusts card and text sizes separately; larger tables scroll sideways. Uninstalling or clearing app data removes your saves.

## Development

The UI and rules are plain browser modules in `web/`. Run `npm test` for the rules suite, or `python3 -m http.server 8000 --directory web` for a browser preview. For Android, install the [Tauri v2 Android prerequisites](https://v2.tauri.app/start/prerequisites/), then run `npm ci`, `npm run tauri -- android init`, and `npm run tauri -- android dev`.

The Android workflow builds a universal release APK for version tags (`v*`), signs it with the existing release key (`APK_KEYSTORE` base64, `APK_PASSWORD`, alias `patience`), verifies the signature, and publishes the APK and SHA-256 checksum. Preserve the signing key for updates; never commit signing material.
