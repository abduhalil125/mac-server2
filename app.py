#!/usr/bin/env python3
"""
Professional Network Monitoring Dashboard
Multi-Host Support with 3D Backgrounds
"""

from flask import Flask, render_template, request, jsonify, session, send_file
from flask_socketio import SocketIO, emit
from datetime import datetime, timedelta
import json
import os
import psutil
import subprocess
import threading
import time
import hashlib
import secrets
from functools import wraps
import requests
import socket
import io

app = Flask(__name__)
app.config['SECRET_KEY'] = secrets.token_hex(32)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# Configuration File
CONFIG_FILE = 'config.json'
LOGS_DIR = 'logs'

# Ensure logs directory exists
os.makedirs(LOGS_DIR, exist_ok=True)

# Default Configuration
DEFAULT_CONFIG = {
    'users': {
        'admin': hashlib.sha256('admin123'.encode()).hexdigest(),
        'user': hashlib.sha256('user123'.encode()).hexdigest(),
        'guest': hashlib.sha256('guest123'.encode()).hexdigest()
    },
    'log_retention_days': 30,
    'telegram': {
        'enabled': False,
        'bot_token': '',
        'chat_id': ''
    },
    'ping_host': '8.8.8.8',
    'background_theme': 'matrix',  # matrix, particles, waves, cyber, stars
    'hosts': {}
}

CONFIG = DEFAULT_CONFIG.copy()

# Command passwords - separate from login passwords
COMMAND_PASSWORDS = {}

# Load config from file
def load_config():
    global CONFIG
    try:
        if os.path.exists(CONFIG_FILE):
            with open(CONFIG_FILE, 'r') as f:
                saved_config = json.load(f)
                
                # Handle old config format (users as simple hash strings)
                if 'users' in saved_config:
                    for username, user_data in saved_config['users'].items():
                        if isinstance(user_data, str):
                            # Old format - convert to new format
                            saved_config['users'][username] = {
                                'password': user_data,
                                'role': 'admin' if username == 'admin' else 'user'
                            }
                
                CONFIG.update(saved_config)
    except Exception as e:
        print(f"Config load error: {e}")

def save_config():
    try:
        with open(CONFIG_FILE, 'w') as f:
            json.dump(CONFIG, f, indent=2)
    except Exception as e:
        print(f"Config save error: {e}")

# Initialize config
load_config()

# Store active sessions
active_sessions = {}
command_logs = []
ssh_lock = threading.Lock()

def log_command(username, host, command, result, status='success'):
    """Log commands to file and memory"""
    log_entry = {
        'timestamp': datetime.now().isoformat(),
        'username': username,
        'host': host,
        'command': command,
        'result': result[:500] if result else 'N/A',
        'status': status
    }
    command_logs.append(log_entry)
    
    # Write to daily log file
    log_date = datetime.now().strftime('%Y-%m-%d')
    log_file = os.path.join(LOGS_DIR, f'log_{log_date}.json')
    
    try:
        with open(log_file, 'a') as f:
            f.write(json.dumps(log_entry) + '\n')
    except Exception as e:
        print(f"Log write error: {e}")
    
    # Send to Telegram if enabled
    if CONFIG['telegram']['enabled']:
        threading.Thread(target=send_telegram_notification, args=(log_entry,), daemon=True).start()
    
    # Keep only last 1000 entries in memory
    if len(command_logs) > 1000:
        command_logs.pop(0)

def send_telegram_notification(log_entry):
    """Send notification to Telegram group"""
    try:
        if CONFIG['telegram']['bot_token'] and CONFIG['telegram']['chat_id']:
            message = f"🔔 *Network Monitor Activity*\n\n"
            message += f"👤 User: `{log_entry['username']}`\n"
            message += f"🖥️ Host: `{log_entry.get('host', 'N/A')}`\n"
            message += f"⌨️ Command: `{log_entry['command']}`\n"
            message += f"📊 Status: {log_entry['status']}\n"
            message += f"🕐 Time: {log_entry['timestamp']}"
            
            url = f"https://api.telegram.org/bot{CONFIG['telegram']['bot_token']}/sendMessage"
            payload = {
                'chat_id': CONFIG['telegram']['chat_id'],
                'text': message,
                'parse_mode': 'Markdown'
            }
            requests.post(url, json=payload, timeout=5)
    except Exception as e:
        print(f"Telegram error: {e}")

