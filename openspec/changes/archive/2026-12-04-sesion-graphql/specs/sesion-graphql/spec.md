## SDL agregado o modificado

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

## ADDED Requirements

### Requirement: Sesión GraphQL

El servidor SHALL autenticar con bcrypt y mantener la sesión del TP4 en una cookie HttpOnly/SameSite, exponiendo `login`, `logout` y `yo` por GraphQL.

#### Scenario: CA-1 — Login válido crea la sesión

- Dado un usuario con contraseña hasheada
- Cuando ejecuta `mutation { login(usuario: "...", contrasena: "...") { id usuario nombre rol } }`
- Entonces recibe el usuario y una cookie `sid` con HttpOnly y SameSite

#### Scenario: CA-2 — Error genérico sin enumeración

- Dado un usuario inexistente o una contraseña incorrecta
- Cuando intenta iniciar sesión
- Entonces recibe el mismo código `UNAUTHENTICATED` y el mismo mensaje, sin distinguir el caso

#### Scenario: CA-3 — Yo devuelve la sesión o null

- Dado una cookie de sesión válida
- Cuando ejecuta `query { yo { usuario rol nombre } }`
- Entonces recibe el usuario de la sesión
- Y sin cookie válida recibe `null` sin error

#### Scenario: CA-4 — Logout invalida la sesión en el servidor

- Dado una sesión activa
- Cuando ejecuta `mutation { logout }`
- Entonces la cookie se limpia y un `yo` posterior con el `sid` viejo devuelve `null`

#### Scenario: CA-5 — Credenciales inválidas por Zod

- Dado un usuario o contraseña fuera de rango
- Cuando ejecuta `login`
- Entonces responde `BAD_USER_INPUT` sin consultar la base

#### Scenario: CA-6 — Rate limit por intento de login

- Dado más de 5 intentos de login para el mismo IP + usuario en 15 minutos
- Cuando ejecuta otro intento
- Entonces responde `TOO_MANY_REQUESTS` y no autentica

#### Scenario: CA-7 — El panel usa GraphQL

- Dado `admin.html`
- Cuando carga `admin.js`
- Entonces las operaciones de login, logout y yo usan `consultar()` contra `/graphql`
