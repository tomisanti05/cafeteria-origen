import type { ProductoMenu, TipoProducto } from '../api/contratos'

export type Bebida = Exclude<TipoProducto, 'PASTELERIA'>
export type Tamano = 'Pocillo' | 'Mediano' | 'Taza grande'
export type Variedad = 'Brasil' | 'Colombia' | 'Etiopia'

export interface Origen {
  variedad: Variedad
  nombre: string
  descripcion: string
}

export const BEBIDAS: { valor: Bebida; nombre: string }[] = [
  { valor: 'EXPRESO', nombre: 'Expreso' },
  { valor: 'FILTRADO', nombre: 'Filtrado' },
]

export const TAMANOS: Tamano[] = ['Pocillo', 'Mediano', 'Taza grande']

export const ORIGENES: Origen[] = [
  {
    variedad: 'Brasil',
    nombre: 'Brasil',
    descripcion: 'Acidez baja, cuerpo intenso y notas a chocolate y frutos secos.',
  },
  {
    variedad: 'Colombia',
    nombre: 'Colombia',
    descripcion: 'Acidez media, cuerpo equilibrado y notas cítricas y florales.',
  },
  {
    variedad: 'Etiopia',
    nombre: 'Etiopía',
    descripcion: 'Acidez alta, cuerpo ligero y notas a jazmín y frutos rojos.',
  },
]

/**
 * Busca el café del catálogo por bebida (tipo), tamaño y origen.
 * En GraphQL la variedad es un objeto `{ nombre }` (no el string plano
 * del REST del TP3), así que se compara por `variedad.nombre`.
 */
export function buscarCafe(
  productos: ProductoMenu[],
  bebida: Bebida | '',
  tamano: Tamano | '',
  variedad: Variedad | '',
): ProductoMenu | undefined {
  if (bebida === '' || tamano === '' || variedad === '') {
    return undefined
  }

  return productos.find((producto) => {
    if (producto.tipo === 'PASTELERIA') return false

    return (
      producto.tipo === bebida &&
      producto.variedad?.nombre === variedad &&
      producto.tamanio === tamano
    )
  })
}
