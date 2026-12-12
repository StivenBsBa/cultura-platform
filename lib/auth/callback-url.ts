const defaultCallbackUrl = "/dashboard";

export function internalCallbackUrl(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return defaultCallbackUrl;
  }

  // Los navegadores pueden eliminar estos caracteres al interpretar la URL.
  if (Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    return defaultCallbackUrl;
  }

  return value;
}
