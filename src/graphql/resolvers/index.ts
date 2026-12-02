
import type { Resolvers } from '../generated/types';
import { pedidosResolvers } from './pedidos.resolver';
import { resenasResolvers } from './resenas.resolver';

export const resolvers: Resolvers = {
  Query: {
    ...pedidosResolvers.Query,
    ...resenasResolvers.Query,
  },
  Mutation: {
    ...pedidosResolvers.Mutation,
    ...resenasResolvers.Mutation,
  },
  Pedido: pedidosResolvers.Pedido,
};
