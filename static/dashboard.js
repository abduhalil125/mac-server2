// Dashboard JavaScript
const socket = io();
let panelExpanded = false;
let currentHost = '';
let currentBg = 'matrix';
let bgAnimation = null;
let userRole = 'user';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadHosts();
    loadSettings();
    initBackground();
    startClock();
    checkUserRole();
});

async function checkUserRole() {
    try {
        const response = await fetch('/api/config');
        const data = await response.json();
        userRole = data.role || 'user';
        
        // Hide settings button for guest
        if (userRole === 'guest') {
            const settingsBtn = document.querySelector('button[onclick="showSettings()"]');
            if (settingsBtn) settingsBtn.style.display = 'none';
            
            // Hide command input
            const cmdInput = document.getElementById('command-input');
            if (cmdInput) {
                cmdInput.disabled = true;
                cmdInput.placeholder = 'Guest users can only use quick commands';
            }
            
            // Hide execute button
            const execBtn = document.querySelector('button[onclick="executeCommand()"]');
            if (execBtn) execBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Role check error:', error);
    }
}

// ===== BACKGROUND ANIMATIONS =====
function initBackground() {
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });
    
    startBackground(currentBg);
}

function startBackground(type) {
    if (bgAnimation) cancelAnimationFrame(bgAnimation);
    currentBg = type;
    
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');
    
    switch(type) {
        case 'matrix': matrixRain(ctx, canvas); break;
        case 'particles': particleSystem(ctx, canvas); break;
        case 'waves': waveAnimation(ctx, canvas); break;
        case 'cyber': cyberGrid(ctx, canvas); break;
        case 'stars': starfield(ctx, canvas); break;
        case 'hexagon': hexagonGrid(ctx, canvas); break;
        case 'dna': dnaHelix(ctx, canvas); break;
        case 'neural': neuralNetwork(ctx, canvas); break;
        case 'plasma': plasmaEffect(ctx, canvas); break;
        case 'binary': binaryRain(ctx, canvas); break;
        case 'circuit': circuitBoard(ctx, canvas); break;
        case 'glitch': glitchEffect(ctx, canvas); break;
    }
}

// Matrix Rain Effect
function matrixRain(ctx, canvas) {
    const chars = '01アイウエオカキクケコサシスセソ';
    const fontSize = 14;
    const columns = Math.floor(canvas.width / fontSize);
    const drops = Array(columns).fill(1);
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#00ff00';
        ctx.font = fontSize + 'px monospace';
        
        for (let i = 0; i < drops.length; i++) {
            const text = chars[Math.floor(Math.random() * chars.length)];
            ctx.fillText(text, i * fontSize, drops[i] * fontSize);
            if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
            drops[i]++;
        }
        bgAnimation = requestAnimationFrame(draw);
    }
    draw();
}

// Hexagon Grid
function hexagonGrid(ctx, canvas) {
    const hexSize = 40;
    let time = 0;
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        for (let y = 0; y < canvas.height + hexSize; y += hexSize * 1.5) {
            for (let x = 0; x < canvas.width + hexSize; x += hexSize * Math.sqrt(3)) {
                const offsetX = (y / (hexSize * 1.5)) % 2 === 0 ? 0 : hexSize * Math.sqrt(3) / 2;
                const pulse = Math.sin(time + x * 0.01 + y * 0.01) * 0.5 + 0.5;
                
                ctx.strokeStyle = `rgba(0, ${100 + pulse * 155}, 0, ${0.3 + pulse * 0.3})`;
                ctx.lineWidth = 2;
                
                drawHexagon(ctx, x + offsetX, y, hexSize);
            }
        }
        
        time += 0.02;
        bgAnimation = requestAnimationFrame(draw);
    }
    
    function drawHexagon(ctx, x, y, size) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i;
            const hx = x + size * Math.cos(angle);
            const hy = y + size * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
    }
    
    draw();
}

