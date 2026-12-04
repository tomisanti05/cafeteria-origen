import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  agente,
  consultar,
  crearUsuarioDePrueba,
  login,
  prepararBase,
  productoPorNombre,
} from './helpers';

const CAMPOS_PEDIDO = `
  id
  cliente
  estado
  total
  creadoEn
  mesa {
    id
    numero
  }
  items {
    cantidad
    subtotal
    producto {
      id
      nombre
    }
  }
`;

const CREAR_PEDIDO = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      ${CAMPOS_PEDIDO}
    }
  }
`;

async function crearAdminConSesion() {
  const admin = agente();
  await crearUsuarioDePrueba('admin_pedidos_test', 'ClaveSegura123', 'admin');
  const sesion = await login(admin, 'admin_pedidos_test', 'ClaveSegura123');
  assert.equal(sesion.body.errors, undefined);
  return admin;
}

describe('Pedidos', () => {
  before(async () => {
    await prepararBase();
  });

  test('crearPedido calcula el total del pedido', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
    const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

    const res = await consultar(
      agente(),
      CREAR_PEDIDO,
      {
        input: {
          mesaId: 3,
          cliente: 'Ana',
          items: [
            { productoId: espresso.id, cantidad: 2 },
            { productoId: muffin.id, cantidad: 1 },
          ],
        },
      }
    );

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.crearPedido.mesa.numero, 3);
    assert.equal(res.body.data.crearPedido.cliente, 'Ana');
    assert.equal(res.body.data.crearPedido.estado, 'PENDIENTE');
    // 5740 x 2 + 2500 x 1 = 13980
    assert.equal(res.body.data.crearPedido.total, 13980);
    assert.equal(res.body.data.crearPedido.items.length, 2);
  });

  test('el total es la suma de calcularPrecio() por cantidad', async () => {
    const filtrado = await productoPorNombre('Filtrado Taza grande Brasil'); // $6700

    const res = await consultar(
      agente(),
      CREAR_PEDIDO,
      {
        input: {
          mesaId: 1,
          cliente: 'Beto',
          items: [{ productoId: filtrado.id, cantidad: 3 }],
        },
      }
    );

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.crearPedido.total, 6700 * 3);
  });

  test('pedidos lista los pedidos de todas las mesas', async () => {
    const admin = await crearAdminConSesion();
    const res = await consultar(
      admin,
      `query Pedidos { pedidos(limit: 50) { id estado total } }`
    );

    assert.equal(res.body.errors, undefined);
    assert.ok(Array.isArray(res.body.data.pedidos));
    assert.ok(res.body.data.pedidos.length >= 2);
  });

  test('pedido(id) devuelve el pedido con sus items', async () => {
    const etiopia = await productoPorNombre('Espresso Taza grande Etiopía'); // $11140

    const creado = await consultar(
      agente(),
      CREAR_PEDIDO,
      {
        input: {
          mesaId: 7,
          cliente: 'Caro',
          items: [{ productoId: etiopia.id, cantidad: 1 }],
        },
      }
    );

    assert.equal(creado.body.errors, undefined);
    const id = creado.body.data.crearPedido.id;

    const res = await consultar(
      agente(),
      `query Pedido($id: ID!) {
        pedido(id: $id) {
          ${CAMPOS_PEDIDO}
        }
      }`,
      { id }
    );

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.pedido.cliente, 'Caro');
    assert.equal(res.body.data.pedido.items.length, 1);
    assert.equal(res.body.data.pedido.total, 11140);
  });

  test('el estado de un pedido se puede actualizar', async () => {
    const colombia = await productoPorNombre('Espresso Pocillo Colombia');
    const admin = await crearAdminConSesion();

    const creado = await consultar(
      agente(),
      CREAR_PEDIDO,
      {
        input: {
          mesaId: 2,
          cliente: 'Dani',
          items: [{ productoId: colombia.id, cantidad: 1 }],
        },
      }
    );

    assert.equal(creado.body.errors, undefined);
    const id = creado.body.data.crearPedido.id;

    const res = await consultar(
      admin,
      `mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
        cambiarEstadoPedido(id: $id, estado: $estado) {
          id
          estado
        }
      }`,
      { id, estado: 'EN_PREPARACION' }
    );

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.cambiarEstadoPedido.estado, 'EN_PREPARACION');
  });
});
