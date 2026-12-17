// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FavoriteButton } from "@/components/favorite-button";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  refresh.mockReset();
});

describe("FavoriteButton", () => {
  it("previene solicitudes duplicadas ante clics rápidos consecutivos", async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<FavoriteButton type="event" targetId="ev-1" saved={false} />);
    const button = screen.getByRole("button", { name: "Guardar en favoritos" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch(Response.json({ data: { eventId: "ev-1" } }, { status: 201 }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Quitar de favoritos" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("muestra mensaje claro cuando el contenido ya no está disponible (404)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    render(<FavoriteButton type="place" targetId="pl-1" saved={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Guardar en favoritos" }));

    await screen.findByText("Este contenido ya no está disponible.");
  });
});
