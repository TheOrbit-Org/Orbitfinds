# Orbit Discovery — Automated Ingestion, Verification & Sources

---

## 1. Integrated Sources (Implemented & Verified)

| Source | Connector | Endpoint / Method | Reliability Tier |
|---|---|---|---|
| `awesome-selfhosted` | `awesome_list` | Raw GitHub Markdown (`master/README.md`) | Secondary |
| `public-apis` | `awesome_list` | Raw GitHub Markdown table (`master/README.md`) | Secondary |
| `free-for-dev` | `awesome_list` | Raw GitHub Markdown (`master/README.md`) | Secondary |
| `sindresorhus/awesome` | `awesome_list` | Raw GitHub Markdown (`main/readme.md`) | Secondary |
| `awesome-tools` | `awesome_list` | Raw GitHub Markdown (`main/README.md`) | Secondary |
| `free-for-life` | `awesome_list` | Raw GitHub Markdown (`main/README.md`) | Secondary |
| `awesome.ecosyste.ms` | `ecosystems` | Official JSON API (`awesome.ecosyste.ms/api/v1/projects`) | Secondary |
| `devshelf.ritualdev.in` | `devshelf` | Official structured JSON dataset (`devshelf.ritualdev.in/data.json`) | Secondary |
| GitHub REST API | `github` | `api.github.com/search/repositories` & `/repos/:owner/:repo` | Primary |
| GitLab Public API | `gitlab` | `gitlab.com/api/v4/projects` | Primary |
| Codeberg / Forgejo API | `codeberg` | `codeberg.org/api/v1/repos/search` | Primary |
| Hacker News Show HN | `hackernews` | `hn.algolia.com/api/v1/search?tags=show_hn` | Discovery-only |
| Permitted RSS Feeds | `rss` | SSRF-checked XML feed parser | Primary |

## 2. Sources Requiring API Credentials

- **GitHub elevated quota**: `GITHUB_TOKEN` (PAT) or `GITHUB_CLIENT_ID` + `GITHUB_CLIENT_SECRET`
- **GitLab private/elevated quota**: `GITLAB_TOKEN`
- **Web / Google Search (`web_search`)**: `EXTERNAL_SEARCH_URL` + `EXTERNAL_SEARCH_API_KEY`
- **Reddit OAuth (`reddit`)**: `REDDIT_OAUTH_TOKEN`
- **Discord Bot (`discord`)**: `DISCORD_BOT_TOKEN` (only authorized server channels)
- **Instagram Graph API (`instagram`)**: `INSTAGRAM_ACCESS_TOKEN` (official Meta Graph API accounts)
- **Optional Cloud LLMs**: `LLM_PROVIDER_URL` + `LLM_API_KEY`, or `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`, or `OLLAMA_BASE_URL`

## 3. Sources Investigated & Not Integrated (Why)

- **`enlisted.directory`**: Public `/api/projects` and `/rss.xml` returned HTTP `404` (`sitemap.xml` only); HTML directory scraping skipped to respect source boundaries.
- **`repository.directory`**: `/api/projects` returned HTTP `404` (HTML page only, no documented public API/dataset).
- **`potacular.com/opensource/`**: WordPress RSS/JSON (`/feed`, `/wp-json/...`) returned HTTP `404` (HTML only).
- **`takesubscription.com/free/directory`**: Next.js HTML only; `/api/tools` returned HTTP `404`.

## 4. MongoDB Collections

- `projects`: Approved, publicly searchable catalogue only.
- `discovery_candidates`: Raw + normalized candidate queue with `status` (`DISCOVERED | ENRICHING | PENDING_VERIFICATION | NEEDS_MANUAL_REVIEW | VERIFIED | REJECTED | STALE | UNAVAILABLE`), `verificationStages`, `conflicts`, `confidenceScore`, `rejectionReason`.
- `discovery_sources`: Source registry (`enabled`, `status`, `checkpoint`, `rateLimitPerMinute`, `lastSuccessAt`, `stats`).
- `source_evidence`, `project_verifications`, `project_change_history`, `discovery_jobs`, `ranking_snapshots`.

## 5. 9-Stage Verification & Safe Ingestion Workflow

Implemented in `backend/src/intelligence/verification/verification-pipeline.service.ts`:
1. `candidate_validation` → 2. `url_validation` (SSRF check) → 3. `repository_verification` (GitHub/GitLab API) → 4. `official_source_verification` → 5. `licence_verification` → 6. `pricing_verification` (separates Open source / Free tier / Freemium / Paid) → 7. `maintenance_verification` → 8. `cross_source_verification` (conflict detection) → 9. `final_decision`.

- **Path A**: All connectors store candidates in `discovery_candidates` first.
- **Path B**: Only `VERIFIED` candidates (primary/secondary reliability, `>= 0.7` confidence, zero conflicts, zero broken links) promote automatically to `projects`. Contradictory or discovery-only entries go to `NEEDS_MANUAL_REVIEW`. Lower-reliability updates never overwrite verified project fields.

## 6. Daily Execution & Scheduling

- **Manual run:**
  ```powershell
  Set-Location "c:\discovery 2\backend"
  npm run job:discover
  ```
- **Automated daily run:** [.github/workflows/discovery-sync.yml](file:///c:/discovery%202/.github/workflows/discovery-sync.yml) (`0 3 * * *` UTC).
- **Admin console:** `/admin/sources` (`GET/POST /api/v1/admin/sources`, `PATCH /api/v1/admin/sources/:id`, `POST /api/v1/admin/sources/:id/run`, `GET /api/v1/admin/discovery/candidates`, `/approve`, `/reject`, `/reverify`).
