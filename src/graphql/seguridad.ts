import { GraphQLError, Kind, type ASTNode, type FragmentDefinitionNode, type SelectionNode, type ValidationContext, type ValidationRule } from "graphql";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

export const LIMITE_MAXIMO_LISTA = 50;
export const COSTO_MAXIMO = 300;
export const MAX_OPERACIONES_BATCH = 5;
export const LIMITE_ALIAS = 10;
const FACTOR_LISTA_POR_DEFECTO = 5;

const CAMPOS_LISTA = new Set(["productos", "pedidos", "items", "usuarios", "resenas", "reportePorOrigen"]);
const CAMPOS_OBJETO = new Set(["producto", "mesa", "variedad"]);

const esquemaLimiteLista = z.number().int().min(1).max(LIMITE_MAXIMO_LISTA).nullable().optional();

export function validarLimiteLista(limit: unknown): number {
  const parsed = esquemaLimiteLista.safeParse(limit);
  if (!parsed.success) {
    throw new GraphQLError(`El parámetro limit debe ser un entero entre 1 y ${LIMITE_MAXIMO_LISTA}.`, {
      extensions: { code: "BAD_USER_INPUT" },
    });
  }
  return parsed.data ?? LIMITE_MAXIMO_LISTA;
}

function extraerLimiteArgumento(node: ASTNode): number | null {
  if (node.kind !== Kind.FIELD || !node.arguments) return null;
  const argLimit = node.arguments.find((a) => a.name.value === "limit");
  if (!argLimit || argLimit.value.kind !== Kind.INT) return null;
  const valor = Number(argLimit.value.value);
  return Number.isInteger(valor) ? valor : null;
}

function calcularCostoSelecciones(
  selecciones: readonly SelectionNode[] | undefined,
  fragmentos: Record<string, FragmentDefinitionNode>,
  multiplicador: number
): number {
  if (!selecciones || selecciones.length === 0) return 0;
  let total = 0;
  for (const sel of selecciones) {
    if (sel.kind === Kind.FIELD) {
      if (sel.name.value.startsWith("__")) continue;
      const esLista = CAMPOS_LISTA.has(sel.name.value);
      const esObjeto = CAMPOS_OBJETO.has(sel.name.value);
      const pesoBase = esLista ? 3 : esObjeto ? 2 : 1;
      total += pesoBase * multiplicador;
      if (sel.selectionSet) {
        const limitArg = extraerLimiteArgumento(sel);
        const factorHijo = esLista ? multiplicador * (limitArg ?? FACTOR_LISTA_POR_DEFECTO) : multiplicador;
        total += calcularCostoSelecciones(sel.selectionSet.selections, fragmentos, factorHijo);
      }
    } else if (sel.kind === Kind.INLINE_FRAGMENT) {
      total += calcularCostoSelecciones(sel.selectionSet.selections, fragmentos, multiplicador);
    } else if (sel.kind === Kind.FRAGMENT_SPREAD) {
      const frag = fragmentos[sel.name.value];
      if (frag) total += calcularCostoSelecciones(frag.selectionSet.selections, fragmentos, multiplicador);
    }
  }
  return total;
}

export function reglaCostoMaximo(maxCosto: number = COSTO_MAXIMO): ValidationRule {
  return (context: ValidationContext) => ({
    Document(doc) {
      const fragmentos: Record<string, FragmentDefinitionNode> = {};
      for (const def of doc.definitions) {
        if (def.kind === Kind.FRAGMENT_DEFINITION) fragmentos[def.name.value] = def;
      }
      for (const def of doc.definitions) {
        if (def.kind === Kind.OPERATION_DEFINITION) {
          const costo = calcularCostoSelecciones(def.selectionSet.selections, fragmentos, 1);
          if (costo > maxCosto) {
            context.reportError(new GraphQLError(`La consulta excede el costo máximo permitido (${costo} > ${maxCosto}).`, {
              extensions: { code: "BAD_USER_INPUT" },
            }));
          }
        }
      }
    },
  });
}

