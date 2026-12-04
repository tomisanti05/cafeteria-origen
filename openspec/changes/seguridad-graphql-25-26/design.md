## Diseño técnico

### Falla 25 — Introspección y Sandbox/Playground

- `NoSchemaIntrospectionCustomRule` ya se aplica solo en producción; se mantiene y se prueba explícitamente.
- Agregar `ApolloServerPluginLandingPageDisabled` cuando `config.nodeEnv === 'production'` para no servir Sandbox/Playground.
- El test levanta un proceso con `NODE_ENV=production` y verifica que `__schema` sea rechazado y que el landing no se sirva.

### Falla 26 — Alias y rate limit de login

- Regla `reglaAliasMaximo(10)` en `src/graphql/seguridad.ts`: recorre cada `OperationDefinition` y cuenta los campos con alias, incluyendo fragmentos; si supera 10, reporta `GRAPHQL_VALIDATION_FAILED`.
- Se agrega a `validationRules` en `app.ts`.
- Rate limit en `login`:
  - clave `${ip}:${usuario}`;
  - ventana de 15 minutos;
  - máximo 5 intentos;
  - cuenta cada intento de login;
  - al autenticar correctamente se limpia la clave;
  - al superar el máximo responde `TOO_MANY_REQUESTS`.
- El login usa `usuariosService.autenticar()` y `crearSesion()`; no hay lógica de contraseña en el resolver.

### Endpoint

- `app.use('/graphql', ...)` rechaza con 405 cualquier método distinto de POST antes de Apollo.
- `csrfPrevention: true` sigue activo; el frontend manda JSON por POST.

### Tests

- `tests/seguridad.test.ts`: introspección en producción, alias > 10, método GET rechazado, rate limit de login.
- `tests/seguridad-fuerza-bruta.test.ts`: 10 intentos fallidos, luego `TOO_MANY_REQUESTS`.
- `tests/seguridad-login.test.ts`: error genérico y SQLi por GraphQL.
- Migrar `tests/helpers.ts`, `tests/auth.test.ts`, `tests/productos.test.ts`, `tests/pedidos.test.ts` y `tests/reportes.test.ts` a GraphQL.

### Riesgos

- El rate limit en memoria no se comparte entre workers; se documenta como limitación local.
- El límite de alias debe dejar pasar las consultas del frontend (máximo 2 alias).
