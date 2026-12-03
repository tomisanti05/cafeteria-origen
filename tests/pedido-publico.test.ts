import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { agente, prepararBase, productoPorNombre, MARCA_PRUEBA, limpiarDatosDePrueba } from './helpers';

const MUTATION_CREAR = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
    }
  }
`;

const QUERY_PEDIDO = `
  query SeguirPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      creadoEn
      mesa { numero }
      items {
        cantidad
        subtotal
        producto { nombre precio }
      }
    }
  }
`;

interface PedidoRespuesta {
  id: string;
  estado: string;
  total: number;
  creadoEn: string;
  mesa: { numero: number } | null;
  items: Array<{ cantidad: number; subtotal: number; producto: { nombre: string; precio: number } }>;
}

/** Crea un pedido con una mutación anónima y devuelve su id. */
async function crearPedidoAnonimo(input: Record<string, unknown>): Promise<string> {
  const res = await agente().post('/graphql').send({
    query: MUTATION_CREAR,
    variables: { input },
  });
  const creado = res.body.data?.crearPedido as { id: string } | undefined;
  if (!creado) throw new Error(`No se pudo crear el pedido de prueba: ${JSON.stringify(res.body.errors)}`);
  return creado.id;
}

async function consultarPedido(id: string) {
  return agente().post('/graphql').send({ query: QUERY_PEDIDO, variables: { id } });
}

describe('Query.pedido (consulta pública, integración HTTP anónima)', () => {
  before(async () => {
    await prepararBase();
    await limpiarDatosDePrueba();
  });

  after(async () => {
    await limpiarDatosDePrueba();
  });

  test('CA-1: un cliente anónimo consulta su pedido con estado, items y total', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
    const muffin = await productoPorNombre('Muffin de chocolate'); // $2500
    const id = await crearPedidoAnonimo({
      mesaId: 6,
      items: [
        { productoId: String(espresso.id), cantidad: 2 },
        { productoId: String(muffin.id), cantidad: 1 },
      ],
    });

    // Sin cookie de sesión: conocer el id alcanza.
    const res = await consultarPedido(id);
    assert.equal(res.body.errors, undefined);
    const pedido = res.body.data?.pedido as PedidoRespuesta;

    assert.equal(pedido.id, id);
    assert.equal(pedido.estado, 'PENDIENTE');
    assert.equal(pedido.total, 5740 * 2 + 2500);
    assert.equal(pedido.mesa?.numero, 6);
    assert.ok(pedido.creadoEn);
    assert.equal(pedido.items.length, 2);
    assert.equal(pedido.items[0].cantidad, 2);
    assert.equal(pedido.items[0].subtotal, 5740 * 2);
    assert.equal(pedido.items[0].producto.precio, 5740);
  });

  test('CA-2: un pedido sin mesa devuelve mesa null', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia');
    const id = await crearPedidoAnonimo({
      items: [{ productoId: String(espresso.id), cantidad: 1 }],
    });

    const res = await consultarPedido(id);
    assert.equal(res.body.errors, undefined);
    const pedido = res.body.data?.pedido as PedidoRespuesta;
    assert.equal(pedido.mesa, null);
    assert.equal(pedido.estado, 'PENDIENTE');
  });

  test('CA-3: un id inexistente responde NOT_FOUND', async () => {
    const res = await consultarPedido('999999999');
    const error = res.body.errors?.[0];
    assert.ok(error, 'se esperaba un error GraphQL');
    assert.equal(error?.extensions?.code, 'NOT_FOUND');
    assert.equal(res.body.data?.pedido ?? null, null);
  });

  test('CA-4: un id inválido responde BAD_USER_INPUT', async () => {
    for (const id of ['0', '-1', 'abc']) {
      const res = await consultarPedido(id);
      const error = res.body.errors?.[0];
      assert.ok(error, `id ${id}: se esperaba un error GraphQL`);
      assert.equal(error?.extensions?.code, 'BAD_USER_INPUT', `id ${id} debe ser rechazado`);
    }
  });
});
