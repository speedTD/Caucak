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
                fishWeight: info.fishWeight || 0,
                hasCrown: !!info.hasCrown,
                duelWins: info.duelWins || 0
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

// ==================== HỆ THỐNG KÈO THÁCH ĐẤU 1v1 ONLINE CƯỢC CÂN CÁ ====================
const activeDuels = new Map(); // duelId -> { id, roomId, stake, durationSec, endTimeMs, status, p1, p2, timer }

function findWsByPlayerId(playerId) {
    for (const [cWs, info] of clients.entries()) {
        if (info && info.id === playerId && cWs.readyState === WebSocket.OPEN) {
            return { ws: cWs, info };
        }
    }
    return null;
}

function sendToPlayer(playerId, packet) {
    const target = findWsByPlayerId(playerId);
    if (target && target.ws.readyState === WebSocket.OPEN) {
        target.ws.send(JSON.stringify(packet));
    }
}

function serializeDuel(duel) {
    return {
        id: duel.id,
        roomId: duel.roomId,
        stake: duel.stake,
        durationSec: duel.durationSec,
        endTimeMs: duel.endTimeMs,
        status: duel.status,
        p1: { ...duel.p1 },
        p2: { ...duel.p2 }
    };
}

function finalizeDuel(duelId, forfeitPlayerId = null) {
    const duel = activeDuels.get(duelId);
    if (!duel) return;
    if (duel.timer) {
        clearTimeout(duel.timer);
        duel.timer = null;
    }
    activeDuels.delete(duelId);

    let winner = null;
    let loser = null;
    let isDraw = false;
    if (forfeitPlayerId) {
        winner = (duel.p1.id === forfeitPlayerId) ? duel.p2 : duel.p1;
        loser = (duel.p1.id === forfeitPlayerId) ? duel.p1 : duel.p2;
    } else if (Math.abs(duel.p1.kg - duel.p2.kg) < 0.005) {
        isDraw = true;
    } else if (duel.p1.kg > duel.p2.kg) {
        winner = duel.p1;
        loser = duel.p2;
    } else {
        winner = duel.p2;
        loser = duel.p1;
    }

    if (winner && !isDraw) {
        const wRec = findWsByPlayerId(winner.id);
        if (wRec && wRec.info) {
            wRec.info.hasCrown = true;
            wRec.info.duelWins = (wRec.info.duelWins || 0) + 1;
        }
    }

    const endPayload = {
        ...serializeDuel(duel),
        status: 'ENDED',
        isDraw,
        forfeitPlayerId,
        winnerId: winner ? winner.id : null,
        winnerName: winner ? winner.name : null,
        loserId: loser ? loser.id : null,
        loserName: loser ? loser.name : null
    };

    sendToPlayer(duel.p1.id, { type: 'DUEL_END', payload: endPayload });
    sendToPlayer(duel.p2.id, { type: 'DUEL_END', payload: endPayload });

    const roomAnnounce = isDraw
        ? `🤝 KÈO 1v1 HÒA CÂN! [${duel.p1.name}] (${duel.p1.kg.toFixed(1)}kg) = [${duel.p2.name}] (${duel.p2.kg.toFixed(1)}kg) — Hoàn lại tiền cược ${duel.stake.toLocaleString('vi-VN')}đ!`
        : `🏆 KÈO 1v1 KẾT THÚC! [${winner.name}] (${winner.kg.toFixed(1)}kg) đánh bại [${loser.name}] (${loser.kg.toFixed(1)}kg), húp trọn +${duel.stake.toLocaleString('vi-VN')}đ & đeo Cúp Vàng Đài Vương 3D!`;

    broadcastToRoom(duel.roomId, { type: 'SYSTEM', text: roomAnnounce });
    // Cập nhật roster phòng để mọi người thấy ngay Cúp Vàng 3D trên đầu người thắng
    const roster = getRoomRoster(duel.roomId);
    broadcastToRoom(duel.roomId, {
        type: 'ROOM_ROSTER',
        payload: { roomId: duel.roomId, players: roster, onlineCount: roster.length }
    });
}

function cancelOrForfeitPlayerDuels(playerId) {
    activeDuels.forEach((duel, id) => {
        if (duel.p1.id === playerId || duel.p2.id === playerId) {
            if (duel.status === 'ACTIVE') {
                finalizeDuel(id, playerId);
            } else {
                activeDuels.delete(id);
            }
        }
    });
}

