"use client";
import { useState } from "react";
import { UserProfileModal } from "@/components/profile/user-profile-modal";
import { EntityCard } from "@/components/ui/entity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useRouter } from "next/navigation";
import { Avatar, Box, Chip, Paper, Typography } from "@mui/material";
type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string | Date;
  image?: string | null;
};
export function UsersTable({ initial }: { initial: User[] }) {
  const [users, setUsers] = useState(initial);
  const [selected, setSelected] = useState<User | null>(null);
  const router = useRouter();
  return (
    <Paper component="section" sx={{ p: 2.5, borderRadius: 1.5, boxShadow: 1 }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "repeat(3,minmax(220px,1fr))",
            xl: "repeat(4,minmax(220px,1fr))",
          },
          gap: 2,
        }}
      >
        {users.map((user) => (
          <EntityCard
            key={user.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelected(user)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSelected(user);
              }
            }}
          >
            <Avatar
              src={user.image ?? undefined}
              alt=""
              sx={{ width: 40, height: 40, bgcolor: "secondary.main" }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </Avatar>
            <Typography component="h3" variant="h6" sx={{ overflowWrap: "anywhere" }}>
              {user.name}
            </Typography>
            <Typography className="entity-card-summary" sx={{ overflowWrap: "anywhere" }}>
              {user.email}
            </Typography>
            <Chip
              size="small"
              variant="outlined"
              color={
                user.role === "ADMIN"
                  ? "error"
                  : user.role === "MODERATOR"
                    ? "warning"
                    : user.role === "CREATOR"
                      ? "secondary"
                      : "default"
              }
              label={
                {
                  USER: "Usuario",
                  CREATOR: "Creador",
                  MODERATOR: "Moderador",
                  ADMIN: "Administrador",
                }[user.role] ?? user.role
              }
            />
            <Typography className="entity-card-meta">
              Registro:{" "}
              {new Intl.DateTimeFormat("es-CO", {
                dateStyle: "medium",
                timeZone: "America/Bogota",
              }).format(new Date(user.createdAt))}
            </Typography>
          </EntityCard>
        ))}
      </Box>
      {users.length === 0 && (
        <EmptyState>No hay usuarios que coincidan con la búsqueda.</EmptyState>
      )}
      {selected && (
        <UserProfileModal
          key={selected.id}
          open
          user={selected}
          admin
          onClose={() => setSelected(null)}
          onSaved={(updated) => {
            setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
            setSelected(updated);
            router.refresh();
          }}
          onDeleted={(id) => {
            setUsers((current) => current.filter((item) => item.id !== id));
            setSelected(null);
            router.refresh();
          }}
        />
      )}
    </Paper>
  );
}
