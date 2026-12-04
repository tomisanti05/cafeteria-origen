    import { z } from 'zod';

    export const esquemaResena = z.object({
    texto: z
        .string()
        .max(500, 'El texto no puede superar los 500 caracteres.')
        .refine(
        (texto) => texto.trim().length > 0,
        'El texto no puede estar vacío.'
        ),
    puntaje: z
        .number()
        .int('El puntaje debe ser un número entero.')
        .min(1, 'El puntaje mínimo es 1.')
        .max(5, 'El puntaje máximo es 5.'),
    });