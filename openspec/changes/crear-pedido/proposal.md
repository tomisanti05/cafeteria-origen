## Problema

El esquema GraphQL declara `Mutation.crearPedido(input: NuevoPedidoInput!): Pedido!` pero no tiene resolver: la operación falla con `Cannot query field` en tiempo de ejecución. El sitio público aún crea pedidos por REST (`POST /api/pedidos`), ruta que ya no existe. Además, dos tests de la batería de seguridad del TP4 (cantidades negativas y no numéricas) siguen apuntando a REST y fallan con 404.

## Alcance

- Implementar `Mutation.crearPedido` con validación Zod en el resolver: `mesaId` opcional (entero 1..999), entre 1 y 20 ítems, cada uno con `productoId` entero positivo y `cantidad` entera entre 1 y 20.
- Crear el pedido en estado `PENDIENTE` con el total calculado por `calcularPrecio()` (sin recalcular en el resolver).
- Devolver `BAD_USER_INPUT` cuando `mesaId` o un `productoId` son inválidos o inexistentes.
- Ajustar `src/services/pedidos.service.ts` para aceptar `mesa` y `cliente` opcionales (columnas nulables en la base) sin tocar el resto de las reglas de dominio.
- Migrar a GraphQL los 2 tests de la batería de seguridad del TP4 (cantidades negativas y no numéricas) que siguen pegando a `POST /api/pedidos`.
- Migrar a GraphQL el test de inyección SQL del filtro por mesa (pegaba a `GET /api/pedidos?mesa=`, ruta eliminada, y pasaba vacuamente sobre el 404): el payload llega por `variables` a `Query.pedidos(mesaId)` y no amplía la consulta.
- Cubrir con tests unitarios del esquema Zod y de integración HTTP contra `POST /graphql`.

## No-goals

- `Query.pedido(id)` pública y `Mesa.pedidos` (van en changes propios del Integrante 2).
- DataLoader y eliminación del N+1 (change `dataloader-pedidos`).
- Fallas 30 y 32 (change `seguridad-graphql` del Integrante 2).
- Migración del frontend (change propio al final).

## Capabilities afectadas

- `crear-pedido`

## Seguridad

- Mantiene la falla 9 del TP4 (validación de cantidades en el servidor): el rango 1..20 se aplica en el resolver con Zod antes de llegar al servicio.
- Mantiene las fallas 1-4 del TP4: los valores del usuario viajan por `variables` y llegan al SQL como parámetros, nunca concatenados.
- Los errores esperados se responden con `BAD_USER_INPUT`, nunca `INTERNAL_SERVER_ERROR`.
