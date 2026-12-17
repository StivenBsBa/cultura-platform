const defaultCallbackUrl = "/dashboard";

export function internalCallbackUrl(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return defaultCallbackUrl;
  }

  // Los navegadores pueden eliminar estos caracteres al interpretar la URL.
  if (Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    return defaultCallbackUrl;
  }

  // Dot segments can normalize an apparently internal path to a network-path reference.
  const target = new URL(value, "https://callback.invalid");
  if (target.pathname.startsWith("//")) return defaultCallbackUrl;
  return value;
}
