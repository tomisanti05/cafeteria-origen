import { GraphQLError } from 'graphql';

import * as usuariosService from '../../services/usuarios.service';
import { crearSesion, destruirSesion, limpiarCookieSesion } from '../../middleware/sesion';
import type { ContextoGraphQL } from '../contexto';
import type { Resolvers } from '../generated/types';
import { esquemaCredenciales } from '../esquemas';
import { mapearUsuario } from '../mapeadores';
import {
  consumirIntentoLogin,
  reiniciarIntentosLogin,
} from '../limite-login';

const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.';

function claveLogin(contexto: ContextoGraphQL, usuario: string): string {
  const ip = contexto.req.ip || contexto.req.socket.remoteAddress || 'sin-ip';
  return `${ip}:${usuario.trim().toLowerCase()}`;
}

export const sesionResolvers: Pick<Resolvers, 'Query' | 'Mutation'> = {
  Query: {
    yo: (_parent, _args, contexto) => {
      if (!contexto.usuario) return null;
      return mapearUsuario(contexto.usuario);
    },
  },

  Mutation: {
    login: async (_parent, args, contexto) => {
      const validado = esquemaCredenciales.safeParse(args);
      if (!validado.success) {
        throw new GraphQLError('Las credenciales no son válidas.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const { usuario, contrasena } = validado.data;
      const clave = claveLogin(contexto, usuario);
      const intento = consumirIntentoLogin(clave);

      if (!intento.permitido) {
        throw new GraphQLError('Demasiados intentos de inicio de sesión.', {
          extensions: {
            code: 'TOO_MANY_REQUESTS',
            retryAfter: intento.retryAfterSegundos,
          },
        });
      }

      const encontrado = await usuariosService.autenticar(usuario, contrasena);
      if (!encontrado) {
        throw new GraphQLError(MENSAJE_CREDENCIALES, {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      reiniciarIntentosLogin(clave);
      crearSesion(contexto.req, contexto.res, {
        id: encontrado.id,
        username: encontrado.username,
        rol: encontrado.rol,
        nombre: encontrado.nombre,
      });

      return mapearUsuario(encontrado);
    },

    logout: (_parent, _args, contexto) => {
      destruirSesion(contexto.req);
      limpiarCookieSesion(contexto.res);
      return true;
    },
  },
};
