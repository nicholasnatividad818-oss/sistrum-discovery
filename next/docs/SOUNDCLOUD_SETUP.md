# SoundCloud discovery pilot

Use the Next.js application in next/ on the feat/soundcloud-discovery branch. The standalone HTML files use simulated data. Live discovery needs a working Supabase login and an approved SoundCloud application. No listener SoundCloud account is linked.

1. Follow [AUTH_SETUP.md](AUTH_SETUP.md). Use the same hostname as NEXT_PUBLIC_SITE_URL.
2. Obtain your application credentials through [SoundCloud Developers](https://developers.soundcloud.com/docs/api/guide). Store the client ID and secret in next/.env.local using the variable names in .env.example. Never paste secrets into chat, Git, browser code or logs.
3. Set SOUNDCLOUD_DISCOVERY_ENABLED=true and keep SOUNDCLOUD_EMBEDDED_PLAYBACK=false. Restart the server using npm run dev. Without discovery enabled the existing synthetic pilot stays active. With discovery enabled, errors never silently substitute demo tracks.
4. Sign in and visit /api/soundcloud/health in the same browser. Expect connected only after resolving the configured NRN profile. Check /api/soundcloud/resolve to verify the credited account before reviewing /discover. Never report a live pass based on fixture tests alone.
5. On /discover check that the first result belongs to NRN, all five artists differ, links match the original credits and no embedded player appears. Confirm sign-out removes access.

## Read-only endpoints

All paths below start with /api/soundcloud and require a verified Supabase session.

| GET path | Result |
| --- | --- |
| /health | disabled, missing_credentials, connected or unavailable |
| /resolve | Configured NRN profile only |
| /discover | Five metadata records, or an incomplete status |
| /tracks/{urn} | One eligible public track |
| /related/{urn} | Eligible related metadata |

Use a full track URN such as soundcloud:tracks:123. A 401 requires login, 429 requires waiting and a 502 indicates a provider or configuration error. A 503 signals incomplete results or an inactive integration. The pilot uses a per-process 20 request per minute limit per verified user, short provider cooldowns and in-memory token reuse. A multi-instance deployment needs shared quota controls and token storage. Results rotate on the Pacific date but upstream rankings can change within a day. There is no persistent daily set yet.

## Checks

From next/ with Node 24 run npm ci, npm run check, npm run build, then TEST_ROUTES=1 npm test. Run automated tests with discovery disabled. Tests exercise synthetic responses, session checks and widget events. See [compliance notes](SOUNDCLOUD_COMPLIANCE.md) before using live content.
