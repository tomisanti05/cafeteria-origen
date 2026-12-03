## Tareas

- [x] 1.1 Escribir tests unitarios del esquema Zod `esquemaNuevoPedido` en `tests/crear-pedido-zod.test.ts` cubriendo `CA-2`, `CA-3`, `CA-4` y `CA-6` (rojo).
- [x] 1.2 Escribir tests de integración HTTP contra `POST /graphql` en `tests/crear-pedido.test.ts` cubriendo `CA-1`, `CA-2`, `CA-3`, `CA-4`, `CA-5` y `CA-6` (rojo).
- [x] 1.3 Migrar a GraphQL los 2 tests de la batería de seguridad (`tests/seguridad.test.ts`: cantidades negativas y no numéricas) cubriendo `CA-7` (rojo).
- [x] 1.4 Migrar a GraphQL el test de inyección SQL del filtro por mesa (`tests/seguridad.test.ts`) cubriendo `CA-8`. El equivalente (`Query.pedidos` parametrizado) ya está implementado: el test REST original pegaba a una ruta eliminada y pasaba vacuamente.
- [x] 2.1 Implementar `Mutation.crearPedido` con Zod en `src/graphql/resolvers/pedidos.resolver.ts` y ajustar `src/services/pedidos.service.ts` (`mesa`/`cliente` opcionales) hasta poner los tests en verde (`CA-1`..`CA-7`).
- [x] 2.2 Verificar `npm run typecheck` y la suite de pedidos en verde.
