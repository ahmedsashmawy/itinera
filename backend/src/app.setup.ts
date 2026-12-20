import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express from 'express';
import { existsSync, mkdirSync } from 'fs';
import helmet from 'helmet';
import { resolve } from 'path';
import { requestContextMiddleware } from './common/http/request-context.middleware';
import { MediaService } from './modules/media/media.service';

const SEED_IMAGES_DIR = resolve(process.cwd(), 'seed', 'images');

/**
 * API responses are JSON or blobs, never documents, so the strictest policy is
 * the right one: nothing may be loaded or framed from them.
 */
const API_SECURITY_HEADERS = helmet({
  // Uploaded media lives on this origin and is embedded by the frontend on
  // another origin, so CORP must allow cross-origin embedding.
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
});

/**
 * Swagger UI loads its bundle and styles from a CDN and inlines scripts, which
 * a `default-src 'none'` policy would block, so the docs path keeps helmet's
 * other headers and drops CSP only.
 */
const DOCS_SECURITY_HEADERS = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
});

/**
 * Shared HTTP configuration used by both main.ts and the e2e test harness so
 * tests run with the exact same prefix, cookies, CORS, static mounts and Swagger
 * document as the live server.
 */
export function configureApp(app: INestApplication): OpenAPIObject {
  const config = app.get(ConfigService);

  const adapter = app.getHttpAdapter();
  if (adapter.getType() === 'express') {
    (adapter.getInstance() as express.Application).set('trust proxy', 1);
  }

  app.setGlobalPrefix('api');

  // First in the chain so every response, including static media and the docs,
  // carries a correlation id and a security header set.
  app.use(requestContextMiddleware);
  const securityHeaders: express.RequestHandler = (req, res, next) => {
    const middleware = req.path.startsWith('/api/docs')
      ? DOCS_SECURITY_HEADERS
      : API_SECURITY_HEADERS;
    middleware(req, res, next);
  };
  app.use(securityHeaders);

  app.use(cookieParser());
  app.enableCors({
    origin: (config.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });

  if (existsSync(SEED_IMAGES_DIR)) {
    app.use(
      '/uploads/seed',
      express.static(SEED_IMAGES_DIR, {
        setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
      }),
    );
  }
  // GEN-08: user uploads land on the machine that runs the demo. Mounted via
  // ConfigService after the specific /uploads/seed path so seed images are never shadowed.
  const uploadsDir = resolve(process.cwd(), config.get<string>('UPLOAD_DIR') ?? './uploads');
  mkdirSync(uploadsDir, { recursive: true });
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        // Upload filenames are immutable, so user-uploaded media can be cached
        // by the browser/CDN for a year. The /uploads/seed mount above is not
        // given this header.
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );

  let mediaService: MediaService | undefined;
  try {
    mediaService = app.get(MediaService, { strict: false });
  } catch {
    mediaService = undefined;
  }
  if (mediaService && adapter.getType() === 'express') {
    const expressApp = adapter.getInstance() as express.Express;
    const serveMediaBlob = async (
      req: express.Request<{ ownerType: string; ownerId: string; filename: string }>,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      try {
        const { ownerType, ownerId, filename } = req.params;
        if (
          !ownerType ||
          !ownerId ||
          !filename ||
          [ownerType, ownerId, filename].some(
            (part) => part.includes('..') || part.includes('/') || part.includes('\\'),
          )
        ) {
          next();
          return;
        }
        const blob = await mediaService.findBlob(ownerType, ownerId, filename);
        if (!blob) {
          next();
          return;
        }
        res.setHeader('Content-Type', blob.mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.status(200);
        if (req.method === 'HEAD') {
          res.setHeader('Content-Length', String(blob.data.length));
          res.end();
          return;
        }
        res.send(blob.data);
      } catch (error) {
        next(error);
      }
    };
    expressApp.head('/uploads/:ownerType/:ownerId/:filename', serveMediaBlob);
    expressApp.get('/uploads/:ownerType/:ownerId/:filename', serveMediaBlob);
  }

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Travel Planning & Booking Platform API')
    .setDescription(
      'Milestone 1 contract: docs/api-conventions.md. Auth is two httpOnly cookies; log in from this page and the browser sends them.',
    )
    .setVersion('1.0')
    .addCookieAuth('access', { type: 'apiKey', in: 'cookie', name: 'access' }, 'access')
    .addTag('Auth')
    .addTag('Users')
    .addTag('Admin')
    .addTag('Notifications')
    .addTag('Reports')
    .addTag('Media')
    .addTag('Audit')
    .addTag('Itineraries')
    .addTag('Reference')
    .addTag('Flights')
    .addTag('Hotels')
    .addTag('Payments')
    .addTag('Blog')
    .addTag('Favourites')
    .addTag('Health')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  app.enableShutdownHooks();
  return document;
}
