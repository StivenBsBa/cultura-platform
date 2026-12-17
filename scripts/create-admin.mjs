import "dotenv/config";
import crypto from "node:crypto";
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import argon2 from "argon2";
import pg from "pg";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireMigratorUrl(connectionString) {
  if (!connectionString) {
    throw new Error("MIGRATION_DATABASE_URL es obligatoria.");
  }
  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error("MIGRATION_DATABASE_URL debe ser una URL PostgreSQL válida.");
  }
  let role;
  try {
    role = decodeURIComponent(parsed.username);
  } catch {
    throw new Error("MIGRATION_DATABASE_URL tiene un usuario PostgreSQL inválido.");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || role !== "cultura_migrator") {
    throw new Error("MIGRATION_DATABASE_URL debe usar el rol cultura_migrator.");
  }
  return connectionString;
}

export function validateAdminInput({ name, email, password }) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  if (cleanName.length < 2 || cleanName.length > 100) {
    throw new Error("El nombre debe tener entre 2 y 100 caracteres.");
  }
  if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 160) {
    throw new Error("El correo electrónico no es válido.");
  }
  if (rawPassword.length < 12 || rawPassword.length > 128) {
    throw new Error("La contraseña debe tener entre 12 y 128 caracteres.");
  }
  if (
    !/[A-Z]/.test(rawPassword) ||
    !/[a-z]/.test(rawPassword) ||
    !/[0-9]/.test(rawPassword) ||
    !/[^A-Za-z0-9]/.test(rawPassword)
  ) {
    throw new Error(
      "La contraseña debe incluir mayúsculas, minúsculas, números y al menos un símbolo.",
    );
  }

  return { name: cleanName, email: cleanEmail, password: rawPassword };
}

export function hashAdminPassword(password) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}

export async function provisionInitialAdmin(client, input, hashFn = hashAdminPassword) {
  const { name, email, password } = validateAdminInput(input);

  await client.query("BEGIN");
  try {
    await client.query('LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE');

    const existingAdmin = await client.query(
      "SELECT id FROM \"User\" WHERE role = 'ADMIN' LIMIT 1",
    );
    if (existingAdmin.rowCount > 0) {
      throw new Error(
        "Ya existe un administrador registrado. El aprovisionamiento inicial está deshabilitado.",
      );
    }

    const existingEmail = await client.query(
      'SELECT id FROM "User" WHERE lower(email) = lower($1) LIMIT 1',
      [email],
    );
    if (existingEmail.rowCount > 0) {
      throw new Error(
        "Ya existe una cuenta registrada con ese correo. Este script no eleva usuarios existentes.",
      );
    }

    const passwordHash = await hashFn(password);
    const id = "c" + crypto.randomBytes(12).toString("hex");
    const auditId = "c" + crypto.randomBytes(12).toString("hex");

    await client.query(
      `INSERT INTO "User" (
        "id", "name", "email", "passwordHash", "mustChangePassword", "role", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, false, 'ADMIN', NOW(), NOW())`,
      [id, name, email, passwordHash],
    );

    await client.query(
      `INSERT INTO "AuditLog" (
        "id", "action", "entity", "entityId", "actorId", "metadata", "createdAt"
      ) VALUES ($1, 'CREATE_INITIAL_ADMIN', 'User', $2, $2, $3::jsonb, NOW())`,
      [auditId, id, JSON.stringify({ source: "cli:create-admin" })],
    );

    await client.query("COMMIT");
    return { id, name, email, role: "ADMIN" };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

function promptText(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      reject(new Error("La entrada de contraseña oculta requiere una terminal interactiva."));
      return;
    }
    stdout.write(question);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\u0003") {
          cleanup();
          stdout.write("\n");
          reject(new Error("Operación cancelada por el operador."));
          return;
        }
        if (ch === "\r" || ch === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function readCredentialsFromOperator() {
  if (process.stdin.isTTY) {
    const name = await promptText("Nombre del administrador: ");
    const email = await promptText("Correo electrónico: ");
    const password = await promptHidden("Contraseña (mín. 12 caracteres, segura): ");
    const confirm = await promptHidden("Confirmar contraseña: ");
    if (password !== confirm) {
      throw new Error("Las contraseñas no coinciden.");
    }
    return { name, email, password };
  }

  // Modo no interactivo por stdin (4 líneas: nombre, correo, contraseña, confirmación)
  // para evitar exponer contraseñas en argumentos de proceso o variables de entorno.
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const lines = Buffer.concat(chunks).toString("utf8").split(/\r?\n/);
  const [name = "", email = "", password = "", confirm = ""] = lines;
  if (!name || !email || !password || password !== confirm) {
    throw new Error(
      "Entrada estándar inválida. En modo no interactivo envía 4 líneas: nombre, correo, contraseña y confirmación.",
    );
  }
  return { name, email, password };
}

async function main() {
  const connectionString = requireMigratorUrl(process.env.MIGRATION_DATABASE_URL);
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const roleCheck = await client.query("SELECT current_user AS role");
    if (roleCheck.rows[0]?.role !== "cultura_migrator") {
      throw new Error("La provisión requiere una conexión activa con cultura_migrator.");
    }

    const precheck = await client.query("SELECT id FROM \"User\" WHERE role = 'ADMIN' LIMIT 1");
    if (precheck.rowCount > 0) {
      throw new Error(
        "Ya existe un administrador registrado. El aprovisionamiento inicial está deshabilitado.",
      );
    }

    const credentials = await readCredentialsFromOperator();
    const created = await provisionInitialAdmin(client, credentials);
    console.log(`Administrador inicial creado: ${created.email} (rol: ${created.role})`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Error aprovisionando administrador.");
    process.exit(1);
  });
}