function leaveCurrentRoom(ws) {
    const info = clients.get(ws);
    if (!info || !info.roomId) return;
    cancelOrForfeitPlayerDuels(info.id);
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
                    fishWeight: 0,
                    hasCrown: !!p.hasCrown,
                    duelWins: p.duelWins || 0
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
                    if (typeof payload.hasCrown === 'boolean') info.hasCrown = payload.hasCrown;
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

                        // Cộng cân trực tiếp vào Kèo Thách Đấu 1v1 Online (nếu người chơi đang trong trận!)
                        activeDuels.forEach((duel) => {
                            if (duel.status !== 'ACTIVE') return;
                            let updated = false;
                            if (duel.p1.id === info.id) {
                                duel.p1.kg = parseFloat((duel.p1.kg + (payload.fish.weight || 0)).toFixed(2));
                                duel.p1.count += 1;
                                updated = true;
                            } else if (duel.p2.id === info.id) {
                                duel.p2.kg = parseFloat((duel.p2.kg + (payload.fish.weight || 0)).toFixed(2));
                                duel.p2.count += 1;
                                updated = true;
                            }
                            if (updated) {
                                const updPkt = { type: 'DUEL_UPDATE', payload: serializeDuel(duel) };
                                sendToPlayer(duel.p1.id, updPkt);
                                sendToPlayer(duel.p2.id, updPkt);
                            }
                        });
                    }
                    broadcastToRoom(info.roomId, packet, ws);
                }

            } else if (type === 'DUEL_CHALLENGE') {
                const info = clients.get(ws);
                const targetId = payload.targetId;
                const stake = Math.max(50000, Math.min(2000000, Number(payload.stake) || 200000));
                const durationSec = Math.max(120, Math.min(600, Number(payload.durationSec) || 300));
                const target = findWsByPlayerId(targetId);
                if (!info || !target || !target.info || target.info.id === info.id) return;

                // Kiểm tra xem 1 trong 2 đã bận kèo khác chưa
                let busy = false;
                activeDuels.forEach(d => {
                    if (d.p1.id === info.id || d.p2.id === info.id || d.p1.id === targetId || d.p2.id === targetId) busy = true;
                });
                if (busy) {
                    sendToPlayer(info.id, { type: 'SYSTEM', text: '⚠️ Một trong hai cần thủ đang có kèo 1v1 khác!' });
                    return;
                }

                const duelId = 'duel_' + Date.now() + '_' + Math.floor(Math.random() * 999);
                const duel = {
                    id: duelId,
                    roomId: info.roomId,
                    stake,
                    durationSec,
                    endTimeMs: 0,
                    status: 'PENDING',
                    p1: { id: info.id, name: info.name, kg: 0, count: 0 },
                    p2: { id: target.info.id, name: target.info.name, kg: 0, count: 0 },
                    timer: setTimeout(() => {
                        const d = activeDuels.get(duelId);
                        if (d && d.status === 'PENDING') {
                            activeDuels.delete(duelId);
                            sendToPlayer(d.p1.id, { type: 'DUEL_DECLINED', payload: { duelId, byName: d.p2.name, reason: 'Hết thời gian phản hồi' } });
                        }
                    }, 28000)
                };
                activeDuels.set(duelId, duel);
                sendToPlayer(target.info.id, { type: 'DUEL_INVITE', payload: serializeDuel(duel) });

            } else if (type === 'DUEL_RESPONSE') {
                const info = clients.get(ws);
                const duel = activeDuels.get(payload.duelId);
                if (!info || !duel || duel.status !== 'PENDING' || duel.p2.id !== info.id) return;
                if (duel.timer) { clearTimeout(duel.timer); duel.timer = null; }

                if (!payload.accept) {
                    activeDuels.delete(duel.id);
                    sendToPlayer(duel.p1.id, { type: 'DUEL_DECLINED', payload: { duelId: duel.id, byName: info.name, reason: 'Đối thủ từ chối kèo' } });
                    return;
                }

                duel.status = 'ACTIVE';
                duel.endTimeMs = Date.now() + duel.durationSec * 1000;
                duel.timer = setTimeout(() => finalizeDuel(duel.id, null), duel.durationSec * 1000);

                const startPkt = { type: 'DUEL_START', payload: serializeDuel(duel) };
                sendToPlayer(duel.p1.id, startPkt);
                sendToPlayer(duel.p2.id, startPkt);
                broadcastToRoom(duel.roomId, {
                    type: 'SYSTEM',
                    text: `⚔️ KÈO 1v1 NỔ LỬA: [${duel.p1.name}] vs [${duel.p2.name}] • Cược ${duel.stake.toLocaleString('vi-VN')}đ • ${Math.round(duel.durationSec / 60)} phút ai tổng cân to hơn húp trọn!`
                });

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
