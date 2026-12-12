"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@mui/material";
import { Heart, Pencil } from "lucide-react";
import { UserProfileModal } from "./user-profile-modal";
import styles from "@/app/dashboard/dashboard.module.css";

const roles = {
  ADMIN: "Administrador",
  CREATOR: "Creador",
  MODERATOR: "Moderador",
  USER: "Usuario",
};

type User = {
  id: string;
  name: string;
  email: string;
  role: keyof typeof roles;
  createdAt: string;
  image?: string | null;
};

export function MyProfileCard({ initial: user, favorites }: { initial: User; favorites: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const memberSince = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(new Date(user.createdAt));
  return (
    <>
      <section className={styles.welcome} aria-labelledby="account-heading">
        <div className={styles.identity}>
          <Avatar
            src={user.image ?? undefined}
            alt="Avatar"
            sx={{
              width: { xs: 56, sm: 84 },
              height: { xs: 56, sm: 84 },
              bgcolor: "#e1eee8",
              color: "#153c32",
              fontSize: 30,
            }}
          >
            {user.name.slice(0, 1).toUpperCase()}
          </Avatar>
          <div>
            <h1 id="account-heading">Mi cuenta</h1>
            <strong>{user.name}</strong>
            <p>{user.email}</p>
          </div>
        </div>
        <p className={styles.meta}>
          {roles[user.role]} · Miembro desde {memberSince}
        </p>
        <div className={styles.actions}>
          <Link href="/dashboard/favoritos">
            <Heart size={18} aria-hidden />
            Favoritos ({favorites})
          </Link>
          <button type="button" onClick={() => setOpen(true)}>
            <Pencil size={17} aria-hidden />
            Editar perfil
          </button>
        </div>
      </section>
      {open && (
        <UserProfileModal
          open
          user={user}
          self
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
