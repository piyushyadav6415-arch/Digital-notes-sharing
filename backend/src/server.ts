import { seedDatabase } from '../prisma/seed.ts';
import { createApp } from './app.ts';
import { env } from './config/environment.ts';

async function bootstrap(): Promise<void> {
  await seedDatabase();
  const app = createApp();
  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`NoteSphere Backend API listening on http://0.0.0.0:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start NoteSphere Backend:', err);
  process.exit(1);
});
