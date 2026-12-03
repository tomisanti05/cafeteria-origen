## Problema

El esquema declara `Query.pedido(id: ID!): Pedido` pero no tiene resolver: el cliente del sitio público no puede seguir su pedido y la operación falla en tiempo de ejecución. El seguimiento del TP4 (`GET /api/pedidos/:id`) ya no existe como ruta REST.

## Alcance

- Implementar `Query.pedido(id)` pública: no requiere sesión, conocer el `id` alcanza.
- Devolver `estado`, `items` (con `producto`, `cantidad` y `subtotal`), `total`, `mesa` y `creadoEn` del pedido.
- Responder `NOT_FOUND` cuando el `id` no corresponde a un pedido existente y `BAD_USER_INPUT` cuando el `id` no es un entero válido.
- Cubrir con tests de integración HTTP contra `POST /graphql` sin cookie de sesión.

## No-goals

- Autorización por campo en `Mesa.pedidos` (falla 30, va en `seguridad-graphql`).
- Eliminación del N+1 de `Pedido.items` (change `dataloader-pedidos`).
- `Query.pedidos` del personal (ya implementada en `cola-barra`).

## Capabilities afectadas

- `pedido-publico`

## Seguridad

- El `id` se valida con Zod y llega al SQL como parámetro (fallas 1-4 del TP4).
- La consulta expone únicamente estado, ítems y total: datos no sensibles que el TP4 ya exponía por REST sin sesión.
- Los pedidos se siguen creando con ids numéricos de secuencia; el acceso por id no revela datos de clientes.
