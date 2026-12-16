# Sistrum Discovery — passwordless sign-in

Run commands from the next directory on the feat/supabase-auth branch using Node 24. The repository root and the downloadable prototype are separate demo experiences. Neither uses this authentication gate.

## Local setup

1. Run `npm ci`. Copy .env.example to .env.local if it does not already exist.
2. Set NEXT_PUBLIC_SUPABASE_URL to the approved development project's HTTPS origin. Use its sb_publishable_ key for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Never supply an admin key. Set NEXT_PUBLIC_SITE_URL to http://localhost:3000 without a trailing slash. Keep .env.local untracked.
3. In the approved Supabase development project, verify email login, signup eligibility, delivery configuration and rate limits. The exact additional redirect URL is http://localhost:3000/auth/callback. Keep the default confirmation URL flow that redirects with a PKCE code. A template sending a token hash directly to the app requires a different callback. Do not change a shared site URL.
4. Run `npm run dev`. Open http://localhost:3000 using the same browser profile throughout. Do not alternate between localhost and 127.0.0.1. Requesting a link sends mail and may create a real Auth user. Use only an authorized testing address. Open the newest link in the requesting browser.
5. Confirm /discover shows five previews. Reload to verify the account session. Sign out and confirm the session route returns 401 and /discover redirects to /login. Verify an expired link returns the recovery screen. Check a second browser separately.

## Automated checks

Run `npm run check`, then `npm run build`, then `TEST_ROUTES=1 npm test` on macOS or Linux. The HTTP test uses port 39871 and a temporary loopback Auth service. It verifies a PKCE challenge and cookie round trip using synthetic responses. The default npm test skips the built-server test. Live mail delivery and the dashboard redirect allowlist require a separate check.

## Boundaries

- The server owns the Supabase client and HttpOnly cookies. A Next.js proxy refreshes cookies for /discover. The page and session endpoint separately verify the user with getUser. No session object supplied by the browser grants access.
- POST /api/auth/link and POST /api/auth/logout require JSON and the configured origin. The callback has only fixed destinations. Auth responses use private no-store caching. Avoid logging callback query strings.
- Playback locks on a failed account check, on a sign-out notification, or when a recheck detects another identity. Checks run on visibility changes, focus, page show and a 30-second interval. Network failures also lock the player. Sign-out is local to the current Supabase session.
- The music is fictional. Moments live only in memory, clearing on reload, lock or sign-out. The old shared demo storage is ignored. Database-backed history, RLS, live SoundCloud and deployment are outside this branch.
- Before opening access publicly, confirm project isolation, configure abuse controls and email delivery, check provider limits, verify HTTPS cookies and callback URLs and perform a separate release review. No project settings are changed by installing this code.
