from flask import Blueprint, request, jsonify, current_app, send_file
from pathlib import Path
import secrets
import json
import datetime
import tempfile
import os

from ..config import config
from ..utils.crypto_utils import (
    generate_client_certificate,
    encrypt_private_key,
    decrypt_private_key,
    generate_crl_from_catalog,
)

vpn_bp = Blueprint("vpn_bp", __name__)

CERTS_DIR = Path(config.CERTS_DIR)
CATALOG_PATH = CERTS_DIR / "catalog.json"
KEY_STORE_DIR = CERTS_DIR / "private_store"
TOKEN_STORE = CERTS_DIR / "token_store.json"

# Ensure dirs/files
CERTS_DIR.mkdir(parents=True, exist_ok=True)
KEY_STORE_DIR.mkdir(parents=True, exist_ok=True)
if not TOKEN_STORE.exists():
    TOKEN_STORE.write_text(json.dumps({}))
if not CATALOG_PATH.exists():
    CATALOG_PATH.write_text(json.dumps({}))


def _load_catalog():
    try:
        return json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    except Exception:
        return {}


def _save_catalog(d):
    CATALOG_PATH.write_text(json.dumps(d, indent=2, ensure_ascii=False))


def _load_tokens():
    try:
        return json.loads(TOKEN_STORE.read_text(encoding='utf-8'))
    except Exception:
        return {}


def _save_tokens(d):
    TOKEN_STORE.write_text(json.dumps(d, indent=2))


@vpn_bp.route("/list_profiles", methods=["GET"])
def list_profiles():
    """GET /api/list_profiles"""
    cat = _load_catalog()
    return jsonify({"profiles": list(cat.values())})


@vpn_bp.route("/generate_profile", methods=["POST"])
def generate_profile():
    """
    POST /api/generate_profile
    body:
      {"username":"alice","common_name":"alice","valid_days":365}
    returns:
      {"ovpn": "...", "key_download_token":"...", "meta": {...}}
    """
    data = request.json or {}
    username = data.get("username")
    cn = data.get("common_name") or username
    valid_days = int(data.get("valid_days", 365))
    if not username:
        return jsonify({"error": "username required"}), 400

    try:
        cert_pem, key_pem, serial = generate_client_certificate(common_name=cn, days_valid=valid_days)
    except Exception as e:
        current_app.logger.error(f"Certificate generation failed: {e}")
        return jsonify({"error": "certificate generation failed"}), 500

    # store encrypted private key
    key_id = secrets.token_hex(16)
    enc_path = KEY_STORE_DIR / f"{key_id}.key.enc"
    encrypt_private_key(key_pem, enc_path)

    # create one-time token mapping (store token -> key_id, expires)
    token = secrets.token_urlsafe(32)
    tokens = _load_tokens()
    tokens[token] = {
        "key_id": key_id,
        "created_at": datetime.datetime.utcnow().isoformat(),
        "expires_at": (datetime.datetime.utcnow() + datetime.timedelta(seconds=config.KEY_DOWNLOAD_TTL)).isoformat()
    }
    _save_tokens(tokens)

    # build .ovpn without private key (split keys)
    ovpn = _build_ovpn(cert_pem)

    # save catalog metadata
    cat = _load_catalog()
    meta = {
        "username": username,
        "common_name": cn,
        "serial": serial,
        "created_at": datetime.datetime.utcnow().isoformat(),
        "valid_days": valid_days,
        "key_id": key_id,
        "revoked": False
    }
    cat[serial] = meta
    _save_catalog(cat)

    return jsonify({"ovpn": ovpn, "key_download_token": token, "meta": meta})


