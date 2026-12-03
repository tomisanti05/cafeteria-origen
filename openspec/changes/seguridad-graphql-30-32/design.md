## Diseño técnico

### Falla 30 — Autorización por campo

- `Mesa.pedidos` en `src/graphql/resolvers/pedidos.resolver.ts` controla el rol con `exigirPersonal(contexto)` antes de resolver:
  - sin sesión → `UNAUTHENTICATED`
  - rol `CLIENTE` → `FORBIDDEN`
  - `BARISTA`/`MOZO`/`ADMIN` → resuelve los pedidos de la mesa (con filtro de estado)
- Un pedido sin mesa sigue siendo consultable por anónimos: `pedido(id) { mesa { ... } }` devuelve `mesa: null` sin invocar el resolver de la mesa.
- Los tests de dataloader que consumen `Mesa.pedidos` pasan a usar contexto de personal.

### Falla 32 — Límite de tamaño del body

- Ya montado: `app.use('/graphql', express.json({ limit: '100kb' }), ...)` en `src/app.ts`.
- Un body mayor a 100 KB hace fallar el body-parser con status 413 y `manejadorErrores` responde `{ error }` en JSON, sin stack ni HTML.
- El test lo fija en la batería de seguridad para que no regrese.

### Riesgos

- `Mesa.pedidos` dentro de la cola de barra: `barra.js` solo pide `mesa { numero }`, no `pedidos`, así que la pantalla no se ve afectada.
