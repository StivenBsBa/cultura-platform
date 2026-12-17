export function requirePostgresUrlForRole(
  connectionString: string | undefined,
  variableName: string,
  expectedRole: string,
): string {
  if (!connectionString) {
    throw new Error(`${variableName} must be defined`);
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL URL`);
  }

  let username: string;
  try {
    username = decodeURIComponent(url.username);
  } catch {
    throw new Error(`${variableName} must contain a valid PostgreSQL username`);
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol) || username !== expectedRole) {
    throw new Error(`${variableName} must use PostgreSQL role ${expectedRole}`);
  }

  return connectionString;
}
