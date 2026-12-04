## ADDED Requirements

### Requirement: Menú de mesa React sobre POST /graphql

The system frontend SHALL provide a React app (`frontend/`) that serves the mesa menu of the TP3 consuming exclusively `POST /graphql` of the TP Final, with named operations (`Menu`, `EnviarPedido`, `SeguirPedido`), user values passed in `variables` (never interpolated), one Zod schema per operation validating `data`, and MSW 2 handlers `graphql.query`/`graphql.mutation` that replicate the real server contract (HTTP 200 with `errors[].extensions.code`).

#### Scenario: CA-1 — El menú renderiza productos y precios del servidor

- **GIVEN** Dado la app montada con MSW interceptando `POST /graphql`
- **WHEN** Cuando se carga el menú y MSW responde a `graphql.query('Menu')` con productos del catálogo
- **THEN** Entonces el menú renderiza cada producto con el `nombre` y el `precio` que devolvió el servidor, y la operación `Menu` pide solo los campos con pantalla: `id`, `tipo`, `nombre`, `tamanio`, `variedad { nombre }`, `precio` (sin `gramosCafe` ni campos internos)

```graphql
query Menu {
  productos {
    id
    tipo
    nombre
    tamanio
    variedad { nombre }
    precio
  }
}
```

#### Scenario: CA-2 — Un envío válido crea el pedido y vacía el carrito

- **GIVEN** Dado un carrito con ítems y una mesa leída de `?mesa=N`
- **WHEN** Cuando se confirma el pedido y MSW responde a `graphql.mutation('EnviarPedido')` con `{ data: { crearPedido: { id, estado, total, mesa } } }`
- **THEN** Entonces la app muestra el pedido confirmado (id, estado, total, mesa) y vacía el carrito solo después de validar la respuesta con el Zod de `EnviarPedido`

```graphql
mutation EnviarPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id
    estado
    total
    mesa { numero }
  }
}
```

#### Scenario: CA-3 — Un pedido rechazado con BAD_USER_INPUT conserva el carrito

- **GIVEN** Dado un carrito con ítems
- **WHEN** Cuando se confirma el pedido y el servidor responde HTTP 200 con `errors[].extensions.code = "BAD_USER_INPUT"`
- **THEN** Entonces la app muestra el `message` del error como texto plano y el carrito conserva todos sus ítems

#### Scenario: CA-4 — El seguimiento muestra estado y total del pedido

- **GIVEN** Dado un pedido confirmado visible en la pantalla de seguimiento
- **WHEN** Cuando se consulta el estado y MSW responde a `graphql.query('SeguirPedido')` con `{ data: { pedido: { id, estado, total, mesa } } }`
- **THEN** Entonces la pantalla muestra el estado (etiqueta legible del enum `EstadoPedido`) y el total del pedido, con `mesa: null` mostrado como retiro en barra

```graphql
query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id
    estado
    total
    mesa { numero }
  }
}
```

#### Scenario: CA-5 — NOT_FOUND en el seguimiento muestra el mensaje sin perder la pantalla

- **GIVEN** Dado la pantalla de seguimiento de un pedido
- **WHEN** Cuando MSW responde a `graphql.query('SeguirPedido')` con HTTP 200 y `errors[].extensions.code = "NOT_FOUND"`
- **THEN** Entonces la app muestra el `message` del error como texto plano y el pedido ya confirmado sigue visible en pantalla

#### Scenario: CA-6 — TOO_MANY_REQUESTS conserva el carrito

- **GIVEN** Dado un carrito con ítems
- **WHEN** Cuando se confirma el pedido y el servidor responde HTTP 200 con `errors[].extensions.code = "TOO_MANY_REQUESTS"`
- **THEN** Entonces la app muestra el `message` del error como texto plano y el carrito conserva todos sus ítems

#### Scenario: CA-7 — Los mensajes se renderizan como texto plano, sin HTML

- **GIVEN** Dado cualquier mensaje de error proveniente del servidor (incluido un `message` con markup como `<img src=x onerror=alert(1)>`)
- **WHEN** Cuando la app lo muestra
- **THEN** Entonces se renderiza como texto plano: ningún componente usa `innerHTML` ni `dangerouslySetInnerHTML`, y el markup se muestra literal sin ejecutarse

#### Scenario: CA-8 — El cliente revisa errors aunque el HTTP sea 200 y valida el contrato

- **GIVEN** Dado una respuesta HTTP 200 con `errors[]`, o una respuesta 200 sin `errors[]` cuyo `data` viola el Zod de la operación
- **WHEN** Cuando `consultarGraphQL` la procesa
- **THEN** Entonces la respuesta con `errors[]` se reporta como `ErrorGraphQL` con el `message` y el `extensions.code` del servidor (revisando `errors` antes que el status HTTP), y la respuesta fuera de contrato se reporta como error de la app sin exponer detalles internos
