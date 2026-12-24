# HOSSAM AI

Android AI assistant project based on the open-source FlutterClaw project.

## Build
1. Open the **Actions** tab.
2. Select **Build HOSSAM AI Android**.
3. Press **Run workflow**.
4. When it completes, download **HOSSAM-AI-Android-and-Source** from the run summary.

The workflow also runs on pushes to `main`.

## Important
- Upstream is early alpha; builds and features may be unstable.
- The workflow tracks upstream `master`; review upstream changes before distributing releases.
- Many AI providers require API keys. Some offer free tiers/models, but not every API is free.
- The app requests sensitive permissions for optional device capabilities. Grant only what you use.
- Retain the upstream MIT license and copyright notice when redistributing source.
- This repository contains the build pipeline; no APK is claimed until a workflow succeeds.

## Upstream
https://github.com/flutterclaw/flutterclaw

## Hermes Agent backend (new)

A deployment starter kit for the official Nous Research Hermes Agent is available in [`hermes/`](hermes/README_AR.md).

- [Arabic deployment guide](hermes/README_AR.md)
- [Docker Compose](hermes/compose.yaml)
- [Hermes configuration template](hermes/config.yaml.example)

**Architecture note:** the existing Android APK workflow still builds the current FlutterClaw-based client. The Hermes backend is a separate self-hosted service. The current Android client is not yet wired to Hermes' gateway protocol; do not treat this repository as a completed Hermes-branded APK. Remote access requires HTTPS and authentication. Keep all credentials out of Git.
