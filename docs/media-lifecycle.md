# Ciclo de vida de MediaAsset

- La subida presignada crea primero un objeto bajo `*/<ownerId>/unattached/*`. Solo después de
  `POST /api/v1/uploads/complete` existe una fila `MediaAsset`; el objeto sin completar no es
  accesible por la aplicación.
- No configure una regla de ciclo de vida solo por prefijo: un objeto registrado puede conservar
  `unattached` en su key y esa regla podría borrarlo. La limpieza debe ser una tarea programada
  administrativa que liste el bucket, compare cada key con `MediaAsset.objectKey` y borre solo
  las que no tengan fila después de 24 horas. Antes de activarla debe ejecutarse en modo informe.
- Un `MediaAsset` registrado se conserva aunque se quite de un evento, lugar o contenido. Así
  puede revisarse y borrarse explícitamente desde Media. La eliminación comprueba avatar,
  portadas y referencias Tiptap antes de borrar el objeto en RustFS y la fila en PostgreSQL.
- La eliminación de usuarios queda bloqueada si todavía poseen `MediaAsset`; primero deben
  eliminarse o reasignarse sus archivos. Esto evita objetos huérfanos por cascada.

## Biblioteca y comprobación local

La biblioteca pagina en PostgreSQL de 16 en 16. Busca por descripción y por nombre almacenado
(UUID con extensión). El modelo no guarda el nombre original. Las fechas se interpretan en
hora de Bogotá. Una portada y una inserción en el cuerpo de la misma publicación cuentan como
dos usos. Varias inserciones en un mismo cuerpo cuentan como un uso. El detalle agrupa por
publicación y solo identifica publicaciones que el actor puede gestionar y avatares autorizados.

El PUT firmado dura cinco minutos. Envía el tipo y el tamaño exactos y la cabecera
`If-None-Match: *`. Ante pérdida de la respuesta de registro, repite `complete` con la misma
clave. Las miniaturas WebP y la validación de firmas/dimensiones se ejecutan con `sharp`,
declarada explícitamente como dependencia de producción en `package.json`. No se debe omitir su
paquete nativo opcional. La lectura y las miniaturas usan autorización por solicitud, cabecera
`X-Content-Type-Options: nosniff` y `private, no-store` para propietario y ADMIN. Las miniaturas se
reservan a esos actores. El original que se sirve por una referencia publicada usa
`private, no-cache` y `Vary: Cookie`. Antes de cada respuesta 304 se comprueba nuevamente
la publicación, la retirada administrativa y el estado del recurso.

Con los servicios principales activos y sin pruebas de escritura simultáneas, ejecuta
`node scripts/media-report.mjs` desde la raíz en WSL. Usa el PostgreSQL del Compose local y
el puerto 9000 de RustFS con las credenciales administrativas locales de inventario. El proceso
solo lee y devuelve cantidades e identificadores de registros inconsistentes. No concede
permisos de listado al runtime. Comprueba el inventario de nuevo si hay escrituras simultáneas.
Un objeto sin fila puede ser una carga reciente. Antes de intervenir, confirma su antigüedad,
propietario y finalidad. Revisa las copias de eliminación junto al estado de su fila y los logs.
Una eliminación interrumpida se puede reintentar desde el detalle pasado un minuto.
