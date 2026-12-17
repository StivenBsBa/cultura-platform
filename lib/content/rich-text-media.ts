const mediaIdPattern = /^[a-z0-9]{20,32}$/i;
export const validAlignments = new Set(["left", "center", "right"]);
export const validSizes = new Set(["small", "medium", "large", "full"]);

export const mediaObjectUrl = (mediaId: string) =>
  `/api/v1/uploads/object?id=${encodeURIComponent(mediaId)}`;

export const isMediaId = (value: unknown): value is string =>
  typeof value === "string" && mediaIdPattern.test(value);

export function safeLink(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") || trimmed.startsWith("/\\") ? null : trimmed;
  }
  try {
    const url = new URL(trimmed);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? trimmed : null;
  } catch {
    return null;
  }
}

const nodeTypes = new Set([
  "doc",
  "text",
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "image",
]);
const marks = new Set(["bold", "strong", "italic", "em", "strike", "code", "underline"]);
const record = (input: unknown): input is Record<string, unknown> =>
  !!input && typeof input === "object" && !Array.isArray(input);
function invalid(): never {
  throw new Error("INVALID_RICH_TEXT");
}

// Rebuild only the StarterKit fields the application uses. Never recurse into arbitrary attrs.
function normalize(input: unknown, mode: "editor" | "storage" | "validate") {
  const ids = new Set<string>();
  let nodes = 0;
  let length = 0;
  function visit(value: unknown, depth: number): Record<string, unknown> {
    if (
      !record(value) ||
      typeof value.type !== "string" ||
      !nodeTypes.has(value.type) ||
      depth > 32 ||
      ++nodes > 10000
    )
      invalid();
    const type = value.type;
    const attrs = record(value.attrs) ? value.attrs : {};
    const output: Record<string, unknown> = { type };
    if (type === "image") {
      const mediaId = isMediaId(attrs.mediaId) ? attrs.mediaId : null;
      if (mediaId) ids.add(mediaId);
      else if (mode === "validate") throw Error("INVALID_MEDIA_REFERENCE");
      output.attrs = {
        mediaId,
        alt: typeof attrs.alt === "string" ? attrs.alt.slice(0, 250) : null,
        caption: typeof attrs.caption === "string" ? attrs.caption.slice(0, 250) : null,
        align:
          typeof attrs.align === "string" && validAlignments.has(attrs.align)
            ? attrs.align
            : "center",
        size: typeof attrs.size === "string" && validSizes.has(attrs.size) ? attrs.size : "medium",
        ...(mode === "editor" && mediaId ? { src: mediaObjectUrl(mediaId) } : {}),
      };
      return output;
    }
    if (type === "text") {
      if (typeof value.text !== "string" || !value.text || (length += value.text.length) > 250000)
        invalid();
      output.text = value.text;
      if (value.marks !== undefined) {
        if (!Array.isArray(value.marks) || value.marks.length > 12) invalid();
        const clean: object[] = [];
        for (const mark of value.marks) {
          if (!record(mark) || typeof mark.type !== "string") invalid();
          if (marks.has(mark.type)) clean.push({ type: mark.type });
          else if (mark.type === "link") {
            const href = safeLink(record(mark.attrs) ? mark.attrs.href : null);
            if (href)
              clean.push({
                type: "link",
                attrs: { href, target: "_blank", rel: "noopener noreferrer" },
              });
            else if (mode === "validate") invalid();
          } else if (mode === "validate") invalid();
        }
        if (clean.length) output.marks = clean;
      }
      return output;
    }
    if (type === "heading")
      output.attrs = {
        level:
          typeof attrs.level === "number" && [1, 2, 3, 4, 5, 6].includes(attrs.level)
            ? attrs.level
            : 2,
      };
    if (type === "orderedList" && Number.isSafeInteger(attrs.start))
      output.attrs = { start: attrs.start };
    if (
      type === "codeBlock" &&
      typeof attrs.language === "string" &&
      /^[a-z0-9_-]{1,32}$/i.test(attrs.language)
    )
      output.attrs = { language: attrs.language };
    if (value.content !== undefined) {
      if (!Array.isArray(value.content)) invalid();
      output.content = value.content.map((child) => visit(child, depth + 1));
    }
    return output;
  }
  const doc = visit(input, 0);
  if (doc.type !== "doc") invalid();
  return { doc, ids };
}
export const richTextForStorage = (content: object) => normalize(content, "storage").doc;
export function richTextForEditor(content: object) {
  try {
    const input =
      record(content) && content.type === undefined && Array.isArray(content.content)
        ? { type: "doc", content: content.content }
        : content;
    return normalize(input, "editor").doc;
  } catch {
    return { type: "doc", content: [] };
  }
}
export function extractMediaIds(content: unknown) {
  return [...normalize(content, "validate").ids];
}
