# Seguridad en GraphQL — Cafetería Origen (Fallas 25–32)

## Falla 28 — Costo / complejidad de consulta y límite de paginación (`limit` máximo)

### Qué es
En GraphQL el cliente define la forma de la respuesta en una sola petición. Sin límite por lista ni cálculo de complejidad previo, puede anidar listas (`pedidos -> items -> producto -> variedad`) o pedir miles de registros con un `limit` gigante, provocando DoS en servidor y PostgreSQL.

### Cómo se observó en localhost
Al enviar en `http://localhost:3000/graphql` una consulta `pedidos` anidando `mesa`, `items`, `producto` y `variedad` o un `limit` alto, el servidor aceptaba el árbol sin cota de filas ni límite de complejidad.

### Corrección
- Se agregó `limit: Int` opcional en `Query.productos` y `Query.pedidos` (`src/graphql/schema.graphql`).
- Se implementó `validarLimiteLista` con Zod en `src/graphql/seguridad.ts` (entero `1..50`, defecto `50`) y `LIMIT` parametrizado en `src/services/pedidos.service.ts`.
- Se implementó `reglaCostoMaximo(COSTO_MAXIMO = 300)` en `src/graphql/seguridad.ts` y se registró en `ApolloServer` (`src/app.ts`) para rechazar consultas excesivamente costosas con `BAD_USER_INPUT` antes de ejecutar resolvers.

### Tests
- `tests/seguridad-graphql-28-29.test.ts` (`CA-1`, `CA-2`, `CA-3`).

### Qué cambiaría en un proyecto real
En producción se usaría un analizador basado en directivas `@cost` por campo en el esquema (`graphql-query-complexity`) y cuotas de complejidad por usuario autenticado y ventana de tiempo.

---

## Falla 29 — Límite de batching HTTP en `/graphql`

### Qué es
Apollo Server permite enviar un arreglo JSON de operaciones en un mismo `POST /graphql` (HTTP batching). Sin tope por lote, un cliente puede empaquetar decenas de consultas en un solo request HTTP y evadir rate limiters por petición.

### Cómo se observó en localhost
Al enviar un `POST /graphql` con un arreglo JSON de 6 o más operaciones seguidas en localhost, no existía tope de operaciones por lote HTTP.

### Corrección
- Se definió `MAX_OPERACIONES_BATCH = 5` y `middlewareLimiteBatching` en `src/graphql/seguridad.ts`.
- Se registró `middlewareLimiteBatching` antes de `expressMiddleware` en `src/app.ts` junto con `allowBatchedHttpRequests: true`, rechazando lotes vacíos o mayores a 5 con HTTP `400` y `BAD_USER_INPUT`.

### Tests
- `tests/seguridad-graphql-28-29.test.ts` (`CA-4`, `CA-5`).

### Qué cambiaría en un proyecto real
En producción se deshabilitaría el batching si el cliente no lo necesita (`allowBatchedHttpRequests: false`) o se aplicaría rate limiting ponderado por cantidad de operaciones dentro del lote.