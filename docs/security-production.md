# Seguridad y salida a producción · Cultura Platform

Evaluación local del 17 de diciembre de 2026. El estado de la máquina local no acredita la configuración de la futura plataforma HTTPS. El despliegue público queda condicionado a las verificaciones del final de este informe.

## Activos y límites de confianza

El navegador recibe HTML, React Server Components, el mapa y archivos. Solo el servidor decide el acceso a sesiones, cuentas, contenido y objetos. La aplicación toma la identidad de NextAuth y consulta la cuenta actual en PostgreSQL. El formulario y la barra de navegación no constituyen controles de autorización. Los administradores tienen acceso global y el único ADMIN no puede degradarse ni eliminarse por la API.

El navegador envía JSON a la API y el binario directamente a RustFS mediante una autorización temporal. La API vuelve a validar tamaño, tipo, decodificación, propiedad y referencias. PostgreSQL conserva el catálogo, los favoritos, las referencias y el historial. Redis mantiene presupuestos de solicitudes y resultados geográficos. El proceso de instalación tiene privilegios distintos de los procesos de ejecución. Controlar el daemon de Docker equivale a controlar sus secretos y datos.

Geoapify recibe consultas geográficas del servidor. El navegador consulta el servicio del mapa y revela al proveedor su IP y el área visible. Revisar finalidad, retención, disponibilidad y contratos antes de abrir el servicio. Las respuestas de terceros son datos externos. No exponer la clave del geocodificador al navegador.

## Inventario de rutas

Los sufijos de API corresponden a `/api/v1`, salvo NextAuth. Se enumeran métodos implementados explícitamente. Next.js puede resolver HEAD y OPTIONS.

Las escrituras con cuerpo en v1 requieren application/json. El proxy limita las solicitudes declaradas a 1 MiB y rechaza las transferencias fragmentadas sin longitud. El PUT de imágenes va directamente a RustFS. Los clientes que editan eventos deben omitir campos de lugar y estado administrativo. El registro público válido devuelve HTTP 201 y la misma confirmación aunque el correo ya exista.

| Ruta                                | Métodos            | Condición                                                                                |
| ----------------------------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| /api/auth/[...nextauth]             | GET, POST          | NextAuth, CSRF, sesión, callback y salida                                                |
| /auth/register                      | POST               | Público, cuenta USER, respuesta uniforme                                                 |
| /cities                             | GET                | Público, región validada                                                                 |
| /locations, /locations/search       | GET                | Consulta pública acotada, cuota compartida                                               |
| /locations/reverse                  | GET                | Coordenadas validadas, cuota propia                                                      |
| /events, /places                    | GET, POST          | Catálogo publicado y paginado, alta de CREATOR o ADMIN                                   |
| /events/[id], /places/[id]          | GET, PATCH, DELETE | Lectura pública de publicados, escritura por titular CREATOR o ADMIN, retirada protegida |
| /places/covers                      | GET                | CREATOR propio o ADMIN global                                                            |
| /favorites                          | GET, POST, DELETE  | Titular de la sesión, identificador y tipo validados                                     |
| /users/me                           | GET, PATCH         | Cuenta propia y avatar de su propiedad                                                   |
| /users/me/password                  | POST               | Sesión de cambio obligatorio                                                             |
| /admin/categories                   | GET, POST          | ADMIN                                                                                    |
| /admin/categories/[id]              | PATCH, DELETE      | ADMIN y bloqueo de categorías en uso                                                     |
| /admin/users                        | GET, PATCH, DELETE | ADMIN, versión y restricciones del administrador único                                   |
| /admin/users/password               | POST               | ADMIN, restablecimiento temporal de otra cuenta                                          |
| /admin/media                        | GET                | CREATOR propio o ADMIN global                                                            |
| /admin/media/[id]                   | GET, PATCH, DELETE | Referencias autorizadas, texto alternativo y eliminación protegida                       |
| /uploads/presign, /uploads/complete | POST               | Propietario de la sesión, USER limitado al avatar                                        |
| /uploads/object                     | GET                | Propietario, ADMIN o referencia pública vigente. Miniaturas privadas                     |

