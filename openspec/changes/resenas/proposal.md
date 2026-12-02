# Propuesta

## ¿Por qué?

Actualmente, el esquema GraphQL declara las operaciones relacionadas con las reseñas, pero todavía no cuenta con los resolvers necesarios para consultar y crear reseñas. Es necesario completar esta funcionalidad para permitir que los usuarios consulten opiniones y que los usuarios autenticados puedan publicar nuevas reseñas de manera segura.

## ¿Qué cambia?

- Implementar `Query.resenas` para consultar públicamente las reseñas existentes.
- Implementar `Mutation.crearResena(texto, puntaje)`, disponible únicamente para usuarios autenticados.
- Validar que el texto tenga entre 1 y 500 caracteres.
- Validar que el puntaje sea un número entero entre 1 y 5.
- Integrar las operaciones GraphQL con el servicio existente de comentarios.
- Mantener el texto original en la base de datos y evitar la ejecución de contenido HTML o JavaScript al mostrar las reseñas.
- Migrar el formulario y el listado de reseñas del frontend para utilizar GraphQL.

## Capacidades

### Nuevas capacidades

- `resenas`: consulta pública y creación autenticada de reseñas, con validaciones y protección contra XSS.

### Capacidades modificadas

Ninguna.

## Impacto

- `src/graphql/schema.graphql`
- `src/graphql/resolvers/`
- `src/services/comentarios.service.ts`
- `src/public/`
- Tests de GraphQL y seguridad relacionados con reseñas.
- Base de datos PostgreSQL, mediante el servicio de comentarios existente.

No se agregan dependencias ni se modifican las operaciones REST de otras funcionalidades.