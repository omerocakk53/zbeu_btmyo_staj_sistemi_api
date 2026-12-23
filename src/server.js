import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './db/mongoose.js';

async function bootstrap() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`[server] ${env.apiPrefix} dinleniyor: http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[server] Baslatma hatasi:', err);
    process.exit(1);
  }
}

bootstrap();
