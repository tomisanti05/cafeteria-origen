import { describe, expect, it } from 'vitest'
import { EnviarPedidoSchema, MenuSchema, SeguirPedidoSchema } from './contratos'

describe('CA-8: esquemas Zod por operación', () => {
  it('acepta una respuesta de Menu con la forma del servidor', () => {
    const datos = {
      productos: [
        {
          id: 'cafe-1',
          tipo: 'EXPRESO',
          nombre: 'Café expreso Mediano Colombia',
          tamanio: 'Mediano',
          variedad: { nombre: 'Colombia' },
          precio: 7360,
        },
        {
          id: 'pas-1',
          tipo: 'PASTELERIA',
          nombre: 'Muffin de chocolate',
          tamanio: null,
          variedad: null,
          precio: 2500,
        },
      ],
    }

    const resultado = MenuSchema.safeParse(datos)
    expect(resultado.success).toBe(true)
  })

  it('rechaza una respuesta de Menu sin el campo productos', () => {
    const resultado = MenuSchema.safeParse({ data: { catalogo: [] } })
    expect(resultado.success).toBe(false)
  })

  it('rechaza un producto de Menu sin precio', () => {
    const resultado = MenuSchema.safeParse({
      productos: [{ id: 'pas-1', tipo: 'PASTELERIA', nombre: 'Muffin', tamanio: null, variedad: null }],
    })
    expect(resultado.success).toBe(false)
  })

  it('acepta un pedido creado con mesa null (retiro en barra)', () => {
    const resultado = EnviarPedidoSchema.safeParse({
      crearPedido: { id: 'pedido-1', estado: 'PENDIENTE', total: 5000, mesa: null },
    })
    expect(resultado.success).toBe(true)
  })

  it('rechaza el estado en minúsculas del REST del TP3 (el enum del SDL es UPPERCASE)', () => {
    const resultado = EnviarPedidoSchema.safeParse({
      crearPedido: { id: 'pedido-1', estado: 'pendiente', total: 5000, mesa: { numero: 4 } },
    })
    expect(resultado.success).toBe(false)
  })

  it('rechaza un pedido con total no numérico', () => {
    const resultado = EnviarPedidoSchema.safeParse({
      crearPedido: { id: 'pedido-1', estado: 'PENDIENTE', total: '5000', mesa: { numero: 4 } },
    })
    expect(resultado.success).toBe(false)
  })

  it('acepta un seguimiento con pedido null', () => {
    const resultado = SeguirPedidoSchema.safeParse({ pedido: null })
    expect(resultado.success).toBe(true)
  })

  it('rechaza un seguimiento con estado fuera del enum EstadoPedido', () => {
    const resultado = SeguirPedidoSchema.safeParse({
      pedido: { id: 'pedido-1', estado: 'PREPARANDO', total: 5000, mesa: null },
    })
    expect(resultado.success).toBe(false)
  })
})