def _build_ovpn(cert_pem: str) -> str:
    ca_pem = ""
    ca_path = Path(config.SSL_CA_CERT)
    if ca_path.exists():
        ca_pem = ca_path.read_text(encoding='utf-8')

    template = f"""client
dev tun
proto {getattr(config, 'OPENVPN_PROTO', 'udp')}
remote {getattr(config, 'OPENVPN_REMOTE', 'vpn.example.com')} {getattr(config, 'OPENVPN_PORT', 1194)}
resolv-retry infinite
nobind
persist-key
persist-tun
remote-cert-tls server
auth SHA256
cipher AES-256-CBC
verb 3
<ca>
{ca_pem.strip()}
</ca>
<cert>
{cert_pem.strip()}
</cert>
# private key is delivered separately (split keys)
"""
    return template


@vpn_bp.route("/download_key/<token>", methods=["GET"])
def download_key(token):
    """
    GET /api/download_key/<token>  - one-time download of private key
    """
    tokens = _load_tokens()
    info = tokens.get(token)
    if not info:
        return jsonify({"error": "invalid or expired token"}), 400

    # check TTL
    try:
        expires = datetime.datetime.fromisoformat(info.get("expires_at"))
        if datetime.datetime.utcnow() > expires:
            tokens.pop(token, None)
            _save_tokens(tokens)
            return jsonify({"error": "token expired"}), 400
    except Exception:
        pass

    key_id = info.get("key_id")
    enc_path = KEY_STORE_DIR / f"{key_id}.key.enc"
    if not enc_path.exists():
        return jsonify({"error": "key not found"}), 404

    try:
        key_pem = decrypt_private_key(enc_path)
    except Exception as e:
        current_app.logger.error(f"Decrypt key failed: {e}")
        return jsonify({"error": "decrypt failed"}), 500

    # token is single-use: remove token mapping
    tokens.pop(token, None)
    _save_tokens(tokens)

    # optionally: delete encrypted key file here or keep — policy decision.
    # We keep the encrypted key but token is single-use.

    # return file for download
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".key")
    tmp.write(key_pem.encode("utf-8"))
    tmp.flush()
    tmp.close()
    return send_file(tmp.name, as_attachment=True, download_name=f"{key_id}.key")


@vpn_bp.route("/revoke", methods=["POST"])
def revoke():
    """
    POST /api/revoke  body: {"serial":"..."} or {"username":"..."}
    """
    data = request.json or {}
    serial = data.get("serial")
    username = data.get("username")

    cat = _load_catalog()
    target_serial = None
    if serial and serial in cat:
        target_serial = serial
    elif username:
        for s, meta in cat.items():
            if meta.get("username") == username and not meta.get("revoked"):
                target_serial = s
                break

    if not target_serial:
        return jsonify({"error": "profile not found"}), 404

    cat[target_serial]["revoked"] = True
    cat[target_serial]["revoked_at"] = datetime.datetime.utcnow().isoformat()
    _save_catalog(cat)

    # regenerate CRL
    try:
        generate_crl_from_catalog(cat)
    except Exception as e:
        current_app.logger.error(f"CRL generation failed: {e}")

    return jsonify({"status": "revoked", "serial": target_serial})


@vpn_bp.route("/status", methods=["GET"])
def status():
    """GET /api/status - read openvpn status file"""
    status_file = Path(getattr(config, "OPENVPN_STATUS_FILE", config.OPENVPN_DIR / "openvpn-status.log"))
    if not status_file.exists():
        return jsonify({"error": "status file not found"}), 404

    sessions = []
    with open(status_file, "r", encoding="utf-8", errors="ignore") as fh:
        for line in fh:
            if line.strip() == "" or line.startswith("OpenVPN CLIENT LIST") or line.startswith("ROUTING TABLE") or line.startswith("GLOBAL STATS"):
                continue
            parts = line.strip().split(',')
            if len(parts) >= 5 and parts[0] != "Common Name":
                sessions.append({
                    "common_name": parts[0],
                    "real_address": parts[1],
                    "bytes_received": parts[2],
                    "bytes_sent": parts[3],
                    "connected_since": parts[4]
                })
    return jsonify({"sessions": sessions})
