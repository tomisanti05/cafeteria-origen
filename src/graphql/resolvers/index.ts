
import type { Resolvers } from '../generated/types';
import { pedidosResolvers } from './pedidos.resolver';
import { resenasResolvers } from './resenas.resolver';
import { adminResolvers } from './admin.resolver';

export const resolvers: Resolvers = {
  Query: {
    ...pedidosResolvers.Query,
    ...resenasResolvers.Query,
    ...adminResolvers.Query,
  },
  Mutation: {
    ...pedidosResolvers.Mutation,
    ...resenasResolvers.Mutation,
    ...adminResolvers.Mutation,
  },
  Pedido: pedidosResolvers.Pedido,
  Mesa: pedidosResolvers.Mesa,
};