// DNA Helix
function dnaHelix(ctx, canvas) {
    let time = 0;
    const points = 50;
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const centerX = canvas.width / 2;
        const amplitude = 100;
        const frequency = 0.02;
        
        // Draw two helixes
        for (let strand = 0; strand < 2; strand++) {
            ctx.strokeStyle = strand === 0 ? 'rgba(0, 255, 0, 0.5)' : 'rgba(0, 255, 255, 0.5)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            
            for (let i = 0; i < points; i++) {
                const y = (canvas.height / points) * i;
                const phase = strand * Math.PI;
                const x = centerX + Math.sin(y * frequency + time + phase) * amplitude;
                
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            
            // Draw connections
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.2)';
            ctx.lineWidth = 1;
            for (let i = 0; i < points; i += 3) {
                const y = (canvas.height / points) * i;
                const x1 = centerX + Math.sin(y * frequency + time) * amplitude;
                const x2 = centerX + Math.sin(y * frequency + time + Math.PI) * amplitude;
                
                ctx.beginPath();
                ctx.moveTo(x1, y);
                ctx.lineTo(x2, y);
                ctx.stroke();
            }
        }
        
        time += 0.03;
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Neural Network
function neuralNetwork(ctx, canvas) {
    const nodes = [];
    const nodeCount = 50;
    
    for (let i = 0; i < nodeCount; i++) {
        nodes.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 1,
            vy: (Math.random() - 0.5) * 1,
            active: Math.random() > 0.5
        });
    }
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Update and draw nodes
        nodes.forEach((node, i) => {
            node.x += node.vx;
            node.y += node.vy;
            
            if (node.x < 0 || node.x > canvas.width) node.vx *= -1;
            if (node.y < 0 || node.y > canvas.height) node.vy *= -1;
            
            // Random activation
            if (Math.random() > 0.98) node.active = !node.active;
            
            // Draw node
            ctx.fillStyle = node.active ? 'rgba(0, 255, 0, 0.8)' : 'rgba(0, 255, 0, 0.3)';
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.active ? 5 : 3, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw connections
            nodes.forEach((other, j) => {
                if (i >= j) return;
                const dx = node.x - other.x;
                const dy = node.y - other.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist < 150) {
                    const alpha = (1 - dist / 150) * 0.3;
                    ctx.strokeStyle = `rgba(0, 255, 0, ${alpha})`;
                    ctx.lineWidth = node.active && other.active ? 2 : 1;
                    ctx.beginPath();
                    ctx.moveTo(node.x, node.y);
                    ctx.lineTo(other.x, other.y);
                    ctx.stroke();
                }
            });
        });
        
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Plasma Effect
function plasmaEffect(ctx, canvas) {
    let time = 0;
    
    function draw() {
        for (let y = 0; y < canvas.height; y += 5) {
            for (let x = 0; x < canvas.width; x += 5) {
                const value = Math.sin(x * 0.01 + time) +
                             Math.sin(y * 0.01 + time) +
                             Math.sin((x + y) * 0.01 + time);
                
                const r = 0;
                const g = Math.floor((value + 3) * 42);
                const b = Math.floor((value + 3) * 21);
                
                ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
                ctx.fillRect(x, y, 5, 5);
            }
        }
        
        time += 0.05;
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Binary Rain
function binaryRain(ctx, canvas) {
    const fontSize = 16;
    const columns = Math.floor(canvas.width / fontSize);
    const drops = Array(columns).fill(1);
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#00ff00';
        ctx.font = fontSize + 'px monospace';
        
        for (let i = 0; i < drops.length; i++) {
            const text = Math.random() > 0.5 ? '1' : '0';
            ctx.fillText(text, i * fontSize, drops[i] * fontSize);
            
            if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
                drops[i] = 0;
            }
            drops[i]++;
        }
        
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Circuit Board
function circuitBoard(ctx, canvas) {
    const lines = [];
    const lineCount = 30;
    
    for (let i = 0; i < lineCount; i++) {
        lines.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            length: Math.random() * 200 + 50,
            angle: Math.floor(Math.random() * 4) * Math.PI / 2,
            progress: 0,
            speed: Math.random() * 2 + 1
        });
    }
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        lines.forEach(line => {
            line.progress += line.speed;
            if (line.progress > line.length) {
                line.progress = 0;
                line.x = Math.random() * canvas.width;
                line.y = Math.random() * canvas.height;
            }
            
            const endX = line.x + Math.cos(line.angle) * line.progress;
            const endY = line.y + Math.sin(line.angle) * line.progress;
            
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.6)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(line.x, line.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            
            // Draw nodes
            ctx.fillStyle = '#00ff00';
            ctx.beginPath();
            ctx.arc(line.x, line.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(endX, endY, 3, 0, Math.PI * 2);
            ctx.fill();
        });
        
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Glitch Effect
function glitchEffect(ctx, canvas) {
    let time = 0;
    const blocks = [];
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Random glitch blocks
        if (Math.random() > 0.9) {
            blocks.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                w: Math.random() * 200 + 50,
                h: Math.random() * 100 + 20,
                life: 10
            });
        }
        
        blocks.forEach((block, i) => {
            block.life--;
            if (block.life <= 0) {
                blocks.splice(i, 1);
                return;
            }
            
            const offset = Math.random() * 10 - 5;
            ctx.strokeStyle = `rgba(0, 255, ${Math.random() * 255}, 0.5)`;
            ctx.lineWidth = 2;
            ctx.strokeRect(block.x + offset, block.y, block.w, block.h);
        });
        
        // Scan lines
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.1)';
        ctx.lineWidth = 1;
        for (let y = 0; y < canvas.height; y += 4) {
            ctx.beginPath();
            ctx.moveTo(0, y + Math.sin(time + y * 0.1) * 2);
            ctx.lineTo(canvas.width, y + Math.sin(time + y * 0.1) * 2);
            ctx.stroke();
        }
        
        time += 0.1;
        bgAnimation = requestAnimationFrame(draw);
    }
    
    draw();
}

