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
