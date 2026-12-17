export const roleLabels: Record<string, string> = {
  USER: "Usuario",
  CREATOR: "Creador",
  ADMIN: "Administrador",
};

export function formatRoleLabel(role?: string | null) {
  return role ? (roleLabels[role] ?? role) : "Usuario";
}