// Particle System
function particleSystem(ctx, canvas) {
    const particles = [];
    for (let i = 0; i < 100; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            size: Math.random() * 3 + 1
        });
    }
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            ctx.fillStyle = '#00ff00';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            
            p.x += p.vx;
            p.y += p.vy;
            
            if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
            if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
            
            // Draw connections
            particles.forEach(p2 => {
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 100) {
                    ctx.strokeStyle = `rgba(0, 255, 0, ${1 - dist / 100})`;
                    ctx.lineWidth = 0.5;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            });
        });
        
        bgAnimation = requestAnimationFrame(draw);
    }
    draw();
}

// Wave Animation
function waveAnimation(ctx, canvas) {
    let offset = 0;
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        for (let i = 0; i < 3; i++) {
            ctx.strokeStyle = `rgba(0, 255, ${100 + i * 50}, 0.3)`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            
            for (let x = 0; x < canvas.width; x++) {
                const y = canvas.height / 2 + Math.sin((x + offset + i * 100) * 0.01) * 50 * (i + 1);
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        
        offset += 2;
        bgAnimation = requestAnimationFrame(draw);
    }
    draw();
}

// Cyber Grid
function cyberGrid(ctx, canvas) {
    let offset = 0;
    const gridSize = 50;
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.2)';
        ctx.lineWidth = 1;
        
        // Vertical lines
        for (let x = -offset % gridSize; x < canvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = -offset % gridSize; y < canvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
        
        offset += 0.5;
        bgAnimation = requestAnimationFrame(draw);
    }
    draw();
}

