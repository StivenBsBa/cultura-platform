import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { canManageUsers, canModerate } from "@/lib/permissions";
import { userRepository } from "@/lib/repositories/user.repository";
import { eventRepository } from "@/lib/repositories/event.repository";
import { placeRepository } from "@/lib/repositories/place.repository";
import { categoryRepository } from "@/lib/repositories/category.repository";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ProfileOverview } from "@/components/profile/profile-overview";

export default async function ProfilePage() {
  const actor = await requireUser("/dashboard/perfil");
  const manage = canManageUsers(actor);
  const moderate = canModerate(actor);
  const pending = {
    status: "PENDING_REVIEW" as const,
    ...(manage ? {} : { author: { role: "CREATOR" as const } }),
  };
  const [user, stats, pendingEvents, pendingPlaces, users, categories, media] = await Promise.all([
    userRepository.findPublicById(actor.id),
    userRepository.profileStats(actor.id, true),
    moderate ? eventRepository.count(pending) : 0,
    moderate ? placeRepository.count(pending) : 0,
    manage ? userRepository.count(undefined, actor.id) : 0,
    manage ? categoryRepository.count() : 0,
    manage ? mediaRepository.count() : 0,
  ]);
  if (!user) redirect("/login");

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Mi perfil"
        description="Revisa tus datos de cuenta y actualiza tu nombre o avatar."
      />
      <ProfileOverview
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        }}
        summary={{
          events: stats.events,
          places: stats.places,
          published: stats.published,
          favorites: stats.favorites,
          pending: pendingEvents + pendingPlaces,
          users,
          categories,
          media,
        }}
      />
    </PageContainer>
  );
}
