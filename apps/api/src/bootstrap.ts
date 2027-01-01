import { randomUUID } from 'node:crypto';
import { HttpException, type INestApplication, type NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { API_PREFIX, MAX_TRANSPORT_BYTES } from '@dblue/constants';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiRequest, ProblemFilter } from './http';
import { SettingsService } from './modules/platform/settings';

export const APP_OPTIONS: NestApplicationOptions = { bodyParser: false, logger: ['error', 'warn'] };

export async function createApp() {
  return configureApp(await NestFactory.create(AppModule, APP_OPTIONS));
}

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix(API_PREFIX.slice(1));
  app.use((req: ApiRequest, res: Response, next: NextFunction) => {
    req.requestId = randomUUID();
    res.set('x-request-id', req.requestId);
    res.set('cache-control', 'private, no-store');
    next();
  });
  app.use(helmet());
  app.use(express.json({
    limit: MAX_TRANSPORT_BYTES,
    verify: (request, _res, bytes) => { (request as ApiRequest).rawBodyLength = bytes.length; },
  }));
  const settings = app.get(SettingsService);
  app.use(async (req: ApiRequest, _res: Response, next: NextFunction) => {
    try {
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
      if ((req.headers['content-length'] || req.headers['transfer-encoding']) && !req.is('application/json')
        && req.headers['content-length'] !== '0') throw new HttpException('Send JSON content.', 415);
      if (req.rawBodyLength && req.rawBodyLength > (await settings.read()).JSON_PAYLOAD_BYTES) {
        throw new HttpException('The request is too large.', 413);
      }
      next();
    } catch (error) { next(error); }
  });
  app.useGlobalFilters(new ProblemFilter());
  const filter = new ProblemFilter();
  app.getHttpAdapter().getInstance().use((error: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    filter.catch(error, { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as Parameters<ProblemFilter['catch']>[1]);
  });
  return app;
}
