import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn, type ChildProcess } from 'node:child_process';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { activityCatalogue } from '../src/activity-catalogue.js';
import { Activity, Settings, Venue } from '../src/models.js';

const backend = fileURLToPath(new URL('../', import.meta.url));
const local = resolve(backend, '.local');
const children: ChildProcess[] = [];
let database: MongoMemoryReplSet | undefined;
let stopping = false;

async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      await new Promise<void>((done) => {
        const kill = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
        kill.once('error', () => done());
        kill.once('exit', () => done());
      });
    } else {
      child.kill('SIGTERM');
      await new Promise<void>((done) => child.once('exit', () => done()));
    }
  }
  await mongoose.disconnect();
  await database?.stop({ doCleanup: false });
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void shutdown());

function start(args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: 'inherit', windowsHide: true });
  children.push(child);
  child.once('error', (error) => { console.error(error.message); void shutdown(1); });
  child.once('exit', (code) => { if (!stopping) void shutdown(code ?? 1); });
}

async function portInUse(port: number): Promise<boolean> {
  return new Promise((done) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (used: boolean) => { socket.destroy(); done(used); };
    socket.setTimeout(1000);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

try {
  if (process.env.NODE_ENV === 'production') throw new Error('This launcher is for local development. Use npm run start:production.');
  const port = Number(process.env.PORT || 4000);
  if (await portInUse(port)) throw new Error(`API port ${port} is already in use. Stop the existing API before starting the local stack.`);
  await mkdir(resolve(local, 'mongodb'), { recursive: true });
  const secretsPath = resolve(local, 'session-secrets.json');
  let secrets: { access: string; refresh: string };
  try {
    secrets = JSON.parse(await readFile(secretsPath, 'utf8'));
    if (secrets.access?.length < 32 || secrets.refresh?.length < 32 || !secrets.access || !secrets.refresh) throw new Error('Invalid local session secrets');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    secrets = { access: randomBytes(48).toString('hex'), refresh: randomBytes(48).toString('hex') };
    await writeFile(secretsPath, JSON.stringify(secrets), { flag: 'wx', mode: 0o600 });
  }
  console.log('Starting persistent local MongoDB (first run may download the MongoDB binary)...');
  database = await MongoMemoryReplSet.create({
    // Keep the address stable: persisted replica-set metadata contains this host/port.
    instanceOpts: [{ dbPath: resolve(local, 'mongodb'), port: 27018 }],
    replSet: { count: 1, name: 'firingpin-local', storageEngine: 'wiredTiger' },
  });
  const uri = database.getUri('firing-pin');
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  for (const [sortOrder, activity] of activityCatalogue.entries()) {
    await Activity.updateOne({ slug: activity.slug }, { $setOnInsert: { ...activity, sortOrder } }, { upsert: true });
  }
  await Settings.updateOne({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true });
  await Venue.updateOne({ slug: 'the-firing-pin' }, { $setOnInsert: { slug: 'the-firing-pin', name: 'The Firing Pin' } }, { upsert: true });
  await mongoose.disconnect();
  const env = {
    ...process.env, NODE_ENV: 'development', MONGODB_URI: uri,
    JWT_ACCESS_SECRET: secrets.access, JWT_REFRESH_SECRET: secrets.refresh,
    FRONTEND_URL: 'http://localhost:3000', ADMIN_URL: 'http://localhost:3001',
    PAYMENT_PROVIDER: 'disabled', SMTP_HOST: '',
  };
  start([resolve(backend, 'node_modules/tsx/dist/cli.mjs'), 'watch', 'src/server.ts'], backend, env);
  if (process.argv.includes('--all')) {
    for (const [app, webPort] of [['frontend', 3000], ['admin', 3001]] as const) {
      if (await portInUse(webPort)) {
        console.log(`Reusing existing ${app} server on port ${webPort}.`);
        continue;
      }
      const cwd = resolve(backend, '..', app);
      start([resolve(cwd, 'node_modules/next/dist/bin/next'), 'dev', '--port', String(webPort)], cwd,
        { ...env, NEXT_PUBLIC_API_URL: `http://localhost:${port}/api/v1` });
    }
  }
  console.log(`API: http://localhost:${port}/api/v1/health\nLocal data: ${local}\nPress Ctrl+C to stop.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await shutdown(1);
}
