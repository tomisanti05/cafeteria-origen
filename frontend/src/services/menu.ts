import { MenuSchema, type Menu } from '../api/contratos'
import { OPERACION_MENU } from '../api/operaciones'
import { consultarGraphQL } from './graphql'

/**
 * Ejecuta `query Menu` y valida la respuesta con el Zod de la operación.
 * Devuelve los productos del catálogo con solo los campos con pantalla.
 */
export async function obtenerMenu(): Promise<Menu> {
  const datos = await consultarGraphQL(OPERACION_MENU)
  const resultado = MenuSchema.safeParse(datos)

  if (!resultado.success) {
    throw new Error('La API devolvió datos con formato inesperado (Menu)')
  }

  return resultado.data.productos
}
