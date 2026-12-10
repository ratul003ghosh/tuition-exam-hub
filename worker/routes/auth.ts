import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { AppVariables, Env, UserRole } from '../types';
import { generateSessionId, hashPassword, verifyPassword } from '../lib/crypto';
import { requireAuth, SESSION_COOKIE_NAME } from '../middleware/auth';

const auth = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

auth.post('/login', async (c) => {
  const body = await c.req.json<{ username?: string; password?: string }>().catch(() => ({} as { username?: string; password?: string }));
  const username = (body.username ?? '').trim();
  const password = body.password ?? '';

  if (!username || !password) {
    return c.json({ error: 'Username and password are required.' }, 400);
  }

  const attemptKey = `user:${username.toLowerCase()}`;
  const rawIp = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For') ?? 'unknown';
  const ipDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawIp));
  const ipHash = Array.from(new Uint8Array(ipDigest), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  const ipKey = `ip:${ipHash}`;

  const now = Date.now();
  const attemptRow = await c.env.DB.prepare(
    'SELECT attempts, locked_until FROM login_attempts WHERE attempt_key = ?'
  )
    .bind(attemptKey)
    .first<{ attempts: number; locked_until: string | null }>();

  const ipRow = await c.env.DB.prepare(
    'SELECT attempts, locked_until FROM login_attempts WHERE attempt_key = ?'
  )
    .bind(ipKey)
    .first<{ attempts: number; locked_until: string | null }>();

  if (
    (attemptRow?.locked_until && Date.parse(attemptRow.locked_until) > now) ||
    (ipRow?.locked_until && Date.parse(ipRow.locked_until) > now)
  ) {
    return c.json({ error: 'Too many failed attempts. Please try again in a few minutes.' }, 429);
  }

  const user = await c.env.DB.prepare(
    `SELECT u.id, u.full_name, u.username, u.password_hash, u.role, u.group_id, g.name AS group_name
     FROM users u
     LEFT JOIN student_groups g ON u.group_id = g.id
     WHERE u.username = ?
     LIMIT 1`
  )
    .bind(username)
    .first<{
      id: number;
      full_name: string;
      username: string;
      password_hash: string;
      role: UserRole;
      group_id: number | null;
      group_name: string | null;
    }>();

  const valid = user ? await verifyPassword(password, user.password_hash) : false;

  if (!user || !valid) {
    const nextAttempts = (attemptRow?.attempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= MAX_ATTEMPTS ? new Date(now + LOCKOUT_MS).toISOString() : null;
    await c.env.DB.prepare(
      `INSERT INTO login_attempts (attempt_key, attempts, locked_until)
       VALUES (?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET
         attempts = CASE WHEN excluded.locked_until IS NOT NULL THEN 0 ELSE excluded.attempts END,
         locked_until = excluded.locked_until`
    )
      .bind(attemptKey, nextAttempts, lockedUntil)
      .run();

    const nextIpAttempts = (ipRow?.attempts ?? 0) + 1;
    const ipLockedUntil =
      nextIpAttempts >= MAX_ATTEMPTS * 3 ? new Date(now + LOCKOUT_MS).toISOString() : null;
    await c.env.DB.prepare(
      `INSERT INTO login_attempts (attempt_key, attempts, locked_until)
       VALUES (?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET
         attempts = CASE WHEN excluded.locked_until IS NOT NULL THEN 0 ELSE excluded.attempts END,
         locked_until = excluded.locked_until`
    )
      .bind(ipKey, nextIpAttempts, ipLockedUntil)
      .run();

    return c.json({ error: 'Invalid username or password.' }, 401);
  }

  await c.env.DB.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').bind(attemptKey).run();

  const sessionId = generateSessionId();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  await c.env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(sessionId, user.id, expiresAt)
    .run();

  const isHttps = c.req.url.startsWith('https://');
  setCookie(c, SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });

  return c.json({
    user: {
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      role: user.role,
      group_id: user.group_id,
      group_name: user.group_name,
    },
  });
});

auth.post('/logout', requireAuth, async (c) => {
  const sessionId = c.get('sessionId');
  await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run();
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
  return c.json({ ok: true });
});

auth.get('/me', requireAuth, (c) => {
  return c.json({ user: c.get('user') });
});

auth.post('/change-password', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req
    .json<{ current_password?: string; new_password?: string }>()
    .catch(() => ({} as { current_password?: string; new_password?: string }));

  const currentPassword = body.current_password ?? '';
  const newPassword = body.new_password ?? '';

  if (!currentPassword || newPassword.length < 6) {
    return c.json({ error: 'Current password and a new password (min 6 chars) are required.' }, 400);
  }

  const row = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(user.id)
    .first<{ password_hash: string }>();

  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return c.json({ error: 'Current password is incorrect.' }, 400);
  }

  const newHash = await hashPassword(newPassword);
  await c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .bind(newHash, user.id)
    .run();

  return c.json({ ok: true });
});

export default auth;
