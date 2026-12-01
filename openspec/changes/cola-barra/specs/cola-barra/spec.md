## ADDED Requirements

### Requirement: Consulta de cola de pedidos para el personal
The system SHALL expose `Query.pedidos(mesaId: Int, estado: EstadoPedido): [Pedido!]!` restricted to authenticated users with role `BARISTA`, `MOZO`, or `ADMIN`, returning matching orders with `mesa` and `items`, and returning `UNAUTHENTICATED`, `FORBIDDEN`, or `BAD_USER_INPUT` on error.

#### Scenario: CA-1 — Personal autorizado consulta pedidos filtrados por estado y mesa
- **GIVEN** Dado una sesión activa con rol `BARISTA`, `MOZO` o `ADMIN` y pedidos cargados en distintos estados y mesas
- **WHEN** Cuando ejecuta `Query.pedidos` con filtros opcionales `estado` y `mesaId`
- **THEN** Entonces la API devuelve únicamente los pedidos que coinciden con el filtro, incluyendo su `mesa` y sus `items` con `producto`, `cantidad` y `subtotal`

#### Scenario: CA-2 — Usuario anónimo o cliente es rechazado en Query.pedidos
- **GIVEN** Dado una petición sin sesión activa o con sesión de rol `CLIENTE`
- **WHEN** Cuando ejecuta `Query.pedidos`
- **THEN** Entonces la API rechaza la operación devolviendo `UNAUTHENTICATED` (si no hay sesión) o `FORBIDDEN` (si el rol es `CLIENTE`)

### Requirement: Máquina de transiciones de estado de pedidos
The system SHALL enforce valid order state transitions in `Mutation.cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!` (`PENDIENTE -> EN_PREPARACION -> LISTO -> ENTREGADO`, and `CANCELADO` only from `PENDIENTE`) for `BARISTA`, `MOZO`, and `ADMIN`, returning `BAD_USER_INPUT` on invalid transitions and `NOT_FOUND` if the order does not exist.

#### Scenario: CA-3 — Avance válido de estado por personal autorizado
- **GIVEN** Dado un pedido existente en estado `PENDIENTE`, `EN_PREPARACION` o `LISTO` y una sesión con rol `BARISTA`, `MOZO` o `ADMIN`
- **WHEN** Cuando ejecuta `cambiarEstadoPedido` hacia el siguiente estado válido (`EN_PREPARACION`, `LISTO` o `ENTREGADO`)
- **THEN** Entonces el pedido actualiza su estado en la base de datos y devuelve el pedido actualizado

#### Scenario: CA-4 — Cancelación permitida únicamente desde PENDIENTE
- **GIVEN** Dado un pedido existente en estado `PENDIENTE` y una sesión con rol autorizado
- **WHEN** Cuando ejecuta `cambiarEstadoPedido` con `estado: CANCELADO`
- **THEN** Entonces el pedido pasa a estado `CANCELADO`

#### Scenario: CA-5 — Transición de estado inválida rechazada con BAD_USER_INPUT
- **GIVEN** Dado un pedido en estado `PENDIENTE`, `EN_PREPARACION`, `LISTO`, `ENTREGADO` o `CANCELADO`
- **WHEN** Cuando intenta una transición no permitida (ej. `PENDIENTE -> LISTO`, `EN_PREPARACION -> CANCELADO` o `ENTREGADO -> PENDIENTE`)
- **THEN** Entonces la API rechaza la mutación con `extensions.code = "BAD_USER_INPUT"` sin modificar el pedido

#### Scenario: CA-6 — Validación de permisos y existencia en cambiarEstadoPedido
- **GIVEN** Dado una petición anónima, con rol `CLIENTE`, o apuntando a un `id` de pedido inexistente
- **WHEN** Cuando ejecuta `cambiarEstadoPedido`
- **THEN** Entonces la API responde `UNAUTHENTICATED`, `FORBIDDEN` o `NOT_FOUND` según corresponda

### Requirement: Operaciones de reinicio y siembra exclusivas de entorno de test
The system MUST expose `Mutation.resetear: Boolean!` and `Mutation.sembrar: Boolean!` only when `NODE_ENV` equals `test`, omitting them completely from non-test schemas.

#### Scenario: CA-7 — Mutaciones resetear y sembrar disponibles solo en NODE_ENV=test
- **GIVEN** Dado el servidor ejecutándose con `NODE_ENV=test` frente a `NODE_ENV=development` o `NODE_ENV=production`
- **WHEN** Cuando se consultan o ejecutan `resetear` y `sembrar`
- **THEN** Entonces en `test` reinician y pueblan los datos iniciales devolviendo `true`, mientras que fuera de `test` el esquema las rechaza como campos inexistentes

### Requirement: Pantalla de cola de la barra y recorrido E2E
The system SHALL provide `barra.html` consuming `/graphql` via `graphql.js` to display `PENDIENTE` and `EN_PREPARACION` orders with items and table in a single query, action buttons to advance states, and automatic refresh every 10 seconds.

#### Scenario: CA-8 — Recorrido E2E cliente crea pedido y barista lo pasa a LISTO en barra.html
- **GIVEN** Dado la base reiniciada y sembrada con `resetear` y `sembrar`
- **WHEN** Cuando un cliente arma y envía un pedido y luego una barista abre `barra.html`, visualiza el pedido con sus ítems y avanza su estado hasta `LISTO`
- **THEN** Entonces el pedido se actualiza en la interfaz y persiste en estado `LISTO` en el servidor
