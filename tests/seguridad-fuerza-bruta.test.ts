/**
 * =============================================================================
 * BATERÍA DE TESTS DE SEGURIDAD — fuerza bruta (archivo aislado)
 * =============================================================================
 *
 * Este test va SOLO en su propio archivo a propósito: el rate limiting es un
 * contador en memoria del proceso de Node. Si compartiera proceso con los
 * demás tests de seguridad, el bloqueo por IP que se prueba acá terminaría
 * bloqueando los logins de esa misma suite (y los resultados serían
 * inconsistentes).
 *
 * node --test ejecuta cada archivo en un proceso separado, así que este
 * archivo tiene su propio estado de rate limiting.
 * =============================================================================
 */

import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';

import { agente, prepararBase, login, crearUsuarioDePrueba, limpiarDatosDePrueba } from './helpers';

describe('Seguridad · Fuerza bruta', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    // Borra los usuarios de prueba para no dejar basura en la base.
    await limpiarDatosDePrueba();
  });

  test('el login bloquea los intentos repetidos por IP y usuario', async () => {
    await crearUsuarioDePrueba('sec_brute', 'Sec_Clave_2024!', 'barista');

    const http = agente();
    const INTENTOS = 10;
    let bloqueado = false;
    let retryAfter = 0;

    for (let i = 0; i < INTENTOS; i++) {
      const res = await login(http, 'sec_brute', `intento-fallido-${i}`);

      assert.equal(res.status, 200);
      const codigo = res.body.errors?.[0]?.extensions?.code;
      if (codigo === 'TOO_MANY_REQUESTS') {
        bloqueado = true;
        retryAfter = Number(res.body.errors[0].extensions.retryAfter || 0);
        break;
      }
      assert.equal(codigo, 'UNAUTHENTICATED');
    }

    assert.ok(
      bloqueado,
      `La API aceptó ${INTENTOS} intentos de login fallidos seguidos sin bloquear ni limitar nada ` +
        '(fuerza bruta ilimitada). Aplicá rate limiting en la mutación login.'
    );
    assert.ok(
      retryAfter > 0,
      'La respuesta de bloqueo no informó cuántos segundos esperar (retryAfter).'
    );
  });

  test('el login correcto también queda bloqueado hasta que termina la ventana', async () => {
    const res = await login(agente(), 'sec_brute', 'Sec_Clave_2024!');

    assert.equal(res.status, 200);
    assert.equal(res.body.data?.login, undefined);
    assert.equal(
      res.body.errors?.[0]?.extensions?.code,
      'TOO_MANY_REQUESTS',
      'El login correcto evitó el bloqueo por fuerza bruta.'
    );
  });
});
