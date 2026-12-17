#!/bin/sh
set -eu

# Compose builds the runtime URL from this value. Reject reserved URL characters.
case "$REDIS_PASSWORD" in
  ''|*[!a-zA-Z0-9_-]*) echo "Invalid Redis password format." >&2; exit 1 ;;
esac
if [ "${#REDIS_PASSWORD}" -lt 32 ]; then
  echo "Redis requires at least 32 password characters." >&2
  exit 1
fi

# Only the hash goes to Redis via stdin. The official entrypoint drops root.
digest=$(printf '%s' "$REDIS_PASSWORD" | sha256sum)
unset REDIS_PASSWORD
exec docker-entrypoint.sh redis-server - --appendonly yes --maxmemory-policy noeviction <<EOF
user default reset on #${digest%% *} +ping +client|setinfo +multi +exec (~rate-limit:* +incr +expire +ttl) (~geoapify:* +get +set +del)
EOF
