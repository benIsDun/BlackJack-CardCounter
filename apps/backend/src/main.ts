import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const origins = process.env.CORS_ORIGINS?.split(',').map(s => s.trim()).filter(Boolean);
  app.enableCors({
    origin: origins ?? [/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/],
    methods: ['POST'],
  });
  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
