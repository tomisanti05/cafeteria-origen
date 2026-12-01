## Diseño técnico

### Fragmento SDL

- `Query.pedidos(mesaId: Int, estado: EstadoPedido): [Pedido!]!`
- `Mutation.cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!`
- Exclusivo en `NODE_ENV=test`: `extend type Mutation { resetear: Boolean! sembrar: Boolean! }`

### Errores esperados (`extensions.code`)

- `UNAUTHENTICATED`: petición sin sesión activa.
- `FORBIDDEN`: sesión activa con rol distinto de `BARISTA`, `MOZO` o `ADMIN`.
- `BAD_USER_INPUT`: identificador inválido, estado no permitido o transición de estado inválida.
- `NOT_FOUND`: pedido inexistente para el `id` indicado.

### Resolvers, servicios y validación Zod

- `src/graphql/transiciones.ts`: define las transiciones válidas (`PENDIENTE -> EN_PREPARACION | CANCELADO`, `EN_PREPARACION -> LISTO`, `LISTO -> ENTREGADO`) y traduce enums GraphQL con los estados de PostgreSQL (`abierto`, `preparando`, `listo`, `entregado`, `cancelado`).
- `src/graphql/resolvers/pedidos.resolver.ts`: valida entradas con Zod, verifica rol con `exigirPersonal(contexto)` y delega las consultas SQL parametrizadas a `src/services/pedidos.service.ts`.
- `src/graphql/resolvers/test.resolver.ts`: implementa `resetear` y `sembrar` invocando `inicializarBase()`, montado en `src/app.ts` únicamente cuando `process.env.NODE_ENV === 'test'`.
- `src/public/barra.html` y `src/public/js/barra.js`: consumen `window.consultar(operacion, variables)` con operaciones nombradas, arman el DOM con `createElement` y `textContent`, y refrescan cada `10000` ms.
