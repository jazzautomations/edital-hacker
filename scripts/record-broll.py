#!/usr/bin/env python3
"""B-roll recorder: grava clipes do Manager em producao como Bebe logada."""
import sys, time, json
from playwright.sync_api import sync_playwright

BASE = "https://editalhacker.jazzautomations.com.br"
TOKEN = open("/tmp/bebe_token.txt").read().strip()
OUT = "/home/h/edital-hacker/video/broll"

CLIPS = [
    ("01-radar", "/oportunidades", "radar"),
    ("02-pipeline", "/pipeline", "pipeline"),
    ("03-agenda", "/agenda", "agenda"),
    ("04-prospeccao", "/prospeccao", "prospeccao"),
    ("05-coach", "/coach", "coach"),
    ("06-epk", "/epk?email=bebecontatobastet@gmail.com", "epk"),
    ("07-assinatura", "/assinatura", "assinatura"),
    ("08-landing", "/", "landing"),
]

def slow_scroll(page, steps=10, px=300, pause=0.5):
    for _ in range(steps):
        page.mouse.wheel(0, px)
        page.wait_for_timeout(int(pause * 1000))

def record(pw, name, path, mode):
    ctx = pw.chromium.launch(headless=True).new_context(
        viewport={"width": 1920, "height": 1080},
        record_video_dir=OUT,
        record_video_size={"width": 1920, "height": 1080},
        locale="pt-BR",
    )
    ctx.add_init_script(f"localStorage.setItem('manager_session', {json.dumps(TOKEN)}); localStorage.setItem('manager_email', 'bebecontatobastet@gmail.com');")
    page = ctx.new_page()
    page.goto(BASE + path, wait_until="networkidle", timeout=45000)
    page.wait_for_timeout(2500)

    if mode == "radar":
        page.wait_for_timeout(1500)
        slow_scroll(page, steps=8, px=320, pause=0.6)
        page.mouse.wheel(0, -2400)
        page.wait_for_timeout(1200)
    elif mode == "prospeccao":
        slow_scroll(page, steps=8, px=320, pause=0.6)
    elif mode == "coach":
        # digita a pergunta demo
        try:
            inp = page.locator("input[type='text'], textarea").last
            inp.click()
            inp.type("quantos shows a gente fechou esse mês?", delay=45)
            page.wait_for_timeout(800)
        except Exception as e:
            print("coach input skip:", e)
        page.wait_for_timeout(1500)
    else:
        slow_scroll(page, steps=6, px=320, pause=0.6)

    page.wait_for_timeout(800)
    ctx.close()
    print("clip ok:", name)

if __name__ == "__main__":
    only = sys.argv[1] if len(sys.argv) > 1 else None
    with sync_playwright() as pw:
        for name, path, mode in CLIPS:
            if only and only not in name:
                continue
            try:
                record(pw, name, path, mode)
            except Exception as e:
                print("clip FAIL", name, e)
    print("done ->", OUT)
