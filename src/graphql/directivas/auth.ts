    import {
    defaultFieldResolver,
    GraphQLError,
    isObjectType,
    valueFromASTUntyped,
    type GraphQLSchema,
    } from 'graphql';

    import type { ContextoGraphQL } from '../contexto';

    export function aplicarDirectivaAuth(schema: GraphQLSchema): GraphQLSchema {
    const tipos = Object.values(schema.getTypeMap());

    for (const tipo of tipos) {
        if (!isObjectType(tipo) || tipo.name.startsWith('__')) {
        continue;
        }

        const campos = tipo.getFields();

        for (const campo of Object.values(campos)) {
        const directiva = campo.astNode?.directives?.find(
            (directiva) => directiva.name.value === 'auth'
        );

        if (!directiva) {
            continue;
        }

        const argumentoRol = directiva.arguments?.find(
            (argumento) => argumento.name.value === 'rol'
        );

        const rolRequerido = argumentoRol
            ? valueFromASTUntyped(argumentoRol.value)
            : null;

        const resolverOriginal = campo.resolve ?? defaultFieldResolver;

        campo.resolve = async (source, args, contexto, info) => {
            const usuarioContexto = contexto as ContextoGraphQL;

            if (!usuarioContexto.usuario) {
            throw new GraphQLError('Necesitás iniciar sesión.', {
                extensions: { code: 'UNAUTHENTICATED' },
            });
            }

            if (
            rolRequerido &&
            usuarioContexto.usuario.rol.toUpperCase() !== rolRequerido
            ) {
            throw new GraphQLError('No tenés permisos para acceder.', {
                extensions: { code: 'FORBIDDEN' },
            });
            }

            return resolverOriginal(source, args, contexto, info);
        };
        }
    }

    return schema;
    }