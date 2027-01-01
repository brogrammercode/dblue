import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { DatabaseError } from 'pg';
import { ZodType } from 'zod';

export interface ApiRequest extends Request {
  requestId: string;
  rawBodyLength?: number;
}

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpException({ detail: 'Correct the highlighted values.', errors: result.error.issues.map((issue) => ({
      field: issue.path.join('.'), message: issue.message,
    })) }, 400);
  }
  return result.data;
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<ApiRequest>();
    const response = context.getResponse<Response>();
    const parserError = error as { type?: string } | null;
    const status = error instanceof HttpException ? error.getStatus()
      : parserError?.type === 'entity.too.large' ? 413
      : parserError?.type === 'entity.parse.failed' ? 400 : 500;
    if (status === 500) {
      console.error(JSON.stringify({
        requestId: request.requestId,
        name: error instanceof Error ? error.name : 'UnknownError',
        ...(error instanceof DatabaseError && error.code && /^[A-Z0-9]{5}$/.test(error.code) ? { sqlState: error.code } : {}),
      }));
    }
    const payload = error instanceof HttpException ? error.getResponse() : undefined;
    const detail = typeof payload === 'string' ? payload : (payload as { detail?: string; message?: string } | undefined)?.detail
      ?? (payload as { message?: string } | undefined)?.message
      ?? (status === 500 ? 'The request could not be completed.' : status === 413 ? 'The request is too large.' : 'The request body is invalid.');
    const errors = typeof payload === 'object' && 'errors' in payload ? payload.errors : undefined;
    response.status(status).type('application/problem+json').json({
      type: 'about:blank', title: responseTitle(status), status, detail, requestId: request.requestId, ...(errors ? { errors } : {}),
    });
  }
}

function responseTitle(status: number) {
  return ({ 400: 'Invalid request', 401: 'Authentication required', 403: 'Access denied', 404: 'Resource not found',
    409: 'Conflict', 413: 'Payload too large', 415: 'Unsupported media type', 429: 'Too many requests' } as Record<number, string>)[status] ?? 'Request failed';
}

export function cookies(request: Request) {
  const entries = (request.headers.cookie ?? '').split(';').map((part) => part.trim().split('=')).filter(([key, value]) => key && value);
  return Object.fromEntries(entries);
}
