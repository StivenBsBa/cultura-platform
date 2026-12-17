// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { CatalogCard } from "@/components/public/catalog";

const listing = {
  name: "Casa del Río",
  slug: "casa-del-rio",
  coverMedia: null,
  categories: [{ category: { name: "Arte" } }, { category: { name: "Música" } }],
  summary: "Conciertos y talleres",
};

it("muestra la próxima sesión y la ilustración de la categoría sin exponer el estado interno", () => {
  const startsAt = new Date("2027-01-05T20:00:00Z");
  const { container } = render(
    <CatalogCard
      from={new Date("2027-01-02T00:00:00Z")}
      item={{
        ...listing,
        place: { name: "Auditorio" },
        price: "0",
        occurrences: [{ startsAt: new Date("2026-12-01T15:00:00Z") }, { startsAt }],
      }}
    />,
  );
  expect(container.querySelector("time")).toHaveAttribute("datetime", startsAt.toISOString());
  expect(screen.getByText("Entrada libre")).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/eventos/casa-del-rio");
  expect(container.querySelector("img")).toHaveAttribute("src", "/illustrations/musica.svg");
});

it("da prioridad a la portada del lugar y formatea la distancia cuando existe", () => {
  const url = "/api/v1/uploads/object?id=cm12345678901234567890123";
  const { container } = render(
    <CatalogCard
      item={{
        ...listing,
        city: { name: "Cali" },
        address: "Calle 10",
        coverMedia: { url },
        distanceMeters: 1450,
      }}
    />,
  );
  expect(container.querySelector("img")).toHaveAttribute("src", url);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/lugares/casa-del-rio");
  expect(screen.getByText(/A 1[.,]5 km/)).toBeVisible();
});

it("indica cuando un evento está en curso o finalizado", () => {
  const { rerender } = render(
    <CatalogCard
      from={new Date("2027-01-05T20:30:00Z")}
      item={{
        ...listing,
        price: "10000",
        occurrences: [
          {
            startsAt: new Date("2027-01-05T20:00:00Z"),
            endsAt: new Date("2027-01-05T22:00:00Z"),
          },
        ],
      }}
    />,
  );
  expect(screen.getByText("En curso")).toBeVisible();

  rerender(
    <CatalogCard
      from={new Date("2027-01-05T23:00:00Z")}
      item={{
        ...listing,
        price: "10000",
        sessionId: "occ-1",
        occurrences: [
          {
            id: "occ-1",
            startsAt: new Date("2027-01-05T20:00:00Z"),
            endsAt: new Date("2027-01-05T22:00:00Z"),
          },
        ],
      }}
    />,
  );
  expect(screen.getByText("Finalizado")).toBeVisible();
});
