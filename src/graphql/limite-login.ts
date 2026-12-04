const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

interface Registro {
  intentos: number;
  reiniciaEn: number;
}

const registros = new Map<string, Registro>();

export const MAX_INTENTOS_LOGIN = MAX_INTENTOS;
export const VENTANA_LOGIN_MS = VENTANA_MS;

export interface ResultadoIntentoLogin {
  permitido: boolean;
  retryAfterSegundos: number;
}

/**
 * Cuenta cada intento de login por IP + usuario. Al superar el máximo,
 * bloquea hasta que termine la ventana.
 */
export function consumirIntentoLogin(clave: string): ResultadoIntentoLogin {
  const ahora = Date.now();
  const registro = registros.get(clave);

  if (!registro || ahora >= registro.reiniciaEn) {
    registros.set(clave, { intentos: 1, reiniciaEn: ahora + VENTANA_MS });
    return { permitido: true, retryAfterSegundos: 0 };
  }

  registro.intentos += 1;

  if (registro.intentos > MAX_INTENTOS) {
    return {
      permitido: false,
      retryAfterSegundos: Math.max(1, Math.ceil((registro.reiniciaEn - ahora) / 1000)),
    };
  }

  return { permitido: true, retryAfterSegundos: 0 };
}

export function reiniciarIntentosLogin(clave: string): void {
  registros.delete(clave);
}

export function limpiarIntentosLogin(): void {
  registros.clear();
}
