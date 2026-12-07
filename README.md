# Solitarios

[Descargar el APK firmado para Android](https://github.com/alejandroechev/pocket-patience/releases/latest/download/Solitarios.apk). Si ya tienes Pocket Patience, instala la actualización sin desinstalar la versión anterior para conservar tus partidas.

Juega sin conexión a **Klondike**, **Pirámide**, **Spider** de un palo, **FreeCell**, **Acordeón**, **Golf** y **Montecarlo**. En **Otros Juegos** puedes cambiar de modalidad sin perder tu partida. Toca **Nuevo** para empezar otra partida de la modalidad actual. Puedes deshacer los últimos 40 movimientos, incluso después de cerrar la aplicación. En **Pantalla** puedes ajustar por separado el tamaño de las cartas y del texto.

En **Pantalla**, la **Letra de las cartas** agranda el valor y el palo sin ocultar columnas, incluso en Spider. El tamaño del texto de los menús se ajusta aparte. Para agrandar las cartas completas, gira el teléfono o elige **Ampliar mesa** y desliza la mesa hacia los lados.

## Development

The UI and rules are plain browser modules in `web/`. Run `npm test` for the rules suite, or `python3 -m http.server 8000 --directory web` for a browser preview. For Android, install the [Tauri v2 Android prerequisites](https://v2.tauri.app/start/prerequisites/), then run `npm ci`, `npm run tauri -- android init`, and `npm run tauri -- android dev`.

The Android workflow builds a universal release APK for version tags (`v*`), signs it with the existing release key (`APK_KEYSTORE` base64, `APK_PASSWORD`, alias `patience`), verifies the signature, and publishes the APK and SHA-256 checksum. Preserve the signing key for updates; never commit signing material.
