/**
 * =============================================================================
 * ENTORNO E2E — Cafetería Origen (change openspec/changes/entorno-e2e)
 * =============================================================================
 *
 * Cubre los escenarios de la spec entorno-e2e:
 *
 *   CA-1  el E2E corre contra una app en NODE_ENV=test que expone
 *         resetear/sembrar (override docker-compose.e2e.yml solo sobre app).
 *   CA-2  la preparación del entorno de test elimina usuarios con contraseña
 *         sin hash bcrypt (y conserva los hasheados).
 *   CA-2b la limpieza nunca corre fuera de NODE_ENV=test (no-op en dev/prod).
 *   CA-3  el mecanismo completo se ejecuta con un único comando
 *         (npm run e2e: compose con override + --wait + playwright test).
 *
 * Se corre dentro del contenedor (la base no publica puertos en el host):
 *
 *   docker compose exec app node --import tsx --test tests/entorno-e2e.test.ts
 * =============================================================================
 */

import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'node:child_process';
import bcrypt from 'bcryptjs';

import * as db from '../src/db';

const RESIDUO_PLANO = 'e2e_residuo_plano';
const RESIDUO_HASHADO = 'e2e_residuo_hashado';
const HASH_RESIDUO = bcrypt.hashSync('clave_hashada_2024', 4);

async function sembrarResiduos(): Promise<void> {
  await db.query('DELETE FROM usuarios WHERE username = ANY(ARRAY[$1, $2])', [
    RESIDUO_PLANO,
    RESIDUO_HASHADO,
  ]);
  await db.query(
    'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4)',
    [RESIDUO_PLANO, 'texto_plano', 'barista', 'Residuo sin hash']
  );
  await db.query(
    'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4)',
    [RESIDUO_HASHADO, HASH_RESIDUO, 'barista', 'Residuo hasheado']
  );
}

/** Password actual de un usuario (null si no existe). */
async function passwordDe(username: string): Promise<string | null> {
  const { rows } = await db.query<{ password: string }>(
    'SELECT password FROM usuarios WHERE username = $1',
    [username]
  );
  return rows.length > 0 ? rows[0].password : null;
}

/**
 * Corre la preparación del entorno (`inicializarBase`) en un proceso aparte
 * con el NODE_ENV indicado, como haría `arrancar()` al levantar el server.
 */
function correrPreparacion(nodeEnv: string): void {
  const codigo = `
    import("./src/inicializar.ts").then(async ({ inicializarBase }) => {
      await inicializarBase();
      console.log("preparacion-ok");
    }).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  `;
  const salida = execFileSync(
    process.execPath,
    ['--import', 'tsx', '-e', codigo],
    {
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: nodeEnv },
    }
  );
  assert.ok(salida.includes('preparacion-ok'), `La preparación falló con NODE_ENV=${nodeEnv}`);
}

after(async () => {
  await db.query('DELETE FROM usuarios WHERE username = ANY(ARRAY[$1, $2])', [
    RESIDUO_PLANO,
    RESIDUO_HASHADO,
  ]);
});

describe('Entorno E2E (override compose, limpieza de residuos, comando único)', () => {
  test('CA-1: existe el override docker-compose.e2e.yml que pone solo app en NODE_ENV=test', () => {
    const ruta = path.join(__dirname, '..', 'docker-compose.e2e.yml');
    assert.ok(fs.existsSync(ruta), 'Falta docker-compose.e2e.yml');

    const override = fs.readFileSync(ruta, 'utf8');
    assert.match(override, /app:\s*$/m, 'El override debe declarar el servicio app');
    assert.match(
      override, /NODE_ENV:\s*test/, 'El override debe poner NODE_ENV: test en app'
    );
    assert.doesNotMatch(
      override, /^\s{2}db:/m, 'El override no debe redeclarar el servicio db (base compartida)'
    );

    // El stack base queda intacto: development.
    const base = fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8');
    assert.match(base, /NODE_ENV:\s*development/, 'docker-compose.yml base no debe modificarse');
  });

  test('CA-2: la preparación con NODE_ENV=test elimina solo los usuarios sin hash bcrypt', async () => {
    await sembrarResiduos();
    correrPreparacion('test');

    const plano = await passwordDe(RESIDUO_PLANO);
    assert.equal(plano, null, 'El usuario con contraseña en texto plano debía eliminarse');

    const hashado = await passwordDe(RESIDUO_HASHADO);
    assert.equal(hashado, HASH_RESIDUO, 'El usuario con hash bcrypt debía conservarse igual');
  });

  test('CA-2b: fuera de NODE_ENV=test la limpieza es no-op (no se borra nada)', async () => {
    await sembrarResiduos();
    correrPreparacion('development');

    const plano = await passwordDe(RESIDUO_PLANO);
    assert.equal(
      plano, 'texto_plano',
      'En development la preparación no debe ejecutar ningún DELETE sobre usuarios'
    );

    const hashado = await passwordDe(RESIDUO_HASHADO);
    assert.equal(hashado, HASH_RESIDUO, 'El usuario con hash tampoco debía tocarse');
  });

  test('CA-3: npm run e2e es el único comando del flujo E2E', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')
    ) as { scripts?: Record<string, string> };

    const e2e = pkg.scripts?.e2e;
    assert.ok(e2e, 'Falta el script "e2e" en package.json');

    assert.ok(e2e.includes('docker-compose.yml'), 'Debe levantar el stack base');
    assert.ok(
      e2e.includes('docker-compose.e2e.yml'),
      'Debe aplicar el override con NODE_ENV=test'
    );
    assert.ok(e2e.includes('--wait'), 'Debe esperar el healthcheck antes de correr Playwright');
    assert.ok(e2e.includes('playwright test'), 'Debe correr la suite E2E de Playwright');
  });
});
