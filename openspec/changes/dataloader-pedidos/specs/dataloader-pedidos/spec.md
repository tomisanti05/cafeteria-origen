## ADDED Requirements

### Requirement: Resolución de pedidos sin N+1

The system SHALL resolve `Pedido.items` and `Mesa.pedidos(estado)` through per-request DataLoaders in `src/graphql/loaders.ts` that batch database queries with `ANY($1)`, such that listing N orders with their items and products issues a constant number of SQL queries independent of N.

#### Scenario: CA-1 — Listar pedidos con ítems y productos no genera una consulta por ítem

- **GIVEN** Dado 5 pedidos con 2 ítems cada uno cargados en la base
- **WHEN** Cuando el personal consulta `pedidos` pidiendo `items` con `producto` y `mesa`
- **THEN** Entonces la consulta completa ejecuta un número constante de consultas SQL (≤ 8) y devuelve todos los ítems con su producto, cantidad y subtotal correctos

#### Scenario: CA-2 — Mesa.pedidos devuelve los pedidos de la mesa con filtro opcional

- **GIVEN** Dado pedidos en las mesas 4 y 5, algunos `PENDIENTE` y otros `ENTREGADO`
- **WHEN** Cuando se consulta `pedido(id)` de un pedido con `mesa { pedidos }` y luego `pedidos(estado: PENDIENTE)`
- **THEN** Entonces `Mesa.pedidos` devuelve los pedidos de esa mesa, y con el filtro de estado solo los que están en ese estado

#### Scenario: CA-3 — Ausencias de mesa y de pedidos no fallan

- **GIVEN** Dado un pedido sin mesa y una mesa sin pedidos
- **WHEN** Cuando se consultan sus campos `mesa` y `pedidos` respectivamente
- **THEN** Entonces `pedido.mesa` es null y `Mesa.pedidos` es una lista vacía, sin errores
