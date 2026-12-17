"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Box,
  ButtonBase,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Typography,
} from "@mui/material";
import {
  Building2,
  CalendarDays,
  Image as ImageIcon,
  MapPin,
  Search,
  Sparkles,
  Tag,
  User,
  X,
} from "lucide-react";
import type { SearchScope, SearchSuggestion, SearchSuggestionKind } from "@/types/search";
import { normalizeSearchText, parseSearchTerms, serializeSearchTerms } from "@/lib/utils/search";

function suggestionIcon(kind: SearchSuggestionKind) {
  switch (kind) {
    case "category":
      return <Tag size={15} aria-hidden="true" />;
    case "city":
      return <MapPin size={15} aria-hidden="true" />;
    case "event":
      return <CalendarDays size={15} aria-hidden="true" />;
    case "place":
      return <Building2 size={15} aria-hidden="true" />;
    case "user":
      return <User size={15} aria-hidden="true" />;
    case "media":
      return <ImageIcon size={15} aria-hidden="true" />;
    default:
      return <Sparkles size={15} aria-hidden="true" />;
  }
}

export type SmartSearchBarProps = {
  scope: SearchScope;
  id?: string;
  name?: string;
  ariaLabel: string;
  placeholder?: string;
  initialValue?: string;
  maxLength?: number;
  debounceMs?: number;
  localSuggestions?: SearchSuggestion[];
  onSearchChange: (combinedQuery: string) => void;
  onSelectFilter?: (filterKey: string, filterValue: string, suggestion: SearchSuggestion) => void;
  onNavigateSuggestion?: (suggestion: SearchSuggestion) => void;
};

