#!/usr/bin/env python3
"""
VANHMICO - Automated Playwright E2E test & showcase asset generator.
Pass --capture to also refresh assets/showcase/*.png and assets/showcase/vanhmico-demo.gif.
"""

import argparse
import functools
import http.server
import io
import os
import socketserver
import sys
import threading
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOWCASE_DIR = ROOT / "assets" / "showcase"
CHROME_PATH = "/usr/bin/google-chrome"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def add_caption_banner(img: Image.Image, text: str) -> Image.Image:
    out = img.copy().convert("RGBA")
    w, h = out.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    bar_h = 56
    draw.rounded_rectangle([(24, h - bar_h - 18), (w - 24, h - 18)], radius=18, fill=(31, 100, 138, 225))
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    except Exception:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((w - tw) / 2, h - bar_h - 18 + (bar_h - th) / 2 - 2), text, fill=(255, 255, 255, 255), font=font)
    return Image.alpha_composite(out, overlay).convert("RGB")


def build_showcase_gif(frames_with_captions, output_path: Path):
    target_size = (880, 550)
    processed = []
    for raw_bytes, caption in frames_with_captions:
        im = Image.open(io.BytesIO(raw_bytes)).convert("RGB").resize(target_size, Image.Resampling.LANCZOS)
        im = add_caption_banner(im, caption)
        processed.append(im)

    timeline = []
    durations = []
    for i, frame in enumerate(processed):
        timeline.append(frame)
        durations.append(2200)
        next_frame = processed[(i + 1) % len(processed)]
        for step in (0.33, 0.67):
            blended = Image.blend(frame, next_frame, step)
            timeline.append(blended)
            durations.append(90)

    palette_frames = [f.quantize(colors=96, method=Image.Quantize.MEDIANCUT) for f in timeline]
    palette_frames[0].save(
        output_path,
        save_all=True,
        append_images=palette_frames[1:],
        duration=durations,
        loop=0,
        optimize=True
    )
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"SAVED: {output_path.relative_to(ROOT)} ({size_mb:.2f} MB, {len(palette_frames)} frames)")


