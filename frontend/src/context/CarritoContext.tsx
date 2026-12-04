import {
  createContext,
  useContext,
  useReducer,
  type ReactNode,
} from 'react'
import {
  carritoReducer,
  calcularSubtotal,
  type ItemCarrito,
  type ProductoCarrito,
} from '../utils/carritoReducer'

interface CarritoContexto {
  items: ItemCarrito[]
  subtotal: number
  agregarProducto: (producto: ProductoCarrito) => void
  restarProducto: (productoId: string) => void
  eliminarProducto: (productoId: string) => void
  vaciarCarrito: () => void
}

type AccionContexto =
  | { tipo: 'AGREGAR'; producto: ProductoCarrito }
  | { tipo: 'RESTAR'; productoId: string }
  | { tipo: 'ELIMINAR'; productoId: string }
  | { tipo: 'VACIAR' }

const reducerContexto = (
  estado: ItemCarrito[],
  accion: AccionContexto,
): ItemCarrito[] => {
  if (accion.tipo === 'VACIAR') {
    return []
  }

  return carritoReducer(estado, accion)
}

const CarritoContext = createContext<CarritoContexto | undefined>(undefined)

interface CarritoProviderProps {
  children: ReactNode
}

export function CarritoProvider({ children }: CarritoProviderProps) {
  const [items, dispatch] = useReducer(reducerContexto, [])

  const agregarProducto = (producto: ProductoCarrito) => {
    dispatch({ tipo: 'AGREGAR', producto })
  }

  const restarProducto = (productoId: string) => {
    dispatch({ tipo: 'RESTAR', productoId })
  }

  const eliminarProducto = (productoId: string) => {
    dispatch({ tipo: 'ELIMINAR', productoId })
  }

  const vaciarCarrito = () => {
    dispatch({ tipo: 'VACIAR' })
  }

  const subtotal = calcularSubtotal(items)

  return (
    <CarritoContext.Provider
      value={{
        items,
        subtotal,
        agregarProducto,
        restarProducto,
        eliminarProducto,
        vaciarCarrito,
      }}
    >
      {children}
    </CarritoContext.Provider>
  )
}

export function useCarrito(): CarritoContexto {
  const contexto = useContext(CarritoContext)

  if (contexto === undefined) {
    throw new Error('useCarrito debe utilizarse dentro de un CarritoProvider')
  }

  return contexto
}

