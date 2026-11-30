"""Browser smoke for a synthetic owner supplied on stdin; never prints session data."""
import json
import sys
from playwright.sync_api import sync_playwright

data = json.load(sys.stdin)
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    context.add_init_script("localStorage.setItem('manager_session', " + json.dumps(data["token"]) + ");")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(type(error).__name__))
    try:
        page.goto("https://editalhacker.jazzautomations.com.br/documentos", wait_until="networkidle", timeout=45000)
        page.get_by_text("Synthetic check", exact=True).wait_for(timeout=20000)
        with page.expect_download(timeout=20000) as download:
            page.get_by_role("button", name="Baixar arquivo", exact=True).click()
        assert download.value.suggested_filename == "synthetic.pdf"
        assert not errors, "Browser errors: " + ",".join(errors)
        page.screenshot(path="/tmp/manager-documents-ui.png", full_page=True)
        print("PASS browser owner session loads private documents and downloads synthetic PDF")
    finally:
        browser.close()
