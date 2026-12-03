## Diseño técnico

### Fragmento SDL

Ya existe en `src/graphql/schema.graphql` (no hay cambios de esquema):

```graphql
type Query {
  pedido(id: ID!): Pedido
}
```

### Errores esperados (`extensions.code`)

- `NOT_FOUND`: el `id` no corresponde a ningún pedido existente.
- `BAD_USER_INPUT`: `id` que no es un entero positivo dentro del rango de la base.

### Resolvers, servicios y validación Zod

- `src/graphql/resolvers/pedidos.resolver.ts`: agrega `Query.pedido`. Valida el `id` con `z.coerce.number().int().min(1).max(2147483647)` (mismo criterio que `esquemaCambiarEstado`), llama a `pedidosService.obtener(id)` (SQL parametrizado existente) y mapea con `mapearPedido`.
- No requiere sesión: se prueba en los tests con una petición HTTP anónima (sin cookie).
- `Pedido.items` ya resuelve los ítems con su `producto`, `cantidad` y `subtotal` (resolver existente); el N+1 se ataca en el change `dataloader-pedidos`.

### Riesgos de seguridad

- Sin autorización de campo nuevo: la query raíz es pública por diseño (el TP4 exponía `GET /api/pedidos/:id` sin login) y los datos devueltos no son sensibles.
- El `id` viaja por `variables`; el servicio lo pasa como parámetro `$1`.
