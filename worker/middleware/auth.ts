import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { AppVariables, Env, UserRole } from '../types';

export const SESSION_COOKIE_NAME = 'exam_session';

export async function requireAuth(
  c: Context<{ Bindings: Env; Variables: AppVariables }>,
  next: Next
) {
  const sessionId = getCookie(c, SESSION_COOKIE_NAME);
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const nowIso = new Date().toISOString();
  const row = await c.env.DB.prepare(
    `SELECT u.id, u.full_name, u.username, u.role, u.group_id, g.name AS group_name, s.expires_at
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     LEFT JOIN student_groups g ON u.group_id = g.id
     WHERE s.id = ? AND s.expires_at > ?
     LIMIT 1`
  )
    .bind(sessionId, nowIso)
    .first<{
      id: number;
      full_name: string;
      username: string;
      role: UserRole;
      group_id: number | null;
      group_name: string | null;
      expires_at: string;
    }>();

  if (!row) {
    return c.json({ error: 'Session expired or invalid' }, 401);
  }

  c.set('user', {
    id: row.id,
    full_name: row.full_name,
    username: row.username,
    role: row.role,
    group_id: row.group_id,
    group_name: row.group_name,
  });
  c.set('sessionId', sessionId);

  await next();
}

export function requireRole(role: UserRole) {
  return async (
    c: Context<{ Bindings: Env; Variables: AppVariables }>,
    next: Next
  ) => {
    const user = c.get('user');
    if (!user || user.role !== role) {
      return c.json({ error: 'Forbidden' }, 403);
    }
    await next();
  };
}
