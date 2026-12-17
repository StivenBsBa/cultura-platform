import { expect, it, describe } from "vitest";
import { eventWindow, eventInputToIso, formatEventInput } from "@/lib/utils/event-time";
import { eventQuerySchema, eventUpdateSchema } from "@/lib/validations/event.schema";
describe("Calendario colombiano", () => {
  const now = new Date("2027-01-01T04:45:00Z");
  it.each(["2026-12-31T23:59", "2027-01-01T00:01", "2028-02-29T00:00", "2027-03-31T22:30"])(
    "conserva %s",
    (value) => {
      const zone = "America/Bogota";
      expect(formatEventInput(eventInputToIso(value, zone), zone)).toBe(value);
    },
  );
  it("calcula hoy en Bogotá y excluye medianoche siguiente", () => {
    expect(eventWindow({ sort: "upcoming", period: "today" }, now)).toEqual({
      from: new Date("2026-12-31T05:00:00Z"),
      until: new Date("2027-01-01T05:00:00Z"),
    });
  });
  it("incluye el sábado y domingo del fin de semana en curso", () => {
    expect(
      eventWindow({ sort: "upcoming", period: "weekend" }, new Date("2027-01-03T16:00:00Z")),
    ).toEqual({ from: new Date("2027-01-02T05:00:00Z"), until: new Date("2027-01-04T05:00:00Z") });
  });
  it("incluye el último día completo del rango", () => {
    const q = eventQuerySchema.parse({ startsFrom: "2026-12-31", startsTo: "2027-01-02" });
    expect(eventWindow(q, now)).toEqual({
      from: new Date("2026-12-31T05:00:00Z"),
      until: new Date("2027-01-03T05:00:00Z"),
    });
  });
  it.each([
    { date: "2027-02-29" },
    { startsFrom: "2027-02-29" },
    { startsFrom: "2027-01-02", startsTo: "2026-12-31" },
    { minPrice: 9, maxPrice: 3 },
  ])("rechaza %j", (query) => expect(eventQuerySchema.safeParse(query).success).toBe(false));
  it("rechaza ids repetidos, zonas desconocidas y duplicados", () => {
    const o = {
      id: "clxxxxxxxxxxxxxxxxxxxxxxxx",
      startsAt: "2027-01-01T00:00:00Z",
      endsAt: "2027-01-01T01:00:00Z",
      timezone: "America/Bogota",
    };
    for (const occurrences of [
      [o, o],
      [o, { ...o, endsAt: "2027-01-01T03:00:00Z" }],
      [{ ...o, timezone: "America/Inventada" }],
      [{ ...o, startsAt: null }],
    ])
      expect(eventUpdateSchema.safeParse({ occurrences }).success).toBe(false);
  });
});
it("acepta horas ISO sin segundos y conserva la zona declarada", () => {
  const parsed = eventUpdateSchema.parse({
    occurrences: [
      {
        startsAt: "2020-02-29T05:00Z",
        endsAt: "2020-03-02T06:00-05:00",
        timezone: "America/Bogota",
      },
    ],
  });
  expect(parsed.occurrences?.[0].endsAt.toISOString()).toBe("2020-03-02T11:00:00.000Z");
});
