import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  ACHIEVEMENTS,
  CHARACTER_TYPES,
  CLOTHING_COLORS,
  ECONOMY,
  HAIR_COLORS,
  LEVEL_CATALOG,
  OUTFITS,
  PLAYABLE_LEVEL_IDS,
  WORLDS,
} from '../shared/catalog.ts';
import { MAX_WS_PAYLOAD_BYTES, type CharacterType } from '../shared/types.ts';
import {
  isValidCharacterType,
  isValidColor,
  isValidOutfitId,
  parseClientWsMessage,
  sanitizeDisplayName,
  validateCampaignCode,
  validateLoadoutPatch,
  validatePassword,
  validateUsername,
} from '../shared/validation.ts';
import { GameDatabase } from './db.ts';
import { RoomManager, sendWs } from './rooms.ts';
import { SlidingWindowRateLimiter } from './security.ts';

export interface CreateServerOptions {
  databasePath?: string;
  attachVite?: boolean;
  distDir?: string;
  allowedOrigins?: string[];
  trustProxy?: boolean;
}

interface AuthedRequest extends Request {
  userId?: string;
  bearerToken?: string;
}

interface SocketSession {
  userId: string | null;
  alive: boolean;
  msgLimiter: SlidingWindowRateLimiter;
  chatLimiter: SlidingWindowRateLimiter;
}

export interface RunningGameServer {
  app: express.Express;
  httpServer: http.Server;
  wss: WebSocketServer;
  db: GameDatabase;
  rooms: RoomManager;
  close: () => Promise<void>;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 && token.length <= 256 ? token : null;
}

function isSameHostOrigin(origin: string, req: http.IncomingMessage): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const originHost = parsed.host.toLowerCase();
    const candidates = [req.headers['x-forwarded-host'], req.headers.host]
      .filter((v): v is string => typeof v === 'string' && v.length > 0)
      .flatMap((v) => v.split(',').map((part) => part.trim().toLowerCase()));
    return candidates.includes(originHost);
  } catch {
    return false;
  }
}

