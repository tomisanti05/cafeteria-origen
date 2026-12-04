# REST vs GraphQL — qué ganó y qué perdió la migración

Comparación de la API del TP4 (REST, `/api/*`) contra la API GraphQL (`POST /graphql`).

## Cantidad de peticiones: la pantalla de pedidos del sitio público

Medido sobre el flujo del cliente en el sitio público (menú → armado y envío del
pedido → seguimiento). Para "antes" se tomó el comportamiento de las rutas REST
del TP4 (`GET /api/productos`, `POST /api/pedidos`, `GET /api/pedidos/:id`);
para "después", las operaciones `Menu`, `EnviarPedido` y `SeguirPedido` contra
`/graphql`. Las cifras se pueden re-verificar abriendo las DevTools (pestaña
Network, filtrar `Fetch/XHR`) y recorriendo la pantalla en `index.html`.

| Acción | Antes (REST) | Después (GraphQL) |
|---|---|---|
| Menú con filtro | 1 `GET /api/productos` | 1 `POST /graphql` (operación `Menu`) |
| Enviar pedido | 1 `POST /api/pedidos` | 1 `POST /graphql` (operación `EnviarPedido`) |
| Seguir pedido | 1 `GET /api/pedidos/:id` | 1 `POST /graphql` (operación `SeguirPedido`) |
| **Total de peticiones HTTP** | **3** | **3** |

La cantidad de peticiones es la misma: la ganaja no está en el número de
requests sino en el **tamaño y la forma de cada respuesta**:

- **Antes**, cada endpoint devolvía el objeto completo: el menú recibía
  `precio_base`, `precio_por_gramo`, `gramos`, `activo` y `descripcion` que no
  usaba; el seguimiento devolvía el pedido con su `cliente` y toda la fila de
  cada producto.
- **Después**, cada operación pide solo los campos que la pantalla usa
  (`Menu` no pide `gramosCafe`; `SeguirPedido` pide `estado`, `items` y `total`).

Donde la diferencia sí es grande es **dentro del servidor**: mostrar 20 pedidos
con sus ítems y productos.

| Consulta | SQL en REST (TP4) | SQL en GraphQL con DataLoader |
|---|---|---|
| 20 pedidos con 2 ítems y producto | 1 listado + 2 por pedido + 1 por producto ≈ 80 | 1 listado + 1 batch de ítems + 1 batch de productos = **3** |

El número lo fija `tests/dataloader-pedidos.test.ts`, que cuenta las consultas
reales sobre el pool (el N+1 medido antes de corregirlo era de 60 SQL para 5
pedidos).

## Caché HTTP

- **Perdimos:** las `GET /api/productos` eran cacheables por URL (el navegador,
  un proxy o un CDN podían guardar la respuesta con `Cache-Control`/ETag).
  `POST /graphql` no se cachea en ninguna de esas capas.
- **Compensación posible (no implementada en el TP):** persisted queries o
  APQ (Automatic Persisted Queries) del cliente, que convierten la operación en
  una URL cacheable; o caché del lado del servidor por operación.

## Códigos de estado

- **Antes:** cada caso tenía su código HTTP: 400 (entrada inválida), 404
  (pedido inexistente), 401/403 (sin sesión / sin rol), 429 (rate limit).
- **Después:** casi todo llega como **HTTP 200 con un arreglo `errors`** y el
  código discriminado en `extensions.code` (`BAD_USER_INPUT`, `NOT_FOUND`,
  `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`). El front tiene que
  revisar `errors` aunque el status sea 200 — `graphql.js` lo hace siempre.
- Quedan tres casos que sí usan HTTP distinto de 200: `413` (body mayor a
  100 KB, falla 32), `400` (lote de batching inválido, falla 29) y `500`
  (errores no previstos, con mensaje genérico).

## Subida de archivos

La subida de imágenes del panel **sigue siendo REST**
(`POST /api/admin/imagenes`): pasar archivos base64 o multipart por GraphQL
agrega riesgo (bodies enormes, parseo costoso) sin ventaja real. Es una
decisión de diseño del TP, no una deuda.

## Resumen

**Ganamos:** una sola puerta (`POST /graphql`) con contrato tipado y verificado
en cada request; respuestas a medida (menos over-fetch); el N+1 corregido con
DataLoader (80 → 3 consultas SQL); una pantalla nueva (la cola de la barra) sin
rutas nuevas.

**Perdimos:** caché HTTP por URL y la lectura inmediata del código de estado;
como contrapartida, el control de acceso, los límites y la forma de cada
respuesta quedaron centralizados en un solo endpoint con reglas explícitas
(costo, profundidad, batching y tamaño de body).





# REST vs GraphQL — qué ganó y qué perdió la migración

Comparación de la API del TP4 (REST, `/api/*`) contra la API GraphQL (`POST /graphql`).

## 1. Cantidad de peticiones: pantalla de pedidos del sitio público

La comparación se realizó sobre el flujo del cliente en el sitio público: menú, armado y envío del pedido y seguimiento.

Para REST se tomó el comportamiento de las rutas del TP4 (`GET /api/productos`, `POST /api/pedidos` y `GET /api/pedidos/:id`). Para GraphQL se consideraron las operaciones `Menu`, `EnviarPedido` y `SeguirPedido` contra `/graphql`.

