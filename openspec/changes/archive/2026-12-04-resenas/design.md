# Diseño técnico

## Contexto

El esquema GraphQL ya declara las operaciones relacionadas con las reseñas. Sin embargo, todavía falta implementar sus resolvers e integrarlos con el servicio de comentarios existente.

El proyecto utiliza TypeScript, Apollo Server 4, PostgreSQL y Zod. El contexto GraphQL proporciona información sobre la sesión y el usuario autenticado.

Para los requisitos funcionales, consultar `specs/resenas/spec.md`.

## Objetivos y fuera de alcance

**Objetivos:**
- Reutilizar el servicio de comentarios existente para consultar y crear reseñas.
- Mantener los resolvers simples, delegando la lógica de negocio en la capa de servicios.
- Validar los datos de entrada antes de crear una reseña.
- Verificar la autenticación antes de permitir la creación.
- Garantizar que el frontend muestre el contenido de las reseñas como texto y no como HTML ejecutable.
- Mantener la compatibilidad con el esquema GraphQL existente.

**Fuera de alcance:**
- Modificar el modelo de datos de comentarios.
- Reestructurar el sistema de autenticación.
- Modificar las funcionalidades de otros integrantes.
- Agregar dependencias externas sin necesidad.

## Decisiones técnicas

### Integración con servicios existentes

Se reutilizará `src/services/comentarios.service.ts` para consultar y crear reseñas.

Los resolvers se ubicarán en la carpeta `src/graphql/resolvers/` y se integrarán desde el índice de resolvers existente.

**Alternativa descartada:** implementar consultas SQL directamente dentro de los resolvers, porque duplicaría lógica y mezclaría responsabilidades.

### Autenticación

La operación de consulta pública no requerirá autenticación.

La operación de creación utilizará el usuario disponible en el contexto GraphQL. Si no existe una sesión autenticada, se rechazará la operación.

**Alternativa descartada:** confiar en que el frontend oculte el formulario a usuarios no autenticados, porque la autorización debe verificarse en el servidor.

### Validación de datos

Se validará el texto de la reseña con un mínimo de 1 y un máximo de 500 caracteres, y el puntaje como un entero entre 1 y 5.

Se utilizará Zod para mantener las validaciones consistentes con el resto del proyecto.

### Protección contra XSS

El texto original se almacenará sin ejecutar ni interpretar contenido HTML.

En el frontend se utilizará una forma segura de insertar el contenido como texto, evitando mecanismos que interpreten HTML proporcionado por usuarios.

**Alternativa descartada:** modificar o eliminar etiquetas directamente en la base de datos, porque el almacenamiento debe conservar el contenido original.

### Pruebas

Se implementarán pruebas para los criterios de aceptación definidos en `specs/resenas/spec.md`.

Se seguirá el enfoque TDD: primero se escribirán las pruebas y se comprobará que fallen; después se implementará la funcionalidad hasta conseguir que pasen.

## Riesgos y compensaciones

- **Riesgo:** que los resolvers permitan crear reseñas sin sesión.  
  **Mitigación:** comprobar la autenticación en el servidor y probar explícitamente el rechazo de usuarios no autenticados.

- **Riesgo:** que una reseña contenga código HTML o JavaScript malicioso.  
  **Mitigación:** mostrar el contenido como texto y agregar pruebas de XSS.

- **Riesgo:** duplicar lógica de acceso a datos.  
  **Mitigación:** reutilizar el servicio de comentarios existente.

- **Riesgo:** afectar funcionalidades de otros integrantes al modificar resolvers compartidos.  
  **Mitigación:** realizar cambios acotados e integrar los resolvers respetando la estructura existente.