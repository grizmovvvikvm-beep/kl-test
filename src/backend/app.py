from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
import os
import logging
from pathlib import Path
import sys

# Настройка логирования
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def create_app():
    app = Flask(__name__, static_folder=None)
    
    # CORS для фронтенда
    CORS(app)
    
    # Конфигурация
    app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-secret-key')
    app.config['JSON_SORT_KEYS'] = False
    
    # API Routes
    @app.route('/api/system/info')
    def system_info():
        """Системная информация для дашборда"""
        import psutil
        return jsonify({
            "system": {
                "cpu_percent": psutil.cpu_percent(),
                "load_avg": os.getloadavg() if hasattr(os, 'getloadavg') else [0, 0, 0]
            },
            "memory": {
                "percent": psutil.virtual_memory().percent,
                "used": psutil.virtual_memory().used,
                "total": psutil.virtual_memory().total
            },
            "services": {
                "vpn_processes": count_openvpn_processes(),
                "active_alerts": 0
            }
        })
    
    @app.route('/api/firewall/aliases', methods=['GET', 'POST'])
    def firewall_aliases():
        """Управление алиасами фаервола"""
        if request.method == 'GET':
            # Mock data - в реальности брать из базы
            return jsonify([
                {
                    "id": 1,
                    "name": "LAN_NETWORK",
                    "type": "network", 
                    "content": "192.168.1.0/24",
                    "description": "Local network",
                    "enabled": True
                },
                {
                    "id": 2, 
                    "name": "WEB_PORTS",
                    "type": "port",
                    "content": "80,443,8080",
                    "description": "Web service ports",
                    "enabled": True
                }
            ])
        else:
            # Создание нового алиаса
            data = request.get_json()
            return jsonify({"id": 3, **data}), 201
    
    @app.route('/api/firewall/aliases/<int:alias_id>', methods=['PUT', 'DELETE'])
    def firewall_alias(alias_id):
        """Обновление/удаление алиаса"""
        if request.method == 'PUT':
            data = request.get_json()
            return jsonify({"id": alias_id, **data})
        else:
            return jsonify({"status": "deleted"})
    
    @app.route('/api/firewall/rules', methods=['GET', 'POST'])
    def firewall_rules():
        """Управление правилами фаервола"""
        if request.method == 'GET':
            # Mock data
            return jsonify([
                {
                    "id": 1,
                    "protocol": "tcp",
                    "source": "any",
                    "destination": "192.168.1.10",
                    "port": "80",
                    "action": "allow",
                    "priority": 100,
                    "description": "Allow web access",
                    "enabled": True,
                    "vpn_instance_id": None
                }
            ])
        else:
            data = request.get_json()
            return jsonify({"id": 2, **data}), 201
    
    @app.route('/api/firewall/rules/<int:rule_id>', methods=['PUT', 'DELETE'])
    def firewall_rule(rule_id):
        """Обновление/удаление правила"""
        if request.method == 'PUT':
            data = request.get_json()
            return jsonify({"id": rule_id, **data})
        else:
            return jsonify({"status": "deleted"})
    
    @app.route('/api/openvpn/instances', methods=['GET', 'POST'])
    def openvpn_instances():
        """Управление OpenVPN инстансами"""
        if request.method == 'GET':
            return jsonify([
                {
                    "id": 1,
                    "name": "main-server",
                    "role": "server", 
                    "protocol": "udp",
                    "port": 1194,
                    "status": "running",
                    "description": "Main VPN server"
                }
            ])
        else:
            data = request.get_json()
            return jsonify({"id": 2, **data}), 201
    
    # Статические файлы фронтенда
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        frontend_dir = Path('frontend')
        
        # Если файл существует - отдать его
        if path and (frontend_dir / path).exists():
            return send_from_directory(str(frontend_dir), path)
        
        # Иначе отдать index.html для SPA
        return send_from_directory(str(frontend_dir), 'index.html')
    
    # Обработка ошибок
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Resource not found"}), 404
    
    @app.errorhandler(500)
    def internal_error(error):
        logger.error(f"Server error: {error}")
        return jsonify({"error": "Internal server error"}), 500
    
    return app

def count_openvpn_processes():
    """Подсчет процессов OpenVPN"""
    try:
        import subprocess
        result = subprocess.run(['pgrep', '-c', 'openvpn'], 
                              capture_output=True, text=True)
        return int(result.stdout.strip() or 0)
    except:
        return 0

if __name__ == '__main__':
    app = create_app()
    
    # Создать директорию для фронтенда если не существует
    frontend_dir = Path('frontend')
    frontend_dir.mkdir(exist_ok=True)
    
    # Составить index.html если не существует
    if not (frontend_dir / 'index.html').exists():
        (frontend_dir / 'index.html').write_text('''
        <!DOCTYPE html>
        <html>
        <head>
            <title>KursLight VPN</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 40px; }
                .loading { color: #666; }
            </style>
        </head>
        <body>
            <div class="loading">
                <h1>KursLight VPN Management</h1>
                <p>Frontend is being served...</p>
                <p>Place your frontend files in the 'frontend' directory.</p>
            </div>
        </body>
        </html>
        ''')
    
    # Создать директорию для JS файлов
    js_dir = frontend_dir / 'js'
    js_dir.mkdir(exist_ok=True)
    
    # Запуск приложения
    port = int(os.getenv('PORT', 5000))
    debug = os.getenv('FLASK_DEBUG', 'false').lower() == 'true'
    
    logger.info(f"Starting KursLight VPN Management on port {port}")
    app.run(host='0.0.0.0', port=port, debug=debug)