# Cultura Platform

Documentación principal de la plataforma cultural: eventos (presenciales, virtuales e híbridos), lugares culturales con geolocalización PostGIS, categorías, favoritos, buscadores dinámicos con autocompletado, publicación directa y contenido enriquecido.

## Arquitectura

La aplicación sigue una separación por capas sobre Next.js App Router (output `standalone` en Docker):

- `app/`: rutas públicas (`(public)/`), autenticación (`(auth)/`), páginas legales y panel privado (`dashboard/`).
- `app/api/v1/`: Route Handlers REST con validación Zod, verificación de sesión/rol y manejo uniforme de errores (`lib/api/`).
- `components/`: componentes de interfaz reutilizables (`ui/`, `public/`, `admin/`, `dashboard/`, `maps/`, `editor/`, `profile/`), incluyendo `SmartSearchBar`, `ActiveFiltersBar`, `PlaceMap`, `LocationPicker` y `DetailActions`.
- `lib/services/` y `lib/repositories/`: lógica de negocio, publicación directa, búsqueda multi-término, caché/rate limiting en Redis y acceso a PostgreSQL/PostGIS mediante Prisma.
- `lib/storage/`: cliente S3 compatible con RustFS, URLs firmadas, validación binaria y miniaturas WebP con `sharp`.
- `prisma/`: esquema consolidado (`schema.prisma`) y migración inicial limpia (`migrations/20261217120000_init`), sin datos demo.

## Requisitos

- Git, Docker Engine con Docker Compose.
- Node.js 22.12+ de la serie 22 o Node.js 24 LTS y npm 10+. La imagen Docker usa Node 24.
- No hay `.nvmrc`; con nvm active una versión compatible antes de instalar.

## Instalación desde cero

```bash
git clone <URL_DEL_REPOSITORIO>
cd cultura-platform
npm ci
cp .env.example .env
```

Sustituya todos los secretos de ejemplo con valores independientes. Use `RUNTIME_PW` en `DATABASE_URL` y `MIGRATOR_PW` en `MIGRATION_DATABASE_URL`. Genere cada secreto con

```bash
openssl rand -hex 32
```

Para desarrollo desde host:

```bash
docker compose up -d --wait postgres redis rustfs
docker compose run --rm rustfs-bucket-init
docker compose run --rm --build bootstrap
npm run db:generate
npm run dev
```

Para desarrollo local desde host, abre http://localhost:3000. Para ejecutar todo con Docker y acceder a la app pública, usa http://localhost:3000:

```bash
docker compose up -d --build
docker compose ps
```

El servicio `bootstrap` aplica únicamente migraciones y permisos de mínimo privilegio, sin insertar datos de prueba ni crear usuarios automáticamente. La aplicación arranca con la base de datos vacía lista para configurar el catálogo real.

### Aprovisionamiento manual del primer administrador

Una vez inicializada la base de datos, crea el único `ADMIN` inicial mediante el operador manual:

```bash
# Mediante Docker Compose (recomendado)
docker compose run --rm -it bootstrap node scripts/create-admin.mjs

# O desde el host WSL (requiere MIGRATION_DATABASE_URL con cultura_migrator)
npm run admin:create
```

El script solicita nombre, correo y contraseña de forma interactiva (con entrada oculta y validación de contraseña fuerte), solo funciona si aún no existe un `ADMIN`, no permite elevar cuentas existentes y registra `CREATE_INITIAL_ADMIN` en `AuditLog`. Una vez creado el administrador, queda deshabilitado automáticamente.

### Verificar que todo responda y funcione

Después de levantar el entorno (`docker compose up -d --build --wait`), comprueba cada capa con estos comandos:

