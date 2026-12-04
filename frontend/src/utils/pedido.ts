import { ZodError } from 'zod'
import type { ItemCarrito } from './carritoReducer'
import type { EstadoPedido, PedidoGraphQL } from '../api/contratos'
import type { NuevoPedidoInput } from '../services/pedidos'

export type { EstadoPedido }

/**
 * Pedido confirmado tal como lo devuelve la API GraphQL (los estados ya
 * no son los lowercase del REST del TP3: son los del enum
 * `EstadoPedido` del SDL, en UPPERCASE).
 */
export interface PedidoConfirmado extends PedidoGraphQL {}

const ETIQUETAS_ESTADO: Record<EstadoPedido, string> = {
  PENDIENTE: 'Pendiente',
  EN_PREPARACION: 'En preparación',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
}

export function etiquetaEstado(estado: EstadoPedido): string {
  return ETIQUETAS_ESTADO[estado]
}

export function formatearPrecio(precio: number): string {
  return precio.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  })
}

export function mensajeDeError(causa: unknown, mensajePorDefecto: string): string {
  if (causa instanceof ZodError) {
    return 'La API devolvió datos con formato inesperado'
  }

  return causa instanceof Error ? causa.message : mensajePorDefecto
}

/**
 * Arma el input de `mutation EnviarPedido` a partir del carrito.
 * La mesa se omite cuando no hay (retiro en barra) y los ítems viajan
 * como `productoId` + `cantidad`, tal como pide `NuevoPedidoInput`.
 */
export function crearInputPedido(
  items: ItemCarrito[],
  mesaId: number | null,
): NuevoPedidoInput {
  return {
    ...(mesaId !== null ? { mesaId } : {}),
    items: items.map(({ producto, cantidad }) => ({
      productoId: producto.id,
      cantidad,
    })),
  }
}
