# Content review before testing

Review [SoundCloud API terms](https://developers.soundcloud.com/docs/api/terms-of-use) for the actual use case, including restrictions on dedicated artist experiences, alternative services and multi-user playback. Confirm permission for the intended experience before enabling it. The default is a synthetic pilot with external API calls off. Discovery mode displays attributed metadata and opens source links. A public track or an embed flag does not establish licensing or independent status.

- Verify the artist identity and independent status before adding the artist URN to verifiedIndependentArtists in config/discovery.ts. Unknowns stay visibly unverified.
- Keep embedded playback off until the application and relevant rights holders authorize it. Record the rights basis, scope and expiration outside this repository. Only then review each track for inclusion in approvedEmbeds. It starts empty. The server also requires the explicit playback flag, public playable access, streaming permission and embeddable_by equal to all.
- The official widget is the only in-app playback surface for approved SoundCloud music. Opening an external link cannot produce synchronized reactions. Reactions remain in memory and do not write back to SoundCloud.
- Never download or proxy audio, expose tokens, automate engagement or present a stream count as a verified reaction. Preserve attribution. Before sharing outside the private test, review privacy disclosures, third-party requests, retention, user deletion, rate limits and brand requirements.