export function SmartSearchBar({
  scope,
  id,
  name,
  ariaLabel,
  placeholder = "Buscar…",
  initialValue = "",
  maxLength = 160,
  debounceMs = 280,
  localSuggestions,
  onSearchChange,
  onSelectFilter,
  onNavigateSuggestion,
}: SmartSearchBarProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Hydrate multi-word/quoted initial queries cleanly: if there are 2+ terms or quotes, show as chips;
  // single plain term stays editable directly in the input so typing feels natural.
  const initialParsed = parseSearchTerms(initialValue);
  const hydrateAsChips = initialParsed.length > 1 || initialValue.includes('"');

  const [chips, setChips] = useState<string[]>(() => (hydrateAsChips ? initialParsed : []));
  const [inputValue, setInputValue] = useState<string>(() => (hydrateAsChips ? "" : initialValue));
  const [remoteSuggestions, setRemoteSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const combinedValue = serializeSearchTerms(chips, inputValue);
  const lastEmittedRef = useRef(initialValue.trim());

  const suggestions = useMemo(() => {
    const term = inputValue.trim();
    if (term.length < 2) return [];
    if (localSuggestions) {
      const needle = normalizeSearchText(term);
      return localSuggestions
        .filter((item) =>
          normalizeSearchText(`${item.label} ${item.subtitle ?? ""} ${item.value}`).includes(
            needle,
          ),
        )
        .slice(0, 8);
    }
    return remoteSuggestions;
  }, [inputValue, localSuggestions, remoteSuggestions]);

  // Sync debounced free-text changes immediately to parent
  useEffect(() => {
    if (debounceMs <= 0) return;
    const trimmed = combinedValue.trim();
    if (trimmed === lastEmittedRef.current) return;
    const timer = window.setTimeout(() => {
      lastEmittedRef.current = trimmed;
      onSearchChange(trimmed);
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [combinedValue, debounceMs, onSearchChange]);

  // Fetch contextual suggestions while typing (remote scopes only)
  useEffect(() => {
    if (localSuggestions) return;
    const term = inputValue.trim();
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(
      async () => {
        try {
          const res = await fetch(
            `/api/v1/search/suggestions?scope=${encodeURIComponent(scope)}&q=${encodeURIComponent(term)}`,
            { signal: controller.signal },
          );
          if (!res.ok) throw new Error("suggestions_failed");
          const body = (await res.json()) as { data?: SearchSuggestion[] };
          if (controller.signal.aborted) return;
          setRemoteSuggestions(body.data ?? []);
          setFetchError(false);
          setActiveIndex(-1);
          setLoading(false);
        } catch (err) {
          if ((err as Error).name === "AbortError") return;
          setRemoteSuggestions([]);
          setFetchError(true);
          setLoading(false);
        }
      },
      Math.max(180, debounceMs - 40),
    );

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [inputValue, scope, debounceMs, localSuggestions]);

  // Close dropdown on click outside without losing chips or typed text
  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function commitNow(nextChips: string[], nextInput: string) {
    const nextCombined = serializeSearchTerms(nextChips, nextInput).trim();
    lastEmittedRef.current = nextCombined;
    onSearchChange(nextCombined);
  }

  function addChip(value: string) {
    const cleaned = value.trim().replace(/"/g, "");
    const key = normalizeSearchText(cleaned);
    if (!cleaned || !key) return;
    const exists = chips.some((chip) => normalizeSearchText(chip) === key);
    const nextChips = exists ? chips : [...chips, cleaned];
    setChips(nextChips);
    setInputValue("");
    setRemoteSuggestions([]);
    setLoading(false);
    setFetchError(false);
    setActiveIndex(-1);
    setOpen(false);
    commitNow(nextChips, "");
    inputRef.current?.focus();
  }

  function removeChip(target: string) {
    const targetKey = normalizeSearchText(target);
    const nextChips = chips.filter((chip) => normalizeSearchText(chip) !== targetKey);
    setChips(nextChips);
    commitNow(nextChips, inputValue);
    inputRef.current?.focus();
  }

  function clearAll() {
    setChips([]);
    setInputValue("");
    setRemoteSuggestions([]);
    setLoading(false);
    setFetchError(false);
    setOpen(false);
    setActiveIndex(-1);
    commitNow([], "");
    inputRef.current?.focus();
  }

  function selectSuggestion(suggestion: SearchSuggestion) {
    if (suggestion.href && onNavigateSuggestion) {
      setOpen(false);
      onNavigateSuggestion(suggestion);
      return;
    }
    if (suggestion.filterKey && suggestion.filterValue && onSelectFilter) {
      setInputValue("");
      setRemoteSuggestions([]);
      setLoading(false);
      setFetchError(false);
      setOpen(false);
      setActiveIndex(-1);
      // Emit any remaining chips without the just-converted filter text
      commitNow(chips, "");
      onSelectFilter(suggestion.filterKey, suggestion.filterValue, suggestion);
      inputRef.current?.focus();
      return;
    }
    addChip(suggestion.value);
  }

  const showDropdown =
    open && (loading || fetchError || suggestions.length > 0 || inputValue.trim().length >= 2);
  const hasAnyValue = chips.length > 0 || inputValue.length > 0;

  return (
    <Box ref={containerRef} sx={{ position: "relative", width: "100%", minWidth: 0 }}>
      {name && <input type="hidden" name={name} value={combinedValue} />}
      <Box
        onClick={() => inputRef.current?.focus()}
        sx={{
          minHeight: 44,
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 0.65,
          px: 1.25,
          py: 0.5,
          bgcolor: "background.paper",
          border: "1px solid #c5d1cb",
          borderRadius: 1.5,
          cursor: "text",
          transition: "border-color 150ms ease, box-shadow 150ms ease",
          "&:hover": { borderColor: "#205948" },
          "&:focus-within": {
            borderColor: "#205948",
            boxShadow: "0 0 0 2px rgba(32, 89, 72, 0.16)",
          },
        }}
      >
        <Search size={17} aria-hidden="true" color="#486359" style={{ flexShrink: 0 }} />

        {chips.map((chip) => (
          <Chip
            key={chip}
            label={chip}
            size="small"
            onDelete={() => removeChip(chip)}
            deleteIcon={<X size={14} aria-label={`Quitar criterio ${chip}`} />}
            sx={{
              height: 28,
              bgcolor: "#e6f0eb",
              color: "#153c32",
              fontWeight: 700,
              fontSize: "0.82rem",
              "& .MuiChip-deleteIcon": {
                color: "#205948",
                "&:hover": { color: "#9a3f2c" },
              },
            }}
          />
        ))}

        <Box
          component="input"
          ref={inputRef}
          id={id}
          type="search"
          value={inputValue}
          maxLength={maxLength}
          autoComplete="off"
          placeholder={chips.length ? "Añadir otro criterio…" : placeholder}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listId : undefined}
          aria-activedescendant={
            showDropdown && activeIndex >= 0 && suggestions[activeIndex]
              ? `${listId}-${activeIndex}`
              : undefined
          }
          onFocus={() => {
            if (inputValue.trim().length >= 2) setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            setActiveIndex(-1);
          }}
          onChange={(event) => {
            const next = event.target.value;
            const trimmed = next.trim();
            setInputValue(next);
            setActiveIndex(-1);
            if (debounceMs <= 0) {
              commitNow(chips, next);
            }
            if (trimmed.length >= 2) {
              setOpen(true);
              if (!localSuggestions) {
                setLoading(true);
                setFetchError(false);
              }
            } else {
              setOpen(false);
              setRemoteSuggestions([]);
              setLoading(false);
              setFetchError(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              if (!showDropdown && inputValue.trim().length >= 2) {
                setOpen(true);
                return;
              }
              if (suggestions.length > 0) {
                event.preventDefault();
                setActiveIndex((idx) => (idx + 1) % suggestions.length);
              }
            } else if (event.key === "ArrowUp" && suggestions.length > 0) {
              event.preventDefault();
              setActiveIndex((idx) => (idx <= 0 ? suggestions.length - 1 : idx - 1));
            } else if (event.key === "Enter") {
              if (showDropdown && activeIndex >= 0 && suggestions[activeIndex]) {
                event.preventDefault();
                selectSuggestion(suggestions[activeIndex]);
              } else {
                // Commit immediately on Enter without forcing reload
                commitNow(chips, inputValue);
                setOpen(false);
              }
            } else if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setActiveIndex(-1);
            } else if (event.key === "Backspace" && !inputValue && chips.length > 0) {
              removeChip(chips[chips.length - 1]);
            }
          }}
          sx={{
            flex: "1 1 110px",
            minWidth: 90,
            border: 0,
            outline: 0,
            p: 0.5,
            font: "inherit",
            fontSize: "0.94rem",
            color: "text.primary",
            bgcolor: "transparent",
            "&::-webkit-search-cancel-button": { display: "none" },
          }}
        />

        {loading && <CircularProgress size={16} aria-label="Buscando sugerencias" />}

        {hasAnyValue && (
          <IconButton
            type="button"
            size="small"
            aria-label="Limpiar búsqueda"
            onClick={(event) => {
              event.stopPropagation();
              clearAll();
            }}
            sx={{ p: 0.4, color: "text.secondary", "&:hover": { color: "#9a3f2c" } }}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        )}
      </Box>

      {showDropdown && (
        <Paper
          id={listId}
          role="listbox"
          aria-label="Sugerencias de búsqueda"
          elevation={6}
          sx={{
            position: "absolute",
            zIndex: 35,
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            maxHeight: 320,
            overflowY: "auto",
            borderRadius: 2,
            border: "1px solid #d5e0da",
            p: 0.75,
            pointerEvents: suggestions.length > 0 ? "auto" : "none",
          }}
        >
          {loading ? (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ px: 1.5, py: 1.25 }}
              role="status"
            >
              Buscando sugerencias…
            </Typography>
          ) : fetchError ? (
            <Typography variant="body2" color="error.main" sx={{ px: 1.5, py: 1.25 }} role="alert">
              No se pudieron cargar sugerencias. Puedes seguir buscando con tu texto.
            </Typography>
          ) : suggestions.length === 0 ? (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ px: 1.5, py: 1.25 }}
              role="status"
            >
              Sin sugerencias para «{inputValue.trim()}».
            </Typography>
          ) : (
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 0.25 }}>
              {suggestions.map((item, index) => (
                <Box component="li" key={item.id} role="presentation">
                  <ButtonBase
                    type="button"
                    role="option"
                    id={`${listId}-${index}`}
                    aria-selected={activeIndex === index}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSuggestion(item)}
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1.25,
                      px: 1.25,
                      py: 0.9,
                      borderRadius: 1.25,
                      textAlign: "left",
                      bgcolor: activeIndex === index ? "#edf4ef" : "transparent",
                      "&:hover": { bgcolor: "#f3f7f4" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.1, minWidth: 0 }}>
                      <Box
                        component="span"
                        sx={{
                          color: "#205948",
                          display: "inline-flex",
                          flexShrink: 0,
                        }}
                      >
                        {suggestionIcon(item.kind)}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 700,
                            color: "#153c32",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.label}
                        </Typography>
                        {item.subtitle && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "block",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.subtitle}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                    {item.filterKey && (
                      <Chip
                        size="small"
                        label="Filtro"
                        sx={{
                          height: 20,
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          bgcolor: "#fff1e7",
                          color: "#9a3f2c",
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </ButtonBase>
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
}
