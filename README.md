# MASTERGRAVITY

A Windows-first agentic desktop IDE. The first implementation milestone is the free-only Model Hub package.

## Free-only policy

- OpenRouter: allow only catalog variants ending in `:free`.
- Ollama and LM Studio: allow only loopback-hosted local inference.
- Groq and Gemini: disabled until the user explicitly attests that the provider account is on a no-billing free tier and configures local request caps. The app cannot independently verify account billing state.
- Unknown or paid models are rejected before routing and again before execution.
- API keys are referenced through a secure secret-store interface; never commit keys or `.env` files.

## Status

Model Hub implementation is being added in `packages/model-hub`.
