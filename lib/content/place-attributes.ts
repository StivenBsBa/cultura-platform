export const WEEK_DAYS = [
  { key: "monday", label: "Lunes" },
  { key: "tuesday", label: "Martes" },
  { key: "wednesday", label: "Miércoles" },
  { key: "thursday", label: "Jueves" },
  { key: "friday", label: "Viernes" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
] as const;

export type WeekDayKey = (typeof WEEK_DAYS)[number]["key"];
export type PlaceSchedule = Partial<Record<WeekDayKey, string>>;

export const SOCIAL_NETWORKS = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@..." },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@..." },
  { key: "x", label: "X / Twitter", placeholder: "https://x.com/..." },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/..." },
  { key: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/57..." },
  { key: "other", label: "Otra red / enlace", placeholder: "https://..." },
] as const;

export type SocialNetworkKey = (typeof SOCIAL_NETWORKS)[number]["key"];
export type PlaceSocialLinks = Partial<Record<SocialNetworkKey, string>>;

export const PLACE_ACCESSIBILITY_OPTIONS = [
  { value: "rampa", label: "Rampa de acceso" },
  { value: "bano-adaptado", label: "Baño adaptado" },
  { value: "ascensor", label: "Ascensor" },
  { value: "senializacion-braille", label: "Señalización braille" },
  { value: "lengua-senas", label: "Intérprete lengua de señas" },
  { value: "pet-friendly", label: "Pet-friendly" },
] as const;

export const PLACE_SERVICE_OPTIONS = [
  { value: "parqueadero", label: "Parqueadero" },
  { value: "wifi", label: "Wi-Fi gratuito" },
  { value: "cafeteria", label: "Cafetería" },
  { value: "tienda", label: "Tienda cultural" },
  { value: "visitas-guiadas", label: "Visitas guiadas" },
  { value: "aire-acondicionado", label: "Aire acondicionado" },
  { value: "auditorio", label: "Auditorio / Sala" },
] as const;

export const PLACE_ACCESSIBILITY_VALUES = PLACE_ACCESSIBILITY_OPTIONS.map((o) => o.value);
export const PLACE_SERVICE_VALUES = PLACE_SERVICE_OPTIONS.map((o) => o.value);

export const ACCESSIBILITY_LABELS: Record<string, string> = Object.fromEntries(
  PLACE_ACCESSIBILITY_OPTIONS.map((o) => [o.value, o.label]),
);

export const SERVICE_LABELS: Record<string, string> = Object.fromEntries(
  PLACE_SERVICE_OPTIONS.map((o) => [o.value, o.label]),
);

export function normalizePlaceSchedule(value: unknown): PlaceSchedule | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result: PlaceSchedule = {};
  for (const { key } of WEEK_DAYS) {
    const raw = (value as Record<string, unknown>)[key];
    if (typeof raw === "string" && raw.trim()) {
      result[key] = raw.trim().slice(0, 80);
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function normalizePlaceSocialLinks(value: unknown): PlaceSocialLinks | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result: PlaceSocialLinks = {};
  for (const { key } of SOCIAL_NETWORKS) {
    const raw = (value as Record<string, unknown>)[key];
    if (typeof raw === "string" && raw.trim()) {
      result[key] = raw.trim().slice(0, 255);
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}