En Dashboard, perfil y favoritos requieren sesión. Gestión de eventos, lugares, sus formularios y biblioteca exigen gestor de contenido. Usuarios y categorías exigen ADMIN. Las páginas administrativas se apoyan en `lib/auth/guards.ts`. Servicios y repositorios vuelven a comprobar autoría y transiciones. Las rutas privadas emplean 401 sin sesión válida y 403 ante permisos insuficientes. Los objetos inaccesibles pueden responder 404 para proteger la privacidad.

## Registro de riesgos

Marco de clasificación tomado de [OWASP Top 10 2025](https://owasp.org/Top10/2025/) y [OWASP API Security 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/). La prioridad expresa urgencia antes del despliegue. Probabilidad e impacto se estiman antes de aplicar controles. No representan incidentes observados.

| Prioridad | Impacto / probabilidad | Marco                 | Evidencia, control y estado                                                                                                                                                                             |
| --------- | ---------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0        | Alto / media           | A03, API8             | RustFS rc.6 de Compose está dentro de un intervalo publicado de versiones afectadas. Validar actualización estable antes de exponer S3.                                                                 |
| P0        | Alto / alta            | A02, A04, API8        | HTTP local, sin terminación TLS ni red de producción verificable. Aplicación limitada a loopback. Pendiente perímetro de producción.                                                                    |
| P1        | Alto / media           | A01, API1, API3, API5 | Los esquemas toleraban propiedades inesperadas aunque se descartaban. Se restringieron los cuerpos y se preservaron los controles de rol, propiedad y retirada. No se demostró escalada.                |
| P1        | Alto / media           | A07, API2, API6       | Registro diferenciaba duplicados y faltaba presupuesto específico de login. Respuesta pública uniforme, Argon2id y límites por identidad de red y cuenta.                                               |
| P1        | Alto / media           | A06, API4             | Redis sin autenticación ni restricción de comandos, expiración en dos pasos y expulsión de contadores activos del fallback. ACL, transacción y cierre a nuevas claves al saturarse.                     |
| P1        | Alto / media           | A05, API3             | JSON de editor sin límites estructurales suficientes. Lista explícita de nodos, atributos y esquemas de enlace. React renderiza texto. JSON-LD escapa el carácter de apertura de etiquetas.             |
| P1        | Alto / media           | A02, API8             | Faltaban CSP y cabeceras de navegador. Nonce por respuesta, bloqueo de marcos, validación de origen y JSON en escrituras.                                                                               |
| P1        | Alto / baja            | A01, API1             | Los validadores privados de caché podían conservar copias del propietario. Se usa no-store para accesos privilegiados y solo se revalida un original público después de comprobar autorización.         |
| P1        | Alto / media           | A09, A10              | Posibles detalles internos en logs. Se eliminaron mensajes arbitrarios de excepciones en API y multimedia. Faltan centralización, alertas y auditoría independiente del administrador de base de datos. |
| P1        | Alto / media           | A03, A08, API9        | semver de desarrollo en versiones afectadas. Corrección en lockfile. Pendiente inventario CVE de imágenes por digest y firma de artefactos.                                                             |
| P2        | Medio / baja           | API7, API10           | Origen del geocodificador configurado en servidor y búsqueda acotada. Restringir salida de red, revisar redirecciones y caducidad de respuestas externas.                                               |

## Controles de operación

- El JWT tiene 12 horas de vigencia renovable. Se comprueba la versión de contraseña y se vuelve a leer el rol. No hay revocación global independiente por dispositivo tras logout. La cookie de sesión se elimina en el navegador. Una copia separada de un JWT válido puede seguir vigente hasta expiración o revocación por contraseña.
- Usar un único secreto independiente por entorno. NextAuth toma NEXTAUTH_SECRET si está configurado y en su defecto AUTH_SECRET. Configurar AUTH_URL y NEXTAUTH_URL con el mismo origen HTTPS. Verificar cookie Secure, HttpOnly, SameSite=Lax, ruta raíz y ausencia de dominio compartido. Mantener CSRF nativo de NextAuth. Las escrituras JSON de la API rechazan origen ajeno y contexto cross-site. Los clientes de servidor sin Origin siguen requiriendo autorización.
- El límite por minuto es de 120 intentos de acceso por red y 20 por cuenta, 300 solicitudes administrativas y 900 del resto de API v1 por red. Registro admite 5 por hora, geocodificación 30 búsquedas y 20 consultas inversas por minuto, altas de eventos o lugares 20 por hora por actor y firmas 30 por hora por actor. Ajustar con métricas. Con TRUSTED_PROXY_COUNT=0 la identidad de red es compartida y se ignoran las cabeceras de dirección. No aumentar sin comprobar que solo los proxies declarados alcanzan app y reemplazan las cabeceras entrantes. Una cabecera incompleta o inválida cae en la identidad compartida.
- Redis mantiene contadores mediante MULTI, INCR, EXPIRE NX, TTL y EXEC. Al faltar Redis el proceso limita a 5000 claves y rechaza claves nuevas si no queda capacidad. Durante la recuperación suma los intentos locales vigentes. El estado local no se comparte entre réplicas ni sobrevive a reinicios. Ver [infraestructura](security-infra.md).
- La CSP permite estilos en línea por MUI y los componentes interactivos. Los scripts de producción requieren nonce o confianza transitiva de Next.js. Configurar únicamente los orígenes efectivos de mapas y S3. Comprobar políticas también en pantallas de error y en la caché del proxy. Impedir que una CDN almacene HTML autenticado o reutilice nonces.
- AuditLog registra transiciones de publicación y cambios administrativos de cuenta. Runtime puede insertar, pero no editar ni borrar. El rol de migraciones y el superusuario siguen siendo de confianza. Los fallos de compensación multimedia incluyen identificador y fase en logs. Conservar evidencia, detener tareas de limpieza, ejecutar `node scripts/media-report.mjs` y contrastar fila, referencias y copia privada. Si hay una compensación fallida, verificar el contenido de la copia y recuperar el objeto antes de liberar el estado. No borrar por prefijo ni liberar una fila sin verificar el objeto. Para una operación interrumpida, reintentar desde el detalle pasado el período de gracia si sigue sin referencias. Ver [ciclo de vida](media-lifecycle.md).

## Condiciones de salida

1. Verificar procedencia, digest, SBOM y avisos vigentes de todas las imágenes, incluidos bootstrap, BusyBox y el cliente de inicialización. Probar el cambio de RustFS con respaldo recuperable, verificando IAM, escritura condicional, lectura, listados, compatibilidad de datos y reversión. Consultar [aviso de RustFS](https://github.com/rustfs/rustfs/security/advisories/GHSA-cg33-pxfp-qcj3) y [versión estable](https://github.com/rustfs/rustfs/releases/tag/1.0.7).
2. Aprovisionar dominio y certificados, renovar automáticamente, redirigir HTTP a HTTPS, verificar HSTS y cookies Secure, bloquear acceso directo a app, separar redes y despublicar PostgreSQL, Redis y consolas. Comprobar CORS en el endpoint S3 final y denegación desde orígenes no autorizados.
3. Generar secretos de producción fuera de Git y de las imágenes. Excluir cuentas de prueba, variables E2E y permisos de inicialización. Aplicar rotación, acceso privilegiado auditado y autenticación reforzada para ADMIN.
4. Limitar CPU, memoria, procesos, conexiones, almacenamiento, tamaños de cuerpo y tiempos de espera en el perímetro. Controlar también tráfico sin Content-Length. Vigilar cuotas, latencia, 401/403/429/5xx, errores del fallback, Redis, disco, vencimientos y compensaciones fallidas.
5. Definir RPO y RTO, cifrar respaldos, guardar copias separadas de PostgreSQL y objetos, probar la restauración conjunta y contrastar inventario y permisos. Practicar recuperación y reversión antes de abrir tráfico.
6. Asignar responsable y frecuencia para parches, escaneo de imágenes, revisión de privilegios, alertas y respuesta a incidentes. Repetir las regresiones y validar los controles desde el perímetro real.
