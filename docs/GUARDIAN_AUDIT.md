# Orbit Guardian AI → Orbit Discovery Intelligence Audit

> Audited repository: `C:\THEORBIT-ORBIT-GAURDIAN-main - Copy\THEORBIT-ORBIT-GAURDIAN-main`
> Target host runtime: `c:\discovery 2\backend` (Fastify + TypeScript + MongoDB, serverless/Vercel-compatible footprint)

---

## 1. Repository Audit Summary

Inspecting the actual Python (`app/`), Rust (`rust/`), tokenizer, weights (`weights/guardian_slm_manifest.json`), and LLM gateway (`app/core/llm_gateway.py`) implementations revealed:

- **`app/guardian_engine/slm/model.py` (`OrbitGuardianNeuralSLM`)**: Pure-NumPy 6-layer causal transformer initialized with random normal weights classifying 5 SAST classes (`SQL_INJECTION`, `XSS`, `SECRET_LEAK`, `COMMAND_INJECTION`, `PATH_TRAVERSAL`). It has zero software-discovery semantics and its multi-megabyte NPZ/FP16 artifacts are unsuitable for serverless/Vercel bundles.
- **`app/core/llm_gateway.py` (`LlmGateway`)**: Multi-provider router supporting Gemini, Anthropic, OpenAI, Ollama, plus an optional `local-instruct` branch importing `torch` and `transformers` (`Qwen/Qwen2.5-Coder-0.5B-Instruct`). The provider chain pattern is useful; the `torch` dependency is heavy and must not be bundled.
- **`app/core/security_engine.py` & `app/guardian_engine/slm/classifier.py`**: Rule-based AppSec/DAST/SAST inspectors (SQLi, path traversal, spoofing headers, localhost privilege params). The injection/traversal/SSRF/secret patterns are reusable as **input/untrusted-data safety guards** during external README/web ingestion and prompt construction.
- **`rust/src/services/anomaly.rs` & `rust/src/rate_limit.rs`**: Clean leave-one-out Z-score spike detector and bounded token-bucket limiter. Directly adaptable for anti-manipulation view/save burst detection and per-source connector rate limiting.
- **`app/guardian_engine/diff_engine.py`**: Unified diff & change tracking pattern, adaptable into structured metadata change tracking (`project_change_history`) during incremental discovery refreshes.
- **SRE Copilot, Incident Analysis, IDE Repair, Three.js Visualizer, DAST/SAST routers**: Strictly AppSec/SRE-specific and excluded from Orbit Discovery.

---

## 2. Component Inventory & Classification

| Original Guardian Component | Location | Classification | Relevance & Action in Orbit Discovery |
|---|---|---|---|
| Security patterns & header/param sanitization | `app/core/security_engine.py` | **Adapt & Integrate** | Ported to `src/intelligence/core/security-guard.ts` for prompt-injection defense, secret scrubbing, and untrusted ingestion text sanitization |
| Multi-provider LLM gateway | `app/core/llm_gateway.py` | **Adapt & Optimize** | Ported to `src/intelligence/providers/model-provider.service.ts` (supports native custom-trained engine + optional Gemini, Anthropic, OpenAI, Ollama without `torch`/`transformers`) |
| Leave-one-out Z-score detector | `rust/src/services/anomaly.rs` | **Adapt & Integrate** | Ported into `security-guard.ts` & `project-ranking.service.ts` to flag artificial view/save bot bursts |
| Bounded token-bucket rate limiter | `rust/src/rate_limit.rs` | **Adapt & Integrate** | Adapted into per-connector `handleRateLimit()` and `SourceConnector` execution |
| Unified diff generator | `app/guardian_engine/diff_engine.py` | **Adapt & Integrate** | Adapted into `project-verification.service.ts` for structured field diffing and `project_change_history` |
| Native SLM Transformer & NPZ/FP16 weights | `app/guardian_engine/slm/model.py`, `weights/`, `guardian/weights/` | **Remove (Replaced)** | Built for SAST on random/FP16 weights; replaced with a custom-trained ultra-light Discovery Naive Bayes + TF-IDF model (`discovery-weights.json`, < 250 KB) trained directly on the Orbit Discovery corpus |
| `torch` / `Qwen2.5-Coder-0.5B-Instruct` loader | `LlmGateway._get_local_instruct` | **Remove** | Incompatible with lightweight Vercel/serverless memory limits |
| SAST / SCA / DSN / Entropy scanners | `app/guardian_engine/sca_engine.py`, `rust/src/engines/*` | **Remove** | Specific to source-code vulnerability scanning; Orbit Discovery never executes or audits repo code as SAST |
| SRE Copilot, Heal, Chat, IDE, Telemetry Anomaly routes | `app/routers/*`, `rust/src/routes/*`, `app/core/heuristic_engine.py` | **Remove** | Irrelevant AppSec/SRE copilot features |
| Three.js Neural Visualizer | `guardian/visualizer/*` | **Remove** | Unnecessary frontend visualization for an internal backend engine |
| Separate FastAPI (`app/main.py`) & Axum (`rust/src/main.rs`) services | Root Python/Rust servers | **Remove (Runtime Retired)** | Replaced by in-process TypeScript modules inside `c:\discovery 2\backend\src\intelligence\` |
| Original Guardian repository | `C:\THEORBIT-ORBIT-GAURDIAN-main - Copy` | **Keep as External Reference** | Preserved untouched outside `c:\discovery 2` per specification |
