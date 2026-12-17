"use client";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Textarea } from "@/components/ui/form-field";
import { CityAutocomplete } from "@/components/public/city-autocomplete";
import { SocialLinksField } from "@/components/ui/social-links-field";
import type { PlaceSocialLinks } from "@/lib/content/place-attributes";
import type { CityDraft } from "@/lib/validations/common";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { internalCallbackUrl } from "@/lib/auth/callback-url";
import { z } from "zod";
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from "@mui/material";
import { ChevronDown } from "lucide-react";

const registerFormSchema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre."),
    email: z.string().trim().email("Correo inválido."),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirmPassword: z.string(),
    organization: z.string().trim().max(120, "Máximo 120 caracteres.").optional(),
    phone: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || /^[+0-9()\s-]{7,30}$/.test(v),
        "Ingresa un número de teléfono válido.",
      )
      .optional(),
    website: z
      .string()
      .trim()
      .refine((v) => {
        if (v === "") return true;
        try {
          return ["http:", "https:"].includes(new URL(v).protocol);
        } catch {
          return false;
        }
      }, "El sitio web debe iniciar con http:// o https://.")
      .optional(),
    cityId: z.string().trim().optional(),
    bio: z.string().trim().max(300, "Máximo 300 caracteres.").optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });
type RegisterDialog = { onLogin: () => void; onRegistered: (email: string) => void };
type CityOption = { id: string; label: string };
export function RegisterForm({
  dialog,
  cities = [],
}: {
  dialog?: RegisterDialog;
  cities?: CityOption[];
}) {
  const { status } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = internalCallbackUrl(params.get("callbackUrl"));
  useEffect(() => {
    if (!dialog && status === "authenticated") router.replace("/dashboard");
  }, [dialog, status, router]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cityId, setCityId] = useState("");
  const [cityDraft, setCityDraft] = useState<CityDraft | null>(null);
  const [socialLinks, setSocialLinks] = useState<PlaceSocialLinks | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = registerFormSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = form.elements.namedItem(String(issue?.path[0] ?? ""));
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.focus();
      setError(issue?.message ?? "Revisa los datos.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      };
      if (parsed.data.organization) payload.organization = parsed.data.organization;
      if (parsed.data.phone) payload.phone = parsed.data.phone;
      if (parsed.data.website) payload.website = parsed.data.website;
      if (socialLinks) payload.socialLinks = socialLinks;
      if (cityDraft) payload.cityDraft = cityDraft;
      else if (cityId) payload.cityId = cityId;
      if (parsed.data.bio) payload.bio = parsed.data.bio;

      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (response.ok) {
        if (dialog) {
          dialog.onRegistered(parsed.data.email);
          return;
        }
        const query = new URLSearchParams({ registered: "1", callbackUrl });
        router.replace(`/login?${query}`);
      } else if (response.status === 429)
        setError("Demasiados intentos. Espera unos minutos antes de intentarlo de nuevo.");
      else
        setError(
          result?.error?.fields?.email ??
            result?.error?.fields?.password ??
            result?.error?.message ??
            "No fue posible crear la cuenta.",
        );
    } catch {
      setError("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Box
      component="form"
      onSubmit={submit}
      sx={{
        width: "100%",
        minWidth: 0,
        display: "grid",
        gap: 2,
        p: 0,
      }}
    >
      {!dialog && (
        <Box sx={{ pb: 1, borderBottom: "1px solid #edf0ed" }}>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 800 }}>
            Crea tu cuenta
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Completa tus datos para guardar favoritos y participar en Cultura Platform.
          </Typography>
        </Box>
      )}
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Nombre
        <Input name="name" placeholder="Nombre y apellido" autoComplete="name" required />
      </Box>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Correo electrónico
        <Input name="email" type="email" autoComplete="email" spellCheck={false} required />
      </Box>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Contraseña
        <Input
          name="password"
          placeholder="Mínimo 8 caracteres"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </Box>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Confirmar contraseña
        <Input
          name="confirmPassword"
          placeholder="Repite la contraseña"
          type="password"
          autoComplete="new-password"
          required
        />
      </Box>
      <Accordion
        disableGutters
        elevation={0}
        slotProps={{ transition: { unmountOnExit: false } }}
        sx={{
          border: "1px solid #e2e8e4",
          borderRadius: "10px !important",
          bgcolor: "#fafaf7",
          "&::before": { display: "none" },
        }}
      >
        <AccordionSummary expandIcon={<ChevronDown size={18} aria-hidden="true" />}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Agregar datos adicionales ahora (opcional)
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ display: "grid", gap: 1.5, pt: 0 }}>
          <Box
            component="label"
            sx={{ display: "grid", gap: 0.5, fontWeight: 600, fontSize: "0.9rem" }}
          >
            Organización o colectivo (opcional)
            <Input
              name="organization"
              maxLength={120}
              placeholder="Ej. Colectivo cultural o museo"
            />
          </Box>
          <CityAutocomplete
            label="Ciudad (opcional)"
            cities={cities}
            onChange={(selection) => {
              setCityId(selection.cityId ?? "");
              setCityDraft(selection.cityDraft);
            }}
          />
          <Box
            component="label"
            sx={{ display: "grid", gap: 0.5, fontWeight: 600, fontSize: "0.9rem" }}
          >
            Teléfono / WhatsApp (opcional)
            <Input name="phone" type="tel" maxLength={30} placeholder="Ej. +57 300 123 4567" />
          </Box>
          <Box
            component="label"
            sx={{ display: "grid", gap: 0.5, fontWeight: 600, fontSize: "0.9rem" }}
          >
            Sitio web principal (opcional)
            <Input name="website" type="url" maxLength={255} placeholder="https://tu-sitio.org" />
          </Box>
          <SocialLinksField
            label="Redes sociales (opcional)"
            value={socialLinks}
            disabled={loading}
            onChange={setSocialLinks}
          />
          <Box
            component="label"
            sx={{ display: "grid", gap: 0.5, fontWeight: 600, fontSize: "0.9rem" }}
          >
            Biografía corta (opcional)
            <Textarea
              name="bio"
              rows={2}
              maxLength={300}
              placeholder="Cuéntanos brevemente sobre ti o tu labor cultural…"
            />
          </Box>
        </AccordionDetails>
      </Accordion>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" loading={loading}>
        Registrarme
      </Button>
      {dialog && (
        <Typography component="p" color="text.secondary">
          ¿Ya tienes cuenta?{" "}
          <Button type="button" variant="ghost" disabled={loading} onClick={dialog.onLogin}>
            Ingresar
          </Button>
        </Typography>
      )}
    </Box>
  );
}
