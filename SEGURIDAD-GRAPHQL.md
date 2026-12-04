# Seguridad en GraphQL — Cafetería Origen (Fallas 25–32)

## Falla 25 — Introspección y Sandbox/Playground en producción

### Qué es
La introspección de GraphQL permite consultar `__schema` y reconstruir toda la API: tipos, campos, argumentos y relaciones. En producción facilita el reconocimiento del servidor y la búsqueda de campos sensibles. El problema se agrava si el endpoint también sirve Apollo Sandbox o GraphQL Playground, que exponen el esquema y permiten ejecutar operaciones desde el navegador.

### Cómo se observó en localhost
Con `NODE_ENV=production`, un `POST /graphql` con `{ __schema { queryType { name } } }` devolvía el nombre del tipo raíz. Además, un `GET /graphql` con `Accept: text/html` respondía `200` con el HTML de Apollo Sandbox y una CSP que cargaba recursos desde `apollo-server-landing-page.cdn.apollographql.com`.

### Corrección
- Se mantiene `NoSchemaIntrospectionCustomRule` en `validationRules` solo cuando `config.nodeEnv === 'production'` (`src/app.ts`).
- Se agrega `ApolloServerPluginLandingPageDisabled` en producción, para no servir Sandbox ni Playground.
- El endpoint `/graphql` acepta únicamente `POST`; cualquier otro método responde `405` con `extensions.code = METHOD_NOT_ALLOWED`.

### Tests
- `tests/seguridad-graphql-25-26.test.ts`: `CA-1` (introspección rechazada en producción), `CA-2` (landing deshabilitada) y `CA-5` (`GET /graphql` responde 405).

### Qué cambiaría en un proyecto real
Se mantendrían la introspección y las interfaces interactivas deshabilitadas en producción, se publicaría el esquema solo por un canal interno y se evaluaría una allowlist de operaciones persistidas para que el cliente no pueda enviar consultas arbitrarias.

---

## Falla 26 — Límite de alias por operación y rate limit de login

### Qué es
GraphQL permite repetir el mismo campo con alias distintos dentro de una sola operación. Un atacante puede enviar cientos de `login` aliasados en un único request HTTP y multiplicar los intentos de contraseña sin que un rate limit por request lo detecte. La corrección tiene dos partes: limitar los alias por operación y contar cada intento real de login en el servidor.

### Cómo se observó en localhost
Una operación con 11 alias `a0: productos(...)`, `a1: productos(...)`, etc. era aceptada y ejecutada. El login GraphQL no tenía un contador de intentos: se podían probar contraseñas indefinidamente con el mismo usuario e IP, y el mensaje de error no distinguía entre usuario inexistente y contraseña incorrecta.

### Corrección
- `reglaAliasMaximo(LIMITE_ALIAS = 10)` en `src/graphql/seguridad.ts` recorre la operación, cuenta alias en campos y fragmentos, y rechaza con `GRAPHQL_VALIDATION_FAILED` si supera el máximo. Se registra en `validationRules` de Apollo.
- El resolver `Mutation.login` (`src/graphql/resolvers/sesion.resolver.ts`) valida las credenciales con Zod, llama a `usuariosService.autenticar` (consulta parametrizada + `bcrypt.compare`) y responde el mismo `UNAUTHENTICATED` para usuario inexistente o contraseña incorrecta.
- `src/graphql/limite-login.ts` lleva un contador en memoria por IP + usuario: 5 intentos fallidos en 15 minutos; un login exitoso lo reinicia. Al superar el límite responde `TOO_MANY_REQUESTS` con `retryAfter` en segundos.
- El endpoint `/graphql` solo acepta `POST` (405 para el resto), y Apollo mantiene `csrfPrevention: true`.

### Tests
- `tests/seguridad-graphql-25-26.test.ts` (`CA-3`): rechaza 11 alias, incluso repartidos entre la operación y un fragmento.
- `tests/seguridad-fuerza-bruta.test.ts`: 10 intentos fallidos terminan en `TOO_MANY_REQUESTS` y el login correcto sigue bloqueado.
- `tests/seguridad-login.test.ts`: mensajes genéricos y rechazo de payloads de inyección en usuario/contraseña.

### Qué cambiaría en un proyecto real
El contador en memoria se reemplazaría por un almacenamiento distribuido (Redis) con ventanas deslizantes por cuenta, IP y dispositivo. Se sumarían CAPTCHA progresivo, notificaciones de intentos anómalos, bloqueo temporal de cuenta y monitoreo de credenciales filtradas, sin revelar si el usuario existe.

