// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";

it("carga solo imágenes internas válidas y conserva el texto alternativo", () => {
  const mediaId = "cm12345678901234567890123";
  render(
    <RichTextRenderer
      content={{
        content: [
          {
            type: "image",
            attrs: { mediaId, alt: "Plaza", caption: "Centro", size: "small", align: "left" },
          },
          { type: "image", attrs: { mediaId: "invalid", src: "https://example.test/image.jpg" } },
        ],
      }}
    />,
  );
  expect(screen.getAllByRole("img")).toHaveLength(1);
  const image = screen.getByRole("img", { name: "Plaza" });
  expect(image).toHaveAttribute("loading", "lazy");
  expect(image).toHaveAttribute("src", "/api/v1/uploads/object?id=" + mediaId);
  expect(screen.getByText("Centro")).toBeVisible();
});

it("conserva enlaces permitidos y descarta protocolos inseguros sin perder texto", () => {
  render(
    <RichTextRenderer
      content={{
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Agenda",
                marks: [{ type: "bold" }, { type: "link", attrs: { href: "/eventos" } }],
              },
              {
                type: "text",
                text: "Otro",
                marks: [
                  { type: "italic" },
                  { type: "link", attrs: { href: "javascript:void(0)" } },
                ],
              },
            ],
          },
        ],
      }}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/eventos");
  expect(screen.getByText("Otro")).toBeVisible();
});
