import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { agente, prepararBase, productoPorNombre } from './helpers';
import { consultar } from './helpers';

const CAMPOS_PRODUCTO = `
  id
  tipo
  nombre
  tamanio
  gramosCafe
  precio
  variedad { nombre descripcion }
`;

interface ProductoGraphQL {
  id: string;
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';
  nombre: string;
  precio: number;
  variedad: { nombre: string } | null;
}

async function productos(variables?: Record<string, unknown>) {
  return consultar(
    agente(),
    `query Menu($filtro: FiltroProductos, $limit: Int) {
      productos(filtro: $filtro, limit: $limit) { ${CAMPOS_PRODUCTO} }
    }`,
    variables
  );
}

describe('Catálogo de productos', () => {
  before(async () => {
    await prepararBase();
  });

  test('CA-1: la query productos devuelve el catálogo completo', async () => {
    const res = await productos();
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data.productos));
    assert.equal(res.body.data.productos.length, 20, 'el catálogo tiene 20 productos');
  });

  test('CA-1: el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const res = await productos();
    const nombres = res.body.data.productos.map((p: ProductoGraphQL) => p.nombre);

    assert.ok(nombres.includes('Espresso Pocillo Colombia'));
    assert.ok(nombres.includes('Filtrado Taza grande Etiopía'));
    assert.ok(nombres.includes('Muffin de chocolate'));
    assert.ok(nombres.includes('Porción de torta selva negra'));
  });

  test('CA-2: el filtro tipo EXPRESO devuelve los 9 espressos', async () => {
    const res = await productos({ filtro: { tipo: 'EXPRESO' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.productos.length, 9);
    assert.ok(res.body.data.productos.every((p: ProductoGraphQL) => p.tipo === 'EXPRESO'));
  });

  test('CA-2: el filtro tipo PASTELERIA devuelve 2 productos', async () => {
    const res = await productos({ filtro: { tipo: 'PASTELERIA' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.productos.length, 2);
  });

  test('CA-2: el filtro origen Colombia devuelve 6 productos', async () => {
    const res = await productos({ filtro: { origen: 'Colombia' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.productos.length, 6, '3 tamaños de espresso + 3 de filtrado');
    assert.ok(res.body.data.productos.every((p: ProductoGraphQL) => p.variedad?.nombre === 'Colombia'));
  });

  test('CA-2: texto, precioMax y limit se aplican juntos', async () => {
    const res = await productos({
      filtro: { tipo: 'EXPRESO', origen: 'Brasil', texto: 'Pocillo', precioMax: 5100 },
      limit: 5,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.productos.length, 1);
    assert.equal(res.body.data.productos[0].nombre, 'Espresso Pocillo Brasil');
  });

  test('CA-2: limit fuera de 1..50 responde BAD_USER_INPUT', async () => {
    const res = await productos({ limit: 51 });
    assert.equal(res.status, 200);
    assert.equal(res.body.errors[0].extensions.code, 'BAD_USER_INPUT');
  });

  test('CA-1: el precio final se calcula como costo del café + precio base', async () => {
    const res = await productos();
    const producto = res.body.data.productos.find(
      (p: ProductoGraphQL) => p.nombre === 'Espresso Pocillo Brasil'
    );

    // 18 g x $140 + $2500 de precio base
    assert.equal(Number(producto.precio), 5020);
  });

  test('CA-1: los precios del parcial se respetan en todo el catálogo', async () => {
    const res = await productos();
    const porNombre: Record<string, number> = {};
    res.body.data.productos.forEach((p: ProductoGraphQL) => {
      porNombre[p.nombre] = Number(p.precio);
    });

    assert.equal(porNombre['Espresso Pocillo Brasil'], 5020);
    assert.equal(porNombre['Espresso Taza grande Etiopía'], 11140);
    assert.equal(porNombre['Filtrado Pocillo Brasil'], 4040);
    assert.equal(porNombre['Filtrado Taza grande Etiopía'], 9200);
    assert.equal(porNombre['Muffin de chocolate'], 2500);
    assert.equal(porNombre['Porción de torta selva negra'], 4200);
  });

  test('CA-3: producto por id devuelve el producto', async () => {
    const brasil = await productoPorNombre('Espresso Pocillo Brasil');

    const res = await consultar(
      agente(),
      `query Producto($id: ID!) { producto(id: $id) { ${CAMPOS_PRODUCTO} } }`,
      { id: String(brasil.id) }
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.producto.id, String(brasil.id));
    assert.equal(res.body.data.producto.tipo, 'EXPRESO');
  });

  test('CA-3: producto inexistente responde NOT_FOUND', async () => {
    const res = await consultar(
      agente(),
      `query { producto(id: "99999") { id nombre } }`
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.errors[0].extensions.code, 'NOT_FOUND');
  });

  test('CA-3: producto con id no entero responde BAD_USER_INPUT', async () => {
    const res = await consultar(
      agente(),
      `query { producto(id: "abc") { id nombre } }`
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.errors[0].extensions.code, 'BAD_USER_INPUT');
  });
});
