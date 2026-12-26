# HOSSAM AI Ultimate

HOSSAM AI is being developed as a cloud-first Android/Web assistant, coding workspace, and multi-agent platform.

## Approved product decisions
- Hosting: cloud-first.
- Models: hybrid; free options first, paid providers optional, local models as a later option.
- Android builds: GitHub Actions.
- Product scope: general AI assistant + coding agent + task agents.

## Repository status
This repository currently contains:
- An Android build workflow at `.github/workflows/android.yml` that clones and patches the AntiGem upstream project. This is an interim client build pipeline, not yet the final HOSSAM AI client.
- A separate Hermes Agent deployment starter under `hermes/`. The Android client is not yet connected to Hermes.
- The first HOSSAM Cloud API foundation under `backend/`, with an OpenAI-compatible chat route that forwards to an FCC-compatible model gateway.
- Docker deployment scaffolding under `deploy/`.
- Backend CI under `.github/workflows/backend-ci.yml`.

## Start the backend
1. Copy `.env.example` to `.env` on your server.
2. Set a strong, private `HOSSAM_API_KEY`.
3. Configure `FCC_BASE_URL` for your running model gateway.
4. Run `docker compose -f deploy/docker-compose.yml up --build -d`.
5. Check `/health` on the local API port.

Do not commit `.env`, API keys, OAuth tokens, or session files. Keep the API bound to localhost behind HTTPS and an authenticated reverse proxy or secure tunnel.

## Important limitations
The cloud API foundation is not yet a complete product. Android integration, user accounts, persistent chat history, file processing, streaming, agent execution with approval gates, deployment automation, and end-to-end APK/device tests remain to be implemented. No production deployment or working APK is claimed by this commit.

## Upstream projects and licenses
- AntiGem: https://github.com/antigem/antigem (the current interim Android workflow pins v2.0.9; review its GPL-3.0 terms before redistribution).
- Hermes Agent: https://github.com/NousResearch/hermes-agent (separate backend starter; review its current license and deployment docs).
- Free Claude Code: https://github.com/Alishahryar1/free-claude-code (candidate model-gateway integration; compatibility and license review are still required before adoption).
