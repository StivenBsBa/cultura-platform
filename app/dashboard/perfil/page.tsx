import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Mi perfil" };
import { requireUser } from "@/lib/auth/guards";
import { canCreateContent, canManageUsers } from "@/lib/permissions";
import { userService } from "@/lib/services/user.service";
import { userRepository } from "@/lib/repositories/user.repository";
import { categoryRepository } from "@/lib/repositories/category.repository";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { locationRepository } from "@/lib/repositories/location.repository";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ProfileOverview } from "@/components/profile/profile-overview";

export default async function ProfilePage() {
  const actor = await requireUser("/dashboard/perfil");
  const create = canCreateContent(actor);
  const manage = canManageUsers(actor);
  const [user, stats, cities, users, categories, media] = await Promise.all([
    userService.me(actor.id),
    userService.profileStats(actor.id, create),
    locationRepository.cityOptions(),
    manage ? userRepository.countManaged(actor.id) : 0,
    manage ? categoryRepository.count() : 0,
    manage ? mediaRepository.count() : 0,
  ]);
  if (!user) redirect("/login");

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Mi perfil"
        description="Revisa tus datos de cuenta y actualiza tu información personal o avatar."
      />
      <ProfileOverview
        permissions={{ create, manage }}
        cities={cities.map((c) => ({ id: c.id, name: `${c.name}, ${c.region.name}` }))}
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
          bio: user.bio,
          organization: user.organization,
          phone: user.phone,
          website: user.website,
          socialLinks: user.socialLinks,
          cityId: user.cityId,
          cityName: user.city ? `${user.city.name}, ${user.city.region.name}` : null,
          lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        }}
        summary={{
          events: stats.events,
          places: stats.places,
          published: stats.published,
          favorites: stats.favorites,
          users,
          categories,
          media,
        }}
      />
    </PageContainer>
  );
}
