# Portfolio Admin API

See [DEPLOY-WINDOWS.md](DEPLOY-WINDOWS.md) for Google OAuth setup and the local release gate. Cloudflare Zero Trust/Access is no longer required.

The protected Worker is pinned to the personal Cloudflare account and the GitHub repository wissem-bejaoui/portfolio branch v2. Only four JSON files may be published: data/portfolio.json and locales/fr.json, en.json and ar.json. No force push, no GitHub Actions. Google sign-in permits only the configured owner account; API requests authenticate using a signed host-only session. POST publish/rollback require same origin and explicit action headers. History and rollback retain ancestor/schema checks and non-force commits. Public GitHub Pages remains a read-only publication target; local editor has no write access. A commit is not proof of a Pages deployment.

Run node --test tests/*.test.mjs and the browser smoke before live deployment. Never commit Google, GitHub or session credentials. The OAuth and production session flow require live verification.
