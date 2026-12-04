# ☕ Cafetería Origen — API GraphQL (TP Final · Programación IV)

> Sitio web + **API GraphQL** de una cafetería de especialidad, construido sobre
> el stack del TP4 (Express + PostgreSQL + Docker) con las **24 fallas de
> seguridad del TP4 corregidas** y las **8 fallas propias de GraphQL (25 a 32)**
> prevenidas, testeadas y documentadas.
>
> La historia es la de **Valentina**, que abrió una cafetería de especialidad:
> el negocio creció y la API REST se migró a GraphQL para que cada pantalla pida
> exactamente los campos que necesita, en una sola llamada.

El proyecto **funciona**: la web anda, la API responde, los pedidos se calculan
y las cinco suites (`npm test`, `test:seguridad`, `check:security`, `typecheck`
y `npm run e2e`) están en verde. Las fallas del TP4 se conservan documentadas en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) como catálogo didáctico: **en este
repo ya están corregidas** y su corrección se verifica con la batería de
seguridad.

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

```bash
cd cafeteria-origen
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Cola de la barra | http://localhost:8080/barra.html |
| Panel de administración | http://localhost:8080/admin.html |
| API GraphQL | `POST http://localhost:8080/graphql` |
| Healthcheck | http://localhost:8080/api/salud |

> **Si el puerto 8080 está ocupado** (es muy común en máquinas con varios
> proyectos): `export APP_PORT=8090` (Linux/macOS) o `$env:APP_PORT=8090`
> (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

### Correr los tests

Hay **dos baterías**, y conviene entender la diferencia:

| Comando | Qué mide | Al empezar | Al terminar |
|---|---|---|---|
| `npm test` | **Funcional**: el negocio (catálogo, pedidos, login, reportes) | ✔ en verde | ✔ en verde |
| `npm run test:seguridad` | **Seguridad**: comprueba que las fallas estén corregidas | ✘ en rojo | ✔ en verde |
| `npm run test:todo` | Las dos juntas | — | — |

```bash
docker compose exec app npm test              # tests funcionales
docker compose exec app npm run test:seguridad # batería de seguridad
docker compose exec app npm run test:todo      # todo junto
```

> **La batería funcional** describe el comportamiento del negocio. Debe quedar
> **en verde antes de las correcciones y en verde después** (los helpers ya
> buscan el token anti-CSRF si existe, así que el token no los rompe).
>
> **La batería de seguridad** (`tests/seguridad*.test.ts`) es la que comprueba que
> las vulnerabilidades estén **solucionadas**, incluidas las fallas 25 a 32 propias
> de GraphQL. Es la **rúbrica automática** del práctico.
>
> **Sobre el runner:** la suite de la API usa hoy el runner integrado `node:test`
> (sin dependencias extra, `--test-concurrency=1`). La migración a Vitest es una
> decisión pendiente del grupo: de hacerse, va en un change propio de OpenSpec
> con su ciclo `spec:` → `test:` → `feat:`. El menú React (`frontend/`) sí usa
> Vitest.

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** mientras queden controles críticos sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.
El objetivo es que termine en `✔` sin que se rompan los tests.

### Correr los tests E2E (Playwright)

Los specs de `tests/e2e/` llaman `mutation { resetear }` y
`mutation { sembrar }` para dejar la base en un estado conocido. Esas
mutaciones solo se montan con `NODE_ENV=test` (`src/app.ts`), así que los
E2E corren contra el mismo stack de Docker, con la app en modo test.

**Prerrequisitos:** Docker Desktop corriendo y los navegadores de Playwright
instalados en el host (`npx playwright install`, primera vez).

Un solo comando desde la raíz del repo:

```bash
npm run e2e
```

Equivale a `docker compose -f docker-compose.yml -f docker-compose.e2e.yml
up -d --build --wait && playwright test`: levanta la app con
`NODE_ENV=test` (el override `docker-compose.e2e.yml` solo cambia el
entorno del servicio `app`), espera el healthcheck reutilizando la misma
base y red del stack de desarrollo, y corre la suite E2E completa contra
`http://localhost:8080`.

Además, al arrancar en modo test, la preparación del entorno
(`src/inicializar.ts`) elimina de `usuarios` las filas residuales cuya
contraseña no es un hash bcrypt (p. ej. la vieja `admin_graphql_objetivo`),
con lo que `npm run test:seguridad` queda en verde **sin** destruir el
volumen con `docker compose down -v`. Fuera de `NODE_ENV=test` esa limpieza
es no-op: los datos de desarrollo nunca se tocan.

**Volver al stack de desarrollo** (importante: no dejar la app en modo
test):

```bash
docker compose up -d --build
```

Sin el override, el contenedor `app` se recrea con `NODE_ENV=development`.

### Menú React (opcional +10)

El menú de mesa del TP3 migrado a GraphQL vive en `frontend/`, como app
React independiente (Vite + Vitest + Testing Library + MSW 2). Habla
**solo** con `POST /graphql` mediante tres operaciones con nombre
(`Menu`, `EnviarPedido`, `SeguirPedido`), un esquema Zod por operación y
handlers MSW `graphql.*` para desarrollo y tests. El cliente revisa
`errors[]` aunque el HTTP sea 200 y muestra `message` como texto plano.

```bash
cd frontend
npm install          # primera vez
npm test             # suite del menú (Vitest + MSW, sin servidor)
npm run typecheck    # TS strict, sin any
npm run dev          # desarrollo: proxy de Vite a /graphql
```

El proxy apunta por defecto a `http://localhost:8080` (el contenedor
`app` publicado por `docker compose up`). Si el servidor corre en el
host con `npm run dev` (puerto 3000), usar:

```bash
GRAPHQL_PROXY=http://localhost:3000 npm run dev
```

Con el servidor levantado, abrí <http://localhost:5173> (o
`http://localhost:5173/?mesa=4` para simular el QR de una mesa). El
build de producción (`npm run build`) genera `frontend/dist/`.

