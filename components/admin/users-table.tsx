"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Avatar, Box, ButtonBase, Chip, Paper, Typography } from "@mui/material";
import { ChevronRight } from "lucide-react";
import { formatRoleLabel } from "@/lib/utils/user-role";
import { UserProfileModal, type Account } from "@/components/profile/user-profile-modal";
import { EmptyState } from "@/components/ui/empty-state";
export function UsersTable({
  initial,
  cities = [],
}: {
  initial: Account[];
  cities?: Array<{ id: string; label: string }>;
}) {
  const [selected, setSelected] = useState<Account | null>(null);
  const [message, setMessage] = useState("");
  const [refreshing, start] = useTransition();
  const router = useRouter();
  return (
    <>
      {message && (
        <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}
      {!initial.length ? (
        <EmptyState>No hay usuarios que coincidan con la búsqueda.</EmptyState>
      ) : (
        <Paper
          component="section"
          aria-label="Cuentas"
          aria-busy={refreshing}
          sx={{ border: 1, borderColor: "divider", overflow: "hidden" }}
        >
          {initial.map((user) => (
            <ButtonBase
              key={user.id}
              disabled={refreshing}
              onClick={() => {
                setMessage("");
                setSelected(user);
              }}
              sx={{
                width: "100%",
                display: "grid",
                gridTemplateColumns: {
                  xs: "40px minmax(0,1fr) 20px",
                  md: "44px minmax(0,1fr) 100px 134px 20px",
                },
                alignItems: "center",
                gap: { xs: 1, md: 2 },
                textAlign: "left",
                py: 1.75,
                px: { xs: 1.5, md: 2.5 },
                "& + &": { borderTop: 1, borderColor: "divider" },
                "&:hover": { backgroundColor: "action.hover" },
                "&:focus-visible": {
                  outline: "3px solid",
                  outlineColor: "primary.main",
                  outlineOffset: -3,
                },
              }}
            >
              <Avatar
                src={user.image ?? undefined}
                alt=""
                sx={{ alignSelf: "start", bgcolor: "secondary.main" }}
              >
                {user.name.slice(0, 1).toUpperCase()}
              </Avatar>
              <Box component="span" sx={{ overflowWrap: "anywhere" }}>
                <Typography component="span" sx={{ display: "block", fontWeight: 700 }}>
                  {user.name}
                </Typography>
                <Typography component="span" variant="body2" color="text.secondary">
                  {user.email}
                </Typography>
                {(user.organization || user.city?.name) && (
                  <Typography
                    component="span"
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mt: 0.25 }}
                  >
                    {[user.organization, user.city?.name].filter(Boolean).join(" · ")}
                  </Typography>
                )}
              </Box>
              <Chip
                component="span"
                label={formatRoleLabel(user.role)}
                variant="outlined"
                color={user.role === "CREATOR" ? "secondary" : "default"}
                size="small"
                sx={{ justifySelf: "start", gridColumn: { xs: 2, md: "auto" } }}
              />
              <Typography
                component="span"
                variant="body2"
                color="text.secondary"
                sx={{ display: { xs: "none", md: "block" } }}
              >
                Registro
                <br />
                {new Date(user.createdAt).toLocaleDateString("es-CO", {
                  timeZone: "America/Bogota",
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                })}
              </Typography>
              <Box
                component="span"
                sx={{ gridColumn: { xs: 3, md: "auto" }, gridRow: { xs: 1, md: "auto" } }}
              >
                <ChevronRight aria-hidden size={19} />
              </Box>
            </ButtonBase>
          ))}
        </Paper>
      )}
      {selected && (
        <UserProfileModal
          key={selected.id}
          user={selected}
          cities={cities}
          onClose={() => setSelected(null)}
          onDone={(message) => {
            setSelected(null);
            setMessage(message);
            start(() => router.refresh());
          }}
        />
      )}
    </>
  );
}
