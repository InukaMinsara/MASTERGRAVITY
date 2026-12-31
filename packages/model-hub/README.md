# MASTERGRAVITY Model Hub

Backend services for model discovery, strict free-only eligibility, agent-specific thinking/model assignments, intelligent text routing and creative generation.

## Primary chat and coding

- OpenRouter primary: `z-ai/glm-5.3:free`.
- GLM-5.3 is preferred for Chat, Architect, Planner, Coding, Debugging, Testing and Review.
- Thinking tiers: Low, Medium, High and Max. GLM's supported levels are Low, High and Max.
- Fallbacks are used only when the model is in a provider's current model catalogue and passes the free-only gate.
- Groq candidates include GPT-OSS 120B, GPT-OSS 20B and Qwen 3.8 27B, subject to owner confirmation of the no-billing free plan and local caps.
- NVIDIA Nemotron 3.5 Super VL 120B is listed as a free serverless endpoint. The adapter allows only this known model ID with zero-priced metadata and conservative local caps. Reasoning modes supported by its API are None, Low and High.
- Pollinations text models are discovered dynamically using the text model catalogue's `free=true` filter.
- Local inference: Ollama and LM Studio only on loopback.

## Creative model routing

| Modality | Preferred free model or route |
|---|---|
| Image | Pollinations `black-forest-labs/flux.1-schnell` if listed by the live free catalogue |
| Video | NVIDIA Cosmos3-Nano 16B hosted Free API Endpoint (trial terms apply); otherwise Pollinations live free video catalogue |
| Requested video model | NVIDIA Cosmos3-Super 64B is recorded as self-host-only; no managed hosted Super API endpoint is listed |
| 3D | Pollinations `sandflow/sand3d-instant-v1`, then `sandflow/dust-v1-9b` |
| Text-to-speech | Pollinations live free audio catalogue; Kokoro is an ordered preference |
| Transcription | Pollinations live free audio catalogue; Whisper/Microsoft/Gemini are ordered preferences |
| Music | Pollinations live free audio catalogue; Lyria/ElevenLabs/Stability are ordered preferences |
| Realtime | Pollinations live free realtime catalogue; no free model means no session |
| Embeddings | Pollinations `google/gemini-embedding-2` if listed free; local Ollama `qwen3-embedding:0.6b` fallback |

Preferences are not entitlements. Every Pollinations creative request rechecks the live `free=true` catalogue before sending the generation request. If a preferred model is absent from the live free list, it is not called.

NVIDIA labels Cosmos3-Nano as a Free API Endpoint, but the hosted model card also states that the service is governed by NVIDIA API Trial Terms. MASTERGRAVITY identifies it accurately as a distinct 16B Nano model, never as the requested 64B Super model. The Nano client uses only the official fixed NVIDIA endpoint and never falls back to a paid model. Availability and trial terms may change.

## Free-only rules

- OpenRouter: only explicit `:free` model IDs.
- Pollinations: only models returned by the live `free=true` catalogue. These are zero-price/no-surcharge, but a positive eligible Quest or paid balance is still required. Each account shares 20 requests/minute and 2,000 requests in any rolling 24 hours across all free models. Sandflow has stricter per-model and shared concurrency limits.
- Groq/Gemini: require explicit owner confirmation that the account is on a no-billing free tier and local caps.
- NVIDIA: only documented free-endpoint models and zero-priced model metadata; conservative local caps apply.
- Ollama/LM Studio: local loopback endpoints only.
- Unknown/paid models fail closed. No paid fallback is attempted.

## API credential safety

Credentials are referenced using `SecretStore` IDs and must be stored by the desktop shell in Windows Credential Manager/DPAPI. Never commit keys, tokens, .env files, or send secret values to the renderer. The repository is public at the time this README was written.

## API

- `createDefaultModelHub(secretStore, providerConfigs)`
- `registry.refresh()` and `registry.getFreeModels()`
- `assignments.get(role)` / `assignments.set(assignment)`
- `router.rank(role, options)`
- `executor.execute(role, request)`
- `creativeCatalog.discoverAll()` / `creativeCatalog.choose(modality, models)`
- `media.generateImage` / `generateVideo` / `generate3dFromImage` / `generateAudio` / `transcribeAudio` / `embed`
- `cosmosVideo.generateVideo` and `cosmosVideo.generateImageToVideo` use the distinct NVIDIA Cosmos3-Nano 16B free endpoint.
- `media.buildRealtimeSession` returns a main-process-only WebSocket configuration.
- `EmbeddingService` prefers live free Pollinations embeddings and then an already-installed local Ollama model.

## Remaining production integration

The desktop UI, Windows Credential Manager binding, SQLite-persistent quotas/agent assignments, WebSocket session transport, provider live smoke tests, and end-to-end Electron tests are separate integration tasks. The current shared quota ledger is process-local and resets on application restart; production must persist it in SQLite.
