## Diseño técnico

### Fragmento SDL

Ya existe en `src/graphql/schema.graphql` (no hay cambios de esquema):

```graphql
input ItemPedidoInput {
  productoId: ID!
  cantidad: Int!
}

input NuevoPedidoInput {
  mesaId: Int
  items: [ItemPedidoInput!]!
}

type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
```

### Errores esperados (`extensions.code`)

- `BAD_USER_INPUT`: `mesaId` fuera de rango, cantidad fuera de 1..20, menos de 1 o más de 20 ítems, o `productoId` inexistente. El `message` es legible y apto para mostrar al cliente (ej. "La cantidad debe estar entre 1 y 20").
- `GRAPHQL_VALIDATION_FAILED`: entrada que no respeta los tipos del esquema (ej. `cantidad: "muchos"`), rechazada por GraphQL antes del resolver.
- `INTERNAL_SERVER_ERROR` queda reservado para lo no previsto; un error esperado nunca termina ahí.

### Resolvers, servicios y validación Zod

- `src/graphql/esquemas-pedido.ts`: módulo aparte (como `transiciones.ts`) que exporta `esquemaNuevoPedido` para testearlo unitariamente sin arrastrar dependencias de base de datos.
- `src/graphql/resolvers/pedidos.resolver.ts`: agrega `Mutation.crearPedido`. El resolver valida con Zod, traduce `productoId` (ID string) a número, llama a `pedidosService.crear` y captura `ErrorValidacion` para convertirla en `GraphQLError` con `BAD_USER_INPUT`. El mapeo del pedido devuelto reusa `mapearPedido`.
- `src/services/pedidos.service.ts`: `crear` acepta `mesa: string | null` y `cliente: string | null`; con `mesa` null inserta `NULL` (pedido para retirar en la barra). El cálculo del total sigue siendo `calcularPrecio(producto) × cantidad`, sin duplicarlo en el resolver.
- El estado inicial sigue siendo `'abierto'` en SQL, que `estadoSqlAGraphQL` expone como `PENDIENTE`.

### Validación Zod del resolver

```ts
const esquemaItem = z.object({
  productoId: z.coerce.number().int().min(1).max(2147483647),
  cantidad: z.number().int().min(1).max(20),
});

export const esquemaNuevoPedido = z.object({
  mesaId: z.number().int().min(1).max(999).nullable().optional(),
  items: z.array(esquemaItem).min(1).max(20),
});
```

### Riesgos de seguridad

- Inyección SQL: los valores llegan por `variables` y el servicio usa consultas parametrizadas (fallas 1-4 del TP4, sin cambios).
- Validación de dominio: el rango 1..20 se aplica en el resolver; el servicio conserva su propia validación (1..99) como capa de dominio.
- `mesa` en la base es `TEXT` nulable: `mesaId` se normaliza a string con `String(mesaId)` y pasa por `textoConFormato` del servicio, sin interpolación.