```bash
# 1. Servicios Docker saludables (app, postgres, redis, rustfs)
docker compose ps

# 2. PostgreSQL + PostGIS y migración inicial sincronizada
npx prisma migrate status
docker compose exec -T postgres psql -U cultura_runtime -d cultura_platform -c "SELECT PostGIS_Version();"

# 3. Redis autenticado respondiendo PONG
docker compose exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli ping'

# 4. RustFS respondiendo healthcheck y consistencia PostgreSQL ↔ RustFS
curl -fsS http://localhost:9000/health && echo "RustFS OK"
node scripts/media-report.mjs

# 5. Next.js respondiendo HTTP 200 en rutas públicas y autenticación
for r in / /eventos /lugares /categorias /login /registro /robots.txt /sitemap.xml; do
  printf "%-14s -> HTTP %s\n" "$r" "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:3000${r}")"
done

# 6. Suites automatizadas (unitarias, integración y concurrencia multimedia)
npm run test
node scripts/test-e2e-local.mjs --concurrency
```

Si los 4 servicios figuran como `healthy`, `prisma migrate status` indica `Database schema is up to date!`, todas las rutas responden `HTTP 200` y puedes iniciar sesión en `http://localhost:3000/login` con el `ADMIN` aprovisionado, la instalación está lista para operar.

## Variables de entorno

Copie `.env.example`; no suba `.env`.

| Variable                          | Obligatoria           | Uso                                                                | Usuario                                                     |
| --------------------------------- | --------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------- |
| `POSTGRES_USER`                   | Compose               | Usuario inicial/admin del clúster, no de la aplicación             | `cultura`                                                   |
| `POSTGRES_PASSWORD`               | Compose               | Contraseña del usuario inicial del clúster                         | Secreto generado                                            |
| `POSTGRES_DB`                     | Compose               | Base local de PostgreSQL                                           | `cultura_platform`                                          |
| `MIGRATOR_PW`                     | Compose               | Contraseña del rol local de migraciones                            | Secreto generado                                            |
| `RUNTIME_PW`                      | Compose               | Contraseña del rol local de la aplicación                          | Secreto generado                                            |
| `DATABASE_URL`                    | Next.js en WSL        | Conexión runtime                                                   | `cultura_runtime`                                           |
| `MIGRATION_DATABASE_URL`          | Prisma CLI en WSL     | Migraciones, provisión de ADMIN y Prisma Studio                    | `cultura_migrator`                                          |
| `EXTERNAL_RUNTIME_DATABASE_URL`   | No                    | Override externo runtime para Compose                              | `cultura_runtime`                                           |
| `EXTERNAL_MIGRATION_DATABASE_URL` | No                    | Override externo migrator para Compose                             | `cultura_migrator`                                          |
| `AUTH_SECRET`                     | Sí                    | Secreto Auth.js                                                    | `openssl rand -hex 32`                                      |
| `NEXTAUTH_SECRET`                 | No                    | Alternativa con prioridad sobre `AUTH_SECRET`                      | secreto compatible                                          |
| `AUTH_URL`                        | Recomendado           | URL usada por layout, sitemap y robots                             | `http://localhost:3000`                                     |
| `NEXTAUTH_URL`                    | Sí                    | URL canónica de callbacks de NextAuth.js v4                        | igual a `AUTH_URL`                                          |
| `REDIS_PASSWORD`                  | Sí                    | Contraseña independiente de Redis, al menos 32 caracteres URL-safe | `openssl rand -hex 32`                                      |
| `REDIS_URL`                       | Recomendado           | Caché y rate limits (degradable si no responde)                    | `redis://default:REEMPLAZAR@localhost:6379`                 |
| `TRUSTED_PROXY_COUNT`             | No                    | Proxies inversos confiables delante de Next.js (`0` en local)      | `0`                                                         |
| `S3_ENDPOINT`                     | Sí para uploads       | Endpoint servidor → RustFS                                         | host: `http://localhost:9000`; Docker: `http://rustfs:9000` |
| `S3_PUBLIC_ENDPOINT`              | Sí para URLs firmadas | Endpoint visible para navegador                                    | `http://localhost:9000`                                     |
| `S3_REGION`                       | Sí                    | Región S3                                                          | `us-east-1`                                                 |
| `S3_BUCKET`                       | Sí                    | Bucket de media                                                    | `cultura-media`                                             |
| `S3_ACCESS_KEY_ID`                | Sí                    | Access key administrativa de RustFS                                | valor aleatorio                                             |
| `S3_SECRET_ACCESS_KEY`            | Sí                    | Secret key administrativa de RustFS                                | valor aleatorio                                             |
| `S3_RUNTIME_ACCESS_KEY_ID`        | Sí                    | Access key limitada de la app                                      | valor aleatorio                                             |
| `S3_RUNTIME_SECRET_ACCESS_KEY`    | Sí                    | Secret key limitada de la app                                      | valor aleatorio                                             |
| `RUSTFS_CORS_ALLOWED_ORIGINS`     | Compose               | Orígenes para PUT directo                                          | `http://localhost:3000`                                     |
| `RUSTFS_DATA_DIR`                 | Compose               | Directorio host para RustFS                                        | `/srv/cultura-platform/rustfs`                              |
| `GEOAPIFY_API_KEY`                | Opcional              | Direcciones, POI y reverse geocoding                               | key Geoapify                                                |
| `GEOAPIFY_BASE_URL`               | No                    | Base Geoapify                                                      | `https://api.geoapify.com`                                  |
| `NEXT_PUBLIC_MAP_STYLE_URL`       | No                    | Estilo MapLibre (predeterminado OpenFreeMap Liberty)               | `https://tiles.openfreemap.org/styles/liberty`              |
| `NODE_ENV`                        | Docker                | Entorno Node                                                       | `development` / `production`                                |
| `NEXT_DIST_DIR`                   | No                    | Directorio de build Next.js                                        | sólo si se cambia                                           |

