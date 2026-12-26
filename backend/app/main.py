from __future__ import annotations

import hmac
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: str = "development"
    hossam_api_key: str = ""
    fcc_base_url: str = "http://127.0.0.1:8317/v1"
    fcc_api_key: str = ""
    request_timeout_seconds: float = 90.0


settings = Settings()
app = FastAPI(title="HOSSAM AI Cloud API", version="0.1.0")


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(system|user|assistant|tool)$")
    content: str | list[dict[str, Any]]


class ChatRequest(BaseModel):
    model: str = Field(min_length=1, max_length=160)
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)
    stream: bool = False
    temperature: float | None = Field(default=None, ge=0, le=2)
    max_tokens: int | None = Field(default=None, ge=1, le=32768)


def require_client_key(authorization: str | None = Header(default=None)) -> None:
    if not settings.hossam_api_key:
        if settings.app_env == "production":
            raise HTTPException(status_code=503, detail="API authentication is not configured")
        return
    supplied = (authorization or "").removeprefix("Bearer ").strip()
    if not supplied or not hmac.compare_digest(supplied, settings.hossam_api_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "hossam-ai-cloud-api", "version": "0.1.0"}


@app.post("/v1/chat/completions", dependencies=[Depends(require_client_key)])
async def chat_completions(payload: ChatRequest) -> dict[str, Any]:
    if payload.stream:
        raise HTTPException(status_code=501, detail="Streaming will be enabled in a later milestone")
    headers = {"Content-Type": "application/json"}
    if settings.fcc_api_key:
        headers["Authorization"] = f"Bearer {settings.fcc_api_key}"
    try:
        async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
            response = await client.post(
                f"{settings.fcc_base_url.rstrip('/')}/chat/completions",
                json=payload.model_dump(exclude_none=True),
                headers=headers,
            )
            response.raise_for_status()
            return response.json()
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Model gateway timed out") from exc
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"Model gateway returned HTTP {exc.response.status_code}") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Model gateway is unavailable") from exc
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Model gateway returned invalid JSON") from exc
