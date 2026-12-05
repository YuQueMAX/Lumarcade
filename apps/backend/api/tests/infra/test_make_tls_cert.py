"""``manage.py make_tls_cert`` (1.6.0.62): a certificate for this machine."""

import tempfile
from pathlib import Path
from unittest import mock

from cryptography import x509
from django.core.management import call_command
from django.test import SimpleTestCase


class MakeTlsCertTest(SimpleTestCase):
    def test_it_writes_a_certificate_and_key_naming_this_machine(self):
        with tempfile.TemporaryDirectory() as folder:
            with mock.patch(
                "api.management.commands.make_tls_cert.lan.lan_ipv4_addresses",
                return_value=["192.168.1.5"],
            ):
                call_command("make_tls_cert", directory=Path(folder))

            cert_path = Path(folder) / "self-signed.crt"
            key_path = Path(folder) / "self-signed.key"
            self.assertTrue(cert_path.is_file())
            self.assertTrue(key_path.is_file())

            certificate = x509.load_pem_x509_certificate(cert_path.read_bytes())
            names = certificate.extensions.get_extension_for_class(
                x509.SubjectAlternativeName
            ).value
            self.assertIn("localhost", names.get_values_for_type(x509.DNSName))
            self.assertIn(
                "192.168.1.5",
                [str(address) for address in names.get_values_for_type(x509.IPAddress)],
            )

    def test_a_certificate_that_never_expires_is_refused(self):
        with tempfile.TemporaryDirectory() as folder, self.assertRaises(SystemExit):
            call_command("make_tls_cert", directory=Path(folder), days=0)

    def test_the_common_name_is_librephotos(self):
        with tempfile.TemporaryDirectory() as folder:
            call_command("make_tls_cert", directory=Path(folder), days=1)

            certificate = x509.load_pem_x509_certificate(
                (Path(folder) / "self-signed.crt").read_bytes()
            )
            self.assertEqual(
                "Lumarcade",
                certificate.subject.get_attributes_for_oid(x509.NameOID.COMMON_NAME)[
                    0
                ].value,
            )