`cultura` se reserva para la inicialización y mantenimiento administrativo de PostgreSQL/PostGIS. Next.js usa exclusivamente `cultura_runtime`; Prisma CLI, el seed y el servicio `bootstrap` usan exclusivamente `cultura_migrator`. `EXTERNAL_RUNTIME_DATABASE_URL` y `EXTERNAL_MIGRATION_DATABASE_URL` son independientes y deben apuntar a la misma base lógica; sus nombres de usuario se validan antes de iniciar la app o ejecutar migraciones. No se admite un override compartido.

`POSTGRES_DB` configura la base local de Compose; para PostgreSQL externo, la base se especifica en cada URL. `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY` son credenciales administrativas de RustFS; Compose entrega a Next.js únicamente `S3_RUNTIME_ACCESS_KEY_ID` y `S3_RUNTIME_SECRET_ACCESS_KEY`.

### Ejecución desde WSL

Copie `.env.example` a `.env` y sustituya cada marcador con secretos aleatorios distintos (por ejemplo, `openssl rand -hex 32`). Use contraseñas URL-safe para `MIGRATOR_PW` y `RUNTIME_PW` locales; en URLs externas, codifique caracteres reservados y use la contraseña correspondiente al rol.

```env
POSTGRES_USER="cultura"
POSTGRES_PASSWORD="SECRETO_ADMINISTRATIVO"
POSTGRES_DB="cultura_platform"
MIGRATOR_PW="SECRETO_MIGRATOR"
RUNTIME_PW="SECRETO_RUNTIME"
DATABASE_URL="postgresql://cultura_runtime:SECRETO_RUNTIME@localhost:5432/cultura_platform?schema=public"
MIGRATION_DATABASE_URL="postgresql://cultura_migrator:SECRETO_MIGRATOR@localhost:5432/cultura_platform?schema=public"
AUTH_SECRET="GENERA_UN_SECRETO_LARGO"
AUTH_URL="http://localhost:3000"
NEXTAUTH_URL="http://localhost:3000"
REDIS_PASSWORD="REEMPLAZAR"
REDIS_URL="redis://default:REEMPLAZAR@localhost:6379"
S3_ENDPOINT="http://localhost:9000"
S3_PUBLIC_ENDPOINT="http://localhost:9000"
S3_REGION="us-east-1"
S3_BUCKET="cultura-media"
S3_ACCESS_KEY_ID="RUSTFS_ADMIN_ACCESS_KEY"
S3_SECRET_ACCESS_KEY="RUSTFS_ADMIN_SECRET_KEY"
S3_RUNTIME_ACCESS_KEY_ID="RUSTFS_RUNTIME_ACCESS_KEY"
S3_RUNTIME_SECRET_ACCESS_KEY="RUSTFS_RUNTIME_SECRET_KEY"
RUSTFS_CORS_ALLOWED_ORIGINS="http://localhost:3000"
RUSTFS_DATA_DIR="/srv/cultura-platform/rustfs"
GEOAPIFY_API_KEY=""
GEOAPIFY_BASE_URL="https://api.geoapify.com"
NEXT_PUBLIC_MAP_STYLE_URL="https://tiles.openfreemap.org/styles/liberty"
NODE_ENV="development"
```

