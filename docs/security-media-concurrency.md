# Estrategia de concurrencia de MediaAsset

## Problema

La comprobacion de referencias y el DELETE de RustFS no son atomicos. Un escritor puede crear una referencia entre ambas acciones. Dos DELETE simultaneos pueden efectuar operaciones duplicadas. Una caida tras el DELETE remoto puede dejar una fila activa sin objeto.

## Decision

Agregar `deletionState` (ACTIVE | DELETING) y `deletionStartedAt` a MediaAsset mediante migracion aditiva. El endpoint bloquea la fila `FOR UPDATE`, comprueba todas las referencias y marca DELETING en una transaccion corta. Luego la confirma, llama a RustFS sin transaccion abierta y finalmente elimina la fila. Triggers de PostgreSQL verifican bajo bloqueo de fila que cada MediaAsset referenciado en User.image, Event/Place.coverMediaId y nodos de imagen de content exista y siga ACTIVE. Esto protege tambien escrituras que no pasan por los servicios TypeScript.

La segunda eliminacion recibe 409 mientras la primera esta en curso. Si una solicitud queda DELETING tras una caida o un resultado remoto ambiguo, nuevas referencias siguen bloqueadas. El administrador puede reintentar despues de 60 segundos; el DELETE remoto es idempotente. Un fallo previo al DELETE libera el estado. Un fallo de PostgreSQL tras DELETE intenta restaurar mediante una copia server-side en RustFS y libera el estado solo si la restauracion se confirma. Si falla, conserva DELETING y registra CRITICAL con mediaId para reconciliacion.

## Implicaciones

No hay Redis lock ni transaccion PostgreSQL abierta durante red. Los triggers agregan una lectura y bloqueo breve por mediaId al crear referencias. La migracion no elimina datos. Los objetos previamente asociados conservan ACTIVE por defecto. La copia server-side no carga el archivo completo en memoria. La key determinista deletion-backups/<mediaId> permite identificarla tras un corte. Se elimina despues de confirmar el borrado en PostgreSQL. Un fallo de limpieza se registra como CRITICAL para reconciliacion manual. Un corte abrupto entre DELETE y eliminacion de la fila puede dejar DELETING sin objeto, recuperable mediante reintento. La restauracion aun puede fallar si RustFS esta indisponible; DELETING impide referencias nuevas hasta reconciliar.

## Pruebas

Forzar ordenes con barreras de transaccion para: doble DELETE, evento/lugar/avatar frente a claim, publicacion con imagen existente, sustitucion concurrente de avatar y referencias multiples. Verificar fila, objeto y codigo HTTP; repetir escenarios. Probar RustFS caido, fallo DB despues de DELETE, reintento y recuperacion. No usar datos previos.

`tests/security/concurrency.py` automatiza doble DELETE, referencias concurrentes en portada y contenido Tiptap de Event/Place, avatar, sustitucion de avatar, publicacion concurrente, visibilidad publica, ownership y referencias multiples. Tambien reintenta claims DELETING vencidos. El runner `scripts/test-e2e-local.mjs --concurrency` crea y elimina cuentas, Country/Region/City y objetos temporales identificables; registra las keys y media IDs para borrar tambien subidas incompletas y copias de respaldo.

`tests/integration/storage-timeout.test.ts` simula endpoint RustFS inaccesible y respuesta sin terminar, comprobando el presupuesto de timeout. `tests/integration/admin-media-deletion.test.ts` verifica que un fallo de almacenamiento previo libera el claim, un resultado remoto ambiguo lo conserva y un fallo de borrado PostgreSQL restaura el objeto y permite reintentar. Esos fallos de PostgreSQL se prueban por inyeccion en el repositorio; no se interrumpe el servicio PostgreSQL principal.

Las pruebas que escriben en PostgreSQL/RustFS requieren el stack principal saludable y se ejecutan con `node scripts/test-e2e-local.mjs --concurrency` desde Ubuntu WSL. No crean servicios Docker aparte. La API mantiene `private, no-store` para medios no publicados y solo permite acceso anonimo cuando una referencia valida pertenece a contenido publicado.