---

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

## Falla 31 — Exposición de información interna en errores GraphQL y sugerencias en producción

### Qué es
Los errores GraphQL pueden revelar información interna de la aplicación, como rutas de archivos, consultas SQL, mensajes de excepciones y stack traces. Además, las sugerencias de nombres de campos del esquema pueden facilitar el reconocimiento de la API. La introspección se trata en la Falla 25.

### Cómo se observó en localhost
La configuración original de `formatError` conservaba el error original mediante la propagación de sus propiedades. Esto podía exponer información que no debía llegar al cliente. También era necesario ocultar las sugerencias de campos del esquema en producción.

### Corrección
- Se modificó `formatError` en `src/app.ts` para devolver mensajes y códigos controlados, sin conservar el objeto de error original ni sus detalles internos.
- Se configuró `hideSchemaDetailsFromClientErrors` para que Apollo oculte los detalles del esquema y las sugerencias de campos en producción.

### Tests
- `tests/seguridad.test.ts`: comprueba que los errores GraphQL no expongan stack traces, rutas internas ni consultas SQL.
- `tests/seguridad.test.ts`: comprueba automáticamente que en producción no se muestren sugerencias de campos del esquema.

### Qué cambiaría en un proyecto real
Se centralizaría el registro de errores en un sistema de observabilidad privado, con identificadores de correlación para investigar fallos sin revelar detalles internos al cliente. También se mantendrían deshabilitadas las sugerencias de detalles del esquema en producción.

---

## Falla 30 — Autorización por campo ausente

### Qué es
`Query.pedidos` exige sesión del personal, pero la autorización vivía solo en la query raíz. Un campo sensible alcanzable desde una query pública, como `Mesa.pedidos` dentro de `pedido(id) { mesa { pedidos } }`, devolvía los pedidos privados de esa mesa a cualquier visitante sin sesión: la relación es una puerta lateral que esquiva el control de la raíz.

### Cómo se observó en localhost
Con la base corriendo en localhost, se creó un pedido con mesa y se envió por `POST /graphql` (sin cookie de sesión) la consulta `pedido(id) { mesa { pedidos { id estado } } }`. El servidor devolvió los pedidos de esa mesa, con sus estados, a un visitante anónimo.

### Corrección
- El resolver de campo `Mesa.pedidos` en `src/graphql/resolvers/pedidos.resolver.ts` ahora controla el rol con `exigirPersonal(contexto)` antes de resolver: sin sesión responde `UNAUTHENTICATED`, con rol `CLIENTE` responde `FORBIDDEN`, y `BARISTA`/`MOZO`/`ADMIN` acceden con el filtro de estado.
- Un pedido sin mesa sigue siendo consultable por anónimos: el resolver de la mesa no se invoca cuando `mesa` es null.

### Tests
- `tests/seguridad.test.ts` (CA-1 a CA-4): anónimo rechazado, `CLIENTE` rechazado, personal aceptado, pedido sin mesa público.

### Qué cambiaría en un proyecto real
La autorización se controlaría por campo con una directiva tipo `@auth(rol: ...)` o un middleware de resolvers, y cada relación expuesta en el esquema se revisaría como superficie de acceso, no solo las querys raíz.

---

## Falla 32 — Tamaño de petición sin límite

### Qué es
GraphQL parsea el documento completo de cada petición. Sin límite de tamaño del body, un documento de varios megabytes (por ejemplo, relleno en las `variables`) satura el parser y la memoria del servidor: una denegación de servicio barata.

### Cómo se observó en localhost
Se armó en localhost un `POST /graphql` con una variable de relleno de 150 KB. Con el endpoint montado con `express.json({ limit: '100kb' })` en `src/app.ts`, el servidor rechaza el body con HTTP 413 y una respuesta JSON de error antes de llegar al parser de GraphQL; sin ese límite, el body se procesaría entero.

### Corrección
- `app.use('/graphql', express.json({ limit: '100kb' }), ...)` en `src/app.ts`: el body-parser corta bodies mayores a 100 KB con 413 y `manejadorErrores` responde JSON sin detalles internos.
- El límite quedó fijado por tests para que no regrese.

### Tests
- `tests/seguridad.test.ts` (CA-5 y CA-6): body de 150 KB rechazado con 413 y respuesta limpia; body chico procesado normalmente.

### Qué cambiaría en un proyecto real
Se combinaría el límite de body con cuotas por operación (costo/complejidad), límites de tamaño en el proxy o WAF antes de que el tráfico llegue a la aplicación, y monitoreo de peticiones rechazadas por tamaño.
