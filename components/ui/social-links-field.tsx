"use client";
import { useState } from "react";
import { Box, Button as MuiButton, Chip, MenuItem, Typography } from "@mui/material";
import { Globe, Plus } from "lucide-react";
import { Input, Select } from "@/components/ui/form-field";
import {
  SOCIAL_NETWORKS,
  normalizePlaceSocialLinks,
  type PlaceSocialLinks,
  type SocialNetworkKey,
} from "@/lib/content/place-attributes";

export function SocialIcon({ network, size = 16 }: { network: SocialNetworkKey; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": true as const,
    style: { flexShrink: 0, display: "block" },
  };
  switch (network) {
    case "instagram":
      return (
        <svg {...common} style={{ ...common.style, color: "#C13584" }}>
          <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...common} style={{ ...common.style, color: "#1877F2" }}>
          <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common} style={{ ...common.style, color: "#FF0000" }}>
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common} style={{ ...common.style, color: "#111827" }}>
          <path d="M19.3 6.7a4.6 4.6 0 0 1-3.3-1.4A4.6 4.6 0 0 1 14.6 2h-3.2v13.2a2.6 2.6 0 1 1-1.8-2.5V9.5a5.8 5.8 0 1 0 5 5.7V8.4a7.8 7.8 0 0 0 4.7 1.6V6.7Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common} style={{ ...common.style, color: "#111827" }}>
          <path d="M18.2 2.25h3.3l-7.2 8.23 8.5 11.27h-6.6l-5.2-6.8-5.9 6.8H1.8l7.7-8.8L1.3 2.25h6.8l4.7 6.2 5.4-6.2Zm-1.2 17.5h1.8L6.9 4.1H5l12 15.65Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common} style={{ ...common.style, color: "#0A66C2" }}>
          <path d="M4.98 3.5a2.48 2.48 0 1 0 0 4.96 2.48 2.48 0 0 0 0-4.96ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.5c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21h-4V9Z" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg {...common} style={{ ...common.style, color: "#25D366" }}>
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.8 14.1c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-2-.1-.5-.2-1.1-.4-1.9-.7-3.3-1.4-5.4-4.8-5.6-5-.2-.2-1.3-1.8-1.3-3.4s.8-2.4 1.1-2.7c.3-.3.6-.4.9-.4h.6c.2 0 .5-.1.7.5.2.6.9 2.2 1 2.4.1.2.1.4 0 .6-.1.2-.2.4-.4.6l-.4.5c-.2.2-.3.4-.1.7.2.4.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.2.5.1.7-.1l.8-1c.2-.3.5-.2.8-.1.3.1 2.1 1 2.4 1.1.4.2.6.3.7.4.1.2.1.8-.1 1.5Z" />
        </svg>
      );
    default:
      return <Globe size={size} aria-hidden="true" color="#205948" />;
  }
}

function isValidHttpUrl(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function SocialLinksField({
  label = "Redes sociales (opcional)",
  value,
  disabled = false,
  onChange,
}: {
  label?: string;
  value: PlaceSocialLinks | null | undefined;
  disabled?: boolean;
  onChange: (next: PlaceSocialLinks | null) => void;
}) {
  const links = value ?? {};
  const available = SOCIAL_NETWORKS.filter((n) => !links[n.key]);
  const [selectedKey, setSelectedKey] = useState<SocialNetworkKey>(
    available[0]?.key ?? SOCIAL_NETWORKS[0].key,
  );
  const [urlInput, setUrlInput] = useState("");
  const [error, setError] = useState("");

  const activeKey = available.some((n) => n.key === selectedKey)
    ? selectedKey
    : (available[0]?.key ?? "other");
  const activeMeta = SOCIAL_NETWORKS.find((n) => n.key === activeKey) ?? SOCIAL_NETWORKS[0];

  function handleAdd() {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Escribe el enlace de la red social.");
      return;
    }
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    if (!isValidHttpUrl(withProtocol) || withProtocol.length > 255) {
      setError("Ingresa una URL válida (ej. https://instagram.com/tu-cuenta).");
      return;
    }
    const next: PlaceSocialLinks = { ...links, [activeKey]: withProtocol };
    onChange(next);
    setUrlInput("");
    setError("");
  }

  function handleRemove(key: SocialNetworkKey) {
    const next = { ...links };
    delete next[key];
    onChange(Object.keys(next).length > 0 ? next : null);
  }

  const entries = SOCIAL_NETWORKS.filter((n) => Boolean(links[n.key]));

  return (
    <Box sx={{ display: "grid", gap: 1, minWidth: 0 }}>
      <Typography
        component="span"
        variant="body2"
        sx={{ fontWeight: 600, color: "text.primary", fontSize: "0.95rem" }}
      >
        {label}
      </Typography>

      {available.length > 0 && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "180px minmax(0, 1fr) auto" },
            gap: 1,
            alignItems: "center",
          }}
        >
          <Select
            disabled={disabled}
            value={activeKey}
            inputProps={{ "aria-label": "Red social" }}
            onChange={(e) => {
              setSelectedKey(e.target.value as SocialNetworkKey);
              setError("");
            }}
            sx={{ height: 44 }}
          >
            {available.map((network) => (
              <MenuItem key={network.key} value={network.key}>
                <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
                  <SocialIcon network={network.key} size={16} />
                  <span>{network.label}</span>
                </Box>
              </MenuItem>
            ))}
          </Select>

          <Input
            type="url"
            disabled={disabled}
            value={urlInput}
            placeholder={activeMeta.placeholder}
            aria-label="Enlace de red social"
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
          />

          <MuiButton
            type="button"
            variant="outlined"
            disabled={disabled}
            onClick={handleAdd}
            startIcon={<Plus size={16} aria-hidden="true" />}
            sx={{
              minHeight: 44,
              px: 1.75,
              borderRadius: "10px",
              borderColor: "#205948",
              color: "#205948",
              textTransform: "none",
              fontWeight: 600,
              whiteSpace: "nowrap",
              "&:hover": { bgcolor: "#f3f8f5", borderColor: "#153c32" },
            }}
          >
            Agregar
          </MuiButton>
        </Box>
      )}

      {error && (
        <Typography variant="caption" color="error.main" role="alert">
          {error}
        </Typography>
      )}

      {entries.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, pt: 0.25 }}>
          {entries.map((network) => (
            <Chip
              key={network.key}
              size="small"
              variant="outlined"
              icon={<SocialIcon network={network.key} size={15} />}
              label={network.label}
              onDelete={disabled ? undefined : () => handleRemove(network.key)}
              sx={{
                borderColor: "#cfd8d3",
                bgcolor: "#fafaf7",
                fontWeight: 600,
                pl: 0.5,
              }}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}

export function SocialLinksDisplay({ value }: { value: unknown }) {
  const links = normalizePlaceSocialLinks(value);
  if (!links) return null;
  const entries = SOCIAL_NETWORKS.filter((n) => Boolean(links[n.key]));
  if (entries.length === 0) return null;

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
      {entries.map((network) => (
        <a
          key={network.key}
          href={links[network.key]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none" }}
        >
          <Chip
            size="small"
            clickable
            variant="outlined"
            icon={<SocialIcon network={network.key} size={15} />}
            label={network.label}
            sx={{
              borderColor: "#cfd8d3",
              bgcolor: "#ffffff",
              fontWeight: 600,
              pl: 0.5,
              "&:hover": { bgcolor: "#f3f8f5", borderColor: "#205948" },
            }}
          />
        </a>
      ))}
    </Box>
  );
}
