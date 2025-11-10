from flask import Blueprint, request, jsonify, current_app
from pathlib import Path
import json
import datetime
import os
import ipaddress

from ..config import config

vpn_instances_bp = Blueprint("vpn_instances_bp", __name__)

SERVERS_DIR = Path(config.OPENVPN_SERVERS_DIR)
INSTANCES_FILE = SERVERS_DIR / "instances.json"

SERVERS_DIR.mkdir(parents=True, exist_ok=True)
if not INSTANCES_FILE.exists():
    INSTANCES_FILE.write_text(json.dumps({}))


def _load_instances():
    try:
        return json.loads(INSTANCES_FILE.read_text(encoding='utf-8'))
    except Exception:
        return {}


def _save_instances(d):
    INSTANCES_FILE.write_text(json.dumps(d, indent=2, ensure_ascii=False))


@vpn_instances_bp.route("/instances", methods=["GET"])
def list_instances():
    inst = _load_instances()
    return jsonify({"instances": list(inst.values())})


@vpn_instances_bp.route("/instances", methods=["POST"])
def create_instance():
    """
    Создать инстанс. Примеры полей в body JSON:
    {
      "name": "office-1",
      "role": "server",  # or "client"
      "description": "...",
      "protocol": "udp",
      "port": 1194,
      "type": "tun",
      "server_ipv4": "10.10.10.0/24",
      "topology": "subnet",
      "certificate": "ca/...",  # path or identifier
      "verify_remote_certificate": true,
      "crl_path": "/opt/.../crl.pem",
      "verify_client_certificate": true,
      "use_ocsp": false,
      "certificate_depth": 1,
      "tls_static_key": null,
      "strict_user_cn_matching": false,
      "renegotiate_time": 3600,
      "auth_token_lifetime": 300,
      "routing": {"local_networks": ["192.168.1.0/24"]},
      "options": ["block-ipv6","client-to-client"],
      "push_options": ["push block-ipv6"],
      "redirect_gateway": false,
      "dns_servers": ["1.1.1.1"],
      "ntp_servers": ["pool.ntp.org"]
    }
    """
    data = request.json or {}
    name = data.get("name")
    if not name:
        return jsonify({"error": "name required"}), 400

    # validate port
    try:
        port = int(data.get("port", 1194))
        if not (1 <= port <= 65535):
            return jsonify({"error": "port out of range"}), 400
    except Exception:
        return jsonify({"error": "invalid port"}), 400

    # validate server_ipv4 if given
    server_ipv4 = data.get("server_ipv4")
    try:
        if server_ipv4:
            # accept network CIDR
            ipaddress.ip_network(server_ipv4)
    except Exception:
        return jsonify({"error": "invalid server_ipv4 network"}), 400

    inst = _load_instances()
    if name in [v.get("name") for v in inst.values()]:
        return jsonify({"error": "instance name must be unique"}), 400

    instance_id = secrets_token_hex = os.urandom(8).hex()
    record = {
        "id": instance_id,
        "name": name,
        "role": data.get("role", "server"),
        "description": data.get("description", ""),
        "protocol": data.get("protocol", "udp"),
        "port": port,
        "type": data.get("type", "tun"),
        "server_ipv4": server_ipv4,
        "topology": data.get("topology", "subnet"),
        "certificate": data.get("certificate"),
        "verify_remote_certificate": bool(data.get("verify_remote_certificate", False)),
        "crl_path": data.get("crl_path", str(config.CRL_PATH)),
        "verify_client_certificate": bool(data.get("verify_client_certificate", False)),
        "use_ocsp": bool(data.get("use_ocsp", False)),
        "certificate_depth": int(data.get("certificate_depth", 1)),
        "tls_static_key": data.get("tls_static_key"),
        "strict_user_cn_matching": bool(data.get("strict_user_cn_matching", False)),
        "renegotiate_time": int(data.get("renegotiate_time", 0)),
        "auth_token_lifetime": int(data.get("auth_token_lifetime", config.KEY_DOWNLOAD_TTL)),
        "routing": data.get("routing", {"local_networks": []}),
        "options": data.get("options", []),
        "push_options": data.get("push_options", []),
        "redirect_gateway": bool(data.get("redirect_gateway", False)),
        "dns_servers": data.get("dns_servers", []),
        "ntp_servers": data.get("ntp_servers", []),
        "created_at": datetime.datetime.utcnow().isoformat()
    }
    inst[instance_id] = record
    _save_instances(inst)
    return jsonify({"instance": record}), 201


@vpn_instances_bp.route("/instances/<instance_id>", methods=["GET"])
def get_instance(instance_id):
    inst = _load_instances()
    rec = inst.get(instance_id)
    if not rec:
        return jsonify({"error": "not found"}), 404
    return jsonify({"instance": rec})


@vpn_instances_bp.route("/instances/<instance_id>", methods=["PUT"])
def update_instance(instance_id):
    data = request.json or {}
    inst = _load_instances()
    rec = inst.get(instance_id)
    if not rec:
        return jsonify({"error": "not found"}), 404

    # Update allowed fields (whitelist)
    allowed = ["name","role","description","protocol","port","type","server_ipv4","topology",
               "certificate","verify_remote_certificate","crl_path","verify_client_certificate",
               "use_ocsp","certificate_depth","tls_static_key","strict_user_cn_matching",
               "renegotiate_time","auth_token_lifetime","routing","options","push_options",
               "redirect_gateway","dns_servers","ntp_servers"]
    for k in allowed:
        if k in data:
            rec[k] = data[k]
    rec["updated_at"] = datetime.datetime.utcnow().isoformat()
    _save_instances(inst)
    return jsonify({"instance": rec})


@vpn_instances_bp.route("/instances/<instance_id>", methods=["DELETE"])
def delete_instance(instance_id):
    inst = _load_instances()
    if instance_id not in inst:
        return jsonify({"error": "not found"}), 404
    inst.pop(instance_id)
    _save_instances(inst)
    return jsonify({"status": "deleted"})
