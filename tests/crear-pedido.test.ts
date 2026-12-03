import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { agente, prepararBase, productoPorNombre, limpiarDatosDePrueba } from './helpers';
import * as db from '../src/db';

interface RespuestaGraphQL {
  body: {
    data?: Record<string, unknown> | null;
    errors?: Array<{ message: string; extensions?: { code?: string } }>;
  };
}

const MUTATION_CREAR = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
      mesa { id numero }
    }
  }
`;

async function crearPedido(
  input: Record<string, unknown>
): Promise<RespuestaGraphQL> {
  return agente().post('/graphql').send({ query: MUTATION_CREAR, variables: { input } });
}

async function contarPedidos(): Promise<number> {
  const { rows } = await db.query<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM pedidos'
  );
  return Number(rows[0].total);
}

describe('Mutation.crearPedido (integración HTTP contra /graphql)', () => {
  before(async () => {
    await prepararBase();
    await limpiarDatosDePrueba();
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('CA-1: crea un pedido válido en PENDIENTE con el total de calcularPrecio()', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
    const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

    const res = await crearPedido({
      mesaId: 4,
      items: [
        { productoId: String(espresso.id), cantidad: 2 },
        { productoId: String(muffin.id), cantidad: 1 },
      ],
    });

    assert.equal(res.body.errors, undefined);
    const pedido = res.body.data?.crearPedido as {
      id: string;
      estado: string;
      total: number;
      mesa: { numero: number } | null;
    };
    assert.ok(pedido.id);
    assert.equal(pedido.estado, 'PENDIENTE');
    // 5740 x 2 + 2500 x 1 = 13980
    assert.equal(pedido.total, 13980);
    assert.equal(pedido.mesa?.numero, 4);

    const { rows } = await db.query<{ estado: string }>(
      'SELECT estado FROM pedidos WHERE id = $1',
      [Number(pedido.id)]
    );
    assert.equal(rows[0].estado, 'abierto');
  });

  test('CA-2: crea un pedido sin mesa (para retirar) con mesa null', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia');

    const res = await crearPedido({
      items: [{ productoId: String(espresso.id), cantidad: 1 }],
    });

    assert.equal(res.body.errors, undefined);
    const pedido = res.body.data?.crearPedido as {
      mesa: { numero: number } | null;
    };
    assert.equal(pedido.mesa, null);
  });

  test('CA-3: rechaza cantidad fuera de 1..20 con BAD_USER_INPUT y no crea el pedido', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia');
    const antes = await contarPedidos();

    for (const cantidad of [0, -5, 21]) {
      const res = await crearPedido({
        mesaId: 1,
        items: [{ productoId: String(espresso.id), cantidad }],
      });
      const error = res.body.errors?.[0];
      assert.ok(error, `cantidad ${cantidad}: se esperaba un error GraphQL`);
      assert.equal(error?.extensions?.code, 'BAD_USER_INPUT');
    }

    assert.equal(await contarPedidos(), antes, 'no debe crear pedidos rechazados');
  });

  test('CA-4: rechaza 0 ítems y más de 20 ítems con BAD_USER_INPUT', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia');
    const antes = await contarPedidos();

    const sinItems = await crearPedido({ mesaId: 1, items: [] });
    assert.equal(sinItems.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');

    const demasiados = await crearPedido({
      mesaId: 1,
      items: Array.from({ length: 21 }, () => ({
        productoId: String(espresso.id),
        cantidad: 1,
      })),
    });
    assert.equal(demasiados.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');

    assert.equal(await contarPedidos(), antes);
  });

  test('CA-5: rechaza un producto inexistente con BAD_USER_INPUT y no crea el pedido', async () => {
    const antes = await contarPedidos();

    const res = await crearPedido({
      mesaId: 2,
      items: [{ productoId: '999999', cantidad: 1 }],
    });

    const error = res.body.errors?.[0];
    assert.ok(error, 'se esperaba un error GraphQL');
    assert.equal(error?.extensions?.code, 'BAD_USER_INPUT');
    assert.equal(await contarPedidos(), antes, 'no debe crear el pedido');
  });

  test('CA-6: rechaza mesaId fuera de rango con BAD_USER_INPUT', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia');
    const antes = await contarPedidos();

    for (const mesaId of [0, -1, 1000]) {
      const res = await crearPedido({
        mesaId,
        items: [{ productoId: String(espresso.id), cantidad: 1 }],
      });
      assert.equal(
        res.body.errors?.[0]?.extensions?.code,
        'BAD_USER_INPUT',
        `mesaId ${mesaId} debe ser rechazado`
      );
    }

    assert.equal(await contarPedidos(), antes);
  });

  test('CA-7: no queda ningún pedido de prueba con cantidades no positivas en la base', async () => {
    const { rows } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM pedido_items WHERE cantidad <= 0'
    );
    assert.equal(Number(rows[0].total), 0, 'no debe haber cantidades no positivas guardadas');
  });
});
