/// <reference lib="dom" />
import { test, expect } from '@playwright/test';

async function graphql(
  request: import('@playwright/test').APIRequestContext,
  query: string,
  variables: Record<string, unknown> = {}
) {
  const res = await request.post('/graphql', {
    data: { query, variables },
    headers: { 'Content-Type': 'application/json' },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.errors).toBeUndefined();
  return body.data;
}

async function preparar(request: import('@playwright/test').APIRequestContext) {
  await graphql(request, 'mutation { resetear }');
  await graphql(request, 'mutation { sembrar }');
}

const CARRITO = [
  { id: '1', nombre: 'Espresso Pocillo Brasil', precio: 5020, cantidad: 2 },
  { id: '19', nombre: 'Muffin de chocolate', precio: 2500, cantidad: 1 },
];
const TOTAL_CARRITO = 5020 * 2 + 2500;

test.describe('E2E Pedido público', () => {
  test('CA-1: el cliente envía el carrito y el pedido queda creado', async ({ page, request }) => {
    await preparar(request);
    await page.addInitScript((carrito) => {
      window.localStorage.setItem('origen.carrito', JSON.stringify(carrito));
    }, CARRITO);

    await page.goto('/index.html#pedido');

    await expect(page.locator('#carrito .cart-item')).toHaveCount(2);
    await expect(page.locator('#resumen-total')).toContainText('12.540');

    await page.fill('#pedido-mesa', '4');
    await page.click('#form-pedido button[type="submit"]');

    const feedback = page.locator('#pedido-feedback');
    await expect(feedback).toHaveClass(/is-ok/);
    const texto = await feedback.textContent();
    const match = texto?.match(/#(\d+)/);
    expect(match, `El feedback no muestra el id del pedido: "${texto}"`).toBeTruthy();
    const pedidoId = match![1];

    await expect(page.locator('#carrito')).toContainText('El carrito está vacío');

    const datos = await graphql(
      request,
      `query Verificar($id: ID!) {
        pedido(id: $id) {
          estado
          total
          mesa { numero }
          items { cantidad }
        }
      }`,
      { id: pedidoId }
    );
    expect(datos.pedido.estado).toBe('PENDIENTE');
    expect(Number(datos.pedido.total)).toBe(TOTAL_CARRITO);
    expect(datos.pedido.mesa.numero).toBe(4);
    expect(datos.pedido.items.length).toBe(2);
  });

  test('CA-2: un pedido rechazado conserva el carrito', async ({ page, request }) => {
    await preparar(request);
    const carritoMalo = [
      { id: '999999', nombre: 'Producto inexistente', precio: 100, cantidad: 3 },
    ];
    await page.addInitScript((carrito) => {
      window.localStorage.setItem('origen.carrito', JSON.stringify(carrito));
    }, carritoMalo);

    await page.goto('/index.html#pedido');

    await page.fill('#pedido-mesa', '2');
    await page.click('#form-pedido button[type="submit"]');

    const feedback = page.locator('#pedido-feedback');
    await expect(feedback).toHaveClass(/is-error/);
    await expect(feedback).toContainText('No pudimos enviar el pedido');

    await expect(page.locator('#carrito .cart-item')).toHaveCount(1);
    const carrito = await page.evaluate(() => window.localStorage.getItem('origen.carrito'));
    expect(JSON.parse(carrito ?? '[]').length).toBe(1);
  });

  test('CA-3: el menú carga por /graphql con filtros', async ({ page, request }) => {
    await preparar(request);

    const peticionesRest = [];
    const operacionesMenu = [];
    page.on('request', (req) => {
      if (req.method() === 'GET' && req.url().includes('/api/productos')) {
        peticionesRest.push(req.url());
      }
      if (req.method() === 'POST' && req.url().endsWith('/graphql')) {
        const cuerpo = req.postData() ?? '';
        if (cuerpo.includes('Menu')) operacionesMenu.push(cuerpo);
      }
    });

    await page.goto('/index.html');

    await page.click('.chip[data-tipo="espresso"]');
    await page.fill('#filtro-busqueda', 'Colombia');

    await expect
      .poll(() => operacionesMenu.length, { timeout: 5000 })
      .toBeGreaterThanOrEqual(2);
    expect(peticionesRest.length, 'El menú sigue pegando a REST /api/productos').toBe(0);
  });

  test('CA-4: el cliente sigue su pedido por id, con y sin mesa', async ({ page, request }) => {
    await preparar(request);

    const creado = await graphql(
      request,
      `mutation CrearParaSeguir($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id }
      }`,
      { input: { mesaId: 5, items: [{ productoId: '1', cantidad: 2 }] } }
    );
    const pedidoId = creado.crearPedido.id;

    const sinMesa = await graphql(
      request,
      `mutation CrearParaRetirar($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id }
      }`,
      { input: { items: [{ productoId: '19', cantidad: 1 }] } }
    );
    const pedidoSinMesa = sinMesa.crearPedido.id;

    await page.goto('/index.html#seguimiento');

    await page.fill('#seguir-id', pedidoId);
    await page.click('#form-seguimiento button[type="submit"]');

    const resultado = page.locator('#seguir-resultado');
    await expect(resultado).toContainText('PENDIENTE');
    await expect(resultado).toContainText('Espresso Pocillo Brasil × 2');
    await expect(resultado).toContainText('10.040');
    await expect(resultado).toContainText('Mesa 5');

    await page.fill('#seguir-id', pedidoSinMesa);
    await page.click('#form-seguimiento button[type="submit"]');
    await expect(resultado).toContainText('Para retirar');
    await expect(resultado).toContainText('Muffin de chocolate × 1');

    await page.fill('#seguir-id', '999999999');
    await page.click('#form-seguimiento button[type="submit"]');
    await expect(page.locator('#seguir-feedback')).toContainText('No encontramos un pedido');
  });
});
