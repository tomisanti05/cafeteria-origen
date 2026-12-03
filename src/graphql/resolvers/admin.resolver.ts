
    import { GraphQLError } from 'graphql';

    import type { Resolvers, Rol as RolGraphQL } from '../generated/types';
    import { exigirAdmin } from '../autorizacion';
    import * as usuariosService from '../../services/usuarios.service';
    import type { Rol as RolBD, Usuario } from '../../tipos';

    function mapearUsuario(usuario: Usuario) {
    return {
        id: String(usuario.id),
        usuario: usuario.username,
        rol: usuario.rol.toUpperCase() as RolGraphQL,
    };
    }

    export const adminResolvers: Pick<Resolvers, 'Query' | 'Mutation'> = {
    Query: {
        usuarios: async (_parent, _args, contexto) => {
        exigirAdmin(contexto);

        const usuarios = await usuariosService.listar();

        return usuarios.map(mapearUsuario);
        },
    },

    Mutation: {
        cambiarRol: async (_parent, { usuarioId, rol }, contexto) => {
        exigirAdmin(contexto);

        if (String(contexto.usuario!.id) === usuarioId) {
            throw new GraphQLError(
            'No podés cambiar tu propio rol.',
            { extensions: { code: 'FORBIDDEN' } }
            );
        }

        const rolBD = rol.toLowerCase() as RolBD;

        const usuarioActualizado = await usuariosService.actualizar(
            usuarioId,
            { rol: rolBD }
        );

        if (!usuarioActualizado) {
            throw new GraphQLError('No se encontró el usuario.', {
            extensions: { code: 'NOT_FOUND' },
            });
        }

        return mapearUsuario(usuarioActualizado);
        },
    },
    };
