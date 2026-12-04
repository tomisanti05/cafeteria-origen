import { z } from 'zod'

/**
 * Un esquema Zod por operación GraphQL (reemplazan a los esquemas Zod de
 * REST del TP3, que validaban `{ error: string }` con HTTP != 200).
 *
 * Cada esquema valida `data` de la operación correspondiente contra el
 * contrato real de `src/graphql/schema.graphql` del TP Final: enums
 * `EstadoPedido` en UPPERCASE, `variedad`/`tamanio` nullable para la
 * pastelería y `mesa` como objeto con `numero` (o null para retiro en
 * barra).
 */

export const EstadoPedidoSchema = z.enum([
  'PENDIENTE',
  'EN_PREPARACION',
  'LISTO',
  'ENTREGADO',
  'CANCELADO',
])

export const TipoProductoSchema = z.enum(['EXPRESO', 'FILTRADO', 'PASTELERIA'])

const MesaSchema = z.object({
  numero: z.number().int().positive(),
})

export const ProductoMenuSchema = z.object({
  id: z.string().min(1),
  tipo: TipoProductoSchema,
  nombre: z.string().min(1),
  tamanio: z.string().nullable(),
  variedad: z.object({ nombre: z.string().min(1) }).nullable(),
  precio: z.number().int().positive(),
})

export const MenuSchema = z.object({
  productos: z.array(ProductoMenuSchema),
})

const PedidoSchema = z.object({
  id: z.string().min(1),
  estado: EstadoPedidoSchema,
  total: z.number().int().nonnegative(),
  mesa: MesaSchema.nullable(),
})

export const EnviarPedidoSchema = z.object({
  crearPedido: PedidoSchema,
})

export const SeguirPedidoSchema = z.object({
  pedido: PedidoSchema.nullable(),
})

export type EstadoPedido = z.infer<typeof EstadoPedidoSchema>
export type TipoProducto = z.infer<typeof TipoProductoSchema>
export type ProductoMenu = z.infer<typeof ProductoMenuSchema>
export type Menu = z.infer<typeof MenuSchema>['productos']
export type PedidoGraphQL = z.infer<typeof PedidoSchema>
