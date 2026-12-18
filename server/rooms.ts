import { WebSocket } from 'ws';
import {
  ECONOMY,
  LEVEL_CATALOG_BY_ID,
  PLAYABLE_LEVEL_IDS,
  getNextLevelEntry,
} from '../shared/catalog.ts';
import { getLevelDef } from '../shared/levels/skyFoundry.ts';
import {
  addPlayerToWorld,
  buildSnapshot,
  createWorldState,
  markPlayerDisconnected,
  stepWorld,
} from '../shared/physics.ts';
import {
  MAX_PLAYERS_PER_ROOM,
  QUICK_CHAT_OPTIONS,
  SAVE_SCHEMA_VERSION,
  SIM_DT,
  SIM_TICK_RATE,
  SNAPSHOT_RATE,
  type CampaignSaveData,
  type CharacterType,
  type CosmeticLoadout,
  type EmoteType,
  type LevelResultsSummary,
  type PlayerInput,
  type QuickChatId,
  type RoomStatePayload,
  type ServerWsMessage,
  type SimEvent,
  type SimWorldState,
} from '../shared/types.ts';
import type { GameDatabase } from './db.ts';
import { generateId, generateInviteCode } from './security.ts';

interface RoomMember {
  userId: string;
  displayName: string;
  characterType: CharacterType;
  color: string;
  outfitId: string;
  loadout: CosmeticLoadout;
  ready: boolean;
  connected: boolean;
  socket: WebSocket | null;
  pendingInputs: PlayerInput[];
  lastInput: PlayerInput | undefined;
}

interface GameRoom {
  roomCode: string;
  campaignCode: string;
  isSolo: boolean;
  phase: 'lobby' | 'playing' | 'results';
  levelId: string;
  assistMode: boolean;
  hostId: string;
  completedLevels: Set<string>;
  members: Map<string, RoomMember>;
  world: SimWorldState | null;
  snapshotCounter: number;
  emptySince: number | null;
}

const SNAPSHOT_STRIDE = Math.max(1, Math.round(SIM_TICK_RATE / SNAPSHOT_RATE));
const EMPTY_ROOM_GRACE_MS = 1000 * 60 * 5; // 5 minutes before unloading idle room (campaign remains in SQLite)
const QUICK_CHAT_BY_ID = new Map(QUICK_CHAT_OPTIONS.map((q) => [q.id, q.label]));

export function sendWs(ws: WebSocket | null, msg: ServerWsMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore transient closed-socket send error
  }
}

export class RoomManager {
  private readonly db: GameDatabase;
  private readonly rooms: Map<string, GameRoom> = new Map();
  private readonly roomByCampaign: Map<string, string> = new Map();
  private readonly roomByUser: Map<string, string> = new Map();
  private readonly loopTimer: ReturnType<typeof setInterval>;

  constructor(db: GameDatabase) {
    this.db = db;
    this.loopTimer = setInterval(() => this.tickAll(), Math.round(1000 / SIM_TICK_RATE));
  }

  public getActiveRoomCount(): number {
    return this.rooms.size;
  }

  public getConnectedPlayerCount(): number {
    let total = 0;
    for (const r of this.rooms.values()) {
      for (const m of r.members.values()) {
        if (m.connected) total += 1;
      }
    }
    return total;
  }

  public shutdown(): void {
    clearInterval(this.loopTimer);
    for (const room of this.rooms.values()) {
      this.persistRoom(room);
      this.broadcast(room, { type: 'room:closed', reason: 'Server is restarting. Your last checkpoint has been saved.' });
    }
    this.rooms.clear();
    this.roomByCampaign.clear();
    this.roomByUser.clear();
  }

