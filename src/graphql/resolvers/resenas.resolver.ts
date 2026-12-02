
    import type { Resolvers } from '../generated/types';
    import * as comentariosService from '../../services/comentarios.service';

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
    Mutation: {},
    };
