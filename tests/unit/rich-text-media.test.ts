import { describe, expect, it } from "vitest";
import {
  extractMediaIds,
  richTextForEditor,
  richTextForStorage,
} from "@/lib/content/rich-text-media";

const mediaId = "clx123456789012345678901";

describe("richText media references", () => {
  it("persiste imágenes con mediaId sin URL ni base64", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "image",
          attrs: { mediaId, src: "data:image/png;base64,unsafe", alt: "Museo" },
        },
      ],
    };

    expect(richTextForStorage(content)).toEqual({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: { mediaId, alt: "Museo", caption: null, align: "center", size: "medium" },
        },
      ],
    });
  });

  it("reconstruye una URL interna solo para edición", () => {
    const content = richTextForEditor({
      type: "doc",
      content: [{ type: "image", attrs: { mediaId, alt: "Museo" } }],
    }) as { content: Array<{ attrs: { src: string } }> };

    expect(content.content[0].attrs.src).toBe(`/api/v1/uploads/object?id=${mediaId}`);
  });

  it("extrae solo IDs válidos y rechaza imágenes no asociadas", () => {
    expect(
      extractMediaIds({ type: "doc", content: [{ type: "image", attrs: { mediaId } }] }),
    ).toEqual([mediaId]);
    expect(() =>
      extractMediaIds({ type: "image", attrs: { src: "data:image/png;base64,x" } }),
    ).toThrow("INVALID_MEDIA_REFERENCE");
  });
});

describe("Contenido enriquecido seguro", () => {
  it("descarta atributos de presentación no autorizados y enlaces fuera de la lista", () => {
    const raw = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Visita",
              marks: [
                {
                  type: "link",
                  attrs: { href: "https://example.org/museo", style: "secret", target: "_self" },
                },
                { type: "link", attrs: { href: "data:text/plain,texto" } },
              ],
            },
          ],
        },
      ],
    };
    for (const normalize of [richTextForStorage, richTextForEditor]) {
      const json = JSON.stringify(normalize(raw));
      expect(json).not.toContain("style");
      expect(json).not.toContain("data:");
      expect(json).toContain("https://example.org/museo");
    }
  });
  it("limita profundidad y rechaza contenido mal formado antes de recorrer las imágenes", () => {
    let node: object = { type: "paragraph" };
    for (let i = 0; i < 40; i++) node = { type: "blockquote", content: [node] };
    for (const invalid of [
      { type: "doc", content: [node] },
      { type: "doc", content: "texto" },
      { type: "doc", content: [{ type: "html" }] },
    ]) {
      expect(() => extractMediaIds(invalid)).toThrow("INVALID_RICH_TEXT");
    }
  });
});
