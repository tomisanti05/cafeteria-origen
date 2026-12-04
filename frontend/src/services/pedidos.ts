import { EnviarPedidoSchema, SeguirPedidoSchema, type PedidoGraphQL } from '../api/contratos'
import { OPERACION_ENVIAR_PEDIDO, OPERACION_SEGUIR_PEDIDO } from '../api/operaciones'
import { consultarGraphQL } from './graphql'

export interface ItemPedidoInput {
  productoId: string
  cantidad: number
}

export interface NuevoPedidoInput {
  mesaId?: number
  items: ItemPedidoInput[]
}

/**
 * Ejecuta `mutation EnviarPedido` y valida la respuesta con el Zod de la
 * operación. El input viaja completo en `variables.input`.
 */
export async function enviarPedido(input: NuevoPedidoInput): Promise<PedidoGraphQL> {
  const datos = await consultarGraphQL(OPERACION_ENVIAR_PEDIDO, { input })
  const resultado = EnviarPedidoSchema.safeParse(datos)

  if (!resultado.success) {
    throw new Error('La API devolvió datos con formato inesperado (EnviarPedido)')
  }

  return resultado.data.crearPedido
}

/**
 * Ejecuta `query SeguirPedido` y valida la respuesta con el Zod de la
 * operación. Un pedido inexistente llega como `errors[]` con
 * `NOT_FOUND`; `pedido: null` se devuelve tal cual (contrato nullable).
 */
export async function seguirPedido(id: string): Promise<PedidoGraphQL | null> {
  const datos = await consultarGraphQL(OPERACION_SEGUIR_PEDIDO, { id })
  const resultado = SeguirPedidoSchema.safeParse(datos)

  if (!resultado.success) {
    throw new Error('La API devolvió datos con formato inesperado (SeguirPedido)')
  }

  return resultado.data.pedido
}
