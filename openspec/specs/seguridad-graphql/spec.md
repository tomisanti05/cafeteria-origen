# seguridad-graphql Specification

## Purpose
TBD - created by archiving change seguridad-graphql-25-26. Update Purpose after archive.

## Requirements

### Requirement: Introspección y Sandbox desactivados en producción (Falla 25)

El servidor SHALL rechazar consultas de introspección y MUST NOT servir Sandbox/Playground cuando `NODE_ENV=production`.

#### Scenario: CA-1 — Introspección rechazada en producción

- Dado el servidor iniciado con `NODE_ENV=production`
- Cuando un cliente ejecuta `{ __schema { types { name } } }`
- Entonces la respuesta contiene un error de validación y no devuelve el esquema

#### Scenario: CA-2 — Landing de Apollo no disponible en producción

- Dado el servidor iniciado con `NODE_ENV=production`
- Cuando un navegador pide `GET /graphql`
- Entonces no recibe Sandbox/Playground y el endpoint solo acepta POST

### Requirement: Límite de alias y rate limit de login (Falla 26)

El servidor SHALL rechazar documentos con más de 10 alias por operación y SHALL limitar los intentos de login por IP + usuario, devolviendo `GRAPHQL_VALIDATION_FAILED` y `TOO_MANY_REQUESTS` respectivamente.

#### Scenario: CA-3 — Documento con más de 10 alias rechazado

- Dado un documento con 11 campos aliasados en una operación
- Cuando se envía a `/graphql`
- Entonces se rechaza con `GRAPHQL_VALIDATION_FAILED` antes de ejecutar resolvers

#### Scenario: CA-4 — Rate limit por intento de login

- Dado más de 5 intentos de login para el mismo IP + usuario en 15 minutos
- Cuando se envía otro intento
- Entonces la respuesta contiene `TOO_MANY_REQUESTS` y no se crea sesión

#### Scenario: CA-5 — Solo POST en /graphql

- Dado un cliente que intenta `GET /graphql` con una mutación
- Cuando el servidor recibe la petición
- Entonces responde 405 y no ejecuta la mutación

#### Scenario: CA-6 — CSRF y cookie de sesión se conservan

- Dado el login GraphQL
- Cuando se crea la sesión
- Entonces la cookie mantiene HttpOnly, SameSite y Secure en producción
- Y las mutaciones por POST JSON funcionan sin token CSRF adicional de Apollo
