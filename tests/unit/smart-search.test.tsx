// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseSearchTerms,
  searchMatchesAll,
  serializeSearchTerms,
  tokenizeSearchQuery,
} from "@/lib/utils/search";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("motor de búsqueda multitérmino", () => {
  it("tokeniza varias palabras, frases entre comillas, tildes y evita duplicados", () => {
    expect(tokenizeSearchQuery('Música Medellín "Teatro Pablo Tobón" musica')).toEqual([
      "musica",
      "medellin",
      "teatro pablo tobon",
    ]);
  });

  it("serializa y restaura criterios múltiples conservando frases completas", () => {
    const serialized = serializeSearchTerms(["Música", "Teatro Pablo Tobón"], "diciembre");
    expect(serialized).toBe('Música "Teatro Pablo Tobón" diciembre');
    expect(parseSearchTerms(serialized)).toEqual(["Música", "Teatro Pablo Tobón", "diciembre"]);
  });

  it("encuentra coincidencias cuando los términos están en distintos campos", () => {
    expect(
      searchMatchesAll(
        ["Concierto sinfónico", "Teatro Metropolitano", "Medellín"],
        "medellin sinfonico",
      ),
    ).toBe(true);
    expect(
      searchMatchesAll(["Concierto sinfónico", "Teatro Metropolitano"], "bogota sinfonico"),
    ).toBe(false);
  });
});

describe("SmartSearchBar", () => {
  it("muestra sugerencias al escribir, acumula múltiples criterios y permite eliminarlos", async () => {
    const onSearchChange = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          Response.json({
            data: [
              {
                id: "e1",
                label: "Música",
                subtitle: "Categoría",
                kind: "category",
                value: "Música",
              },
              {
                id: "c1",
                label: "Medellín",
                subtitle: "Antioquia",
                kind: "city",
                value: "Medellín",
              },
            ],
          }),
        ),
      ),
    );

    render(
      <SmartSearchBar
        scope="events"
        ariaLabel="Buscar eventos"
        debounceMs={30}
        onSearchChange={onSearchChange}
      />,
    );

    const input = screen.getByRole("searchbox", { name: "Buscar eventos" });
    fireEvent.change(input, { target: { value: "mu" } });

    const option1 = await screen.findByRole("option", { name: /Música/ });
    fireEvent.click(option1);
    expect(screen.getByText("Música")).toBeTruthy();

    fireEvent.change(input, { target: { value: "me" } });
    const option2 = await screen.findByRole("option", { name: /Medellín/ });
    fireEvent.click(option2);
    expect(screen.getByText("Música")).toBeTruthy();
    expect(screen.getByText("Medellín")).toBeTruthy();
    expect(onSearchChange).toHaveBeenLastCalledWith("Música Medellín");

    fireEvent.click(screen.getByLabelText("Quitar criterio Música"));
    expect(screen.queryByText("Música")).toBeNull();
    expect(screen.getByText("Medellín")).toBeTruthy();
    expect(onSearchChange).toHaveBeenLastCalledWith("Medellín");

    fireEvent.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(screen.queryByText("Medellín")).toBeNull();
    expect(onSearchChange).toHaveBeenLastCalledWith("");
  });

  it("soporta navegación por teclado y maneja errores de red sin bloquear el texto libre", async () => {
    const onSearchChange = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));

    render(
      <SmartSearchBar
        scope="places"
        ariaLabel="Buscar lugares"
        debounceMs={30}
        onSearchChange={onSearchChange}
      />,
    );

    const input = screen.getByRole("searchbox", { name: "Buscar lugares" });
    fireEvent.change(input, { target: { value: "museo medellin" } });

    await screen.findByRole("alert");
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(onSearchChange).toHaveBeenCalledWith("museo medellin"));
  });
});
