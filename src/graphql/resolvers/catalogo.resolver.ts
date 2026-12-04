import { GraphQLError } from 'graphql';

import * as catalogoService from '../../services/catalogo.service';
import type { Resolvers } from '../generated/types';
import { esquemaFiltrosCatalogo, esquemaIdProducto } from '../esquemas';
import { mapearProducto } from '../mapeadores';

const TIPO_A_SQL = {
  EXPRESO: 'espresso',
  FILTRADO: 'filtrado',
  PASTELERIA: 'pasteleria',
} as const;

export const catalogoResolvers: Pick<Resolvers, 'Query'> = {
  Query: {
    productos: async (_parent, args) => {
      const validado = esquemaFiltrosCatalogo.safeParse({
        ...(args.filtro ?? {}),
        limit: args.limit,
      });

      if (!validado.success) {
        throw new GraphQLError('Los filtros del catálogo no son válidos.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const { tipo, origen, texto, precioMax, limit } = validado.data;
      const filas = await catalogoService.listar({
        tipo: tipo ? TIPO_A_SQL[tipo] : undefined,
        variedad: origen ?? undefined,
        q: texto ?? undefined,
        precioMax: precioMax ?? undefined,
        limit: limit ?? 50,
      });

      return filas.map(mapearProducto);
    },

    producto: async (_parent, args) => {
      const validado = esquemaIdProducto.safeParse({ id: args.id });
      if (!validado.success) {
        throw new GraphQLError('El id del producto debe ser un entero positivo.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const producto = await catalogoService.obtener(validado.data.id);
      if (!producto) {
        throw new GraphQLError('El producto indicado no existe.', {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      return mapearProducto(producto);
    },
  },
};
