## Problema

En el TP4 la gestión de pedidos del personal dependía de rutas REST (`GET /api/pedidos` y `PATCH /api/pedidos/:id/estado`) sin pantalla dedicada para la barra ni máquina de estados estricta con cancelación. Además, los tests E2E necesitan reiniciar y sembrar la base de datos sin exponer esas operaciones en producción.

## Alcance

- Implementar `Query.pedidos(mesaId, estado)` restringida a `BARISTA`, `MOZO` y `ADMIN`.
- Implementar `Mutation.cambiarEstadoPedido(id, estado)` restringida a `BARISTA`, `MOZO` y `ADMIN` con máquina de estados estricta (`PENDIENTE -> EN_PREPARACION -> LISTO -> ENTREGADO`, y `CANCELADO` solo desde `PENDIENTE`).
- Resolver `Pedido.mesa` y `Pedido.items` para traer pedidos con mesa e ítems en una sola consulta.
- Habilitar `Mutation.resetear` y `Mutation.sembrar` únicamente cuando `NODE_ENV === 'test'`.
- Crear `src/public/barra.html` y `src/public/js/barra.js` usando `public/js/graphql.js` con refresco cada 10 segundos.
- Cubrir con tests unitarios, de resolvers y E2E con Playwright.

## No-goals

- Creación de pedidos (`crearPedido`), consulta pública `pedido(id)` y DataLoader general (Integrante 2).
- Límites de costo y batching (Fallas 28 y 29, van en `seguridad-graphql`).

## Capabilities afectadas

- `cola-barra`

## Seguridad

- Mantiene control de roles por resolver (Fallas 18–19 del TP4) y validación de estados en servidor (Falla 9 del TP4).
- Oculta `resetear` y `sembrar` fuera de `NODE_ENV=test`.
