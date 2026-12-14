"""Configuration checks for the TRC-AI address entered in Home Assistant."""
import unittest
import socket
import ssl
from urllib.error import URLError

from tau_remote.app import RemoteError, upstream_failure, validate_upstream


class UpstreamValidationTests(unittest.TestCase):
    def test_complete_supervisor_url_is_preserved(self):
        value = "http://a1234567-trc-ai-next.local.hass.io:8099"
        self.assertEqual(validate_upstream(value), value)

    def test_escaped_scheme_from_copy_paste_is_normalized(self):
        value = "http" + chr(92) + "://trc-ai-next.local.hass.io:8099"
        self.assertEqual(validate_upstream(value), "http://trc-ai-next.local.hass.io:8099")

    def test_unrelated_backslash_remains_invalid(self):
        with self.assertRaises(RemoteError) as error:
            validate_upstream("http://trc-ai-next.local.hass.io:8099" + chr(92) + "path")
        self.assertEqual(error.exception.code, "upstream_configuration")

    def test_invalid_ipv6_and_hostname_backslash_have_configuration_errors(self):
        for value in ("http://[invalid", "http://trc" + chr(92) + "ai:8099"):
            with self.assertRaises(RemoteError) as error:
                validate_upstream(value)
            self.assertEqual(error.exception.code, "upstream_configuration")

    def test_dns_tls_and_rejected_connection_have_distinct_codes(self):
        self.assertEqual(upstream_failure(URLError(socket.gaierror("not found"))).code,
                         "upstream_dns_error")
        self.assertEqual(upstream_failure(URLError(ssl.SSLError("bad certificate"))).code,
                         "upstream_tls_error")
        self.assertEqual(upstream_failure(URLError(ConnectionRefusedError("refused"))).code,
                         "upstream_unavailable")


if __name__ == "__main__":
    unittest.main()