function contarAliasSelecciones(
  selecciones: readonly SelectionNode[] | undefined,
  fragmentos: Record<string, FragmentDefinitionNode>,
  visitando: Set<string>
): number {
  if (!selecciones || selecciones.length === 0) return 0;

  let total = 0;

  for (const seleccion of selecciones) {
    if (seleccion.kind === Kind.FIELD) {
      total += seleccion.alias ? 1 : 0;
      total += contarAliasSelecciones(seleccion.selectionSet?.selections, fragmentos, visitando);
    } else if (seleccion.kind === Kind.INLINE_FRAGMENT) {
      total += contarAliasSelecciones(seleccion.selectionSet.selections, fragmentos, visitando);
    } else if (seleccion.kind === Kind.FRAGMENT_SPREAD) {
      const nombre = seleccion.name.value;
      const fragmento = fragmentos[nombre];

      if (fragmento && !visitando.has(nombre)) {
        const siguiente = new Set(visitando);
        siguiente.add(nombre);
        total += contarAliasSelecciones(
          fragmento.selectionSet.selections,
          fragmentos,
          siguiente
        );
      }
    }
  }

  return total;
}

export function reglaAliasMaximo(maxAlias: number = LIMITE_ALIAS): ValidationRule {
  return (context) => ({
    Document(doc) {
      const fragmentos: Record<string, FragmentDefinitionNode> = {};

      for (const def of doc.definitions) {
        if (def.kind === Kind.FRAGMENT_DEFINITION) {
          fragmentos[def.name.value] = def;
        }
      }

      for (const def of doc.definitions) {
        if (def.kind !== Kind.OPERATION_DEFINITION) continue;

        const total = contarAliasSelecciones(
          def.selectionSet.selections,
          fragmentos,
          new Set()
        );

        if (total > maxAlias) {
          context.reportError(
            new GraphQLError(
              `La operación excede el máximo de ${maxAlias} alias permitidos (${total} > ${maxAlias}).`,
              { extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }
            )
          );
        }
      }
    },
  });
}

export function middlewareLimiteBatching(req: Request, res: Response, next: NextFunction): void {
  if (Array.isArray(req.body) && (req.body.length === 0 || req.body.length > MAX_OPERACIONES_BATCH)) {
    res.status(400).json({
      errors: [{ message: `El lote GraphQL debe contener entre 1 y ${MAX_OPERACIONES_BATCH} operaciones.`, extensions: { code: "BAD_USER_INPUT" } }],
    });
    return;
  }
  next();
}

export const PROFUNDIDAD_MAXIMA = 6;

export function reglaProfundidadMaxima(
  maxProfundidad: number = PROFUNDIDAD_MAXIMA
): ValidationRule {
  return (context) => ({
    Document(doc) {
      const fragmentos: Record<string, FragmentDefinitionNode> = {};

      for (const def of doc.definitions) {
        if (def.kind === Kind.FRAGMENT_DEFINITION) {
          fragmentos[def.name.value] = def;
        }
      }

      function calcularProfundidad(
        selecciones: readonly SelectionNode[],
        visitando: Set<string>
      ): number {
        let maximo = 0;

        for (const seleccion of selecciones) {
          if (seleccion.kind === Kind.FIELD) {
            const profundidad = 1 + (
              seleccion.selectionSet
                ? calcularProfundidad(
                    seleccion.selectionSet.selections,
                    visitando
                  )
                : 0
            );

            maximo = Math.max(maximo, profundidad);
          } else if (seleccion.kind === Kind.INLINE_FRAGMENT) {
            maximo = Math.max(
              maximo,
              calcularProfundidad(seleccion.selectionSet.selections, visitando)
            );
          } else if (seleccion.kind === Kind.FRAGMENT_SPREAD) {
            const nombre = seleccion.name.value;
            const fragmento = fragmentos[nombre];

            if (fragmento && !visitando.has(nombre)) {
              const siguiente = new Set(visitando);
              siguiente.add(nombre);

              maximo = Math.max(
                maximo,
                calcularProfundidad(
                  fragmento.selectionSet.selections,
                  siguiente
                )
              );
            }
          }
        }

        return maximo;
      }

      for (const def of doc.definitions) {
        if (def.kind === Kind.OPERATION_DEFINITION) {
          const profundidad = calcularProfundidad(
            def.selectionSet.selections,
            new Set()
          );

          if (profundidad > maxProfundidad) {
            context.reportError(
              new GraphQLError(
                `La consulta excede la profundidad máxima permitida (${profundidad} > ${maxProfundidad}).`,
                { extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }
              )
            );
          }
        }
      }
    },
  });
}
