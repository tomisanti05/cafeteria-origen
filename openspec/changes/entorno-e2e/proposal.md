## Problema

Los E2E de Playwright (`tests/e2e/pedido-publico.spec.ts` y `tests/e2e/cola-barra.spec.ts`) llaman `mutation { resetear }` y `mutation { sembrar }` en cada test para dejar la base en un estado conocido. Esas mutaciones solo se montan cuando `NODE_ENV === 'test'` (`src/app.ts`), pero:

1. **No hay forma documentada de levantar la app en modo test.** `docker-compose.yml` fija `NODE_ENV: development` y ningún script npm ni sección del README explica cómo correr el servidor con `NODE_ENV=test` y acceso a la base. Los E2E se ejecutan contra la app en development, que rechaza `resetear`/`sembrar`, así que `npm run test:e2e` no puede quedar verde.
2. **Residuo en la base persistente.** La base del volumen `datos_origen` guarda una fila vieja (`admin_graphql_objetivo`, creada por `tests/admin.test.ts` contra la base persistente) con la contraseña en texto plano. Esa fila hace fallar el test `las contraseñas NO se guardan en texto plano` de `npm run test:seguridad` (`tests/seguridad.test.ts`), y hoy la única salida es destruir el volumen (`docker compose down -v`), borrando datos.

Por qué importa para la entrega: el DoD del TP exige `test:seguridad` **y** `test:e2e` verdes antes de empezar y al entregar. Con el entorno actual, ninguno de los dos se puede cumplir sin pasos manuales no documentados ni destrucción de datos.

## Alcance

- **(a) Correr el E2E contra una app en modo test:** un override de docker compose (`docker-compose.e2e.yml`) que arranca el servicio `app` con `NODE_ENV: test`, reutilizando la misma base, red y volumen del stack de desarrollo, más un único script npm `npm run e2e` que levanta el stack de test (con `--wait` sobre el healthcheck) y corre Playwright.
- **(b) Limpieza del residuo:** en la preparación del entorno de test, un `DELETE FROM usuarios` condicionado que elimina únicamente las filas cuya contraseña no es un hash bcrypt (`password !~ '^\$2[aby]\$'`), ejecutado solo cuando `NODE_ENV === 'test'`. Nunca contra datos productivos (development/production), nunca destructivo de datos válidos.
- **(c) README:** documentar el flujo completo con un solo comando y cómo volver al stack de desarrollo.

## No-goals

- Migrar el runner de `node:test` a Vitest: es parte del TP pero va en un change propio.
- Modificar los E2E existentes, los tests de seguridad o el esquema SDL (`resetear`/`sembrar` ya están especificados en `cola-barra`).
- Cambiar la configuración Docker de desarrollo (`docker-compose.yml` no se edita; se agrega un override aparte).

## Capabilities afectadas

- entorno-e2e (nueva).

## Seguridad

- No toca las 24 correcciones del TP4 ni las fallas 25–32; las conserva.
- El `DELETE` de limpieza está gateado por entorno (`NODE_ENV === 'test'`) y condicionado por formato de contraseña (solo filas sin hash bcrypt), cumpliendo la regla de AGENTS.md: `resetear`/`sembrar` y limpieza solo con `NODE_ENV=test`, nunca datos productivos.
