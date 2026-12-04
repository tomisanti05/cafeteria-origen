## SDL agregado o modificado

```graphql
type Query {
  productos(filtro: FiltroProductos, limit: Int): [Producto!]!
  producto(id: ID!): Producto
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int): [Pedido!]!
  resenas: [Resena!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!
  usuarios: [Usuario!]!
  yo: Usuario
}
```

## ADDED Requirements

### Requirement: Limite de paginacion y costo maximo de consulta (Falla 28)

El servidor GraphQL MUST acotar la cantidad maxima de elementos solicitables en consultas paginadas (limit <= 50) y SHALL rechazar antes de la ejecucion cualquier operacion cuya complejidad/costo calculado supere el umbral configurado (COSTO_MAXIMO = 300), devolviendo extensions.code = "BAD_USER_INPUT".

#### Scenario: CA-1 — Consulta dentro del costo permitido y con limit valido se ejecuta normalmente
- Dado un usuario autenticado con rol BARISTA
- Cuando ejecuta Query.pedidos(limit: 10) solicitando id, estado y items { cantidad producto { nombre } }
- Entonces la consulta tiene costo menor o igual a 300 y responde sin errores con hasta 10 pedidos.

#### Scenario: CA-2 — Rechaza argumento limit mayor al maximo o menor a 1 con BAD_USER_INPUT
- Dado un usuario autenticado con rol BARISTA
- Cuando ejecuta Query.pedidos(limit: 51) o Query.pedidos(limit: 0)
- Entonces el servidor rechaza la operacion con extensions.code = "BAD_USER_INPUT".

#### Scenario: CA-3 — Rechaza consulta cuyo costo de complejidad excede COSTO_MAXIMO
- Dado cualquier cliente que envia una consulta GraphQL con multiples listas anidadas y multiplicadores altos cuyo costo calculado supera 300
- Cuando Apollo Server valida el AST de la operacion
- Entonces rechaza la consulta antes de invocar resolvers con extensions.code = "BAD_USER_INPUT".

### Requirement: Limite de batching HTTP en /graphql (Falla 29)

El endpoint POST /graphql SHALL aceptar lotes de hasta 5 operaciones por peticion HTTP y MUST rechazar lotes que superen ese limite (o lotes vacios) con estado 400 y extensions.code = "BAD_USER_INPUT".

#### Scenario: CA-4 — Acepta un lote HTTP con hasta 5 operaciones GraphQL
- Dado un cliente que envia un POST /graphql con un arreglo de 3 operaciones validas
- Cuando el servidor procesa la peticion
- Entonces responde con HTTP 200 y un arreglo con los 3 resultados correspondientes.

#### Scenario: CA-5 — Rechaza un lote HTTP con mas de 5 operaciones con BAD_USER_INPUT
- Dado un cliente que envia un POST /graphql con un arreglo de 6 o mas operaciones
- Cuando el middleware de seguridad evalua el cuerpo de la peticion
- Entonces rechaza toda la peticion con HTTP 400 y extensions.code = "BAD_USER_INPUT" sin ejecutar ninguna operacion.
