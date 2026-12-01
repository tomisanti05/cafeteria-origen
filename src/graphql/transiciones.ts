import { GraphQLError } from 'graphql';
import type { EstadoPedido } from './generated/types';
import type { EstadoPedidoSql } from '../validacion';

const TRANSICIONES_VALIDAS: Record<EstadoPedido, readonly EstadoPedido[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};

const MAPA_GRAPHQL_A_SQL: Record<EstadoPedido, EstadoPedidoSql> = {
  PENDIENTE: 'abierto',
  EN_PREPARACION: 'preparando',
  LISTO: 'listo',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
};

const MAPA_SQL_A_GRAPHQL: Record<string, EstadoPedido> = {
  abierto: 'PENDIENTE',
  preparando: 'EN_PREPARACION',
  listo: 'LISTO',
  entregado: 'ENTREGADO',
  cancelado: 'CANCELADO',
};

export function validarTransicionEstado(actual: EstadoPedido, destino: EstadoPedido): void {
  const permitidas = TRANSICIONES_VALIDAS[actual] || [];
  if (!permitidas.includes(destino)) {
    throw new GraphQLError(
      `Transición de estado inválida: no se puede pasar de ${actual} a ${destino}.`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }
}

export function estadoGraphQLASql(estado: EstadoPedido): EstadoPedidoSql {
  return MAPA_GRAPHQL_A_SQL[estado];
}

export function estadoSqlAGraphQL(estado: string): EstadoPedido {
  const mapped = MAPA_SQL_A_GRAPHQL[estado];
  if (!mapped) {
    throw new GraphQLError(`Estado de pedido desconocido: ${estado}.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  return mapped;
}