  public syncMemberProfile(userId: string): void {
    const code = this.roomByUser.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;
    const member = room.members.get(userId);
    const profile = this.db.getUserProfile(userId);
    if (!member || !profile) return;
    member.displayName = profile.displayName;
    member.characterType = profile.characterType;
    member.color = profile.color;
    member.outfitId = profile.equippedOutfit;
    member.loadout = { ...profile.equippedLoadout };
    if (room.world?.players[userId]) {
      const sp = room.world.players[userId];
      sp.displayName = profile.displayName;
      sp.characterType = profile.characterType;
      sp.color = profile.color;
      sp.outfitId = profile.equippedOutfit;
      sp.loadout = { ...profile.equippedLoadout };
    }
    this.broadcastRoomState(room);
    if (room.world && room.phase === 'playing') {
      this.broadcast(room, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
    }
  }

  private allocateRoomCode(): string {
    let code = generateInviteCode(6);
    while (this.rooms.has(code)) {
      code = generateInviteCode(6);
    }
    return code;
  }

  private buildRoomPayload(room: GameRoom): RoomStatePayload {
    return {
      roomCode: room.roomCode,
      campaignCode: room.campaignCode,
      isSolo: room.isSolo,
      phase: room.phase,
      levelId: room.levelId,
      checkpointIndex: room.world?.currentCheckpointIndex ?? 0,
      assistMode: room.assistMode,
      hostId: room.hostId,
      maxPlayers: room.isSolo ? 1 : MAX_PLAYERS_PER_ROOM,
      players: Array.from(room.members.values()).map((m) => ({
        id: m.userId,
        displayName: m.displayName,
        characterType: m.characterType,
        color: m.color,
        outfitId: m.outfitId,
        loadout: { ...m.loadout },
        ready: m.ready,
        isHost: m.userId === room.hostId,
        connected: m.connected,
      })),
    };
  }

  private broadcast(room: GameRoom, msg: ServerWsMessage): void {
    for (const m of room.members.values()) {
      if (m.connected) sendWs(m.socket, msg);
    }
  }

  private broadcastRoomState(room: GameRoom): void {
    this.broadcast(room, { type: 'room:state', room: this.buildRoomPayload(room) });
  }

  public createRoom(
    userId: string,
    socket: WebSocket,
    opts: { mode: 'solo' | 'private'; levelId: string; campaignCode?: string; assistMode?: boolean },
  ): void {
    const profile = this.db.getUserProfile(userId);
    if (!profile) {
      sendWs(socket, { type: 'error', code: 'AUTH_REQUIRED', message: 'Profile not found.' });
      return;
    }
    const level = getLevelDef(opts.levelId);
    if (!level) {
      sendWs(socket, { type: 'error', code: 'LEVEL_UNAVAILABLE', message: 'That level is not playable yet.' });
      return;
    }

    this.leaveRoom(userId, true);

    const isSolo = opts.mode === 'solo';
    let campaignCode = opts.campaignCode;
    let save: CampaignSaveData;
    if (campaignCode) {
      const loaded = this.db.getCampaignByCode(campaignCode);
      if (!loaded.ok) {
        sendWs(socket, { type: 'error', code: 'CAMPAIGN_NOT_FOUND', message: loaded.error });
        return;
      }
      save = loaded.save;
    } else {
      const created = this.db.createCampaign(userId, level.id, isSolo, Boolean(opts.assistMode));
      campaignCode = created.code;
      save = created.save;
    }
    this.db.addCampaignMember(campaignCode, userId);

    const roomCode = this.allocateRoomCode();
    const room: GameRoom = {
      roomCode,
      campaignCode,
      isSolo,
      phase: isSolo ? 'playing' : 'lobby',
      levelId: opts.campaignCode ? save.levelId : level.id,
      assistMode: opts.assistMode ?? save.assistMode,
      hostId: userId,
      completedLevels: new Set(save.completedLevels),
      members: new Map(),
      world: null,
      snapshotCounter: 0,
      emptySince: null,
    };
    const member: RoomMember = {
      userId,
      displayName: profile.displayName,
      characterType: profile.characterType,
      color: profile.color,
      outfitId: profile.equippedOutfit,
      loadout: { ...profile.equippedLoadout },
      ready: true,
      connected: true,
      socket,
      pendingInputs: [],
      lastInput: undefined,
    };
    room.members.set(userId, member);
    this.rooms.set(roomCode, room);
    this.roomByCampaign.set(campaignCode, roomCode);
    this.roomByUser.set(userId, roomCode);

    if (isSolo) {
      this.startWorld(room, save.checkpointIndex, save.reachedCheckpoints, save.collectedCaches, save.seatedLogs, save.solvedPuzzles, save.brokenWalls);
    }
    this.broadcastRoomState(room);
    if (room.world) {
      sendWs(socket, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
    }
  }

  public joinRoom(userId: string, socket: WebSocket, roomCode: string): void {
    const profile = this.db.getUserProfile(userId);
    if (!profile) {
      sendWs(socket, { type: 'error', code: 'AUTH_REQUIRED', message: 'Profile not found.' });
      return;
    }
    const room = this.rooms.get(roomCode);
    if (!room) {
      sendWs(socket, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'Private room code not found.' });
      return;
    }
    if (room.isSolo && !room.members.has(userId)) {
      sendWs(socket, { type: 'error', code: 'ROOM_PRIVATE', message: 'This is a solo session.' });
      return;
    }

    const existingMember = room.members.get(userId);
    const maxPlayers = room.isSolo ? 1 : MAX_PLAYERS_PER_ROOM;
    const activeCount = Array.from(room.members.values()).filter((m) => m.connected).length;
    if (!existingMember && (room.members.size >= maxPlayers || activeCount >= maxPlayers)) {
      sendWs(socket, { type: 'error', code: 'ROOM_FULL', message: 'This room is already full (4/4 players).' });
      return;
    }

    const prevRoomCode = this.roomByUser.get(userId);
    if (prevRoomCode && prevRoomCode !== roomCode) {
      this.leaveRoom(userId, true);
    }

    room.emptySince = null;
    if (existingMember) {
      existingMember.connected = true;
      existingMember.socket = socket;
      existingMember.displayName = profile.displayName;
      existingMember.characterType = profile.characterType;
      existingMember.color = profile.color;
      existingMember.outfitId = profile.equippedOutfit;
      existingMember.loadout = { ...profile.equippedLoadout };
      existingMember.pendingInputs = [];
    } else {
      room.members.set(userId, {
        userId,
        displayName: profile.displayName,
        characterType: profile.characterType,
        color: profile.color,
        outfitId: profile.equippedOutfit,
        loadout: { ...profile.equippedLoadout },
        ready: false,
        connected: true,
        socket,
        pendingInputs: [],
        lastInput: undefined,
      });
    }
    this.db.addCampaignMember(room.campaignCode, userId);
    this.roomByUser.set(userId, roomCode);

    // Ensure host is a connected player
    const host = room.members.get(room.hostId);
    if (!host || !host.connected) {
      room.hostId = userId;
    }

    if (room.world) {
      const level = getLevelDef(room.levelId);
      if (level) {
        addPlayerToWorld(room.world, level, {
          id: userId,
          displayName: profile.displayName,
          characterType: profile.characterType,
          color: profile.color,
          outfitId: profile.equippedOutfit,
          loadout: { ...profile.equippedLoadout },
        });
      }
    }

    this.broadcastRoomState(room);
    if (room.world) {
      sendWs(socket, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
    }
  }

  public resumeCampaign(userId: string, socket: WebSocket, campaignCode: string, mode: 'solo' | 'private'): void {
    const activeRoomCode = this.roomByCampaign.get(campaignCode);
    if (activeRoomCode && this.rooms.has(activeRoomCode)) {
      this.joinRoom(userId, socket, activeRoomCode);
      return;
    }
    const loaded = this.db.getCampaignByCode(campaignCode);
    if (!loaded.ok) {
      sendWs(socket, { type: 'error', code: 'CAMPAIGN_NOT_FOUND', message: loaded.error });
      return;
    }
    this.createRoom(userId, socket, {
      mode,
      levelId: loaded.save.levelId,
      campaignCode,
      assistMode: loaded.save.assistMode,
    });
  }

  public handleDisconnect(userId: string, socket: WebSocket): void {
    const code = this.roomByUser.get(userId);
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;
    const member = room.members.get(userId);
    if (!member || member.socket !== socket) return;

    member.connected = false;
    member.socket = null;
    member.pendingInputs = [];
    member.lastInput = undefined;

    if (room.world) {
      const events: SimEvent[] = [];
      markPlayerDisconnected(room.world, userId, events, getLevelDef(room.levelId) ?? undefined);
      if (events.length > 0) this.broadcast(room, { type: 'events', events });
    }

    // Migrate host cleanly if original host disconnected
    if (room.hostId === userId) {
      const nextHost = Array.from(room.members.values()).find((m) => m.connected);
      if (nextHost) {
        room.hostId = nextHost.userId;
      }
    }

    const anyConnected = Array.from(room.members.values()).some((m) => m.connected);
    if (!anyConnected) {
      this.persistRoom(room);
      room.emptySince = Date.now();
    } else {
      this.broadcastRoomState(room);
    }
  }

  public leaveRoom(userId: string, explicitLeave = true): void {
    const code = this.roomByUser.get(userId);
    if (!code) return;
    this.roomByUser.delete(userId);
    const room = this.rooms.get(code);
    if (!room) return;
    const member = room.members.get(userId);
    if (member && room.world) {
      const events: SimEvent[] = [];
      markPlayerDisconnected(room.world, userId, events, getLevelDef(room.levelId) ?? undefined);
      if (explicitLeave) {
        delete room.world.players[userId];
      }
      if (events.length > 0) this.broadcast(room, { type: 'events', events });
    }
    if (explicitLeave) {
      room.members.delete(userId);
    } else if (member) {
      member.connected = false;
      member.socket = null;
    }

    if (room.hostId === userId) {
      const nextHost = Array.from(room.members.values()).find((m) => m.connected);
      if (nextHost) room.hostId = nextHost.userId;
    }

    const anyConnected = Array.from(room.members.values()).some((m) => m.connected);
    if (!anyConnected) {
      this.persistRoom(room);
      if (room.members.size === 0 || room.isSolo) {
        this.disposeRoom(room);
      } else {
        room.emptySince = Date.now();
      }
    } else {
      this.broadcastRoomState(room);
    }
  }

  public setReady(userId: string, ready: boolean): void {
    const room = this.getRoomForUser(userId);
    if (!room) return;
    const member = room.members.get(userId);
    if (!member) return;
    member.ready = ready;
    this.broadcastRoomState(room);
  }

  public selectLevel(userId: string, socket: WebSocket, levelId: string, assistMode?: boolean): void {
    const room = this.getRoomForUser(userId);
    if (!room) return;
    if (room.hostId !== userId) {
      sendWs(socket, { type: 'error', code: 'NOT_HOST', message: 'Only the party leader can change the level.' });
      return;
    }
    if (!getLevelDef(levelId)) {
      sendWs(socket, { type: 'error', code: 'LEVEL_UNAVAILABLE', message: 'That level is not playable yet.' });
      return;
    }
    room.levelId = levelId;
    if (typeof assistMode === 'boolean') room.assistMode = assistMode;
    if (room.phase === 'results') {
      room.phase = 'lobby';
      room.world = null;
    }
    this.broadcastRoomState(room);
  }

  public startGame(userId: string, socket: WebSocket): void {
    const room = this.getRoomForUser(userId);
    if (!room) return;
    if (room.hostId !== userId) {
      sendWs(socket, { type: 'error', code: 'NOT_HOST', message: 'Only the party leader can start the session.' });
      return;
    }
    if (room.phase === 'playing' && room.world) return;
    const loaded = this.db.getCampaignByCode(room.campaignCode);
    const sameLevel = loaded.ok && loaded.save.levelId === room.levelId;
    this.startWorld(
      room,
      sameLevel ? loaded.save.checkpointIndex : 0,
      sameLevel ? loaded.save.reachedCheckpoints : [],
      sameLevel ? loaded.save.collectedCaches : [],
      sameLevel ? loaded.save.seatedLogs : undefined,
      sameLevel ? loaded.save.solvedPuzzles : undefined,
      sameLevel ? loaded.save.brokenWalls : undefined,
    );
    room.phase = 'playing';
    this.broadcastRoomState(room);
    if (room.world) {
      this.broadcast(room, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
    }
  }

  public restartLevel(userId: string, socket: WebSocket): void {
    const room = this.getRoomForUser(userId);
    if (!room) return;
    if (room.hostId !== userId) {
      sendWs(socket, { type: 'error', code: 'NOT_HOST', message: 'Only the party leader can restart the level.' });
      return;
    }
    this.startWorld(room, 0, [], [], {}, [], []);
    room.phase = 'playing';
    this.persistRoom(room);
    this.broadcastRoomState(room);
    if (room.world) {
      this.broadcast(room, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
    }
  }

  private startWorld(
    room: GameRoom,
    checkpointIndex: number,
    reachedCheckpoints: number[],
    collectedCaches: string[],
    seatedLogs?: Record<string, string>,
    solvedPuzzles?: string[],
    brokenWalls?: string[],
  ): void {
    const level = getLevelDef(room.levelId);
    if (!level) return;
    const world = createWorldState(level, {
      assistMode: room.assistMode,
      checkpointIndex,
      reachedCheckpoints,
      collectedCaches,
      seatedLogs,
      solvedPuzzles,
      brokenWalls,
    });
    for (const m of room.members.values()) {
      const p = addPlayerToWorld(world, level, {
        id: m.userId,
        displayName: m.displayName,
        characterType: m.characterType,
        color: m.color,
        outfitId: m.outfitId,
        loadout: { ...m.loadout },
      });
      p.connected = m.connected;
    }
    room.world = world;
    room.snapshotCounter = 0;
  }

  public queueInput(userId: string, input: PlayerInput): void {
    const room = this.getRoomForUser(userId);
    if (!room || room.phase !== 'playing') return;
    const member = room.members.get(userId);
    if (!member) return;
    if (member.lastInput && input.seq <= member.lastInput.seq) return;
    if (member.pendingInputs.length > 16) {
      member.pendingInputs.shift();
    }
    member.pendingInputs.push(input);
  }

  public addPing(userId: string, x: number, y: number, z: number, label: string): void {
    const room = this.getRoomForUser(userId);
    if (!room || !room.world) return;
    const member = room.members.get(userId);
    if (!member) return;
    room.world.pings = room.world.pings.filter((p) => p.playerId !== userId);
    room.world.pings.push({
      id: generateId('png'),
      playerId: userId,
      displayName: member.displayName,
      color: member.color,
      x,
      y,
      z,
      label,
      ttl: 5.5,
    });
  }

  public sendQuickChat(userId: string, id: QuickChatId): void {
    const room = this.getRoomForUser(userId);
    if (!room) return;
    const member = room.members.get(userId);
    if (!member) return;
    const label = QUICK_CHAT_BY_ID.get(id);
    if (!label) return;
    this.broadcast(room, {
      type: 'quick_chat',
      playerId: userId,
      displayName: member.displayName,
      color: member.color,
      id,
      label,
      timestamp: Date.now(),
    });
  }

  public triggerEmote(userId: string, emote: EmoteType): void {
    const room = this.getRoomForUser(userId);
    if (!room || !room.world) return;
    const sp = room.world.players[userId];
    if (!sp) return;
    sp.emote = emote;
    sp.emoteTimer = 2.6;
  }

  private getRoomForUser(userId: string): GameRoom | null {
    const code = this.roomByUser.get(userId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private persistRoom(room: GameRoom): void {
    const world = room.world;
    const totalFalls = world ? Object.values(world.players).reduce((sum, p) => sum + p.falls, 0) : 0;
    const seatedLogs: Record<string, string> = {};
    const solvedPuzzles: string[] = [];
    const brokenWalls: string[] = [];
    if (world) {
      for (const l of Object.values(world.logs)) {
        if (l.seatedSlotId) seatedLogs[l.id] = l.seatedSlotId;
      }
      for (const sq of Object.values(world.sequences)) {
        if (sq.solved) solvedPuzzles.push(sq.id);
      }
      for (const m of Object.values(world.mirrors)) {
        if (m.solved) solvedPuzzles.push(m.id);
      }
      for (const bw of Object.values(world.breakableWalls)) {
        if (bw.broken) brokenWalls.push(bw.id);
      }
    }
    const save: CampaignSaveData = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      levelId: room.levelId,
      checkpointIndex: world?.currentCheckpointIndex ?? 0,
      reachedCheckpoints: world ? [...world.reachedCheckpoints] : [],
      collectedCaches: world ? [...world.collectedCaches] : [],
      completedLevels: Array.from(room.completedLevels),
      seatedLogs,
      solvedPuzzles,
      brokenWalls,
      assistMode: room.assistMode,
      totalFalls,
      elapsedSeconds: world?.elapsedSeconds ?? 0,
      updatedAt: new Date().toISOString(),
    };
    try {
      this.db.saveCampaign(room.campaignCode, save);
    } catch {
      // Avoid crashing simulation loop on transient disk errors
    }
  }

  private disposeRoom(room: GameRoom): void {
    for (const uid of room.members.keys()) {
      if (this.roomByUser.get(uid) === room.roomCode) {
        this.roomByUser.delete(uid);
      }
    }
    this.roomByCampaign.delete(room.campaignCode);
    this.rooms.delete(room.roomCode);
  }

  private tickAll(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.emptySince !== null && now - room.emptySince >= EMPTY_ROOM_GRACE_MS) {
        this.persistRoom(room);
        this.disposeRoom(room);
        continue;
      }
      if (room.phase !== 'playing' || !room.world) continue;
      const level = getLevelDef(room.levelId);
      if (!level) continue;

      const inputs: Record<string, PlayerInput | undefined> = {};
      for (const m of room.members.values()) {
        if (!m.connected) continue;
        if (m.pendingInputs.length > 0) {
          const next = m.pendingInputs.shift()!;
          m.lastInput = next;
          inputs[m.userId] = next;
        } else if (m.lastInput) {
          // Hold directional/button state between packets, never re-fire one-shot edge triggers!
          inputs[m.userId] = {
            ...m.lastInput,
            jumpPressed: false,
            interactPressed: false,
            rotatePressed: false,
            throwPressed: false,
          };
        }
      }

      const events = stepWorld(room.world, level, inputs, SIM_DT);
      if (events.length > 0) {
        this.handleSimEvents(room, events);
        this.broadcast(room, { type: 'events', events });
      }

      room.snapshotCounter += 1;
      const urgent = events.some(
        (e) =>
          e.type === 'checkpoint' ||
          e.type === 'level_complete' ||
          e.type === 'log_placed' ||
          e.type === 'log_bridge_complete' ||
          e.type === 'log_reset' ||
          e.type === 'sequence_step' ||
          e.type === 'sequence_reset' ||
          e.type === 'sequence_replay' ||
          e.type === 'sequence_solved' ||
          e.type === 'mirror_solved' ||
          e.type === 'wall_broken' ||
          e.type === 'wall_reset' ||
          e.type === 'throw',
      );
      if (room.snapshotCounter >= SNAPSHOT_STRIDE || urgent) {
        room.snapshotCounter = 0;
        this.broadcast(room, { type: 'snapshot', snapshot: buildSnapshot(room.world) });
      }
    }
  }

  private handleSimEvents(room: GameRoom, events: SimEvent[]): void {
    const world = room.world;
    const level = getLevelDef(room.levelId);
    if (!world || !level) return;

    for (const ev of events) {
      if (ev.type === 'checkpoint') {
        this.persistRoom(room);
        for (const m of room.members.values()) {
          if (!m.connected) continue;
          const rewardKey = `cp:${room.levelId}:${ev.index}`;
          const res = this.db.grantRewardIdempotent(
            m.userId,
            rewardKey,
            ECONOMY.checkpointReward,
            `Checkpoint ${ev.index} (${level.code})`,
          );
          if (res.granted) {
            sendWs(m.socket, {
              type: 'reward',
              reward: {
                amount: ECONOMY.checkpointReward,
                reason: `Checkpoint ${ev.index}/${level.checkpoints.length} reached`,
                newBalance: res.newBalance,
              },
            });
          }
          const ach = this.db.unlockAchievement(m.userId, 'first_checkpoint');
          if (ach.unlocked) {
            sendWs(m.socket, {
              type: 'reward',
              reward: {
                amount: ach.bonusCoins,
                reason: 'Achievement: Lantern Lit',
                newBalance: ach.newBalance,
                achievementId: 'first_checkpoint',
              },
            });
          }
          this.sendProfileSync(m);
        }
        this.broadcastRoomState(room);
      } else if (ev.type === 'log_bridge_complete') {
        this.persistRoom(room);
        for (const m of room.members.values()) {
          if (!m.connected) continue;
          const ach = this.db.unlockAchievement(m.userId, 'bridge_builder');
          if (ach.unlocked) {
            sendWs(m.socket, {
              type: 'reward',
              reward: {
                amount: ach.bonusCoins,
                reason: 'Achievement: Logwright',
                newBalance: ach.newBalance,
                achievementId: 'bridge_builder',
              },
            });
          }
          this.sendProfileSync(m);
        }
      } else if (ev.type === 'sequence_solved' || ev.type === 'mirror_solved') {
        this.persistRoom(room);
        for (const m of room.members.values()) {
          if (!m.connected) continue;
          const ach = this.db.unlockAchievement(m.userId, 'mind_master');
          if (ach.unlocked) {
            sendWs(m.socket, {
              type: 'reward',
              reward: {
                amount: ach.bonusCoins,
                reason: 'Achievement: Riddle Solver',
                newBalance: ach.newBalance,
                achievementId: 'mind_master',
              },
            });
          }
          this.sendProfileSync(m);
        }
      } else if (ev.type === 'wall_broken') {
        this.persistRoom(room);
      } else if (ev.type === 'coin_cache') {
        this.persistRoom(room);
        for (const m of room.members.values()) {
          if (!m.connected) continue;
          const rewardKey = `cache:${room.levelId}:${ev.cacheId}`;
          const res = this.db.grantRewardIdempotent(m.userId, rewardKey, ev.coins, `Hidden Cache: ${ev.label}`);
          if (res.granted) {
            sendWs(m.socket, {
              type: 'reward',
              reward: { amount: ev.coins, reason: ev.label, newBalance: res.newBalance },
            });
          }
          const ach = this.db.unlockAchievement(m.userId, 'treasure_hunter');
          if (ach.unlocked) {
            sendWs(m.socket, {
              type: 'reward',
              reward: {
                amount: ach.bonusCoins,
                reason: 'Achievement: Hidden Vault',
                newBalance: ach.newBalance,
                achievementId: 'treasure_hunter',
              },
            });
          }
          this.sendProfileSync(m);
        }
      } else if (ev.type === 'level_complete') {
        room.phase = 'results';
        room.completedLevels.add(room.levelId);
        this.persistRoom(room);

        const next = getNextLevelEntry(room.levelId);
        const catalogEntry = LEVEL_CATALOG_BY_ID[room.levelId];
        const connectedCount = Array.from(room.members.values()).filter((m) => m.connected).length;

        for (const m of room.members.values()) {
          if (!m.connected) continue;
          const sp = world.players[m.userId];
          const participated =
            Boolean(sp) &&
            (sp.activeTicks >= ECONOMY.minActiveTicksForCompletion ||
              sp.distanceMoved >= ECONOMY.minDistanceForCompletion ||
              room.isSolo);

          const rec = this.db.recordLevelCompletion(
            m.userId,
            room.levelId,
            ev.completionTime,
            sp?.falls ?? 0,
            ev.optionalCaches > 0,
          );

          let coinsEarned = 0;
          if (participated) {
            const comp = this.db.grantRewardIdempotent(
              m.userId,
              `complete:${room.levelId}`,
              ECONOMY.firstCompletionReward,
              `Completed ${level.code} ${level.name}`,
            );
            if (comp.granted) coinsEarned += ECONOMY.firstCompletionReward;

            const a1 = this.db.unlockAchievement(m.userId, 'first_clear');
            if (a1.unlocked) coinsEarned += a1.bonusCoins;
            if ((sp?.falls ?? 0) === 0) {
              const a2 = this.db.unlockAchievement(m.userId, 'steady_feet');
              if (a2.unlocked) coinsEarned += a2.bonusCoins;
            }
            if (!room.isSolo && connectedCount >= 2) {
              const a3 = this.db.unlockAchievement(m.userId, 'team_spirit');
              if (a3.unlocked) coinsEarned += a3.bonusCoins;
            }
            if (room.levelId === 'w1-l3') {
              const a4 = this.db.unlockAchievement(m.userId, 'crate_wrangler');
              if (a4.unlocked) coinsEarned += a4.bonusCoins;
            }
            const updated = this.db.getUserProfile(m.userId);
            if (updated && PLAYABLE_LEVEL_IDS.every((pid) => Boolean(updated.records[pid]))) {
              const a5 = this.db.unlockAchievement(m.userId, 'sky_slice_master');
              if (a5.unlocked) coinsEarned += a5.bonusCoins;
            }
          }

          this.sendProfileSync(m);
          const summary: LevelResultsSummary = {
            levelId: room.levelId,
            levelName: catalogEntry?.name ?? level.name,
            completionTime: ev.completionTime,
            falls: sp?.falls ?? 0,
            checkpointsReached: world.reachedCheckpoints.length,
            totalCheckpoints: level.checkpoints.length,
            optionalCachesFound: ev.optionalCaches,
            totalOptionalCaches: ev.totalCaches,
            isPersonalBest: rec.isPersonalBest,
            bestTimeSeconds: rec.bestTimeSeconds,
            coinsEarned,
            nextLevelId: next?.id ?? null,
            nextLevelPlayable: Boolean(next?.playable),
            afkSkippedReward: !participated,
          };
          sendWs(m.socket, { type: 'results', results: summary });
        }
        this.broadcastRoomState(room);
      }
    }
  }

  private sendProfileSync(member: RoomMember): void {
    const profile = this.db.getUserProfile(member.userId);
    if (!profile) return;
    sendWs(member.socket, {
      type: 'profile:sync',
      coins: profile.coins,
      unlockedLevels: profile.unlockedLevels,
      achievements: profile.achievements,
    });
  }
}
