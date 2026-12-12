import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftKey, readDraft, writeDraft } from "@/components/admin/content-draft";

const key = draftKey("creator", "event");
const stored = new Map<string, string>();
const draft = {
  savedAt: Date.now(),
  name: "Borrador",
  slug: "",
  summary: "",
  content: {
    type: "doc",
    content: [
      {
        type: "image",
        attrs: { mediaId: "clx123456789012345678901", src: "data:image/png;base64,unsafe" },
      },
    ],
  },
  categoryIds: [],
  address: "",
  cityId: "",
  placeId: "",
  price: "",
  capacity: "",
  occurrences: [],
};

describe("Copia temporal del editor", () => {
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => stored.get(key),
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it("separa cuentas, recursos y publicaciones", () => {
    expect(writeDraft(key, draft)).toBe(true);
    expect(readDraft(key)?.name).toBe("Borrador");
    expect(readDraft(draftKey("other", "event"))).toBeNull();
    expect(readDraft(draftKey("creator", "place"))).toBeNull();
    expect(readDraft(draftKey("creator", "event", "abc"))).toBeNull();
    expect(stored.get(key)).not.toContain("base64");
    expect(writeDraft(key, null)).toBe(true);
    expect(readDraft(key)).toBeNull();
  });
  it("omite estado, identidad y datos incompatibles", () => {
    stored.set(key, JSON.stringify({ ...draft, status: "PUBLISHED", id: "abc" }));
    expect(readDraft(key)).not.toHaveProperty("status");
    expect(readDraft(key)).not.toHaveProperty("id");
    stored.set(key, "{");
    expect(readDraft(key)).toBeNull();
    stored.set(key, JSON.stringify({ name: "incompleto" }));
    expect(readDraft(key)).toBeNull();
  });
  it("sigue funcionando sin almacenamiento", () => {
    vi.stubGlobal("sessionStorage", undefined);
    expect(readDraft(key)).toBeNull();
    expect(writeDraft(key, draft)).toBe(false);
  });
});
