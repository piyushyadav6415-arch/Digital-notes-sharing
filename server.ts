import path from 'node:path';
import express from 'express';
import { seedDatabase } from './backend/prisma/seed.ts';
import { applySecurityMiddleware, createApiRouter } from './backend/src/app.ts';
import { env } from './backend/src/config/environment.ts';

async function startServer(): Promise<void> {
  await seedDatabase();

  const app = express();
  applySecurityMiddleware(app);
  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`NoteSphere Digital Notes Sharing Platform listening on http://0.0.0.0:${env.PORT}`);
  });
  // Must exceed Nginx/Cloud Run upstream keep-alive timeout to avoid premature socket closes (502/ECONNRESET)
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 300_000;
}

startServer().catch((err) => {
  console.error('Failed to start NoteSphere server:', err);
  process.exit(1);
});
