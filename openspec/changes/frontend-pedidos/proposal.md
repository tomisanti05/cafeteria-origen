## Problema

El sitio público sigue hablando REST: el menú usa `GET /api/productos`, el envío del pedido `POST /api/pedidos` (rutas eliminadas) y no existe el seguimiento del pedido que pide la consigna.

## Alcance

- `src/public/js/app.js`: menú, carrito y envío pasan por `window.consultar` de `graphql.js` (operaciones con nombre, valores en `variables`, solo campos necesarios).
- Formulario de pedido: `mesaId` (número, opcional = para retirar); sin campo `cliente` (no existe en `NuevoPedidoInput`).
- Nueva UI de seguimiento en `index.html`: ingresar un `id` y ver estado, ítems y total vía `query SeguirPedido`.
- Ante error (`errors[]` aunque el HTTP sea 200) el mensaje se muestra con `textContent` y el carrito se conserva; solo se vacía cuando el pedido se crea.
- E2E Playwright para envío con carrito presembrado, error que conserva el carrito y seguimiento con y sin mesa.

## No-goals

- `enviarReseña` (sigue por REST; es parte del integrante de reseñas).
- Resolver de catálogo `Query.productos` (rama de otro integrante): el código del menú queda listo contra ese contrato; su E2E de recorrido completo se desbloquea cuando se mergee.

## Capabilities afectadas

- `frontend-pedidos`

## Seguridad

- Ningún otro archivo hace `fetch` a `/graphql`: solo `graphql.js`.
- Los mensajes de error se renderizan con `textContent` (sin `innerHTML`), y los valores del usuario viajan por `variables`, nunca interpolados.
