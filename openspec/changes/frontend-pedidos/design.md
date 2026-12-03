## Diseño técnico

### Operaciones (todas por `consultar(operacion, variables)`)

```graphql
query Menu($filtro: FiltroProductos) {
  productos(filtro: $filtro) { id tipo nombre tamanio precio variedad { nombre descripcion } }
}

mutation EnviarPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { numero } }
}

query SeguirPedido($id: ID!) {
  pedido(id: $id) { estado total creadoEn mesa { numero } items { cantidad subtotal producto { nombre } } }
}
```

### Cambios de UI (`src/public/index.html`)

- `#pedido-mesa` pasa a ser numérico y opcional (vacío = para retirar); se quita `#pedido-cliente`.
- Nueva tarjeta de seguimiento: `#form-seguimiento`, `#seguir-id`, `#seguir-feedback`, `#seguir-resultado`.

### Cambios de lógica (`src/public/js/app.js`)

- `cargarProductos` usa `Menu` con `variables: { filtro }`; mapea `tipo` GraphQL (`EXPRESO`…) al tag y `variedad { nombre, descripcion }` al nombre y la descripción de la card. El total de `renderResultado` pasa a ser `productos.length`.
- `enviarPedido` usa `EnviarPedido`; en éxito muestra `¡Pedido #N recibido! Total $X` (o "para retirar" si no hay mesa), vacía el carrito y resetea el form; en error muestra `errors[].message` con `textContent` y NO vacía el carrito.
- `seguirPedido` usa `SeguirPedido`; `NOT_FOUND` → "No encontramos un pedido con ese número."; muestra estado, ítems (`nombre × cantidad`), total y "Para retirar" si `mesa` es null.

### E2E

- `tests/e2e/pedido-publico.spec.ts`: carrito presembrado por `localStorage` (los ids de producto son deterministas tras `resetear`/`sembrar`: 1..20), envío, error con producto inexistente (el carrito sobrevive), seguimiento con mesa y sin mesa.
