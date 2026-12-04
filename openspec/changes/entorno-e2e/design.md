## Decisión (a): cómo se corre el E2E — override de docker compose + un script npm

Se elige un **override de compose** (`docker-compose.e2e.yml`) por sobre un script host-run que levante `src/server.ts` con `NODE_ENV=test`:

- La base solo existe dentro de la red `red_origen`: el servicio `db` **no publica** el puerto 5432 en el host y `DB_HOST` por defecto es `db` (resolvible solo dentro de la red de Docker). Correr la app desde el host exigiría publicar el puerto de la base y duplicar credenciales (`DB_USER`/`DB_PASSWORD`) fuera de compose.
- El flujo de tests ya está documentado como `docker compose exec app npm test`; reutilizar el mismo stack evita dos entornos divergentes.
- `scripts/check-security.ts` audita la configuración Docker: un override aparte no modifica `docker-compose.yml` (que `check:security` monta read-only en el contenedor) y mantiene la falla 24 intacta.

Mecánica:

- `docker-compose.e2e.yml`: solo el servicio `app` con `environment.NODE_ENV: test`. Hereda build, `DB_*`, red y volumen `datos_origen`.
- `npm run e2e` en `package.json`: `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait && playwright test`.
  - `--wait` bloquea hasta que `db` esté healthy y la app levante; Playwright corre desde el host (los navegadores están instalados ahí) contra `baseURL = http://localhost:8080`.
  - Recrear el contenedor `app` con el override activa la rama `esTest` de `src/app.ts`: el SDL agrega `extend type Mutation { resetear: Boolean! sembrar: Boolean! }` y se montan los resolvers de test.
- Volver a desarrollo: `docker compose up -d --build` (sin override) recrea `app` con `NODE_ENV: development`. Se documenta en el README.

## Decisión (b): limpieza del residuo — DELETE condicionado en la preparación de test

- Dónde: en `src/inicializar.ts`, dentro de la preparación del entorno de test (invocada por `arrancar()` al levantar el server y por `Mutation.resetear`, que llama a `inicializarBase()`). Al arrancar el stack e2e (`NODE_ENV=test`), la limpieza corre **antes** de que Playwright ejecute los specs.
- Qué: `DELETE FROM usuarios WHERE password !~ '^\$2[aby]\$'` — elimina solo filas cuya contraseña no tiene formato de hash bcrypt (`$2a$`/`$2b$`/`$2y$`). El SQL es una constante sin entrada del usuario (no hay nada que parametrizar); el patrón es el mismo que usa el test de seguridad (`tests/seguridad.test.ts`) para definir "sin hashear".
- Gate estricto: solo con `config.nodeEnv === 'test'`. En development/production la preparación no ejecuta ningún `DELETE` (regla de AGENTS.md: nunca datos productivos). El objetivo conocido es la fila `admin_graphql_objetivo`, pero el criterio es el formato de la contraseña, no el username, para cubrir cualquier residuo futuro de baterías contra la base persistente.
- Idempotente: si no hay filas sin hash, el `DELETE` es no-op; no reemplaza `docker compose down -v` como herramienta de último recurso, pero hace innecesario destruir el volumen por este residuo.

## Decisión (c): alcance

Este change **no** migra el runner a Vitest, no toca tests existentes ni el SDL de `resetear`/`sembrar` (especificados en `cola-barra`). Si la migración a Vitest se hace, será un change propio.

## Archivos afectados

- `docker-compose.e2e.yml` (nuevo): override con `NODE_ENV: test`.
- `package.json`: script `e2e` (único comando).
- `src/inicializar.ts`: limpieza condicionada en la preparación de test.
- `README.md`: sección "Correr los tests E2E" con `npm run e2e`, prerrequisitos y cómo volver a desarrollo.
- `tests/entorno-e2e.test.ts` (nuevo): tests CA-1..CA-3.
- `Dockerfile` (desviación menor, documentada): se agrega `docker-compose.e2e.yml` al `COPY` de archivos de infraestructura (junto a `docker-compose.yml`, que ya se copia). Motivo: `tests/entorno-e2e.test.ts` corre dentro del contenedor y debe poder leer el override para verificarlo (CA-1); el `package.json` horneado ya se refresca con el `--build` del propio flujo. No cambia la configuración de desarrollo ni la falla 24.

## Riesgos y mitigaciones

- Riesgo: eliminar un usuario "legítimo" cuya contraseña no fuera hash bcrypt.
  - Mitigación: el `DELETE` solo corre con `NODE_ENV=test`, y en modo test no hay datos productivos; además la corrección VUL-13 garantiza que todas las contraseñas nuevas se guardan con bcrypt, así que una contraseña sin hash en modo test es residuo por definición. El test CA-2 verifica ambas caras: limpia en test, no-op en el resto.
- Riesgo: el override de compose quede activo por accidente en desarrollo.
  - Mitigación: nunca se usa `-f docker-compose.e2e.yml` en los comandos de desarrollo del README; el README documenta explícitamente cómo volver.
