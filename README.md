# MASTERGRAVITY

MASTERGRAVITY is a Windows-first AI development desktop built with Electron, React and TypeScript. It combines a code workspace, free-only model routing, project tools, source control and multimodal generation.

## Implemented modules

- **Desktop IDE:** Electron shell, React workbench, Monaco editor, file explorer, tabs, local file save and keyboard shortcuts.
- **Agent Workspace:** model-backed chat, workspace file listing and reading, proposed file create/edit actions with explicit user approval before writes.
- **Agent Studio:** sequential Architect → Planner → Coder → Reviewer workflow with hand-offs, per-stage model routing and partial results if a stage fails.
- **Terminal:** integrated command runner using an allow-list of executables; it does not provide arbitrary shell access.
- **Source Control:** Git status, diff preview, staging, unstaging, commit, branch listing, initialization and explicit push.
- **Model Hub:** OpenRouter, Groq, NVIDIA, Pollinations, Gemini, Ollama and LM Studio provider connections, live discovery and free-only routing policy.
- **Creative Studio:** image, video, image-to-3D, text-to-speech, transcription, live-catalogue music generation, realtime text sessions and embeddings.
- **Security:** Electron context isolation and sandbox, encrypted provider credentials using Electron safeStorage, workspace path checks, user approval for file edits, single-instance lock and persistent local request quota history.
- **Windows packaging:** NSIS x64 installer build via electron-builder. GitHub Actions uploads the installer as a workflow artifact when the Windows job succeeds.

## Model and provider rules

### Chat and coding
- Primary configured preference: OpenRouter `z-ai/glm-5.3:free`.
- The router selects only a live eligible model that meets role capabilities and context requirements.
- Reasoning effort is sent only when the model supports it. The UI's Balanced setting maps to a supported effort for the current model.
- Groq fallback models require explicit account-owner free-tier attestation and local request caps.
- NVIDIA Nemotron free endpoint access requires acknowledgement of applicable API Trial Terms and local caps.

### Image, video, audio and 3D
- Pollinations models are discovered from the live `/models?category=...&free=true` catalogue and must explicitly report `paid_only:false`.
- Music generation uses the Pollinations audio speech endpoint with a live audio model that matches the free catalogue; model-specific parameters are sent only where supported.
- Sandflow image-to-3D requests require a public HTTPS reference image.
- NVIDIA Cosmos3-Nano 16B is a separate hosted trial endpoint. It is not Cosmos3-Super 64B. The 64B Super model is not represented as a hosted endpoint unless NVIDIA lists a supported managed API.

### Free-only protection
- OpenRouter: only explicit `:free` model IDs are eligible.
- Pollinations: only models returned by the live free catalogue with `paid_only:false` are eligible. Pollinations may still use Pollen/Quest balance, account-wide rate limits or other model-specific restrictions; `free=true` is not a guarantee of unlimited usage.
- Groq and Gemini: the user must verify their account billing state and explicitly acknowledge a no-billing free tier. Discovery cannot independently inspect account billing.
- NVIDIA: only explicit known free API endpoints are allowed after Trial Terms acknowledgement and local rate caps.
- Ollama and LM Studio: only loopback endpoints are allowed.
- No paid-only model is selected automatically. If an eligible model is unavailable, the operation stops.

## Run on Windows

Requirements: Node.js 22+, npm, and Windows 10/11 x64.

```powershell
npm install
npm run dev
```

Build the application bundle:

```powershell
npm run build
```

Build the Windows NSIS installer without publishing a release:

```powershell
npm run package:win
```

The GitHub Actions workflow runs typecheck, unit tests and the production bundle on Linux, then validates the Windows x64 installer and uploads `release/*.exe` as a 30-day workflow artifact.

## First-time setup

1. Open MASTERGRAVITY and go to Model Hub.
2. Add provider API keys inside the app. Never commit keys to the repository.
3. Enable only providers you have configured.
4. Review the Groq/Gemini no-billing attestation and NVIDIA Trial Terms prompt where applicable.
5. Add a Pollinations key. Some free-catalogue operations can still need eligible Pollen/Quest balance.
6. Run model discovery, then open a project folder.
7. Use Agent Workspace for project inspection and user-approved file edits; use Agent Studio for a specialist planning/review pipeline.

## Current limitations

This is an active engineering build, not yet a full Antigravity replacement:

- Agent Studio runs a sequential specialist pipeline. It is not yet a long-running autonomous graph with concurrent agents.
- Chat workspace tools support file listing, reading and approved file create/edit proposals. Full autonomous terminal execution, arbitrary command tools, automatic test repair and background agents are not enabled.
- Realtime currently provides a text-event transport panel. Microphone capture and speaker playback are not implemented.
- The desktop quota ledger is stored as an atomic JSON file. It is persisted across restarts and the app uses a single-instance lock; a transactional SQLite ledger would be preferable for future multi-process support.
- Provider billing entitlements and account balance cannot be independently verified by the app. Local caps are conservative guardrails, not provider-side quota guarantees.
- CI validates source, tests and Windows packaging, but an end-to-end runtime smoke test with real provider credentials and live account entitlements has not yet been completed.
- The generated installer is unsigned unless a signing certificate is configured.

Do not put API keys, access tokens or other secrets in issues, commits, prompts or screenshots.