---

## 2. Usuarios de prueba

| Usuario | Contraseña | Rol | Qué sirve para |
|---|---|---|---|
| `admin` | `admin` | admin | Credencial **por defecto** (falla de configuración) |
| `valentina` | `origen2024` | admin | La dueña del negocio |
| `barista` | `cafe123` | barista | Usuario legítimo no administrador |
| `mozo` | `mozo123` | mozo | Personal de sala |
| `cliente` | `cliente` | cliente | Para probar la **escalada de privilegios** |

Las contraseñas están **hasheadas con bcrypt** en la base (corrección de la
falla 11 del TP4). `admin/admin` es una credencial de ejemplo que el checklist
marca como recomendación pendiente para un proyecto real: no debe existir en
producción.

---

## 3. Estructura

```
cafeteria-origen/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── docker-compose.e2e.yml      # override NODE_ENV=test para los E2E (npm run e2e)
├── Dockerfile
├── tsconfig.json               # TypeScript strict, sin any
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express + Apollo Server 4 (expressMiddleware)
│   ├── config.ts               # configuración (secretos por entorno)
│   ├── db.ts                   # pool de PostgreSQL
│   ├── catalogo.ts             # catálogo y cálculo de precios (calcularPrecio)
│   ├── inicializar.ts          # carga inicial + limpieza del entorno de test
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── middleware/             # sesión, auth, errores
│   ├── services/               # lógica de negocio (SQL parametrizado)
│   ├── graphql/                # la API del TP Final
│   │   ├── schema.graphql      # SDL: única fuente de verdad del contrato
│   │   ├── contexto.ts         # usuario de la sesión + loaders por request
│   │   ├── loaders.ts          # DataLoader (sin N+1)
│   │   ├── seguridad.ts        # profundidad, costo, alias, batching
│   │   ├── format-error.ts    # errores sin stack/SQL/rutas
│   │   ├── directivas/         # @auth(rol: ...) a nivel de campo
│   │   ├── generated/          # tipos generados (npm run codegen, no editar)
│   │   └── resolvers/          # un archivo por tipo: delgados, Zod en mutaciones
│   └── public/                 # el sitio web (HTML + CSS + JS + graphql.js)
├── frontend/                   # menú React opcional (TP3 migrado a GraphQL)
├── tests/                      # unitarias, resolvers, integración, seguridad, e2e
├── openspec/                   # SDD: changes activos, specs y archivo
├── docs/sesiones/              # logs exportados de las sesiones con el agente
└── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
```

