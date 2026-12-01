# AGENTS.md — Cafetería Origen · TP Final GraphQL

## Contexto

- Repo base: TP4 de Cafetería Origen. El TP Final migra REST a GraphQL, conserva las 24 correcciones del TP4 y agrega las fallas 25–32.
- Fuente de verdad: PDF del TP. Si el código o el README lo contradicen, documentar y pedir revisión.
- Paths reales: `src/public` (raíz estática), `src/graphql/schema.graphql` (contrato) y `src/graphql/resolvers/`. La rama principal es `master`; la consigna la llama `main`.
- Antes de cambiar: leer `README.md`, `package.json`, `src/app.ts`, `src/services/`, `src/middleware/`, `tests/` y el esquema.

## Flujo obligatorio

1. **OpenSpec:** crear o actualizar el change (`proposal.md`, `design.md`, `tasks.md`, `specs/<capability>/spec.md`). La spec se aprueba en un PR antes de código.
2. **Test rojo:** un test por `CA-N`; debe fallar por la funcionalidad ausente.
3. **Verde:** implementación mínima.
4. **Refactor:** solo con tests verdes.

- Sin spec aprobada no se implementa. El agente puede redactar; el grupo revisa y aprueba.
- Un change por funcionalidad y por falla 25–32; los de seguridad comparten `seguridad-graphql`.
- Si un test está mal, se corrige la spec en un commit propio y después el test. Nunca se ajusta un test para que pase la implementación.

## Reglas

- TS `strict: true`, sin `any`; tipos generados o `unknown` + narrowing.
- Resolvers delgados: validan, autorizan y llaman a `src/services/`; no duplicar `calcularPrecio()` ni totales.
- SQL parametrizado; valores del usuario por `variables`, nunca interpolados.
- Autorización en cada resolver y campo sensible, no solo en la query raíz.
- No debilitar, borrar, saltear ni modificar tests para que pasen.
- No afirmar que algo funciona sin ejecutar el comando y ver el resultado.
- Alcance = spec activa. Cambios de arquitectura o contradicciones: documentar y pedir revisión.
- No actualizar dependencias sin justificar; respetar versiones y lockfile. `resetear`/`sembrar` solo con `NODE_ENV=test`; no datos productivos.

## Stack y comandos

- Apollo Server 4 (`@apollo/server`) + `expressMiddleware`; graphql 16; versiones fijadas. SDL única fuente; `npm run codegen`; no editar `src/graphql/generated/types.ts`.
- Zod en mutaciones; DataLoader; Vitest + Supertest + Playwright.
- Baseline: `npm test`, `npm run test:seguridad` y `npm run check:security` verdes antes de empezar. Si están rojos, se arregla primero.
- `npm test` corre unit/resolvers/integración sin Docker, con base de test. Hoy usa `node:test`; migrar el runner es parte del TP.
- También deben quedar verdes `test:seguridad`, `check:security` y `test:e2e`.

## Arquitectura

- `src/graphql/{schema.graphql,contexto.ts,loaders.ts,seguridad.ts,resolvers/}`; un resolver por tipo. `contexto.ts` lee la sesión y arma los loaders.
- Se conservan DB, `src/services/`, reglas de negocio, sesión/cookie, `POST /api/admin/imagenes`, `GET /api/salud` y Docker (falla 24).
- Se eliminan `routes/*.routes.ts`; todo el negocio pasa por `POST /graphql`; mutaciones solo por POST.
- `Pedido.mesa` y `Mesa.pedidos` tienen resolver propio; admiten ausencia de mesa/pedidos. Uploads siguen por REST.

## Seguridad

- Conservar las 24 correcciones del TP4: SQL parametrizado, XSS (`textContent` y errores sin entrada sin escapar), CSRF de Apollo, rate limit por login real, authz por campo, `probarConexion` con whitelist sin shell, sin query de diagnóstico y `formatError` sin stack/SQL/rutas/credenciales.
- Fallas 25–32: introspección off en producción; límite de alias y login real; profundidad máxima 6; costo/complejidad y `limit` máximo; batching off o máximo 5; authz en campos anidados; sugerencias off en producción; body máximo ~100 KB.
- Observar cada falla a mano en localhost, sin scripts de ataque. Documentar qué es, cómo se observó, corrección, test y qué cambiaría en un proyecto real en `SEGURIDAD-GRAPHQL.md`.
- `npm run test:seguridad` cubre las 24 fallas del TP4 y al menos un test por cada 25–32.

## Frontend

- Único cliente: `src/public/js/graphql.js` con `consultar(operacion, variables)`. Ningún otro archivo hace fetch a `/graphql`.
- Operaciones con nombre; valores en `variables`; solo campos necesarios.
- Revisar `errors` aunque el HTTP sea 200; mostrar `message` con `textContent`; conservar estado.
- `src/public/barra.html`: una query para `PENDIENTE` y `EN_PREPARACION` con ítems y mesa, botones de avance y refresco cada 10 s.
- Imágenes por REST. Opcional +10: menú React con MSW `graphql.*` y Zod por operación.

## OpenSpec

- Única herramienta SDD. No Spec-Kit, `.specify/` ni `specs/` en la raíz.
- `openspec init --tools opencode` (1.9.0). Config en `openspec/config.yaml`, no `project.md`.
- Change: `openspec/changes/<change>/` con `.openspec.yaml`, `proposal.md`, `design.md`, `tasks.md` y `specs/<capability>/spec.md`. Al archivar: `openspec/specs/<capability>/spec.md` y `changes/archive/YYYY-MM-DD-<change>/`.
- Comandos: `/opsx-propose`, `/opsx-apply`, `/opsx-archive`; validar con `openspec validate --strict`.
- Spec: `### Requirement:` con `SHALL`/`MUST` y `#### Scenario: CA-N — ...` con Dado/Cuando/Entonces. Incluir SDL, errores con `extensions.code`, diseño (resolvers/services/loaders/Zod/seguridad) y tareas con test.
- Flujo: propose → revisión/PR → apply solo aprobado → archive. Cada `CA-N` tiene al menos un test con ese nombre, ej. `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.

## Git y DoD

- Commits: `spec: <funcionalidad>` → `test: ... (rojo)` → `feat: ... (verde)` → `refactor:` opcional.
- Rama por funcionalidad y PR a `master` (consigna: `main`), revisado por otro integrante. Commits del agente con `Co-Authored-By`; los manuales no lo necesitan.
- Tests funcionales del TP4 se migran, no se borran; eliminación justificada en el PR.
- DoD: spec aprobada, cada CA con test, evidencia rojo/verde, tests verdes, seguridad/tipado, PR revisado, change archivado.
