export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
  const haystack = normalizeSearchText(value ?? "");
  const needle = normalizeSearchText(query);
  return !needle || haystack.includes(needle);
}
