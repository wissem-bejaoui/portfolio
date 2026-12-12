# Portfolio Admin — Google login (Windows)

No Zero Trust, Cloudflare Access, payment card or separate database is needed by this architecture. Keep the existing personal Worker. If any Access policy was enabled for this Worker, remove it only for portfolio-admin. Do not touch Mendflows.

## 1. Validate and redeploy

```powershell
git switch v2
git pull --ff-only origin v2
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Deploy -Browser
```

The script pins the personal Cloudflare account and profile portfolio; it refuses other accounts. Save the exact HTTPS Worker origin from Wrangler (no trailing slash).

## 2. Google Auth Platform

Open https://console.cloud.google.com/auth/overview and select or create a personal Google Cloud project, e.g. Portfolio Admin. Configure Branding with app name Portfolio Manager and your own support email. Audience: External, Testing; add wissem.bijaui@gmail.com as test user. Data Access: openid and email only. Create a Web application OAuth client under Clients. Authorized redirect URI: the exact deployed Worker origin followed by /auth/callback. No JavaScript origin is required by this server redirect flow. Keep the Client ID and Client Secret for the next step. No Drive, Gmail or other API scope is requested. Do not enable billing just for sign-in.

## 3. Worker secrets

Create a fine-grained GitHub PAT at https://github.com/settings/personal-access-tokens/new restricted to wissem-bejaoui/portfolio, Contents read/write, expiry. Metadata read is automatic. PAT is repository-scoped; the server restricts publication to v2.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Secrets
```

Enter GITHUB_TOKEN, ADMIN_ORIGIN (exact HTTPS origin without trailing slash), GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET when prompted. SESSION_SECRET is generated automatically from 32 random bytes, passed to Wrangler without printing it. Re-running All or -Secret SESSION_SECRET rotates the signing key and invalidates existing sessions. Never send credentials in chat or commit them.

## 4. Verify

```powershell
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Verify
```

Open the deployed Worker /admin/index.html. It redirects to its Google sign-in page. Login with wissem.bijaui@gmail.com. Verify Connected · v2, preview, small intended publication and rollback. Try an unauthorized Google account and an incognito unauthenticated API request. All protected data and APIs must deny access. Public login page and its shared CSS/theme JS are intentionally accessible.

## Security and limits

Google authorization code flow uses state, nonce, PKCE S256 and exact redirect URI. The server validates Google RSA signature, audience, issuer, expiry, verified allowlisted email and nonce. Only the configured HTTPS origin is accepted. The server signs a host-only Secure HttpOnly SameSite=Lax session cookie for one hour, no refresh token persisted, no Google token exposed to browser. Logout clears the cookie; a copied session remains usable until expiry unless the signing key is rotated. No database or server-side session revocation list. Existing publication and rollback same-origin checks are retained. The old Cloudflare Access headers are not trusted. No live Google login is verified until you configure your OAuth client.

Google reference: https://developers.google.com/identity/openid-connect/openid-connect

Outbound requests use `redirect: manual` and reject all non-success responses, including redirects. This is compatible with the Worker's pinned 2026-12-01 compatibility date and prevents OAuth and GitHub credentials from being forwarded to a redirect destination. No compatibility date change or new secrets are required.


## Release gate (v2)

Before migrating publication to main, run from the existing Windows checkout:

```powershell
git switch v2
git pull --ff-only origin v2
powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action ReleaseCheck
```

ReleaseCheck requires Node 22+, Python and Playwright with Chromium installed. It runs the entire Node suite, Chromium/PDF smoke and tracked-asset staging. It checks that the tracked worktree is clean, HEAD equals remote v2, and main is an ancestor, before and after validation. It prints the exact candidate revision. The local staging directory is regenerated; no remote branch or Worker is changed. A failure blocks the gate. Do not skip or bypass it to release.

After a local gate pass, deploy the candidate to the existing authenticated Worker and run Verify. Manually test login, preview, media upload/playback, a deliberate reversible content edit and restoration, and logout/reconnect. Uploading a test binary makes it public in Git history, so use only a non-sensitive asset. Confirm GitHub Pages' source branch in repository Settings / Pages; the API's branch is currently pinned to v2. Switching publication to main requires a separately validated code/config change and deployment. Do not merge solely on the basis of mocked tests or a local gate pass. No secrets need to be rotated for this gate.

Deploy now always runs the complete ReleaseCheck, including browser/PDF tests, even when -Browser is omitted. There is no skip-tests confirmation. After the Cloudflare account confirmation it checks that local and remote v2 still match the tested revision and main has not diverged, then restages tracked assets. This does not replace live authenticated Worker QA.

Preview isolation: a preview URL opened outside its authorized manager frame displays an unavailable notice instead of silently displaying published content. Ordinary public URLs are unchanged. Draft preview external/contact link activation is blocked for primary and auxiliary clicks; this is a UI navigation guard, not a network sandbox. The release gate includes Node preview-isolation tests and a standalone-preview browser regression.

The browser gate also runs `scripts/preview-dom-smoke.py` against the actual preview script in real Chromium DOM and iframes without a network server. Its six checks simulate the route URL, so they supplement, not replace, `browser-smoke.py` and live Worker tests. For an isolated check run `python scripts/preview-dom-smoke.py`; optionally set `PORTFOLIO_CHROMIUM` to an installed Chromium executable for that check.

Uploaded media delivery verifies the SHA-256 content-addressed filename and file signature before responding to GET or HEAD, including byte ranges. The Worker rejects corrupted upstream bytes with a generic 502; unsupported or unsatisfiable single ranges return 416. Range delivery still fetches and verifies the complete file (maximum 4 MiB), so live Worker CPU and video playback remain part of release QA.

GitHub publication and upload recheck the current revision even for unchanged content or reused media. Parent/tree object IDs and ref-update acknowledgements must match the expected format/result; unconfirmed writes require reload before retrying. These checks do not change the publication branch or authorize automatic retries.

Conflicting reloads preserve existing stored recovery data. If the in-memory editor has changes, it first archives a separate content bundle; if storage is full or the recovery archive is unreadable, reload is canceled and the user can export current changes. Normal explicitly confirmed discard is unchanged. Recovery files remain local and unencrypted.

Draft autosave and removal compare the last observed browser storage value before replacing it. Storage changes from another open tab suspend publication/autosave until recovery; export or reload to preserve both versions. Recovery archive deletion rereads the archive so entries added since the panel was opened are not intentionally removed. These are best-effort browser storage conflict checks, not an atomic cross-tab database transaction. Native unit tests exercise the storage model; browser integration still requires full release QA.

Portfolio Studio redesign: the Studio button opens a non-modal, authorized draft preview alongside the editor on wide displays and above it on narrow displays. Edits refresh the preview after 500 ms when validation passes; invalid edits pause the preview. Preview remains unpublished and the existing modal preview, shared theme, publication, authentication and recovery paths remain intact. The browser suite now checks live draft updates in the docked workspace.

Canvas-first workspace: the default Manager route is Canvas. The authorized real page is centered; supported canonical profile fields, home sections, CV order, page style and page-level custom blocks are addressed by the Explorer and Inspector. Canvas history is local to the current editing session, not GitHub history. Full editors remain accessible through Content & settings. No arbitrary HTML/CSS positioning is persisted. New browser tests cover direct selection and undo/redo.

Canvas workspace shell now uses an independent top toolbar, icon rail, scrollable Explorer and Inspector, and true 1440/768/390 px preview artboards scaled to the available workspace. Preview returns to Canvas after closing fullscreen. Public theme remains unchanged. New browser assertions check real iframe viewport width and navigation.

Home section membership is explicit: unadded optional sections are listed only in Add section; added hidden sections retain their layer; removing a section does not remove its source records. Legacy visible sections remain added. Legacy false entries without an explicit added marker are treated as available because old data could not distinguish never-added from previously hidden. New writes use added:true and a subset of section IDs; deploy the updated shared schema before publishing such drafts. The full builder uses the same model.
