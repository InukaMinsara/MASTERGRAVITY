# MASTERGRAVITY

A Windows-first agentic desktop IDE. The first implementation milestone is a provider-neutral **free-only Model Hub**.

## Model Hub

- OpenRouter GLM-5.3 Free is the primary Chat and Coding model.
- Thinking tiers: Low / Medium / High / Max.
- Live model discovery and capability-aware routing.
- Strict free-only eligibility and fallback; no paid model is called automatically.
- Groq and NVIDIA text fallbacks require account-owner free-tier confirmation and request caps.
- Pollinations creative catalog discovery across image, video, audio, realtime, 3D and embeddings.
- FLUX.1 Schnell is the preferred image model when the live Pollinations free catalogue lists it.
- Sandflow Instant and Dust are the preferred free 3D models.
- Pollinations free video/audio/realtime/embedding models are discovered dynamically.
- NVIDIA Cosmos3-Super 64B is marked self-host-only; Cosmos3-Nano hosted Preview is trial-only and excluded from free-only routing.
- Ollama/LM Studio are local-only adapters; Ollama Qwen3 embedding is the local embedding fallback.

## Free-only guarantees and limits

- OpenRouter: explicit `:free` model variants only.
- Pollinations: live `free=true` catalogue only. Zero-price free models still require positive eligible Quest or paid balance; free usage is subject to account-wide limits (20 RPM / 2,000 rolling 24-hour requests) and model-specific restrictions.
- Groq/NVIDIA/Gemini: require explicit owner confirmation that the account is on a no-billing free tier; provider APIs do not expose billing status in model discovery.
- Ollama/LM Studio: loopback endpoints only.
- Unknown/paid endpoints are rejected. There is no paid fallback.
- API keys are never stored in source files. Store them through the desktop shell's OS credential vault.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
```

The Model Hub is a backend foundation, not yet a complete desktop IDE. Electron UI, native credential storage, persistent SQLite quotas, browser/terminal integration, and live provider smoke tests remain to be implemented.
