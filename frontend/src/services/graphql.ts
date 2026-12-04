/**
 * Cliente único del menú React hacia POST /graphql.
 *
 * Mismo orden de chequeos que `src/public/js/graphql.js` del sitio
 * vanilla del TP Final:
 *   1. `errors[]` se revisa ANTES que el status HTTP (el servidor
 *      responde 200 con `errors[].extensions.code`).
 *   2. status HTTP distinto de 2xx.
 *   3. shape `{ data }`.
 */

/** Valores de la operación: viajan en el body, nunca interpolados. */
export type Variables = Record<string, unknown>

/** Error del servidor GraphQL: `message` apto para mostrar y `extensions.code`. */
export class ErrorGraphQL extends Error {
  readonly code: string | undefined

  constructor(mensaje: string, code: string | undefined) {
    super(mensaje)
    this.name = 'ErrorGraphQL'
    this.code = code
  }
}

interface ErrorGraphQLRespuesta {
  message: string
  extensions?: { code?: string }
}

interface CuerpoGraphQL {
  errors?: ErrorGraphQLRespuesta[]
  data?: unknown
}

function esCuerpoGraphQL(valor: unknown): valor is CuerpoGraphQL {
  return typeof valor === 'object' && valor !== null
}

export async function consultarGraphQL<
  TDatos extends Record<string, unknown> = Record<string, unknown>,
>(operacion: string, variables?: Variables): Promise<TDatos> {
  // URL absoluta contra el mismo origen: en el navegador es relativa al
  // host del menú y en jsdom resuelve a http://localhost:3000/graphql
  // (donde intercepta MSW).
  const url = new URL('/graphql', window.location.origin).toString()

  let respuesta: Response
  try {
    respuesta = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(variables ? { query: operacion, variables } : { query: operacion }),
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }

  let cuerpo: unknown
  try {
    cuerpo = await respuesta.json()
  } catch {
    throw new Error('La respuesta del servidor no es JSON válido.')
  }

  if (!esCuerpoGraphQL(cuerpo)) {
    throw new Error('La respuesta del servidor es inválida.')
  }

  // 1. errors[] manda aunque el HTTP sea 200.
  const errores = cuerpo.errors ?? []
  if (errores.length > 0) {
    const primero = errores[0]
    throw new ErrorGraphQL(primero.message, primero.extensions?.code)
  }

  // 2. Status HTTP.
  if (!respuesta.ok) {
    throw new Error(`Error HTTP ${respuesta.status}`)
  }

  // 3. Shape { data }.
  if (cuerpo.data === undefined) {
    throw new Error('La respuesta del servidor no contiene datos.')
  }

  return cuerpo.data as TDatos
}