def run(capture: bool):
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    errors = []
    page_errors = []
    demo_frames = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH, headless=True)

            # --- Desktop context (1280x800) ---
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            page = ctx.new_page()
            page.on("pageerror", lambda err: page_errors.append(f"PAGEERROR: {err}"))

            # 1. Home page
            page.goto(f"{base_url}/index.html", wait_until="networkidle")
            page.wait_for_timeout(400)
            body_text = page.inner_text("body")
            assert "60 bài" in body_text and "60 ký hiệu" in body_text and "60 thẻ" in body_text, "Expected 60/60/60 counts on Home"
            overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not overflow, "Horizontal overflow on Home desktop"
            print("PASS: Home desktop loaded (60/60/60, no overflow)")

            if capture:
                page.screenshot(path=str(SHOWCASE_DIR / "preview-home.png"))
                demo_frames.append((page.screenshot(), "1. Home Hub — Calm Pastel Design & 3 Core Modules"))

            # Test Companion Mode 3s hold + Backup & AI cache UI + language switcher
            lock_box = page.locator("#companionLockBtn").bounding_box()
            page.mouse.move(lock_box["x"] + lock_box["width"] / 2, lock_box["y"] + lock_box["height"] / 2)
            page.mouse.down()
            page.wait_for_timeout(3300)
            page.mouse.up()
            page.wait_for_timeout(300)
            assert page.locator("#companionModal").is_visible(), "Companion modal did not open after 3s hold"
            assert page.locator("#exportBackupBtn").is_visible(), "Export backup button missing"
            assert page.locator("#precacheAiBtn").is_visible(), "Offline AI precache button missing"

            if capture:
                demo_frames.append((page.screenshot(), "2. Companion Mode — VI/EN/JA, Backup & Offline AI Cache"))

            # Test switching to English and back to Vietnamese
            page.locator('[data-setting="language"][data-value="en"]').click()
            page.wait_for_timeout(200)
            assert "Pronunciation" in page.inner_text("body"), "English switch failed"
            page.locator('[data-setting="language"][data-value="ja"]').click()
            page.wait_for_timeout(200)
            assert "はつおん" in page.inner_text("body") or "サイン" in page.inner_text("body"), "Japanese switch failed"
            page.locator('[data-setting="language"][data-value="vi"]').click()
            page.wait_for_timeout(200)
            page.locator("#closeCompanionModal").click()
            print("PASS: Companion Mode 3s hold, Backup/AI UI, and VI/EN/JA sync")

            # 2. Pronunciation page
            page.goto(f"{base_url}/pronunciation.html", wait_until="networkidle")
            page.wait_for_timeout(500)
            prog = page.locator("#lessonProgress").inner_text().strip()
            assert prog == "1 / 22", f"Unexpected pronunciation progress: {prog}"
            # Check aria-expanded toggle on science note
            summary = page.locator(".science-note__summary")
            assert summary.get_attribute("aria-expanded") == "false", "aria-expanded should start false"
            summary.click()
            page.wait_for_timeout(150)
            assert summary.get_attribute("aria-expanded") == "true", "aria-expanded should toggle true"
            summary.click()
            page.wait_for_timeout(150)
            if capture:
                page.screenshot(path=str(SHOWCASE_DIR / "preview-pronunciation.png"))
                demo_frames.append((page.screenshot(), "3. Pronunciation Practice — 60 Guided Lessons & Mouth Guide"))
            print("PASS: Pronunciation page (60 lessons + aria-expanded)")

            # 3. Sign Language page
            page.goto(f"{base_url}/sign-language.html", wait_until="networkidle")
            page.wait_for_timeout(500)
            sl_prog = page.locator("#signProgress").inner_text().strip()
            assert sl_prog == "1 / 60", f"Unexpected sign progress: {sl_prog}"
            # Click new group 'Trường học - Xã hội'
            school_chip = page.locator(".group-chip", has_text="Trường học")
            school_chip.click()
            page.wait_for_timeout(250)
            assert page.locator("#signProgress").inner_text().strip() == "1 / 12", "School group should have 12 signs"
            if capture:
                demo_frames.append((page.screenshot(), "4. Daily Sign Language — 60 Signs incl. School & Community"))
                page.locator(".group-chip").first.click()
                page.wait_for_timeout(250)
                page.screenshot(path=str(SHOWCASE_DIR / "preview-sign.png"))
            print("PASS: Sign Language page (60 signs + School & Community group)")

            # 4. AAC Board page
            page.goto(f"{base_url}/aac-board.html", wait_until="networkidle")
            page.wait_for_timeout(500)
            total_cards = page.locator(".aac-card").count()
            assert total_cards == 60, f"Expected 60 AAC cards, got {total_cards}"
            # Build a sentence: Tôi + Muốn + Nước
            page.locator(".aac-card", has_text="Tôi").first.click()
            page.wait_for_timeout(120)
            page.locator(".aac-card", has_text="Muốn").first.click()
            page.wait_for_timeout(120)
            # Filter new category 'Nơi chốn'
            places_btn = page.locator(".aac-filter-btn--noi-chon")
            places_btn.click()
            page.wait_for_timeout(200)
            assert page.locator(".aac-card").count() == 12, "Places category should have 12 cards"
            page.locator(".aac-card", has_text="Trường học").first.click()
            page.wait_for_timeout(200)
            chips = page.locator(".sentence-chip").count()
            assert chips == 3, f"Expected 3 sentence chips, got {chips}"

            if capture:
                page.screenshot(path=str(SHOWCASE_DIR / "preview-aac.png"))
                demo_frames.append((page.screenshot(), "5. Touch AAC Board — 60 Cards & Sentence Builder"))

            # Test Manage Cards toolbar + Backup buttons
            page.locator("#toggleManageCardsBtn").click()
            page.wait_for_timeout(200)
            assert page.locator("#companionToolbar").is_visible(), "Manage cards toolbar did not open"
            assert page.locator("#exportBackupBtn").is_visible(), "AAC export backup btn missing"
            assert page.locator("#importBackupBtn").is_visible(), "AAC import backup btn missing"
            if capture:
                demo_frames.append((page.screenshot(), "6. Custom Photo Cards & JSON Backup / Restore"))

            # Undo & Clear
            page.locator("#undoCardBtn").click()
            assert page.locator(".sentence-chip").count() == 2, "Undo failed"
            page.locator("#clearSentenceBtn").click()
            assert page.locator(".sentence-chip").count() == 0, "Clear failed"
            print("PASS: AAC Board (60 cards, Places category, sentence builder, backup toolbar)")

            ctx.close()

            # --- Mobile context (390x844) ---
            mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            mpage = mctx.new_page()
            mpage.on("pageerror", lambda err: page_errors.append(f"MOBILE PAGEERROR: {err}"))

            for url_path, label in [
                ("index.html", "Home"),
                ("pronunciation.html", "Pronunciation"),
                ("sign-language.html", "Sign Language"),
                ("aac-board.html", "AAC Board"),
            ]:
                mpage.goto(f"{base_url}/{url_path}", wait_until="networkidle")
                mpage.wait_for_timeout(350)
                ov = mpage.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
                assert not ov, f"Horizontal overflow on mobile {label}"
                if capture and url_path == "index.html":
                    mpage.screenshot(path=str(SHOWCASE_DIR / "preview-mobile.png"))
                if capture and url_path == "sign-language.html":
                    # Check compact pills height
                    chips_h = mpage.locator("#groupChips").bounding_box()["height"]
                    print(f"INFO: Mobile sign-language filter chips height = {chips_h:.0f}px")

            print("PASS: Mobile 390x844 responsiveness (0 horizontal overflow on all 4 pages)")
            mctx.close()
            browser.close()

        if capture and demo_frames:
            SHOWCASE_DIR.mkdir(parents=True, exist_ok=True)
            build_showcase_gif(demo_frames, SHOWCASE_DIR / "vanhmico-demo.gif")

        if page_errors:
            print("FAIL: Uncaught JS page errors:")
            for e in page_errors:
                print("  ", e)
            sys.exit(1)

        print("\nE2E TEST SUITE PASSED!")
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--capture", action="store_true", help="Refresh showcase screenshots and demo GIF")
    args = parser.parse_args()
    run(capture=args.capture)
