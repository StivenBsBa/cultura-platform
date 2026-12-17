# Auditoría para reset de migraciones

Reglas SQL manuales encontradas e incorporadas en la migración única `init`:

- `CREATE EXTENSION IF NOT EXISTS postgis` antes de crear `Place.location` como
  `geography(Point,4326)`.
- Índice espacial `Place_location_gist` mediante `USING GIST ("location")`.
- Índice parcial único `User_single_admin_role_idx` para permitir una sola fila con
  `role = 'ADMIN'`.

Las relaciones y sus reglas `CASCADE`, `RESTRICT` y `SET NULL` están expresadas en
`schema.prisma` y se crean en la migración inicial.

Las migraciones posteriores aditivas que completan el esquema actual son:

- `20260923000000_event_occurrence_lookup`: índice compuesto para consultas y ordenamiento de
  ocurrencias por evento y fecha de inicio.
- `20261213000000_media_deletion_guard`: agrega el estado de eliminación de `MediaAsset`, su
  `CHECK` constraint, el índice asociado y funciones/triggers para impedir referencias concurrentes
  a archivos que están siendo eliminados.
- `20261216000000_direct_publication`: reemplaza los enums a los tres roles definitivos (`USER`,
  `CREATOR`, `ADMIN`) y los tres estados de contenido (`DRAFT`, `PUBLISHED`, `ARCHIVED`), e
  incorpora `withdrawnByAdmin` con su restricción `CHECK` en `Event` y `Place`.

Estos objetos se mantienen en sus migraciones aditivas históricas y no deben omitirse al reconstruir
una base.
