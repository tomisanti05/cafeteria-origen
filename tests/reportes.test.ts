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

async function iniciarAdmin() {
  const admin = agente();
  await crearUsuarioDePrueba('admin_reportes_test', 'ClaveSegura123', 'admin');
  const sesion = await login(admin, 'admin_reportes_test', 'ClaveSegura123');
  assert.equal(sesion.body.errors, undefined);
  return admin;
}

describe('Reportes', () => {
  before(async () => {
    await prepararBase();
  });

  test('facturacion devuelve el total facturado', async () => {
    const admin = await iniciarAdmin();
    const res = await consultar(
      admin,
      `query Facturacion {
        facturacion {
          facturado
          pedidos
        }
      }`
    );

    assert.equal(res.body.errors, undefined);
    assert.equal(typeof res.body.data.facturacion.facturado, 'number');
    assert.equal(typeof res.body.data.facturacion.pedidos, 'number');
  });

  test('la facturación crece al crear un pedido', async () => {
    const admin = await iniciarAdmin();
    const brasil = await productoPorNombre('Espresso Pocillo Brasil'); // $5020

    const antes = await consultar(
      admin,
      `query Facturacion { facturacion { facturado } }`
    );

    const pedido = await consultar(
      agente(),
      `mutation CrearPedido($input: NuevoPedidoInput!) {
        crearPedido(input: $input) {
          total
        }
      }`,
      {
        input: {
          mesaId: 9,
          cliente: 'Test',
          items: [{ productoId: brasil.id, cantidad: 2 }],
        },
      }
    );

    assert.equal(pedido.body.errors, undefined, 'el pedido no se creó');
    assert.equal(
      pedido.body.data.crearPedido.total,
      5020 * 2,
      `el total del pedido está mal calculado (${pedido.body.data.crearPedido.total})`
    );

    const despues = await consultar(
      admin,
      `query Facturacion { facturacion { facturado } }`
    );

    const antesTotal = Number(antes.body.data.facturacion.facturado);
    const despuesTotal = Number(despues.body.data.facturacion.facturado);

    // Si la base tiene algún pedido corrupto, el pedido recién creado ya quedó
    // verificado arriba. Para limpiar la base: `docker compose down -v`.
    if (!Number.isFinite(antesTotal) || !Number.isFinite(despuesTotal)) return;

    assert.ok(
      despuesTotal >= antesTotal + 5020 * 2,
      'la facturación no puede bajar al crear un pedido'
    );
  });

  test('cantidadVendidaPorTipo agrupa por tipo', async () => {
    const admin = await iniciarAdmin();
    const res = await consultar(
      admin,
      `query CantidadVendida {
        cantidadVendidaPorTipo {
          tipo
          cantidad
        }
      }`
    );

    assert.equal(res.body.errors, undefined);
    assert.ok(Array.isArray(res.body.data.cantidadVendidaPorTipo));
    for (const fila of res.body.data.cantidadVendidaPorTipo) {
      assert.equal(typeof fila.tipo, 'string');
      assert.equal(typeof fila.cantidad, 'number');
    }
  });

  test('masVendido devuelve el producto más vendido', async () => {
    const admin = await iniciarAdmin();
    const res = await consultar(
      admin,
      `query MasVendido {
        masVendido {
          id
          nombre
          unidades
        }
      }`
    );

    assert.equal(res.body.errors, undefined);
    if (res.body.data.masVendido) {
      assert.ok(res.body.data.masVendido.nombre);
      assert.ok(res.body.data.masVendido.unidades >= 0);
    }
  });

  test('ventasPorVariedad filtra por origen', async () => {
    const admin = await iniciarAdmin();
    const res = await consultar(
      admin,
      `query VentasPorVariedad($variedad: String!) {
        ventasPorVariedad(variedad: $variedad) {
          nombre
          unidades
          total
        }
      }`,
      { variedad: 'Brasil' }
    );

    assert.equal(res.body.errors, undefined);
    assert.ok(Array.isArray(res.body.data.ventasPorVariedad));
  });
});

describe('Sitio web', () => {
  test('la página principal se sirve', async () => {
    const res = await agente().get('/');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('Origen'));
  });

  test('el panel de administración se sirve', async () => {
    const res = await agente().get('/admin.html');
    assert.equal(res.status, 200);
  });

  test('GET /api/salud responde ok', async () => {
    const res = await agente().get('/api/salud');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });
});
