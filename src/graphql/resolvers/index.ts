
import type { Resolvers } from '../generated/types';
import { pedidosResolvers } from './pedidos.resolver';
import { resenasResolvers } from './resenas.resolver';
import { adminResolvers } from './admin.resolver';
import { catalogoResolvers } from './catalogo.resolver';
import { sesionResolvers } from './sesion.resolver';

export const resolvers: Resolvers = {
  Query: {
    ...pedidosResolvers.Query,
    ...resenasResolvers.Query,
    ...adminResolvers.Query,
    ...catalogoResolvers.Query,
    ...sesionResolvers.Query,
  },
  Mutation: {
    ...pedidosResolvers.Mutation,
    ...resenasResolvers.Mutation,
    ...adminResolvers.Mutation,
    ...sesionResolvers.Mutation,
  },
  Pedido: pedidosResolvers.Pedido,
  Mesa: pedidosResolvers.Mesa,
};
