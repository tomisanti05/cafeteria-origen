import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  agente,
  prepararBase,
  login,
  crearUsuarioDePrueba,
  consultar,
} from './helpers';

/**
 * Tests de autenticación.
 *
 * NO dependen de las contraseñas de la carga inicial: cada usuario de prueba
 * se crea con una contraseña conocida. Así el grupo puede cambiar (o
 * strengthen) las credenciales de ejemplo sin romper la suite.
 */

describe('Autenticación', () => {
  before(async () => {
    await prepararBase();
  });

  test('CA-1: el login con credenciales válidas devuelve la sesión', async () => {
    await crearUsuarioDePrueba('func_admin', 'Clave_Funcional_2024!', 'admin');
    const res = await login(agente(), 'func_admin', 'Clave_Funcional_2024!');

    assert.equal(res.status, 200);
    assert.equal(res.body.data.login.usuario, 'func_admin');
    assert.equal(res.body.data.login.nombre, 'Usuario de prueba');
    assert.equal(res.body.data.login.rol, 'ADMIN');
  });

  test('CA-3: la query yo devuelve el usuario de la sesión', async () => {
    await crearUsuarioDePrueba('func_barista', 'Clave_Funcional_2024!', 'barista');

    const http = agente();
    await login(http, 'func_barista', 'Clave_Funcional_2024!');

    const res = await consultar(
      http,
      'query Yo { yo { id usuario nombre rol } }'
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.yo.usuario, 'func_barista');
    assert.equal(res.body.data.yo.rol, 'BARISTA');
  });

  test('CA-2: un password incorrecto es rechazado con error genérico', async () => {
    await crearUsuarioDePrueba('func_mal', 'Clave_Funcional_2024!', 'barista');
    const res = await login(agente(), 'func_mal', 'contraseña-equivocada');
    assert.equal(res.status, 200);
    assert.equal(res.body.errors[0].extensions.code, 'UNAUTHENTICATED');
  });

  test('CA-2: un usuario inexistente recibe el mismo error que un password incorrecto', async () => {
    const res = await login(agente(), 'usuario-fantasma', 'loquesea');
    assert.equal(res.status, 200);
    assert.equal(res.body.errors[0].extensions.code, 'UNAUTHENTICATED');
  });

  test('CA-3: sin sesión, yo devuelve null', async () => {
    const res = await consultar(agente(), 'query Yo { yo { id usuario } }');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.yo, null);
  });

  test('CA-4: el logout invalida la sesión en el servidor', async () => {
    await crearUsuarioDePrueba('func_logout', 'Clave_Funcional_2024!', 'mozo');

    const http = agente();
    await login(http, 'func_logout', 'Clave_Funcional_2024!');

    const logout = await consultar(http, 'mutation Logout { logout }');
    assert.equal(logout.status, 200);
    assert.equal(logout.body.data.logout, true);

    const yo = await consultar(http, 'query Yo { yo { id usuario } }');
    assert.equal(yo.body.data.yo, null);
  });
});
