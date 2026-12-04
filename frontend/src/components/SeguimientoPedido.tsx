import { useState } from 'react'
import { seguirPedido } from '../services/pedidos'
import {
  etiquetaEstado,
  formatearPrecio,
  mensajeDeError,
  type EstadoPedido,
  type PedidoConfirmado,
} from '../utils/pedido'

interface SeguimientoPedidoProps {
  pedido: PedidoConfirmado
}

export function SeguimientoPedido({ pedido }: SeguimientoPedidoProps) {
  const [estado, setEstado] = useState<EstadoPedido>(pedido.estado)
  const [actualizando, setActualizando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function actualizar() {
    setActualizando(true)
    setError(null)

    try {
      // NOT_FOUND llega como errors[] con HTTP 200 y se muestra como
      // texto plano; el pedido confirmado sigue visible.
      const respuesta = await seguirPedido(pedido.id)

      if (respuesta === null) {
        throw new Error('El pedido no existe o fue eliminado')
      }

      setEstado(respuesta.estado)
    } catch (causa) {
      setError(mensajeDeError(causa, 'No se pudo actualizar el estado'))
    } finally {
      setActualizando(false)
    }
  }

  return (
    <section aria-labelledby="seguimiento-pedido" className="seguimiento-pedido">
      <h2 id="seguimiento-pedido">Tu pedido</h2>
      <p>Pedido #{pedido.id}</p>
      <p>
        {pedido.mesa !== null ? `Mesa ${pedido.mesa.numero}` : 'Retiro en barra'}
      </p>
      <p aria-live="polite">Estado: {etiquetaEstado(estado)}</p>
      <p>
        <strong>Total: {formatearPrecio(pedido.total)}</strong>
      </p>
      {/* El mensaje se renderiza como texto plano: nunca HTML del servidor. */}
      {error !== null && (
        <p className="mensaje-error alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={actualizar}
        disabled={actualizando}
      >
        {actualizando ? 'Actualizando...' : 'Actualizar estado'}
      </button>
    </section>
  )
}
