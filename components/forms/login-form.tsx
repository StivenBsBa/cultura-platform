"use client";
import Link from "next/link";
import { internalCallbackUrl } from "@/lib/auth/callback-url";
import { Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Box, IconButton, Typography } from "@mui/material";
import { Button } from "@/components/ui/button";
import { FieldError, Input } from "@/components/ui/form-field";
type LoginDialog = { email?: string; onLogin: () => void; onRegister: () => void };
export function LoginForm({ dialog }: { dialog?: LoginDialog }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const params = useSearchParams();
  const router = useRouter();
  const callbackUrl = internalCallbackUrl(params.get("callbackUrl"));
  const registered = dialog ? Boolean(dialog.email) : params.get("registered") === "1";
  const passwordChanged = !dialog && params.get("passwordChanged") === "1";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = new FormData(event.currentTarget);
      const email = data.get("email");
      const password = data.get("password");
      if (typeof email !== "string" || typeof password !== "string") {
        setError("Ingresa tu correo y contraseña.");
        return;
      }
      const result = await signIn("credentials", { email, password, redirect: false, callbackUrl });
      if (!result?.ok) {
        setError("Correo o contraseña incorrectos.");
        return;
      }
      if (dialog) {
        if (formRef.current) dialog.onLogin();
        else router.refresh();
        return;
      }
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setError("No fue posible iniciar sesión. Verifica tu conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Box
      component="form"
      ref={formRef}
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
            Bienvenido nuevamente
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Ingresa con tu correo y contraseña para continuar.
          </Typography>
        </Box>
      )}
      {registered && (
        <Typography component="p" role="status">
          Cuenta creada. Inicia sesión para continuar.
        </Typography>
      )}
      {passwordChanged && (
        <Typography component="p" role="status">
          Contraseña actualizada. Inicia sesión con tu nueva contraseña.
        </Typography>
      )}
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Correo electrónico
        <Input
          name="email"
          defaultValue={dialog?.email}
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
        />
      </Box>
      <Box sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        <Box
          component="label"
          htmlFor="login-password"
          sx={{ display: "flex", justifyContent: "space-between" }}
        >
          <span>Contraseña</span>
        </Box>
        <Box sx={{ display: "flex", minWidth: 0 }}>
          <Input
            id="login-password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <IconButton
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </IconButton>
        </Box>
      </Box>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" loading={loading}>
        Ingresar
      </Button>
      <Typography component="p" color="text.secondary">
        ¿No tienes cuenta?{" "}
        {dialog ? (
          <Button type="button" variant="ghost" disabled={loading} onClick={dialog.onRegister}>
            Registrarse
          </Button>
        ) : (
          <Link
            href={{ pathname: "/registro", query: { callbackUrl } }}
            style={{ textDecoration: "underline" }}
          >
            Registrarse
          </Link>
        )}
      </Typography>
    </Box>
  );
}
