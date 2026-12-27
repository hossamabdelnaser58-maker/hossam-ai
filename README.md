# HOSSAM AI Ultimate

HOSSAM AI Ultimate is being rebuilt on **AntiGem v2.0.9** as the Android coding workspace and agent foundation.

## Current development status

- Active implementation branch: `feat/hossam-ai-ultimate-antigem`
- The feature branch is isolated from `main`.
- The current CI workflow is review-only: it validates the patch and runs Android unit tests; it must not package or publish APKs.
- No APK is considered approved until source review, compatibility checks and device tests pass.

## Important compatibility and security notes

- The previously inspected APK used package ID `ai.hossam.ultimate`; the current AntiGem base uses `ai.antigem`. A package-ID mismatch prevents an in-place Android update and can make existing app data appear unavailable. Do not uninstall the installed app or clear its data.
- A release keystore was previously committed to the repository. Treat it as compromised. The feature branch removes the keystore file and no longer installs it from source. Do not reuse it. A replacement signing key must be planned against the existing installed app's signing certificate before any release.
- Removing the keystore from this branch does not erase it from the existing Git history. History cleanup and key rotation are still required.
- The existing Cloudflare Worker endpoint is outside this repository; its security and data-retention behavior are not verified.
- AntiGem is licensed under GPL-3.0. Preserve its license, notices and corresponding-source obligations in any redistribution. Review every dependency's license as well.

## CI

The `.github/workflows/android.yml` workflow is intentionally review-only. It runs patch validation and `:app:testDebugUnitTest`; it does not build, upload, sign or publish an APK.

## Implementation plan

See [HOSSAM_AI_ULTIMATE_PLAN.md](HOSSAM_AI_ULTIMATE_PLAN.md) for architecture, preservation constraints, phases and release gates.

## Upstream

- AntiGem: https://github.com/antigem/antigem
- Hermes Agent deployment starter: [hermes/README_AR.md](hermes/README_AR.md)

Hermes is currently a separate deployment starter, not an integrated Android agent backend. It must not be represented as integrated until an authenticated adapter and protocol tests exist.
