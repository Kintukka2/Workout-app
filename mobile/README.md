# SOMA for Android

This folder wraps the web app in `../app` as an installable Android package
with [Capacitor](https://capacitorjs.com). The package holds every file the
app needs, so it works with no connection and no hosting.

## Build

```sh
# once per machine
(cd ../app && npm ci && node scripts/build-exercise-library.mjs)
npm ci

# debug build
./build-apk.sh

# release build, signed with your own key
SOMA_KEYSTORE=/path/outside/the/repo/soma.p12 SOMA_KEYSTORE_PASS=... ./build-apk.sh release
```

Needs Node 24 or newer, JDK 21 and the Android SDK (`ANDROID_HOME`) with
platform `android-37` and build-tools `36.0.0`. Output lands in `build/`.

Create a signing key once and keep it somewhere safe. Android only installs an
update over an existing copy when both are signed with the same key:

```sh
keytool -genkeypair -keystore soma.p12 -storetype PKCS12 -alias soma \
  -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 10000 \
  -dname "CN=SOMA" -storepass:env SOMA_KEYSTORE_PASS -keypass:env SOMA_KEYSTORE_PASS
```

## What differs from the web app

| | Web app in Chrome | Android package |
|---|---|---|
| Updates | A new build is offered inside the app | Install a newer package over the old one |
| Service worker | Caches the app for offline use | Not used; the files are in the package |
| Back gesture | Chrome's `CloseWatcher` closes sheets | The shell reports Back to `src/app/native.ts` |
| Exports and backups | Downloaded by the browser | Written to `Documents/SOMA/` |
| Haptics, camera | Chrome's own permissions | `VIBRATE` and `CAMERA` in the manifest |

The web code never imports Capacitor. The native bridge injects
`window.Capacitor`, and `../app/src/app/native.ts` is the only file that
talks to it.

## Fixed for the life of the app

Do not change these after the first install. Android treats a different
package id as a different app, and the WebView stores data per origin.

- Package id `app.soma.personal` (`capacitor.config.ts`, `android/app/build.gradle`)
- Origin `https://localhost` (`server.androidScheme`, `server.hostname`)
- The signing key

System backup is switched off (`android:allowBackup="false"`): the app's data
leaves the phone only through its own export.
