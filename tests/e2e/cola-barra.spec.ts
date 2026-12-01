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

test.describe('E2E Cola de Barra', () => {
  test('CA-8: cliente crea pedido y barista lo avanza hasta LISTO en barra.html', async ({
    page,
    request,
  }) => {
    // 1. Reiniciar y sembrar la base de datos en entorno de test
    const resetData = await graphql(request, 'mutation { resetear }');
    expect(resetData.resetear).toBe(true);

    const seedData = await graphql(request, 'mutation { sembrar }');
    expect(seedData.sembrar).toBe(true);

    // 2. Obtener un producto del catálogo y crear un pedido de cliente para Mesa 3
    const prodData = await graphql(request, 'query { productos { id nombre } }');
    expect(prodData.productos.length).toBeGreaterThan(0);
    const producto = prodData.productos[0];

    const pedidoCreado = await graphql(
      request,
      `
        mutation CrearPedidoE2E($input: NuevoPedidoInput!) {
          crearPedido(input: $input) {
            id
            estado
          }
        }
      `,
      {
        input: {
          mesaId: 3,
          items: [{ productoId: producto.id, cantidad: 2 }],
        },
      }
    );
    const pedidoId = pedidoCreado.crearPedido.id;
    expect(pedidoCreado.crearPedido.estado).toBe('PENDIENTE');

    // 3. Barista abre barra.html, inicia sesión y gestiona el pedido
    await page.goto('/barra.html');
    await page.fill('#login-usuario', 'barista');
    await page.fill('#login-contrasena', 'cafe123');
    await page.click('#form-login button[type="submit"]');

    await expect(page.locator('#vista-cola')).toBeVisible();

    const tarjetaPendiente = page.locator(`#lista-pendientes [data-pedido-id="${pedidoId}"]`);
    await expect(tarjetaPendiente).toBeVisible();
    await expect(tarjetaPendiente).toContainText('Mesa 3');
    await expect(tarjetaPendiente).toContainText(`2x ${producto.nombre}`);

    // Avanzar de PENDIENTE -> EN_PREPARACION
    await tarjetaPendiente.getByRole('button', { name: 'Iniciar preparación' }).click();

    const tarjetaEnPrep = page.locator(`#lista-preparacion [data-pedido-id="${pedidoId}"]`);
    await expect(tarjetaEnPrep).toBeVisible();

    // Avanzar de EN_PREPARACION -> LISTO
    await tarjetaEnPrep.getByRole('button', { name: 'Marcar listo' }).click();
    await expect(page.locator(`[data-pedido-id="${pedidoId}"]`)).toHaveCount(0);

    // 4. Confirmar en el servidor que el pedido quedó en LISTO
    const listosData = await graphql(
      request,
      `
        query VerificarListo($estado: EstadoPedido) {
          pedidos(estado: $estado) {
            id
            estado
          }
        }
      `,
      { estado: 'LISTO' }
    );
    const encontrado = listosData.pedidos.find((p: { id: string }) => p.id === pedidoId);
    expect(encontrado).toBeTruthy();
    expect(encontrado.estado).toBe('LISTO');
  });
});
