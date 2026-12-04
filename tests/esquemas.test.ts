import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  esquemaCredenciales,
  esquemaFiltrosCatalogo,
  esquemaIdProducto,
} from '../src/graphql/esquemas';

describe('Zod · filtros de catálogo', () => {
  test('acepta filtros válidos y normaliza el texto', () => {
    const filtros = esquemaFiltrosCatalogo.parse({
      tipo: 'EXPRESO',
      origen: 'Colombia',
      texto: '  café  ',
      precioMax: 6000,
      limit: 5,
    });

    assert.deepEqual(filtros, {
      tipo: 'EXPRESO',
      origen: 'Colombia',
      texto: 'café',
      precioMax: 6000,
      limit: 5,
    });
  });

  test('rechaza tipo y origen fuera del catálogo', () => {
    assert.equal(
      esquemaFiltrosCatalogo.safeParse({ tipo: 'EXPRESSO' }).success,
      false
    );
    assert.equal(
      esquemaFiltrosCatalogo.safeParse({ origen: 'Perú' }).success,
      false
    );
  });

  test('rechaza texto vacío, demasiado largo o con caracteres de control', () => {
    assert.equal(esquemaFiltrosCatalogo.safeParse({ texto: '   ' }).success, false);
    assert.equal(
      esquemaFiltrosCatalogo.safeParse({ texto: 'a'.repeat(101) }).success,
      false
    );
    assert.equal(
      esquemaFiltrosCatalogo.safeParse({ texto: 'café\u0000' }).success,
      false
    );
  });

  test('rechaza precios y límites fuera de rango', () => {
    assert.equal(
      esquemaFiltrosCatalogo.safeParse({ precioMax: -1 }).success,
      false
    );
    assert.equal(esquemaFiltrosCatalogo.safeParse({ limit: 0 }).success, false);
    assert.equal(esquemaFiltrosCatalogo.safeParse({ limit: 51 }).success, false);
  });
});

describe('Zod · credenciales de sesión', () => {
  test('normaliza el usuario y acepta una contraseña válida', () => {
    const credenciales = esquemaCredenciales.parse({
      usuario: '  admin  ',
      contrasena: 'ClaveSegura123',
    });

    assert.deepEqual(credenciales, {
      usuario: 'admin',
      contrasena: 'ClaveSegura123',
    });
  });

  test('rechaza usuarios con espacios o caracteres no permitidos', () => {
    assert.equal(
      esquemaCredenciales.safeParse({ usuario: 'ad min', contrasena: 'x' }).success,
      false
    );
    assert.equal(
      esquemaCredenciales.safeParse({ usuario: '', contrasena: 'x' }).success,
      false
    );
  });

  test('rechaza contraseñas vacías o mayores a 72 bytes', () => {
    assert.equal(
      esquemaCredenciales.safeParse({ usuario: 'admin', contrasena: '' }).success,
      false
    );
    assert.equal(
      esquemaCredenciales.safeParse({
        usuario: 'admin',
        contrasena: 'x'.repeat(73),
      }).success,
      false
    );
  });
});

describe('Zod · id de producto', () => {
  test('convierte un ID numérico y rechaza valores inválidos', () => {
    assert.equal(esquemaIdProducto.parse({ id: '12' }).id, 12);
    assert.equal(esquemaIdProducto.safeParse({ id: 'abc' }).success, false);
    assert.equal(esquemaIdProducto.safeParse({ id: '0' }).success, false);
  });
});
