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

## Optional listener connection

Supabase remains the mandatory sign-in. Only turn on SOUNDCLOUD_OAUTH_ENABLED=true after obtaining an appropriate app registration. Configure its exact redirect URI to match NEXT_PUBLIC_SITE_URL plus /auth/soundcloud/callback. For local development use http://localhost:3000/auth/soundcloud/callback. Keep the separate Supabase callback unchanged. Use HTTPS outside local development. Do not modify an unrelated app’s redirect or reuse its credentials without authorization.

The Connect SoundCloud button leaves the page and clears temporary moments. The server binds state and the S256 verifier to the signed-in user and a random HttpOnly browser cookie for ten minutes. It exchanges a single-use code and verifies /me. Only the username and link status are displayed. No likes, history, playlists or account writes are requested by the app. Check permissions on the provider consent screen. The link lasts up to eight hours in this browser. Unlink or sign out to discard the local association. To revoke the grant at SoundCloud, manage connected apps there.

POST /auth/soundcloud/connect starts authorization. GET returns verified status. DELETE discards the local link. Mutations require same-origin JSON. Use no-store for these routes and exclude callback query strings from logs. Avoid recording authorization URLs, headers and token exchange bodies.

## Shared storage

When SC_REDIS_REST_URL, SC_REDIS_REST_TOKEN and SC_VAULT_KEY are all absent the pilot uses process memory. Restarts clear links. Use one trusted Redis REST endpoint with TLS and EVAL support across replicas before scaling. Supply all three server variables through a secret manager. SC_VAULT_KEY must be a unique, cryptographically random 32-byte key encoded as 64 hexadecimal characters, shared only within one environment. Use dedicated storage and separate keys per environment. Changing the key invalidates existing records. Never expose these variables to the browser. The adapter encrypts values using AES-256-GCM and serializes refreshes with conditional writes. Its automated tests simulate the REST protocol. Test with an isolated real service before rollout. Rate limits remain process-local.

## Registration tooling

SoundCloud's official CLI may return existing credentials if registration fails because an app already exists. Confirm the returned application identity before configuration. Do not paste command output into issues or chats. Registration and callback changes are separate from a code deployment.
