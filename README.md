# MASTERGRAVITY

MASTERGRAVITY is a Windows-first agentic desktop IDE with a free-only multimodal AI Model Hub.

## Current build

The repository now contains:
- Electron + React + TypeScript desktop shell.
- Secure preload boundary (context isolation, sandbox, no renderer Node integration).
- Workspace explorer, Monaco editor, local save, and an integrated command terminal.
- AI chat panel with configurable thinking level.
- Provider settings and model discovery UI.
- Free-only model routing for OpenRouter, Groq, NVIDIA, Pollinations, Ollama and LM Studio.
- Creative Studio surfaces for image, video, 3D, audio, realtime text sessions and embeddings.
- Windows secureStorage-backed API key storage.\n- Project Source Control panel with status, diff, stage / unstage, commit and explicit push actions.\n- Sequential Architect → Planner → Coder → Reviewer Agent Studio.\n- Persistent local cloud request quota ledger stored atomically in the app's user-data folder.\n- Single-instance application lock to prevent multiple desktop instances from racing the quota ledger.
- Pollinations free-catalog checks, local request caps and asynchronous video-job polling.
- NVIDIA Cosmos3-Nano hosted endpoint integration, clearly separated from Cosmos3-Super.

## Preferred model configuration

### Chat and coding
- Primary: OpenRouter `z-ai/glm-5.3:free`.
- Low / High / Max are sent only when supported by the selected model.
- Free-capable fallbacks: Groq GPT-OSS 120B / 20B and Qwen 3.8 27B, subject to account free-plan attestation and local caps.
- NVIDIA Nemotron 3.5 Super VL is an optional free endpoint, gated behind user acknowledgement of NVIDIA API Trial Terms.

### Image
- Preferred: Pollinations `black-forest-labs/flux.1-schnell`, but only when returned by the live `free=true` catalog.

### Video
- Pollinations live free video models are discovered at runtime.
- NVIDIA hosted API alternative: Cosmos3-Nano 16B. This is NOT Cosmos3-Super 64B.
- Cosmos3-Super 64B is not wired as a hosted API because NVIDIA's current hosted endpoint reference does not list a managed Super API. Use a separately configured, local/self-hosted deployment only if the hardware and license allow it.

### 3D, audio, realtime and embeddings
- Pollinations is queried by modality using its live free catalogue.
- Sandflow free 3D models are subject to stricter per-model and account concurrency limits.
- Embeddings prefer an eligible Pollinations free model and may fall back to an already-installed loopback Ollama embedding model. No local model is downloaded automatically.

## Free-only and Quest rules

- OpenRouter: only explicit `:free` model IDs are eligible.
- Pollinations: only models returned by its live `free=true` catalogue are eligible. Zero-price generation may still require positive eligible Quest or plan balance.
- Groq / Gemini: disabled until the account owner confirms the applicable no-billing free tier and sets local request caps. Discovery APIs cannot independently inspect account billing.
- NVIDIA: only explicit known free API endpoints are eligible, with API Trial Terms acknowledgement and conservative local caps.
- Ollama / LM Studio: localhost/loopback endpoints only.
- There is no automatic paid-model fallback. A missing free model stops the request.
- API keys are never committed. They are stored by Electron safeStorage in the desktop app's user-data folder.

## Run on Windows

Requirements:
- Node.js 22 or newer
- npm
- Windows 10/11 x64

From the repository root:

```powershell
npm install
npm run dev
```

Build an installer:

```powershell
npm run build
npm run package:win
```

## First-time setup

1. Open MASTERGRAVITY.
2. Go to Model Hub.
3. Add your provider API keys in the app UI. Never put them in repository files.
4. Enable the providers you have configured.
5. For Groq or Gemini, only enable their free-tier fallback after verifying the account billing state.
6. For NVIDIA, review and acknowledge applicable API Trial Terms before enabling its free API endpoint.
7. For Pollinations, note that free models may still require eligible balance.
8. Click Discover models. Creative models are discovered by modality from the live free catalogue.
9. Open a project folder and use Editor / Chat / Terminal / Source Control / Agent Studio.

## Current limitations

This is an active engineering build, not yet a complete Antigravity replacement:
- Full multi-turn autonomous tool orchestration and user-approved file-edit proposals are still being integrated.
- Chat currently provides a model-backed conversational response; it does not yet autonomously edit project files.
- The realtime panel currently sends text events. Microphone capture and speaker playback are not implemented yet.
- Music generation is not wired until a suitable free generation endpoint is confirmed.
- The desktop quota ledger is persisted as an atomic JSON file. A transactional SQLite store would be preferable for concurrent multi-process usage; the app currently enforces a single-instance lock.
- API provider credentials are stored encrypted locally, but provider free-tier/account billing cannot be independently verified by the app.
- CI tests are automated, but end-to-end smoke tests with real provider keys and real provider billing/quota behavior have not been run.

Do not put API keys, access tokens or other secrets in issues, commits, prompts or screenshots.
