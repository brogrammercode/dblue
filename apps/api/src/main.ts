import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { APP_OPTIONS, configureApp } from './bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, APP_OPTIONS);
  configureApp(app);
  const port = process.env.PORT ?? 3000;
  // Keep the local development server on the loopback interface.
  if (process.env.NODE_ENV === 'development') await app.listen(port, '127.0.0.1');
  else await app.listen(port);
}

void bootstrap();
