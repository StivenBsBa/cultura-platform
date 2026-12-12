<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Trabajo en Cultura Platform

Responde en español y conserva identificadores, comandos y términos técnicos en su idioma original. Busca por símbolo o ruta y limita el cambio a los archivos necesarios. Usa los tests más cercanos al comportamiento modificado. No ejecutes operaciones destructivas sobre bases de datos ni hagas commit, push, merge, rebase o reset sin autorización explícita.

- Catálogo público, autenticación y dashboard viven en `app/`. La API usa `app/api/v1/`. Ambos pueden compartir servicios en `lib/services/`. Los repositorios acceden a Prisma y PostgreSQL.
- Antes de seguir referencias, identifica si la tarea afecta publicación, permisos, almacenamiento de media o despliegue. Abre solo el procedimiento pertinente en `.agents/skills/`.
- Perfiles reutilizables: [mapa de flujo](docs/agents/mapa-flujo.md), [revisión de cambios](docs/agents/revisor-cambios.md) y [revisión de infraestructura](docs/agents/revisor-infraestructura.md). La configuración de Codex en `.codex/agents/` apunta a estos perfiles.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
