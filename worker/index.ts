import { Hono } from 'hono';
import { AppVariables, Env } from './types';
import authRoutes from './routes/auth';
import teacherRoutes from './routes/teacher';
import studentRoutes from './routes/student';

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

app.get('/api/health', (c) => c.json({ ok: true, service: 'exam-platform' }));

app.route('/api/auth', authRoutes);
app.route('/api/teacher', teacherRoutes);
app.route('/api/student', studentRoutes);

// Serve React SPA static assets for all non-API routes
app.all('*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