export async function createGameServer(options: CreateServerOptions = {}): Promise<RunningGameServer> {
  const dbPath = options.databasePath ?? process.env.DATABASE_PATH ?? './data/wobble-squad.db';
  const db = new GameDatabase(dbPath);
  const rooms = new RoomManager(db);
  const app = express();
  app.disable('x-powered-by');
  if (options.trustProxy) {
    app.set('trust proxy', 1);
  }

  const allowedOrigins = new Set((options.allowedOrigins ?? []).filter(Boolean));
  const authLimiter = new SlidingWindowRateLimiter(30, 60_000);
  const apiLimiter = new SlidingWindowRateLimiter(180, 60_000);

  // Basic security headers (omit X-Frame-Options so iframe preview embeds cleanly)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = req.headers.origin;
    if (origin && allowedOrigins.size > 0 && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  const checkRate = (limiter: SlidingWindowRateLimiter) => (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    if (!limiter.allow(ip)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    next();
  };

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const userId = db.getUserIdByToken(token);
    if (!userId) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    req.userId = userId;
    req.bearerToken = token;
    next();
  };

  // --- Health & Public Static Catalog ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'skybound-chaos',
      storage: db.dbPath === ':memory:' ? 'sqlite-memory' : 'sqlite-local',
      schemaVersion: db.getSchemaVersion(),
      activeRooms: rooms.getActiveRoomCount(),
      connectedPlayers: rooms.getConnectedPlayerCount(),
      playableLevels: PLAYABLE_LEVEL_IDS.length,
      totalCatalogLevels: LEVEL_CATALOG.length,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json({
      worlds: WORLDS,
      levels: LEVEL_CATALOG,
      characters: CHARACTER_TYPES,
      outfits: OUTFITS,
      hairColors: HAIR_COLORS,
      clothingColors: CLOTHING_COLORS,
      achievements: ACHIEVEMENTS,
      economy: ECONOMY,
    });
  });

  // --- Authentication ---
  app.post('/api/auth/guest', checkRate(authLimiter), (req, res) => {
    const rawName = (req.body as Record<string, unknown> | undefined)?.displayName;
    const displayName = rawName !== undefined ? sanitizeDisplayName(rawName) ?? 'Explorer' : 'Explorer';
    const profile = db.createGuestUser(displayName);
    const token = db.createSession(profile.id);
    res.status(201).json({ token, profile });
  });

  app.post('/api/auth/register', checkRate(authLimiter), (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = validateUsername(body.username);
    const password = validatePassword(body.password);
    const displayName = sanitizeDisplayName(body.displayName ?? body.username);
    if (!username) {
      res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (!displayName) {
      res.status(400).json({ error: 'Display name must be 1-20 characters.' });
      return;
    }
    const created = db.registerUser(username, password, displayName);
    if (!created.ok) {
      res.status(409).json({ error: created.error });
      return;
    }
    const token = db.createSession(created.profile.id);
    res.status(201).json({ token, profile: created.profile });
  });

  app.post('/api/auth/login', checkRate(authLimiter), (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = validateUsername(body.username);
    const password = typeof body.password === 'string' ? body.password : null;
    if (!username || !password) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }
    const profile = db.authenticateUser(username, password);
    if (!profile) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    const token = db.createSession(profile.id);
    res.json({ token, profile });
  });

  app.post('/api/auth/link', checkRate(authLimiter), requireAuth, (req: AuthedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = validateUsername(body.username);
    const password = validatePassword(body.password);
    if (!username) {
      res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    const linked = db.linkGuestAccount(req.userId!, username, password);
    if (!linked.ok) {
      res.status(409).json({ error: linked.error });
      return;
    }
    res.json({ profile: linked.profile });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    db.deleteSession(req.bearerToken!);
    res.json({ ok: true });
  });

  // --- Profile & Settings ---
  app.get('/api/auth/me', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const profile = db.getUserProfile(req.userId!);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ profile });
  });

  app.patch('/api/profile', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: { displayName?: string; characterType?: CharacterType; color?: string } = {};
    if (body.displayName !== undefined) {
      const name = sanitizeDisplayName(body.displayName);
      if (!name) {
        res.status(400).json({ error: 'Display name must be 1-20 characters.' });
        return;
      }
      patch.displayName = name;
    }
    if (body.characterType !== undefined) {
      if (!isValidCharacterType(body.characterType)) {
        res.status(400).json({ error: 'Invalid character type.' });
        return;
      }
      if (!db.ownsCharacter(req.userId!, body.characterType)) {
        res.status(400).json({ error: 'Unlock this character before selecting it.' });
        return;
      }
      patch.characterType = body.characterType;
    }
    if (body.color !== undefined) {
      if (!isValidColor(body.color)) {
        res.status(400).json({ error: 'Invalid character color.' });
        return;
      }
      patch.color = body.color.toLowerCase();
    }
    const profile = db.updateProfile(req.userId!, patch);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    rooms.syncMemberProfile(req.userId!);
    res.json({ profile });
  });

  app.patch('/api/settings', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const settings = db.updateSettings(req.userId!, req.body);
    if (!settings) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ settings });
  });

  // --- Cosmetic Outfit Shop (strictly server-validated) ---
  app.post('/api/shop/purchase', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const outfitId = (req.body as Record<string, unknown> | undefined)?.outfitId;
    if (!isValidOutfitId(outfitId)) {
      res.status(400).json({ error: 'Invalid outfit selection.' });
      return;
    }
    const result = db.purchaseOutfit(req.userId!, outfitId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ profile: result.profile });
  });

  app.post('/api/shop/purchase-character', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const characterId = (req.body as Record<string, unknown> | undefined)?.characterId;
    if (!isValidCharacterType(characterId)) {
      res.status(400).json({ error: 'Invalid character selection.' });
      return;
    }
    const result = db.purchaseCharacter(req.userId!, characterId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ profile: result.profile });
  });

  app.post('/api/shop/equip', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const outfitId = (req.body as Record<string, unknown> | undefined)?.outfitId;
    if (!isValidOutfitId(outfitId)) {
      res.status(400).json({ error: 'Invalid outfit selection.' });
      return;
    }
    const result = db.equipOutfit(req.userId!, outfitId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    rooms.syncMemberProfile(req.userId!);
    res.json({ profile: result.profile });
  });

  app.post('/api/shop/equip-loadout', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const parsed = validateLoadoutPatch(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = db.equipLoadout(req.userId!, parsed.patch);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    rooms.syncMemberProfile(req.userId!);
    res.json({ profile: result.profile });
  });

  app.get('/api/transactions', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    const transactions = db.getTransactions(req.userId!, 40);
    res.json({ transactions });
  });

  // --- Campaigns (never expose private campaigns publicly) ---
  app.get('/api/campaigns', checkRate(apiLimiter), requireAuth, (req: AuthedRequest, res) => {
    res.json({ campaigns: db.listUserCampaigns(req.userId!) });
  });

  app.get('/api/campaigns/:code', checkRate(authLimiter), requireAuth, (req: AuthedRequest, res) => {
    const code = validateCampaignCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: 'Invalid campaign code format.' });
      return;
    }
    const loaded = db.getCampaignByCode(code);
    if (!loaded.ok) {
      res.status(404).json({ error: loaded.error });
      return;
    }
    res.json({
      code: loaded.code,
      name: loaded.name,
      isSolo: loaded.isSolo,
      levelId: loaded.save.levelId,
      checkpointIndex: loaded.save.checkpointIndex,
      completedLevels: loaded.save.completedLevels,
      updatedAt: loaded.save.updatedAt,
    });
  });

  // Reject malformed JSON cleanly
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });

  // --- Frontend Serving ---
  if (options.attachVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (options.distDir) {
    const resolvedDist = path.resolve(options.distDir);
    app.use(express.static(resolvedDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // --- Authoritative WebSocket Server ---
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
    verifyClient: (info, done) => {
      if (allowedOrigins.size === 0) {
        done(true);
        return;
      }
      const origin = info.origin;
      if (!origin || allowedOrigins.has(origin) || isSameHostOrigin(origin, info.req)) {
        done(true);
      } else {
        done(false, 403, 'Origin not allowed');
      }
    },
  });

  const sessions = new WeakMap<WebSocket, SocketSession>();

  wss.on('connection', (ws) => {
    const session: SocketSession = {
      userId: null,
      alive: true,
      msgLimiter: new SlidingWindowRateLimiter(110, 1000),
      chatLimiter: new SlidingWindowRateLimiter(8, 10_000),
    };
    sessions.set(ws, session);

    ws.on('error', () => {
      // Prevent unhandled socket errors (e.g. maxPayload exceeded -> ws closes with 1009) from crashing the server
      if (ws.readyState === ws.OPEN || ws.readyState === ws.CONNECTING) {
        try {
          ws.close(1009, 'Protocol error');
        } catch {
          ws.terminate();
        }
      }
    });

    ws.on('pong', () => {
      session.alive = true;
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        sendWs(ws, { type: 'error', code: 'BAD_MESSAGE', message: 'Binary messages are not supported.' });
        return;
      }
      if (!session.msgLimiter.allow('ws')) {
        sendWs(ws, { type: 'error', code: 'RATE_LIMITED', message: 'Slow down—too many messages sent.' });
        return;
      }
      const rawText = typeof data === 'string' ? data : data.toString('utf8');
      if (Buffer.byteLength(rawText, 'utf8') > MAX_WS_PAYLOAD_BYTES) {
        ws.close(1009, 'Message too large');
        return;
      }
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        sendWs(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid JSON message.' });
        return;
      }
      const msg = parseClientWsMessage(parsedJson);
      if (!msg) {
        sendWs(ws, { type: 'error', code: 'INVALID_PAYLOAD', message: 'Message rejected by server validator.' });
        return;
      }

      if (msg.type === 'auth') {
        const uid = db.getUserIdByToken(msg.token);
        if (!uid) {
          sendWs(ws, { type: 'error', code: 'AUTH_INVALID', message: 'Session token is invalid or expired.' });
          return;
        }
        session.userId = uid;
        sendWs(ws, { type: 'auth:ok', playerId: uid });
        return;
      }

      if (!session.userId) {
        sendWs(ws, { type: 'error', code: 'AUTH_REQUIRED', message: 'Authenticate before sending game commands.' });
        return;
      }

      const uid = session.userId;
      switch (msg.type) {
        case 'room:create':
          rooms.createRoom(uid, ws, {
            mode: msg.mode,
            levelId: msg.levelId,
            campaignCode: msg.campaignCode,
            assistMode: msg.assistMode,
          });
          break;
        case 'room:join':
          rooms.joinRoom(uid, ws, msg.roomCode);
          break;
        case 'room:resume_campaign':
          rooms.resumeCampaign(uid, ws, msg.campaignCode, msg.mode);
          break;
        case 'room:leave':
          rooms.leaveRoom(uid, true);
          break;
        case 'room:ready':
          rooms.setReady(uid, msg.ready);
          break;
        case 'room:select_level':
          rooms.selectLevel(uid, ws, msg.levelId, msg.assistMode);
          break;
        case 'room:start':
          rooms.startGame(uid, ws);
          break;
        case 'room:restart_level':
          rooms.restartLevel(uid, ws);
          break;
        case 'input':
          rooms.queueInput(uid, msg.input);
          break;
        case 'ping_world':
          if (!session.chatLimiter.allow('chat')) return;
          rooms.addPing(uid, msg.x, msg.y, msg.z, msg.label ?? 'Look here');
          break;
        case 'quick_chat':
          if (!session.chatLimiter.allow('chat')) return;
          rooms.sendQuickChat(uid, msg.id);
          break;
        case 'emote':
          if (!session.chatLimiter.allow('chat')) return;
          rooms.triggerEmote(uid, msg.emote);
          break;
        case 'latency_ping':
          sendWs(ws, { type: 'latency_pong', clientTime: msg.clientTime, serverTime: Date.now() });
          break;
      }
    });

    ws.on('close', () => {
      if (session.userId) {
        rooms.handleDisconnect(session.userId, ws);
      }
    });
  });

  const heartbeat = setInterval(() => {
    authLimiter.prune();
    apiLimiter.prune();
    for (const ws of wss.clients) {
      const s = sessions.get(ws);
      if (!s) continue;
      if (!s.alive) {
        ws.terminate();
        continue;
      }
      s.alive = false;
      ws.ping();
    }
  }, 25_000);

  const close = async (): Promise<void> => {
    clearInterval(heartbeat);
    rooms.shutdown();
    for (const ws of wss.clients) {
      try {
        ws.terminate();
      } catch {
        // ignore
      }
    }
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    db.close();
  };

  return { app, httpServer, wss, db, rooms, close };
}
