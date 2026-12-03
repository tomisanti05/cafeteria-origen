## Diseño técnico

### Resolvers, servicios y loaders

- `src/graphql/loaders.ts`: `crearLoaders()` devuelve `{ itemsPorPedido, productosPorId, pedidosPorMesa }` (dataloader 2.2.3, versión fija).
- `src/graphql/contexto.ts`: `ContextoGraphQL` gana `loaders`, creados en `crearContexto` (uno por request).
- `src/services/pedidos.service.ts`: `itemsDePedidos(ids)` batch (`pedido_id = ANY($1::int[])`).
- `src/services/catalogo.service.ts`: `obtenerVarios(ids)` batch (`id = ANY($1::int[])`).
- `src/services/pedidos.service.ts`: `pedidosDeMesas(mesas)` batch (`mesa = ANY($1::text[])`); el filtro por estado se aplica en el loader, con un solo SQL por batch.
- `Pedido.items`: `itemsPorPedido.load(id)` + `productosPorId.load(producto_id)`; si el contexto forjado no trae loaders, crea unos ad hoc (`contexto.loaders ?? crearLoaders()`).
- `Mesa.pedidos(estado)`: key compuesta `${mesa}|${estado ?? 'todos'}` en `pedidosPorMesa`; mapea con `mapearPedido` y admite ausencias (mesa sin pedidos → `[]`).

### Criterio anti-N+1

- Consulta de 5 pedidos con 2 ítems c/u: 1 SQL de listado + 1 de ítems + 1 de productos = 3 consultas (antes: ~21). El test cuenta las consultas sobre `db.pool.query` y exige un tope constante (≤ 8) independiente de la cantidad de pedidos.

### Riesgos de seguridad

- `Mesa.pedidos` queda público hasta el change `seguridad-graphql-30-32` (falla 30), que agrega el control de rol con su test en rojo primero.
