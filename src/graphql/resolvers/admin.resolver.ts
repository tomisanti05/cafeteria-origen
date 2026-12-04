
    import { GraphQLError } from 'graphql'; 
    import { lookup } from 'node:dns/promises';

    import type { Resolvers } from '../generated/types';
    import { exigirAdmin } from '../autorizacion';
    import * as usuariosService from '../../services/usuarios.service';
    import * as reportesService from '../../services/reportes.service';
    import type { Rol as RolBD } from '../../tipos';
    import { mapearUsuario } from '../mapeadores';
    import { ErrorValidacion } from '../../validacion';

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
        
        facturacion: async (_parent, _args, contexto) => {
        exigirAdmin(contexto);
        const resultado = await reportesService.facturacion();

        return {
            facturado: Number(resultado.facturado),
            pedidos: Number(resultado.pedidos),
        };
        },

        ticketPromedio: async (_parent, _args, contexto) => {
        exigirAdmin(contexto);
        const resultado = await reportesService.ticketPromedio();

        return {
            promedio: Number(resultado.promedio),
        };
        },

        masVendido: async (_parent, _args, contexto) => {
        exigirAdmin(contexto);
        const resultado = await reportesService.masVendido();

        if (!resultado) return null;

        return {
            ...resultado,
            id: String(resultado.id),
            unidades: Number(resultado.unidades),
        };
        },

        ventasPorVariedad: async (_parent, { variedad }, contexto) => {
        exigirAdmin(contexto);

        try {
            const resultados = await reportesService.ventasPorVariedad(variedad);

            return resultados.map((venta) => ({
                ...venta,
                unidades: Number(venta.unidades),
                total: Number(venta.total),
            }));
        } catch (err) {
            if (err instanceof ErrorValidacion) {
                throw new GraphQLError(err.message, {
                    extensions: { code: 'BAD_USER_INPUT' },
                });
            }
            throw err;
        }
        },

        cantidadVendidaPorTipo: async (_parent, _args, contexto) => {
        exigirAdmin(contexto);
        const resultado = await reportesService.cantidadVendidaPorTipo();

        return Object.entries(resultado).map(([tipo, cantidad]) => ({
            tipo,
            cantidad: Number(cantidad),
        }));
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
