const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { WebSocket, WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3001;
const MAX_PLAYERS = 64;
const MAX_WORLD_COORDINATE = 250000;
const UPDATE_INTERVAL_MS = 50;
const SNAPSHOT_INTERVAL_MS = 100;
const PAGE_PATH = path.join(__dirname, 'index.html');

const DEFAULT_SKIN = {
    skinTone: '#eec1a0',
    hairStyle: 'short',
    hairColor: '#451a03',
    outfitStyle: 'tunic',
    outfitPrimary: '#b45309',
    outfitSecondary: '#78350f',
    eyeColor: '#38bdf8'
};
const HAIR_STYLES = new Set(['short', 'long', 'crest', 'hood', 'helm', 'crown']);
const OUTFIT_STYLES = new Set(['tunic', 'leather', 'plate', 'robe', 'shadow']);

const server = http.createServer(async (request, response) => {
    const requestPath = new URL(request.url, 'http://localhost').pathname;
    if (request.method !== 'GET') {
        response.writeHead(405, { Allow: 'GET' });
        response.end('Method not allowed');
        return;
    }
    if (requestPath === '/health') {
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify({ status: 'ok', players: clients.size }));
        return;
    }
    if (requestPath !== '/' && requestPath !== '/index.html') {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
        return;
    }

    try {
        const page = await readFile(PAGE_PATH);
        response.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
        });
        response.end(page);
    } catch (error) {
        console.error('Unable to serve index.html:', error);
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Unable to load the game');
    }
});

const webSocketServer = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 4096
});
const clients = new Map();

function boundedNumber(value, min, max, fallback) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return Math.max(min, Math.min(max, value));
}

function boundedName(value) {
    if (typeof value !== 'string') return 'Aventurier';
    const name = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18);
    return name.length >= 2 ? name : 'Aventurier';
}

function validColor(value, fallback) {
    return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
}

function boundedSkin(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_SKIN };
    return {
        skinTone: validColor(value.skinTone, DEFAULT_SKIN.skinTone),
        hairStyle: HAIR_STYLES.has(value.hairStyle) ? value.hairStyle : DEFAULT_SKIN.hairStyle,
        hairColor: validColor(value.hairColor, DEFAULT_SKIN.hairColor),
        outfitStyle: OUTFIT_STYLES.has(value.outfitStyle) ? value.outfitStyle : DEFAULT_SKIN.outfitStyle,
        outfitPrimary: validColor(value.outfitPrimary, DEFAULT_SKIN.outfitPrimary),
        outfitSecondary: validColor(value.outfitSecondary, DEFAULT_SKIN.outfitSecondary),
        eyeColor: validColor(value.eyeColor, DEFAULT_SKIN.eyeColor)
    };
}

function boundedPlayerState(message, previous) {
    return {
        pseudo: previous ? previous.pseudo : boundedName(message.pseudo),
        x: boundedNumber(message.x, -MAX_WORLD_COORDINATE, MAX_WORLD_COORDINATE, previous ? previous.x : 0),
        y: boundedNumber(message.y, -MAX_WORLD_COORDINATE, MAX_WORLD_COORDINATE, previous ? previous.y : 0),
        floor: Math.round(boundedNumber(message.floor, 1, 10000, previous ? previous.floor : 1)),
        angle: boundedNumber(message.angle, -Math.PI * 1000, Math.PI * 1000, previous ? previous.angle : 0),
        walkCycle: boundedNumber(message.walkCycle, -100000, 100000, previous ? previous.walkCycle : 0),
        skin: boundedSkin(message.skin),
        weaponId: typeof message.weaponId === 'string' && /^[a-z0-9_-]{1,48}$/i.test(message.weaponId)
            ? message.weaponId
            : (previous ? previous.weaponId : 'rusty_dagger')
    };
}

function send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function broadcastPlayers() {
    const players = Array.from(clients, ([id, client]) => ({ id, ...client.player }));
    const snapshot = JSON.stringify({ type: 'state', players });
    for (const socket of webSocketServer.clients) {
        if (socket.readyState === WebSocket.OPEN) socket.send(snapshot);
    }
}

webSocketServer.on('connection', socket => {
    if (webSocketServer.clients.size > MAX_PLAYERS) {
        socket.close(1013, 'Server is full');
        return;
    }

    const id = randomUUID();
    const client = { joined: false, lastUpdate: 0, player: null };
    send(socket, { type: 'welcome', id });

    socket.on('message', rawMessage => {
        let message;
        try {
            message = JSON.parse(rawMessage.toString());
        } catch (error) {
            console.warn('Closing client that sent invalid JSON.');
            socket.close(1003, 'Invalid JSON');
            return;
        }
        if (!message || typeof message !== 'object' || Array.isArray(message)) {
            socket.close(1003, 'Invalid message');
            return;
        }

        if (message.type === 'join' && !client.joined) {
            client.player = boundedPlayerState(message, null);
            client.joined = true;
            clients.set(id, client);
            send(socket, { type: 'joined', id });
            broadcastPlayers();
            return;
        }
        if (message.type !== 'update' || !client.joined) return;

        const now = Date.now();
        if (now - client.lastUpdate < UPDATE_INTERVAL_MS) return;
        client.lastUpdate = now;
        client.player = boundedPlayerState(message, client.player);
    });

    socket.on('close', () => {
        if (clients.delete(id)) broadcastPlayers();
    });
    socket.on('error', error => {
        console.warn(`WebSocket client error (${id}):`, error.message);
    });
});

webSocketServer.on('error', error => {
    console.error('WebSocket server error:', error);
});

setInterval(broadcastPlayers, SNAPSHOT_INTERVAL_MS);

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Action-RPG disponible sur http://localhost:${PORT}`);
    console.log(`WebSocket multijoueur : ws://localhost:${PORT}/ws`);
});

server.on('error', error => {
    console.error('HTTP server error:', error);
    process.exitCode = 1;
});
