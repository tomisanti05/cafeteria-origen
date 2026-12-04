import { graphql, HttpResponse } from 'msw'

/**
 * Handlers MSW 2 para el desarrollo y los tests del menú React.
 *
 * Interceptan POST /graphql por NOMBRE de operación (graphql.query /
 * graphql.mutation) y replican el contrato real del servidor del TP Final:
 * siempre HTTP 200, con `data` o con `errors[].message` y
 * `errors[].extensions.code`. Reemplazan a los handlers http de REST
 * del TP3 (http.get sobre /productos, http.post sobre /pedidos).
 */

export interface ProductoMock {
  id: string
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA'
  nombre: string
  tamanio: string | null
  variedad: { nombre: string } | null
  precio: number
}

export const productosMock: ProductoMock[] = [
  {
    id: 'cafe-1',
    tipo: 'EXPRESO',
    nombre: 'Café expreso Mediano Colombia',
    tamanio: 'Mediano',
    variedad: { nombre: 'Colombia' },
    precio: 7360,
  },
  {
    id: 'cafe-2',
    tipo: 'FILTRADO',
    nombre: 'Café filtrado Pocillo Brasil',
    tamanio: 'Pocillo',
    variedad: { nombre: 'Brasil' },
    precio: 4040,
  },
  {
    id: 'pas-1',
    tipo: 'PASTELERIA',
    nombre: 'Muffin de chocolate',
    tamanio: null,
    variedad: null,
    precio: 2500,
  },
]

interface ItemInputMock {
  productoId: string
  cantidad: number
}

interface NuevoPedidoInputMock {
  mesaId?: number | null
  items: ItemInputMock[]
}

const precioDe = (productoId: string): number =>
  productosMock.find((p) => p.id === productoId)?.precio ?? 0

export const handlers = [
  // query Menu: catálogo con solo los campos que muestra la pantalla.
  graphql.query('Menu', () =>
    HttpResponse.json({ data: { productos: productosMock } }),
  ),

  // mutation EnviarPedido: valida el input como lo hace el servidor.
  // Input inválido → HTTP 200 con errors[].extensions.code = BAD_USER_INPUT.
  graphql.mutation('EnviarPedido', ({ variables }) => {
    const input = variables.input as NuevoPedidoInputMock

    if (
      !input ||
      !Array.isArray(input.items) ||
      input.items.length === 0 ||
      input.items.some((item) => !Number.isInteger(item.cantidad) || item.cantidad < 1)
    ) {
      return HttpResponse.json({
        errors: [
          {
            message: 'La cantidad debe estar entre 1 y 20',
            extensions: { code: 'BAD_USER_INPUT' },
          },
        ],
      })
    }

    const total = input.items.reduce(
      (suma, item) => suma + precioDe(item.productoId) * item.cantidad,
      0,
    )

    return HttpResponse.json({
      data: {
        crearPedido: {
          id: 'pedido-1',
          estado: 'PENDIENTE',
          total,
          mesa: typeof input.mesaId === 'number' ? { numero: input.mesaId } : null,
        },
      },
    })
  }),

  // query SeguirPedido: pedido existente en estado PENDIENTE.
  graphql.query('SeguirPedido', ({ variables }) =>
    HttpResponse.json({
      data: {
        pedido: {
          id: String(variables.id),
          estado: 'PENDIENTE',
          total: 5000,
          mesa: null,
        },
      },
    }),
  ),
]