Desarrollo desde WSL usa `localhost` y `DATABASE_URL` con `cultura_runtime`. Los comandos Prisma usan `MIGRATION_DATABASE_URL` con `cultura_migrator`. Dentro de Compose, `app` recibe solo `DATABASE_URL` runtime y `bootstrap` recibe solo `MIGRATION_DATABASE_URL`; `EXTERNAL_MIGRATION_DATABASE_URL` se transmite únicamente a bootstrap para verificar el destino. Las migraciones y los grants se ejecutan usando la misma URL migrator, y cualquier error detiene el arranque.

Para PostgreSQL externo en Compose, configure ambas URLs externas por separado y apúntelas a la misma base. La app valida que su URL use `cultura_runtime`; Prisma y bootstrap validan `cultura_migrator`. No incluya credenciales administrativas. Bootstrap aplica únicamente migraciones y permisos, sin insertar datos demo. No se publica el puerto local de PostgreSQL en interfaces externas.

### Secretos y Geoapify

- PostgreSQL en WSL: `DATABASE_URL` debe usar `cultura_runtime`; Prisma CLI y seed deben usar `MIGRATION_DATABASE_URL` con `cultura_migrator`. No uses `cultura` para conexiones de aplicación.
- RustFS: `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY` inician RustFS. La app firma uploads con las credenciales `S3_RUNTIME_*`. Genere valores con `openssl rand -hex 24`. El bucket predeterminado es `cultura-media`.
- Geoapify: cree cuenta, proyecto y API key; copie la key a `GEOAPIFY_API_KEY`. Nunca use `NEXT_PUBLIC_`: sólo se usa en backend.

Docker entrega `GEOAPIFY_API_KEY` y `GEOAPIFY_BASE_URL` al contenedor `app`. Aplique cambios de entorno con `docker compose up -d app`.

## Docker

Servicios: `app` (3000), `postgres`, `redis`, `rustfs` y `bootstrap`.

```bash
docker compose up -d postgres redis rustfs
docker compose up -d
docker compose build
docker compose build --no-cache
docker compose ps
docker compose logs -f app
docker compose logs -f postgres
docker compose logs -f redis
docker compose logs -f rustfs
docker compose down
```

PostgreSQL 18 con PostGIS 3.7 monta el volumen `postgres18_data` en `/var/lib/postgresql`. El volumen anterior `postgres_data` de PostgreSQL 17 se conserva y no se monta. Si existe, se puede localizar con `docker volume ls`. Redis usa el volumen `redis_data`. RustFS usa el bind mount configurado por `RUSTFS_DATA_DIR` hacia `/data`.

> **Destructivo:** `docker compose down -v --remove-orphans` elimina named volumes de PostgreSQL y Redis. No borra automáticamente el bind mount de RustFS; respáldelo antes de borrarlo manualmente.

Genera `REDIS_PASSWORD` con `openssl rand -hex 32` y copia el mismo valor en `REDIS_URL` para WSL. Consulta [permisos y operación](docs/security-infra.md).

