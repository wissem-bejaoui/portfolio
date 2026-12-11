# Wissem Bejaoui — Portfolio

Static site for GitHub Pages. No framework, dependencies or build step.

## Structure

- `*.html`: nine canonical pages (French fallback content).
- `core/`: navigation, language and theme preferences; timeline and workflow behavior.
- `locales/{fr,en,ar}.json`: translation dictionaries with identical keys. Translate text here, not by cloning pages.
- `styles/`: shared theme tokens, base layout, page-specific styles.
- `assets/`: workshop photograph and project SVG illustrations.
- `404.html`: compatibility redirect for old language-specific links.

## Run locally

From the repository root, run `python -m http.server 8000` and open http://localhost:8000. Use HTTP rather than file:// so locale JSON can load.

Language: FR, EN, AR; Arabic sets RTL. Links use ?lang=fr/en/ar. The language and theme preferences are saved separately. Original page content stays in place when switching languages.

## Edit

Add the same translation key in all three locale JSON files. Use `data-i18n` on a text-only element or an `<!--i18n:key-->` marker directly before a text node with mixed markup. Use `data-i18n-alt`, `data-i18n-aria-label`, or `data-i18n-href` for localized attributes. Update theme tokens in styles/theme.css. No per-language HTML copies.

## CV

`cv.html` uses the same translation catalog and experience keys as the portfolio. The former two static CV PDFs are retired. Visitors view the CV in their selected language and can print or save it as PDF using the browser. The print stylesheet uses A4 and a light, text-based layout regardless of the site theme.

## Unified Data Core

`data/portfolio.json` is the single editable source for profile, experience, skills, education, languages, projects and additional CV information. Each translated field is an object with `fr`, `en`, and `ar`; records have stable IDs and independent `visibility.website` / `visibility.cv` flags. Experience is stored oldest-first, with display order set in `settings`. `cvDescription` is optional and allows a shorter CV variant. The web project refers to the existing web skill by `skillRef`. UI labels and demo dialogue stay in `locales/`. The original French HTML is a static fallback; on successful data load the shared core renders the live records. No admin publishing service is configured yet.

## Admin workspace (phase 2)

Open `/admin/index.html` on a local HTTP server or the v2 preview. It is a responsive **local editing** workspace using the same theme and data core. Select FR/EN/AR to inspect translated fields; links open the matching website or CV locale. It has no authentication, write API, credentials or publishing capability. Its `noindex` tag is not an access-control mechanism; only already-public content is shown. Do not put secrets or private records in public JSON. The editor has no server write access. Secure server-side authentication and publication are separate phases.

## Smart Editor (phase 3)

Edit fields in FR, EN and AR; add, delete, reorder records; change visibility and experience display order. All edits are held in memory and are never published by this interface. Export JSON validates the full data model and downloads `portfolio.json`; discard restores the loaded source. Reload/close can lose unexported edits (browser warning when dirty). Existing CNC/n8n detail pages require their records, so deletion is prevented; visibility can be changed. Linked skills cannot be deleted while referenced. Additional CV-only records do not have a public website section. The website/CV links still show published content, not local edits. No credentials should be entered here.

## Translation Manager (phase 4)

The Translations section edits the three languages side by side, including canonical professional content and existing public interface keys. Search by text or field, filter by content/interface, section, missing/complete/optional status, and view per-language coverage. Empty optional CV overrides do not count as missing. The editor checks catalog keys and nonempty values before exporting. Export changes downloads `portfolio-changes.json`, a local bundle containing the canonical data and the three locale files; discard restores both. No automatic translation or GitHub write is performed. The Admin interface itself remains English. The public website/CV links still show published data until the preview/publish phase.

## Secure Admin API (phase 5)

Worker code and deployment instructions: [server/README.md](server/README.md). Authentication is mandatory on all Worker routes. The Worker is not deployed; editor publication is wired in phase 6. The only supported publication target is v2.

## Preview & Publish (phase 6)

Preview opens the actual public page in a same-origin frame using a frozen, validated in-memory draft. Navigate all nine pages, switch languages and desktop/mobile view. Contact/external clicks are disabled; closing the preview discards its snapshot, not the editor changes. Normal visitors never receive draft data. Save & Publish is available only with an authenticated Worker snapshot, valid changes and explicit confirmation; a failed/ambiguous publication retains the draft, disables further writes and requires reload. Export remains available when valid. The server still restricts publication to four files on v2. A commit is not a deployment. Run `node --test tests/admin-preview-publish.test.mjs` for the added regression tests. No live Worker has been deployed.

## Version History & Rollback (phase 7)

The protected History section lists recent commits touching the four managed files (up to 20 per file, merged and limited to 40). Compare a selected compatible ancestor with the current committed content, preview it, and restore after confirmation. Restore is disabled while local changes exist or the revision has changed. The server rereads and validates the historical files against the current schema and commits only changed approved files. Older incompatible versions may be unavailable; code and assets are never rolled back. No force push or branch reset is used. Requires the deployed Access-protected Worker. Run `node --test tests/admin-history.test.mjs` for regression tests.

## Global audit (phase 8)

