"""Self-signed TLS certificate & SHA-256 fingerprint manager for DeskDock Phone HTTPS API."""

from __future__ import annotations

import ipaddress
import socket
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

from .discovery import detect_all_lan_ipv4s


@dataclass(frozen=True)
class TlsIdentity:
    cert_path: Path
    key_path: Path
    fingerprint_sha256: str  # lowercase 64-char hex

    @property
    def fingerprint_formatted(self) -> str:
        return ":".join(self.fingerprint_sha256[i : i + 2].upper() for i in range(0, len(self.fingerprint_sha256), 2))


def _compute_fingerprint(cert: x509.Certificate) -> str:
    return cert.fingerprint(hashes.SHA256()).hex()


def ensure_tls_identity(data_dir: Path, force_regenerate: bool = False) -> TlsIdentity:
    """Load or generate a persistent self-signed ECDSA P-256 certificate in `data_dir/certs/`."""
    certs_dir = data_dir / "certs"
    certs_dir.mkdir(parents=True, exist_ok=True)
    cert_path = certs_dir / "deskdock.crt"
    key_path = certs_dir / "deskdock.key"

    if not force_regenerate and cert_path.is_file() and key_path.is_file():
        cert = x509.load_pem_x509_certificate(cert_path.read_bytes())
        return TlsIdentity(
            cert_path=cert_path,
            key_path=key_path,
            fingerprint_sha256=_compute_fingerprint(cert),
        )

    private_key = ec.generate_private_key(ec.SECP256R1())
    hostname = socket.gethostname() or "DeskDock-PC"
    subject = issuer = x509.Name(
        [
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "DeskDock Local"),
            x509.NameAttribute(NameOID.COMMON_NAME, f"DeskDock-{hostname}"),
        ]
    )

    san_entries: list[x509.GeneralName] = [
        x509.DNSName("localhost"),
        x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
        x509.IPAddress(ipaddress.ip_address("::1")),
    ]
    for ip_str in detect_all_lan_ipv4s():
        try:
            san_entries.append(x509.IPAddress(ipaddress.ip_address(ip_str)))
        except ValueError:
            pass

    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(private_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=3650))
        .add_extension(x509.SubjectAlternativeName(san_entries), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .sign(private_key, hashes.SHA256())
    )

    key_bytes = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    cert_bytes = cert.public_bytes(serialization.Encoding.PEM)

    key_tmp = key_path.with_suffix(".key.tmp")
    key_tmp.write_bytes(key_bytes)
    key_tmp.replace(key_path)

    cert_tmp = cert_path.with_suffix(".crt.tmp")
    cert_tmp.write_bytes(cert_bytes)
    cert_tmp.replace(cert_path)

    return TlsIdentity(
        cert_path=cert_path,
        key_path=key_path,
        fingerprint_sha256=_compute_fingerprint(cert),
    )
