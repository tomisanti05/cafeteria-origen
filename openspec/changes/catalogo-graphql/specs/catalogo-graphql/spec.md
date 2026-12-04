## SDL agregado o modificado

```graphql
type Query {
  productos(filtro: FiltroProductos, limit: Int): [Producto!]!
  producto(id: ID!): Producto
}

input FiltroProductos {
  tipo: TipoProducto
  origen: String
  texto: String
  precioMax: Int
}
```

## ADDED Requirements

### Requirement: Catálogo público por GraphQL

El servidor SHALL exponer `Query.productos` y `Query.producto` con los precios calculados por `calcularPrecio()` del dominio y SHALL devolver `NOT_FOUND` cuando el producto no existe.

#### Scenario: CA-1 — El menú devuelve los 20 productos con precio de dominio

- Dado el catálogo sembrado
- Cuando un visitante ejecuta `query { productos { id nombre precio tipo } }`
- Entonces recibe 20 productos y `Espresso Pocillo Brasil` cuesta 5020

#### Scenario: CA-2 — Filtros y limit validados

- Dado un visitante que consulta `productos(filtro: { tipo: EXPRESO, origen: "Colombia", texto: "Pocillo" }, limit: 5)`
- Cuando el resolver valida los argumentos con Zod
- Entonces devuelve solo espressos de Colombia que coinciden con el texto y como máximo 5
- Y si `limit` es 0, 51 o `precioMax` no es entero, responde `BAD_USER_INPUT`

#### Scenario: CA-3 — Producto por id

- Dado un producto existente
- Cuando se consulta `producto(id: "...")`
- Entonces devuelve el producto con su precio
- Y si el id no existe responde `NOT_FOUND`; si no es entero responde `BAD_USER_INPUT`

#### Scenario: CA-4 — El frontend no recalcula precios

- Dado el menú público
- Cuando se aplican filtros y se renderiza
- Entonces usa el campo `precio` devuelto por GraphQL y no aplica la fórmula de gramos/precio base en el navegador
