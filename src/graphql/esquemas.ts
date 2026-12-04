import { z } from 'zod';

const SIN_CARACTERES_DE_CONTROL = /^[^\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]*$/;

export const esquemaFiltrosCatalogo = z.object({
  tipo: z.enum(['EXPRESO', 'FILTRADO', 'PASTELERIA']).nullish(),
  origen: z.enum(['Brasil', 'Colombia', 'Etiopía']).nullish(),
  texto: z
    .string()
    .trim()
    .min(1, 'El texto debe tener al menos 1 carácter.')
    .max(100, 'El texto no puede superar los 100 caracteres.')
    .regex(SIN_CARACTERES_DE_CONTROL, 'El texto contiene caracteres no permitidos.')
    .nullish(),
  precioMax: z.number().int().min(0).max(10_000_000).nullish(),
  limit: z.number().int().min(1).max(50).nullish(),
});

export const esquemaIdProducto = z.object({
  id: z.coerce.number().int().min(1).max(2_147_483_647),
});

export const esquemaCredenciales = z.object({
  usuario: z
    .string()
    .trim()
    .min(1, 'El usuario es obligatorio.')
    .max(40, 'El usuario no puede superar los 40 caracteres.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'El usuario tiene caracteres no permitidos.'),
  contrasena: z
    .string()
    .min(1, 'La contraseña es obligatoria.')
    .max(72, 'La contraseña no puede superar los 72 caracteres.'),
});

export type FiltrosCatalogoGraphQL = z.infer<typeof esquemaFiltrosCatalogo>;
export type CredencialesGraphQL = z.infer<typeof esquemaCredenciales>;
