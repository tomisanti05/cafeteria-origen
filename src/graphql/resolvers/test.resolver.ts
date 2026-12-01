import * as db from '../../db';
import { inicializarBase } from '../../inicializar';

export const testResolvers = {
  Mutation: {
    resetear: async (): Promise<boolean> => {
      await db.query('DELETE FROM pedido_items');
      await db.query('DELETE FROM pedidos');
      await db.query('DELETE FROM comentarios');
      return true;
    },
    sembrar: async (): Promise<boolean> => {
      await inicializarBase();
      return true;
    },
  },
};
