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

---

## Falla 27 — Profundidad máxima de consultas GraphQL

### Qué es
GraphQL permite anidar campos y relaciones en una misma consulta. Si no existe un límite de profundidad, un cliente puede enviar consultas excesivamente anidadas que consuman recursos del servidor y de la base de datos, provocando una posible denegación de servicio (DoS).

### Cómo se observó en localhost
Al enviar consultas GraphQL con múltiples niveles de anidamiento, el servidor no tenía un límite específico de profundidad que rechazara las consultas demasiado profundas.

### Corrección
- Se definió `PROFUNDIDAD_MAXIMA = 6` en `src/graphql/seguridad.ts`.
- Se implementó `reglaProfundidadMaxima`, que calcula la profundidad de las operaciones GraphQL y contempla campos, fragmentos inline y fragmentos nombrados.
- Se registró la regla en `validationRules` de `ApolloServer`, en `src/app.ts`, para rechazar consultas que superen los 6 niveles antes de ejecutar los resolvers.

### Tests
- `tests/seguridad.test.ts`: permite consultas de hasta 6 niveles.
- `tests/seguridad.test.ts`: rechaza consultas que superan los 6 niveles.

### Qué cambiaría en un proyecto real
Se combinaría el límite de profundidad con límites de complejidad, paginación y cuotas de consultas por usuario para reducir el riesgo de denegación de servicio.

---

## Falla 31 — Exposición de información interna en errores GraphQL e introspección en producción

### Qué es
Los errores GraphQL pueden revelar información interna de la aplicación, como rutas de archivos, consultas SQL, mensajes de excepciones y stack traces. Además, las sugerencias de nombres de campos y la introspección del esquema pueden facilitar el reconocimiento de la API.

### Cómo se observó en localhost
La configuración original de `formatError` conservaba el error original mediante la propagación de sus propiedades. Esto podía exponer información que no debía llegar al cliente. También era necesario restringir la introspección y las sugerencias de información del esquema en producción.

### Corrección
- Se modificó `formatError` en `src/app.ts` para devolver mensajes y códigos controlados, sin conservar el objeto de error original ni sus detalles internos.
- Se incorporó `NoSchemaIntrospectionCustomRule` de `graphql` a las reglas de validación de Apollo cuando `config.nodeEnv === 'production'`, bloqueando las consultas de introspección.
- Se configuró `hideSchemaDetailsFromClientErrors` para que Apollo oculte los detalles del esquema y las sugerencias de campos en producción.
- Se mantuvo disponible la introspección durante desarrollo y tests.

### Tests
- `tests/seguridad.test.ts`: comprueba que los errores GraphQL no expongan stack traces, rutas internas ni consultas SQL.
- `tests/seguridad.test.ts`: comprueba automáticamente que en producción no se muestren sugerencias de campos del esquema.
- Se verificó mediante una ejecución aislada con `NODE_ENV=production` que las consultas de introspección mediante `__schema` son rechazadas.

### Qué cambiaría en un proyecto real
Se centralizaría el registro de errores en un sistema de observabilidad privado, con identificadores de correlación para investigar fallos sin revelar detalles internos al cliente. También se mantendrían deshabilitadas la introspección y las sugerencias de detalles del esquema en producción.
