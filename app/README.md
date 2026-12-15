# Fond Mobile App

Standalone Expo 58 / React Native 0.88.1 native client for **Fond Blueprint** (`Meals`, `Today`, `Train`, and `Kitchen`), connecting over Tailnet HTTPS to `https://dev-hub.taild8ff28.ts.net:8449` (or a local Blueprint server for Simulator development).

## Setup

```sh
cd app
bun install
bun run typecheck
```

## Run in iOS Simulator (local server)

Start the Blueprint server in another terminal:

```sh
python3 -I blueprint/scripts/server.py --host 127.0.0.1 --port 8765
```

Then boot the app against localhost:

```sh
cd app
APP_VARIANT=development EXPO_PUBLIC_API_ORIGIN=http://127.0.0.1:8765 bun run ios
```

You can also switch the API URL anytime inside the app by tapping the server status pill in the top header (with one-tap presets for **Tailnet Production** and **Local Simulator**).

## iOS TestFlight (Local Signed Build + Upload)

```sh
cd app
./scripts/testflight-local.sh build
./scripts/testflight-local.sh upload
```

Or run both in one step:

```sh
./scripts/testflight-local.sh all
```

- Bundle ID: `dev.eggdev.fond` (`dev.eggdev.fond.dev` when `APP_VARIANT=development`)
- Owner: `beggers23`
- Export compliance: `ITSAppUsesNonExemptEncryption: false` (no manual TestFlight prompts)

## Android / Peloton APK

Build an internal sideloadable APK (works on Android phones, tablets, and Peloton screens):

```sh
cd app
bun run build:android
```
