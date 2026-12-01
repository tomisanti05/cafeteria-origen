import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validarTransicionEstado,
  estadoGraphQLASql,
  estadoSqlAGraphQL,
} from '../src/graphql/transiciones';

describe('Máquina de transiciones de estado de pedidos', () => {
  test('CA-3: permite avance secuencial PENDIENTE -> EN_PREPARACION -> LISTO -> ENTREGADO', () => {
    assert.doesNotThrow(() => validarTransicionEstado('PENDIENTE', 'EN_PREPARACION'));
    assert.doesNotThrow(() => validarTransicionEstado('EN_PREPARACION', 'LISTO'));
    assert.doesNotThrow(() => validarTransicionEstado('LISTO', 'ENTREGADO'));
  });

  test('CA-4: permite CANCELADO únicamente desde PENDIENTE', () => {
    assert.doesNotThrow(() => validarTransicionEstado('PENDIENTE', 'CANCELADO'));
  });

  test('CA-5: rechaza transiciones inválidas o saltos de estado', () => {
    assert.throws(() => validarTransicionEstado('PENDIENTE', 'LISTO'));
    assert.throws(() => validarTransicionEstado('PENDIENTE', 'ENTREGADO'));
    assert.throws(() => validarTransicionEstado('EN_PREPARACION', 'CANCELADO'));
    assert.throws(() => validarTransicionEstado('EN_PREPARACION', 'PENDIENTE'));
    assert.throws(() => validarTransicionEstado('LISTO', 'CANCELADO'));
    assert.throws(() => validarTransicionEstado('ENTREGADO', 'PENDIENTE'));
    assert.throws(() => validarTransicionEstado('CANCELADO', 'PENDIENTE'));
  });

  test('CA-3: mapea correctamente estados entre GraphQL y PostgreSQL', () => {
    assert.equal(estadoGraphQLASql('PENDIENTE'), 'abierto');
    assert.equal(estadoGraphQLASql('EN_PREPARACION'), 'preparando');
    assert.equal(estadoGraphQLASql('LISTO'), 'listo');
    assert.equal(estadoGraphQLASql('ENTREGADO'), 'entregado');
    assert.equal(estadoGraphQLASql('CANCELADO'), 'cancelado');

    assert.equal(estadoSqlAGraphQL('abierto'), 'PENDIENTE');
    assert.equal(estadoSqlAGraphQL('preparando'), 'EN_PREPARACION');
    assert.equal(estadoSqlAGraphQL('listo'), 'LISTO');
    assert.equal(estadoSqlAGraphQL('entregado'), 'ENTREGADO');
    assert.equal(estadoSqlAGraphQL('cancelado'), 'CANCELADO');
  });
});
