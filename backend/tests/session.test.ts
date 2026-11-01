import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { auth, optionalAuth } from '../src/auth.js';
import { env } from '../src/config.js';
import { User } from '../src/models.js';
const user = new User({ fullName: 'Session Test', email: 'session@example.com', passwordHash: 'unused' });
user.save = async () => user;
const originalFindOne = User.findOne;
const originalFindById = User.findById;
const originalRefresh = User.findOneAndUpdate;
User.findOne = (async () => user) as any;
User.findById = (async () => user) as any;
User.findOneAndUpdate = (async () => user) as any;
const app = express();
app.use(express.json(), cookieParser(), optionalAuth);
app.use('/api/v1/auth', auth);
const server = app.listen(0, '127.0.0.1');
await new Promise<void>(resolve => server.on('listening', resolve));
const address = server.address() as { port: number };
const base = `http://127.0.0.1:${address.port}/api/v1/auth/session`;
try {
  const access = jwt.sign({ role: 'customer', tokenVersion: 0 }, env.JWT_ACCESS_SECRET, { subject: user.id, issuer: 'thefiringpin', expiresIn: '15m' });
  for (let i = 0; i < 2; i++) {
    const response = await fetch(base, { headers: { Cookie: `access=${access}` } });
    assert.equal((await response.json()).data.fullName, 'Session Test');
    assert.match(response.headers.get('cache-control')!, /no-store/);
  }
  const refresh = jwt.sign({ nonce: 'test-refresh', rememberMe: true, tokenVersion: 0 }, env.JWT_REFRESH_SECRET, { subject: user.id, issuer: 'thefiringpin', expiresIn: '30d' });
  const restored = await fetch(base, { headers: { Cookie: `refresh=${refresh}` } });
  assert.equal((await restored.json()).data.fullName, 'Session Test');
  assert.ok(restored.headers.getSetCookie().some(cookie => cookie.startsWith('access=')));
  const anonymous = await fetch(base);
  assert.equal((await anonymous.json()).data, null);
  console.log('Session survives repeated page checks; refresh restores access; anonymous session stays signed out.');
} finally {
  User.findOne = originalFindOne;
  User.findById = originalFindById;
  User.findOneAndUpdate = originalRefresh;
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
