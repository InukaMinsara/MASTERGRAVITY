# MASTERGRAVITY Model Hub

Provider-neutral backend for model discovery, strict free-only eligibility, agent assignment, intelligent routing and retry/fallback.

## Free-only policy

- OpenRouter: allow only catalog IDs ending in :free. Do not use ordinary $0 catalog models or paid model IDs.
- Ollama and LM Studio: allow only loopback-hosted local inference. Remote/cloud endpoints are blocked.
- Groq and Gemini: require the owner to confirm that the account has no billing enabled and is on a free tier; also require request-per-minute and request-per-day caps. Provider discovery APIs do not independently prove billing state.
- Unknown or paid models fail closed.
- API credentials are injected using SecretStore references. Desktop integration must store them in the operating-system credential vault.

## Provider credential references

- mastergravity.openrouter.api-key
- mastergravity.groq.api-key
- mastergravity.gemini.api-key

Never commit API keys, tokens, or .env files.

## Main API

- createDefaultModelHub(secretStore, providerConfigs)
- registry.refresh() discovers models from enabled providers.
- registry.getFreeModels() returns only eligible models.
- assignments.get(role) / assignments.set(value) manages agent-specific primary and fallback IDs.
- router.rank(role, options) scores free models by capability, context, provider preference and assignment.
- executor.execute(role, request, options) applies policy, checks local caps and falls back to another eligible free model when a provider is temporarily unavailable.

## Important implementation boundary

The quota guard in this milestone is in-memory and resets when the app restarts. Before public release, replace it with a SQLite-backed usage ledger, then connect SecretStore to Windows Credential Manager/DPAPI. UI controls and live smoke tests are the next integration milestone.
