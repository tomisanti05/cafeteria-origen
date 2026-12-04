import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

import { agente } from './helpers';

function consultaConAlias(cantidad: number): string {
  const campos = Array.from(
    { length: cantidad },
    (_, indice) => `a${indice}: productos(limit: 1) { id }`
  ).join('\n');

  return `query { ${campos} }`;
}

describe('Seguridad · Falla 25 · Introspección y Sandbox en producción', () => {
  test('CA-1: producción rechaza consultas de introspección', () => {
    const codigo = `
      const request = require("supertest");
      import("./src/app.ts").then(async (modulo) => {
        const app = modulo.default.default ?? modulo.default;
        const respuesta = await request(app)
          .post("/graphql")
          .send({ query: "{ __schema { queryType { name } } }" });
        console.log(JSON.stringify({
          status: respuesta.status,
          body: respuesta.body,
        }));
        process.exit(0);
      });
    `;

    const salida = execFileSync(
      process.execPath,
      ['--import', 'tsx', '-e', codigo],
      {
        encoding: 'utf8',
        env: { ...process.env, NODE_ENV: 'production' },
      }
    );

    assert.ok(
      !salida.includes('"queryType"'),
      'Producción está exponiendo el esquema por introspección.'
    );
    assert.ok(
      /introspection|__schema|GRAPHQL_VALIDATION_FAILED/i.test(salida),
      'La introspección no fue rechazada en producción.'
    );
  });

  test('CA-2: producción no sirve Sandbox ni Playground', () => {
    const codigo = `
      const request = require("supertest");
      import("./src/app.ts").then(async (modulo) => {
        const app = modulo.default.default ?? modulo.default;
        const respuesta = await request(app)
          .get("/graphql")
          .set("Accept", "text/html");
        console.log(JSON.stringify({
          status: respuesta.status,
          tipo: respuesta.headers["content-type"] || "",
          cuerpo: (respuesta.text || "").slice(0, 300),
        }));
        process.exit(0);
      });
    `;

    const salida = execFileSync(
      process.execPath,
      ['--import', 'tsx', '-e', codigo],
      {
        encoding: 'utf8',
        env: { ...process.env, NODE_ENV: 'production' },
      }
    );

    assert.match(salida, /"status":405/);
    assert.ok(
      !/sandbox|playground|apollo studio/i.test(salida),
      'Producción está sirviendo una interfaz de exploración GraphQL.'
    );
  });
});

describe('Seguridad · Falla 26 · Límite de alias y método', () => {
  test('CA-3: rechaza una operación con más de 10 alias', async () => {
    const respuesta = await agente()
      .post('/graphql')
      .send({ query: consultaConAlias(11) });

    assert.equal(respuesta.status, 400);

    const error = respuesta.body.errors?.find(
      (item: { extensions?: { code?: string } }) =>
        item.extensions?.code === 'GRAPHQL_VALIDATION_FAILED'
    );

    assert.ok(error, 'La operación con 11 alias no fue rechazada.');
    assert.match(error.message, /alias/i);
  });

  test('CA-3: cuenta los alias usados dentro de fragmentos', async () => {
    const consulta = `
      query {
        a0: productos(limit: 1) { id }
        a1: productos(limit: 1) { id }
        a2: productos(limit: 1) { id }
        a3: productos(limit: 1) { id }
        a4: productos(limit: 1) { id }
        a5: productos(limit: 1) { id }
        ...AliasDelFragmento
      }

      fragment AliasDelFragmento on Query {
        a6: productos(limit: 1) { id }
        a7: productos(limit: 1) { id }
        a8: productos(limit: 1) { id }
        a9: productos(limit: 1) { id }
        a10: productos(limit: 1) { id }
      }
    `;

    const respuesta = await agente().post('/graphql').send({ query: consulta });

    assert.equal(respuesta.status, 400);

    const error = respuesta.body.errors?.find(
      (item: { extensions?: { code?: string } }) =>
        item.extensions?.code === 'GRAPHQL_VALIDATION_FAILED'
    );

    assert.ok(error, 'Los alias dentro de fragmentos no se contaron.');
    assert.match(error.message, /alias/i);
  });

  test('CA-5: GET /graphql responde 405', async () => {
    const respuesta = await agente().get('/graphql');

    assert.equal(respuesta.status, 405);
    assert.equal(
      respuesta.body.errors?.[0]?.extensions?.code,
      'METHOD_NOT_ALLOWED'
    );
  });
});
