import type { Resolvers } from '../generated/types';
import { pedidosResolvers } from './pedidos.resolver';

export const resolvers: Resolvers = {
  Query: {
    ...pedidosResolvers.Query,
  },
  Mutation: {
    ...pedidosResolvers.Mutation,
  },
  Pedido: pedidosResolvers.Pedido,
};
