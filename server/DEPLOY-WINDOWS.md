# Deploy Portfolio Admin on Windows

The public portfolio remains separate from the protected Worker. No GitHub Actions workflow is added. The Worker writes **only** the four managed content JSON files on branch v2. Do not change the GitHub Pages source or merge main until the preview is verified. A commit is not proof of a public Pages deployment; check the repository Settings > Pages source separately.

## 1. Local validation

From a clean v2 checkout with Node.js 22+, Python 3.10+ (3.12+ recommended for junction checks), Git and PowerShell:

```powershell
git switch v2
git pull --ff-only origin v2
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Validate
```

For the actual Chromium and PDF smoke test, install Playwright in your local Python environment:

```powershell
python -m pip install playwright
python -m playwright install chromium
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Validate -Browser
```

## 2. Login and deploy

```powershell
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Login
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Deploy -Browser
```

The dedicated OAuth profile is `portfolio`, bound to this checkout. The configuration pins the personal Cloudflare account ID. The deployment and secret commands refuse a missing/wrong profile, mismatched identity or account, and conflicting environment credentials. Login creates or reauthenticates this profile, not the default Mendflows profile. Confirm the exact Worker name only after the account check succeeds. The script stages tracked browser assets only. Save the actual HTTPS workers.dev address from the deployment output. Until configuration is complete, the Worker fails closed.

## 3. Protect only portfolio-admin

In the Cloudflare dashboard, enable Zero Trust if necessary. Open Workers & Pages > portfolio-admin > Access. Protect this Worker behind Access > All traffic. In Zero Trust > Access > Applications, edit the matching application policy so only wissem.bijaui@gmail.com is allowed; remove broad account/domain or bypass policies. Enable an appropriate identity provider (for example email one-time PIN). Record the application's Audience (AUD) and the Zero Trust team domain (https://TEAM.cloudflareaccess.com). Do not apply protection to all Workers.

## 4. Configure secrets

Create a fine-grained PAT at https://github.com/settings/personal-access-tokens/new, restricted to wissem-bejaoui/portfolio, Contents read/write, with an expiry. Metadata read is automatic. Do not grant other permissions. GitHub PATs are repository-scoped, not branch-scoped; the Worker enforces v2, not the token itself.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Secrets
```

Enter GITHUB_TOKEN, ACCESS_TEAM_DOMAIN, ACCESS_AUD and ADMIN_EMAIL at the respective Wrangler prompts. Never put secret values in a command, JSON, GitHub commit, screenshot or chat. For rotation use `-Action Secrets -Secret GITHUB_TOKEN`. Wrangler secret put deploys the new secret immediately.

## 5. Live gate

```powershell
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Verify
```

Paste the actual Worker origin at the prompt, not a token. Anonymous checks must be denied or redirected. Then open /admin/index.html with the approved account, check Connected · v2, and verify session, snapshot, all three languages, preview and history. Make one small intentional edit, preview and publish, verify the new GitHub commit, then test restoring the preceding content version. Verify Pages separately. Do not make test writes to main.

Anonymous checks alone do not certify Access or production readiness. The script does not create the Access application, generate a PAT, grant permissions, change the Pages branch or execute a test write. The first real deployment and live validation require your account.

References: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ and https://developers.cloudflare.com/workers/configuration/secrets/.
