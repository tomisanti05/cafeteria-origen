import { useState } from 'react'
import { useCarrito } from '../context/CarritoContext'
import { enviarPedido } from '../services/pedidos'
import {
  crearInputPedido,
  mensajeDeError,
  type PedidoConfirmado,
} from '../utils/pedido'
import { SeguimientoPedido } from './SeguimientoPedido'

interface ConfirmarPedidoProps {
  mesa: number | null
}

export function ConfirmarPedido({ mesa }: ConfirmarPedidoProps) {
  const { items, subtotal, vaciarCarrito } = useCarrito()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pedido, setPedido] = useState<PedidoConfirmado | null>(null)

  const confirmar = async () => {
    setEnviando(true)
    setError(null)

    try {
      // El carrito viaja completo en variables.input: el servidor lo
      // valida con Zod y responde 200 con data o con errors[].
      const respuesta = await enviarPedido(crearInputPedido(items, mesa))

      // Solo después de validar la respuesta se vacía el carrito: si el
      // pedido es rechazado (BAD_USER_INPUT, TOO_MANY_REQUESTS, ...), la
      // excepción salta antes de este punto y los ítems se conservan.
      setPedido(respuesta)
      vaciarCarrito()
    } catch (causa) {
      setError(mensajeDeError(causa, 'No se pudo confirmar el pedido'))
    } finally {
      setEnviando(false)
    }
  }

  if (pedido !== null) {
    return <SeguimientoPedido pedido={pedido} />
  }

  return (
    <section
      aria-labelledby="confirmar-pedido"
      className="confirmar-pedido barra-confirmar"
      aria-busy={enviando}
    >
      <div>
        <h2 id="confirmar-pedido" className="h6 mb-1">
          Confirmar pedido
        </h2>
        <p className="mb-0 small text-muted">
          {mesa !== null ? `Mesa ${mesa}` : 'Retiro en barra'}
        </p>
        <p className="mb-0 fw-bold">
          Subtotal: {subtotal.toLocaleString('es-AR', {
            style: 'currency',
            currency: 'ARS',
            maximumFractionDigits: 0,
          })}
        </p>
      </div>

      <div className="d-flex flex-column align-items-end gap-1">
        {/* El mensaje se renderiza como texto plano: nunca HTML del servidor. */}
        {error !== null && (
          <p className="mensaje-error alert alert-danger mb-0" role="alert">
            {error}
          </p>
        )}
        {items.length === 0 && (
          <p className="mb-0 small text-muted">Agregá productos para confirmar</p>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={confirmar}
          disabled={items.length === 0 || enviando}
        >
          {enviando ? 'Enviando...' : 'Confirmar pedido'}
        </button>
      </div>
    </section>
  )
}
