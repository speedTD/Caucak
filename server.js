import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const MARKET_FILE = path.join(DATA_DIR, 'world_market.json');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const WORLD_CLOCK_FILE = path.join(DATA_DIR, 'world_clock.json');
const PORT = process.env.PORT || 8080;

// ĐỒNG HỒ THẾ GIỚI CHUNG (1 MÚI GIỜ DUY NHẤT CHO TẤT CẢ NGƯỜI CHƠI):
// - 1 ngày game = 15 giờ mở cửa (06:00 -> 21:00 = 900s thực tế) + 5 phút nghỉ đêm (21:00 -> 06:00 = 300s thực tế) = 1.200s (20 phút thực tế / ngày)
const WORLD_OPEN_SEC = 900;
const WORLD_NIGHT_SEC = 300;
const WORLD_DAY_SEC = WORLD_OPEN_SEC + WORLD_NIGHT_SEC;

function loadOrInitWorldClock() {
    try {
        if (fs.existsSync(WORLD_CLOCK_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(WORLD_CLOCK_FILE, 'utf8'));
            if (parsed && typeof parsed.epochMs === 'number' && Number.isFinite(parsed.epochMs)) {
                return parsed;
            }
        }
    } catch (e) {}
    // Khởi tạo lần đầu tiên ở Ngày 1 lúc 07:30 sáng (đã mở cửa 1.5 giờ = 90 giây thực tế)
    const initData = { epochMs: Date.now() - 90 * 1000, createdAt: new Date().toISOString() };
    try {
        fs.writeFileSync(WORLD_CLOCK_FILE, JSON.stringify(initData, null, 2), 'utf8');
    } catch (e) {}
    return initData;
}

const worldClockState = loadOrInitWorldClock();

function getDeterministicWeatherForDay(day) {
    // Thời tiết chung ổn định theo từng block 1-3 ngày cho toàn bộ người chơi
    const block = Math.floor((Math.max(1, day) - 1) / 2);
    const h = ((block * 2654435761) >>> 0) % 100;
    if (h < 56) return 'SUNNY';
    if (h < 82) return 'CLOUDY';
    return 'RAINY';
}

function getWorldClockSnapshot(nowMs = Date.now()) {
    const elapsedSec = Math.max(0, (nowMs - worldClockState.epochMs) / 1000);
    const day = Math.floor(elapsedSec / WORLD_DAY_SEC) + 1;
    const secInDay = elapsedSec % WORLD_DAY_SEC;
    let phase = 'OPEN';
    let hour = 6.0;
    let campRestSeconds = 0;

    if (secInDay < WORLD_OPEN_SEC) {
        phase = 'OPEN';
        hour = 6.0 + (secInDay / 60.0);
        campRestSeconds = 0;
    } else {
        phase = 'CLOSED';
        const nightElapsed = secInDay - WORLD_OPEN_SEC;
        campRestSeconds = Math.max(0, WORLD_NIGHT_SEC - nightElapsed);
        hour = 21.0 + (nightElapsed / WORLD_NIGHT_SEC) * 9.0;
    }

    return {
        serverNowMs: nowMs,
        epochMs: worldClockState.epochMs,
        day,
        hour: Number(hour.toFixed(4)),
        phase,
        campRestSeconds: Number(campRestSeconds.toFixed(2)),
        weather: getDeterministicWeatherForDay(day)
    };
}

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadAccounts() {
    try {
        if (fs.existsSync(ACCOUNTS_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
            if (parsed && typeof parsed === 'object') return parsed;
        }
    } catch (e) {}
    return {};
}

function saveAccounts(accs) {
    try {
        fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accs, null, 2), 'utf8');
    } catch (e) {}
}

function hashPassword(password, salt) {
    return crypto.scryptSync(String(password), String(salt), 32).toString('hex');
}

let accountsDB = loadAccounts();

function loadMarketListings() {
    try {
        if (fs.existsSync(MARKET_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(MARKET_FILE, 'utf8'));
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {}
    return [];
}

function saveMarketListings(list) {
    try {
        fs.writeFileSync(MARKET_FILE, JSON.stringify(list.slice(0, 60), null, 2), 'utf8');
    } catch (e) {}
}

let worldMarketListings = loadMarketListings();

function broadcastGlobal(packet) {
    const msg = JSON.stringify(packet);
    clients.forEach((_, clientWs) => {
        if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(msg);
        }
    });
}

function readJsonBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 65536) req.destroy();
        });
        req.on('end', () => {
            try { resolve(JSON.parse(body || '{}')); } catch { resolve({}); }
        });
        req.on('error', () => resolve({}));
    });
}

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2'
};

