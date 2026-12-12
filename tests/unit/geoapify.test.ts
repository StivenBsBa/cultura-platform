import { afterEach, describe, expect, it, vi } from "vitest";
import { geoapifyService } from "@/lib/geoapify/geoapify.service";

describe("Geoapify", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("omite peticiones sin clave", async () => {
    vi.stubEnv("GEOAPIFY_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await geoapifyService.reverseGeocode(4, -74)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("filtra resultados fuera de Colombia y coordenadas incompletas", async () => {
    vi.stubEnv("GEOAPIFY_API_KEY", "test");
    const item = {
      country_code: "CO",
      lat: 4,
      lon: -74,
      formatted: "Bogotá",
      result_type: "building",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          results: [item, { ...item, country_code: "pe" }, { ...item, lat: null }],
        }),
      ),
    );
    expect(await geoapifyService.autocomplete("Bogotá")).toEqual([
      expect.objectContaining({ type: "POI", label: "Bogotá", latitude: 4, longitude: -74 }),
    ]);
  });
  it("distingue límite de consultas y caída del proveedor", async () => {
    vi.stubEnv("GEOAPIFY_API_KEY", "test");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockRejectedValueOnce(new Error()),
    );
    await expect(geoapifyService.forwardGeocode("Bogotá")).rejects.toMatchObject({ status: 429 });
    await expect(geoapifyService.reverseGeocode(4, -74)).rejects.toMatchObject({ status: 503 });
  });
});
