const [variableName, expectedRole] = process.argv.slice(2);
const connectionString = process.env[variableName];

if (!variableName || !expectedRole || !connectionString) {
  console.error("A database URL variable and expected PostgreSQL role are required.");
  process.exit(1);
}

let url;
try {
  url = new URL(connectionString);
} catch {
  console.error(`${variableName} must be a valid PostgreSQL URL.`);
  process.exit(1);
}

let username;
try {
  username = decodeURIComponent(url.username);
} catch {
  console.error(`${variableName} must contain a valid PostgreSQL username.`);
  process.exit(1);
}

if (!["postgres:", "postgresql:"].includes(url.protocol) || username !== expectedRole) {
  console.error(`${variableName} must use PostgreSQL role ${expectedRole}.`);
  process.exit(1);
}

const runtimeConnectionString = process.env.EXTERNAL_RUNTIME_DATABASE_URL;
if (variableName === "MIGRATION_DATABASE_URL" && runtimeConnectionString) {
  let runtimeUrl;
  try {
    runtimeUrl = new URL(runtimeConnectionString);
  } catch {
    console.error("EXTERNAL_RUNTIME_DATABASE_URL must be a valid PostgreSQL URL.");
    process.exit(1);
  }

  let runtimeUsername;
  try {
    runtimeUsername = decodeURIComponent(runtimeUrl.username);
  } catch {
    console.error("EXTERNAL_RUNTIME_DATABASE_URL must contain a valid PostgreSQL username.");
    process.exit(1);
  }

  const sameTarget =
    ["postgres:", "postgresql:"].includes(runtimeUrl.protocol) &&
    runtimeUsername === "cultura_runtime" &&
    runtimeUrl.hostname.toLowerCase() === url.hostname.toLowerCase() &&
    (runtimeUrl.port || "5432") === (url.port || "5432") &&
    runtimeUrl.pathname === url.pathname &&
    (runtimeUrl.searchParams.get("schema") || "public") ===
      (url.searchParams.get("schema") || "public");

  if (!sameTarget) {
    console.error("External runtime and migration URLs must target the same PostgreSQL database.");
    process.exit(1);
  }
}
