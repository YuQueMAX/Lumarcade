"""A self-signed certificate for this machine (1.6.0.63).

Tunnels (Tailscale, WireGuard) do not need one: they carry their own encryption
and hand out a certificate. A public address does, and so does a phone that must
install the app over HTTPS. A certificate for the machine's own names and
addresses is enough for both, and it is one command.

    librephotos.exe --data-dir ... manage make_tls_cert

Writes ``data/tls/self-signed.crt`` and ``.key``. Windows and iOS trust it only
after it is installed as a certificate; the command prints where it is and says
so.
"""

from __future__ import annotations

import datetime
import ipaddress
import socket
from pathlib import Path
from typing import Any

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
from django.conf import settings
from django.core.management.base import BaseCommand, CommandParser

from librephotos import lan


def default_directory() -> Path:
    """``<data>/tls``: beside the database, so a backup of the folder keeps it."""
    return Path(settings.BASE_DATA) / "tls"


def _addresses() -> list[str]:
    """The names and addresses a browser may use for this machine."""
    names = {"localhost"}
    try:
        hostname = socket.gethostname()
        if hostname:
            names.add(hostname)
            names.add(f"{hostname}.local")
    except OSError:  # a machine without a host name; localhost is enough
        pass
    return sorted(names) + lan.lan_ipv4_addresses()


def make_certificate(directory: Path, days: int) -> tuple[Path, Path]:
    """Write a certificate and its key into ``directory``; return both paths."""
    directory.mkdir(parents=True, exist_ok=True)
    cert_path = directory / "self-signed.crt"
    key_path = directory / "self-signed.key"

    key = ec.generate_private_key(ec.SECP256R1())
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Lumarcade")])
    entries: list[x509.GeneralName] = []
    for name in _addresses():
        try:
            entries.append(x509.IPAddress(ipaddress.ip_address(name)))
        except ValueError:
            entries.append(x509.DNSName(name))
    # A certificate must name at least one thing; localhost always can be added.
    entries.append(x509.DNSName("localhost"))

    now = datetime.datetime.now(datetime.UTC)
    certificate = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(subject)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=days))
        .add_extension(x509.SubjectAlternativeName(entries), critical=False)
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
        .sign(key, hashes.SHA256())
    )

    cert_path.write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
    key_path.write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    return cert_path, key_path


class Command(BaseCommand):
    help = (
        "Write a self-signed certificate for this machine's names and LAN addresses, "
        "to serve the app over HTTPS."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument(
            "--directory",
            type=Path,
            default=None,
            help="where to write the two files (default: <data>/tls)",
        )
        parser.add_argument(
            "--days",
            type=int,
            default=825,
            help="how long the certificate is valid (default: 825, the browser limit)",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        directory: Path = options["directory"] or default_directory()
        days: int = options["days"]
        if days < 1:
            raise SystemExit("--days must be at least 1.")
        cert_path, key_path = make_certificate(directory, days)
        self.stdout.write(f"Certificate: {cert_path}")
        self.stdout.write(f"Key:         {key_path}")
        self.stdout.write(
            "Start with: librephotos.exe run --host 0.0.0.0 --port 8443 "
            f'--tls-cert "{cert_path}" --tls-key "{key_path}"'
        )
        self.stdout.write(
            "A browser and a phone trust it only after it is installed as a "
            "certificate; a tunnel (Tailscale) brings one that already is."
        )
