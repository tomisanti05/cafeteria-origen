## Arquitectura y componentes

- Esquema SDL (src/graphql/schema.graphql):
  - productos(filtro: FiltroProductos, limit: Int): [Producto!]!
  - pedidos(mesaId: Int, estado: EstadoPedido, limit: Int): [Pedido!]!
- Modulo de seguridad GraphQL (src/graphql/seguridad.ts):
  - Constantes exportadas: LIMITE_MAXIMO_LISTA = 50, COSTO_MAXIMO = 300, MAX_OPERACIONES_BATCH = 5.
  - validarLimiteLista(limit): valida con Zod que limit sea entero entre 1 y 50 (si es null/undefined, devuelve 50); ante valores invalidos lanza GraphQLError con extensions.code = BAD_USER_INPUT.
  - reglaCostoMaximo(maxCosto): recorre el AST de la consulta (ValidationContext), expande fragmentos, pondera cada seleccion segun el tipo de campo (listas multiplican sus hijos por limit o 10 por defecto) y emite GraphQLError con extensions.code = BAD_USER_INPUT si supera maxCosto.
  - middlewareLimiteBatching: middleware Express previo a expressMiddleware en /graphql que rechaza arreglos vacios o con mas de 5 operaciones con HTTP 400 y extensions.code = BAD_USER_INPUT.
- Integracion: src/app.ts registra reglaCostoMaximo(COSTO_MAXIMO) en ApolloServer y middlewareLimiteBatching antes de expressMiddleware; pedidos.resolver.ts y pedidos.service.ts aplican validarLimiteLista y LIMIT.

## Justificacion de DataLoader y evitar N+1

- Acotar limit <= 50 y ponderar listas anidadas en reglaCostoMaximo frena la amplificacion exponencial antes de ejecutar resolvers.

## Riesgos y mitigaciones

- Riesgo: omitir limit en listas anidadas para evadir el calculo de costo.
- Mitigacion: aplicar un multiplicador por defecto (10) en el AST cuando falta limit y LIMIT 50 en SQL.
