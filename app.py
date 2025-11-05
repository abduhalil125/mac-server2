#!/usr/bin/env python3
"""
network-monitor-v2 — updated
- Trusted web buttons (no command password)
- Custom commands require command_password (per-user or global)
- Settings changes logged to logs/
- Preserves existing visuals and Socket.IO features
"""

from flask import Flask, render_template, request, jsonify, session, send_file, redirect
from flask_socketio import SocketIO, emit
from datetime import datetime, timedelta
import os, json, psutil, subprocess, threading, time, hashlib, secrets, requests, socket, io

app = Flask(__name__)
app.config['SECRET_KEY'] = secrets.token_hex(32)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

CONFIG_FILE = 'config.json'
LOGS_DIR = 'logs'
os.makedirs(LOGS_DIR, exist_ok=True)

# Default configuration
DEFAULT_CONFIG = {
    'users': {
        # username: sha256(password)
        'admin': hashlib.sha256('admin123'.encode()).hexdigest(),
        'user': hashlib.sha256('user123'.encode()).hexdigest()
    },
    'log_retention_days': 30,
    'telegram': {
        'enabled': False,
        'bot_token': '',
        'chat_id': ''
    },
    'ping_host': '8.8.8.8',
    'background_theme': 'matrix',
    'hosts': {},
    # global command password (optional)
    'command_password': ''
}

CONFIG = DEFAULT_CONFIG.copy()

# per-user command passwords stored as hashed values in memory and saved to config as 'command_passwords'
COMMAND_PASSWORDS = {}

# Trusted commands (web quick buttons). If a command matches is_trusted_command(), no command password required.
TRUSTED_COMMANDS = [
    "show ethernet-switching table",
    "show interfaces terse",
    "show vlans",
    "show system uptime",
    "show chassis alarms",
    "show version",
    "show arp"
]
# allow pattern for VLAN query: show ethernet-switching table vlan-id <num>

# ------------------ config load/save ------------------
def load_config():
    global CONFIG, COMMAND_PASSWORDS
    try:
        if os.path.exists(CONFIG_FILE):
            with open(CONFIG_FILE, 'r') as f:
                saved = json.load(f)
                CONFIG.update(saved)
                if 'command_passwords' in saved:
                    COMMAND_PASSWORDS = saved['command_passwords']
    except Exception as e:
        print("Config load error:", e)

def save_config():
    try:
        # keep COMMAND_PASSWORDS inside CONFIG to persist
        CONFIG['command_passwords'] = COMMAND_PASSWORDS
        with open(CONFIG_FILE, 'w') as f:
            json.dump(CONFIG, f, indent=2)
    except Exception as e:
        print("Config save error:", e)

load_config()

# ------------------ logging ------------------
command_logs = []
ssh_lock = threading.Lock()

def log_command(username, host, command, result, status='info'):
    entry = {
        'timestamp': datetime.now().isoformat(),
        'username': username,
        'host': host,
        'command': command,
        'result': (result[:1000] if isinstance(result, str) else str(result)),
        'status': status
    }
    command_logs.append(entry)

    # write to daily file
    log_file = os.path.join(LOGS_DIR, f'log_{datetime.now().strftime("%Y-%m-%d")}.json')
    try:
        with open(log_file, 'a') as f:
            f.write(json.dumps(entry) + '\n')
    except Exception as e:
        print("Log write error:", e)

    # keep memory limited
    if len(command_logs) > 2000:
        command_logs.pop(0)

# Telegram helpers preserved from your original code (kept minimal)
def send_telegram_notification(log_entry):
    try:
        if CONFIG['telegram'].get('enabled') and CONFIG['telegram'].get('bot_token') and CONFIG['telegram'].get('chat_id'):
            msg = f"*Network Monitor*\nUser: `{log_entry['username']}`\nHost: `{log_entry.get('host','N/A')}`\nCmd: `{log_entry['command']}`\nStatus: {log_entry['status']}\nTime: {log_entry['timestamp']}"
            url = f"https://api.telegram.org/bot{CONFIG['telegram']['bot_token']}/sendMessage"
            requests.post(url, json={'chat_id': CONFIG['telegram']['chat_id'], 'text': msg, 'parse_mode': 'Markdown'}, timeout=5)
    except Exception as e:
        print("Telegram error:", e)

