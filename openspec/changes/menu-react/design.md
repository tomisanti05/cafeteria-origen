## Diseño técnico

App React nueva en `frontend/` (paquete propio, no toca la raíz). No hay cambios en el servidor: las tres operaciones ya existen en `src/graphql/schema.graphql` y están cubiertas por los tests de la API.

### Fragmento SDL (existente, sin cambios)

```graphql
type Query {
  productos(filtro: FiltroProductos, limit: Int): [Producto!]!
  pedido(id: ID!): Pedido
}

type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}

input NuevoPedidoInput {
  mesaId: Int
  items: [ItemPedidoInput!]!
}

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  tamanio: String
  variedad: Variedad
  precio: Int!
  # gramosCafe NO se pide en ninguna operación del menú
}

type Pedido {
  id: ID!
  mesa: Mesa
  estado: EstadoPedido!
  total: Int!
}

type Mesa {
  numero: Int!
}
```

### Operaciones del menú (documentos constantes, valores en `variables`)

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

mutation EnviarPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id
    estado
    total
    mesa { numero }
  }
}

query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id
    estado
    total
    mesa { numero }
  }
}
```

- `Menu` pide solo campos con pantalla: `id`, `tipo`, `nombre`, `tamanio`, `variedad { nombre }` y `precio`. Sin `gramosCafe` ni campos internos (`descripcion`, etc.).
- `variedad` es nullable (pastelería): se pide `variedad { nombre }` y el Zod lo acepta como `null`.
- `mesa { numero }` (resolver propio que admite ausencia) reemplaza al `mesaId` del REST del TP3: pedido sin mesa → `mesa: null` → "Retiro en barra".
- El nombre del café se resuelve por `variedad.nombre` (el TP3 usaba `variedad: 'Brasil' | ...`); el wizard de `SelectorCafe` filtra por `tipo`, `tamanio` y `variedad.nombre` sin cambios de UX.

### Errores esperados (`extensions.code`)

- `BAD_USER_INPUT`: input inválido en `crearPedido` (cantidad fuera de 1..20, mesa inexistente, etc.). El carrito NO se pierde.
- `NOT_FOUND`: `pedido(id)` inexistente en el seguimiento. El mensaje se muestra y la pantalla anterior se conserva.
- `TOO_MANY_REQUESTS`: defensivo. Hoy la API lo emite en `login` (`sesion.resolver.ts`, con `retryAfter`); el front lo trata como error de primera clase en cualquier operación para no romperse si la API lo agrega a `crearPedido`. MSW lo simula en los tests del front.
- Todos llegan con **HTTP 200** en `errors[]`; el cliente revisa `errors` antes que el status, igual que `src/public/js/graphql.js`.

### Cliente y validación Zod por operación

- `frontend/src/services/graphql.ts`: `consultarGraphQL(operacion, variables)` hace `POST /graphql` con `credentials: 'same-origin'`, revisa `errors[]` aunque el HTTP sea 200 y lanza `ErrorGraphQL` con `message` (texto plano) y `extensions.code`. Mismo orden de chequeos que `window.consultar` del sitio vanilla: `errors` → status → shape `{ data }`.
- `frontend/src/api/operaciones.ts`: los tres documentos de arriba como constantes; ningún valor del usuario se interpola.
- `frontend/src/api/contratos.ts`: un Zod por operación (reemplazan los Zod de REST):

```ts
const EstadoPedidoSchema = z.enum([
  'PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO',
]);

const MenuSchema = z.object({
  productos: z.array(
    z.object({
      id: z.string().min(1),
      tipo: z.enum(['EXPRESO', 'FILTRADO', 'PASTELERIA']),
      nombre: z.string().min(1),
      tamanio: z.string().nullable(),
      variedad: z.object({ nombre: z.string().min(1) }).nullable(),
      precio: z.number().int().positive(),
    })
  ),
});

const EnviarPedidoSchema = z.object({
  crearPedido: z.object({
    id: z.string().min(1),
    estado: EstadoPedidoSchema,
    total: z.number().int().nonnegative(),
    mesa: z.object({ numero: z.number().int().positive() }).nullable(),
  }),
});

const SeguirPedidoSchema = z.object({
  pedido: z.object({
    id: z.string().min(1),
    estado: EstadoPedidoSchema,
    total: z.number().int().nonnegative(),
    mesa: z.object({ numero: z.number().int().positive() }).nullable(),
  }).nullable(),
});
```

- Estados en `UPPERCASE` (enum `EstadoPedido` del SDL); se migran `etiquetaEstado`/mapeos del TP3.
- El carrito se vacía solo después de que `EnviarPedido` valida con su Zod; ante `errors[]` o fallo de contrato, `ConfirmarPedido` muestra el mensaje y conserva los ítems (comportamiento del TP3, ahora cubierto por tests).

### MSW 2 (desarrollo y tests del front)

`frontend/src/mocks/handlers.ts` intercepta `POST /graphql` por nombre de operación:

```ts
graphql.query('Menu', () => HttpResponse.json({ data: { productos: productosMock } })),
graphql.mutation('EnviarPedido', ({ variables }) => {
  // input inválido → HTTP 200 con errors[].extensions.code = BAD_USER_INPUT
  // otherwise → data.crearPedido
}),
graphql.query('SeguirPedido', ({ variables }) => {
  // id inexistente → errors[].extensions.code = NOT_FOUND
}),
```

Los handlers replican el contrato real del servidor: `data` o `errors[]` con `message` y `extensions.code`, siempre HTTP 200. Reemplazan a los `http.get('*/productos')` y `http.post('*/pedidos')` del TP3.

### Estructura migrada del TP3

`frontend/src/` con `App.tsx`, `components/` (`SelectorCafe`, `Pasteleria`, `Carrito`, `ConfirmarPedido`, `SeguimientoPedido`), `context/CarritoContext.tsx`, `utils/` (`carritoReducer`, `mesa`, `pedido`) y la nueva capa de datos (`services/graphql.ts`, `api/operaciones.ts`, `api/contratos.ts`, `mocks/handlers.ts`). La lectura de mesa por query string (`?mesa=N`) se mantiene: viaja en `variables.input.mesaId`, nunca en la URL de la operación.

### Riesgos de seguridad

- XSS: `message` y datos del servidor se renderizan como texto React (equivalente a `textContent`); prohibido `innerHTML`/`dangerouslySetInnerHTML` (test CA-7 lo vigila junto al fallo 11 del TP4).
- Inyección: los documentos de operación son constantes; todo valor del usuario va en `variables` y llega al SQL del servidor ya parametrizado (fallas 1-4, sin cambios).
- Introspección/alias/profundidad (fallas 25-27): el front no las consulta; el servidor ya las limita.
- Contrato roto: si la respuesta no pasa el Zod de la operación, se reporta como error de la app sin exponer internals (CA-8).

### Verificación

- `frontend/`: `npm test` (Vitest + Testing Library + MSW 2) y `npm run typecheck` (`tsc --noEmit`, strict, sin `any`).
- Sin regresión en la raíz: `docker compose exec app npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e` siguen en verde.
