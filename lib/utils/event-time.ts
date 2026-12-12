const wallTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function formatEventInput(value: string, timezone: string) {
  if (!value || wallTime.test(value)) return value;
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(value));
    const pick = (type: string) => parts.find((part) => part.type === type)?.value;
    return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}`;
  } catch {
    return "";
  }
}

export function eventInputToIso(value: string, timezone: string) {
  if (!wallTime.test(value)) return value;
  const target = Date.parse(`${value}Z`);
  if (!Number.isFinite(target)) throw new Error("Fecha inválida");
  let instant = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const formatted = formatEventInput(new Date(instant).toISOString(), timezone);
    if (formatted === value) return new Date(instant).toISOString();
    const rendered = Date.parse(`${formatted}Z`);
    if (!Number.isFinite(rendered)) break;
    instant += target - rendered;
  }
  throw new Error("Fecha o zona horaria inválida");
}
