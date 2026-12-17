import { describe, expect, it } from "vitest";
import { cityDraftSchema } from "@/lib/validations/common";
import { eventCreateSchema, eventQuerySchema } from "@/lib/validations/event.schema";
import { placeCreateSchema, placeQuerySchema } from "@/lib/validations/place.schema";
import { profileUpdateSchema, registerSchema } from "@/lib/validations/user.schema";

const validOccurrence = {
  startsAt: "2030-05-10T18:00:00-05:00",
  endsAt: "2030-05-10T20:00:00-05:00",
  timezone: "America/Bogota",
};

const cuidA = "clx1234567890abcdef123456";
const cuidB = "clx9876543210fedcba654321";

describe("validaciones extendidas de eventos y lugares (Etapa 4)", () => {
  it("permite evento VIRTUAL sin placeId y exige placeId en IN_PERSON y HYBRID", () => {
    const virtual = eventCreateSchema.safeParse({
      name: "Conversatorio virtual de cine",
      summary: "Encuentro en línea abierto sobre documental colombiano.",
      price: 0,
      modality: "VIRTUAL",
      virtualUrl: "https://meet.jit.si/cine-colombia",
      virtualUrlPrivate: true,
      occurrences: [{ ...validOccurrence, isRescheduled: true, rescheduleNote: "Nuevo horario" }],
    });
    expect(virtual.success).toBe(true);

    const inPersonWithoutPlace = eventCreateSchema.safeParse({
      name: "Concierto presencial",
      summary: "Presentación musical en auditorio principal.",
      price: 25000,
      modality: "IN_PERSON",
      occurrences: [validOccurrence],
    });
    expect(inPersonWithoutPlace.success).toBe(false);

    const hybridWithoutPlace = eventCreateSchema.safeParse({
      name: "Foro híbrido de patrimonio",
      summary: "Evento presencial con transmisión simultánea en vivo.",
      price: 0,
      modality: "HYBRID",
      virtualUrl: "https://youtube.com/live/patrimonio",
      occurrences: [validOccurrence],
    });
    expect(hybridWithoutPlace.success).toBe(false);
  });

  it("valida filtro de modalidad en eventQuerySchema", () => {
    expect(eventQuerySchema.parse({ modality: "VIRTUAL" }).modality).toBe("VIRTUAL");
    expect(eventQuerySchema.parse({ modality: "HYBRID" }).modality).toBe("HYBRID");
    expect(eventQuerySchema.safeParse({ modality: "INVALID" }).success).toBe(false);
  });

  it("valida contacto, horario por día, redes, accesibilidad, servicios y galería en lugares", () => {
    const valid = placeCreateSchema.safeParse({
      name: "Casa Cultural del Valle",
      summary: "Centro patrimonial con sala de exposiciones y programación permanente.",
      address: "Carrera 4 # 10-25",
      cityId: cuidA,
      lat: 3.4516,
      lng: -76.532,
      phone: "+57 602 555 1234",
      email: "Contacto@CasaCultural.org",
      website: "https://casacultural.org",
      schedule: { monday: "Cerrado", tuesday: "9:00 a. m. – 6:00 p. m." },
      socialLinks: {
        instagram: "https://instagram.com/casacultural",
        youtube: "https://youtube.com/@casacultural",
      },
      accessibility: ["rampa", "bano-adaptado"],
      services: ["wifi", "cafeteria"],
      galleryMediaIds: [cuidA, cuidB],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("contacto@casacultural.org");
    }

    const badSocial = placeCreateSchema.safeParse({
      name: "Casa Cultural del Valle",
      summary: "Centro patrimonial con sala de exposiciones y programación permanente.",
      address: "Carrera 4 # 10-25",
      cityId: cuidA,
      lat: 3.4516,
      lng: -76.532,
      socialLinks: { instagram: "javascript:alert(1)" },
    });
    expect(badSocial.success).toBe(false);

    expect(placeQuerySchema.parse({ accessibility: "rampa", services: "wifi" })).toMatchObject({
      accessibility: "rampa",
      services: "wifi",
    });
  });

  it("permite cityDraft dinámico en lugares, perfil y registro", () => {
    const draft = cityDraftSchema.parse({ name: "  Medellín ", region: " Antioquia " });
    expect(draft).toEqual({
      name: "Medellín",
      region: "Antioquia",
      country: "Colombia",
      countryCode: "CO",
    });

    const placeWithDraft = placeCreateSchema.safeParse({
      name: "Museo de Arte Contemporáneo",
      summary: "Espacio cultural con exposiciones de arte contemporáneo.",
      address: "Carrera 44 # 19A-100",
      cityDraft: { name: "Medellín", region: "Antioquia" },
      lat: 6.224,
      lng: -75.574,
    });
    expect(placeWithDraft.success).toBe(true);

    const placeWithoutCity = placeCreateSchema.safeParse({
      name: "Museo Sin Ciudad",
      summary: "Espacio cultural sin ciudad ni borrador de ciudad.",
      address: "Carrera 44 # 19A-100",
      lat: 6.224,
      lng: -75.574,
    });
    expect(placeWithoutCity.success).toBe(false);

    expect(
      profileUpdateSchema.safeParse({ cityDraft: { name: "Cali", region: "Valle del Cauca" } })
        .success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({
        name: "Ana Pérez",
        email: "ana@cultura.org",
        password: "PasswordSegura123!",
        cityDraft: { name: "Bogotá", region: "Bogotá D.C." },
      }).success,
    ).toBe(true);
  });
});
