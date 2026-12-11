"""Offline Chromium DOM check for the actual preview script; route URLs are simulated."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

source = (Path(__file__).resolve().parent.parent / 'core/preview.js').read_text(encoding='utf-8')
markup = '<h1>Published fallback</h1><a id="external" href="https://example.test/">Demo</a><a id="internal" href="projects.html?project=qa">Project</a><a id="anchor" href="#section">Section</a>'


def run(frame, requested):
    # The actual frame and DOM are Chromium's; only the URL is supplied to the IIFE.
    frame.evaluate("""({source, requested}) => {
      const query = requested ? '?preview=1' : '';
      new Function('location', source)({search:query,origin:location.origin,href:'https://portfolio.test/index.html'+query});
    }""", {'source': source, 'requested': requested})


with sync_playwright() as p:
    options = {'headless': True}
    if os.environ.get('PORTFOLIO_CHROMIUM'):
        options['executable_path'] = os.environ['PORTFOLIO_CHROMIUM']
    browser = p.chromium.launch(**options)
    public = browser.new_page()
    public.set_content(markup)
    run(public, False)
    assert public.locator('h1').inner_text() == 'Published fallback'
    assert public.evaluate('!PortfolioPreview.active && !PortfolioPreview.unavailable')
    print('PASS public DOM')
    standalone = browser.new_page()
    standalone.set_content(markup)
    run(standalone, True)
    assert standalone.get_by_role('alert').inner_text().startswith('Draft preview unavailable')
    assert standalone.locator('h1').count() == 0
    print('PASS standalone preview clears fallback DOM')
    manager = browser.new_page()
    manager.set_content('<iframe id="draft"></iframe><iframe id="other"></iframe>')
    manager.evaluate("""window.PortfolioDraftPreview={read:caller=>caller===document.querySelector('#draft').contentWindow?{'data/portfolio.json':{marker:'draft-only'}}:null}""")
    draft = manager.locator('#draft').element_handle().content_frame()
    other = manager.locator('#other').element_handle().content_frame()
    for frame in (draft, other):
        frame.set_content('<html lang="ar"><body>'+markup+'</body></html>')
        run(frame, True)
    assert draft.evaluate("PortfolioPreview.active && PortfolioPreview.read('data/portfolio.json').marker === 'draft-only'")
    assert draft.locator('html').get_attribute('data-preview') == 'true'
    print('PASS designated real iframe receives draft')
    assert other.get_by_role('alert').is_visible()
    assert other.evaluate("PortfolioPreview.unavailable && PortfolioPreview.read('data/portfolio.json')===undefined")
    print('PASS unauthorized real iframe denied')
    for event in ('click', 'auxclick'):
        assert draft.evaluate("""event => !document.querySelector('#external').dispatchEvent(new MouseEvent(event,{bubbles:true,cancelable:true,button:event==='auxclick'?1:0}))""", event)
    print('PASS external primary and auxiliary events canceled')
    # Stop default navigation after the preview's own capture-phase guard runs.
    result = draft.evaluate("""() => {
      document.addEventListener('click', e => e.preventDefault(), {once:true});
      const a = document.querySelector('#internal');
      a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
      return a.getAttribute('href');
    }""")
    assert result == 'projects.html?project=qa&preview=1&lang=ar', result
    print('PASS internal link rewritten with project, preview and language')
    browser.close()
    print('6/6 Chromium DOM checks passed (navigation simulated, no network)')
