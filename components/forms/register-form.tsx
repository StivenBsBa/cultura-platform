"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FieldError, Input } from "@/components/ui/form-field";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { internalCallbackUrl } from "@/lib/auth/callback-url";
import { z } from "zod";
import { Box, Typography } from "@mui/material";

const registerFormSchema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre."),
    email: z.string().trim().email("Correo inválido."),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });
type RegisterDialog = { onLogin: () => void; onRegistered: (email: string) => void };
export function RegisterForm({ dialog }: { dialog?: RegisterDialog }) {
  const { status } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = internalCallbackUrl(params.get("callbackUrl"));
  useEffect(() => {
    if (!dialog && status === "authenticated") router.replace("/dashboard");
  }, [dialog, status, router]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = registerFormSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = form.elements.namedItem(String(issue?.path[0] ?? ""));
      if (field instanceof HTMLInputElement) field.focus();
      setError(issue?.message ?? "Revisa los datos.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: parsed.data.name,
          email: parsed.data.email,
          password: parsed.data.password,
        }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok) {
        if (dialog) {
          dialog.onRegistered(parsed.data.email);
          return;
        }
        const query = new URLSearchParams({ registered: "1", callbackUrl });
        router.replace(`/login?${query}`);
      } else if (response.status === 409)
        setError("Este correo ya está registrado. Usa otro correo o inicia sesión.");
      else if (response.status === 429)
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
        width: dialog ? "100%" : "min(100%, 420px)",
        minWidth: 0,
        display: "grid",
        gap: 2,
        p: dialog ? 0 : 2.5,
        bgcolor: "background.paper",
        borderRadius: 1.5,
        boxShadow: dialog ? 0 : 1,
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
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" loading={loading}>
        Registrarme
      </Button>
      <Typography component="p" color="text.secondary">
        ¿Ya tienes cuenta?{" "}
        {dialog ? (
          <Button type="button" variant="ghost" disabled={loading} onClick={dialog.onLogin}>
            Ingresar
          </Button>
        ) : (
          <Link
            href={{ pathname: "/login", query: { callbackUrl } }}
            style={{ textDecoration: "underline" }}
          >
            Ingresar
          </Link>
        )}
      </Typography>
    </Box>
  );
}
