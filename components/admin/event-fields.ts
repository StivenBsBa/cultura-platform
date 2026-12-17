import { eventInputToIso } from "@/lib/utils/event-time";
import type { OccurrenceDraft } from "./event-form-fields";

export function eventFields(form: FormData, dates: OccurrenceDraft[], categoryCount: number) {
  const price = Number(form.get("price"));
  const capacity = form.get("capacity") ? Number(form.get("capacity")) : null;
  const modalityRaw = String(form.get("modality") ?? "IN_PERSON").trim();
  const modality = ["IN_PERSON", "VIRTUAL", "HYBRID"].includes(modalityRaw)
    ? (modalityRaw as "IN_PERSON" | "VIRTUAL" | "HYBRID")
    : "IN_PERSON";
  const placeIdRaw = String(form.get("placeId") ?? "").trim();
  const placeId = placeIdRaw || null;
  if (modality !== "VIRTUAL" && !placeId) throw Error("Selecciona un lugar publicado.");
  if (!form.get("price") || !Number.isFinite(price) || price < 0 || price > 99999999)
    throw Error("Revisa el precio.");
  if (capacity !== null && (!Number.isInteger(capacity) || capacity <= 0 || capacity > 2147483647))
    throw Error("Indica una capacidad entera positiva.");
  if (categoryCount > 8) throw Error("Elige hasta ocho categorías.");
  const seen = new Set<string>();
  const occurrences = dates.map((item, index) => {
    const start = eventInputToIso(item.startsAt, item.timezone);
    const end = eventInputToIso(item.endsAt, item.timezone);
    if (!(Date.parse(start) < Date.parse(end)))
      throw Error("La fecha " + (index + 1) + " debe terminar después de su inicio.");
    const key = start + "/" + end;
    if (seen.has(key)) throw Error("La fecha " + (index + 1) + " repite un horario.");
    seen.add(key);
    return {
      id: item.id,
      timezone: item.timezone,
      startsAt: start,
      endsAt: end,
      ...(item.isRescheduled ? { isRescheduled: true } : {}),
      ...(item.rescheduleNote?.trim() ? { rescheduleNote: item.rescheduleNote.trim() } : {}),
    };
  });
  const registrationUrl = String(form.get("registrationUrl") ?? "").trim() || null;
  const virtualUrl = String(form.get("virtualUrl") ?? "").trim() || null;
  const virtualUrlPrivate = form.get("virtualUrlPrivate") === "on";
  const audience = String(form.get("audience") ?? "").trim() || null;
  return {
    price,
    capacity,
    modality,
    registrationUrl,
    virtualUrl,
    virtualUrlPrivate,
    audience,
    placeId,
    occurrences,
  };
}