def send_telegram_file(username, host, command, result):
    """Send command result as file to Telegram"""
    try:
        if CONFIG['telegram']['bot_token'] and CONFIG['telegram']['chat_id']:
            caption = f"📄 Command Result\n👤 {username}\n🖥️ {host}\n⌨️ {command}"
            
            # Create file
            file_content = f"Command: {command}\nHost: {host}\nUser: {username}\nTime: {datetime.now()}\n\n{result}"
            file_data = io.BytesIO(file_content.encode('utf-8'))
            file_data.name = f"result_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
            
            url = f"https://api.telegram.org/bot{CONFIG['telegram']['bot_token']}/sendDocument"
            files = {'document': file_data}
            data = {'chat_id': CONFIG['telegram']['chat_id'], 'caption': caption}
            
            requests.post(url, files=files, data=data, timeout=10)
            return True
    except Exception as e:
        print(f"Telegram file error: {e}")
    return False

def cleanup_old_logs():
    """Remove logs older than retention period"""
    try:
        cutoff_date = datetime.now() - timedelta(days=CONFIG['log_retention_days'])
        
        for filename in os.listdir(LOGS_DIR):
            if filename.startswith('log_') and filename.endswith('.json'):
                file_path = os.path.join(LOGS_DIR, filename)
                file_date_str = filename.replace('log_', '').replace('.json', '')
                
                try:
                    file_date = datetime.strptime(file_date_str, '%Y-%m-%d')
                    if file_date < cutoff_date:
                        os.remove(file_path)
                        print(f"Deleted old log: {filename}")
                except:
                    continue
    except Exception as e:
        print(f"Log cleanup error: {e}")

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'username' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def get_system_stats():
    """Get Ubuntu system statistics"""
    try:
        cpu_percent = psutil.cpu_percent(interval=1, percpu=True)
        cpu_freq = psutil.cpu_freq()
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        net_io = psutil.net_io_counters()
        
        # Network interfaces
        interfaces = []
        for iface, addrs in psutil.net_if_addrs().items():
            for addr in addrs:
                if addr.family == 2:  # IPv4
                    interfaces.append({'name': iface, 'ip': addr.address})
        
        # Load average
        load_avg = os.getloadavg() if hasattr(os, 'getloadavg') else (0, 0, 0)
        
        return {
            'cpu': {
                'percent': sum(cpu_percent) / len(cpu_percent),
                'per_core': cpu_percent,
                'count': psutil.cpu_count(),
                'freq': cpu_freq.current if cpu_freq else 0
            },
            'memory': {
                'total': memory.total,
                'used': memory.used,
                'percent': memory.percent,
                'available': memory.available
            },
            'disk': {
                'total': disk.total,
                'used': disk.used,
                'free': disk.free,
                'percent': disk.percent
            },
            'network': {
                'bytes_sent': net_io.bytes_sent,
                'bytes_recv': net_io.bytes_recv,
                'packets_sent': net_io.packets_sent,
                'packets_recv': net_io.packets_recv
            },
            'interfaces': interfaces,
            'uptime': time.time() - psutil.boot_time(),
            'load_avg': load_avg
        }
    except Exception as e:
        return {'error': str(e)}

def ping_host(host):
    """Ping host and return status"""
    try:
        result = subprocess.run(['ping', '-c', '1', '-W', '1', host], 
                              capture_output=True, text=True, timeout=2)
        return result.returncode == 0
    except:
        return False