// Map: roomId (mã hồ) -> Set<WebSocket>
const rooms = new Map();
// Map: ws -> { id, name, roomId, fishCount, totalWeight, biggestFish, pos, state }
const clients = new Map();

function getRoomRoster(roomId) {
    const room = rooms.get(roomId);
    if (!room) return [];
    const list = [];
    room.forEach((cWs) => {
        const info = clients.get(cWs);
        if (info) {
            list.push({
                id: info.id,
                name: info.name,
                fishCount: info.fishCount,
                totalWeight: info.totalWeight,
                biggestFish: info.biggestFish,
                money: typeof info.money === 'number' ? info.money : 1000000,
                momCount: info.momCount || 0,
                pos: info.pos || { x: 0, y: 1.7, z: 22 },
                yaw: typeof info.yaw === 'number' ? info.yaw : 0,
                state: info.state || 'ROAM',
                rodBend: info.rodBend || 0,
                rodLean: info.rodLean || 0,
                fishWeight: info.fishWeight || 0
            });
        }
    });
    return list;
}

function broadcastToRoom(roomId, packet, excludeWs = null) {
    const room = rooms.get(roomId);
    if (!room) return;
    const msg = JSON.stringify(packet);
    room.forEach((client) => {
        if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
            client.send(msg);
        }
    });
}

function leaveCurrentRoom(ws) {
    const info = clients.get(ws);
    if (!info || !info.roomId) return;
    const oldRoomId = info.roomId;
    const room = rooms.get(oldRoomId);
    if (room) {
        room.delete(ws);
        if (room.size === 0) {
            rooms.delete(oldRoomId);
        } else {
            broadcastToRoom(oldRoomId, {
                type: 'PLAYER_LEFT',
                senderId: info.id,
                senderName: info.name,
                payload: { onlineCount: room.size }
            });
            broadcastToRoom(oldRoomId, {
                type: 'SYSTEM',
                text: `🚶 Cần thủ [${info.name}] đã rời hồ.`
            });
        }
    }
    info.roomId = null;
}

