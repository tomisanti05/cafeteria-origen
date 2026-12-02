# Tareas

## 1. Preparación y pruebas de consulta pública

- [ ] 1.1 Revisar el esquema GraphQL, los resolvers existentes y el servicio de comentarios; verificar que se identificaron las operaciones y estructuras que se deben reutilizar.
- [ ] 1.2 Crear pruebas para `Query.resenas`, verificando que cualquier usuario pueda consultar las reseñas; ejecutar las pruebas y comprobar que fallen antes de implementar.
- [ ] 1.3 Crear pruebas para el caso en que no existan reseñas; verificar que la consulta devuelva una lista vacía.

## 2. Creación autenticada y validaciones

- [ ] 2.1 Crear pruebas para la creación de reseñas por usuarios autenticados; comprobar que fallen antes de implementar.
- [ ] 2.2 Crear pruebas que verifiquen el rechazo de usuarios no autenticados y que no se guarden registros.
- [ ] 2.3 Crear pruebas de validación para texto vacío, texto de más de 500 caracteres, puntajes fuera del rango de 1 a 5 y puntajes no enteros.
- [ ] 2.4 Implementar los resolvers de consulta y creación reutilizando el servicio de comentarios; ejecutar las pruebas y comprobar que pasen.
- [ ] 2.5 Implementar las validaciones de entrada con Zod y verificar todos los casos inválidos.

## 3. Protección contra XSS

- [ ] 3.1 Crear pruebas que verifiquen que el texto de una reseña con HTML o JavaScript se conserva sin ejecutarse; comprobar el comportamiento antes de implementar.
- [ ] 3.2 Adaptar la visualización de reseñas en el frontend para mostrar el contenido como texto; verificar que el código HTML no se interprete.
- [ ] 3.3 Ejecutar las pruebas de seguridad relacionadas con reseñas y comprobar que los casos de XSS estén cubiertos.

## 4. Integración del frontend y verificación

- [ ] 4.1 Migrar el formulario de creación de reseñas para utilizar `Mutation.crearResena`; verificar que una reseña válida se envíe correctamente.
- [ ] 4.2 Migrar el listado de reseñas para utilizar `Query.resenas`; verificar que se muestren las reseñas existentes.
- [ ] 4.3 Verificar los estados de error para usuarios no autenticados y datos inválidos.
- [ ] 4.4 Ejecutar `npm run typecheck` y las pruebas específicas de reseñas; corregir los errores propios de esta funcionalidad.
- [ ] 4.5 Revisar los cambios con `git diff` y comprobar que no se hayan modificado funcionalidades ajenas.

## Workflow follow-up

- Archivar el cambio de OpenSpec cuando la implementación haya sido revisada y aprobada.
- Verificar que la especificación archivada quede disponible en `openspec/specs/resenas/spec.md`.