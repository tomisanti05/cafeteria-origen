## ADDED Requirements

### Requirement: Creación de pedidos desde el sitio público

The system SHALL expose `Mutation.crearPedido(input: NuevoPedidoInput!): Pedido!` that validates the input with Zod (`mesaId` optional integer 1..999, 1 to 20 items, each with positive integer `productoId` and integer `cantidad` between 1 and 20), creates the order in state `PENDIENTE` with the total computed by `calcularPrecio()`, and returns `BAD_USER_INPUT` for invalid or missing `mesaId`/`productoId` without creating any order.

#### Scenario: CA-1 — Crear un pedido válido con mesa

- **GIVEN** Dado productos existentes en el catálogo
- **WHEN** Cuando se ejecuta `crearPedido` con `mesaId` y entre 1 y 20 ítems con cantidades válidas
- **THEN** Entonces la API crea el pedido en estado `PENDIENTE`, devuelve su `id`, su `total` igual a la suma de `calcularPrecio(producto) × cantidad` y su `mesa` con el número indicado

#### Scenario: CA-2 — Crear un pedido sin mesa (para retirar en la barra)

- **GIVEN** Dado un input sin `mesaId` (o con `mesaId: null`)
- **WHEN** Cuando se ejecuta `crearPedido`
- **THEN** Entonces el pedido se crea con `mesa` null y el resto de los campos correctos

#### Scenario: CA-3 — Cantidad fuera de rango rechazada con BAD_USER_INPUT

- **GIVEN** Dado un input con una `cantidad` menor que 1 o mayor que 20
- **WHEN** Cuando se ejecuta `crearPedido`
- **THEN** Entonces la API rechaza la operación con `extensions.code = "BAD_USER_INPUT"` y un mensaje legible (ej. "La cantidad debe estar entre 1 y 20") sin crear ningún pedido

#### Scenario: CA-4 — Cantidad de ítems fuera de rango rechazada con BAD_USER_INPUT

- **GIVEN** Dado un input con 0 ítems o con más de 20 ítems
- **WHEN** Cuando se ejecuta `crearPedido`
- **THEN** Entonces la API rechaza la operación con `BAD_USER_INPUT` sin crear ningún pedido

#### Scenario: CA-5 — Producto inexistente rechazado con BAD_USER_INPUT

- **GIVEN** Dado un input con un `productoId` que no existe en el catálogo
- **WHEN** Cuando se ejecuta `crearPedido`
- **THEN** Entonces la API rechaza la operación con `BAD_USER_INPUT` sin crear ningún pedido

#### Scenario: CA-6 — MesaId inválido rechazado con BAD_USER_INPUT

- **GIVEN** Dado un input con `mesaId` menor o igual que 0 o mayor que 999
- **WHEN** Cuando se ejecuta `crearPedido`
- **THEN** Entonces la API rechaza la operación con `BAD_USER_INPUT` sin crear ningún pedido

#### Scenario: CA-7 — Migración TP4: cantidades negativas y no numéricas rechazadas

- **GIVEN** Dado la batería de seguridad del TP4 migrada a GraphQL
- **WHEN** Cuando se envía `crearPedido` con `cantidad: -5` y luego con `cantidad: "muchos"`
- **THEN** Entonces la API rechaza ambos con `BAD_USER_INPUT` o `GRAPHQL_VALIDATION_FAILED` y en la base no queda ningún pedido nuevo con cantidad no positiva

#### Scenario: CA-8 — Migración TP4: el filtro por mesa no se puede ampliar con SQL

- **GIVEN** Dado pedidos en distintas mesas y una sesión de personal
- **WHEN** Cuando se consulta `Query.pedidos` con un `mesaId` entero válido y luego se intenta enviar el payload `' OR '1'='1` como `mesaId`
- **THEN** Entonces la consulta con `mesaId` válido devuelve únicamente los pedidos de esa mesa (filtro parametrizado) y el payload es rechazado por la validación de tipos de GraphQL sin ejecutar SQL
