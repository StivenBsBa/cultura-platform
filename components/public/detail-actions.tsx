"use client";

import { useState } from "react";
import { Box } from "@mui/material";
import { CalendarPlus, Check, ExternalLink, Navigation, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CalendarEventPayload = {
  title: string;
  description?: string | null;
  location?: string | null;
  startsAtIso: string;
  endsAtIso: string;
};

function formatIcsDate(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function DetailActions({
  title,
  point,
  registrationUrl,
  calendarEvent,
  disabled = false,
}: {
  title: string;
  point?: { latitude: number; longitude: number };
  registrationUrl?: string | null;
  calendarEvent?: CalendarEventPayload;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (disabled || typeof window === "undefined") return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or share unavailable; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleDownloadIcs() {
    if (disabled || !calendarEvent) return;
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Cultura Platform//Agenda Cultural//ES",
      "BEGIN:VEVENT",
      `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
      `DTSTART:${formatIcsDate(calendarEvent.startsAtIso)}`,
      `DTEND:${formatIcsDate(calendarEvent.endsAtIso)}`,
      `SUMMARY:${escapeIcs(calendarEvent.title)}`,
      ...(calendarEvent.description ? [`DESCRIPTION:${escapeIcs(calendarEvent.description)}`] : []),
      ...(calendarEvent.location ? [`LOCATION:${escapeIcs(calendarEvent.location)}`] : []),
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${
      calendarEvent.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 48) || "evento"
    }.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      {registrationUrl && (
        <Button
          component="a"
          href={disabled ? undefined : registrationUrl}
          target="_blank"
          rel="noopener noreferrer"
          disabled={disabled}
          startIcon={<ExternalLink size={16} aria-hidden="true" />}
          sx={{ width: "100%" }}
        >
          Inscribirse / Boletería
        </Button>
      )}

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {calendarEvent && (
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={handleDownloadIcs}
            startIcon={<CalendarPlus size={16} aria-hidden="true" />}
            sx={{ flex: "1 1 140px", fontSize: "0.84rem" }}
          >
            Calendario (.ics)
          </Button>
        )}

        {point && (
          <Button
            component="a"
            variant="outline"
            href={
              disabled
                ? undefined
                : `https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}`
            }
            target="_blank"
            rel="noopener noreferrer"
            disabled={disabled}
            startIcon={<Navigation size={16} aria-hidden="true" />}
            sx={{ flex: "1 1 130px", fontSize: "0.84rem" }}
          >
            Cómo llegar
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={handleShare}
          startIcon={
            copied ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Share2 size={16} aria-hidden="true" />
            )
          }
          sx={{ flex: "1 1 120px", fontSize: "0.84rem" }}
        >
          {copied ? "Enlace copiado" : "Compartir"}
        </Button>
      </Box>
    </Box>
  );
}
