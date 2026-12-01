import type { Rol, TipoProducto, Variedad } from './tipos';

export class ErrorValidacion extends Error {
  readonly status = 400;

  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorValidacion';
  }
}

export const ALLOWED_ROLES: readonly Rol[] = ['admin', 'barista', 'mozo', 'cliente'];

export const ALLOWED_TIPOS: readonly TipoProducto[] = [
  'espresso',
  'filtrado',
  'pasteleria',
];

export const ALLOWED_VARIEDADES: readonly Variedad[] = [
  'Brasil',
  'Colombia',
  'Etiopía',
];

export const ALLOWED_ESTADOS_PEDIDO = [
  'abierto',
  'preparando',
  'listo',
  'entregado',
  'cancelado',
] as const;

export type EstadoPedidoSql = (typeof ALLOWED_ESTADOS_PEDIDO)[number];
export type EstadoPedido = EstadoPedidoSql;

const CARACTERES_DE_CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function texto(valor: unknown, campo: string, min: number, max: number): string {
  if (typeof valor !== 'string') {
    throw new ErrorValidacion(`${campo} debe ser texto.`);
  }
  const limpio = valor.trim();
  if (limpio.length < min || limpio.length > max) {
    throw new ErrorValidacion(`${campo} debe tener entre ${min} y ${max} caracteres.`);
  }
  if (CARACTERES_DE_CONTROL.test(limpio)) {
    throw new ErrorValidacion(`${campo} contiene caracteres no permitidos.`);
  }
  return limpio;
}

export function textoConFormato(
  valor: unknown,
  campo: string,
  min: number,
  max: number,
  formato: RegExp
): string {
  const limpio = texto(valor, campo, min, max);
  if (!formato.test(limpio)) {
    throw new ErrorValidacion(`${campo} tiene un formato invalido.`);
  }
  return limpio;
}

export function entero(valor: unknown, campo: string, min: number, max: number): number {
  let numero: number;

  if (typeof valor === 'string') {
    if (!/^-?\d+$/.test(valor.trim())) {
      throw new ErrorValidacion(`${campo} debe ser un numero entero.`);
    }
    numero = Number(valor.trim());
  } else if (typeof valor === 'number') {
    numero = valor;
  } else {
    throw new ErrorValidacion(`${campo} debe ser un numero entero.`);
  }

  if (!Number.isInteger(numero)) {
    throw new ErrorValidacion(`${campo} debe ser un numero entero.`);
  }
  if (numero < min || numero > max) {
    throw new ErrorValidacion(`${campo} debe estar entre ${min} y ${max}.`);
  }
  return numero;
}

export function unoDe<T extends string>(
  valor: unknown,
  valoresValidos: readonly T[],
  campo: string
): T {
  if (typeof valor !== 'string' || !(valoresValidos as readonly string[]).includes(valor)) {
    throw new ErrorValidacion(`${campo} no es un valor permitido.`);
  }
  return valor as T;
}

export function arreglo<T>(valor: unknown, campo: string, min: number, max: number): T[] {
  if (!Array.isArray(valor)) {
    throw new ErrorValidacion(`${campo} debe ser una lista.`);
  }
  if (valor.length < min || valor.length > max) {
    throw new ErrorValidacion(`${campo} debe tener entre ${min} y ${max} elementos.`);
  }
  return valor as T[];
}
