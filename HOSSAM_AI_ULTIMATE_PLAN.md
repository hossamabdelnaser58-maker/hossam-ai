# HOSSAM AI Ultimate — implementation plan

**Selected base:** AntiGem v2.0.9  
**Working branch:** `feat/hossam-ai-ultimate-antigem`  
**Release policy:** no APK/release artifact until review and test approval  
**Data policy:** preserve existing user data; no destructive migration

## Non-negotiable compatibility gate

The previously inspected APK reported package ID `ai.hossam.ultimate`, while the AntiGem-based source currently uses the upstream namespace/package `ai.antigem`. These are not interchangeable for Android in-place updates. Before changing the application ID or installing an update, inspect the actual installed APK's package ID and signing certificate and compare them with the candidate build. Do not uninstall the installed app or clear its data as a workaround.

The repository also contained a committed Base64 release keystore. Treat that signing key as compromised. It has been removed from the feature branch and must not be reused for new distribution. A new signing key can break in-place updates unless the existing app's signing lineage/Play App Signing arrangement supports a safe rotation. Keep release signing disabled until this is resolved. Removing the file from this branch does not erase it from the existing `main` history; history cleanup and credential/key rotation remain separate security work.

## Target architecture

- **Android client:** AntiGem's editor, terminal, Git, browser and agent capabilities remain the product foundation.
- **HOSSAM experience layer:** consistent branded shell, Arabic/English language support, RTL-aware HOSSAM screens, accessible navigation, responsive states and a unified design system.
- **Conversation layer:** one conversation repository, explicit loading/error/retry/cancel states, streaming where the selected backend supports it, and persistent local history.
- **Provider gateway:** provider/model registry behind an authenticated HTTPS API; provider secrets stay server-side, never in the APK.
- **Agent layer:** retain AntiGem agents/tools; connect Hermes only through a tested adapter rather than claiming that a separate Docker deployment is already integrated.
- **Storage and migration:** preserve existing app data; migrations must be additive, versioned, tested and reversible where possible.

## Work phases

1. **Safety and baseline** — branch isolation, signing-key containment, package/certificate compatibility inventory, CI that cannot publish APKs.
2. **Build integration** — pinned AntiGem source, deterministic patching, dependency/license inventory, unit tests and reproducible build metadata.
3. **Product UI** — replace placeholder status/counts with real state; unify HOSSAM branding and navigation without hiding AntiGem's core tools; Arabic/English locale selection rather than forced Arabic.
4. **AI platform** — configurable provider/model routing, secure gateway contract, streaming, retries, cancellation and transparent privacy/retention disclosure.
5. **Agents and workspace** — projects/files/editor/terminal/Git/browser and permission-gated agent actions, with Hermes adapter only after protocol tests.
6. **Preservation and verification** — data migration tests, package/certificate comparison, Android unit/instrumentation tests, install/upgrade smoke tests on a real device.
7. **Review gate** — inspect branch diff and test reports; only after explicit review approval can a separate release workflow be designed.

## Current scope boundary

This first implementation commit establishes the isolated branch and safety gates. It does **not** claim that the complete product redesign, provider router, Hermes bridge, migration, device tests or APK are finished. The existing Cloudflare Worker implementation is not present in this repository, so its authentication, logging and retention behavior cannot yet be audited.
