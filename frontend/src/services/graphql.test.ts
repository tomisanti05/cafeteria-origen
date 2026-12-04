import { describe, expect, it } from 'vitest'
import { graphql, HttpResponse } from 'msw'
import { server } from '../mocks/server'
import { consultarGraphQL, ErrorGraphQL } from './graphql'
import { OPERACION_MENU } from '../api/operaciones'
import { obtenerMenu } from './menu'

describe('CA-8: el cliente revisa errors aunque el HTTP sea 200', () => {
  it('devuelve data cuando la operación es exitosa', async () => {
    const datos = await consultarGraphQL(OPERACION_MENU)
    expect(datos.productos).toHaveLength(3)
  })

  it('reporta errors[] con HTTP 200 como ErrorGraphQL con message y code', async () => {
    server.use(
      graphql.query('Menu', () =>
        HttpResponse.json({
          errors: [
            {
              message: 'La operación fue rechazada por el servidor',
              extensions: { code: 'BAD_USER_INPUT' },
            },
          ],
        }),
      ),
    )

    let error: unknown
    try {
      await consultarGraphQL(OPERACION_MENU)
    } catch (causa) {
      error = causa
    }

    expect(error).toBeInstanceOf(ErrorGraphQL)
    const errorGraphQL = error as ErrorGraphQL
    expect(errorGraphQL.message).toBe('La operación fue rechazada por el servidor')
    expect(errorGraphQL.code).toBe('BAD_USER_INPUT')
  })

  it('reporta como error de la app una respuesta 200 que viola el Zod de la operación', async () => {
    server.use(
      graphql.query('Menu', () =>
        HttpResponse.json({
          data: {
            productos: [{ id: 'pas-1', tipo: 'PASTELERIA', nombre: 'Muffin', tamanio: null, variedad: null }],
          },
        }),
      ),
    )

    let error: unknown
    try {
      await obtenerMenu()
    } catch (causa) {
      error = causa
    }

    expect(error).toBeInstanceOf(Error)
    const mensaje = error instanceof Error ? error.message : ''
    expect(mensaje).toMatch(/formato inesperado/i)
  })
})