// HTTP Server: vừa phục vụ Health Check, REST API Chợ Thế Giới Online, vừa phục vụ trực tiếp game build từ dist/ (1-Click Publish!)
const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const corsHeaders = {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    };

    if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders);
        res.end();
        return;
    }

    if (urlPath === '/api/health') {
        const roomSummary = {};
        rooms.forEach((set, rId) => { roomSummary[rId] = set.size; });
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({
            status: 'ONLINE',
            game: 'Vietnam Carp Fishing 3D',
            totalOnlinePlayers: clients.size,
            marketListingsCount: worldMarketListings.length,
            rooms: roomSummary,
            worldClock: getWorldClockSnapshot(),
            timestamp: new Date().toISOString()
        }));
        return;
    }

    if (urlPath === '/api/world-clock' && req.method === 'GET') {
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify(getWorldClockSnapshot()));
        return;
    }

    // API TÀI KHOẢN NGƯỜI CHƠI (ĐĂNG KÝ / ĐĂNG NHẬP / LƯU TIẾN TRÌNH THEO TÀI KHOẢN)
    if (urlPath === '/api/auth/register' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const rawUser = String(body.username || '').trim();
        const password = String(body.password || '');
        const key = rawUser.toLowerCase();
        if (rawUser.length < 3 || rawUser.length > 20) {
            res.writeHead(400, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Tên tài khoản phải từ 3 đến 20 ký tự!' }));
            return;
        }
        if (password.length < 4) {
            res.writeHead(400, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Mật khẩu phải có ít nhất 4 ký tự!' }));
            return;
        }
        if (accountsDB[key]) {
            res.writeHead(409, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Tên tài khoản này đã tồn tại! Hãy chọn tên khác hoặc chuyển sang Đăng Nhập.' }));
            return;
        }
        const salt = crypto.randomBytes(12).toString('hex');
        const passHash = hashPassword(password, salt);
        accountsDB[key] = {
            username: rawUser,
            salt,
            passHash,
            createdAt: Date.now(),
            saveData: null
        };
        saveAccounts(accountsDB);
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true, username: rawUser, saveData: null }));
        return;
    }

    if (urlPath === '/api/auth/login' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const rawUser = String(body.username || '').trim();
        const password = String(body.password || '');
        const key = rawUser.toLowerCase();
        const acc = accountsDB[key];
        if (!acc) {
            res.writeHead(404, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Tài khoản không tồn tại! Bạn hãy bấm tab Đăng Ký để tạo mới.' }));
            return;
        }
        const checkHash = hashPassword(password, acc.salt);
        if (checkHash !== acc.passHash) {
            res.writeHead(401, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Mật khẩu không đúng! Vui lòng kiểm tra lại.' }));
            return;
        }
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true, username: acc.username, saveData: acc.saveData || null }));
        return;
    }

    if (urlPath === '/api/auth/save' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const key = String(body.username || '').trim().toLowerCase();
        if (key && accountsDB[key] && body.saveData) {
            accountsDB[key].saveData = body.saveData;
            accountsDB[key].updatedAt = Date.now();
            saveAccounts(accountsDB);
        }
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true }));
        return;
    }

    // API CHỢ THẾ GIỚI ONLINE THẬT (Lưu JSON phía Server + Đồng bộ Realtime toàn server)
    if (urlPath === '/api/market' && req.method === 'GET') {
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true, listings: worldMarketListings }));
        return;
    }

    if (urlPath === '/api/market/list' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body || !body.name || !body.price) {
            res.writeHead(400, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Thiếu thông tin sản phẩm' }));
            return;
        }
        const item = {
            id: body.id || ('srv_' + Date.now() + '_' + Math.floor(Math.random() * 999)),
            tab: body.tab === 'bait' ? 'bait' : 'gear',
            type: body.type || 'ROD',
            name: String(body.name).slice(0, 80),
            seller: String(body.seller || 'Cần Thủ Online').slice(0, 32),
            price: Math.max(1000, Math.round(Number(body.price) || 100000)),
            icon: body.icon || '🎣',
            desc: String(body.desc || '').slice(0, 180),
            baitItemId: body.baitItemId ? String(body.baitItemId).slice(0, 40) : undefined,
            upgradeSlot: body.upgradeSlot || undefined,
            upgradeLevel: body.upgradeLevel || undefined,
            mainLineSize: body.mainLineSize || undefined,
            mainLineQty: body.mainLineQty || undefined,
            leaderSize: body.leaderSize || undefined,
            leaderQty: body.leaderQty || undefined,
            createdAt: Date.now()
        };
        worldMarketListings.unshift(item);
        if (worldMarketListings.length > 60) worldMarketListings.length = 60;
        saveMarketListings(worldMarketListings);
        broadcastGlobal({ type: 'MARKET_SYNC', listings: worldMarketListings });
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true, item, listings: worldMarketListings }));
        return;
    }

    if (urlPath === '/api/market/buy' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const idx = worldMarketListings.findIndex(x => x.id === body.id);
        if (idx < 0) {
            res.writeHead(404, corsHeaders);
            res.end(JSON.stringify({ ok: false, error: 'Món hàng đã có người khác mua mất!' }));
            return;
        }
        const [sold] = worldMarketListings.splice(idx, 1);
        saveMarketListings(worldMarketListings);
        broadcastGlobal({ type: 'MARKET_SYNC', listings: worldMarketListings });
        res.writeHead(200, corsHeaders);
        res.end(JSON.stringify({ ok: true, sold, listings: worldMarketListings }));
        return;
    }

    // Phục vụ Static Frontend từ thư mục dist/
    let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
    if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            // SPA fallback về index.html
            filePath = path.join(DIST_DIR, 'index.html');
        }
        fs.readFile(filePath, (readErr, data) => {
            if (readErr) {
                res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Chưa build frontend (hãy chạy: npm run build)');
                return;
            }
            const ext = path.extname(filePath).toLowerCase();
            res.writeHead(200, {
                'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
                'Cache-Control': ext === '.html' ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600'
            });
            res.end(data);
        });
    });
});

const wss = new WebSocketServer({ server });

// Phát đồng bộ Đồng Hồ Thế Giới Chung mỗi 20 giây để toàn bộ người chơi luôn chung 1 múi giờ chính xác
setInterval(() => {
    if (clients.size > 0) {
        broadcastGlobal({
            type: 'WORLD_CLOCK_SYNC',
            payload: getWorldClockSnapshot()
        });
    }
}, 20000);

