## ADDED Requirements

### Requirement: Autorización por campo en Mesa.pedidos

The system SHALL enforce role-based authorization in the `Mesa.pedidos` field resolver, returning `UNAUTHENTICATED` without a session, `FORBIDDEN` for role `CLIENTE`, and allowing `BARISTA`, `MOZO`, and `ADMIN`, so that a public query like `pedido(id) { mesa { pedidos } }` cannot leak private orders.

#### Scenario: CA-1 — Un visitante anónimo no ve los pedidos de una mesa

- **GIVEN** Dado un pedido con mesa y sus pedidos asociados en la base
- **WHEN** Cuando un visitante sin sesión ejecuta `pedido(id) { mesa { pedidos { id } } }`
- **THEN** Entonces la API responde `UNAUTHENTICATED` y no devuelve los pedidos de la mesa

#### Scenario: CA-2 — Un CLIENTE logueado tampoco los ve

- **GIVEN** Dado una sesión activa con rol `CLIENTE`
- **WHEN** Cuando ejecuta `pedido(id) { mesa { pedidos { id } } }`
- **THEN** Entonces la API responde `FORBIDDEN`

#### Scenario: CA-3 — El personal sí consulta los pedidos de la mesa

- **GIVEN** Dado una sesión con rol `BARISTA`, `MOZO` o `ADMIN`
- **WHEN** Cuando ejecuta `pedido(id) { mesa { pedidos { estado } } }`
- **THEN** Entonces `Mesa.pedidos` devuelve los pedidos de esa mesa con el filtro de estado aplicado

#### Scenario: CA-4 — Un pedido sin mesa sigue siendo público

- **GIVEN** Dado un pedido para retirar en la barra y un visitante sin sesión
- **WHEN** Cuando ejecuta `pedido(id) { estado total mesa { numero } }`
- **THEN** Entonces la respuesta devuelve el pedido con `mesa: null` y sin errores

### Requirement: Límite de tamaño del body de /graphql

The system SHALL reject request bodies larger than 100 KB sent to `POST /graphql` with HTTP 413 and a JSON response without internal details.

#### Scenario: CA-5 — Un body mayor a 100 KB se rechaza con 413

- **GIVEN** Dado un documento GraphQL cuya representación JSON supera los 100 KB
- **WHEN** Cuando se envía por `POST /graphql` con `Content-Type: application/json`
- **THEN** Entonces el servidor responde 413 con un cuerpo JSON de error, sin stack traces ni HTML

#### Scenario: CA-6 — Un body dentro del límite se procesa normalmente

- **GIVEN** Dado una consulta GraphQL válida y chica
- **WHEN** Cuando se envía por `POST /graphql`
- **THEN** Entonces se procesa sin rechazo de tamaño
