#!/usr/bin/env python3
"""Grava a sabatina ao vivo como Bebe — o momento chave do video.
Veredito detectado pelo marcador real: section[aria-label='Parecer da banca']."""
import json, time
from playwright.sync_api import sync_playwright

BASE = "https://editalhacker.jazzautomations.com.br"
OPP = "k57dn0z3vwkf4fmtg4r4za0vkh8jdk40"  # Espetaculo Musical Natalino - Forquilha/CE
TOKEN = open("/tmp/bebe_token.txt").read().strip()
OUT = "/home/h/edital-hacker/video/broll"
VERDICT = "section[aria-label='Parecer da banca']"

ANSWERS = [
    "Sou cantora e produtora de São Paulo, MEI, dez anos de carreira. Quero levar o show do meu terceiro álbum, o Dissolução — banda de 5, repertório autoral de jazz, MPB e R&B.",
    "Sim, certidão MEI válida, declarações de residência, étnico-racial e PCD já geradas na plataforma. O termo de execução cultural eu assino com meu contador.",
    "O show acontece na praça central de Forquilha em dezembro, dentro da programação natalina da cidade — uma apresentação única de 60 minutos, aberta ao público.",
    "Orçamento total de R$ 18 mil: cachês da banda, ensaio, transporte saindo de SP, hospedagem, figurino e uma oficina de canto gratuita pra comunidade como contrapartida.",
    "Público estimado de 800 pessoas, com intérprete de libras e área acessível. Divulgação pelas redes e pela prefeitura.",
    "Já executei projeto com termo de fomento (ProAC 2021, prestação aprovada). MEI ativa desde 2019, CNDs em dia.",
    "A conexão com o território é o intercâmbio: levar repertório autoral de SP pra uma cidade que pouco recebe jazz/MPB ao vivo, e a oficina deixa um legado pros músicos locais.",
]

def verdict_visible(page):
    return page.locator(VERDICT).count() > 0

with sync_playwright() as pw:
    ctx = pw.chromium.launch(headless=True).new_context(
        viewport={"width": 1920, "height": 1080},
        record_video_dir=OUT,
        record_video_size={"width": 1920, "height": 1080},
        locale="pt-BR",
    )
    ctx.add_init_script(f"localStorage.setItem('manager_session', {json.dumps(TOKEN)});")
    page = ctx.new_page()
    page.goto(f"{BASE}/sabatina/{OPP}", wait_until="networkidle", timeout=45000)
    page.wait_for_timeout(3500)
    # rola pela rubrica — mostra pesos e desclassificadores
    page.evaluate("window.scrollBy(0, 400)"); page.wait_for_timeout(1800)
    page.evaluate("window.scrollBy(0, 400)"); page.wait_for_timeout(1800)
    page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(1200)
    page.screenshot(path="/tmp/sab_0_rubrica.png")

    for txt in ["Começar", "Iniciar sabatina", "Testar na banca", "Fazer sabatina"]:
        btn = page.locator(f"button:has-text('{txt}')").first
        if btn.count():
            btn.click(); print("clicked:", txt); break

    answered = 0
    for i in range(30):  # até ~30 ciclos de 12s ≈ 6 min
        page.wait_for_timeout(4000)
        if verdict_visible(page):
            print("VEREDITO na iteração", i)
            break
        ta = page.locator("textarea:visible:not([disabled])")
        if ta.count() == 0:
            continue  # banca pensando
        ans = ANSWERS[min(answered, len(ANSWERS) - 1)]
        ta.last.click(); ta.last.fill(ans)
        page.wait_for_timeout(800)
        sent = False
        for sel in ["button:has-text('Enviar')", "button[type='submit']"]:
            b = page.locator(sel).last
            if b.count():
                b.click(); sent = True; break
        if not sent:
            ta.last.press("Enter")
        answered += 1
        print("resposta", answered, "enviada")
        page.wait_for_timeout(12000)
        page.screenshot(path=f"/tmp/sab_turn{i}.png")

    if not verdict_visible(page):
        print("veredito NÃO chegou — turnos:", answered)
    else:
        # segura o veredito: rola devagar por ele todo
        page.evaluate("document.querySelector(\"section[aria-label='Parecer da banca']\").scrollIntoView({block:'start'})")
        page.wait_for_timeout(4000)
        page.screenshot(path="/tmp/sab_verdict_top.png")
        for k in range(4):
            page.evaluate("window.scrollBy(0, 350)"); page.wait_for_timeout(2500)
        page.screenshot(path="/tmp/sab_verdict_end.png")
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(3000)
    ctx.close()
    print("sabatina gravada — respostas:", answered)
