import { getServerSession } from "next-auth";
import { Role } from "@/generated/prisma/client";
import { authOptions } from "./options";

export async function currentActor({ allowPasswordChange = false } = {}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  // El callback JWT comprueba la contraseña y recarga los permisos en cada lectura.
  const user = session.user;
  if (!user.role || (user.mustChangePassword && !allowPasswordChange)) return null;
  return { id: session.user.id, role: user.role as Role };
}
