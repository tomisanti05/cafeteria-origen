## Problema

En GraphQL, un unico endpoint POST /graphql recibe consultas de forma y tamano arbitrarios. Sin limites de complejidad ni control de lotes HTTP:
1. Falla 28 (Costo/complejidad y paginacion sin tope): un cliente puede anidar listas (pedidos -> items -> producto) o pedir miles de registros con un limit gigante, saturando la base de datos y la memoria del servidor.
2. Falla 29 (Batching HTTP sin limite): un cliente puede enviar un arreglo JSON con decenas o cientos de operaciones en un mismo POST /graphql, evadiendo limites por peticion y multiplicando la carga del servidor.

## Alcance

- Incorporar el argumento opcional limit: Int (tope maximo 50, valor por defecto 50) en Query.productos y Query.pedidos, rechazando valores fuera de rango (<= 0 o > 50) con BAD_USER_INPUT.
- Implementar una regla de validacion AST de GraphQL en src/graphql/seguridad.ts que calcule el costo/complejidad de cada operacion considerando anidamiento y multiplicadores de listas (limit), rechazando consultas que superen el maximo permitido (COSTO_MAXIMO = 300) con BAD_USER_INPUT antes de ejecutar resolvers.
- Limitar el batching HTTP en /graphql a un maximo de 5 operaciones por peticion (MAX_OPERACIONES_BATCH = 5), rechazando lotes mayores (o vacios) con BAD_USER_INPUT.
- Documentar las fallas 28 y 29 en SEGURIDAD-GRAPHQL.md.

## No-goals

- Fallas 25, 26, 27, 30, 31 y 32, que se integran en sus respectivos commits dentro de seguridad-graphql.

## Capabilities afectadas

- seguridad-graphql

## Seguridad

- Mitiga DoS por consultas GraphQL excesivamente costosas o con paginacion ilimitada (Falla 28).
- Mitiga DoS y evasion de rate limiting mediante batching masivo en POST /graphql (Falla 29).
