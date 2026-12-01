## Tareas

- [ ] 1.1 Escribir tests unitarios de transiciones de estado (`CA-3`, `CA-4`, `CA-5`) en `tests/transiciones-pedido.test.ts` (rojo).
- [ ] 1.2 Implementar `src/graphql/transiciones.ts` y soporte en `src/services/pedidos.service.ts` hasta poner los unitarios en verde (`CA-3`, `CA-4`, `CA-5`).
- [ ] 2.1 Escribir tests de resolvers con `executeOperation` para `Query.pedidos`, `Mutation.cambiarEstadoPedido` y `resetear`/`sembrar` por rol (`CA-1`..`CA-7`) (rojo).
- [ ] 2.2 Implementar `src/graphql/resolvers/pedidos.resolver.ts`, `src/graphql/resolvers/test.resolver.ts` y conectarlos en `src/graphql/resolvers/index.ts` y `src/app.ts` hasta poner los tests en verde (`CA-1`..`CA-7`).
- [ ] 3.1 Crear `src/public/barra.html` y `src/public/js/barra.js` con consulta única para `PENDIENTE` y `EN_PREPARACION`, botones de avance y refresco cada 10s (`CA-8`).
- [ ] 3.2 Crear suite E2E Playwright en `tests/e2e/cola-barra.spec.ts` usando `resetear` y `sembrar` (`CA-8`).
