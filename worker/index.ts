import { Hono } from 'hono';
import { AppVariables, Env } from './types';
import authRoutes from './routes/auth';
import teacherRoutes from './routes/teacher';
import studentRoutes from './routes/student';

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// Origin-based CSRF protection for state-changing API requests
app.use('/api/*', async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const expectedOrigin = new URL(c.req.url).origin;
    const origin = c.req.header('Origin');
    const referer = c.req.header('Referer');

    if (origin) {
      if (origin !== expectedOrigin) {
        return c.json({ error: 'CSRF validation failed: invalid Origin.' }, 403);
      }
    } else if (referer) {
      try {
        if (new URL(referer).origin !== expectedOrigin) {
          return c.json({ error: 'CSRF validation failed: invalid Referer.' }, 403);
        }
      } catch {
        return c.json({ error: 'CSRF validation failed: invalid Referer.' }, 403);
      }
    } else {
      return c.json({ error: 'CSRF validation failed: missing Origin.' }, 403);
    }
  }
  await next();
});

app.get('/api/health', (c) => c.json({ ok: true, service: 'exam-platform' }));

app.route('/api/auth', authRoutes);
app.route('/api/teacher', teacherRoutes);
app.route('/api/student', studentRoutes);

// Serve React SPA static assets for all non-API routes
app.all('*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
