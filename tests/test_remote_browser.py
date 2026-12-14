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
from time import monotonic
from urllib.parse import urlsplit

from playwright.async_api import async_playwright


ROOT = Path(__file__).resolve().parents[1] / "tau_remote" / "static"
INGRESS = "/api/hassio_ingress/remote-test"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path.startswith(INGRESS + "/"):
            self.path = self.path[len(INGRESS):]
            if self.path == "/":
                document = (ROOT / "index.html").read_text().replace(
                    '<base href="./">', f'<base href="{INGRESS}/">').encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(document)))
                self.end_headers()
                self.wfile.write(document)
                return
        super().do_GET()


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
            entries = [{"id": f"item-{i}", "title": f"Eintrag {i}", "content": "kurzer Text"} for i in range(5)]
            deletes = []
            delete_times = []
            stream_paths = []
            rewards = []
            delayed_get = False
            presentations = []
            connection_response = {"status": "ok", "version": "0.5.18"}

            async def backend(route):
                nonlocal delayed_get, connection_response
                request = route.request
                path = request.url.split("?", 1)[0]
                if path.endswith("/system/status"):
                    await route.fulfill(status=connection_response.get("http_status", 200),
                                        json=connection_response.get("body", connection_response))
                elif path.endswith("/events"):
                    await route.fulfill(json={"events": []})
                elif path.endswith("/events/stream"):
                    stream_paths.append(urlsplit(request.url).path)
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
                elif path.endswith("/knowledge") and request.method == "POST":
                    body = request.post_data_json
                    entries.append({"id": f"sample-{len(entries)}", "title": body["title"],
                                    "content": body["content"]})
                    await route.fulfill(status=201, json={"granted": True, "id": entries[-1]["id"]})
                elif path.endswith("/knowledge/delete"):
                    body = request.post_data_json
                    deletes.append(body)
                    delete_times.append(monotonic())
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
            await page.get_by_role("status").filter(has_text="TRC-AI verbunden").wait_for()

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
            # One quick press commits the immediate deletion; release must stop repeats,
            # not cancel that first press or immediately flash the white recovery state.
            target_box = await target.bounding_box()
            await page.touchscreen.tap(target_box["x"] + target_box["width"] / 2,
                                       target_box["y"] + target_box["height"] / 2)
            await page.wait_for_function("document.querySelector('#geometry').dataset.state === 'loss'", timeout=1000)
            assert await page.locator("#geometry").get_attribute("data-loss-level") == "1"
            await page.wait_for_function("document.querySelector('#status').textContent.includes('bestätigt')", timeout=1000)
            assert len(deletes) == 1, "a tap must commit the first deletion"
            await page.wait_for_timeout(250)
            assert await page.locator("#geometry").get_attribute("data-state") == "loss", "release must not immediately replace the loss animation with recovery"
            await page.wait_for_function("document.querySelector('#geometry').dataset.state === 'recover'", timeout=2500)
            await page.wait_for_timeout(350)
            recovered_stroke = await page.locator(".outer").evaluate("e => getComputedStyle(e).stroke")
            assert recovered_stroke == "rgb(168, 29, 50)", f"recovery should return to TAU red, not white: {recovered_stroke}"
            await page.wait_for_timeout(2900)
            assert await page.locator("#geometry").get_attribute("data-state") == "standby"

            # Also exercise the native touch listeners directly. Some HA/iOS
            # webviews dispatch Touch Events without a usable Pointer Event.
            entries[:] = [{"id": "native-touch", "title": "Touch-Testwissen", "content": "Testeintrag"}]
            before_native_touch = len(deletes)
            await target.evaluate("el => el.dispatchEvent(new Event('touchstart', {bubbles:true, cancelable:true}))")
            await page.wait_for_function("document.querySelector('#status').textContent.includes('Bestrafung gestartet')")
            await target.evaluate("el => el.dispatchEvent(new Event('touchend', {bubbles:true, cancelable:true}))")
            await page.wait_for_function("document.querySelector('#status').textContent.includes('bestätigt')", timeout=1500)
            assert len(deletes) == before_native_touch + 1, "native touchstart must immediately delete one item"
            await page.wait_for_function("document.querySelector('#geometry').dataset.state === 'recover'")
            await page.wait_for_timeout(3000)

            # Holding the same button repeats every three seconds and deepens the hole.
            entries[:] = [{"id": f"hold-{i}", "title": f"Halte-Test {i}", "content": "Testwissen"} for i in range(5)]
            await target.hover()
            await page.mouse.down()
            await page.wait_for_function("document.querySelector('#status').textContent.includes('bestätigt')", timeout=1000)
            assert await page.locator(".ring-a").evaluate("e => getComputedStyle(e).fill") == "none"
            await page.screenshot(path="/tmp/tau-remote-loss.png", full_page=True)
            assert len(deletes) == 3, "first deletion of a hold must be immediate"
            assert await page.locator("#delete-counter").is_hidden(), "counter must be hidden after initial deletion"
            await page.wait_for_function("document.querySelector('#delete-counter').textContent === '2×'", timeout=4500)
            assert len(deletes) == 4, "second delete must occur at the three-second cadence"
            assert 2.7 <= delete_times[3] - delete_times[2] <= 4.3, delete_times
            assert await page.locator("#delete-counter").text_content() == "2×"
            assert await page.locator("#geometry").get_attribute("data-loss-level") == "2"
            await page.mouse.up()
            assert await page.locator("#geometry").get_attribute("data-state") == "loss"
            await page.wait_for_function("document.querySelector('#geometry').dataset.state === 'recover'", timeout=2500)
            assert await page.locator("#geometry").get_attribute("data-state") == "recover"
            assert await page.locator("#delete-counter").is_hidden(), "counter must clear on release"
            assert [item["state"] for item in presentations[:2]] == ["loss", "recovery"]
            await asyncio.sleep(3.2)
            assert len(deletes) == 4, "release must stop further deletion requests"

            # Releasing during the first lookup still finishes that one authorized deletion.
            entries[:] = [{"id": f"abort-{i}", "title": "Nicht löschen", "content": "Testwissen"} for i in range(5)]
            delayed_get = True
            await target.hover()
            await page.mouse.down()
            await page.wait_for_timeout(40)
            await page.mouse.up()
            await page.wait_for_function("document.querySelector('#status').textContent.includes('bestätigt')", timeout=2000)
            assert len(deletes) == 5, "release must preserve the immediate first deletion"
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
                assert len(deletes) == 5, f"{stop_kind} must stop pending deletion"
                await page.mouse.up()
                if stop_kind == "offline":
                    await context.set_offline(False)
                delayed_get = False

            await page.set_viewport_size({"width": 1365, "height": 768})
            geometry = await page.locator("#geometry").bounding_box()
            button = await page.locator("#punish").bounding_box()
            assert geometry["width"] <= 370 and button["y"] + button["height"] < 768
            await page.screenshot(path="/tmp/tau-remote-desktop.png", full_page=True)

            # A rejected credential is a backend response, not an unreachable instance.
            connection_response = {"http_status": 401,
                                  "body": {"error": {"code": "unauthorized", "message": "Token ungültig"}}}
            await page.reload()
            await page.locator("#geometry").wait_for()
            await page.get_by_role("status").filter(has_text="TRC-AI antwortet, lehnt aber den Admin-Token ab").wait_for()
            assert "nicht erreichbar" not in (await page.locator("#status").text_content()).lower()

            connection_response = {"http_status": 502,
                                  "body": {"error": {"code": "upstream_tls_error",
                                                     "message": "TLS-Prüfung fehlgeschlagen"}}}
            await page.reload()
            await page.locator("#geometry").wait_for()
            await page.get_by_role("status").filter(has_text="TRC-AI antwortet, aber die HTTPS-TLS-Prüfung schlägt fehl").wait_for()
            assert "nicht erreichbar" not in (await page.locator("#status").text_content()).lower()

            connection_response = {"http_status": 502,
                                  "body": {"error": {"code": "upstream_unavailable",
                                                     "message": "Verbindung unterbrochen"}}}
            await page.reload()
            await page.locator("#geometry").wait_for()
            await page.get_by_role("status").filter(has_text="TRC-AI ist nicht erreichbar").wait_for()

            # In HA Ingress every API request, including the live stream, must
            # stay under the ingress base rather than escape to HA's root API.
            connection_response = {"status": "ok", "version": "0.5.19"}
            stream_paths.clear()
            await page.goto(url.rstrip("/") + INGRESS + "/")
            await page.get_by_role("status").filter(has_text="TRC-AI verbunden").wait_for()
            await page.wait_for_timeout(200)
            assert stream_paths and all(path.startswith(INGRESS + "/") for path in stream_paths), stream_paths
            previous_rewards = len(rewards)
            await page.locator("#reward").click()
            await page.get_by_role("status").filter(has_text="Belohnung registriert").wait_for()
            assert len(rewards) == previous_rewards + 1
            print(f"PASS: tap-delete=1, hold-repeat=1, progressive-hole=1, release-stop=1, aborts=3, deleted={len(deletes)}")
            print("Screenshots: /tmp/tau-remote-mobile.png /tmp/tau-remote-desktop.png")
            await browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    asyncio.run(run())
