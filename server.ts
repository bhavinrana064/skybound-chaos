import 'dotenv/config';
import path from 'node:path';
import { createGameServer } from './server/app.ts';

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
if (ALLOWED_ORIGINS.length > 0 && process.env.APP_URL) {
  try {
    const appOrigin = new URL(process.env.APP_URL).origin;
    if (appOrigin.startsWith('http://') || appOrigin.startsWith('https://')) {
      if (!ALLOWED_ORIGINS.includes(appOrigin)) ALLOWED_ORIGINS.push(appOrigin);
    }
  } catch {
    // Ignore invalid APP_URL placeholder
  }
}

async function main(): Promise<void> {
  const server = await createGameServer({
    databasePath: process.env.DATABASE_PATH ?? './data/wobble-squad.db',
    attachVite: !IS_PROD,
    distDir: IS_PROD ? path.resolve(process.cwd(), 'dist') : undefined,
    allowedOrigins: ALLOWED_ORIGINS,
    trustProxy: process.env.TRUST_PROXY === 'true',
  });

  server.httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Skybound Chaos] Dedicated server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`,
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Skybound Chaos] Received ${signal}, saving active campaigns and shutting down...`);
    await server.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[Skybound Chaos] Fatal startup error:', err);
  process.exit(1);
});
