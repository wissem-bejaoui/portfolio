# Wissem Bejaoui — Portfolio

Static site for GitHub Pages. No framework, dependencies or build step.

## Structure

- `*.html`: eight canonical pages (French fallback content).
- `core/`: navigation, language and theme preferences; timeline and workflow behavior.
- `locales/{fr,en,ar}.json`: translation dictionaries with identical keys. Translate text here, not by cloning pages.
- `styles/`: shared theme tokens, base layout, page-specific styles.
- `assets/`: CVs, workshop photograph and project SVG illustrations.
- `404.html`: compatibility redirect for old language-specific links.

## Run locally

From the repository root, run `python -m http.server 8000` and open http://localhost:8000. Use HTTP rather than file:// so locale JSON can load.

Language: FR, EN, AR; Arabic sets RTL. Links use ?lang=fr/en/ar. The language and theme preferences are saved separately. Original page content stays in place when switching languages.

## Edit

Add the same translation key in all three locale JSON files. Use `data-i18n` on a text-only element or an `<!--i18n:key-->` marker directly before a text node with mixed markup. Use `data-i18n-alt`, `data-i18n-aria-label`, or `data-i18n-href` for localized attributes. Update theme tokens in styles/theme.css. No per-language HTML copies.