def send_telegram_file(username, host, command, result):
    try:
        if CONFIG['telegram'].get('enabled') and CONFIG['telegram'].get('bot_token') and CONFIG['telegram'].get('chat_id'):
            file_content = f"Command: {command}\nHost: {host}\nUser: {username}\nTime: {datetime.now()}\n\n{result}"
            file_data = io.BytesIO(file_content.encode('utf-8'))
            file_data.name = f"result_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
            url = f"https://api.telegram.org/bot{CONFIG['telegram']['bot_token']}/sendDocument"
            files = {'document': file_data}
            data = {'chat_id': CONFIG['telegram']['chat_id'], 'caption': f"Result: {command}"}
            requests.post(url, files=files, data=data, timeout=10)
            return True
    except Exception as e:
        print("Telegram file error:", e)
    return False

# ------------------ util functions ------------------
def cleanup_old_logs():
    try:
        cutoff = datetime.now() - timedelta(days=int(CONFIG.get('log_retention_days', 30)))
        for fn in os.listdir(LOGS_DIR):
            if fn.startswith('log_') and fn.endswith('.json'):
                path = os.path.join(LOGS_DIR, fn)
                try:
                    date_str = fn.replace('log_', '').replace('.json','')
                    d = datetime.strptime(date_str, '%Y-%m-%d')
                    if d < cutoff:
                        os.remove(path)
                except Exception:
                    continue
    except Exception as e:
        print("Cleanup error:", e)

def is_trusted_command(command):
    # exact matches
    if command in TRUSTED_COMMANDS:
        return True
    # VLAN pattern
    if command.startswith("show ethernet-switching table vlan-id "):
        # allow numeric VLAN
        parts = command.split()
        if parts[-1].isdigit():
            return True
    return False

# ------------------ auth decorators ------------------
from functools import wraps
def login_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'username' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return wrapper

# ------------------ system stats / ssh execution (preserve your functions) ------------------
def get_system_stats():
    try:
        cpu_percent = psutil.cpu_percent(interval=0.5, percpu=True)
        cpu_freq = psutil.cpu_freq()
        mem = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        net_io = psutil.net_io_counters()
        interfaces = []
        for iface, addrs in psutil.net_if_addrs().items():
            for addr in addrs:
                if addr.family == 2:
                    interfaces.append({'name': iface, 'ip': addr.address})
        load_avg = os.getloadavg() if hasattr(os, 'getloadavg') else (0,0,0)
        return {
            'cpu': {'percent': sum(cpu_percent)/len(cpu_percent) if cpu_percent else 0, 'per_core': cpu_percent, 'count': psutil.cpu_count(), 'freq': cpu_freq.current if cpu_freq else 0},
            'memory': {'total': mem.total, 'used': mem.used, 'percent': mem.percent, 'available': mem.available},
            'disk': {'total': disk.total, 'used': disk.used, 'free': disk.free, 'percent': disk.percent},
            'network': {'bytes_sent': net_io.bytes_sent, 'bytes_recv': net_io.bytes_recv, 'packets_sent': net_io.packets_sent, 'packets_recv': net_io.packets_recv},
            'interfaces': interfaces, 'uptime': time.time() - psutil.boot_time(), 'load_avg': load_avg
        }
    except Exception as e:
        return {'error': str(e)}

def execute_switch_command(host_id, command):
    # preserved from your original implementation (uses paramiko)
    if host_id not in CONFIG['hosts']:
        return f"Error: Host '{host_id}' not found"
    host_cfg = CONFIG['hosts'][host_id]
    if not host_cfg.get('enabled', False):
        return f"Error: Host '{host_id}' is disabled"
    try:
        import paramiko
        with ssh_lock:
            ssh = paramiko.SSHClient()
            ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
            ssh.connect(hostname=host_cfg['ip'], port=host_cfg.get('port',22),
                        username=host_cfg['username'], password=host_cfg['password'],
                        timeout=host_cfg.get('timeout',10), look_for_keys=False, allow_agent=False)
            stdin, stdout, stderr = ssh.exec_command(command)
            result = stdout.read().decode('utf-8', errors='ignore')
            error = stderr.read().decode('utf-8', errors='ignore')
            ssh.close()
            if error and 'syntax error' in error.lower():
                return f"Command error: {error}\n\nOutput: {result}"
            return result if result else error
    except ImportError:
        return "ERROR: paramiko not installed. pip install paramiko"
    except Exception as e:
        return f"Error: {str(e)}"

