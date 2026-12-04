import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { graphql, HttpResponse } from 'msw'
import { server } from '../mocks/server'
import type { PedidoConfirmado } from '../utils/pedido'
import { SeguimientoPedido } from './SeguimientoPedido'

const pedido: PedidoConfirmado = {
  id: 'pedido-1',
  estado: 'PENDIENTE',
  total: 5000,
  mesa: null,
}

describe('CA-4: el seguimiento muestra estado y total del pedido', () => {
  it('muestra id, retiro en barra, estado y total', () => {
    render(<SeguimientoPedido pedido={pedido} />)

    expect(screen.getByText(/pedido #pedido-1/i)).toBeInTheDocument()
    expect(screen.getByText(/retiro en barra/i)).toBeInTheDocument()
    expect(screen.getByText(/estado:\s*pendiente/i)).toBeInTheDocument()
    expect(screen.getByText(/5\.000/)).toBeInTheDocument()
  })

  it('actualiza el estado con la operación SeguirPedido sin recargar la página', async () => {
    server.use(
      graphql.query('SeguirPedido', () =>
        HttpResponse.json({
          data: {
            pedido: { id: 'pedido-1', estado: 'EN_PREPARACION', total: 5000, mesa: null },
          },
        }),
      ),
    )

    const usuario = userEvent.setup()
    render(<SeguimientoPedido pedido={pedido} />)

    await usuario.click(screen.getByRole('button', { name: /actualizar estado/i }))

    expect(await screen.findByText(/estado:\s*en preparación/i)).toBeInTheDocument()
  })
})

describe('CA-5: NOT_FOUND en el seguimiento muestra el mensaje sin perder la pantalla', () => {
  it('muestra el message como texto plano y conserva el pedido visible', async () => {
    server.use(
      graphql.query('SeguirPedido', () =>
        HttpResponse.json({
          errors: [
            {
              message: 'El pedido no existe o fue eliminado',
              extensions: { code: 'NOT_FOUND' },
            },
          ],
        }),
      ),
    )

    const usuario = userEvent.setup()
    render(<SeguimientoPedido pedido={pedido} />)

    await usuario.click(screen.getByRole('button', { name: /actualizar estado/i }))

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('El pedido no existe o fue eliminado')
    expect(screen.getByText(/pedido #pedido-1/i)).toBeInTheDocument()
    expect(screen.getByText(/estado:\s*pendiente/i)).toBeInTheDocument()
  })
})
