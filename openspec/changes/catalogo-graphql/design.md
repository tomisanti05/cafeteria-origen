## Diseño técnico

### SDL

```graphql
type Query {
  productos(filtro: FiltroProductos, limit: Int): [Producto!]!
  producto(id: ID!): Producto
}
```

### Resolver

- `catalogo.resolver.ts` valida con Zod (`esquemaFiltrosCatalogo`, `esquemaIdProducto`).
- Traduce `tipo` GraphQL (`EXPRESO`/`FILTRADO`/`PASTELERIA`) al valor SQL (`espresso`/`filtrado`/`pasteleria`).
- Traduce `origen` a `variedad`, `texto` a `q`.
- Llama a `catalogoService.listar()` y `obtener()`; el servicio calcula `precio` con `calcularPrecio()`.
- `producto(id)` inexistente: `NOT_FOUND`; id no entero: `BAD_USER_INPUT`.

### Servicio

- `FiltrosCatalogo` agrega `precioMax?: number` y `limit?: number`.
- `precioMax` se aplica con una condición parametrizada sobre `COALESCE(gramos,0) * COALESCE(precio_por_gramo,0) + precio_base`.
- `limit` se aplica con `LIMIT $n` después de validar 1..50.
- No se duplica la fórmula de precio.

### Frontend

- `app.js` ya envía `FiltroProductos` y usa `p.precio`; solo se verifica contra el resolver.
- No se recalcula el precio en el navegador.

### Riesgos

- `limit` debe existir también en `pedidos` para consistencia con la spec de seguridad ya aprobada.
- El mapeo de `Producto` se comparte con pedidos para no divergir en tipos o precios.