| Acción | Antes (REST) | Después (GraphQL) |
|---|---|---|
| Menú con filtro | 1 `GET /api/productos` | 1 `POST /graphql` (operación `Menu`) |
| Enviar pedido | 1 `POST /api/pedidos` | 1 `POST /graphql` (operación `EnviarPedido`) |
| Seguir pedido | 1 `GET /api/pedidos/:id` | 1 `POST /graphql` (operación `SeguirPedido`) |
| **Total de peticiones HTTP** | **3** | **3** |

La cantidad de peticiones HTTP se mantiene igual. La mejora no está en reducir los requests, sino en el tamaño y la estructura de las respuestas.

En REST, cada endpoint devolvía objetos completos con información que la pantalla no necesariamente utilizaba. Por ejemplo, el menú recibía `precio_base`, `precio_por_gramo`, `gramos`, `activo` y `descripcion`. El seguimiento también recibía información adicional del cliente y de los productos.

Con GraphQL, cada operación solicita únicamente los campos que necesita la interfaz. Por ejemplo, `Menu` no solicita `gramosCafe` y `SeguirPedido` pide solamente `estado`, `items` y `total`.

## 2. Consultas SQL y problema N+1

Una diferencia importante aparece dentro del servidor al consultar pedidos con sus ítems y productos.

| Consulta | SQL en REST (TP4) | SQL en GraphQL con DataLoader |
|---|---:|---:|
| 20 pedidos con 2 ítems y producto | Aproximadamente 80 | **3** |

En REST, se ejecutaba una consulta para obtener el listado, dos consultas por cada pedido y una consulta por cada producto.

Con GraphQL y DataLoader, las consultas se agrupan en tres operaciones: una para el listado de pedidos, una para los ítems y otra para los productos.

El resultado se verifica mediante `tests/dataloader-pedidos.test.ts`, que contabiliza las consultas reales sobre el pool. Antes de corregir el problema N+1, se habían medido 60 consultas SQL para 5 pedidos.

## 3. Caché HTTP

La migración produjo una pérdida de una característica disponible en REST.

**Antes (REST):**

Las peticiones `GET /api/productos` podían almacenarse en caché utilizando la URL como identificador. El navegador, un proxy o un CDN podían guardar las respuestas mediante mecanismos como `Cache-Control` y ETag.

**Después (GraphQL):**

Las operaciones se realizan mediante `POST /graphql`, por lo que no se aprovecha de la misma manera la caché HTTP basada en URL.

Como alternativa, podrían implementarse Persisted Queries o APQ (Automatic Persisted Queries), que permiten identificar operaciones mediante consultas persistidas, o una caché del lado del servidor por operación. Estas alternativas no fueron implementadas en el TP.

## 4. Códigos de estado HTTP

En REST, cada endpoint utilizaba códigos HTTP específicos según el resultado de la operación:

- `400`: entrada inválida.
- `404`: pedido inexistente.
- `401` y `403`: ausencia de sesión o permisos insuficientes.
- `429`: límite de solicitudes alcanzado.

En GraphQL, la mayoría de los errores de ejecución se reciben mediante HTTP `200`, acompañados de un arreglo `errors`. El código específico se encuentra en `extensions.code`, por ejemplo:

- `BAD_USER_INPUT`
- `NOT_FOUND`
- `UNAUTHENTICATED`
- `FORBIDDEN`
- `TOO_MANY_REQUESTS`

Por este motivo, el frontend debe revisar el contenido de `errors` incluso cuando el estado HTTP sea `200`. El archivo `graphql.js` realiza esta comprobación.

Se mantienen respuestas HTTP diferentes de `200` para determinados casos:

- `413`: body superior a 100 KB (falla 32).
- `400`: lote de batching inválido (falla 29).
- `500`: errores no previstos, con un mensaje genérico.

## 5. Subida de archivos

La subida de imágenes del panel de administración continúa utilizando REST mediante:

`POST /api/admin/imagenes`

Esta decisión permite mantener la carga de archivos separada de las operaciones GraphQL. Enviar archivos codificados en base64 o mediante multipart a través de GraphQL agregaría complejidad y podría generar bodies grandes y un mayor costo de procesamiento, sin aportar una ventaja significativa para este caso.

Por lo tanto, la subida de imágenes se mantiene como una operación REST por decisión de diseño del TP.

## 6. Resumen: qué ganó y qué perdió la migración

**Ventajas obtenidas:**

- Un único endpoint GraphQL (`POST /graphql`) para las operaciones de la API migradas.
- Un contrato tipado y validado en cada request.
- Respuestas adaptadas a las necesidades de cada pantalla, reduciendo el over-fetching.
- Corrección del problema N+1 mediante DataLoader, pasando de aproximadamente 80 a 3 consultas SQL para el escenario de 20 pedidos.
- Incorporación de una pantalla nueva, la cola de la barra, sin necesidad de crear nuevas rutas REST.

**Desventajas y aspectos perdidos:**

- Se pierde la posibilidad de aprovechar directamente la caché HTTP por URL de las peticiones GET.
- Los errores requieren revisar el arreglo `errors` y sus códigos en `extensions.code`, en lugar de depender únicamente del estado HTTP.

Como compensación, GraphQL centraliza el acceso a las operaciones, el control de permisos, los límites de consultas y la estructura de las respuestas mediante reglas explícitas de costo, profundidad, batching y tamaño del body.

La subida de imágenes permanece en REST, ya que resulta más conveniente mantener esa operación separada.