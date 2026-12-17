export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a search query into normalized tokens, keeping quoted phrases intact.
 * Example: `música Medellín "Teatro Pablo Tobón"` -> ["musica", "medellin", "teatro pablo tobon"]
 */
export function tokenizeSearchQuery(query: string, maxTokens = 8): string[] {
  const tokens: string[] = [];
  const seen = new Set<string>();
  const regex = /"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(query)) !== null && tokens.length < maxTokens) {
    if (match[1] !== undefined) {
      const phrase = normalizeSearchText(match[1]);
      if (phrase && !seen.has(phrase)) {
        seen.add(phrase);
        tokens.push(phrase);
      }
    } else if (match[2] !== undefined) {
      const normalized = normalizeSearchText(match[2]);
      for (const part of normalized.split(" ")) {
        if (part && !seen.has(part) && tokens.length < maxTokens) {
          seen.add(part);
          tokens.push(part);
        }
      }
    }
  }
  return tokens;
}

/**
 * Parses a raw query string into displayable search terms/chips (preserving quoted phrases).
 */
export function parseSearchTerms(query: string, maxTerms = 8): string[] {
  const terms: string[] = [];
  const seen = new Set<string>();
  const regex = /"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(query)) !== null && terms.length < maxTerms) {
    const raw = (match[1] ?? match[2] ?? "").trim();
    const key = normalizeSearchText(raw);
    if (raw && key && !seen.has(key)) {
      seen.add(key);
      terms.push(raw);
    }
  }
  return terms;
}

/**
 * Serializes selected terms/chips and optional free text into a single URL-safe query string.
 */
export function serializeSearchTerms(terms: string[], freeText = ""): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const term of terms) {
    const trimmed = term.trim().replace(/"/g, "");
    const key = normalizeSearchText(trimmed);
    if (!trimmed || !key || seen.has(key)) continue;
    seen.add(key);
    parts.push(/\s/.test(trimmed) ? `"${trimmed}"` : trimmed);
  }
  const extra = freeText.trim();
  if (extra) {
    parts.push(extra);
  }
  return parts.join(" ").trim();
}

export function searchVariants(value: string): string[] {
  const normalized = normalizeSearchText(value);
  if (!normalized) return [];

  const accents: Record<string, string[]> = {
    a: ["á", "à", "ä", "â"],
    e: ["é", "è", "ë", "ê"],
    i: ["í", "ì", "ï", "î"],
    o: ["ó", "ò", "ö", "ô"],
    u: ["ú", "ù", "ü", "û"],
    n: ["ñ"],
  };

  const variants = new Set([normalized]);
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    for (const accented of accents[char] ?? []) {
      variants.add(`${normalized.slice(0, index)}${accented}${normalized.slice(index + 1)}`);
    }
  }

  return [...variants];
}

export function searchMatches(value: string | null | undefined, query: string): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (!tokens.length) return true;
  const haystack = normalizeSearchText(value ?? "");
  return tokens.every((token) => haystack.includes(token));
}

export function searchMatchesAll(values: Array<string | null | undefined>, query: string): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (!tokens.length) return true;
  const haystack = normalizeSearchText(values.filter(Boolean).join(" "));
  return tokens.every((token) => haystack.includes(token));
}
