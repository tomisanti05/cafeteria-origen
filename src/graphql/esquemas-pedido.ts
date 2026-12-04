import { z } from 'zod';

/**
 * Esquema Zod del input de `Mutation.crearPedido`.
 *
 * Vive en un módulo aparte (como `transiciones.ts`) para poder testearlo
 * unitariamente sin arrastrar las dependencias de la base de datos.
 *
 * - `mesaId` es opcional (null = pedido para retirar en la barra).
 * - Entre 1 y 20 ítems, cada uno con `cantidad` entera entre 1 y 20
 *   (falla 9 del TP4: la validación vive en el servidor).
 */
export const MAX_ITEMS_PEDIDO = 20;
export const MAX_CANTIDAD_ITEM = 20;
export const MAX_MESA_ID = 999;

const esquemaItem = z.object({
  productoId: z.coerce.number().int().min(1).max(2147483647),
  cantidad: z.number().int().min(1).max(MAX_CANTIDAD_ITEM),
});

export const esquemaNuevoPedido = z.object({
  mesaId: z.number().int().min(1).max(MAX_MESA_ID).nullable().optional(),
  cliente: z.string().trim().min(2).max(60).nullable().optional(),
  items: z.array(esquemaItem).min(1).max(MAX_ITEMS_PEDIDO),
});

/** Id de pedido: entero positivo que llega como ID (string) desde GraphQL. */
export const esquemaIdPedido = z.object({
  id: z.coerce.number().int().min(1).max(2147483647),
});

/** Traduce el primer problema de Zod a un mensaje legible para el cliente. */
export function mensajeErrorNuevoPedido(issues: readonly z.ZodIssue[]): string {
  const issue = issues[0];
  if (!issue) return 'El pedido enviado es inválido.';

  for (const parte of issue.path) {
    if (parte === 'cantidad') {
      return `La cantidad debe estar entre 1 y ${MAX_CANTIDAD_ITEM}.`;
    }
    if (parte === 'items') {
      return `El pedido debe tener entre 1 y ${MAX_ITEMS_PEDIDO} ítems.`;
    }
    if (parte === 'mesaId') {
      return `La mesa debe ser un número entre 1 y ${MAX_MESA_ID}.`;
    }
    if (parte === 'cliente') {
      return 'El nombre del cliente debe tener entre 2 y 60 caracteres.';
    }
    if (parte === 'productoId') {
      return 'El producto indicado no es válido.';
    }
  }
  return 'El pedido enviado es inválido.';
}
