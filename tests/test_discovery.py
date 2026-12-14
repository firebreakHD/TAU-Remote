"""Supervisor protocol checks with an isolated HTTP server, never a live HA system."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import unittest
from unittest.mock import patch

from tau_remote import app


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        self.payload = {"result": "ok", "data": {"addons": [
            {"slug": "a1234567_trc_ai", "state": "started"},
            {"slug": "b7654321_trc_ai_next", "state": "started"},
            {"slug": "c1234567_tau_remote", "state": "started"},
        ]}}
        self.code = 200
        self.requests = []
        owner = self

        class Supervisor(BaseHTTPRequestHandler):
            def do_GET(self):
                owner.requests.append((self.path, self.headers.get("Authorization")))
                raw = json.dumps(owner.payload).encode()
                self.send_response(owner.code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            def log_message(self, *_):
                pass

        self.supervisor = ThreadingHTTPServer(("127.0.0.1", 0), Supervisor)
        self.thread = Thread(target=self.supervisor.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.supervisor.server_close)
        self.addCleanup(self.supervisor.shutdown)
        patcher = patch.object(app, "SUPERVISOR_INFO_URL",
                               f"http://127.0.0.1:{self.supervisor.server_port}/supervisor/info")
        patcher.start()
        self.addCleanup(patcher.stop)
        env = patch.dict(os.environ, {"SUPERVISOR_TOKEN": "supervisor_test_only"})
        env.start()
        self.addCleanup(env.stop)

    def server(self, url="auto"):
        server = app.create_server({"trc_ai_url": url, "trc_ai_admin_token": "trc_admin_test_only"}, port=0)
        self.addCleanup(server.server_close)
        return server

    def test_auto_uses_full_dev_slug_and_default_role_info_endpoint(self):
        options = self.server().upstream_options()
        self.assertEqual(options["trc_ai_url"], "http://b7654321-trc-ai-next.local.hass.io:8099")
        self.assertEqual(options["trc_ai_admin_token"], "trc_admin_test_only")
        self.assertEqual(self.requests, [("/supervisor/info", "Bearer supervisor_test_only")])

    def test_auto_can_find_stable_without_dev(self):
        self.payload["data"]["addons"] = [{"slug": "a1234567_trc_ai"}]
        self.assertEqual(self.server().upstream_options()["trc_ai_url"],
                         "http://a1234567-trc-ai.local.hass.io:8099")

    def test_legacy_defaults_and_escaped_scheme_use_real_installed_slug(self):
        for value in ("http://addon_trc_ai_next:8099", "http://trc-ai-next.local.hass.io:8099",
                      "http" + chr(92) + "://trc-ai-next.local.hass.io:8099"):
            self.assertEqual(self.server(value).upstream_options()["trc_ai_url"],
                             "http://b7654321-trc-ai-next.local.hass.io:8099")
        self.assertEqual(self.server("http://trc-ai.local.hass.io:8099").upstream_options()["trc_ai_url"],
                         "http://a1234567-trc-ai.local.hass.io:8099")

    def test_multiple_dev_installations_fail_instead_of_selecting_another_database(self):
        self.payload["data"]["addons"].append({"slug": "d1234567_trc_ai_next"})
        with self.assertRaises(app.RemoteError) as error:
            self.server().upstream_options()
        self.assertEqual(error.exception.code, "upstream_ambiguous")

    def test_manual_url_does_not_need_supervisor_access(self):
        with patch.dict(os.environ, {"SUPERVISOR_TOKEN": ""}):
            self.assertEqual(self.server("https://tau.example.test/trc").upstream_options()["trc_ai_url"],
                             "https://tau.example.test/trc")
        self.assertEqual(self.requests, [])

    def test_explicit_legacy_dev_does_not_fall_back_to_stable(self):
        self.payload["data"]["addons"] = [{"slug": "a1234567_trc_ai"}]
        with self.assertRaises(app.RemoteError) as error:
            self.server("http://trc-ai-next.local.hass.io:8099").upstream_options()
        self.assertEqual(error.exception.code, "upstream_not_installed")

    def test_discovery_is_cached_across_status_and_stream_requests(self):
        server = self.server()
        self.assertEqual(server.upstream_options(), server.upstream_options())
        self.assertEqual(len(self.requests), 1)

    def test_supervisor_failure_is_not_reported_as_unreachable_trc(self):
        self.code = 403
        with self.assertRaises(app.RemoteError) as error:
            self.server().upstream_options()
        self.assertEqual(error.exception.code, "supervisor_discovery_failed")
        self.assertNotIn("nicht erreichbar", error.exception.message)

    def test_discovery_does_not_expose_a_supervisor_proxy(self):
        with self.assertRaises(app.RemoteError) as error:
            app.api_route("GET", "/supervisor/info", "")
        self.assertEqual(error.exception.code, "route_not_found")


if __name__ == "__main__":
    unittest.main()
