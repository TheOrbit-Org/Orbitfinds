# Orbit Discovery — Universal Hybrid Search Engine

## Search Pipeline (`backend/src/modules/search/search.service.ts`)
1. **Metadata Pre-Filtering**: Applies any combination of 11 facets (`type`, `category`, `technology`, `language`, `licence`, `pricing`, `hosting`, `platform`, `maintenance`, `source`, `verification`).
2. **Intent Interpretation (`backend/src/integrations/llm-search.ts`)**:
   - Simple keyword queries bypass LLM calls completely.
   - Natural-language queries (`"Something like Postman but free and self-hostable"`) are parsed deterministically into `{ keywords, category, pricing, hosting, type, alternativeTo, technologies }`.
   - If `LLM_PROVIDER_URL` and `LLM_API_KEY` are configured, an OpenAI-compatible model refines the intent JSON with automatic fallback to the deterministic parser.
3. **Candidate Retrieval**: Queries MongoDB using indexed 3-gram `searchNgrams` and prefix patterns so typo queries still retrieve candidate documents without full collection scans.
4. **Hybrid Scoring**:
   - Exact name/slug match (+240)
   - Prefix & substring match (+140 / +95)
   - Alternative-to match (+90 / +85)
   - Category, technology, language, tag, keyword, description, licence, pricing, hosting matches
   - Levenshtein typo-tolerant token scoring (`Kubernets` → `Kubernetes`, `Postgress` → `PostgreSQL`, `Monitering` → `Monitoring`)
   - Balanced quality, verification, maintenance, and logarithmic popularity signals
5. **External Search Fallback**: If internal results `< 2` and `EXTERNAL_SEARCH_URL` is configured, returns unverified external results clearly flagged `verified: false`.