wss.on('connection', (ws) => {
    // Gửi ngay Giờ & Ngày Chuẩn của Thế Giới vừa khi người chơi kết nối
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type: 'WORLD_CLOCK_SYNC',
            payload: getWorldClockSnapshot()
        }));
    }

    ws.on('message', (data) => {
        try {
            const packet = JSON.parse(data.toString());
            const type = packet.type;
            const payload = packet.payload || {};

            if (type === 'ROOM_STATE') {
                // Nếu đang ở phòng hồ khác thì rời phòng cũ trước
                leaveCurrentRoom(ws);

                const roomId = payload.roomId || 'lake_dai_yen';
                if (!rooms.has(roomId)) {
                    rooms.set(roomId, new Set());
                }
                rooms.get(roomId).add(ws);

                const p = payload.player || {};
                const info = {
                    id: packet.senderId || p.id || ('user_' + Math.floor(1000 + Math.random() * 9000)),
                    name: packet.senderName || p.name || 'Cần Thủ Online',
                    roomId,
                    fishCount: p.fishCount || 0,
                    totalWeight: p.totalWeight || 0,
                    biggestFish: p.biggestFish || 0,
                    pos: { x: 0, y: 1.7, z: 22 },
                    yaw: 0,
                    state: 'ROAM',
                    rodBend: 0,
                    rodLean: 0,
                    fishWeight: 0
                };
                clients.set(ws, info);

                // Gửi danh sách cần thủ đang có trong hồ cho tất cả mọi người trong phòng
                const roster = getRoomRoster(roomId);
                broadcastToRoom(roomId, {
                    type: 'ROOM_ROSTER',
                    payload: { roomId, players: roster, onlineCount: roster.length }
                });

                broadcastToRoom(roomId, {
                    type: 'SYSTEM',
                    text: `🟢 Cần thủ [${info.name}] vừa vác thùng vào hồ! (${roster.length} người online)`
                }, ws);

            } else if (type === 'PLAYER_STATE_SYNC') {
                const info = clients.get(ws);
                if (info && info.roomId) {
                    if (payload.pos && typeof payload.pos.x === 'number' && typeof payload.pos.z === 'number') {
                        info.pos = { x: payload.pos.x, y: payload.pos.y ?? 1.7, z: payload.pos.z };
                    } else if (typeof payload.x === 'number' && typeof payload.z === 'number') {
                        info.pos = { x: payload.x, y: 1.7, z: payload.z };
                        payload.pos = info.pos;
                    }
                    if (typeof payload.yaw === 'number') info.yaw = payload.yaw;
                    if (payload.state) info.state = payload.state;
                    if (typeof payload.rodBend === 'number') info.rodBend = payload.rodBend;
                    if (typeof payload.rodLean === 'number') info.rodLean = payload.rodLean;
                    if (typeof payload.fishWeight === 'number') info.fishWeight = payload.fishWeight;
                    broadcastToRoom(info.roomId, packet, ws);
                }

            } else if (type === 'FISH_HOOKED') {
                const info = clients.get(ws);
                if (info && info.roomId) {
                    broadcastToRoom(info.roomId, packet, ws);
                }

            } else if (type === 'FISH_LANDED') {
                const info = clients.get(ws);
                if (info && info.roomId) {
                    if (payload.fish) {
                        info.fishCount += 1;
                        info.totalWeight = parseFloat((info.totalWeight + (payload.fish.weight || 0)).toFixed(2));
                        info.biggestFish = Math.max(info.biggestFish, payload.fish.weight || 0);
                    }
                    broadcastToRoom(info.roomId, packet, ws);
                }

            } else if (type === 'LEADERBOARD_UPDATE') {
                const info = clients.get(ws);
                if (info) {
                    if (typeof payload.money === 'number') info.money = payload.money;
                    if (typeof payload.momCount === 'number') info.momCount = payload.momCount;
                    if (typeof payload.biggestFish === 'number') info.biggestFish = Math.max(info.biggestFish || 0, payload.biggestFish);
                    if (typeof payload.totalWeight === 'number') info.totalWeight = payload.totalWeight;
                    if (typeof payload.fishCount === 'number') info.fishCount = payload.fishCount;
                    if (info.roomId) broadcastToRoom(info.roomId, packet, ws);
                }
            } else if (type === 'CHAT_MESSAGE') {
                // Kênh Chat Thế Giới: phát trực tiếp tới toàn bộ người chơi đang online trên server!
                const msg = JSON.stringify(packet);
                clients.forEach((_, clientWs) => {
                    if (clientWs !== ws && clientWs.readyState === WebSocket.OPEN) {
                        clientWs.send(msg);
                    }
                });
            } else if (type === 'SYSTEM') {
                const info = clients.get(ws);
                if (info && info.roomId) {
                    broadcastToRoom(info.roomId, packet, ws);
                }
            }
        } catch (err) {
            console.error('Error parsing packet:', err.message);
        }
    });

    ws.on('close', () => {
        leaveCurrentRoom(ws);
        clients.delete(ws);
    });

    ws.on('error', (err) => {
        console.error('WebSocket error:', err.message);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎣 Vietnam Carp Fishing 3D Server (Web + Online Multiplayer) đang chạy tại port: ${PORT}`);
    console.log(`👉 Mở game: http://localhost:${PORT}`);
    console.log(`👉 Health check: http://localhost:${PORT}/api/health`);
});
