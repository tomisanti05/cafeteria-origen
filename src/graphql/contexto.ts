import type { Request, Response } from 'express';
import type { ExpressContextFunctionArgument } from '@apollo/server/express4';

import { obtenerSesion } from '../middleware/sesion';
import { crearLoaders, type Loaders } from './loaders';
import type { Sesion, UsuarioSesion } from '../tipos';

export interface ContextoGraphQL {
    req: Request;
    res: Response;
    usuario: UsuarioSesion | null;
    sesion: Sesion | null;
    loaders?: Loaders;
    }

    export async function crearContexto({
    req,
    res,
    }: ExpressContextFunctionArgument): Promise<ContextoGraphQL> {
    const sesion = obtenerSesion(req);
    return {
        req,
        res,
        usuario: sesion ? sesion.usuario : null,
        sesion,
        loaders: crearLoaders(),
    };
}
