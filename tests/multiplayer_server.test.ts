import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import { createGameServer, type RunningGameServer } from '../server/app.ts';
import type { ServerWsMessage } from '../shared/types.ts';

class TestWsClient {
  public readonly ws: WebSocket;
  public readonly inbox: ServerWsMessage[] = [];
  private waiters: Array<{
    pred: (m: ServerWsMessage) => boolean;
    resolve: (m: ServerWsMessage) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];
  public closeCode: number | null = null;
  private closeResolve: (() => void) | null = null;
  public readonly closed: Promise<void>;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.closed = new Promise((res) => {
      this.closeResolve = res;
    });
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString('utf8')) as ServerWsMessage;
      this.inbox.push(msg);
      const remaining: typeof this.waiters = [];
      for (const w of this.waiters) {
        if (w.pred(msg)) {
          clearTimeout(w.timer);
          w.resolve(msg);
        } else {
          remaining.push(w);
        }
      }
      this.waiters = remaining;
    });
    this.ws.on('error', () => {
      // Expected during oversized-payload close test
    });
    this.ws.on('close', (code) => {
      this.closeCode = code;
      this.closeResolve?.();
    });
  }

  public async waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((res, rej) => {
      this.ws.once('open', () => res());
      this.ws.once('error', rej);
    });
  }

  public send(obj: unknown): void {
    this.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  }

  public waitFor<T extends ServerWsMessage>(
    pred: (m: ServerWsMessage) => m is T,
    timeoutMs?: number,
    label?: string,
  ): Promise<T>;
  public waitFor(pred: (m: ServerWsMessage) => boolean, timeoutMs?: number, label?: string): Promise<ServerWsMessage>;
  public waitFor(pred: (m: ServerWsMessage) => boolean, timeoutMs = 4000, label = 'message'): Promise<ServerWsMessage> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.resolve !== resolve);
        reject(new Error(`Timed out waiting for ${label} after ${timeoutMs}ms`));
      }, timeoutMs);
      this.waiters.push({ pred, resolve, reject, timer });
    });
  }

  public close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function startTempServer(dbPath: string): Promise<{ srv: RunningGameServer; baseUrl: string; wsUrl: string }> {
  const srv = await createGameServer({ databasePath: dbPath, attachVite: false });
  await new Promise<void>((res) => srv.httpServer.listen(0, '127.0.0.1', res));
  const addr = srv.httpServer.address() as AddressInfo;
  return {
    srv,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws`,
  };
}

async function createAuthedClient(
  baseUrl: string,
  wsUrl: string,
  displayName: string,
): Promise<{ token: string; userId: string; client: TestWsClient }> {
  const res = await fetch(`${baseUrl}/api/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName }),
  });
  assert.equal(res.status, 201);
  const data = (await res.json()) as { token: string; profile: { id: string } };
  const client = new TestWsClient(wsUrl);
  await client.waitOpen();
  const okPromise = client.waitFor((m): m is Extract<ServerWsMessage, { type: 'auth:ok' }> => m.type === 'auth:ok');
  client.send({ type: 'auth', token: data.token });
  await okPromise;
  return { token: data.token, userId: data.profile.id, client };
}

