## Comandos y artefactos afectados

```bash
# package.json (nuevo script, único comando del flujo E2E)
npm run e2e
# equivale a:
# docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait && playwright test
```

```yaml
# docker-compose.e2e.yml (nuevo override)
services:
  app:
    environment:
      NODE_ENV: test
```

```sql
-- src/inicializar.ts · limpieza en la preparación del entorno de test (NODE_ENV=test)
DELETE FROM usuarios WHERE password !~ '^\$2[aby]\$'
```

No hay SDL nuevo ni modificado: `extend type Mutation { resetear: Boolean! sembrar: Boolean! }` ya está especificado en `cola-barra` y se monta solo con `NODE_ENV=test`. Al ser infraestructura de entorno, los escenarios no esperan errores GraphQL del cliente y por eso no aplica `extensions.code`; el único contrato observado por los E2E es `resetear`/`sembrar` devolviendo `true` y HTTP 200 en `POST /graphql`.

## ADDED Requirements

### Requirement: El E2E corre contra una app en modo test

El repositorio SHALL proveer un mecanismo de un solo comando (`npm run e2e`) que levante la aplicación con `NODE_ENV=test`, la misma base de datos del stack de desarrollo y acceso a ella, de modo que los E2E de Playwright (`tests/e2e/*.spec.ts`) MUST correr contra un servidor que exponga `Mutation.resetear` y `Mutation.sembrar` (montadas solo con `NODE_ENV=test` según `src/app.ts`) y MUST terminar en verde.

#### Scenario: CA-1 — el E2E corre contra una app en NODE_ENV=test que expone resetear/sembrar

- Dado el stack levantado con `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait` (o directamente `npm run e2e`), con `app` corriendo con `NODE_ENV=test` y conectado a la base del volumen `datos_origen`
- Cuando Playwright ejecuta `tests/e2e/pedido-publico.spec.ts` y `tests/e2e/cola-barra.spec.ts`, cuyos specs envían `POST /graphql` con `mutation { resetear }` y `mutation { sembrar }`
- Entonces ambas mutaciones devuelven `true` con HTTP 200 (sin `errors`), la base queda en estado conocido y `npm run test:e2e` termina en verde sin pasos manuales adicionales.

### Requirement: La preparación del entorno de test elimina contraseñas sin hash

La preparación del entorno de test (ejecutada por `arrancar()`/`inicializarBase()` y por `Mutation.resetear`) MUST eliminar de la tabla `usuarios` únicamente las filas cuya contraseña no tenga formato de hash bcrypt (`password !~ '^\$2[aby]\$'`), y SHALL ejecutar ese `DELETE` solo cuando `NODE_ENV === 'test'`; en development y production MUST ser no-op. El SQL es una constante sin entrada del usuario.

#### Scenario: CA-2 — la preparación del entorno de test elimina usuarios con contraseña sin hash

- Dado la base persistente del volumen `datos_origen` con una fila vieja (`admin_graphql_objetivo`) cuya contraseña está en texto plano (sin hash bcrypt) y que hace fallar el test `las contraseñas NO se guardan en texto plano` de `npm run test:seguridad`
- Cuando la aplicación arranca con `NODE_ENV=test` (o se ejecuta `mutation { resetear }` contra esa app) y corre la preparación del entorno de test
- Entonces la fila con contraseña sin hash se elimina de `usuarios`, las filas con hash bcrypt se conservan, y `npm run test:seguridad` queda en verde sin destruir el volumen (`docker compose down -v`).

#### Scenario: CA-2b — la limpieza nunca corre fuera del entorno de test

- Dado la aplicación corriendo con `NODE_ENV=development` (o `production`) y una fila cualquiera en `usuarios`
- Cuando se ejecuta la preparación (`arrancar()`/`inicializarBase()`)
- Entonces no se ejecuta ningún `DELETE` sobre `usuarios`: la limpieza es no-op fuera de `NODE_ENV=test` y los datos productivos no se modifican.

### Requirement: Un solo comando documentado en el README

El README MUST documentar cómo correr el E2E end-to-end con el comando único `npm run e2e`, incluyendo el prerrequisito (Docker corriendo con la base del stack de desarrollo) y cómo volver al stack de desarrollo (`docker compose up -d --build`, sin override), de modo que un integrante nuevo del grupo pueda ejecutarlo sin pasos manuales extra.

#### Scenario: CA-3 — el mecanismo documentado se ejecuta con un solo comando desde el README

- Dado un checkout limpio del repositorio con Docker Desktop corriendo y los navegadores de Playwright instalados (`npx playwright install`)
- Cuando se ejecuta `npm run e2e` siguiendo el README actualizado
- Entonces el stack de test (app con `NODE_ENV=test` + base) levanta esperando el healthcheck, Playwright corre la suite E2E completa y termina en verde, sin requerir ningún otro paso manual ni editar archivos.