def execute_switch_command(host_id, command):
    """Execute switch command via SSH"""
    if host_id not in CONFIG['hosts']:
        return f"Error: Host '{host_id}' not found in configuration"
    
    host_config = CONFIG['hosts'][host_id]
    
    if not host_config.get('enabled', False):
        return f"Error: Host '{host_id}' is disabled"
    
    try:
        import paramiko
        
        with ssh_lock:
            ssh = paramiko.SSHClient()
            ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
            
            # Connect to switch
            ssh.connect(
                hostname=host_config['ip'],
                port=host_config.get('port', 22),
                username=host_config['username'],
                password=host_config['password'],
                timeout=host_config.get('timeout', 10),
                look_for_keys=False,
                allow_agent=False
            )
            
            # Execute command
            stdin, stdout, stderr = ssh.exec_command(command)
            
            # Read output
            result = stdout.read().decode('utf-8', errors='ignore')
            error = stderr.read().decode('utf-8', errors='ignore')
            
            ssh.close()
            
            if error and 'syntax error' in error.lower():
                return f"Command error: {error}\n\nOutput: {result}"
            
            return result if result else error
            
    except ImportError:
        return "ERROR: paramiko library not installed.\nInstall: pip install paramiko"
    
    except paramiko.AuthenticationException:
        return f"Authentication failed for host '{host_id}'\nCheck credentials"
    
    except paramiko.SSHException as e:
        return f"SSH error: {str(e)}"
    
    except socket.timeout:
        return f"Connection timeout to {host_config['ip']}"
    
    except socket.error as e:
        return f"Network error: {str(e)}"
    
    except Exception as e:
        return f"Error: {str(e)}"

@app.route('/')
def index():
    if 'username' not in session:
        return render_template('login.html')
    return render_template('dashboard.html')

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    password_hash = hashlib.sha256(password.encode()).hexdigest()
    
    if username in CONFIG['users']:
        user_data = CONFIG['users'][username]
        
        # Check if old format (just hash)
        if isinstance(user_data, str):
            stored_hash = user_data
            role = 'admin'  # Default to admin for old configs
        else:
            stored_hash = user_data['password']
            role = user_data.get('role', 'user')
        
        if stored_hash == password_hash:
            session['username'] = username
            session['role'] = role
            session['login_time'] = datetime.now().isoformat()
            session_id = secrets.token_hex(16)
            active_sessions[username] = {'login_time': datetime.now(), 'session_id': session_id, 'role': role}
            
            log_command(username, 'system', 'LOGIN', f'User logged in with role: {role}', 'success')
            return jsonify({'success': True, 'username': username, 'role': role})
    
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@app.route('/logout', methods=['POST'])
@login_required
def logout():
    username = session.get('username')
    log_command(username, 'system', 'LOGOUT', 'User logged out', 'info')
    session.clear()
    return jsonify({'success': True})

@app.route('/api/execute', methods=['POST'])
@login_required
def execute_command():
    data = request.json
    command = data.get('command', '')
    host_id = data.get('host_id', '')
    cmd_password = data.get('cmd_password', '')
    is_quick_command = data.get('is_quick', False)
    username = session.get('username')
    user_role = session.get('role', 'user')
    
    if not command:
        return jsonify({'error': 'No command provided'}), 400
    
    if not host_id:
        return jsonify({'error': 'No host selected'}), 400
    
    # Guest can only use quick commands
    if user_role == 'guest' and not is_quick_command:
        log_command(username, host_id, command, 'BLOCKED: Guest users can only use quick commands', 'error')
        return jsonify({'error': 'Guest users can only use quick commands', 'role_restricted': True}), 403
    
    # Check if it's a custom command (not in quick commands list and not marked as quick)
    quick_command_prefixes = [
        'show ethernet-switching table',
        'show interfaces terse',
        'show vlans',
        'show system uptime',
        'show chassis alarms',
        'show version',
        'show arp',
        'show poe interface',
        'show lldp neighbors',
        'show route summary',
        'show chassis hardware'
    ]
    
    is_custom = not is_quick_command and not any(command.startswith(prefix) for prefix in quick_command_prefixes)
    
    # If custom command and command password is set, require password
    if is_custom and CONFIG.get('command_password'):
        if not cmd_password:
            log_command(username, host_id, command, 'BLOCKED: Command password required', 'error')
            return jsonify({'error': 'Command password required', 'auth_required': True}), 403
            
        expected_hash = CONFIG['command_password']
        provided_hash = hashlib.sha256(cmd_password.encode()).hexdigest()
        
        if provided_hash != expected_hash:
            log_command(username, host_id, command, 'BLOCKED: Invalid command password', 'error')
            return jsonify({'error': 'Invalid command password', 'auth_required': True}), 403
    
    result = execute_switch_command(host_id, command)
    log_command(username, host_id, command, result, 'success' if 'Error' not in result else 'error')
    
    return jsonify({'success': True, 'result': result, 'host': host_id})

