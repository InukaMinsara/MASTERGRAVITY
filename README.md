# MASTERGRAVITY

A Windows-first agentic desktop IDE. The first engineering milestone is a free-only AI Model Hub.

## Current milestone: Model Hub

Implemented in packages/model-hub:
- OpenRouter free-variant discovery and chat adapter.
- Groq and Gemini adapters guarded by explicit no-billing free-tier attestation and local caps.
- Loopback-only Ollama and LM Studio adapters.
- Model registry and auto-discovery.
- Capability-aware agent profiles and model assignments.
- Intelligent free-model routing and temporary-failure fallback.
- Fail-closed free-only policy and local quota guard.
- Unit tests for free-only checks and coding-agent routing.

## Safety rules

Do not commit API credentials. Store secrets via the desktop application's OS credential vault integration. Groq/Gemini free-tier state cannot be independently proven by the model discovery API; leave those providers disabled until their account billing state has been checked. The current quota guard is process-local and must become SQLite-backed before release.

## Development

Install pnpm, then run:
- pnpm install
- pnpm typecheck
- pnpm test
