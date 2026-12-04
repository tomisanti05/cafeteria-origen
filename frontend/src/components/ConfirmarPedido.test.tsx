import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { graphql, HttpResponse } from 'msw'
import { server } from '../mocks/server'
import { CarritoProvider, useCarrito } from '../context/CarritoContext'
import { Carrito } from './Carrito'
import { ConfirmarPedido } from './ConfirmarPedido'

const muffin = { id: 'pas-1', nombre: 'Muffin de chocolate', precio: 2500, tipo: 'pasteleria' }

/** Agrega productos al carrito real al montarse (para no mockear el contexto). */
function SembrarCarrito({ productos }: { productos: typeof muffin[] }) {
  const { agregarProducto } = useCarrito()

  useEffect(() => {
    productos.forEach((producto) => agregarProducto(producto))
  }, [productos])

  return null
}

function montar(mesa: number | null) {
  return render(
    <CarritoProvider>
      <SembrarCarrito productos={[muffin, muffin]} />
      <Carrito />
      <ConfirmarPedido mesa={mesa} />
    </CarritoProvider>,
  )
}

describe('CA-2: un envío válido crea el pedido y vacía el carrito', () => {
  it('envía el input con mesa y muestra id, estado, total y mesa', async () => {
    const usuario = userEvent.setup()
    montar(4)

    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText(/pedido #pedido-1/i)).toBeInTheDocument()
    expect(screen.getByText(/estado:\s*pendiente/i)).toBeInTheDocument()
    expect(screen.getByText(/5\.000/)).toBeInTheDocument()
    expect(screen.getByText(/mesa 4/i)).toBeInTheDocument()
  })

  it('vacía el carrito solo después de confirmar el pedido', async () => {
    const usuario = userEvent.setup()
    montar(4)

    expect(screen.getByText('Muffin de chocolate')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText(/el carrito está vacío/i)).toBeInTheDocument()
    expect(screen.queryByText('Muffin de chocolate')).not.toBeInTheDocument()
  })
})

describe('CA-3: un pedido rechazado con BAD_USER_INPUT conserva el carrito', () => {
  it('muestra el message del servidor y no vacía el carrito', async () => {
    server.use(
      graphql.mutation('EnviarPedido', () =>
        HttpResponse.json({
          errors: [
            {
              message: 'La cantidad debe estar entre 1 y 20',
              extensions: { code: 'BAD_USER_INPUT' },
            },
          ],
        }),
      ),
    )

    const usuario = userEvent.setup()
    montar(4)

    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('La cantidad debe estar entre 1 y 20')
    expect(screen.getByText('Muffin de chocolate')).toBeInTheDocument()
    expect(screen.queryByText(/el carrito está vacío/i)).not.toBeInTheDocument()
  })
})

describe('CA-6: TOO_MANY_REQUESTS conserva el carrito', () => {
  it('muestra el message del servidor y no vacía el carrito', async () => {
    server.use(
      graphql.mutation('EnviarPedido', () =>
        HttpResponse.json({
          errors: [
            {
              message: 'Demasiados pedidos seguidos. Esperá un momento.',
              extensions: { code: 'TOO_MANY_REQUESTS', retryAfter: 30 },
            },
          ],
        }),
      ),
    )

    const usuario = userEvent.setup()
    montar(null)

    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('Demasiados pedidos seguidos. Esperá un momento.')
    expect(screen.getByText('Muffin de chocolate')).toBeInTheDocument()
    expect(screen.queryByText(/el carrito está vacío/i)).not.toBeInTheDocument()
  })
})
