# Changelog – AI assistant

The plugin `ai-assistant`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- A local AI model of your own: Ollama, LM Studio, a LiteLLM proxy or any OpenAI-compatible server – everything stays
  on this computer.
- Set-up wizard in four steps: the provider; the connection (how to start the server, address, key, connection
  test); the model (recommended models with quantization and size, installed with one click through Ollama with
  progress, speed and time left; other installed models; or a name typed in); done. Saved only at the end, or – once
  set up – applied from any step.
- While developing, the dev server forwards requests to servers without CORS headers (`/__ai_proxy`).
