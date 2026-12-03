
    import { GraphQLError } from 'graphql';
    import { z } from 'zod';

    import type { Resolvers } from '../generated/types';
    import * as comentariosService from '../../services/comentarios.service';

    const esquemaResena = z.object({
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

    export const resenasResolvers: Pick<Resolvers, 'Query' | 'Mutation'> = {
    Query: {
        resenas: async () => {
        const comentarios = await comentariosService.listar();

        return comentarios.map((comentario) => {
            if (comentario.calificacion === null) {
            throw new Error('La reseña no tiene una calificación válida.');
            }

            return {
            id: String(comentario.id),
            autor: comentario.autor ?? '',
            texto: comentario.texto ?? '',
            puntaje: comentario.calificacion,
            creadaEn: comentario.creado_en.toISOString(),
            };
        });
        },
    },

    Mutation: {
        crearResena: async (_parent, { texto, puntaje }, { usuario }) => {
        if (!usuario) {
            throw new GraphQLError('No estás autenticado.', {
            extensions: { code: 'UNAUTHENTICATED' },
            });
        }

        const resultado = esquemaResena.safeParse({ texto, puntaje });

        if (!resultado.success) {
            throw new GraphQLError(resultado.error.issues[0].message, {
            extensions: { code: 'BAD_USER_INPUT' },
            });
        }

        const comentario = await comentariosService.crear({
            autor: usuario.username,
            texto,
            calificacion: puntaje,
        });

        if (comentario.calificacion === null) {
            throw new Error('La reseña creada no tiene una calificación válida.');
        }

        return {
            id: String(comentario.id),
            autor: comentario.autor ?? '',
            texto: comentario.texto ?? '',
            puntaje: comentario.calificacion,
            creadaEn: comentario.creado_en.toISOString(),
        };
        },
    },
    };