# ------------------ routes ------------------
@app.route('/')
def index():
    if 'username' not in session:
        return render_template('login.html')
    return render_template('dashboard.html')

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password','')
    if not username or not password:
        return jsonify({'success': False, 'error': 'Missing credentials'}), 400
    password_hash = hashlib.sha256(password.encode()).hexdigest()
    if username in CONFIG['users'] and CONFIG['users'][username] == password_hash:
        session['username'] = username
        session['login_time'] = datetime.now().isoformat()
        log_command(username, 'system', 'LOGIN', 'User logged in', 'success')
        return jsonify({'success': True, 'username': username})
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@app.route('/logout', methods=['POST'])
def logout():
    username = session.get('username')
    log_command(username or 'anonymous','system','LOGOUT','User logged out','info')
    session.clear()
    return jsonify({'success': True})

@app.route('/api/trusted', methods=['GET'])
@login_required
def api_trusted():
    # expose trusted commands/patterns so frontend can avoid prompting
    return jsonify({'trusted': TRUSTED_COMMANDS, 'vlan_pattern': 'show ethernet-switching table vlan-id <num>'})

@app.route('/api/execute', methods=['POST'])
@login_required
def api_execute():
    data = request.json
    command = data.get('command', '').strip()
    host_id = data.get('host_id', '')
    cmd_password = data.get('cmd_password', '')
    username = session.get('username')

    if not command:
        return jsonify({'error': 'No command provided'}), 400
    if not host_id:
        return jsonify({'error': 'No host selected'}), 400

    # ------------------ command password check ------------------
    blocked = False
    if not is_trusted_command(command):
        # per-user password
        if username in COMMAND_PASSWORDS:
            expected_hash = COMMAND_PASSWORDS[username]
            provided_hash = hashlib.sha256(cmd_password.encode()).hexdigest()
            if provided_hash != expected_hash:
                blocked = True
        # fallback to global password
        elif CONFIG.get('command_password',''):
            if hashlib.sha256(cmd_password.encode()).hexdigest() != hashlib.sha256(CONFIG['command_password'].encode()).hexdigest():
                blocked = True
        if blocked:
            log_command(username, host_id, command, 'BLOCKED: Invalid command password', 'error')
            # Telegram notification
            send_telegram_notification(command_logs[-1])
            return jsonify({'error': 'Invalid command password', 'auth_required': True}), 403

    # ------------------ execute command ------------------
    result = execute_switch_command(host_id, command)
    status = 'success' if not str(result).lower().startswith('error') else 'error'
    log_command(username, host_id, command, result, status)

    # send Telegram notification
    send_telegram_notification(command_logs[-1])

    return jsonify({'success': True, 'result': result, 'host': host_id})


@app.route('/api/hosts', methods=['GET','POST'])
@login_required
def api_hosts():
    if request.method == 'GET':
        return jsonify({'hosts': CONFIG['hosts']})
    data = request.json
    action = data.get('action')
    if action in ('add','update'):
        host_id = data.get('host_id')
        if not host_id:
            return jsonify({'error': 'host_id required'}), 400
        host_data = {
            'name': data.get('name'),
            'ip': data.get('ip'),
            'port': int(data.get('port',22)),
            'username': data.get('username'),
            'password': data.get('password'),
            'timeout': int(data.get('timeout',10)),
            'enabled': bool(data.get('enabled', True)),
            'description': data.get('description','')
        }
        CONFIG['hosts'][host_id] = host_data
        save_config()
        log_command(session.get('username'), host_id, f'host_{action}', json.dumps(host_data), 'info')
        return jsonify({'success': True, 'message': f"Host '{host_id}' saved"})
    elif action == 'delete':
        host_id = data.get('host_id')
        if host_id in CONFIG['hosts']:
            del CONFIG['hosts'][host_id]
            save_config()
            log_command(session.get('username'), host_id, 'host_delete', f'deleted', 'info')
            return jsonify({'success': True, 'message': f"Host '{host_id}' deleted"})
        return jsonify({'error': 'Host not found'}), 404
    return jsonify({'error':'Invalid request'}), 400

