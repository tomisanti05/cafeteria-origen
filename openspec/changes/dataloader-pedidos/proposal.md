## Problema

`Pedido.items` hace una consulta SQL por pedido y otra por producto (N+1): traer 20 pedidos con sus ítems cuesta más de 40 consultas. `Mesa.pedidos` está declarado en el esquema pero no tiene resolver.

## Alcance

- `src/graphql/loaders.ts` con DataLoaders para ítems por pedido, productos por id y pedidos por mesa.
- `src/graphql/contexto.ts` crea los loaders por request.
- `Pedido.items` resuelve vía loaders (batch con `ANY($1)`).
- Resolver `Mesa.pedidos(estado)` con filtro opcional.
- Un test cuenta las consultas SQL para demostrar que no hay N+1.

## No-goals

- Autorización por campo en `Mesa.pedidos` (falla 30, change `seguridad-graphql`).
- Agregar dependencias más allá de `dataloader` (que exige la consigna).

## Capabilities afectadas

- `dataloader-pedidos`

## Seguridad

- Los batches usan `ANY($1)` parametrizado; sin SQL concatenado.
- Los loaders viven por request: no comparten caché entre usuarios.
