## Tareas

- [ ] 1.1 Crear rama `entorno-e2e` y abrir el PR de la spec para revisión del grupo (prerrequisito: `npm test`, `npm run test:seguridad` y `npm run check:security` verdes o arreglados primero).
- [ ] 1.2 Escribir test rojo en `tests/entorno-e2e.test.ts` con `CA-1`, `CA-2` y `CA-3` (`CA-2`: la preparación con `NODE_ENV=test` elimina usuarios con contraseña sin hash y fuera de test no elimina nada; `CA-1`/`CA-3`: el stack con override expone `resetear`/`sembrar` y `npm run e2e` es un único comando). Debe fallar por la funcionalidad ausente.
- [ ] 2.1 Crear `docker-compose.e2e.yml` con `NODE_ENV: test` para el servicio `app` y agregar el script `npm run e2e` (compose up con override + `--wait` + `playwright test`) (CA-1, CA-3).
- [ ] 2.2 Implementar el `DELETE` condicionado (solo contraseñas sin hash bcrypt) en la preparación del entorno de test en `src/inicializar.ts`, gateado por `NODE_ENV=test` (CA-2).
- [ ] 2.3 Verificar en localhost: `npm run e2e` verde (CA-1, CA-3) y `npm run test:seguridad` verde tras la limpieza (CA-2). Registrar evidencia rojo/verde.
- [ ] 3.1 Actualizar `README.md` con la sección del E2E: prerrequisito Docker corriendo, `npm run e2e` como único comando y cómo volver al stack de desarrollo (CA-3).
- [ ] 4.1 Refactor opcional solo con tests verdes; sin cambios de comportamiento.