@app.route('/api/logs', methods=['GET'])
@login_required
def api_logs():
    date_filter = request.args.get('date')
    host_filter = request.args.get('host')
    logs = []
    if date_filter:
        log_file = os.path.join(LOGS_DIR, f'log_{date_filter}.json')
        if os.path.exists(log_file):
            with open(log_file, 'r') as f:
                for line in f:
                    try:
                        entry = json.loads(line)
                        if not host_filter or entry.get('host') == host_filter:
                            logs.append(entry)
                    except:
                        continue
    else:
        logs = command_logs[-200:]
        if host_filter:
            logs = [l for l in logs if l.get('host') == host_filter]
    return jsonify({'logs': logs})

@app.route('/api/logs/dates', methods=['GET'])
@login_required
def api_log_dates():
    dates = []
    try:
        for fn in sorted(os.listdir(LOGS_DIR), reverse=True):
            if fn.startswith('log_') and fn.endswith('.json'):
                dates.append(fn.replace('log_','').replace('.json',''))
    except:
        pass
    return jsonify({'dates': dates})

@app.route('/api/download', methods=['POST'])
@login_required
def api_download():
    data = request.json
    content = data.get('content','')
    filename = data.get('filename','result.txt')
    file_data = io.BytesIO(content.encode('utf-8'))
    file_data.seek(0)
    return send_file(file_data, mimetype='text/plain', as_attachment=True, download_name=filename)

@app.route('/api/telegram/send', methods=['POST'])
@login_required
def api_telegram_send():
    data = request.json
    username = session.get('username')
    host = data.get('host','N/A')
    command = data.get('command','')
    result = data.get('result','')
    ok = send_telegram_file(username, host, command, result)
    return jsonify({'success': ok})

@app.route('/api/config', methods=['GET','POST'])
@login_required
def api_config():
    global COMMAND_PASSWORDS
    username = session.get('username')
    if request.method == 'POST':
        data = request.json
        # track changes for logging
        old = {k: CONFIG.get(k) for k in data.keys()}
        # update allowed fields
        if 'telegram' in data:
            CONFIG['telegram'].update(data['telegram'])
        if 'ping_host' in data:
            CONFIG['ping_host'] = data['ping_host']
        if 'background_theme' in data:
            CONFIG['background_theme'] = data['background_theme']
        if 'log_retention_days' in data:
            CONFIG['log_retention_days'] = int(data['log_retention_days'])
        if 'command_password' in data:
            # set per-user command password
            cmd = data['command_password']
            if cmd:
                COMMAND_PASSWORDS[username] = hashlib.sha256(cmd.encode()).hexdigest()
                CONFIG['command_passwords'] = COMMAND_PASSWORDS
        save_config()
        # prepare changes log
        changes = {}
        for k,v in old.items():
            newv = CONFIG.get(k)
            if newv != v:
                changes[k] = {'old': v, 'new': newv}
        log_command(username, 'system', 'update_settings', json.dumps(changes), 'info')
        return jsonify({'success': True})
    else:
        return jsonify({
            'telegram': CONFIG['telegram'],
            'ping_host': CONFIG.get('ping_host'),
            'background_theme': CONFIG.get('background_theme'),
            'log_retention_days': CONFIG.get('log_retention_days'),
            'has_command_password': username in COMMAND_PASSWORDS
        })

# ------------------ background monitor ------------------
def background_monitor():
    while True:
        try:
            stats = get_system_stats()
            socketio.emit('system_stats', stats)
            ping_result = subprocess.run(['ping','-c','1','-W','1', CONFIG.get('ping_host','8.8.8.8')], capture_output=True, text=True)
            socketio.emit('ping_status', {'host': CONFIG.get('ping_host'), 'status': 'online' if '1 received' in ping_result.stdout or ping_result.returncode==0 else 'offline', 'timestamp': datetime.now().isoformat()})
            time.sleep(2)
        except Exception as e:
            print("Monitor error:", e)
            time.sleep(5)

@socketio.on('connect')
def on_connect():
    if 'username' in session:
        emit('connected', {'username': session['username']})

@socketio.on('disconnect')
def on_disconnect():
    pass

# ------------------ startup ------------------
if __name__ == '__main__':
    cleanup_old_logs()
    thr = threading.Thread(target=background_monitor, daemon=True)
    thr.start()
    print("Starting network-monitor-v2 on :5001")
    socketio.run(app, host='0.0.0.0', port=5001, debug=False)

