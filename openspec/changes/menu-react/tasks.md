## Tareas

- [x] 1.1 Crear `frontend/` (Vite + React + Vitest + Testing Library + MSW 2) con `package.json`, `tsconfig` strict y setup de tests (`src/setupTests.ts` con `server.listen/resetHandlers/close`) (rojo: sin componentes, todos los tests fallan).
- [x] 1.2 Escribir `src/mocks/handlers.ts` con `graphql.query('Menu')`, `graphql.mutation('EnviarPedido')` y `graphql.query('SeguirPedido')` replicando el contrato real (HTTP 200 con `errors[].extensions.code`) (rojo).
- [x] 1.3 Escribir `src/api/contratos.test.ts` con los Zod por operación cubriendo `CA-8` (respuesta fuera de contrato rechazada) (rojo).
- [x] 1.4 Escribir `src/services/graphql.test.ts` del cliente cubriendo `CA-8` (HTTP 200 con `errors[]` se reporta como error; respuesta fuera de contrato reportada como error de la app) (rojo).
- [x] 1.5 Escribir `src/components/Menu.test.tsx` cubriendo `CA-1` (menú renderiza productos y precios del servidor) (rojo).
- [x] 1.6 Escribir `src/components/ConfirmarPedido.test.tsx` cubriendo `CA-2` (envío válido crea el pedido y vacía el carrito), `CA-3` (`BAD_USER_INPUT` conserva el carrito) y `CA-6` (`TOO_MANY_REQUESTS` conserva el carrito) (rojo).
- [x] 1.7 Escribir `src/components/SeguimientoPedido.test.tsx` cubriendo `CA-4` (seguimiento muestra estado y total) y `CA-5` (`NOT_FOUND` muestra el mensaje sin perder la pantalla) (rojo).
- [x] 1.8 Escribir la segunda parte de `src/components/Menu.test.tsx` cubriendo `CA-7` (ningún componente usa `innerHTML` ni `dangerouslySetInnerHTML`; los mensajes se renderizan como texto) (rojo).
- [x] 1.9 Correr la suite nueva y registrar la evidencia del rojo (`npm test` en `frontend/`: las 5 suites fallan por imports de módulos inexistentes).
- [x] 2.1 Implementar `services/graphql.ts`, `api/operaciones.ts` y `api/contratos.ts` hasta poner en verde los tests del cliente y de contratos (`CA-8`).
- [x] 2.2 Implementar `App.tsx`, `SelectorCafe`, `Pasteleria`, `Carrito`, `ConfirmarPedido` y `SeguimientoPedido` consumiendo las operaciones con nombre hasta poner en verde `CA-1`..`CA-7`.
- [x] 2.3 Verificar `npm run typecheck` en `frontend/` (TS strict, sin `any`).
- [x] 3.1 Correr en la raíz, sin regresión: `docker compose exec app npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`.
- [x] 3.2 Documentar en `README.md` cómo correr el menú React (dev con proxy de Vite a `/graphql`; el build de producción se genera con `npm run build` en `frontend/dist/`, sin cambios en el servidor).