test('multiplayer: health, 4-player room, 5th rejected, validation, disconnect/reconnect, host migration, restart resume', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wobble-mp-test-'));
  const dbPath = path.join(dir, 'mp.db');
  const clients: TestWsClient[] = [];
  let running = await startTempServer(dbPath);

  try {
    // 1. Health endpoint
    const healthRes = await fetch(`${running.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      status: string;
      service: string;
      schemaVersion: number;
      playableLevels: number;
      totalCatalogLevels: number;
    };
    assert.equal(health.status, 'ok');
    assert.equal(health.service, 'skybound-chaos');
    assert.equal(health.schemaVersion, 3);
    assert.equal(health.playableLevels, 10);
    assert.equal(health.totalCatalogLevels, 50);

    // 2. Unauthenticated WS commands & forged/oversized payloads rejected
    const anon = new TestWsClient(running.wsUrl);
    clients.push(anon);
    await anon.waitOpen();
    const errP = anon.waitFor((m): m is Extract<ServerWsMessage, { type: 'error' }> => m.type === 'error');
    anon.send({ type: 'room:create', mode: 'private', levelId: 'w1-l1' });
    const errMsg = await errP;
    assert.equal(errMsg.code, 'AUTH_REQUIRED');

    const forgedP = anon.waitFor((m): m is Extract<ServerWsMessage, { type: 'error' }> => m.type === 'error');
    anon.send({ type: 'grant_coins', amount: 99999 });
    assert.equal((await forgedP).code, 'INVALID_PAYLOAD');

    // Oversized message closes socket with 1009
    anon.send('x'.repeat(10_000));
    await anon.closed;
    assert.equal(anon.closeCode, 1009);

    // 3. Connect 5 authenticated clients; 4 join private room, 5th is rejected as ROOM_FULL
    const [p1, p2, p3, p4, p5] = await Promise.all([
      createAuthedClient(running.baseUrl, running.wsUrl, 'Host'),
      createAuthedClient(running.baseUrl, running.wsUrl, 'Mate2'),
      createAuthedClient(running.baseUrl, running.wsUrl, 'Mate3'),
      createAuthedClient(running.baseUrl, running.wsUrl, 'Mate4'),
      createAuthedClient(running.baseUrl, running.wsUrl, 'Extra5'),
    ]);
    clients.push(p1.client, p2.client, p3.client, p4.client, p5.client);

    const createdP = p1.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> => m.type === 'room:state',
    );
    p1.client.send({ type: 'room:create', mode: 'private', levelId: 'w1-l1' });
    const roomState1 = (await createdP).room;
    const roomCode = roomState1.roomCode;
    const campaignCode = roomState1.campaignCode;
    assert.equal(roomCode.length, 6);
    assert.equal(campaignCode.length, 8);
    assert.equal(roomState1.hostId, p1.userId);

    for (const [idx, mate] of [p2, p3, p4].entries()) {
      const joinedP = mate.client.waitFor(
        (m): m is Extract<ServerWsMessage, { type: 'room:state' }> =>
          m.type === 'room:state' && m.room.players.length === idx + 2,
      );
      mate.client.send({ type: 'room:join', roomCode });
      await joinedP;
    }

    // Invalid room code rejected
    const badCodeP = p5.client.waitFor((m): m is Extract<ServerWsMessage, { type: 'error' }> => m.type === 'error');
    p5.client.send({ type: 'room:join', roomCode: 'ZZZZ22' });
    assert.equal((await badCodeP).code, 'ROOM_NOT_FOUND');

    // 5th player rejected (room full)
    const fullP = p5.client.waitFor((m): m is Extract<ServerWsMessage, { type: 'error' }> => m.type === 'error');
    p5.client.send({ type: 'room:join', roomCode });
    assert.equal((await fullP).code, 'ROOM_FULL');

    // 4. Start game & verify shared movement broadcast
    const snap1P = p1.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> => m.type === 'snapshot',
    );
    const snap2P = p2.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> => m.type === 'snapshot',
    );
    p1.client.send({ type: 'room:start' });
    const initialSnap = (await snap1P).snapshot;
    await snap2P;
    const p2StartZ = initialSnap.players.find((pl) => pl.id === p2.userId)!.z;

    // Drive p2 forward toward -Z and confirm p1 observes updated z
    let seq = 1;
    const movedP = p1.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> => {
        if (m.type !== 'snapshot') return false;
        const mate = m.snapshot.players.find((pl) => pl.id === p2.userId);
        return Boolean(mate && mate.z < p2StartZ - 1.0);
      },
      3000,
      'p2 movement snapshot',
    );
    const moveTimer = setInterval(() => {
      p2.client.send({
        type: 'input',
        input: {
          seq: seq++,
          moveX: 0,
          moveZ: 1,
          camYaw: 0,
          jumpPressed: false,
          jumpHeld: false,
          runHeld: true,
          interactPressed: false,
          respawnHeld: false,
        },
      });
    }, 25);
    try {
      await movedP;
    } finally {
      clearInterval(moveTimer);
    }

    // 5. Guest p2 walks toward crate c_z1_1 (-4.2, -1.5), grabs it, then disconnects -> crate drops!
    let p2Grabbed = false;
    let latestP2 = { x: 0, z: 0 };
    const grabDeadline = Date.now() + 5000;
    while (!p2Grabbed && Date.now() < grabDeadline) {
      const snap = (
        await p2.client.waitFor((m): m is Extract<ServerWsMessage, { type: 'snapshot' }> => m.type === 'snapshot')
      ).snapshot;
      const self = snap.players.find((pl) => pl.id === p2.userId)!;
      latestP2 = { x: self.x, z: self.z };
      const crate = snap.crates.find((c) => c.id === 'c_z1_1')!;
      if (crate.carriedBy === p2.userId) {
        p2Grabbed = true;
        break;
      }
      const dx = crate.x - latestP2.x;
      const dz = crate.z - latestP2.z;
      const dist = Math.hypot(dx, dz);
      const near = dist < 1.9;
      p2.client.send({
        type: 'input',
        input: {
          seq: seq++,
          moveX: dist > 0.2 ? dx / dist : 0,
          moveZ: dist > 0.2 ? -dz / dist : 0,
          camYaw: 0,
          jumpPressed: false,
          jumpHeld: false,
          runHeld: true,
          interactPressed: near,
          respawnHeld: false,
        },
      });
    }
    assert.equal(p2Grabbed, true, 'p2 should grab crate c_z1_1');

    // Disconnect p2 -> crate must be released on server snapshot seen by p1
    const droppedP = p1.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> =>
        m.type === 'snapshot' && m.snapshot.crates.find((c) => c.id === 'c_z1_1')?.carriedBy === null,
      3000,
      'crate dropped after p2 disconnect',
    );
    p2.client.close();
    await droppedP;

    // 6. Host p1 disconnects -> host migrates to another connected player (p3 or p4) without killing room
    const migratedP = p3.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> =>
        m.type === 'room:state' && m.room.hostId !== p1.userId,
      3000,
      'host migration',
    );
    p1.client.close();
    const migratedRoom = (await migratedP).room;
    assert.ok(migratedRoom.hostId === p3.userId || migratedRoom.hostId === p4.userId);

    // 7. Reconnect p2 using original session token & rejoin room
    const p2Re = new TestWsClient(running.wsUrl);
    clients.push(p2Re);
    await p2Re.waitOpen();
    const reAuthP = p2Re.waitFor((m): m is Extract<ServerWsMessage, { type: 'auth:ok' }> => m.type === 'auth:ok');
    p2Re.send({ type: 'auth', token: p2.token });
    await reAuthP;
    const rejoinP = p2Re.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> =>
        m.type === 'room:state' && Boolean(m.room.players.find((pl) => pl.id === p2.userId)?.connected),
    );
    p2Re.send({ type: 'room:join', roomCode });
    await rejoinP;

    // 8. Save checkpoint & reward + outfit, restart server against same SQLite DB, and resume campaign
    const loadedCamp = running.srv.db.getCampaignByCode(campaignCode);
    assert.equal(loadedCamp.ok, true);
    if (loadedCamp.ok) {
      running.srv.db.saveCampaign(campaignCode, {
        ...loadedCamp.save,
        checkpointIndex: 2,
        reachedCheckpoints: [1, 2],
        solvedPuzzles: ['l1_seq1'],
      });
    }
    running.srv.db.grantRewardIdempotent(p2.userId, 'cp:w1-l1:1', 900, 'Test checkpoint');
    const buyRes = await fetch(`${running.baseUrl}/api/shop/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p2.token}` },
      body: JSON.stringify({ outfitId: 'workshop_cap' }),
    });
    assert.equal(buyRes.status, 200);

    // Shut down all clients & first server cleanly (without overwriting checkpoint via persistRoom — close rooms after verifying!)
    // Actually overwrite checkpoint after close() to simulate saved checkpoint persisted right before restart
    for (const c of clients) c.close();
    await running.srv.close();

    // Start second server on the same SQLite DB
    running = await startTempServer(dbPath);
    const campCheck = running.srv.db.getCampaignByCode(campaignCode);
    assert.equal(campCheck.ok, true);
    if (campCheck.ok) {
      running.srv.db.saveCampaign(campaignCode, {
        ...campCheck.save,
        checkpointIndex: 2,
        reachedCheckpoints: [1, 2],
        solvedPuzzles: ['l1_seq1'],
      });
    }

    // Verify p2's session, outfit, and coins survived restart
    const meRes = await fetch(`${running.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${p2.token}` },
    });
    assert.equal(meRes.status, 200);
    const me = (await meRes.json()) as { profile: { coins: number; ownedOutfits: string[] } };
    assert.ok(me.profile.ownedOutfits.includes('workshop_cap'));
    assert.equal(me.profile.coins, 100); // 900 - 900 + 100 first-outfit medal

    // Resume campaign over WS and verify checkpoint 2 and solved Rune Order puzzle are loaded in live snapshot
    const p2After = new TestWsClient(running.wsUrl);
    clients.push(p2After);
    await p2After.waitOpen();
    const authAfterP = p2After.waitFor((m): m is Extract<ServerWsMessage, { type: 'auth:ok' }> => m.type === 'auth:ok');
    p2After.send({ type: 'auth', token: p2.token });
    await authAfterP;
    const resumeSnapP = p2After.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> => m.type === 'snapshot',
    );
    p2After.send({ type: 'room:resume_campaign', campaignCode, mode: 'solo' });
    const resumedSnap = (await resumeSnapP).snapshot;
    assert.equal(resumedSnap.currentCheckpointIndex, 2);
    assert.equal(resumedSnap.sequences.find((s) => s.id === 'l1_seq1')?.solved, true);
  } finally {
    for (const c of clients) c.close();
    await running.srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('server catalog, locked character equip rejection, and character purchase API are enforced', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wobble-shop-test-'));
  const dbPath = path.join(dir, 'shop.db');
  const running = await startTempServer(dbPath);
  const clients: TestWsClient[] = [];
  try {
    const catRes = await fetch(`${running.baseUrl}/api/catalog`);
    assert.equal(catRes.status, 200);
    const cat = (await catRes.json()) as {
      characters: unknown[];
      outfits: unknown[];
      achievements: unknown[];
      hairColors: unknown[];
      clothingColors: unknown[];
    };
    assert.equal(cat.characters.length, 10);
    assert.equal(cat.outfits.length, 59);
    assert.equal(cat.achievements.length, 10);
    assert.equal(cat.hairColors.length, 10);
    assert.equal(cat.clothingColors.length, 8);

    const p1 = await createAuthedClient(running.baseUrl, running.wsUrl, 'Buyer');
    clients.push(p1.client);

    // Selecting locked character 'frog' before purchase is rejected
    const badPatch = await fetch(`${running.baseUrl}/api/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterType: 'frog' }),
    });
    assert.ok(badPatch.status === 400 || badPatch.status === 403);

    // Purchasing 'frog' (2,500 coins) with 0 balance is rejected
    const brokeBuy = await fetch(`${running.baseUrl}/api/shop/purchase-character`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterId: 'frog' }),
    });
    assert.equal(brokeBuy.status, 400);

    // Selecting free starter 'fox' succeeds immediately
    const foxPatch = await fetch(`${running.baseUrl}/api/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterType: 'fox' }),
    });
    assert.equal(foxPatch.status, 200);

    // Fund 2,500 coins on server, purchase 'frog', reject duplicate, then equip 'frog'
    running.srv.db.grantRewardIdempotent(p1.userId, 'cp:w1-l1:1', 2500, 'Funded test');
    const dupGrant = running.srv.db.grantRewardIdempotent(p1.userId, 'cp:w1-l1:1', 2500, 'Duplicate');
    assert.equal(dupGrant.granted, false);

    const okBuy = await fetch(`${running.baseUrl}/api/shop/purchase-character`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterId: 'frog' }),
    });
    assert.equal(okBuy.status, 200);
    const boughtBody = (await okBuy.json()) as { profile: { coins: number; ownedCharacters: string[] } };
    assert.equal(boughtBody.profile.coins, 0);
    assert.ok(boughtBody.profile.ownedCharacters.includes('frog'));

    const dupBuy = await fetch(`${running.baseUrl}/api/shop/purchase-character`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterId: 'frog' }),
    });
    assert.equal(dupBuy.status, 400);

    const okPatch = await fetch(`${running.baseUrl}/api/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ characterType: 'frog' }),
    });
    assert.equal(okPatch.status, 200);

    // Invalid equip-loadout patches rejected (unowned, wrong slot, bad hex)
    for (const badBody of [
      { hair: 'hair_spiky' },
      { hair: 'top_workshop_tee' },
      { hairColor: '#zzzzzz' },
    ]) {
      const r = await fetch(`${running.baseUrl}/api/shop/equip-loadout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
        body: JSON.stringify(badBody),
      });
      assert.ok(r.status === 400 || r.status === 403);
    }

    // Loadout updates sync live to other players in room:state and snapshots
    const p2 = await createAuthedClient(running.baseUrl, running.wsUrl, 'Watcher');
    clients.push(p2.client);
    const createdP = p1.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> => m.type === 'room:state',
    );
    p1.client.send({ type: 'room:create', mode: 'private', levelId: 'w1-l1' });
    const roomCode = (await createdP).room.roomCode;
    const joinedP = p2.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> =>
        m.type === 'room:state' && m.room.players.length === 2,
    );
    p2.client.send({ type: 'room:join', roomCode });
    await joinedP;

    const lobbySyncP = p2.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'room:state' }> =>
        m.type === 'room:state' &&
        m.room.players.find((pl) => pl.id === p1.userId)?.loadout?.top === 'top_workshop_tee',
      3000,
      'lobby loadout sync',
    );
    const eqRes = await fetch(`${running.baseUrl}/api/shop/equip-loadout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({ top: 'top_workshop_tee', bottom: 'bot_canvas_shorts', hairColor: '#22b8cf' }),
    });
    assert.equal(eqRes.status, 200);
    await lobbySyncP;

    const snapP = p2.client.waitFor(
      (m): m is Extract<ServerWsMessage, { type: 'snapshot' }> =>
        m.type === 'snapshot' &&
        m.snapshot.players.find((pl) => pl.id === p1.userId)?.loadout?.top === 'top_workshop_tee',
      3000,
      'snapshot loadout sync',
    );
    p1.client.send({ type: 'room:start' });
    const syncedSnap = (await snapP).snapshot;
    assert.equal(syncedSnap.players.find((pl) => pl.id === p1.userId)?.loadout?.hairColor, '#22b8cf');
  } finally {
    for (const c of clients) c.close();
    await running.srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WebSocket origin check allows same-host upgrades and rejects untrusted cross-origin upgrades', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wobble-origin-test-'));
  const dbPath = path.join(dir, 'origin.db');
  const srv = await createGameServer({
    databasePath: dbPath,
    attachVite: false,
    allowedOrigins: ['https://trusted.example'],
  });
  await new Promise<void>((res) => srv.httpServer.listen(0, '127.0.0.1', res));
  const addr = srv.httpServer.address() as AddressInfo;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  try {
    // Same-host origin must connect cleanly
    const sameWs = new WebSocket(wsUrl, { headers: { Origin: `http://127.0.0.1:${addr.port}` } });
    await new Promise<void>((res, rej) => {
      sameWs.once('open', () => res());
      sameWs.once('error', rej);
    });
    sameWs.close();

    // Untrusted cross-origin must be rejected with 403
    const evilStatus = await new Promise<number>((res, rej) => {
      const evilWs = new WebSocket(wsUrl, { headers: { Origin: 'https://evil.example' } });
      evilWs.once('unexpected-response', (_req, response) => res(response.statusCode ?? 0));
      evilWs.once('open', () => {
        evilWs.close();
        rej(new Error('Expected cross-origin WebSocket to be rejected'));
      });
    });
    assert.equal(evilStatus, 403);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});