@app.route('/api/hosts', methods=['GET', 'POST', 'DELETE'])
@login_required
def manage_hosts():
    if request.method == 'GET':
        return jsonify({'hosts': CONFIG['hosts']})
    
    elif request.method == 'POST':
        data = request.json
        action = data.get('action')
        
        if action == 'add' or action == 'update':
            host_id = data.get('host_id')
            host_data = {
                'name': data.get('name'),
                'ip': data.get('ip'),
                'port': int(data.get('port', 22)),
                'username': data.get('username'),
                'password': data.get('password'),
                'timeout': int(data.get('timeout', 10)),
                'enabled': data.get('enabled', True),
                'description': data.get('description', '')
            }
            CONFIG['hosts'][host_id] = host_data
            save_config()
            return jsonify({'success': True, 'message': f"Host '{host_id}' saved"})
        
        elif action == 'delete':
            host_id = data.get('host_id')
            if host_id in CONFIG['hosts']:
                del CONFIG['hosts'][host_id]
                save_config()
                return jsonify({'success': True, 'message': f"Host '{host_id}' deleted"})
            return jsonify({'error': 'Host not found'}), 404
    
    return jsonify({'error': 'Invalid request'}), 400

@app.route('/api/logs')
@login_required
def get_logs():
    date_filter = request.args.get('date')
    host_filter = request.args.get('host')
    
    logs = []
    
    if date_filter:
        # Load specific date logs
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
        # Return recent logs from memory
        logs = command_logs[-100:]
        if host_filter:
            logs = [l for l in logs if l.get('host') == host_filter]
    
    return jsonify({'logs': logs})

@app.route('/api/logs/dates')
@login_required
def get_log_dates():
    dates = []
    try:
        for filename in sorted(os.listdir(LOGS_DIR), reverse=True):
            if filename.startswith('log_') and filename.endswith('.json'):
                date_str = filename.replace('log_', '').replace('.json', '')
                dates.append(date_str)
    except:
        pass
    return jsonify({'dates': dates})

@app.route('/api/download', methods=['POST'])
@login_required
def download_result():
    data = request.json
    content = data.get('content', '')
    filename = data.get('filename', 'result.txt')
    
    # Create file in memory
    file_data = io.BytesIO(content.encode('utf-8'))
    file_data.seek(0)
    
    return send_file(
        file_data,
        mimetype='text/plain',
        as_attachment=True,
        download_name=filename
    )

@app.route('/api/telegram/send', methods=['POST'])
@login_required
def telegram_send():
    data = request.json
    username = session.get('username')
    host = data.get('host', 'N/A')
    command = data.get('command', '')
    result = data.get('result', '')
    
    if send_telegram_file(username, host, command, result):
        return jsonify({'success': True, 'message': 'Sent to Telegram'})
    return jsonify({'error': 'Failed to send to Telegram'}), 500

