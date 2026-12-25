# Suara Kamil

**Kamil Tersohor** · A mobile-first school gallery. Browse the fanned event deck by dragging left or right, open and share individual photos, or explore the school calendar.

## Preview the gallery locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. The static preview does not provide admin authentication or shared persistence. The included photographs and events are fictional examples. Keep real school data and credentials out of Git; upload only school-approved photographs through a protected admin interface.

## Admin and hosting

The example content lives in `demo-data.js`, which the build embeds as the starting content.

```sh
node build-worker.mjs
node --test
```

This writes the deployable Worker entry to `.output/index.mjs`. The production integration expects a trusted hosting gateway that sets validated `oai-authenticated-user-id` and `oai-authenticated-user-email` headers and strips client-supplied copies. **Do not deploy this Worker directly to a public endpoint that accepts those headers from callers.** Disable any alternate route around the trusted gateway. Do not replace server-side authorization with a client-side check.

The Worker expects D1 binding `DB` (apply `0000_content.sql`), R2 binding `BUCKET`, and runtime secret `SUARA_ADMIN_EMAILS` (comma-separated administrator accounts). The hosting gateway handles ChatGPT sign-in and sign-out. Configuration values are intentionally not included here. Admin can edit albums and events, select featured albums, upload JPEG photos, and save drafts. Drafts and events may be saved incomplete; they stay hidden from the public site until completed. Each upload also stores a 960 px thumbnail (`<id>-thumb`) in R2; older photos without one fall back to the full image. Each save permanently deletes photos it removed from R2, and any upload not used in a saved album within 7 days.

Pages are marked `noindex`. The admin page may only be framed by the site itself, `chatgpt.com` and `openai.com`; change `adminCsp` in `worker-source.mjs` if your host differs. Device-local likes are independent of admin data.

GitHub is the source handoff, not an automatic production deployment connection.