// Starfield
function starfield(ctx, canvas) {
    const stars = [];
    for (let i = 0; i < 200; i++) {
        stars.push({
            x: Math.random() * canvas.width - canvas.width / 2,
            y: Math.random() * canvas.height - canvas.height / 2,
            z: Math.random() * canvas.width
        });
    }
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        
        stars.forEach(star => {
            star.z -= 5;
            if (star.z <= 0) star.z = canvas.width;
            
            const x = (star.x / star.z) * canvas.width;
            const y = (star.y / star.z) * canvas.height;
            const size = (1 - star.z / canvas.width) * 3;
            
            ctx.fillStyle = `rgba(0, 255, ${Math.floor(255 - star.z / canvas.width * 255)}, ${1 - star.z / canvas.width})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        });
        
        ctx.restore();
        bgAnimation = requestAnimationFrame(draw);
    }
    draw();
}

// ===== CLOCK =====
function startClock() {
    setInterval(() => {
        const now = new Date();
        document.getElementById('current-time').innerHTML = 
            `<i class="fas fa-clock"></i> ${now.toLocaleTimeString('uz-UZ')} | ${now.toLocaleDateString('uz-UZ')}`;
    }, 1000);
}

// ===== SOCKET.IO HANDLERS =====
socket.on('system_stats', (stats) => {
    if (stats.cpu) {
        const cpuPercent = stats.cpu.percent.toFixed(1);
        document.getElementById('cpu-value').textContent = cpuPercent + '%';
        document.getElementById('cpu-bar').style.width = cpuPercent + '%';
    }
    if (stats.memory) {
        document.getElementById('mem-value').textContent = stats.memory.percent.toFixed(1) + '%';
        document.getElementById('mem-bar').style.width = stats.memory.percent + '%';
    }
    if (stats.disk) {
        document.getElementById('disk-value').textContent = stats.disk.percent.toFixed(1) + '%';
        document.getElementById('disk-bar').style.width = stats.disk.percent + '%';
    }
    if (stats.network) {
        document.getElementById('net-rx').textContent = formatBytes(stats.network.bytes_recv);
        document.getElementById('net-tx').textContent = formatBytes(stats.network.bytes_sent);
    }
});

socket.on('ping_status', (data) => {
    const elem = document.getElementById('ping-status');
    if (data.status === 'online') {
        elem.innerHTML = `<i class="fas fa-check-circle"></i> ${data.host} - ONLINE`;
        elem.className = 'ping-status ping-online';
    } else {
        elem.innerHTML = `<i class="fas fa-times-circle"></i> ${data.host} - OFFLINE`;
        elem.className = 'ping-status ping-offline';
    }
});

// ===== UTILITIES =====
function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(2) + ' KB';
    if (bytes < 1073741824) return (bytes / 1048576).toFixed(2) + ' MB';
    return (bytes / 1073741824).toFixed(2) + ' GB';
}

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `<i class="fas fa-${type === 'success' ? 'check' : 'exclamation'}-circle"></i> ${message}`;
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 3000);
}

// ===== HOSTS MANAGEMENT =====
async function loadHosts() {
    try {
        const response = await fetch('/api/hosts');
        const data = await response.json();
        
        const select = document.getElementById('selected-host');
        select.innerHTML = '<option value="">Select Host...</option>';
        
        Object.keys(data.hosts).forEach(hostId => {
            const host = data.hosts[hostId];
            if (host.enabled) {
                const option = document.createElement('option');
                option.value = hostId;
                option.textContent = `${host.name} (${host.ip})`;
                select.appendChild(option);
            }
        });
    } catch (error) {
        console.error('Load hosts error:', error);
    }
}

function changeHost() {
    currentHost = document.getElementById('selected-host').value;
    if (currentHost) {
        showNotification(`Switched to host: ${currentHost}`);
    }
}

function showHosts() {
    document.getElementById('hosts-modal').innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="closeHosts()">&times;</span>
            <h2><i class="fas fa-server"></i> Host Management</h2>
            <br>
            <button class="btn" onclick="addHost()"><i class="fas fa-plus"></i> Add New Host</button>
            <div id="host-list" class="host-list"></div>
        </div>
    `;
    document.getElementById('hosts-modal').style.display = 'block';
    loadHostsList();
}

async function loadHostsList() {
    const response = await fetch('/api/hosts');
    const data = await response.json();
    
    const list = document.getElementById('host-list');
    list.innerHTML = '';
    
    Object.keys(data.hosts).forEach(hostId => {
        const host = data.hosts[hostId];
        const item = document.createElement('div');
        item.className = `host-item ${!host.enabled ? 'disabled' : ''}`;
        item.innerHTML = `
            <div class="host-info">
                <h4>${host.name}</h4>
                <p><i class="fas fa-network-wired"></i> ${host.ip}:${host.port} | <i class="fas fa-user"></i> ${host.username}</p>
                <p>${host.description || 'No description'}</p>
            </div>
            <div class="host-actions">
                <button class="btn" onclick="editHost('${hostId}')"><i class="fas fa-edit"></i> Edit</button>
                <button class="btn" onclick="deleteHost('${hostId}')"><i class="fas fa-trash"></i> Delete</button>
            </div>
        `;
        list.appendChild(item);
    });
}

function addHost() {
    showHostForm('add', {});
}

function editHost(hostId) {
    fetch('/api/hosts')
        .then(r => r.json())
        .then(data => showHostForm('update', data.hosts[hostId], hostId));
}

function showHostForm(action, host, hostId = '') {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            <h2><i class="fas fa-server"></i> ${action === 'add' ? 'Add' : 'Edit'} Host</h2>
            <br>
            <div class="form-group">
                <label>Host ID:</label>
                <input type="text" id="form-host-id" value="${hostId}" ${action === 'update' ? 'readonly' : ''} placeholder="host1">
            </div>
            <div class="form-group">
                <label>Name:</label>
                <input type="text" id="form-name" value="${host.name || ''}" placeholder="Switch 1">
            </div>
            <div class="form-group">
                <label>IP Address:</label>
                <input type="text" id="form-ip" value="${host.ip || ''}" placeholder="192.168.1.1">
            </div>
            <div class="form-group">
                <label>SSH Port:</label>
                <input type="number" id="form-port" value="${host.port || 22}">
            </div>
            <div class="form-group">
                <label>Username:</label>
                <input type="text" id="form-username" value="${host.username || ''}">
            </div>
            <div class="form-group">
                <label>Password:</label>
                <input type="password" id="form-password" placeholder="${action === 'update' ? 'Leave empty to keep current' : ''}">
            </div>
            <div class="form-group">
                <label>Timeout (seconds):</label>
                <input type="number" id="form-timeout" value="${host.timeout || 10}">
            </div>
            <div class="form-group">
                <label>Description:</label>
                <input type="text" id="form-description" value="${host.description || ''}">
            </div>
            <div class="form-group">
                <label><input type="checkbox" id="form-enabled" ${host.enabled !== false ? 'checked' : ''}> Enabled</label>
            </div>
            <button class="btn" onclick="saveHost('${action}', '${hostId}')"><i class="fas fa-save"></i> Save</button>
        </div>
    `;
    document.body.appendChild(modal);
}

async function saveHost(action, oldHostId) {
    const hostId = action === 'add' ? document.getElementById('form-host-id').value : oldHostId;
    const password = document.getElementById('form-password').value;
    
    const data = {
        action: action,
        host_id: hostId,
        name: document.getElementById('form-name').value,
        ip: document.getElementById('form-ip').value,
        port: document.getElementById('form-port').value,
        username: document.getElementById('form-username').value,
        timeout: document.getElementById('form-timeout').value,
        description: document.getElementById('form-description').value,
        enabled: document.getElementById('form-enabled').checked
    };
    
    if (password) data.password = password;
    
    try {
        const response = await fetch('/api/hosts', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showNotification('Host saved successfully!');
            document.querySelector('.modal:last-child').remove();
            loadHostsList();
            loadHosts();
        }
    } catch (error) {
        showNotification('Error saving host', 'error');
    }
}

async function deleteHost(hostId) {
    if (!confirm(`Delete host '${hostId}'?`)) return;
    
    try {
        await fetch('/api/hosts', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({action: 'delete', host_id: hostId})
        });
        showNotification('Host deleted');
        loadHostsList();
        loadHosts();
    } catch (error) {
        showNotification('Error deleting host', 'error');
    }
}

function closeHosts() {
    document.getElementById('hosts-modal').style.display = 'none';
}

// ===== COMMAND EXECUTION =====
async function executeCommand() {
    const input = document.getElementById('command-input');
    const command = input.value.trim();
    
    if (!command) return showNotification('Enter a command', 'error');
    if (!currentHost) return showNotification('Select a host first', 'error');
    
    // Guest cannot use custom commands
    if (userRole === 'guest') {
        showNotification('❌ Guest users can only use quick commands', 'error');
        return;
    }
    
    // Ask for command password only for custom commands
    const cmdPassword = await promptPassword('Command Password', 'Enter command password to execute custom command:');
    if (cmdPassword === null) return; // User cancelled
    
    try {
        const response = await fetch('/api/execute', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                command, 
                host_id: currentHost, 
                cmd_password: cmdPassword,
                is_quick: false
            })
        });
        
        const data = await response.json();
        
        if (response.status === 403) {
            if (data.role_restricted) {
                showNotification('❌ Access denied', 'error');
            } else {
                showNotification('❌ Invalid command password', 'error');
            }
            return;
        }
        
        if (data.success) {
            addOutput(currentHost, command, data.result);
            input.value = '';
        } else {
            showNotification(data.error || 'Command failed', 'error');
        }
    } catch (error) {
        showNotification('Command execution error', 'error');
    }
}

async function executeQuick(command) {
    if (!currentHost) return showNotification('Select a host first', 'error');
    
    // Quick commands don't need password
    try {
        const response = await fetch('/api/execute', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                command, 
                host_id: currentHost,
                is_quick: true,
                cmd_password: ''
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            addOutput(currentHost, command, data.result);
        } else {
            showNotification(data.error || 'Command failed', 'error');
        }
    } catch (error) {
        showNotification('Command execution error', 'error');
    }
}

function promptPassword(title, message) {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'block';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px;">
                <h2><i class="fas fa-lock"></i> ${title}</h2>
                <p style="color: #00ff00; margin: 20px 0;">${message}</p>
                <div class="form-group">
                    <input type="password" id="password-input" placeholder="Password" 
                           style="width: 100%; padding: 12px; background: rgba(0,0,0,0.8); 
                                  border: 1px solid #00ff00; color: #00ff00; 
                                  font-family: 'Courier New', monospace; border-radius: 4px;">
                </div>
                <div style="display: flex; gap: 10px; margin-top: 20px;">
                    <button class="btn" onclick="document.getElementById('password-input').dataset.result='ok'; 
                                                 this.closest('.modal').remove();">
                        <i class="fas fa-check"></i> Submit
                    </button>
                    <button class="btn" onclick="this.closest('.modal').remove();">
                        <i class="fas fa-times"></i> Cancel
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        const input = document.getElementById('password-input');
        input.focus();
        
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                input.dataset.result = 'ok';
                modal.remove();
            }
        });
        
        const checkInterval = setInterval(() => {
            if (!document.body.contains(modal)) {
                clearInterval(checkInterval);
                const result = input.dataset.result === 'ok' ? input.value : null;
                resolve(result);
            }
        }, 100);
    });
}

function executeQuick(command) {
    if (!currentHost) return showNotification('Select a host first', 'error');
    
    // Quick commands don't need password
    fetch('/api/execute', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            command, 
            host_id: currentHost,
            is_quick: true,
            cmd_password: ''
        })
    })
    .then(r => r.json())
    .then(data => {
        if (data.success) {
            addOutput(currentHost, command, data.result);
        } else {
            showNotification(data.error || 'Command failed', 'error');
        }
    })
    .catch(error => showNotification('Command execution error', 'error'));
}

function showVlanInput() {
    const vlan = prompt('Enter VLAN ID:');
    if (vlan) executeQuick(`show ethernet-switching table vlan-id ${vlan}`);
}

function handleCommandKey(event) {
    if (event.key === 'Enter') executeCommand();
}

function addOutput(host, command, result) {
    const output = document.getElementById('command-output');
    const entry = document.createElement('div');
    entry.className = 'output-line';
    entry.innerHTML = `
        <div class="output-line command">
            <i class="fas fa-terminal"></i> [${new Date().toLocaleTimeString()}] [${host}] $ ${command}
        </div>
        <div class="output-line result">${result}</div>
        <div class="output-actions">
            <button class="btn" onclick="downloadResult(this)"><i class="fas fa-download"></i> Download</button>
            <button class="btn" onclick="sendToTelegram(this)"><i class="fab fa-telegram"></i> Send to Telegram</button>
        </div>
    `;
    entry.dataset.command = command;
    entry.dataset.result = result;
    entry.dataset.host = host;
    
    output.insertBefore(entry, output.firstChild);
    if (output.children.length > 20) output.removeChild(output.lastChild);
}

async function downloadResult(btn) {
    const entry = btn.closest('.output-line');
    const data = {
        content: `Host: ${entry.dataset.host}\nCommand: ${entry.dataset.command}\nTime: ${new Date()}\n\n${entry.dataset.result}`,
        filename: `result_${Date.now()}.txt`
    };
    
    const response = await fetch('/api/download', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
    });
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.filename;
    a.click();
}

async function sendToTelegram(btn) {
    const entry = btn.closest('.output-line');
    const data = {
        host: entry.dataset.host,
        command: entry.dataset.command,
        result: entry.dataset.result
    };
    
    try {
        const response = await fetch('/api/telegram/send', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });
        
        if (response.ok) showNotification('Sent to Telegram!');
        else showNotification('Failed to send to Telegram', 'error');
    } catch (error) {
        showNotification('Telegram error', 'error');
    }
}

// ===== LOGS VIEWER =====
function showLogs() {
    document.getElementById('logs-modal').innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="closeLogs()">&times;</span>
            <h2><i class="fas fa-file-alt"></i> Logs Viewer</h2>
            <br>
            <div class="tabs">
                <div class="tab active" onclick="switchTab('recent')">Recent Logs</div>
                <div class="tab" onclick="switchTab('history')">History</div>
            </div>
            <div id="tab-recent" class="tab-content active">
                <div id="recent-logs"></div>
            </div>
            <div id="tab-history" class="tab-content">
                <div class="form-group">
                    <label>Select Date:</label>
                    <select id="log-date" onchange="loadHistoryLogs()">
                        <option value="">Loading...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Filter by Host:</label>
                    <select id="log-host">
                        <option value="">All Hosts</option>
                    </select>
                </div>
                <div id="history-logs"></div>
            </div>
        </div>
    `;
    document.getElementById('logs-modal').style.display = 'block';
    loadRecentLogs();
    loadLogDates();
}

async function loadRecentLogs() {
    const response = await fetch('/api/logs');
    const data = await response.json();
    
    const container = document.getElementById('recent-logs');
    container.innerHTML = '';
    
    data.logs.reverse().forEach(log => {
        const entry = document.createElement('div');
        entry.className = `log-entry ${log.status === 'error' ? 'error' : ''}`;
        entry.innerHTML = `
            <div class="log-time">[${new Date(log.timestamp).toLocaleString()}]</div>
            <div><span class="log-host">[${log.host}]</span> ${log.username}: ${log.command}</div>
            <div style="font-size: 11px; margin-top: 5px; opacity: 0.8;">${log.result.substring(0, 200)}${log.result.length > 200 ? '...' : ''}</div>
        `;
        container.appendChild(entry);
    });
}

async function loadLogDates() {
    const response = await fetch('/api/logs/dates');
    const data = await response.json();
    
    const select = document.getElementById('log-date');
    select.innerHTML = '<option value="">Select date...</option>';
    data.dates.forEach(date => {
        const option = document.createElement('option');
        option.value = date;
        option.textContent = date;
        select.appendChild(option);
    });
    
    // Load hosts for filter
    const hostsResp = await fetch('/api/hosts');
    const hostsData = await hostsResp.json();
    const hostSelect = document.getElementById('log-host');
    Object.keys(hostsData.hosts).forEach(hostId => {
        const option = document.createElement('option');
        option.value = hostId;
        option.textContent = hostsData.hosts[hostId].name;
        hostSelect.appendChild(option);
    });
}

async function loadHistoryLogs() {
    const date = document.getElementById('log-date').value;
    const host = document.getElementById('log-host').value;
    
    if (!date) return;
    
    const response = await fetch(`/api/logs?date=${date}&host=${host}`);
    const data = await response.json();
    
    const container = document.getElementById('history-logs');
    container.innerHTML = '';
    
    if (data.logs.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #00ff00;">No logs found</p>';
        return;
    }
    
    data.logs.forEach(log => {
        const entry = document.createElement('div');
        entry.className = `log-entry ${log.status === 'error' ? 'error' : ''}`;
        entry.innerHTML = `
            <div class="log-time">[${new Date(log.timestamp).toLocaleString()}]</div>
            <div><span class="log-host">[${log.host}]</span> ${log.username}: ${log.command}</div>
        `;
        container.appendChild(entry);
    });
}

function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(`tab-${tab}`).classList.add('active');
}

function closeLogs() {
    document.getElementById('logs-modal').style.display = 'none';
}

// ===== SETTINGS =====
async function showSettings() {
    // Check if guest
    if (userRole === 'guest') {
        showNotification('❌ Guest users cannot access settings', 'error');
        return;
    }
    
    // Ask for settings password first
    const settingsPass = await promptPassword('Settings Access', 'Enter settings password to access:');
    if (settingsPass === null) return;
    
    // Verify password
    try {
        const testResponse = await fetch('/api/config', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                settings_password: settingsPass,
                _verify_only: true
            })
        });
        
        if (testResponse.status === 403) {
            showNotification('❌ Invalid settings password', 'error');
            return;
        }
    } catch (error) {
        // If no settings password set, allow access
    }
    
    // Store password for saving
    window.currentSettingsPassword = settingsPass;
    
    document.getElementById('settings-modal').innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="closeSettings()">&times;</span>
            <h2><i class="fas fa-cog"></i> Settings</h2>
            <p style="color: #ffff00; font-size: 12px; margin-bottom: 20px;">
                <i class="fas fa-info-circle"></i> All changes will be logged
            </p>
            
            <h3 style="color: #00ffff; margin-top: 20px;"><i class="fas fa-lock"></i> Security</h3>
            <div class="form-group">
                <label>Command Password (for custom commands):</label>
                <input type="password" id="command-password" placeholder="Enter new password (optional)">
            </div>
            <div class="form-group">
                <label>Confirm Command Password:</label>
                <input type="password" id="command-password-confirm" placeholder="Confirm password">
            </div>
            <div class="form-group">
                <label>Settings Password (for accessing settings):</label>
                <input type="password" id="new-settings-password" placeholder="Enter new password (optional)">
            </div>
            <div class="form-group">
                <label>Confirm Settings Password:</label>
                <input type="password" id="new-settings-password-confirm" placeholder="Confirm password">
            </div>
            <div id="pwd-status" style="margin-top: 10px;"></div>
            
            <h3 style="color: #00ffff; margin-top: 20px;"><i class="fas fa-paint-brush"></i> Background Theme</h3>
            <div class="bg-selector">
                <div class="bg-option" data-bg="matrix" onclick="selectBg('matrix')">
                    <i class="fas fa-code"></i> Matrix
                </div>
                <div class="bg-option" data-bg="particles" onclick="selectBg('particles')">
                    <i class="fas fa-circle"></i> Particles
                </div>
                <div class="bg-option" data-bg="waves" onclick="selectBg('waves')">
                    <i class="fas fa-water"></i> Waves
                </div>
                <div class="bg-option" data-bg="cyber" onclick="selectBg('cyber')">
                    <i class="fas fa-th"></i> Grid
                </div>
                <div class="bg-option" data-bg="stars" onclick="selectBg('stars')">
                    <i class="fas fa-star"></i> Stars
                </div>
                <div class="bg-option" data-bg="hexagon" onclick="selectBg('hexagon')">
                    <i class="fas fa-hexagon"></i> Hexagon
                </div>
                <div class="bg-option" data-bg="dna" onclick="selectBg('dna')">
                    <i class="fas fa-dna"></i> DNA
                </div>
                <div class="bg-option" data-bg="neural" onclick="selectBg('neural')">
                    <i class="fas fa-brain"></i> Neural
                </div>
                <div class="bg-option" data-bg="plasma" onclick="selectBg('plasma')">
                    <i class="fas fa-fire"></i> Plasma
                </div>
                <div class="bg-option" data-bg="binary" onclick="selectBg('binary')">
                    <i class="fas fa-binary"></i> Binary
                </div>
                <div class="bg-option" data-bg="circuit" onclick="selectBg('circuit')">
                    <i class="fas fa-microchip"></i> Circuit
                </div>
                <div class="bg-option" data-bg="glitch" onclick="selectBg('glitch')">
                    <i class="fas fa-bolt"></i> Glitch
                </div>
            </div>
            
            <h3 style="color: #00ffff; margin-top: 20px;"><i class="fab fa-telegram"></i> Telegram</h3>
            <div class="form-group">
                <label><input type="checkbox" id="telegram-enabled"> Enable Notifications</label>
            </div>
            <div class="form-group">
                <label>Bot Token:</label>
                <input type="text" id="telegram-token" placeholder="1234567890:ABCdefGHI...">
            </div>
            <div class="form-group">
                <label>Chat ID:</label>
                <input type="text" id="telegram-chat" placeholder="-1001234567890">
            </div>
            <button class="btn" onclick="testTelegram()"><i class="fas fa-vial"></i> Test</button>
            
            <h3 style="color: #00ffff; margin-top: 20px;"><i class="fas fa-network-wired"></i> Network</h3>
            <div class="form-group">
                <label>Ping Host:</label>
                <input type="text" id="ping-host" value="8.8.8.8">
            </div>
            
            <h3 style="color: #00ffff; margin-top: 20px;"><i class="fas fa-database"></i> Logs</h3>
            <div class="form-group">
                <label>Retention (days):</label>
                <input type="number" id="log-retention" value="30" min="1" max="365">
            </div>
            
            <br>
            <button class="btn" onclick="saveSettings()"><i class="fas fa-save"></i> Save All Settings</button>
        </div>
    `;
    document.getElementById('settings-modal').style.display = 'block';
    loadSettingsData();
}

async function loadSettingsData() {
    const response = await fetch('/api/config');
    const config = await response.json();
    
    document.getElementById('telegram-enabled').checked = config.telegram.enabled;
    document.getElementById('telegram-token').value = config.telegram.bot_token || '';
    document.getElementById('telegram-chat').value = config.telegram.chat_id || '';
    document.getElementById('ping-host').value = config.ping_host;
    document.getElementById('log-retention').value = config.log_retention_days;
    
    // Show command password status
    if (config.has_command_password) {
        document.getElementById('cmd-pwd-status').innerHTML = 
            '<p style="color: #00ff00;"><i class="fas fa-check-circle"></i> Command password is set</p>';
    } else {
        document.getElementById('cmd-pwd-status').innerHTML = 
            '<p style="color: #ffff00;"><i class="fas fa-exclamation-triangle"></i> No command password set - commands will execute without verification</p>';
    }
    
    // Highlight active background
    document.querySelectorAll('.bg-option').forEach(el => {
        if (el.dataset.bg === config.background_theme) {
            el.classList.add('active');
        }
    });
    
    currentBg = config.background_theme;
}

function selectBg(bg) {
    document.querySelectorAll('.bg-option').forEach(el => el.classList.remove('active'));
    event.target.closest('.bg-option').classList.add('active');
    startBackground(bg);
}

async function saveSettings() {
    const cmdPassword = document.getElementById('command-password').value;
    const cmdConfirm = document.getElementById('command-password-confirm').value;
    
    // Validate command password
    if (cmdPassword && cmdPassword !== cmdConfirm) {
        showNotification('Command passwords do not match!', 'error');
        return;
    }
    
    const data = {
        telegram: {
            enabled: document.getElementById('telegram-enabled').checked,
            bot_token: document.getElementById('telegram-token').value,
            chat_id: document.getElementById('telegram-chat').value
        },
        ping_host: document.getElementById('ping-host').value,
        background_theme: currentBg,
        log_retention_days: parseInt(document.getElementById('log-retention').value)
    };
    
    if (cmdPassword) {
        data.command_password = cmdPassword;
    }
    
    try {
        await fetch('/api/config', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });
        showNotification('✅ Settings saved successfully!');
        closeSettings();
    } catch (error) {
        showNotification('Error saving settings', 'error');
    }
}

async function testTelegram() {
    const token = document.getElementById('telegram-token').value;
    const chatId = document.getElementById('telegram-chat').value;
    
    if (!token || !chatId) {
        return showNotification('Enter bot token and chat ID', 'error');
    }
    
    try {
        const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                chat_id: chatId,
                text: '✅ Test message from Network Monitor Dashboard!'
            })
        });
        
        if (response.ok) {
            showNotification('Test message sent to Telegram!');
        } else {
            showNotification('Telegram test failed - check credentials', 'error');
        }
    } catch (error) {
        showNotification('Telegram connection error', 'error');
    }
}

function closeSettings() {
    document.getElementById('settings-modal').style.display = 'none';
}

async function loadSettings() {
    try {
        const response = await fetch('/api/config');
        const config = await response.json();
        currentBg = config.background_theme || 'matrix';
        startBackground(currentBg);
    } catch (error) {
        console.error('Load settings error:', error);
    }
}

// ===== PANEL RESIZE =====
function togglePanelSize() {
    panelExpanded = !panelExpanded;
    document.getElementById('left-panel').classList.toggle('expanded', panelExpanded);
}

// ===== LOGOUT =====
async function logout() {
    if (confirm('Logout?')) {
        await fetch('/logout', {method: 'POST'});
        window.location.href = '/';
    }
}
