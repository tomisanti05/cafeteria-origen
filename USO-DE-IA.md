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