PostgreSQL y Redis publican sus puertos en loopback y participan en las redes `backend` y `public`. RustFS expone API en `127.0.0.1:9000`; la consola usa el puerto interno 9001 y no se publica. Next standalone corre como usuario `cultura` (UID 10001), con healthcheck y reinicio automático.

## PostgreSQL y Prisma

PostgreSQL incluye PostGIS. `Place.location` es `geography(Point,4326)`, con índice GiST; proximidad usa `ST_DWithin` y `ST_Distance`.

```bash
npm run db:generate
npx prisma migrate deploy
npx prisma migrate status
npm run db:migrate
npm run db:studio
npm run admin:create
```

Los comandos Prisma usan `MIGRATION_DATABASE_URL` y el rol `cultura_migrator`; `npm run db:migrate` aplica migraciones existentes (`migrate deploy`) sin crear una shadow database. La migración inicial `20261217120000_init` crea exclusivamente la estructura (sin `INSERT` de datos demo), asume PostGIS instalado previamente por `docker/postgres-init.sql` (rol `cultura`) y no debe modificarse tras la consolidación: cualquier cambio futuro del esquema debe agregarse en una nueva migración incremental. El bootstrap ejecuta migraciones y luego grants en el mismo destino. Los datos de prueba locales se mantienen fuera del repositorio en `.local/` (ignorado por Git y Docker).

Si una instalación persistente anterior todavía tiene tablas y tipos de la aplicación propiedad de `cultura`, compruebe su ownership antes de actualizar el esquema. Antes de ejecutar migraciones nuevas, transfiera esos objetos con `docker/postgres-transfer-app-ownership.sql`, conectado como el rol administrativo del clúster. La instalación actual ya tiene los objetos de la aplicación bajo `cultura_migrator` y no requiere ese paso.

## Geolocalización

Flujo: `LocationAutocomplete` → `/api/v1/locations/search` → Zod → `LocationService` → resultados locales + `GeoapifyService` → Geoapify. También: `/api/v1/locations/reverse` y `/api/v1/cities?regionId=`.

- Autocomplete: mínimo tres caracteres, debounce 300 ms, cancelación y límite de resultados.
- Ciudades y Places `PUBLISHED` locales aparecen antes que direcciones/POI. City/Region son autoritativos PostgreSQL; Geoapify no crea Places.
- Geoapify usa autocomplete, forward y reverse, restringido a Colombia; la key no llega al navegador.
- Redis cachea autocomplete 10 min y reverse 24 h; rutas con rate limit IP. Si Geoapify falla, siguen resultados locales.
- Home filtra City por `cityId`; dirección/POI o ubicación abre resultados cercanos. Radios 5, 10, 25, 50 km, mediante PostGIS y sólo Places `PUBLISHED`.
- MapLibre usa `NEXT_PUBLIC_MAP_STYLE_URL` (por defecto `https://tiles.openfreemap.org/styles/liberty`, estilo vectorial abierto de OpenFreeMap cargado desde el navegador del cliente); `PlaceMap` difiere la carga con `IntersectionObserver` y permite clic/arrastre de marcador en edición. Reverse sólo propone dirección vacía, no sobrescribe texto manual. Si WebGL o OpenFreeMap no están disponibles, la interfaz degrada a un panel informativo con coordenadas y enlace externo a OpenStreetMap. Para entornos sin acceso externo a tiles, configure `NEXT_PUBLIC_MAP_STYLE_URL` con un estilo compatible (por ejemplo, PMTiles autoalojado).

## Imágenes y RustFS

Flujo: archivo → `/api/v1/uploads/presign` → PUT directo a RustFS → `/api/v1/uploads/complete` → `MediaAsset` → metadata en PostgreSQL y archivo físico en RustFS.

