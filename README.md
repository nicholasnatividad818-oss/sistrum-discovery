# Sistrum Discovery

Blind Frequency is a daily five-track listening session drawn from ten NRN links in the December 8 catalog snapshot. Popularity is hidden in the widget. Artist attribution stays visible. Drop Detector records personal reactions at the latest playback position reported by the official SoundCloud Widget API. Replay is a reaction, never an automatic play.

## Run locally

Use Node.js 24 LTS. From the project directory run

    npm ci
    npm run build
    npm test
    npm start

Open http://127.0.0.1:4173 and press play inside the embed. Mark a moment, advance through the set, then check History and Sound DNA. Sound check plays an original synthesized practice loop without SoundCloud. Practice reactions stay out of reports. Share summary opens the device share sheet or copies counts.

## Storage and limits

The Node server binds to loopback. A random HttpOnly cookie identifies each browser. SQLite stores track IDs, reaction timestamps, kinds, receipt times and identifiers in local.sqlite. Clearing the cookie loses access to that history. Treat the database as private. This pilot has no account recovery, remote authentication or shared analytics. Session position is browser-local and the date changes on reload.

Opening dist/index.html directly uses browser storage instead of the server. File storage support varies. SoundCloud requires internet access, embeddable tracks and permission to load third-party content. The widget can contact SoundCloud on page load. No API keys, SoundCloud account changes, audio extraction or automatic playback. Use the direct track link if an embed fails. Reactions require playback events inside the app.

## Verification and next steps

The tests run against a built frontend, simulated widget events, HTTP and real SQLite. Verify playback on desktop and mobile using a network that permits SoundCloud. Check the original track, seek, react, reload and compare timestamps. Before public deployment add authenticated accounts, abuse controls, retention and deletion controls, and review platform permissions. OAuth catalog sync, cross-listener insights and recommendations are future work.
