## Problema

**Falla 30:** `Mesa.pedidos` no controla el rol. Una query pública como `pedido(id) { mesa { pedidos } }` devuelve los pedidos privados de esa mesa a cualquier visitante sin sesión, aunque `Query.pedidos` sí exija personal.

**Falla 32:** el límite de tamaño del body de `/graphql` (100 KB) ya está montado en `app.ts` con `express.json({ limit: '100kb' })`, pero no tiene spec, ni test en la batería de seguridad, ni documentación.

## Alcance

- Control de rol en el resolver `Mesa.pedidos`: `UNAUTHENTICATED` sin sesión, `FORBIDDEN` con rol `CLIENTE`, acceso para `BARISTA`/`MOZO`/`ADMIN`.
- Test de la falla 30 en la batería de seguridad (`npm run test:seguridad`): demostrar el leak con `pedido(id) { mesa { pedidos } }` anónimo.
- Test de la falla 32: body mayor a 100 KB contra `POST /graphql` rechazado con 413 y respuesta JSON sin detalles internos.
- Documentar las fallas 30 y 32 en `SEGURIDAD-GRAPHQL.md` y agregar 2 entradas a `USO-DE-IA.md`.

## No-goals

- Reimponer el control en `Query.pedidos` (ya existe) ni en otras querys de administración.
- Cambiar el límite de batching (falla 29) ni el de costo (falla 28).

## Capabilities afectadas

- `seguridad-graphql`

## Seguridad

- Falla 30: la autorización pasa de vivir solo en la query raíz a vivir también en el campo sensible.
- Falla 32: un documento GraphQL de varios MB no puede saturar el parser.
