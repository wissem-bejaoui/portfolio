# Secure Admin API — deployment

The Worker source is prepared, not deployed. It is pinned to wissem-bejaoui/portfolio, branch v2. The API accepts only data/portfolio.json and locales/fr.json, en.json and ar.json, with server-side validation and a single non-force Git commit. No client token or cross-origin CORS access. The public GitHub Pages copy remains a local-only editor; publication is enabled only on the authenticated same-origin Worker.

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
4. Open the Worker hostname /admin/index.html after login. /api/session and /api/snapshot are authenticated GET endpoints. POST /api/publish requires same-origin Origin, X-Portfolio-Action: publish, JSON with baseRevision and exactly four approved files. The branch head is checked before commit and non-force ref update rejects ordinary concurrent changes. The editor loads a pinned snapshot and enables Save & Publish only when connected and valid. Confirm publication, then check the resulting v2 commit. A successful commit is not proof that GitHub Pages has deployed. Worker content JSON is read directly from GitHub; deployed HTML/CSS/JS still requires a Worker redeploy when changed.
5. Run local automated tests: node --test tests/admin-api.test.mjs. Verify live Access policy, preview framing and GitHub permission behavior before using publication.

The staged assets contain only public site files and Admin UI. Never put credentials in these folders. Generated .admin-assets and local secret files are ignored by git. The static site's existing publication setup is unchanged. This is a source-level implementation, not a production security audit.

## History API

Authenticated GET `/api/history` returns recent content commits, GET `/api/version?revision=SHA` returns the selected ancestor's four content files and compatibility status. POST `/api/rollback` requires the same-origin Origin, `X-Portfolio-Action: rollback`, and JSON `{baseRevision,targetRevision}`. The current revision must still match; the historical revision must be an ancestor of v2 and pass current schema/locale validation. Only the four managed JSON files can change, and restore is a new non-force commit. No live deployment is configured yet.

## Release gate

Run the local Node regression suite and browser smoke test from the repository root before deployment. Confirm the real Access login, anonymous denial, snapshot, a small publication to v2, and restore after deployment. Verify the actual GitHub Pages deployment separately. Worker CSP permits scripts from its own origin only (legacy inline 404 redirects are a GitHub Pages feature); preview frames are restricted to the same origin and the approved public pages. JSON publication rejects files above 300 KB each.

## Windows guided deployment

Use [DEPLOY-WINDOWS.md](DEPLOY-WINDOWS.md) and scripts/admin-deploy.ps1 for the local validation, login, deployment, interactive secrets and anonymous verification steps. The Access policy itself is configured in the Cloudflare dashboard. No account credentials are stored by the script.

## Dedicated personal account

The configuration pins the personal account and the guided PowerShell script uses the directory-bound `portfolio` OAuth profile. Do not use the Mendflows account for this Worker. Prefer the guided script over the earlier generic login instructions.
