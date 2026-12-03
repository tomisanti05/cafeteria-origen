## ADDED Requirements

### Requirement: Consulta pública de un pedido por id

The system SHALL expose `Query.pedido(id: ID!): Pedido` accessible without an active session, returning the order's `estado`, `items` (each with `producto`, `cantidad` and `subtotal`), `total`, `mesa` and `creadoEn`, and returning `NOT_FOUND` for a nonexistent id and `BAD_USER_INPUT` for an invalid id.

#### Scenario: CA-1 — Un cliente anónimo consulta su pedido con estado e ítems

- **GIVEN** Dado un pedido creado con ítems y mesa, sin ninguna cookie de sesión en la petición
- **WHEN** Cuando se ejecuta `Query.pedido` con el `id` del pedido
- **THEN** Entonces la API devuelve el pedido con su `estado` `PENDIENTE`, sus `items` con `producto`, `cantidad` y `subtotal`, su `total` y su `mesa`

#### Scenario: CA-2 — Un pedido sin mesa se consulta y devuelve mesa null

- **GIVEN** Dado un pedido creado sin `mesaId` (para retirar en la barra)
- **WHEN** Cuando se ejecuta `Query.pedido` con ese `id`
- **THEN** Entonces la respuesta incluye `mesa: null` y el resto de los campos del pedido

#### Scenario: CA-3 — Un id inexistente responde NOT_FOUND

- **GIVEN** Dado un `id` que no corresponde a ningún pedido de la base
- **WHEN** Cuando se ejecuta `Query.pedido`
- **THEN** Entonces la API responde con `extensions.code = "NOT_FOUND"` y `data` en null para el campo

#### Scenario: CA-4 — Un id inválido responde BAD_USER_INPUT

- **GIVEN** Dado un `id` que no es un entero positivo válido (0, negativo o no numérico)
- **WHEN** Cuando se ejecuta `Query.pedido`
- **THEN** Entonces la API responde con `BAD_USER_INPUT` sin consultar pedidos ajenos
