## Problema

La consigna del TP Final incluye una feature opcional (+10): migrar el menú de mesa del TP3 (React) a la API GraphQL del TP Final. Hoy ese menú existe solo en el repo del TP3, consume REST (`GET /productos`, `POST /pedidos`, `GET /pedidos/:id`), valida con los esquemas Zod de REST (`{ error: string }` con HTTP != 200) y se mockea con handlers `http.*` de MSW 2. Ninguna de esas tres capas sirve contra `POST /graphql` del repo actual, donde el contrato es distinto: operaciones con nombre, valores por `variables`, estados `UPPERCASE` y errores que llegan con **HTTP 200** en `errors[].extensions.code`.

El repo actual no tiene ninguna app React: el único frontend es el vanilla JS de `src/public/`.

## Alcance

- Crear `frontend/` como app React independiente (Vite + Vitest + Testing Library + MSW 2) con su propio `package.json`, sin tocar el runner `node:test` de la raíz ni sus dependencias.
- Migrar del TP3 las pantallas del menú de mesa: `SelectorCafe` (wizard bebida/tamaño/origen), `Pasteleria`, `Carrito` (contexto + reducer) y `ConfirmarPedido` con `SeguimientoPedido`.
- Nuevas operaciones con nombre contra `POST /graphql`:
  - `query Menu` → `productos { id tipo nombre tamanio variedad { nombre } precio }`: solo campos que muestra una pantalla; sin `gramosCafe` ni campos internos.
  - `mutation EnviarPedido($input: NuevoPedidoInput!)` → `crearPedido(input: $input) { id estado total mesa { numero } }`: el carrito viaja en `variables`, nunca interpolado.
  - `query SeguirPedido($id: ID!)` → `pedido(id: $id) { id estado total mesa { numero } }`.
- Reemplazar los esquemas Zod de REST por un esquema Zod por operación (`MenuSchema`, `EnviarPedidoSchema`, `SeguirPedidoSchema`) sobre `data`, con los enums `EstadoPedido` en `UPPERCASE`.
- Reemplazar los handlers `http.*` de MSW por `graphql.query('Menu', ...)`, `graphql.mutation('EnviarPedido', ...)` y `graphql.query('SeguirPedido', ...)`, respondiendo como el servidor real: **HTTP 200** con `errors[].message` y `extensions.code`.
- El cliente GraphQL revisa `errors` aunque el HTTP sea 200, muestra `message` como texto plano (sin `innerHTML` ni `dangerouslySetInnerHTML`) y conserva el carrito cuando el pedido es rechazado.
- Errores esperados con `extensions.code`: `BAD_USER_INPUT` (input inválido), `NOT_FOUND` (seguimiento de un pedido inexistente) y `TOO_MANY_REQUESTS` (defensivo: hoy la API lo emite en `login`; el front lo trata como error de primera clase en cualquier operación).

## No-goals

- Pantallas de reportes (facturación, más vendido) y login admin del TP3.
- Cambios en `src/graphql/schema.graphql` o en los resolvers: el contrato ya existe y está testeado.
- Tests de la API del TP Final: no se agregan ni modifican; la suite nueva vive en `frontend/` con Vitest.
- Migrar el runner de la raíz (`node:test`) a Vitest: es tarea del TP, no de este change.
- E2E Playwright del menú React (la cobertura de este change es Vitest + MSW).

## Capabilities afectadas

- `menu-react` (nueva).

## Seguridad

- Sin `innerHTML` ni `dangerouslySetInnerHTML`: el `message` de los errores y cualquier dato del servidor se renderiza como texto plano (equivalente React del `textContent` de la corrección 11 del TP4).
- Sin interpolación: los valores del usuario viajan en `variables` de la operación; el `query`/`mutation` document es constante.
- El cliente no confía en el status HTTP: revisa `errors[]` con HTTP 200, igual que `src/public/js/graphql.js`.
- `Menu` pide solo los campos que muestra la pantalla (sin `gramosCafe`), reduciendo la superficie y el costo de la consulta.
