# Uso de IA — Cafetería Origen (TP Final GraphQL)

Bitácora del uso de agentes de IA en la parte GraphQL del TP. Cada entrada registra
qué se le pidió al agente, qué devolvió, qué estaba mal o era inseguro, cómo se
detectó y cómo se corrigió.

---

## Entrada 1 — DataLoader y test anti-N+1 (pedidos core)

**Qué se le pidió.** Implementar `Pedido.items` y `Mesa.pedidos` con DataLoader
(`src/graphql/loaders.ts`), siguiendo SDD (spec de OpenSpec) y TDD: primero un test
que contara las consultas SQL para demostrar el N+1.

**Qué devolvió.** La spec (`openspec/changes/dataloader-pedidos/`), el test
`tests/dataloader-pedidos.test.ts` que instrumenta `db.pool.query` con un contador,
y la implementación con tres loaders por request.

**Qué estaba mal.** En la primera corrida "verde", el contador siguió marcando 60
consultas para 5 pedidos: el test armaba un contexto forjado sin loaders, y el
fallback `contexto.loaders ?? crearLoaders()` creaba loaders ad hoc por cada campo,
destruyendo el batching. Además, la primera versión del test acumulaba pedidos entre
corridas (los creaba con `cliente` null y la limpieza de la batería no los borraba),
lo que hacía fallar un conteo que debía ser determinístico.

**Cómo se detectó.** Con el propio test de conteo (`CA-1`): seguía en rojo con la
implementación "terminada", y el detalle de `CA-2` mostraba 12 pedidos donde debían
ser 2. Nada de esto lo detectó el agente por su cuenta: hubo que correr la suite y
leer el mensaje de fallo.

**Cómo se corrigió.** El contexto del test pasó a armar loaders por corrida (igual
que `crearContexto` en una petición real) y el `before`/`after` del suite borra por
mesa los pedidos que siembra. El fallback quedó solo para contextos forjados viejos
de otros tests. El resultado final: 3 consultas SQL para 5 pedidos con ítems,
productos y mesas.

---

## Entrada 2 — Falla 30 (autorización por campo) y falla 32 (límite de body)

**Qué se le pidió.** Cubrir las fallas 30 y 32: redactar la spec, escribir los
tests en la batería de seguridad, corregir lo que fallara y documentar ambas fallas
en `SEGURIDAD-GRAPHQL.md`.

**Qué devolvió.** La spec con 6 criterios de aceptación, los tests (el anónimo
contra `pedido(id) { mesa { pedidos } }` debía dar `UNAUTHENTICATED`), y la
corrección: `exigirPersonal(contexto)` en el resolver de campo `Mesa.pedidos`.

**Qué estaba mal o era inseguro.** El propio change del dataloader que el agente
había hecho antes dejó `Mesa.pedidos` público: la falla 30 la introdujo la
implementación previa y quedó documentada como "no-goal" de ese change. Es un
ejemplo concreto de lo que dice la consigna: la IA "dijo que estaba bien" y la
relación nueva era una fuga de pedidos privados. Además, durante la verificación
apareció un falso positivo en la batería (`las contraseñas NO se guardan en texto
plano`) que no venía de este cambio sino de un residuo de `admin.test.ts` en la
base: hubo que rastrearlo antes de confirmar que el rojo propio era solo el esperado.

**Cómo se detectó.** Con el test en rojo de la falla 30 (`CA-1`): la query pública
sin sesión devolvía los pedidos de la mesa, tal como dice la reflexión de la falla.
El residuo de contraseñas se detectó comparando el detalle de la batería contra la
corrida anterior (un fail más de lo previsto).

**Cómo se corrigió.** El resolver de `Mesa.pedidos` exige rol de personal antes de
resolver (sin sesión `UNAUTHENTICATED`, con `CLIENTE` `FORBIDDEN`), los tests de
dataloader que consumen ese campo pasaron a usar contexto de personal, y la falla 32
quedó cubierta con el test del body de 150 KB (413). El residuo de la base se
borró y se identificó la causa (interacción entre suites) para no confundir futuras
corridas.

---

## Entrada 3 — Administración GraphQL: usuarios, roles y reportes

**Qué se le pidió.** Implementar y verificar las funcionalidades administrativas migradas a GraphQL: consulta de usuarios, cambio de roles, reportes y prueba de conexión. También se solicitó cubrir los permisos y los casos de error mediante pruebas.

**Qué devolvió.** Asistencia para desarrollar los resolvers, revisar las operaciones GraphQL y preparar pruebas en `tests/admin.test.ts`.

**Qué estaba mal o faltaba.** La cobertura inicial no contemplaba todos los casos límite, especialmente el intento de cambiar el rol de un usuario inexistente.

**Cómo se detectó.** Durante la revisión de los casos de prueba se identificó que faltaba verificar el comportamiento ante un usuario inexistente.

**Cómo se corrigió.** Se agregó un test para comprobar que el intento de modificar un usuario inexistente devuelve `NOT_FOUND`. La suite `tests/admin.test.ts` terminó con 10 pruebas aprobadas.

---

## Entrada 4 — Seguridad GraphQL: directiva @auth y manejo de errores

**Qué se le pidió.** Implementar una directiva `@auth` para controlar el acceso a campos GraphQL según la sesión y el rol del usuario. También se solicitó probar los accesos permitidos y rechazados y verificar que los errores internos no filtraran información sensible.

**Qué devolvió.** Una propuesta de implementación mediante `aplicarDirectivaAuth`, la integración de la directiva en el esquema GraphQL y pruebas automatizadas en `tests/auth-directive.test.ts`. También se trabajó en la extracción y prueba de `formatError`.

**Qué estaba mal o era inseguro.** La directiva todavía no existía cuando se escribieron las pruebas. Además, la ausencia de controles a nivel de campo puede permitir acceder a información protegida mediante relaciones del esquema, situación relacionada con la falla 30 de seguridad GraphQL.

**Cómo se detectó.** Primero, las pruebas fallaron porque no existía el módulo de la directiva (etapa RED). Después se verificaron los escenarios de usuario anónimo, usuario con rol insuficiente y administrador.

**Cómo se corrigió.** Se implementó `aplicarDirectivaAuth` en `src/graphql/directivas/auth.ts`, se integró en `src/app.ts` y se incorporó `@auth` al esquema. Las cuatro pruebas de `tests/auth-directive.test.ts` pasaron. También se verificó `formatError` mediante cuatro pruebas unitarias para evitar la exposición de detalles internos.