---

## 4. La API GraphQL

Toda la funcionalidad vive en un único endpoint: **`POST /graphql`** (solo POST;
`GET` responde 405). El contrato completo está en
[`src/graphql/schema.graphql`](src/graphql/schema.graphql) — la SDL es la única
fuente de verdad y `npm run codegen` regenera los tipos. `Pedido.mesa` y
`Mesa.pedidos` se resuelven con resolvers propios (con DataLoader, sin N+1).

### Resumen de operaciones y acceso

| Operación | Acceso |
|---|---|
| `productos(filtro, limit)`, `producto(id)`, `resenas`, `pedido(id)` | público |
| `yo` | público (devuelve `null` sin sesión) |
| `pedidos(mesaId, estado, limit)`, `cambiarEstadoPedido` | BARISTA, MOZO, ADMIN |
| `login`, `logout` | público |
| `crearPedido` | público (conoce el id de la mesa alcanza) |
| `crearResena` | usuario logueado (`@auth`) |
| `reportePorOrigen`, `usuarios`, `facturacion`, `ticketPromedio`, `masVendido`, `ventasPorVariedad`, `cantidadVendidaPorTipo`, `cambiarRol`, `probarConexion` | ADMIN (`@auth(rol: ADMIN)`) |
| `resetear`, `sembrar` | solo `NODE_ENV=test` (no están en el esquema de producción) |

### Un ejemplo de cada operación

```graphql
# Catálogo con filtros (Menu del sitio público: solo los campos necesarios)
query Menu($filtro: FiltroProductos, $limit: Int) {
  productos(filtro: $filtro, limit: $limit) { id nombre precio }
}

# Un producto por id (null si no existe)
query Producto($id: ID!) { producto(id: $id) { id tipo nombre precio } }

# Seguir un pedido sin estar logueado (conoce el id alcanza)
query SeguirPedido($id: ID!) { pedido(id: $id) { estado total items { cantidad subtotal } } }

# Cola de la barra: una sola consulta con los dos estados (alias)
query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE) { id estado mesa { numero } items { producto { nombre } cantidad } }
  enPreparacion: pedidos(estado: EN_PREPARACION) { id estado mesa { numero } items { producto { nombre } cantidad } }
}

# Reseñas públicas
query Resenas { resenas { id autor texto puntaje creadaEn } }

# Usuario de la sesión
query Yo { yo { id usuario nombre rol } }

# Reporte por origen (ADMIN)
query ReportePorOrigen($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}

# Usuarios (ADMIN)
query Usuarios { usuarios { id usuario nombre rol } }

# Login / logout (cookie de sesión del TP4)
mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
}
mutation Logout { logout }

# Crear el pedido de ejemplo del TP3: mesa 4, 2 espressos de Colombia y un muffin
mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { numero } }
}
# variables: { "input": { "mesaId": 4, "items": [
#   { "productoId": "5", "cantidad": 2 }, { "productoId": "19", "cantidad": 1 } ] } }

# Avanzar el estado de un pedido (personal; transiciones válidas:
# PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO, CANCELADO solo desde PENDIENTE)
mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}

# Publicar una reseña (usuario logueado; texto 1–500, puntaje 1–5)
mutation CrearResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor puntaje }
}

# Cambiar el rol de otro usuario (ADMIN; no puede cambiarse el propio)
mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
}

# Probar conexión (ADMIN; host contra lista blanca, sin shell)
mutation ProbarConexion($host: String!) { probarConexion(host: $host) }
```

