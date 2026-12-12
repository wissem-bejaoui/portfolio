"""Optional Chromium integration smoke. Run from a full checkout; no network or credentials needed."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json

root = Path(__file__).resolve().parent.parent
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
data = json.loads((root / "data/portfolio.json").read_text(encoding="utf-8"))
pages = ("index", "experience", "skills", "education", "projects", "cnc", "n8n", "contact", "cv")
errors = []
try:
    with sync_playwright() as p, TemporaryDirectory() as output:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.on("pageerror", lambda error: errors.append(str(error)))
        for language in ("fr", "en", "ar"):
            for name in pages:
                page.goto(f"{base}/{name}.html?lang={language}")
                page.wait_for_function("document.documentElement.dataset.contentReady === 'true'")
                assert page.locator("html").get_attribute("lang") == language
                assert page.locator("html").get_attribute("dir") == ("rtl" if language == "ar" else "ltr")
                if name == "cv":
                    assert page.locator(".cv-role").inner_text() == data["profile"]["role"][language]
                    assert page.locator("#cv-print").is_enabled()
                    page.pdf(path=str(Path(output) / f"cv-{language}.pdf"), prefer_css_page_size=True, print_background=True)
                    assert (Path(output) / f"cv-{language}.pdf").stat().st_size > 1000
        page.set_viewport_size({"width": 390, "height": 844})
        for name in pages:
            page.goto(f"{base}/{name}.html?lang=ar")
            page.wait_for_function("document.documentElement.dataset.contentReady === 'true'")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), f"Mobile overflow: {name}"
        page.goto(f"{base}/n8n.html?lang=en")
        page.wait_for_function("document.documentElement.dataset.contentReady === 'true'")
        action = page.locator(".booking-action")
        action.click()
        assert action.get_attribute("data-stage") == "confirm"
        page.locator('[data-language="ar"]').click()
        page.wait_for_function("document.documentElement.lang === 'ar'")
        assert action.get_attribute("data-stage") == "confirm"
        action.click()
        assert action.get_attribute("data-stage") == "done"
        # Canvas is the default route, using the real authorized preview and canonical profile.
        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(f"{base}/admin/index.html?lang=en")
        page.locator('#manager-main[data-route="canvas"]').wait_for()
        canvas = page.frame_locator("#preview-frame")
        canvas.locator('html[data-canvas-ready="true"][data-content-ready="true"]').wait_for()
        assert page.locator('#studio-top-tools #publish-data').count() == 1
        assert canvas.locator('html').evaluate('(el) => el.ownerDocument.defaultView.innerWidth') == 1440
        page.locator('#preview-size').select_option('tablet')
        assert canvas.locator('html').evaluate('(el) => el.ownerDocument.defaultView.innerWidth') == 768
        page.locator('#preview-size').select_option('mobile')
        assert canvas.locator('html').evaluate('(el) => el.ownerDocument.defaultView.innerWidth') == 390
        page.locator('#preview-size').select_option('desktop')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
        page.locator('#preview-data').click()
        page.locator('dialog[data-mode="modal"]:modal').wait_for()
        page.locator('#close-preview').click()
        page.locator('dialog[data-mode="studio"][open]').wait_for()
        canvas.locator('html[data-canvas-ready="true"][data-content-ready="true"]').wait_for()
        canvas.locator('.hero .role').wait_for()
        page.on('dialog', lambda dialog: dialog.accept())
        assert page.locator('#canvas-layers [data-layer-id^="home:"]').count() == 0
        page.locator('#canvas-add-section').click()
        page.locator('#canvas-insert-menu').get_by_role('button', name='About', exact=True).click()
        canvas.locator('[data-home-section="about"]').wait_for()
        page.get_by_role('button', name='Hide section', exact=True).click()
        assert page.locator('[data-layer-id="home:about"]').inner_text() == 'About · Hidden'
        canvas.locator('[data-home-section="about"]').wait_for(state='detached')
        page.get_by_role('button', name='Remove from Home', exact=True).click()
        assert page.locator('[data-layer-id="home:about"]').count() == 0
        canvas.locator('.hero .role').click()
        inspector = page.locator("#manager-content").get_by_label("Professional title")
        inspector.fill("Canvas smoke role")
        inspector.press("Tab")
        canvas.locator('.hero .role').filter(has_text="Canvas smoke role").wait_for()
        page.locator("#canvas-undo").click()
        canvas.locator('.hero .role').filter(has_text=data["profile"]["role"]["en"]).wait_for()
        page.locator("#canvas-redo").click()
        canvas.locator('.hero .role').filter(has_text="Canvas smoke role").wait_for()
        page.locator("#canvas-undo").click()
        canvas.locator('.hero .role').filter(has_text=data["profile"]["role"]["en"]).wait_for()
        assert page.locator("#publish-data").is_disabled()
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{base}/admin/index.html?lang=en#profile")
        page.locator("#manager-content input").first.wait_for()
        # Edit the actual profile role; ensure draft CV receives it and publishing remains disabled locally.
        role = page.locator(".manager-edit-field").filter(has_text="Professional title").locator("input")
        role.fill("Draft technician smoke test")
        assert page.locator("#publish-data").is_disabled()
        page.locator("#preview-data").click()
        page.locator("#preview-page").select_option("cv")
        frame = page.frame_locator("#preview-frame")
        frame.locator(".cv-role").filter(has_text="Draft technician smoke test").wait_for()
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        assert role.input_value() == data["profile"]["role"]["en"]
        # The new docked workspace updates the authorized preview without publishing.
        page.set_viewport_size({"width": 1440, "height": 900})
        page.locator("#studio-data").click()
        page.locator('dialog[data-mode="studio"][open]').wait_for()
        page.locator("#preview-page").select_option("cv")
        role.fill("Live studio QA")
        page.frame_locator("#preview-frame").locator(".cv-role").filter(has_text="Live studio QA").wait_for()
        assert page.locator("#preview-status").inner_text() == "Live · Unpublished"
        page.locator("#expand-preview").click()
        page.locator('dialog[data-mode="modal"]:modal').wait_for()
        page.frame_locator("#preview-frame").locator(".cv-role").filter(has_text="Live studio QA").wait_for()
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        assert role.input_value() == data["profile"]["role"]["en"]
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{base}/admin/index.html?lang=en#appearance")
        page.get_by_role("button", name="Emerald", exact=True).click()
        page.get_by_role("button", name="Editorial serif", exact=True).click()
        page.get_by_role("button", name="Preview theme", exact=True).click()
        page.frame_locator("#preview-frame").locator('html[data-palette="emerald"][data-font="serif"]').wait_for()
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        page.locator('#manager-menu').click()
        page.locator('#manager-nav a[href="#media"]').click()
        page.get_by_role("textbox", name="Media name", exact=True).fill("Sample showreel")
        page.get_by_role("combobox", name="Media type", exact=True).select_option("youtube")
        page.get_by_role("textbox", name="Media source", exact=True).fill("https://youtu.be/dQw4w9WgXcQ")
        page.get_by_role("button", name="Add to library", exact=True).click()
        page.locator(".manager-library-item").filter(has_text="Sample showreel").wait_for()
        assert page.locator(".manager-library-item iframe").count() == 0
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        page.goto(f"{base}/admin/index.html?lang=en#search")
        page.get_by_role("searchbox", name="Search workspace").fill("Profile")
        page.locator(".manager-search-result").first.wait_for()
        page.goto(f"{base}/admin/index.html?lang=en#media")
        assert page.get_by_role("button", name="Upload file", exact=True).is_disabled()
        page.goto(f"{base}/admin/index.html?lang=en#builder")
        page.get_by_role("button", name="Use Video editor", exact=True).click()
        page.get_by_role("button", name="Preview homepage", exact=True).click()
        frame = page.frame_locator("#preview-frame")
        frame.locator('html[data-palette="amber"][data-layout="centered"]').wait_for()
        frame.locator('[data-home-section="projects"]').wait_for()
        assert frame.locator('[data-home-section]').first.get_attribute("data-home-section") == "projects"
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        page.goto(f"{base}/admin/index.html?lang=en#cv")
        page.get_by_role("button", name="Move projects up", exact=True).click()
        page.get_by_role("button", name="Preview draft CV", exact=True).click()
        frame = page.frame_locator("#preview-frame")
        frame.locator('[data-cv-section="projects"]').wait_for(state="attached")
        assert frame.locator('.cv-section').nth(3).get_attribute("data-cv-section") == "projects"
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        page.goto(f"{base}/admin/index.html?lang=en#builder")
        blocks = page.locator(".manager-panel").filter(has=page.get_by_role("heading", name="Custom page blocks", exact=True))
        home = blocks.locator("details").filter(has=page.get_by_text("Home", exact=True)).first
        home.locator("summary").first.click()
        home.get_by_role("combobox", name="Block type").select_option("animation")
        home.get_by_role("button", name="Add block", exact=True).click()
        home.locator(".manager-motion-preview svg").wait_for()
        home.get_by_role("button", name="Preview page", exact=True).click()
        page.frame_locator("#preview-frame").locator("#builder-custom-blocks .portfolio-animation").wait_for()
        page.locator("#close-preview").click()
        page.locator(".manager-more summary").click()
        page.locator("#reset-data").click()
        page.goto(f"{base}/admin/index.html?lang=en#pages")
        page.get_by_text("Page metadata", exact=True).wait_for()
        assert page.evaluate("Boolean(window.PortfolioSchema)")
        # Search navigation must open the real profile editor, not the overview.
        page.goto(f"{base}/admin/index.html?lang=en#search")
        page.get_by_role("searchbox", name="Search workspace").fill("Profile")
        page.locator(".manager-search-result").filter(has=page.get_by_text("Profile", exact=True)).first.get_by_role("button", name="Open").click()
        page.locator("#manager-title").filter(has_text="Profile").wait_for()
        page.goto(f"{base}/admin/index.html?lang=en#settings")
        page.get_by_role("heading", name="Recovered drafts", exact=True).wait_for()
        # A malformed saved draft must survive a reload, even with a clean editor.
        page.evaluate("localStorage.setItem('portfolio-manager-draft-v1','{invalid draft')")
        page.reload()
        page.locator(".manager-notice").filter(has_text="Draft recovery failed").wait_for()
        page.locator(".manager-more summary").click()
        page.locator("#reload-data").click()
        page.locator(".manager-notice").filter(has_text="Draft recovery failed").wait_for()
        assert page.evaluate("localStorage.getItem('portfolio-manager-draft-v1')") == "{invalid draft"
        page.evaluate("localStorage.removeItem('portfolio-manager-draft-v1')")
        page.reload()
        page.get_by_role("heading", name="Recovered drafts", exact=True).wait_for()
        # Use an isolated public-page fixture; never write repository content.
        fixture = json.loads(json.dumps(data))
        fixture["projects"] = [{
            "id": "qa-generic-project",
            "title": {"fr":"Projet test","en":"QA project","ar":"مشروع اختبار"},
            "shortName": {"fr":"Test","en":"Test","ar":"اختبار"},
            "description": {"fr":"Démo","en":"Demo","ar":"عرض"},
            "visibility": {"website":True,"cv":False},
            "image":"","page":"","mediaLayout":"carousel",
            "media":[{"type":"link","src":"https://example.test/demo"}]
        }]
        page.route("**/data/portfolio.json", lambda route: route.fulfill(json=fixture))
        page.goto(f"{base}/projects.html?lang=en")
        page.wait_for_function("document.documentElement.dataset.contentReady === 'true'")
        demo = page.locator(".portfolio-external-link")
        assert demo.inner_text() == "Open live demo"
        assert demo.get_attribute("href") == "https://example.test/demo"
        page.locator('[data-language="ar"]').click()
        page.wait_for_function("document.documentElement.lang === 'ar'")
        demo.filter(has_text="فتح العرض").wait_for()
        assert demo.inner_text() == "فتح العرض"
        assert demo.get_attribute("href") == "https://example.test/demo"
        assert "project=qa-generic-project" in page.locator(".focus-copy a").get_attribute("href")
        page.unroute("**/data/portfolio.json")
        page.goto(f"{base}/admin/index.html?lang=en#projects")
        page.locator(".manager-record").first.wait_for()
        page.set_viewport_size({"width": 320, "height": 700})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), "Manager mobile overflow"
        # A copied preview URL must not silently display published content.
        page.goto(f"{base}/index.html?preview=1&lang=en")
        page.get_by_role("alert").filter(has_text="Draft preview unavailable").wait_for()
        assert page.evaluate("PortfolioPreview.unavailable && !PortfolioPreview.active")
        assert page.locator(".hero").count() == 0
        assert not errors, errors
        browser.close()
        print("PASS: 27 language/page checks, 9 mobile widths, 3 generated PDFs, booking flow and admin draft preview.")
finally:
    server.shutdown()
