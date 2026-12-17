import { apiError } from "./response";
import { isMediaUnavailable } from "./handler";

export function accountError(error: unknown) {
  if (isMediaUnavailable(error)) return apiError("La imagen ya no está disponible.", 409);
  const code =
    error && typeof error === "object" && "code" in error
      ? error.code
      : error instanceof Error
        ? error.message
        : null;
  switch (code) {
    case "CONFIRM_DEMOTION":
      return apiError(
        "Confirma la pérdida de permisos de gestión. Se conservarán el contenido y su visibilidad.",
        409,
      );
    case "SELF":
    case "FORBIDDEN":
      return apiError("No puedes administrar esta cuenta desde Usuarios.", 403);
    case "NOT_FOUND":
      return apiError("Cuenta no encontrada.", 404);
    case "INVALID_AVATAR":
      return apiError("El avatar no pertenece a esta cuenta.", 422);
    case "INVALID_CITY":
      return apiError("La ciudad seleccionada no es válida.", 422);
    case "P2002":
    case "EMAIL_EXISTS":
      return apiError("Ese correo ya está registrado.", 409);
    case "P2025":
    case "STALE_USER":
      return apiError("La cuenta cambió. Recarga la página antes de continuar.", 409);
    case "P2003":
      return apiError("La cuenta tiene registros asociados que deben conservarse.", 409);
    case "USER_HAS_CONTENT":
      return apiError(
        "La cuenta tiene eventos, lugares, imágenes o un avatar. No se puede eliminar.",
        409,
      );
    default:
      return apiError("No se pudo completar la operación. Inténtalo de nuevo.", 500);
  }
}
