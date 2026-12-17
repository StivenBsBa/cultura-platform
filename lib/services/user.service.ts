import { changeAccount } from "@/lib/repositories/admin-users.repository";
import { hashPassword } from "@/lib/auth/password";
import { userRepository } from "@/lib/repositories/user.repository";

export const userService = {
  async register(input: { name: string; email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);
    try {
      return await userRepository.create({
        name: input.name.trim(),
        email,
        passwordHash,
        // Nunca aceptar un rol proveniente del registro público.
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002")
        throw new Error("EMAIL_EXISTS");
      throw error;
    }
  },
  me: (id: string) => userRepository.findPublicById(id),
  profileStats: (id: string, includeContent = true) =>
    userRepository.profileStats(id, includeContent),
  async updateProfile(
    id: string,
    input: {
      name?: string;
      image?: string | null;
      bio?: string | null;
      organization?: string | null;
      phone?: string | null;
      website?: string | null;
      cityId?: string | null;
    },
  ) {
    const data = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.image !== undefined ? { image: input.image } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
      ...(input.organization !== undefined ? { organization: input.organization } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.website !== undefined ? { website: input.website } : {}),
      ...(input.cityId !== undefined ? { cityId: input.cityId } : {}),
    };
    if (input.image)
      return userRepository.updateProfileWithOwnedAvatar(id, { ...data, image: input.image });
    return userRepository.updateProfile(id, data);
  },
  async resetPassword(
    actorId: string,
    userId: string,
    temporaryPassword: string,
    version?: string | null,
  ) {
    if (actorId === userId) throw new Error("FORBIDDEN");
    return changeAccount(
      actorId,
      userId,
      { action: "password", passwordHash: await hashPassword(temporaryPassword) },
      version,
    );
  },
  async changeForcedPassword(id: string, password: string) {
    const user = await userRepository.findPublicById(id);
    if (!user) throw new Error("NOT_FOUND");
    if (!user.mustChangePassword) throw new Error("FORBIDDEN");
    return userRepository.finishPasswordChange(id, await hashPassword(password), user.updatedAt);
  },
};
