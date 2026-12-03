## ADDED Requirements

### Requirement: Armado y envío del pedido por GraphQL

The public site SHALL build and send orders through `graphql.js` (`mutation EnviarPedido`), rendering success and errors with `textContent`, clearing the cart only on success and preserving it on error.

#### Scenario: CA-1 — El cliente envía el carrito y el pedido queda creado

- **GIVEN** Dado un carrito con ítems válidos y el sitio público abierto
- **WHEN** Cuando completa la mesa opcional y envía el formulario
- **THEN** Entonces la mutación crea el pedido en `PENDIENTE`, la pantalla muestra el id y el total, y el carrito queda vacío

#### Scenario: CA-2 — Un pedido rechazado conserva el carrito

- **GIVEN** Dado un carrito con un producto inexistente
- **WHEN** Cuando envía el formulario
- **THEN** Entonces la pantalla muestra el `message` del error con `textContent` y el carrito sigue intacto

### Requirement: Menú del sitio por GraphQL

The public site SHALL load the menu through `query Menu` with filters in `variables`, rendering only the necessary fields.

#### Scenario: CA-3 — El menú carga por /graphql con filtros

- **GIVEN** Dado el sitio público abierto y filtros aplicables
- **WHEN** Cuando carga la página, elige un tipo de café o busca texto
- **THEN** Entonces las consultas van por `POST /graphql` con la operación nombrada `Menu` y los filtros en `variables`, sin ningún `GET /api/productos`

### Requirement: Seguimiento del pedido en el sitio público

The public site SHALL provide a tracking form that queries `query SeguirPedido` by id and shows estado, ítems and total, handling nonexistent ids gracefully.

#### Scenario: CA-4 — El cliente sigue su pedido por id

- **GIVEN** Dado un pedido creado, con o sin mesa
- **WHEN** Cuando ingresa su id en el seguimiento
- **THEN** Entonces la pantalla muestra el estado `PENDIENTE`, sus ítems y el total, con la mesa o "Para retirar" si no tiene
