
    import { GraphQLError } from 'graphql'; 
    import { lookup } from 'node:dns/promises';

    import type { Resolvers, Rol as RolGraphQL } from '../generated/types';
    import { exigirAdmin } from '../autorizacion';
    import * as usuariosService from '../../services/usuarios.service';
    import * as reportesService from '../../services/reportes.service';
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

        reportePorOrigen: async (_parent, { desde, hasta }, contexto) => {
        exigirAdmin(contexto);

        return reportesService.reportePorOrigen(desde, hasta);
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
            probarConexion: async (_parent, { host }, contexto) => {
            exigirAdmin(contexto);

            const HOSTS_PERMITIDOS = ['localhost', '127.0.0.1'];

            if (!HOSTS_PERMITIDOS.includes(host.trim().toLowerCase())) {
                return false;
            }

            try {
                await lookup(host.trim());
                return true;
            } catch {
                return false;
            }
            },
    },
    };
