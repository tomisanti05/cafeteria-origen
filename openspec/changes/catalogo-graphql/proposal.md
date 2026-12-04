## Problema

El catálogo público ya fue migrado en el frontend a GraphQL (`src/public/js/app.js`), pero `Query.productos` y `Query.producto` no tienen resolver. La pantalla del menú queda vacía y el precio no puede verificarse contra el dominio.

## Alcance

- Implementar `Query.productos(filtro, limit)` y `Query.producto(id)`.
- Validar filtros con Zod: tipo, origen, texto, precioMax y limit (1..50, default 50).
- Calcular el precio exclusivamente con `calcularPrecio()` de `src/catalogo.ts`; nunca en el resolver ni en el frontend.
- Reutilizar `catalogoService.listar()` y `obtener()`, agregando `precioMax` y `limit` al SQL parametrizado.
- Compartir el mapeo `Producto` con pedidos.
- Mantener el frontend actual: `index.html` + `app.js` ya consultan GraphQL y muestran `p.precio`.

## No-goals

- CRUD de productos del panel (sigue por REST).
- Subida de imágenes (sigue por `POST /api/admin/imagenes`).
- Cambiar la regla de precios del parcial.

## Capabilities afectadas

- `catalogo-graphql`

## Seguridad

- Filtros y `limit` validados antes de tocar SQL; consultas parametrizadas.
- `producto(id)` inválido o inexistente responde `BAD_USER_INPUT`/`NOT_FOUND` sin filtrar detalles internos.
