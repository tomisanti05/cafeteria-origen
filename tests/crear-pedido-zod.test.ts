import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { esquemaNuevoPedido } from '../src/graphql/esquemas-pedido';

describe('Esquema Zod de crearPedido (unitarios)', () => {
  test('CA-2: acepta mesaId null (pedido para retirar) y mesaId válido', () => {
    const items = [{ productoId: '1', cantidad: 2 }];

    const sinMesa = esquemaNuevoPedido.safeParse({ mesaId: null, items });
    assert.ok(sinMesa.success, 'mesaId: null debe ser válido');

    const mesaValida = esquemaNuevoPedido.safeParse({ mesaId: 4, items });
    assert.ok(mesaValida.success, 'mesaId: 4 debe ser válido');
  });

  test('CA-3: rechaza cantidades fuera de 1..20', () => {
    for (const cantidad of [0, -5, 21, 1.5]) {
      const resultado = esquemaNuevoPedido.safeParse({
        mesaId: 1,
        items: [{ productoId: '1', cantidad }],
      });
      assert.ok(
        !resultado.success,
        `cantidad ${cantidad} debe ser rechazada por el esquema`
      );
    }

    const bordes = esquemaNuevoPedido.safeParse({
      mesaId: 1,
      items: [
        { productoId: '1', cantidad: 1 },
        { productoId: '2', cantidad: 20 },
      ],
    });
    assert.ok(bordes.success, 'cantidad 1 y 20 son válidas');
  });

  test('CA-4: rechaza pedidos sin ítems o con más de 20 ítems', () => {
    const sinItems = esquemaNuevoPedido.safeParse({ mesaId: 1, items: [] });
    assert.ok(!sinItems.success, '0 ítems debe ser rechazado');

    const demasiadosItems = esquemaNuevoPedido.safeParse({
      mesaId: 1,
      items: Array.from({ length: 21 }, () => ({ productoId: '1', cantidad: 1 })),
    });
    assert.ok(!demasiadosItems.success, '21 ítems debe ser rechazado');

    const veinteItems = esquemaNuevoPedido.safeParse({
      mesaId: 1,
      items: Array.from({ length: 20 }, () => ({ productoId: '1', cantidad: 1 })),
    });
    assert.ok(veinteItems.success, '20 ítems es válido');
  });

  test('CA-6: rechaza mesaId fuera de rango y productoId inválido', () => {
    for (const mesaId of [0, -1, 1000, 4.5]) {
      const resultado = esquemaNuevoPedido.safeParse({
        mesaId,
        items: [{ productoId: '1', cantidad: 1 }],
      });
      assert.ok(!resultado.success, `mesaId ${mesaId} debe ser rechazado`);
    }

    const productoInvalido = esquemaNuevoPedido.safeParse({
      mesaId: 1,
      items: [{ productoId: 'abc', cantidad: 1 }],
    });
    assert.ok(!productoInvalido.success, 'productoId no numérico debe ser rechazado');
  });
});
