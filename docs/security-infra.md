# Infraestructura local y condiciones para producción

## Redis

Genera una contraseña independiente aleatoria de al menos 32 caracteres URL-safe
(letras, dígitos, guion o guion bajo). Configura `REDIS_PASSWORD` en el entorno privado.
Compose construye la URL de app. Si ejecutas Node desde WSL, actualiza también
`REDIS_URL` con el usuario `default`, esa contraseña y el puerto local 6379.
Los cambios requieren recrear Redis y app juntos, conservando el volumen.

El script de arranque entrega el hash SHA-256 a Redis por stdin y delega la bajada de
privilegios en el entrypoint oficial. La ACL restringe INCR, EXPIRE y TTL a
`rate-limit:*` y GET, SET y DEL a `geoapify:*`. Autoriza MULTI, EXEC, PING y
CLIENT SETINFO. La cuenta de aplicación carece de comandos administrativos.
Se conserva AOF y se fija `noeviction` para que la presión de memoria no expulse
contadores. Dimensionar y monitorizar RAM, AOF, errores de escritura y duración del
fallback antes de producción. El fallback por proceso no coordina réplicas.

Verificación de solo lectura desde WSL, sin imprimir secretos

```sh
docker compose config --quiet
docker compose exec -T redis sh -c '
  redis-cli ping | grep -q NOAUTH &&
  export REDISCLI_AUTH="$REDIS_PASSWORD" &&
  redis-cli ping | grep -qx PONG &&
  redis-cli CONFIG GET maxmemory-policy | grep -q NOPERM &&
  redis-cli ACL WHOAMI | grep -q NOPERM &&
  redis-cli GET rate-limit:acl-test | grep -q NOPERM &&
  redis-cli TTL rate-limit:acl-test | grep -Eq "^-?[0-9]+$"
'
```

## Límites de confianza

App, PostgreSQL, Redis y RustFS publican en loopback para desarrollo. El puerto 9001
de RustFS queda sin publicar. Los contenedores conectados a las redes compartidas
pueden alcanzar puertos internos. El nombre de una red no garantiza aislamiento.
En producción separar por servicio, retirar los enlaces al host de las bases y
permitir acceso a app exclusivamente desde el proxy HTTPS. Mantener la confianza en
proxies en cero mientras sea posible llegar directamente a app. Publicar solo el
endpoint S3 necesario para PUT firmado con CORS del origen HTTPS autorizado, sin
consola ni API de administración accesibles desde Internet.

El superusuario local mantiene PostGIS. El migrador posee las tablas de aplicación
y requiere CREATE en public. Runtime solo inserta en AuditLog, carece de DDL y de
permisos sobre migraciones. Restringir el acceso al daemon Docker, a los volúmenes,
a las cuentas de instalación y al entorno privado. Los operadores con acceso
al daemon pueden inspeccionar las variables de los contenedores. En producción
gestionar y rotar secretos fuera de la imagen, excluir los de pruebas, separar
credenciales de inicialización, probar recuperación de PostgreSQL y objetos en
conjunto y revisar la retención e integridad de registros administrativos.
