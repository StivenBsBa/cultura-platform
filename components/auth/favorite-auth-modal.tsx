"use client";
import { useState } from "react";
import { Typography } from "@mui/material";
import { LoginForm } from "@/components/forms/login-form";
import { RegisterForm } from "@/components/forms/register-form";
import { Modal } from "@/components/ui/modal";

type Props = { type: "event" | "place"; onClose: () => void; onLogin: () => void };
export function FavoriteAuthModal({ type, onClose, onLogin }: Props) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState<string>();
  return (
    <Modal title={register ? "Crea tu cuenta" : "Iniciar sesión"} onClose={onClose} size="sm">
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Al ingresar, guardaremos este {type === "event" ? "evento" : "lugar"} en tus favoritos.
      </Typography>
      {register ? (
        <RegisterForm
          dialog={{
            onLogin: () => setRegister(false),
            onRegistered: (value) => {
              setEmail(value);
              setRegister(false);
            },
          }}
        />
      ) : (
        <LoginForm dialog={{ email, onLogin, onRegister: () => setRegister(true) }} />
      )}
    </Modal>
  );
}