Local validation (no GitHub Actions): `node --test tests/*.test.mjs`. Use Node.js 22+ and Python 3. For an optional actual-browser smoke test, install Playwright Python (`python -m pip install playwright`, `python -m playwright install chromium`) and run `python scripts/browser-smoke.py` from the repository root. The browser test starts its own localhost HTTP server. The Worker still requires Cloudflare Access configuration and live deployment verification. Display visibility is not privacy: the public JSON and Git history remain readable and the static French fallback may contain older public content. Never enter private information. Draft preview is in memory, and if its frame cannot access the draft, it shows an error instead of substituting the published page. Metadata titles and descriptions remain editable in the locale catalogs. CV pagination may vary with browser/font and content; verify the generated PDFs before use.

## Deployment setup

For Windows, use [the guided deployment](server/DEPLOY-WINDOWS.md). Start with `powershell -ExecutionPolicy Bypass -File scripts/admin-deploy.ps1 -Action Validate`. The default action is validation only; actual Worker deployment and secret changes require separate explicit actions. No Cloudflare account configuration or public Pages branch change has been performed.

## Google sign-in migration

The previous Cloudflare Access setup sections describe retired development phases. The current Worker uses direct Google OIDC and signed sessions, without Zero Trust. Follow [the current Windows setup](server/DEPLOY-WINDOWS.md); only the personal Google account is accepted. Public site and local browser editor are unchanged.

## Portfolio Builder: presentation core

The manager now includes per-page layout presets, background photos and project media (public HTTPS direct files or tracked assets). SVGs are rendered as images, not injected markup; video files use native controls, never autoplay. Current content and default classic layouts are preserved. External media loads from its host and must be publicly accessible. Direct file URLs only; embedded websites, YouTube iframe previews and binary uploads are not yet supported. Background photos are not printed on the CV. Design settings and media are stored in the same validated content bundle.

Manager usability: grouped navigation, mobile menu, sticky publish toolbar, change summary before publication, inline history comparison, shared-record CV visibility builder, and local unpublished draft recovery. Draft recovery checks content equality against its original baseline; a conflicting draft can be exported instead of overwriting changed published content. Local storage contains public portfolio draft content, never login credentials.

### Builder media and identity

The media library registers reusable public URLs (100 entries maximum). Photo/SVG/video files use native media elements. YouTube/Vimeo use click-to-load, sandboxed, provider-specific embeds; arbitrary external websites are links rather than iframes. No automatic third-party iframe loads. Theme palettes and typography are shared public presentation tokens, independent of the manager's theme. Navigation visibility is presentational, not access control. SEO overrides apply in-browser; source HTML/social crawler metadata is not yet regenerated. Binary uploads remain pending.

### Direct media upload and workspace tools

Authenticated uploads accept raster PNG/JPEG/WebP/GIF and short MP4/WebM files up to 4 MiB. The server checks file signatures, assigns a SHA-256 content-addressed path under assets/uploads, creates a non-force Git commit on v2, and serves uploaded bytes via the protected Worker with range support. Only files are committed during upload; library registration is an unpublished change until Publish. Uploads require a clean draft and confirmation that the file becomes public immediately. No raw SVG/HTML upload, no new cloud service or secret. Removing a library reference does not delete the file or Git history. Larger videos should use external hosting. Worker Free CPU and actual upload/video playback need live verification. Global workspace search, validation review links and JSON backup import/export were also added; backups exclude binary media. Imported content stays local until explicitly published.

### Page builder and design presets

Six coordinated design templates (Professional, Creative, Photographer, Video editor, Developer, Minimal) update only draft presentation settings. Homepage sections can be shown/hidden and reordered beneath the hero; CV section order and project gallery stack/grid/carousel are configurable. Three prebuilt SVG motion assets are reusable in the media library. No arbitrary SVG source editor or user-authored executable code is enabled. All presets preserve portfolio records, media references and translations. Translation editing groups fields by section, with content as the default view.

### Custom blocks and motion studio

The Page builder supports up to 20 ordered text, media, HTTPS action and animated illustration blocks per supported public page, plus project-specific blocks. Blocks appear after native page content and use localized text, shared media validation and the existing draft/preview/publish flow. Motion styles are orbit, bars and wave with an allowlisted accent and 2–20-second cycle; SVG is generated from known elements and honors reduced motion. No arbitrary markup, CSS or scripts are accepted. Static HTML SEO generation remains pending.

### Shared validation and static metadata

Browser and Worker now import the same strict content schema. Validation includes the combined JSON publication limit. Unfinished drafts may be exported for safekeeping (valid content is still required for import/publish). French SEO changes, including removal of overrides, update only the existing title and description tags in approved public HTML pages, atomically with content. Rollback regenerates metadata from restored content using the current HTML template, not historical code. English and Arabic remain runtime metadata; no language-specific static HTML or social cards are generated. No arbitrary HTML write path is exposed.

### QA hardening

Conflicting browser drafts are archived locally under Settings / Recovered drafts instead of being deleted when published content changes. Reload discards a draft only after a successful read. Recovery storage is device-local and subject to browser storage limits; no cloud backup is implied. Project selectors use up to four columns, gallery layouts retain their intended mobile grid, and homepage project cards may display video media when no image exists. Custom block headings require all three languages or no heading. Media entries can be reordered from the project editor.

### Workspace loading and media localization QA

Incoming snapshots are validated before replacing the editor baseline; failed reloads retain existing local changes. Project navigation no longer overwrites live-demo labels on language changes. Media button labels and accessibility names update without recreating existing project gallery players. Empty project lists render a translated message. Invalid drafts cannot be previewed until validation issues are resolved, with an explicit explanation when invoking a per-page preview.
