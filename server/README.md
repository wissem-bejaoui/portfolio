# Secure Admin API — deployment

The Worker source is prepared, not deployed. It is pinned to wissem-bejaoui/portfolio, branch v2. The API accepts only data/portfolio.json and locales/fr.json, en.json and ar.json, with server-side validation and a single non-force Git commit. No client token or cross-origin CORS access. The public GitHub Pages copy remains a local-only editor until the next phase wires the API.

1. Create a fine-grained GitHub PAT restricted to the portfolio repository, Contents read/write only. Use an expiry. Never paste the token into a chat, file or command argument.
2. In Cloudflare Workers create/deploy portfolio-admin. Enable Cloudflare Access for the Worker hostname and an Allow policy restricted to your own email. Obtain the application audience (AUD) and team domain (https://TEAM.cloudflareaccess.com). No bypass policy. Do not use service-token policies for this human editor.
3. From the repo root run:
   ```powershell
   python scripts/prepare-admin-assets.py
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put GITHUB_TOKEN
   npx wrangler secret put ACCESS_TEAM_DOMAIN
   npx wrangler secret put ACCESS_AUD
   npx wrangler secret put ADMIN_EMAIL
   ```
   Each secret command prompts for its value. The Worker fails closed with HTTP 503 until all configuration is present. Configure Access on the deployed hostname; verify that an anonymous request to /api/session cannot return authenticated:true. The Worker independently verifies the Access JWT signature, issuer, audience, expiry and allowed email for every route, including assets. No need to enable GitHub Actions.
4. Open the Worker hostname /admin/index.html after login. /api/session and /api/snapshot are authenticated GET endpoints. POST /api/publish requires same-origin Origin, X-Portfolio-Action: publish, JSON with baseRevision and exactly four approved files. The branch head is checked before commit and non-force ref update rejects ordinary concurrent changes. The API is not yet connected to the editor UI; do not expect Save & Publish yet.
5. Run local automated tests: node --test tests/admin-api.test.mjs. Verify live Access policy and GitHub permission behavior before enabling publication UI.

The staged assets contain only public site files and Admin UI. Never put credentials in these folders. Generated .admin-assets and local secret files are ignored by git. The static site's existing publication setup is unchanged. This is a source-level implementation, not a production security audit.
