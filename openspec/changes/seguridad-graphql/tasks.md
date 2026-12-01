## Tareas

- [ ] 1.1 Actualizar src/graphql/schema.graphql agregando limit: Int opcional en productos y pedidos, y regenerar tipos con npm run codegen (CA-1, CA-2).
- [ ] 1.2 Escribir tests de seguridad en tests/seguridad-graphql-28-29.test.ts cubriendo CA-1 a CA-5 (rojo).
- [ ] 2.1 Implementar validarLimiteLista, reglaCostoMaximo y middlewareLimiteBatching en src/graphql/seguridad.ts (CA-1..CA-5).
- [ ] 2.2 Integrar reglaCostoMaximo y middlewareLimiteBatching en src/app.ts y aplicar validarLimiteLista en src/graphql/resolvers/pedidos.resolver.ts y src/services/pedidos.service.ts hasta poner los tests en verde (CA-1..CA-5).
- [ ] 3.1 Documentar las Fallas 28 y 29 en SEGURIDAD-GRAPHQL.md.
