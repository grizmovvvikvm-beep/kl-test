from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.serialization import Encoding, PrivateFormat, NoEncryption
from cryptography.hazmat.backends import default_backend
from pathlib import Path
import datetime
import secrets
import json
from cryptography.fernet import Fernet
from ..config import config

# Paths to CA
CA_KEY = Path(config.CA_DIR) / "ca.key"
CA_CERT = Path(config.CA_DIR) / "ca.crt"
CRL_PATH = Path(getattr(config, "CRL_PATH", config.SSL_DIR / "crl.pem"))

# MASTER_KEY must be URL-safe base64 32-bytes string for Fernet
MASTER_KEY = getattr(config, "MASTER_KEY", None)
if not MASTER_KEY:
    raise RuntimeError("MASTER_KEY is required in config for encrypting private keys")

# Ensure key is bytes
if isinstance(MASTER_KEY, str):
    MASTER_KEY_BYTES = MASTER_KEY.encode('utf-8')
else:
    MASTER_KEY_BYTES = MASTER_KEY

fernet = Fernet(MASTER_KEY_BYTES)


def generate_client_certificate(common_name: str, days_valid: int = 365):
    """
    Генерация ключа + cert, подписанного имеющимся CA.
    Возвращает (cert_pem, key_pem, serial_hex)
    """
    if not CA_KEY.exists() or not CA_CERT.exists():
        raise RuntimeError("CA key/cert not found in config.CA_DIR")

    # private key
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    key_pem = key.private_bytes(
        encoding=Encoding.PEM,
        format=PrivateFormat.TraditionalOpenSSL,
        encryption_algorithm=NoEncryption()
    ).decode('utf-8')

    # subject
    subject = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, common_name),
    ])

    # issuer (from CA cert)
    ca_cert = x509.load_pem_x509_certificate(CA_CERT.read_bytes(), backend=default_backend())
    ca_key = serialization.load_pem_private_key(CA_KEY.read_bytes(), password=None, backend=default_backend())

    cert_builder = x509.CertificateBuilder().subject_name(
        subject
    ).issuer_name(
        ca_cert.subject
    ).public_key(
        key.public_key()
    ).serial_number(
        x509.random_serial_number()
    ).not_valid_before(
        datetime.datetime.utcnow() - datetime.timedelta(minutes=1)
    ).not_valid_after(
        datetime.datetime.utcnow() + datetime.timedelta(days=days_valid)
    ).add_extension(
        x509.BasicConstraints(ca=False, path_length=None), critical=True
    )

    cert = cert_builder.sign(private_key=ca_key, algorithm=hashes.SHA256(), backend=default_backend())
    cert_pem = cert.public_bytes(Encoding.PEM).decode('utf-8')
    serial = format(cert.serial_number, 'x')
    return cert_pem, key_pem, serial


def encrypt_private_key(key_pem: str, target_path: Path):
    token = fernet.encrypt(key_pem.encode('utf-8'))
    target_path.write_bytes(token)


def decrypt_private_key(enc_path: Path) -> str:
    token = enc_path.read_bytes()
    return fernet.decrypt(token).decode('utf-8')


def generate_crl_from_catalog(catalog: dict):
    """
    Генерирует CRL на основе метаданных catalog (dictionary mapping serial -> meta, meta.revoked)
    Подписывает CRL CA private key и сохраняет по config.CRL_PATH
    """
    # load CA cert/key
    if not CA_CERT.exists() or not CA_KEY.exists():
        raise RuntimeError("CA cert/key not found for CRL generation")

    ca_cert = x509.load_pem_x509_certificate(CA_CERT.read_bytes(), backend=default_backend())
    ca_key = serialization.load_pem_private_key(CA_KEY.read_bytes(), password=None, backend=default_backend())

    builder = x509.CertificateRevocationListBuilder().issuer_name(
        ca_cert.subject
    ).last_update(
        datetime.datetime.utcnow()
    ).next_update(
        datetime.datetime.utcnow() + datetime.timedelta(days=7)
    )

    # iterate revoked certs
    for serial_hex, meta in catalog.items():
        if meta.get("revoked"):
            try:
                serial_int = int(serial_hex, 16)
            except Exception:
                continue
            revoked_cert = x509.RevokedCertificateBuilder().serial_number(
                serial_int
            ).revocation_date(
                datetime.datetime.utcnow()
            ).build(default_backend())
            builder = builder.add_revoked_certificate(revoked_cert)

    crl = builder.sign(private_key=ca_key, algorithm=hashes.SHA256(), backend=default_backend())
    CRL_PATH.parent.mkdir(parents=True, exist_ok=True)
    CRL_PATH.write_bytes(crl.public_bytes(Encoding.PEM))
    return True
