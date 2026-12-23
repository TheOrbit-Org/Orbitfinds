# Orbit Discovery Intelligence Engine

Transformed from Orbit Guardian into an ultra-lightweight, in-process TypeScript intelligence module inside `c:\discovery 2\backend\src\intelligence\` with **zero separate microservice**, **zero Python/Rust/PyTorch dependencies**, and **~288 KB custom-trained JSON/TS model weights**.

---

## Architecture (`backend/src/intelligence/`)

| Module | Responsibility | Origin / Notes |
|---|---|---|
| `core/security-guard.ts` | Prompt-injection filtering, HTML stripping, secret redaction, leave-one-out Z-score spike detection | Adapted from Guardian `security_engine.py` & `rust/src/services/anomaly.rs` |
| `models/discovery-model.ts` + `discovery-weights.ts/.json` | Custom-trained Multinomial Naive Bayes + TF-IDF cosine classifier (`orbit-discovery-slm-v1`) | Trained directly on the Orbit Discovery corpus via `npm run job:train` (`98%` top-1, `~0.18 ms/query`, `288.1 KB`) |
| `providers/model-provider.service.ts` | Native-first gateway with optional Gemini, OpenAI-compatible, Anthropic, and Ollama enrichment | Adapted from Guardian `llm_gateway.py` (removes `torch`/`transformers`) |
| `search/query-understanding.service.ts` | Combines deterministic intent rules, trained Discovery SLM predictions, and optional LLM JSON extraction | Wired directly into `search.service.ts` |
| `classification/project-classification.service.ts` | Classifies ingested repos/submissions into categories, tech tags, hosting, pricing without fabricating unknown URLs/licences | Wired into `discovery.service.ts` |
| `discovery/source-connector.ts` & `connectors.ts` | Common `SourceConnector` interface + token-bucket rate limiter for GitHub, GitLab, Codeberg, Hacker News, RSS, Web Search, Reddit, Discord, Instagram | Token bucket ported from Guardian `rust/src/rate_limit.rs` |
| `discovery/discovery-orchestrator.service.ts` | Incremental tiered discovery + verification sweep, `discovery_jobs`, and `source_evidence` persistence | Invoked via `npm run job:discover` (never blocks HTTP requests) |
| `verification/duplicate-detection.service.ts` & `project-verification.service.ts` | Canonical URL/slug deduplication, authoritative repo/website/docs SSRF-safe checks, structured metadata diffs (`project_change_history`) | Diff engine adapted from Guardian `diff_engine.py` |
| `ranking/project-ranking.service.ts` & `recommendation.service.ts` | Explainable quality/trust/popularity decomposition + evidence-based alternatives/recommendations | Z-score dampens view/save manipulation |

---

## Training & Retraining

Retrain the lightweight classifier anytime new verified projects are added to the catalog:

```powershell
Set-Location "c:\discovery 2\backend"
npm run job:train
```

This rebuilds `src/intelligence/models/discovery-weights.json` and `src/intelligence/models/discovery-weights.ts`.

---

## Vercel & Serverless Profile

- **No separate AI port or container**: executes strictly inside Fastify / Node.js.
- **No external runtime weights**: compiled weights fit cleanly in JS bundle (~288 KB).
- **Scheduled jobs**: run out-of-band via `npm run job:discover` (CLI or GitHub Actions).