@app.route('/api/config', methods=['GET', 'POST'])
@login_required
def config():
    username = session.get('username')
    user_role = session.get('role', 'user')
    
    # Guest cannot access settings
    if user_role == 'guest':
        return jsonify({'error': 'Access denied for guest users'}), 403
    
    if request.method == 'POST':
        data = request.json
        settings_password = data.get('settings_password', '')
        
        # Verify settings password if set
        if CONFIG.get('settings_password'):
            expected_hash = CONFIG['settings_password']
            provided_hash = hashlib.sha256(settings_password.encode()).hexdigest()
            
            if provided_hash != expected_hash:
                log_command(username, 'settings', 'SETTINGS_ACCESS', 'BLOCKED: Invalid settings password', 'error')
                return jsonify({'error': 'Invalid settings password', 'auth_required': True}), 403
        
        changes = []
        
        if 'telegram' in data:
            old_telegram = CONFIG['telegram'].copy()
            CONFIG['telegram'].update(data['telegram'])
            changes.append(f"Telegram: {old_telegram} -> {CONFIG['telegram']}")
        
        if 'ping_host' in data:
            old_ping = CONFIG['ping_host']
            CONFIG['ping_host'] = data['ping_host']
            changes.append(f"Ping host: {old_ping} -> {CONFIG['ping_host']}")
        
        if 'background_theme' in data:
            old_bg = CONFIG['background_theme']
            CONFIG['background_theme'] = data['background_theme']
            changes.append(f"Background: {old_bg} -> {CONFIG['background_theme']}")
        
        if 'log_retention_days' in data:
            old_retention = CONFIG['log_retention_days']
            CONFIG['log_retention_days'] = int(data['log_retention_days'])
            changes.append(f"Log retention: {old_retention} -> {CONFIG['log_retention_days']}")
        
        if 'command_password' in data:
            cmd_pass = data['command_password']
            if cmd_pass:
                CONFIG['command_password'] = hashlib.sha256(cmd_pass.encode()).hexdigest()
                changes.append("Command password: UPDATED")
        
        if 'new_settings_password' in data:
            new_settings_pass = data['new_settings_password']
            if new_settings_pass:
                CONFIG['settings_password'] = hashlib.sha256(new_settings_pass.encode()).hexdigest()
                changes.append("Settings password: UPDATED")
        
        save_config()
        
        # Log all changes
        changes_str = '; '.join(changes)
        log_command(username, 'settings', 'SETTINGS_UPDATE', changes_str, 'success')
        
        return jsonify({'success': True})
    
    return jsonify({
        'telegram': CONFIG['telegram'],
        'ping_host': CONFIG['ping_host'],
        'background_theme': CONFIG['background_theme'],
        'log_retention_days': CONFIG['log_retention_days'],
        'has_command_password': bool(CONFIG.get('command_password')),
        'has_settings_password': bool(CONFIG.get('settings_password')),
        'role': user_role
    })

def background_monitor():
    """Background thread for continuous monitoring"""
    while True:
        try:
            stats = get_system_stats()
            socketio.emit('system_stats', stats)
            
            ping_result = ping_host(CONFIG['ping_host'])
            socketio.emit('ping_status', {
                'host': CONFIG['ping_host'],
                'status': 'online' if ping_result else 'offline',
                'timestamp': datetime.now().isoformat()
            })
            
            time.sleep(2)
        except Exception as e:
            print(f"Monitor error: {e}")
            time.sleep(5)

@socketio.on('connect')
def handle_connect():
    if 'username' in session:
        emit('connected', {'username': session['username']})

@socketio.on('disconnect')
def handle_disconnect():
    pass

if __name__ == '__main__':
    cleanup_old_logs()
    
    monitor_thread = threading.Thread(target=background_monitor, daemon=True)
    monitor_thread.start()
    
    def daily_cleanup():
        while True:
            time.sleep(86400)
            cleanup_old_logs()
    
    cleanup_thread = threading.Thread(target=daily_cleanup, daemon=True)
    cleanup_thread.start()
    
    print("🚀 Network Monitor Dashboard starting...")
    print("📡 Access: http://localhost001")
    print("👤 Default login: admin/admin123")
    print(f"🖥️  Configured hosts: {len(CONFIG['hosts'])}")
    
    socketio.run(app, host='0.0.0.0', port=5001, debug=False)