PostgreSQL no guarda binarios ni base64. `MediaAsset` contiene `url`, `objectKey`, `alt`, `mimeType`, `size`, `width`, `height`, `provider`, `ownerId` y fecha. `Event.coverMediaId`, `Place.coverMediaId` y la galería `PlaceGalleryMedia` (hasta 12 fotos por lugar) apuntan a `MediaAsset`.

Tiptap guarda JSON estructurado: `mediaId` → MediaAsset → objectKey → RustFS. No guarde base64 ni URLs firmadas expirables; editor, preview y página pública usan esa referencia.

**Avatares — estado actual:** `User.image` guarda URL; no existe `avatarMediaId`. El perfil recibe la URL del uploader y la detección de uso compara `User.image` con `MediaAsset.url`.

Se aceptan JPG/JPEG, PNG y WebP hasta 5 MB. Se valida MIME, extensión, magic bytes/firma y dimensiones válidas mediante `sharp` (declarada explícitamente en `package.json`), que también genera las miniaturas WebP de la biblioteca.

### RustFS GUI y endpoints

La API local es `http://localhost:9000`. La consola está en puerto interno 9001, no publicada al host. Use credenciales S3 configuradas. `S3_ENDPOINT` es servidor → RustFS (`http://rustfs:9000` dentro Docker); `S3_PUBLIC_ENDPOINT` es navegador → RustFS. No use `rustfs:9000` como endpoint público.

## Permisos, comandos y soporte

El registro público en `/registro` solicita únicamente los campos esenciales (nombre, correo y contraseña) e incluye un bloque opcional desplegable para completar organización, ciudad, teléfono, sitio web y biografía desde el alta; crea cuentas `USER`. Todos los roles (`USER`, `CREATOR` y `ADMIN`) pueden completar o editar su perfil y subir su avatar en `/dashboard/perfil`. Solo el único `ADMIN` (aprovisionado manualmente vía `scripts/create-admin.mjs`) asigna `CREATOR` y gestiona otras cuentas en `/dashboard/gestion/usuarios`. Cada creador gestiona sus propios eventos, lugares e imágenes; administración gestiona todo el catálogo.

Los eventos admiten modalidades `IN_PERSON` (requiere lugar físico), `VIRTUAL` (sin lugar físico obligatorio) y `HYBRID` (lugar físico + acceso virtual), con soporte para enlace de transmisión privado (`virtualUrlPrivate`, oculto a visitantes anónimos y JSON-LD) y ocurrencias reprogramadas (`isRescheduled`). Los lugares incluyen dirección, coordenadas PostGIS, contacto (`phone`, `email`), sitio web, redes sociales independientes, horarios por día (`schedule`), accesibilidad, servicios y galería fotográfica.

Los eventos y lugares se crean como borradores (`DRAFT`) o se publican directamente (`PUBLISHED`). El autor puede archivar (`ARCHIVED`) y republicar. Cuando ADMIN retira una publicación ajena, `withdrawnByAdmin` mantiene el archivo bloqueado para publicación hasta que ADMIN lo habilite. Los listados públicos solo muestran `PUBLISHED`. El editor envía `If-Match` con la fecha `updatedAt` entre comillas para detectar versiones obsoletas.

| Comando                                          | Función                               |
| ------------------------------------------------ | ------------------------------------- |
| `npm run dev`                                    | Desarrollo Next.js                    |
| `npm run build` / `npm run start`                | Build y producción                    |
| `npm run typecheck` / `npm run lint`             | TypeScript y ESLint                   |
| `npm run format` / `npm run format:check`        | Formatea / comprueba Prettier         |
| `npm run test`                                   | Unit e integration consecutivos       |
| `npm run test:unit` / `npm run test:integration` | Suites Vitest                         |
| `npm run test:coverage`                          | Cobertura Vitest (unit + integration) |
| `npm run test:e2e`                               | Playwright; inicia dev si hace falta  |
| `npm run db:generate`, `db:migrate`, `db:studio` | Prisma                                |
| `npm run admin:create`                           | Provisión manual del primer ADMIN     |
| `npm run docker:up` / `npm run docker:down`      | Compose                               |

