import asyncio
import json
import time
from abc import ABC, abstractmethod
from collections.abc import AsyncGenerator
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import DEFAULT_MODELS, get_settings
from app.core.logging import logger


class AIServiceError(Exception):
    """Base error for AI provider failures."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class AIConfigurationError(AIServiceError):
    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=503)


class AIRateLimitError(AIServiceError):
    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=429)


class AITimeoutError(AIServiceError):
    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=504)


class AIProviderError(AIServiceError):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message, status_code=status_code)


class BaseAIProvider(ABC):
    """Abstract provider interface so OpenRouter or future gateways can swap cleanly."""

    @abstractmethod
    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> Dict[str, Any]:
        """Execute a non-streaming chat completion request."""

    @abstractmethod
    async def stream_chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> AsyncGenerator[str, None]:
        """Yield incremental content tokens from a streaming completion request."""


class OpenRouterProvider(BaseAIProvider):
    """OpenAI-compatible OpenRouter gateway client with retries, timeouts, and streaming."""

    def _get_headers(self) -> Dict[str, str]:
        settings = get_settings()
        if not settings.OPENROUTER_API_KEY.strip():
            raise AIConfigurationError(
                "OPENROUTER_API_KEY is not configured. Add a valid OpenRouter API key to your environment variables (.env) to enable live AI responses."
            )
        return {
            "Authorization": f"Bearer {settings.OPENROUTER_API_KEY.strip()}",
            "Content-Type": "application/json",
            "HTTP-Referer": settings.OPENROUTER_SITE_URL,
            "X-Title": settings.OPENROUTER_APP_NAME,
        }

    def _endpoint(self) -> str:
        settings = get_settings()
        return f"{settings.OPENROUTER_BASE_URL.rstrip('/')}/chat/completions"

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> Dict[str, Any]:
        settings = get_settings()
        chosen_model = model or settings.OPENROUTER_DEFAULT_MODEL
        headers = self._get_headers()
        payload = {
            "model": chosen_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": False,
        }

        last_error: Optional[Exception] = None
        for attempt in range(settings.AI_MAX_RETRIES + 1):
            start = time.perf_counter()
            try:
                async with httpx.AsyncClient(
                    timeout=settings.AI_REQUEST_TIMEOUT_SECONDS
                ) as client:
                    resp = await client.post(
                        self._endpoint(), headers=headers, json=payload
                    )

                latency_ms = int((time.perf_counter() - start) * 1000)

                if resp.status_code == 401:
                    raise AIConfigurationError(
                        "OpenRouter rejected the API key (401 Unauthorized). Please check OPENROUTER_API_KEY."
                    )
                if resp.status_code == 429:
                    if attempt < settings.AI_MAX_RETRIES:
                        await asyncio.sleep(1.2 * (attempt + 1))
                        continue
                    raise AIRateLimitError(
                        "OpenRouter rate limit reached (429). Please retry in a few moments."
                    )
                if resp.status_code >= 500:
                    if attempt < settings.AI_MAX_RETRIES:
                        await asyncio.sleep(1.0 * (attempt + 1))
                        continue
                    raise AIProviderError(
                        f"OpenRouter upstream service error ({resp.status_code})."
                    )
                if resp.status_code >= 400:
                    detail = self._extract_error_message(resp)
                    raise AIProviderError(
                        f"AI request failed ({resp.status_code}): {detail}",
                        status_code=502,
                    )

                data = resp.json()
                choices = data.get("choices") or []
                if not choices:
                    raise AIProviderError("AI provider returned an empty response.")
                content = (choices[0].get("message") or {}).get("content") or ""
                usage = data.get("usage") or {}
                return {
                    "content": content.strip(),
                    "model": data.get("model") or chosen_model,
                    "tokens_used": usage.get("total_tokens"),
                    "latency_ms": latency_ms,
                }
            except httpx.TimeoutException as exc:
                last_error = exc
                if attempt < settings.AI_MAX_RETRIES:
                    await asyncio.sleep(0.8 * (attempt + 1))
                    continue
                raise AITimeoutError(
                    "AI response timed out while waiting for OpenRouter."
                ) from exc
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt < settings.AI_MAX_RETRIES:
                    await asyncio.sleep(0.8 * (attempt + 1))
                    continue
                raise AIProviderError(
                    f"Network error connecting to OpenRouter: {exc}"
                ) from exc

        raise AIProviderError(f"AI request failed after retries: {last_error}")

    async def stream_chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> AsyncGenerator[str, None]:
        settings = get_settings()
        chosen_model = model or settings.OPENROUTER_DEFAULT_MODEL
        headers = self._get_headers()
        payload = {
            "model": chosen_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }

        try:
            async with httpx.AsyncClient(
                timeout=settings.AI_REQUEST_TIMEOUT_SECONDS
            ) as client:
                async with client.stream(
                    "POST", self._endpoint(), headers=headers, json=payload
                ) as resp:
                    if resp.status_code == 401:
                        raise AIConfigurationError(
                            "OpenRouter rejected the API key (401 Unauthorized)."
                        )
                    if resp.status_code == 429:
                        raise AIRateLimitError(
                            "OpenRouter rate limit reached (429). Please retry shortly."
                        )
                    if resp.status_code >= 400:
                        body = await resp.aread()
                        raise AIProviderError(
                            f"OpenRouter streaming error ({resp.status_code}): {body.decode('utf-8', errors='ignore')[:300]}"
                        )

                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data:"):
                            continue
                        raw = line[5:].strip()
                        if raw == "[DONE]":
                            break
                        try:
                            chunk = json.loads(raw)
                        except json.JSONDecodeError:
                            continue
                        choices = chunk.get("choices") or []
                        if not choices:
                            continue
                        delta = choices[0].get("delta") or {}
                        token = delta.get("content")
                        if token:
                            yield token
        except httpx.TimeoutException as exc:
            raise AITimeoutError(
                "AI streaming timed out while waiting for OpenRouter."
            ) from exc
        except httpx.HTTPError as exc:
            logger.warning("OpenRouter streaming transport error: %s", exc)
            raise AIProviderError(
                f"Network error streaming from OpenRouter: {exc}"
            ) from exc

    @staticmethod
    def _extract_error_message(resp: httpx.Response) -> str:
        try:
            data = resp.json()
            err = data.get("error")
            if isinstance(err, dict):
                return str(err.get("message") or err)
            return str(data)
        except Exception:
            return resp.text[:250]


class AIService:
    """High-level AI service managing provider status, models, and prompt execution."""

    def __init__(self, provider: Optional[BaseAIProvider] = None) -> None:
        self.provider: BaseAIProvider = provider or OpenRouterProvider()

    def get_status(self) -> Dict[str, Any]:
        settings = get_settings()
        configured = bool(settings.OPENROUTER_API_KEY.strip())
        return {
            "provider": "OpenRouter",
            "configured": configured,
            "base_url": settings.OPENROUTER_BASE_URL,
            "default_model": settings.OPENROUTER_DEFAULT_MODEL,
            "available_models": DEFAULT_MODELS,
            "status_message": (
                "OpenRouter gateway configured and ready."
                if configured
                else "OPENROUTER_API_KEY is not set. Configure it in .env to activate AI tutoring."
            ),
        }

    async def complete(
        self,
        system_prompt: str,
        history: List[Dict[str, str]],
        user_message: str,
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> Dict[str, Any]:
        messages = [{"role": "system", "content": system_prompt}]
        messages.extend(history)
        messages.append({"role": "user", "content": user_message})
        return await self.provider.chat_completion(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    async def stream(
        self,
        system_prompt: str,
        history: List[Dict[str, str]],
        user_message: str,
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 2048,
    ) -> AsyncGenerator[str, None]:
        messages = [{"role": "system", "content": system_prompt}]
        messages.extend(history)
        messages.append({"role": "user", "content": user_message})
        async for token in self.provider.stream_chat_completion(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        ):
            yield token


ai_service = AIService()
