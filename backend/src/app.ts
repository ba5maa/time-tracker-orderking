import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import { env } from './config/env.js';
import { AppError, errorBody } from './lib/errors.js';
import { authRoutes } from './routes/auth.js';
import { avatarRoutes } from './routes/avatar.js';
import { employeeRoutes } from './routes/employees.js';
import { breakRoutes } from './routes/breaks.js';
import { reportRoutes } from './routes/reports.js';
import { shiftRoutes } from './routes/shifts.js';
import { timeEntryRoutes } from './routes/timeEntries.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'production' ? 'info' : 'debug',
      // Never log credentials.
      redact: ['req.headers.authorization', 'req.body.password'],
    },
    bodyLimit: 1_048_576,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorateRequest('user', null);
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    if (body === '') return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(new AppError(400, 'Malformed JSON body'), undefined);
    }
  });

  await app.register(helmet);
  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  await app.register(multipart, { limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 } });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const message = error.validation
        .map((v) => `${v.instancePath.replace(/^\//, '') || 'request'}: ${v.message}`)
        .join('; ');
      return reply.status(400).send(errorBody(400, message));
    }
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(errorBody(error.statusCode, error.message));
    }
    const status = 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (status < 500) {
      return reply.status(status).send(errorBody(status, error.message));
    }
    // Unexpected: log details server-side, return nothing sensitive.
    request.log.error(error);
    return reply.status(500).send(errorBody(500, 'Something went wrong'));
  });

  app.setNotFoundHandler((_req, reply) => reply.status(404).send(errorBody(404, 'Route not found')));

  app.get('/health', async () => ({ status: 'ok' }));

  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(avatarRoutes, { prefix: '/auth' });
  await app.register(reportRoutes, { prefix: '/reports' });
  await app.register(employeeRoutes, { prefix: '/employees' });
  await app.register(shiftRoutes, { prefix: '/shifts' });
  await app.register(timeEntryRoutes, { prefix: '/time-entries' });
  await app.register(breakRoutes);

  return app;
}
