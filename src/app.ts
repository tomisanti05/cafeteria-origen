import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import helmet from 'helmet';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { NoSchemaIntrospectionCustomRule } from 'graphql';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { aplicarDirectivaAuth } from './graphql/directivas/auth';
import { formatError } from './graphql/format-error';

import config from './config';
import { emitirTokenCsrf, validarCsrf } from './middleware/csrf';
import { requiereSesion, requiereRol } from './middleware/auth';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import { crearContexto, type ContextoGraphQL } from './graphql/contexto';
import { resolvers } from './graphql/resolvers';
import { testResolvers } from './graphql/resolvers/test.resolver';
import {
  COSTO_MAXIMO,
  LIMITE_ALIAS,
  middlewareLimiteBatching,
  reglaAliasMaximo,
  reglaCostoMaximo,
  reglaProfundidadMaxima,
  PROFUNDIDAD_MAXIMA,
} from './graphql/seguridad';
const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: null,
      },
    },
  })
);

app.use(express.urlencoded({ extended: true }));

app.get('/api/csrf-token', emitirTokenCsrf);

app.use('/uploads', express.static(config.uploadsDir));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/salud', (req, res) => {
  res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
});

const EXTENSIONES_PERMITIDAS = ['.png', '.jpg', '.jpeg', '.webp'];
const TAMANO_MAX = 2 * 1024 * 1024;

function esImagenValida(buffer: Buffer, extension: string): boolean {
  if (extension === '.png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (extension === '.jpg' || extension === '.jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (extension === '.webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

app.post(
  '/api/admin/imagenes',
  express.json({ limit: '8mb' }),
  validarCsrf,
  requiereSesion,
  requiereRol('admin'),
  (req, res, next) => {
    try {
      const { nombre, contenidoBase64 } = req.body || {};

      if (
        typeof nombre !== 'string' ||
        typeof contenidoBase64 !== 'string' ||
        !nombre ||
        !contenidoBase64
      ) {
        return res.status(400).json({ error: 'Falta el archivo.' });
      }

      const extension = path.extname(nombre).toLowerCase();
      if (!EXTENSIONES_PERMITIDAS.includes(extension)) {
        return res.status(400).json({ error: 'Extensión de archivo no permitida.' });
      }

      const buffer = Buffer.from(contenidoBase64, 'base64');
      if (buffer.length === 0 || buffer.length > TAMANO_MAX) {
        return res.status(400).json({ error: 'Tamaño de archivo no permitido.' });
      }

      if (!esImagenValida(buffer, extension)) {
        return res
          .status(400)
          .json({ error: 'El contenido del archivo no coincide con una imagen válida.' });
      }

      const dirUploads = path.resolve(config.uploadsDir);
      fs.mkdirSync(dirUploads, { recursive: true });

      const nombreSeguro = `${crypto.randomUUID()}${extension}`;
      const destino = path.resolve(dirUploads, nombreSeguro);
      if (!destino.startsWith(dirUploads + path.sep)) {
        return res.status(400).json({ error: 'Ruta de archivo inválida.' });
      }

      fs.writeFileSync(destino, buffer);

      res.json({
        mensaje: 'Archivo subido.',
        url: `/uploads/${nombreSeguro}`,
        bytes: buffer.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

const esTest = process.env.NODE_ENV === 'test';
const typeDefsBase = fs.readFileSync(path.join(__dirname, 'graphql', 'schema.graphql'), 'utf8');
const typeDefs = esTest
  ? `${typeDefsBase}\n\nextend type Mutation {\n  resetear: Boolean!\n  sembrar: Boolean!\n}\n`
  : typeDefsBase;

const resolversActivos = esTest
  ? {
      ...resolvers,
      Mutation: {
        ...resolvers.Mutation,
        ...testResolvers.Mutation,
      },
    }
  : resolvers;

  const schema = aplicarDirectivaAuth(
  makeExecutableSchema({
    typeDefs,
    resolvers: resolversActivos,
  })
);

export const apolloServer = new ApolloServer<ContextoGraphQL>({
  typeDefs,
  resolvers: resolversActivos,
  csrfPrevention: true,
  hideSchemaDetailsFromClientErrors: config.nodeEnv === 'production',
  allowBatchedHttpRequests: true,
  plugins: config.nodeEnv === 'production'
    ? [ApolloServerPluginLandingPageDisabled()]
    : [],
  validationRules: [
    reglaCostoMaximo(COSTO_MAXIMO),
    reglaProfundidadMaxima(PROFUNDIDAD_MAXIMA),
    reglaAliasMaximo(LIMITE_ALIAS),
    ...(config.nodeEnv === 'production'
      ? [NoSchemaIntrospectionCustomRule]
      : []),
  ],
  formatError,
});

let middlewareGraphql: express.RequestHandler | null = null;
const inicioApollo = apolloServer.start().then(() => {
  middlewareGraphql = expressMiddleware(apolloServer, {
    context: crearContexto,
  });
});

app.use('/graphql', (req, res, next) => {
  if (req.method !== 'POST') {
    res.status(405).json({
      errors: [{
        message: 'El endpoint GraphQL solo acepta POST.',
        extensions: { code: 'METHOD_NOT_ALLOWED' },
      }],
    });
    return;
  }
  next();
});

app.use('/graphql', express.json({ limit: '100kb' }), middlewareLimiteBatching, async (req, res, next) => {
  await inicioApollo;
  if (middlewareGraphql) {
    return middlewareGraphql(req, res, next);
  }
  next();
});

app.use('/api', rutaNoEncontrada);
app.use(manejadorErrores);

export default app;
