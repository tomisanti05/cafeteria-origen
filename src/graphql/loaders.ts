import DataLoader from 'dataloader';

import * as pedidosService from '../services/pedidos.service';
import * as catalogoService from '../services/catalogo.service';
import { estadoGraphQLASql } from './transiciones';
import type { EstadoPedido } from './generated/types';
import type { Pedido as PedidoDB, PedidoItem, ProductoConPrecio } from '../tipos';

export interface Loaders {
  itemsPorPedido: DataLoader<number, (PedidoItem & { pedido_id: number })[]>;
  productosPorId: DataLoader<number, ProductoConPrecio | null>;
  pedidosPorMesa: DataLoader<string, PedidoDB[]>;
}

export function claveMesa(mesa: string, estado: EstadoPedido | null): string {
  return `${mesa}|${estado ?? 'todos'}`;
}

export function crearLoaders(): Loaders {
  const itemsPorPedido = new DataLoader<number, (PedidoItem & { pedido_id: number })[]>(
    async (ids) => {
      const filas = await pedidosService.itemsDePedidos(ids);
      const porPedido = new Map<number, (PedidoItem & { pedido_id: number })[]>();
      for (const id of ids) porPedido.set(id, []);
      for (const fila of filas) {
        const actual = porPedido.get(fila.pedido_id) ?? [];
        actual.push(fila);
        porPedido.set(fila.pedido_id, actual);
      }
      return ids.map((id) => porPedido.get(id) ?? []);
    }
  );

  const productosPorId = new DataLoader<number, ProductoConPrecio | null>(
    async (ids) => {
      const productos = await catalogoService.obtenerVarios(ids);
      const porId = new Map<number, ProductoConPrecio>();
      for (const producto of productos) porId.set(producto.id, producto);
      return ids.map((id) => porId.get(id) ?? null);
    }
  );

  const pedidosPorMesa = new DataLoader<string, PedidoDB[]>(async (claves) => {
    const porClave = new Map<string, PedidoDB[]>();
    const mesas: string[] = [];
    for (const clave of claves) {
      porClave.set(clave, []);
      const mesa = clave.slice(0, clave.lastIndexOf('|'));
      if (!mesas.includes(mesa)) mesas.push(mesa);
    }

    const pedidos = await pedidosService.pedidosDeMesas(mesas);
    for (const clave of claves) {
      const separador = clave.lastIndexOf('|');
      const mesa = clave.slice(0, separador);
      const estado = clave.slice(separador + 1);
      const estadoSql = estado === 'todos' ? null : estadoGraphQLASql(estado as EstadoPedido);
      porClave.set(
        clave,
        pedidos.filter(
          (p) => p.mesa === mesa && (estadoSql === null || p.estado === estadoSql)
        )
      );
    }
    return claves.map((clave) => porClave.get(clave) ?? []);
  });

  return { itemsPorPedido, productosPorId, pedidosPorMesa };
}
