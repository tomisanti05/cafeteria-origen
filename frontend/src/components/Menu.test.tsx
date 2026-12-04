import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { graphql, HttpResponse } from 'msw'
import { server } from '../mocks/server'
import { CarritoProvider } from '../context/CarritoContext'
import { OPERACION_MENU } from '../api/operaciones'
import App from '../App'

describe('CA-1: el menú renderiza productos y precios del servidor', () => {
  it('la operación Menu pide solo los campos con pantalla, sin gramosCafe', () => {
    expect(OPERACION_MENU).toContain('query Menu')
    expect(OPERACION_MENU).not.toContain('gramosCafe')
  })

  it('renderiza la pastelería con el nombre y el precio del servidor', async () => {
    render(
      <CarritoProvider>
        <App />
      </CarritoProvider>,
    )

    expect(await screen.findByText('Muffin de chocolate')).toBeInTheDocument()
    expect(screen.getByText(/2\.500/)).toBeInTheDocument()
  })

  it('muestra el precio del café elegido en el wizard de tres pasos', async () => {
    const usuario = userEvent.setup()
    render(
      <CarritoProvider>
        <App />
      </CarritoProvider>,
    )

    await usuario.click(await screen.findByRole('radio', { name: /expreso/i }))
    await usuario.click(screen.getByRole('radio', { name: /mediano/i }))

    expect(await screen.findByText(/7\.360/)).toBeInTheDocument()

    await usuario.click(screen.getByRole('radio', { name: /filtrado/i }))
    await usuario.click(screen.getByRole('radio', { name: /pocillo/i }))

    expect(await screen.findByText(/4\.040/)).toBeInTheDocument()
  })

  it('muestra retiro en barra cuando no hay mesa en la URL', async () => {
    render(
      <CarritoProvider>
        <App />
      </CarritoProvider>,
    )

    // El badge del encabezado distingue el retiro en barra del pedido con mesa.
    expect(await screen.findByText(/retiro en barra — escaneá el qr de tu mesa/i)).toBeInTheDocument()
  })
})

describe('CA-7: los mensajes del servidor se renderizan como texto plano', () => {
  it('muestra un message con markup sin ejecutarlo y sin crear elementos HTML', async () => {
    server.use(
      graphql.query('Menu', () =>
        HttpResponse.json({
          errors: [
            {
              message: 'Error <img src=x onerror=alert(1)> al cargar el menú',
              extensions: { code: 'INTERNAL_SERVER_ERROR' },
            },
          ],
        }),
      ),
    )

    const { container } = render(
      <CarritoProvider>
        <App />
      </CarritoProvider>,
    )

    expect(
      await screen.findByText(/<img src=x onerror=alert\(1\)> al cargar el menú/i),
    ).toBeInTheDocument()

    // El markup no se interpreta: no aparece ningún <img> en el documento.
    expect(container.querySelector('img')).toBeNull()
  })
})