### Playwright en Ubuntu WSL

Compruebe la versión y los navegadores instalados antes de instalar nada:

```bash
npx playwright --version
npx playwright install --list
```

Si falta el navegador, instale solo el navegador necesario con `npx playwright install chromium`. En distribuciones Linux compatibles, Playwright instala sus dependencias de sistema con `sudo npx playwright install-deps chromium`; evite `--with-deps` si el navegador ya está disponible, porque también instala binarios de navegador. Consulte [la guía oficial de browsers](https://playwright.dev/docs/browsers).

Ubuntu 26.04 puede no estar reconocido por la versión fijada en el proyecto. En ese caso, revise las bibliotecas faltantes del Chromium headless con `ldd` y use los paquetes de Ubuntu correspondientes. Para Playwright 1.58.2 en Ubuntu 26.04:

```bash
sudo apt-get install -y --no-install-recommends libnspr4 libnss3 libasound2t64
```

Ejecute los specs multimedia con el stack principal en `localhost:3000`:

```bash
node scripts/test-e2e-local.mjs tests/e2e/account-flow.spec.ts tests/e2e/publication.spec.ts
```

Para correr la suite completa, omita las rutas:

```bash
node scripts/test-e2e-local.mjs
```

El runner crea y elimina fixtures identificables en PostgreSQL y RustFS. Los specs que requieren credenciales `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` se omiten cuando no están configuradas. La configuración escribe resultados, traces y `.last-run.json` en `/tmp/cultura-platform-playwright`. El directorio ignorado `test-results/` no es el `outputDir` activo; compruebe la propiedad del directorio de resultados configurado si aparece `EACCES`. Corrija solo ese directorio, por ejemplo con `sudo chown -R "$(id -un):$(id -gn)" /tmp/cultura-platform-playwright`. No ejecute Playwright con `sudo`.

La prueba de concurrencia usa `tests/security/requirements.txt` y el mismo stack principal. El runner genera la ciudad temporal. Si ya existe un ADMIN local se requieren `E2E_ADMIN_EMAIL` y `E2E_ADMIN_PASSWORD`. Si el puesto está libre, el runner crea y limpia una cuenta temporal.

### Troubleshooting y seguridad

- Prisma no conecta: revise `DATABASE_URL`, PostgreSQL y host correcto (`localhost` host, `postgres` Docker).
- Redis usa `127.0.0.1:6379`. Si el puerto está ocupado, revise el proceso que lo está usando.
- Migraciones: compruebe `MIGRATION_DATABASE_URL` (rol `cultura_migrator`); bootstrap aborta si la migración o los grants fallan.
- Presigned URL: navegador requiere `S3_PUBLIC_ENDPOINT`, no `rustfs:9000`; confirme CORS y API 9000.
- Geoapify externo requiere una `GEOAPIFY_API_KEY` válida en el entorno del servidor.
- Tiptap: complete upload y use `mediaId`.
- Permisos `.next`/tests: trate sólo artefactos generados; Docker UID 10001 y Playwright `/tmp`.

Nunca publique `.env`, keys ni secretos; rote filtraciones. Mantenga PostgreSQL/Redis privados. Producción requiere HTTPS para Auth/S3, reverse proxy RustFS si uploads remotos y backups con `pg_dump` y del directorio RustFS.

### Administración de usuarios y pruebas locales

El directorio de Usuarios muestra las demás cuentas. El ADMIN edita su propio perfil en Mi perfil. El buscador acepta nombres sin tildes y trata los signos de los correos como caracteres literales. La URL conserva búsqueda, rol, orden y página. No hay alta administrativa ni estado de activación. El alta pública crea cuentas USER.

Para pasar de CREATOR a USER hay que confirmar la pérdida de gestión (`confirmDemotion: true` en el PATCH). Eventos, lugares e imágenes conservan propietario y visibilidad. La sesión consulta los permisos vigentes en el servidor. La interfaz vuelve a consultar la sesión cada 30 segundos. Un restablecimiento de contraseña revoca sesiones y exige cambiarla al ingresar.

La eliminación se bloquea si hay publicaciones, borradores, lugares, imágenes, avatar o historial como responsable en AuditLog. Los favoritos personales se eliminan según las relaciones existentes al borrar la cuenta. Las operaciones administrativas registran actor, cuenta, acción, fecha, campos afectados y cambios de rol. Se excluyen secretos y valores de contacto. Edición, eliminación y restablecimiento admiten `If-Match` con el valor de `updatedAt` entre comillas.

Si ya existe ADMIN, configure `E2E_ADMIN_EMAIL` y `E2E_ADMIN_PASSWORD` únicamente en el entorno local o en el archivo ignorado `.env` con permisos 600. Deben coincidir con la cuenta local. Editar el archivo no cambia la contraseña de PostgreSQL. El runner nunca rota credenciales existentes. Si no hay ADMIN ni variables, crea uno temporal y lo elimina al terminar. Para exigir acceso administrativo use lo siguiente en WSL.

```bash
E2E_REQUIRE_ADMIN=1 node scripts/test-e2e-local.mjs tests/e2e/users.spec.ts
```

El runner identifica cada lote con un UUID. Maneja SIGINT, SIGHUP y SIGTERM durante las pruebas y ejecuta la limpieza en finally. Si el proceso recibe SIGKILL o se apaga WSL, verifique el identificador del lote antes de retirar exclusivamente sus fixtures. Ejecute los lotes en serie para que no compartan el directorio de resultados a la vez.

## Backups, restauración y mantenimiento

Antes de actualizaciones o cambios en infraestructura, respalda PostgreSQL y el directorio de datos de RustFS:

```bash
# Respaldo lógico de PostgreSQL (formato custom comprimido)
docker compose exec -T postgres pg_dump -U cultura -d cultura_platform -Fc > backup_cultura_$(date +%Y%m%d_%H%M%S).dump

# Respaldo de objetos multimedia (ajustar según RUSTFS_DATA_DIR)
tar -czf backup_rustfs_$(date +%Y%m%d_%H%M%S).tar.gz -C /srv/cultura-platform rustfs
```

Para restaurar en una base limpia:

1. Inicializa PostGIS y roles con `docker/postgres-init.sql` y `docker/postgres-security-roles.sql`.
2. Restaura el volcado con `docker compose exec -T postgres pg_restore -U cultura -d cultura_platform --no-owner --role=cultura_migrator < backup.dump`.
3. Reaplica grants con `docker compose run --rm --no-deps bootstrap`.
4. Restaura `RUSTFS_DATA_DIR` conservando propiedad `10001:10001` y ejecuta `docker compose run --rm rustfs-bucket-init`.
5. Verifica consistencia entre PostgreSQL y RustFS:

```bash
npx prisma migrate status
node scripts/media-report.mjs
docker compose ps
```

### Operación rutinaria

- `node scripts/media-report.mjs`: comprueba integridad 1:1 entre `MediaAsset` y objetos en RustFS (`missing`, `sizeMismatch`, `unregistered`, `stale`, `brokenContent`, `brokenAvatars`).
- `docker compose ps` y `docker compose logs -f app`: monitoreo de salud y trazas de runtime.
- `node scripts/test-e2e-local.mjs` y `node scripts/test-e2e-local.mjs --concurrency`: regresión funcional y concurrencia multimedia antes de liberar cambios.

## Verificación de seguridad

Consulta el [modelo de amenazas e inventario](docs/security-production.md) y los [permisos de infraestructura](docs/security-infra.md) antes de desplegar. Mantén `TRUSTED_PROXY_COUNT=0` en local. El registro devuelve una confirmación uniforme y no inicia sesión automáticamente. El límite de cinco intentos de registro por hora se comparte en local, incluidas las ejecuciones E2E. Evita eliminar contadores de seguridad para repetir pruebas.
