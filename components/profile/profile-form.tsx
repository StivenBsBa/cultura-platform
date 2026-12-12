"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUploader } from "@/components/admin/image-uploader";
import { FormField, Input } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { Alert, Avatar, Box, Typography } from "@mui/material";
export function ProfileForm({
  id,
  name,
  image,
}: {
  id: string;
  name: string;
  image?: string | null;
}) {
  const [currentName, setName] = useState(name);
  const [currentImage, setImage] = useState(image ?? "");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploaderResetKey, setUploaderResetKey] = useState(0);
  const router = useRouter();
  const changed = currentName !== name || currentImage !== (image ?? "");
  function cancel() {
    setName(name);
    setImage(image ?? "");
    setStatus("");
    setUploaderResetKey((key) => key + 1);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setStatus("");
    try {
      const response = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: currentName, image: currentImage || null }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus(result?.error?.message ?? "No fue posible guardar los cambios.");
        return;
      }
      setStatus("Perfil actualizado correctamente.");
      router.refresh();
    } catch {
      setStatus("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Box
      component="form"
      onSubmit={submit}
      sx={{
        display: "grid",
        gap: 2,
        p: { xs: 2, sm: 2.5 },
        bgcolor: "background.paper",
        border: "1px solid #dde4df",
        borderRadius: 1.5,
        boxShadow: "0 8px 24px rgba(21,60,50,0.07)",
      }}
    >
      <Box sx={{ pb: 1, borderBottom: "1px solid #edf0ed" }}>
        <Typography component="h2" variant="h5" sx={{ fontWeight: 800 }}>
          Editar información
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Actualiza cómo aparece tu identidad en el perfil y las publicaciones.
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) 220px" },
          alignItems: "start",
          gap: 2.5,
        }}
      >
        <FormField
          label="Nombre visible"
          htmlFor="profile-name"
          hint="Este nombre se mostrará en tu perfil y en tus publicaciones."
        >
          <Input
            id="profile-name"
            value={currentName}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={100}
            required
            autoComplete="name"
          />
        </FormField>

        <Box sx={{ display: "grid", justifyItems: { xs: "start", sm: "center" }, gap: 1 }}>
          <Typography component="p" sx={{ m: 0, fontWeight: 600 }}>
            Vista previa
          </Typography>
          {currentImage ? (
            <Box
              component="img"
              src={currentImage}
              alt="Vista previa del avatar"
              width={112}
              height={112}
              sx={{
                width: 112,
                height: 112,
                maxWidth: 112,
                maxHeight: 112,
                borderRadius: "50%",
                objectFit: "cover",
                objectPosition: "center",
                border: "4px solid #edf3ef",
              }}
            />
          ) : (
            <Avatar
              sx={{
                width: 112,
                height: 112,
                bgcolor: "#dfeae4",
                color: "#205948",
                fontWeight: 800,
              }}
            >
              {currentName.slice(0, 1).toUpperCase()}
            </Avatar>
          )}
        </Box>
      </Box>

      <Box sx={{ display: "grid", gap: 1, pt: 1, borderTop: "1px solid #edf0ed" }}>
        <Typography component="p" sx={{ m: 0, fontWeight: 700 }}>
          Cambiar avatar
        </Typography>
        <Typography variant="caption" color="text.secondary">
          JPG, PNG o WebP. Máximo 5 MB. El recorte será circular.
        </Typography>
        <ImageUploader key={uploaderResetKey} kind="USER" entityId={id} onUploaded={setImage} />
      </Box>
      {status && (
        <Alert severity={status.includes("correctamente") ? "success" : "error"} role="status">
          {status}
        </Alert>
      )}
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 1.5,
          pt: 1,
          borderTop: "1px solid #edf0ed",
        }}
      >
        <Button type="button" variant="outline" onClick={cancel} disabled={loading || !changed}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading || !changed} loading={loading}>
          Guardar cambios
        </Button>
      </Box>
    </Box>
  );
}
