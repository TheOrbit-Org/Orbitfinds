# Orbit Discovery — MongoDB Database Schema

All discovery data lives in MongoDB (`MONGODB_DB_NAME=orbit_discovery`). User identities are referenced solely by immutable Orbit Central Auth `sub` (`userId`).

## Collections & Indexes
1. **`projects`**: Published & archived directory entries.
   - Unique index on `{ slug: 1 }`
   - Sparse indexes on `{ normalizedRepoKey: 1 }`, `{ normalizedWebsiteKey: 1 }`
   - Facet indexes on `type`, `pricing`, `licence`, `maintenance`, `technologies`, `languages`, `hosting`, `platforms`, `searchNgrams`
   - Weighted text index `projects_universal_text_idx` across `name`, `alternativesTo`, `keywords`, `tags`, `technologies`, `category`, `shortDescription`, `useCases`, `languages`, `fullDescription`, `repositoryName`, `licence`, `pricing`, `hosting`
2. **`categories`**: Dynamic category catalog (`slug` unique, `order`).
3. **`technologies`**: Indexed technology/language metadata (`slug` unique).
4. **`submissions` & `reviews`**: Community submissions (`userId`, `status`, `createdAt`) and moderation history.
5. **`saved_projects`**: Unique compound index `{ userId: 1, projectSlug: 1 }`.
6. **`collections`**: User-owned project lists (`id` unique, `{ userId: 1, updatedAt: -1 }`).
7. **`user_ideas`**: Personal architecture notes (`id` unique, `{ userId: 1, updatedAt: -1 }`).
8. **`infrastructure_diagrams`**: React Flow `nodes` and `edges` (`id` unique, `{ userId: 1, updatedAt: -1 }`).
9. **`discovery_events`**: TTL-indexed (`45 days`) engagement events for deduplication and trending windows.
10. **`discovery_sources` & `raw_discovery_records`**: Automated ingestion sources and unverified raw records (`{ provider: 1, externalId: 1 }` unique) isolated from `projects`.
11. **`user_profiles`**: Discovery preferences, role (`user` | `admin`), and consent audit (`termsVersion`, `privacyVersion`, `acceptedAt`).
12. **`audit_logs` & `search_analytics`**: Administrative audit trail and anonymized query telemetry.

## Schema Evolution & Backup
- Additive fields default safely in Zod schemas and seed upserts (`$setOnInsert`).
- Backups use `mongodump --uri="$MONGODB_URI" --archive=orbit-discovery.gz --gzip` and restore via `mongorestore --gzip --archive=orbit-discovery.gz`.
