# Genesis Sound Lab

A small 16-bit inspired music workstation for Windows and Android.

## Features
- 16-step sequencer with FM lead, FM bass, and PSG square voices.
- Tempo control and live playback through Web Audio.
- Export a VGM 1.71 file containing YM2612 and SN76489 register commands.
- Shared interface for desktop and Android builds.

## Build locally
```sh
npm install
npm run build
```

Desktop installer (Windows):
```sh
npx electron-builder --win nsis
```

Android APK:
```sh
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

## GitHub Actions
Every push to `main` starts Windows and Android builds. Open the repository's **Actions** tab, select the completed run, and download:
- `Genesis-Sound-Lab-Windows-EXE`
- `Genesis-Sound-Lab-Android-APK`

You can also start a build manually with **Actions → Build Windows EXE and Android APK → Run workflow**.

## VGM compatibility note
The export is a VGM 1.71 chip-command recording targeting the Mega Drive / Genesis YM2612 and SN76489 chips. It is intended for VGM-compatible players and emulators. It is not a ROM, a game-specific sound-driver module, or a cartridge-ready soundtrack. The built-in browser preview uses simple Web Audio oscillator approximations rather than a cycle-accurate Genesis emulator.

## License
This project is provided as-is for personal experimentation.
