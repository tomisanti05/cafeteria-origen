## Diseño técnico

### SDL

```graphql
type Usuario {
  id: ID!
  usuario: String!
  nombre: String!
  rol: Rol!
}

type Query {
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}
```

### Resolver

- `sesion.resolver.ts` valida con Zod (`usuario` 3..40, `contrasena` 8..72).
- `login`:
  - aplica el rate limit por IP + usuario antes de autenticar;
  - llama a `usuariosService.autenticar()`;
  - si falla, responde `UNAUTHENTICATED` con mensaje genérico;
  - si funciona, `crearSesion(req, res, usuarioSesion)` y devuelve el usuario.
- `logout`: `destruirSesion(req)`, `limpiarCookieSesion(res)`, devuelve `true`.
- `yo`: devuelve el usuario del contexto o `null`.

### Rate limit

- Contador en memoria por `IP + usuario`, ventana de 15 minutos.
- Cuenta cada intento de login (no solo los fallidos) y se reinicia al autenticar correctamente.
- Al superar 5 intentos responde `TOO_MANY_REQUESTS`.
- En producción se reemplazaría por un almacén compartido (Redis).

### Frontend

- `admin.html` carga `graphql.js` antes de `admin.js`.
- `admin.js` usa `consultar('mutation Login...')`, `consultar('mutation Logout...')` y `consultar('query Yo...')`.
- El resto del panel sigue por REST.

### Riesgos

- El rate limit en memoria no se comparte entre procesos; se documenta como limitación local.
- `Usuario.nombre` es nullable en la base; se usa el username como fallback.
