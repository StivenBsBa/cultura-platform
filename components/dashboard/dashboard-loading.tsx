import { LinearProgress, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export function DashboardLoading({ label }: { label: string }) {
  return (
    <PageContainer component="main">
      <Typography component="p" role="status" color="text.secondary" sx={{ mb: 1.5 }}>
        {label}
      </Typography>
      <LinearProgress aria-label={label} />
    </PageContainer>
  );
}
