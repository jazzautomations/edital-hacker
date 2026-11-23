#!/usr/bin/env python3
"""Grava o paywall -> checkout Pix -> confirmacao, como Bebe (franquia gratis ja usada)."""
import json, re, time
from playwright.sync_api import sync_playwright

BASE = "https://editalhacker.jazzautomations.com.br"
TOKEN = open("/tmp/bebe_token.txt").read().strip()
OUT = "/home/h/edital-hacker/video/broll"

with sync_playwright() as pw:
    ctx = pw.chromium.launch(headless=True).new_context(
        viewport={"width": 1920, "height": 1080},
        record_video_dir=OUT,
        record_video_size={"width": 1920, "height": 1080},
        locale="pt-BR",
    )
    ctx.add_init_script(f"localStorage.setItem('manager_session', {json.dumps(TOKEN)});")
    page = ctx.new_page()

    # radar -> primeiro edital com "Testar na banca" que NAO seja o ja feito
    page.goto(f"{BASE}/oportunidades", wait_until="networkidle", timeout=45000)
    page.wait_for_timeout(3000)
    btn = page.locator("button:has-text('Testar na banca'), a:has-text('Testar na banca')").first
    btn.click()
    page.wait_for_timeout(5000)
    page.screenshot(path="/tmp/pix_0_paywall.png")

    # espera a tela de paywall / checkout
    for k in range(4):
        page.evaluate("window.scrollBy(0, 350)"); page.wait_for_timeout(2000)
    page.screenshot(path="/tmp/pix_1_scrolled.png")

    # procura CTA de pagamento
    clicked = None
    for txt in ["Pagar", "Destravar", "Gerar Pix", "R$ 9,90", "R$9,90", "Continuar"]:
        b = page.locator(f"button:has-text('{txt}'), a:has-text('{txt}')").first
        if b.count():
            b.click(); clicked = txt; break
    print("cta:", clicked)
    page.wait_for_timeout(4000)
    page.screenshot(path="/tmp/pix_2_checkout.png")

    # preenche CPF se pedir
    cpf = page.locator("input[placeholder*='CPF' i], input[name*='cpf' i], input[inputmode='numeric']").first
    if cpf.count():
        cpf.fill("52998224725"); page.wait_for_timeout(800)
        for txt in ["Gerar", "Pagar", "Continuar", "Criar"]:
            b = page.locator(f"button:has-text('{txt}')").first
            if b.count():
                b.click(); print("cpf+click", txt); break
        page.wait_for_timeout(5000)
    page.screenshot(path="/tmp/pix_3_qr.png")
    page.wait_for_timeout(3000)

    # simula pagamento (sandbox)
    for txt in ["Simular pagamento", "Simular", "Já paguei", "Confirmar"]:
        b = page.locator(f"button:has-text('{txt}'), a:has-text('{txt}')").first
        if b.count():
            b.click(); print("simulou:", txt); break
    page.wait_for_timeout(6000)
    page.screenshot(path="/tmp/pix_4_confirm.png")
    page.wait_for_timeout(5000)
    ctx.close()
    print("pix gravado")