### Errores

Un error no se comunica con el código HTTP: la respuesta llega con **HTTP 200**
y un arreglo `errors` (salvo `413` para bodies > 100 KB, `400` para lotes de
batching inválidos y `500` para lo no previsto, con mensaje genérico). El
`message` está en castellano y es apto para mostrarse tal cual con
`textContent`:

```json
{
  "data": null,
  "errors": [{
    "message": "La cantidad debe estar entre 1 y 20",
    "path": ["crearPedido"],
    "extensions": { "code": "BAD_USER_INPUT" }
  }]
}
```

| `extensions.code` | Cuándo | Equivalente REST |
|---|---|---|
| `BAD_USER_INPUT` | Entrada inválida (cantidad, mesa inexistente, texto vacío, transición inválida) | 400 |
| `NOT_FOUND` | El producto o pedido por id no existe | 404 |
| `UNAUTHENTICATED` | La operación requiere sesión y no hay | 401 |
| `FORBIDDEN` | Hay sesión, pero el rol no alcanza | 403 |
| `TOO_MANY_REQUESTS` | Se superó el límite de intentos de login o de costo de consulta | 429 |
| `INTERNAL_SERVER_ERROR` | Error no previsto; mensaje genérico, sin stack ni SQL | 500 |

### Lo que sigue siendo REST

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/admin/imagenes` | Subida de imágenes del panel (validaciones del TP4; subir archivos por GraphQL no compensa el riesgo) |
| GET | `/api/salud` | Healthcheck de Docker |

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas y sus correcciones

Las 24 fallas del TP4 ya están **corregidas** en este repositorio: la tabla es
el inventario didáctico y el detalle con archivo y línea está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md). Cada corrección se verifica con
`npm run test:seguridad` y `npm run check:security`.

Las **fallas 25 a 32, propias de GraphQL** (introspección, alias, profundidad,
costo, batching, autorización por campo, sugerencias y tamaño del body), están
corregidas, testeadas y documentadas con su observación, corrección,
test y reflexión en
[`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md).

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `routes/admin.routes.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

Los detalle de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las 28 fallas, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.


Cada falla de la tabla tiene además **un test que la detecta** en
`npm run test:seguridad`. El mapeo falla → test está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*).

---

## 6. Reglas de la práctica

El apunte es explícito: **se observa y se defiende, no se automatiza**.

- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?

---

## 7. Entregables del TP Final

- **Herramienta SDD:** [OpenSpec](openspec/) — una spec por funcionalidad, con
  criterios de aceptación (`CA-N`, Dado/Cuando/Entonces), aprobada en PR antes
  de implementar. Los changes archivados viven en
  `openspec/changes/archive/` y las specs consolidadas en `openspec/specs/`.
- **Bitácora de IA:** [`USO-DE-IA.md`](USO-DE-IA.md) — qué se le pidió al
  agente, qué devolvió, qué estaba mal, cómo se detectó y cómo se corrigió.
- **Sesiones con el agente:** [`docs/sesiones/`](docs/sesiones/) — logs
  exportados de especificación, implementación con TDD y seguridad.
- **Seguridad GraphQL:** [`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md) — una
  reflexión por cada falla 25 a 32.
- **REST vs GraphQL:** [`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md) — qué ganó y
  qué perdió la migración, con la medición de la pantalla de pedidos.
- **Video del recorrido:** muestra la funcionalidad de punta a punta (spec,
  test en rojo, código en verde y un error del agente detectado y corregido).
  ▶ [Link al video](https://PONER-EL-LINK-DEL-VIDEO)
- **Entrega:** copiar el link del repositorio en [`Documento de Google Sheet`](https://docs.google.com/spreadsheets/d/1pDqMmQXn5BgECrv8xF_jXD2uE_Iyz9xq38HmnOxnvBU/edit?gid=0#gid=0)
