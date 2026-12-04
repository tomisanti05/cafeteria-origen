import type {
  ProductoConPrecio,
  Rol as RolBD,
  Usuario as UsuarioBD,
  UsuarioSesion,
} from '../tipos';
import type {
  Producto,
  Rol as RolGraphQL,
  TipoProducto,
  Usuario,
} from './generated/types';

export function mapearTipoProducto(tipo: ProductoConPrecio['tipo']): TipoProducto {
  if (tipo === 'espresso') return 'EXPRESO';
  if (tipo === 'filtrado') return 'FILTRADO';
  return 'PASTELERIA';
}

export function mapearProducto(prod: ProductoConPrecio): Producto {
  return {
    id: String(prod.id),
    tipo: mapearTipoProducto(prod.tipo),
    nombre: prod.nombre,
    tamanio: prod.tamano ?? null,
    gramosCafe: prod.gramos ?? null,
    variedad: prod.variedad
      ? { nombre: prod.variedad, descripcion: prod.descripcion || '' }
      : null,
    precio: Math.round(Number(prod.precio)),
  };
}

type UsuarioMapeable = Pick<UsuarioBD, 'id' | 'username' | 'rol' | 'nombre'> | UsuarioSesion;

export function mapearUsuario(usuario: UsuarioMapeable): Usuario {
  return {
    id: String(usuario.id),
    usuario: usuario.username,
    nombre: usuario.nombre?.trim() || usuario.username,
    rol: usuario.rol.toUpperCase() as RolGraphQL,
  };
}

export function rolBDaGraphQL(rol: RolBD): RolGraphQL {
  return rol.toUpperCase() as RolGraphQL;
}
