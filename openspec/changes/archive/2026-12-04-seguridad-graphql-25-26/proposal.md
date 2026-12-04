## Problema

**Falla 25:** el esquema GraphQL permite introspección y el landing de Apollo/Sandbox en producción, lo que facilita descubrir tipos, campos y mutaciones internas.

**Falla 26:** no hay límite de alias por operación ni rate limit por intento de login. Un atacante puede enviar cientos de campos aliasados en un solo documento para probar credenciales, y el login no cuenta los intentos.

## Alcance

- Desactivar introspección, Sandbox y Playground cuando `NODE_ENV=production`.
- Agregar una regla de validación que rechace más de 10 alias por operación con `GRAPHQL_VALIDATION_FAILED`.
- Rate limit por intento de login, por IP + usuario, con `TOO_MANY_REQUESTS`.
- Bloquear métodos distintos de POST en `/graphql` con 405.
- Migrar los tests de login/catálogo/pedidos afectados por la eliminación de rutas REST a GraphQL.
- Documentar fallas 25 y 26 en `SEGURIDAD-GRAPHQL.md` y agregar 2 entradas a `USO-DE-IA.md`.

## No-goals

- Cambiar los límites de costo, profundidad o batching ya existentes.
- Exportar sesiones de IA a `docs/sesiones/`.
- Reemplazar el rate limit en memoria por Redis.

## Capabilities afectadas

- `seguridad-graphql`

## Seguridad

- Falla 25: reduce la superficie de reconocimiento del esquema en producción.
- Falla 26: frena fuerza bruta por alias y por repetición de login.
- Se conservan las correcciones del TP4: bcrypt, SQL parametrizado, cookie de sesión, CSRF y errores genéricos.
