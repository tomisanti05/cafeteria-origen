## Problema

La SDL declara `login`, `logout` y `yo`, pero no existen resolvers. El panel de administración sigue usando rutas REST de sesión que ya no están montadas, por lo que no puede iniciar sesión ni mantener la sesión.

## Alcance

- Implementar `Mutation.login`, `Mutation.logout` y `Query.yo` con la cookie de sesión del TP4.
- Usar `usuariosService.autenticar()` (bcrypt + SQL parametrizado) y `crearSesion()`.
- Devolver el mismo error para usuario inexistente y contraseña incorrecta.
- Agregar `nombre` a `Usuario` en la SDL y mapearlo con fallback al username.
- Migrar `admin.js` y `admin.html` a operaciones GraphQL nombradas `Login`, `Logout` y `Yo`.
- Validar credenciales con Zod.

## No-goals

- Migrar el resto del panel (productos, pedidos, reportes, uploads) a GraphQL.
- Cambiar el almacenamiento de sesiones ni la duración de la cookie.
- Exportar sesiones de IA.

## Capabilities afectadas

- `sesion-graphql`

## Seguridad

- Login real con bcrypt, error genérico y cookie HttpOnly/SameSite.
- Rate limit por intento de login (IP + usuario) con `TOO_MANY_REQUESTS`.
- Logout borra la sesión del servidor, no solo la cookie.
