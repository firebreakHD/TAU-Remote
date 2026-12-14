"""Manual/headless browser regression checks for the hold controls.

Run with: python tests/test_remote_browser.py
Requires the Python Playwright package and an installed Chromium browser.
"""
from __future__ import annotations

import asyncio
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from functools import partial

from playwright.async_api import async_playwright


ROOT = Path(__file__).resolve().parents[1] / "tau_remote" / "static"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


async def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True, executable_path="/usr/bin/chromium", args=["--no-sandbox"])
            context = await browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                                               has_touch=True, device_scale_factor=2)
            page = await context.new_page()
            entries = [{"id": "one", "title": "Eintrag Eins"}, {"id": "two", "title": "Eintrag Zwei"}]
            deletes = []
            rewards = []
            delayed_get = False
            presentations = []

            async def backend(route):
                nonlocal delayed_get
                request = route.request
                path = request.url.split("?", 1)[0]
                if path.endswith("/events"):
                    await route.fulfill(json={"events": []})
                elif path.endswith("/events/stream"):
                    await route.fulfill(status=200, content_type="text/event-stream",
                                        body='event: snapshot\ndata: {"visual_state":"standby","cursor":0}\n\n')
                elif path.endswith("/presentation"):
                    body = request.post_data_json
                    presentations.append(body)
                    state = body["state"]
                    await route.fulfill(json={"started": True, "visual_state": state,
                                              "intensity": 1 if state == "loss" else 0,
                                              "reaction": "Simulierte Reaktion", "spoken_text": ""})
                elif path.endswith("/knowledge") and request.method == "GET":
                    if delayed_get:
                        await asyncio.sleep(.8)
                    await route.fulfill(json={"entries": list(entries), "count": len(entries)})
                elif path.endswith("/knowledge/delete"):
                    body = request.post_data_json
                    deletes.append(body)
                    entries[:] = [item for item in entries if item["id"] != body["memory_id"]]
                    await route.fulfill(json={"deleted": True, "verified": True})
                elif path.endswith("/reward"):
                    rewards.append(request.post_data_json)
                    await route.fulfill(json={"recorded": True})
                else:
                    await route.fulfill(status=404, json={"error": {"message": "unexpected route"}})

            await page.route("**/api/v1/**", backend)
            await page.goto(url)
            await page.locator("#geometry").wait_for()

            geometry = await page.locator("#geometry").bounding_box()
            button = await page.locator("#punish").bounding_box()
            css = await page.locator("#punish").evaluate("e => getComputedStyle(e).borderRadius")
            assert geometry["width"] >= 230 and geometry["y"] >= 52
            assert button["width"] <= 114 and button["height"] < 100
            assert button["y"] + button["height"] < 844 and css in {"6px", "7px"}
            await page.screenshot(path="/tmp/tau-remote-mobile.png", full_page=True)

            # Green is a one-shot press, not a hold action.
            reward = page.locator("#reward")
            await reward.hover()
            await page.mouse.down()
            assert await page.locator("#geometry").get_attribute("data-state") == "happy"
            await page.mouse.up()
            await asyncio.sleep(1.2)
            assert len(rewards) == 1, "green must perform one action per press, with no repeat while held"

            target = page.locator("#punish")
            await target.hover()
            await page.mouse.down()
            await page.wait_for_function("document.querySelector('#geometry').dataset.state === 'loss'", timeout=1000)
            assert await page.locator("#geometry").get_attribute("data-loss-level") == "1"
            await page.wait_for_function("document.querySelector('#status').textContent.includes('bestätigt')", timeout=1000)
            assert await page.locator(".ring-a").evaluate("e => getComputedStyle(e).fill") == "none"
            await page.screenshot(path="/tmp/tau-remote-loss.png", full_page=True)
            assert len(deletes) == 1, "first delete must be immediate"
            assert await page.locator("#delete-counter").is_hidden(), "counter must be hidden after initial deletion"
            await asyncio.sleep(3.2)
            assert len(deletes) == 2, "second delete must occur at the three-second cadence"
            assert await page.locator("#delete-counter").text_content() == "2×"
            assert await page.locator("#geometry").get_attribute("data-loss-level") == "2"
            await page.mouse.up()
            assert await page.locator("#geometry").get_attribute("data-state") == "recover"
            assert await page.locator("#delete-counter").is_hidden(), "counter must clear on release"
            assert [item["state"] for item in presentations[:2]] == ["loss", "recovery"]
            await asyncio.sleep(3.2)
            assert len(deletes) == 2, "release must stop further deletion requests"

            # A release while the knowledge lookup is pending must prevent the POST.
            entries[:] = [{"id": f"abort-{i}", "title": "Nicht löschen", "content": "Testwissen"} for i in range(5)]
            delayed_get = True
            await target.hover()
            await page.mouse.down()
            await page.wait_for_timeout(40)
            await page.mouse.up()
            await asyncio.sleep(1)
            assert len(deletes) == 2, "release must cancel a pending lookup before delete"
            delayed_get = False

            # Offline, pointer cancellation, and leaving the page also cancel pending work.
            for stop_kind in ("offline", "pointercancel", "pagehide"):
                delayed_get = True
                await target.hover()
                await page.mouse.down()
                await page.wait_for_timeout(40)
                if stop_kind == "offline":
                    await context.set_offline(True)
                elif stop_kind == "pointercancel":
                    await target.dispatch_event("pointercancel", {"pointerId": 1, "button": 0})
                else:
                    await page.evaluate("window.dispatchEvent(new Event('pagehide'))")
                await asyncio.sleep(1)
                assert len(deletes) == 2, f"{stop_kind} must stop pending deletion"
                await page.mouse.up()
                if stop_kind == "offline":
                    await context.set_offline(False)
                delayed_get = False

            await page.set_viewport_size({"width": 1365, "height": 768})
            geometry = await page.locator("#geometry").bounding_box()
            button = await page.locator("#punish").bounding_box()
            assert geometry["width"] <= 370 and button["y"] + button["height"] < 768
            await page.screenshot(path="/tmp/tau-remote-desktop.png", full_page=True)
            print(f"PASS: immediate={1}, repeated={1}, released={1}, aborts=4, deleted={len(deletes)}")
            print("Screenshots: /tmp/tau-remote-mobile.png /tmp/tau-remote-desktop.png")
            await browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    asyncio.run(run())
