import { GraphQLError } from 'graphql';
import { z } from 'zod';

import * as pedidosService from '../../services/pedidos.service';
import type { Pedido as PedidoDB, ProductoConPrecio } from '../../tipos';
import type { ContextoGraphQL } from '../contexto';
import type {
  EstadoPedido,
  ItemPedido,
  Mesa,
  Pedido,
  Producto,
  Resolvers,
  TipoProducto,
} from '../generated/types';
import {
  estadoGraphQLASql,
  estadoSqlAGraphQL,
  validarTransicionEstado,
} from '../transiciones';
import { validarLimiteLista } from '../seguridad';
import { esquemaNuevoPedido, mensajeErrorNuevoPedido, esquemaIdPedido } from '../esquemas-pedido';
import { crearLoaders, claveMesa } from '../loaders';
import { ErrorValidacion } from '../../validacion';

const ROLES_PERSONAL = ['barista', 'mozo', 'admin'] as const;

const esquemaEstado = z.enum([
  'PENDIENTE',
  'EN_PREPARACION',
  'LISTO',
  'ENTREGADO',
  'CANCELADO',
]);

const esquemaFiltrosPedidos = z.object({
  mesaId: z.number().int().min(1).max(999).nullable().optional(),
  estado: esquemaEstado.nullable().optional(),
  limit: z.number().int().nullable().optional(),
});

const esquemaCambiarEstado = z.object({
  id: z.coerce.number().int().min(1).max(2147483647),
  estado: esquemaEstado,
});

function exigirPersonal(contexto: ContextoGraphQL): void {
  if (!contexto.usuario) {
    throw new GraphQLError('Necesitás iniciar sesión.', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  if (!(ROLES_PERSONAL as readonly string[]).includes(contexto.usuario.rol)) {
    throw new GraphQLError('No tenés permisos para gestionar pedidos.', {
      extensions: { code: 'FORBIDDEN' },
    });
  }
}

function mapearTipoProducto(tipo: ProductoConPrecio['tipo']): TipoProducto {
  if (tipo === 'espresso') return 'EXPRESO';
  if (tipo === 'filtrado') return 'FILTRADO';
  return 'PASTELERIA';
}

function mapearProducto(prod: ProductoConPrecio): Producto {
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

function mapearPedido(pedido: PedidoDB): Pedido {
  const numeroMesa = pedido.mesa ? Number(pedido.mesa) : NaN;
  const mesa =
    pedido.mesa && Number.isInteger(numeroMesa) && numeroMesa > 0
      ? { id: String(numeroMesa), numero: numeroMesa, pedidos: [] }
      : null;

  return {
    id: String(pedido.id),
    mesa,
    estado: estadoSqlAGraphQL(pedido.estado),
    items: [],
    total: Math.round(Number(pedido.total)),
    creadoEn:
      pedido.creado_en instanceof Date
        ? pedido.creado_en.toISOString()
        : String(pedido.creado_en),
  };
}

export const pedidosResolvers: Pick<Resolvers, 'Query' | 'Mutation' | 'Pedido' | 'Mesa'> = {
  Query: {
    pedido: async (_parent, args) => {
      const validado = esquemaIdPedido.safeParse(args);
      if (!validado.success) {
        throw new GraphQLError('El id del pedido debe ser un número entero positivo.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const pedido = await pedidosService.obtener(validado.data.id);
      if (!pedido) {
        throw new GraphQLError('El pedido indicado no existe.', {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      return mapearPedido(pedido);
    },

    pedidos: async (_parent, args, contexto) => {
      exigirPersonal(contexto);

      const validado = esquemaFiltrosPedidos.safeParse(args);
      if (!validado.success) {
        throw new GraphQLError('Filtros de búsqueda de pedidos inválidos.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const mesaStr =
        validado.data.mesaId !== undefined && validado.data.mesaId !== null
          ? String(validado.data.mesaId)
          : undefined;
      const estadoSql =
        validado.data.estado !== undefined && validado.data.estado !== null
          ? estadoGraphQLASql(validado.data.estado as EstadoPedido)
          : undefined;

      const limiteValidado = validarLimiteLista(validado.data.limit);
      const filas = await pedidosService.listar(mesaStr, estadoSql, limiteValidado);
      return filas.map(mapearPedido);
    },
  },

  Mutation: {
    crearPedido: async (_parent, args) => {
      const validado = esquemaNuevoPedido.safeParse(args.input);
      if (!validado.success) {
        throw new GraphQLError(mensajeErrorNuevoPedido(validado.error.issues), {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const items = validado.data.items.map((item) => ({
        productoId: item.productoId,
        cantidad: item.cantidad,
      }));

      try {
        const pedido = await pedidosService.crear({
          mesa: validado.data.mesaId === null || validado.data.mesaId === undefined
            ? null
            : String(validado.data.mesaId),
          cliente: null,
          items,
        });

        if (!pedido) {
          throw new GraphQLError('No se pudo crear el pedido.', {
            extensions: { code: 'INTERNAL_SERVER_ERROR' },
          });
        }

        return mapearPedido(pedido);
      } catch (err) {
        if (err instanceof ErrorValidacion) {
          throw new GraphQLError(err.message, {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }
        throw err;
      }
    },

    cambiarEstadoPedido: async (_parent, args, contexto) => {
      exigirPersonal(contexto);

      const validado = esquemaCambiarEstado.safeParse(args);
      if (!validado.success) {
        throw new GraphQLError('Parámetros inválidos para cambiar el estado del pedido.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const pedidoActual = await pedidosService.obtener(validado.data.id);
      if (!pedidoActual) {
        throw new GraphQLError('El pedido indicado no existe.', {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      const estadoActual = estadoSqlAGraphQL(pedidoActual.estado);
      const estadoDestino = validado.data.estado as EstadoPedido;
      validarTransicionEstado(estadoActual, estadoDestino);

      const actualizado = await pedidosService.cambiarEstado(
        validado.data.id,
        estadoGraphQLASql(estadoDestino)
      );
      if (!actualizado) {
        throw new GraphQLError('El pedido indicado no existe.', {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      return mapearPedido(actualizado);
    },
  },

  Pedido: {
    mesa: (parent) => {
      return parent.mesa ?? null;
    },
    items: async (parent, _args, contexto) => {
      const loaders = contexto.loaders ?? crearLoaders();
      const items = await loaders.itemsPorPedido.load(Number(parent.id));

      const resultado: ItemPedido[] = [];
      for (const item of items) {
        const prod = await loaders.productosPorId.load(item.producto_id);
        if (!prod) continue;
        resultado.push({
          producto: mapearProducto(prod),
          cantidad: item.cantidad,
          subtotal: Math.round(Number(item.precio_unitario) * item.cantidad),
        });
      }
      return resultado;
    },
  },

  Mesa: {
    pedidos: async (parent, args, contexto) => {
      exigirPersonal(contexto);

      const mesa = parent as Mesa;
      const numero = Number(mesa.numero);
      if (!Number.isInteger(numero) || numero <= 0) return [];

      const loaders = contexto.loaders ?? crearLoaders();
      const estado =
        args.estado !== undefined && args.estado !== null
          ? (args.estado as EstadoPedido)
          : null;
      const pedidos = await loaders.pedidosPorMesa.load(claveMesa(String(numero), estado));
      return pedidos.map(mapearPedido);
    },
  },
};
