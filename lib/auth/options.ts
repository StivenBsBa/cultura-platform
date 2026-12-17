import { createHash } from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { userRepository } from "@/lib/repositories/user.repository";
import { clientIp } from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";
import { z } from "zod";
import { hashPassword, verifyPassword } from "./password";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(1).max(128),
});
const passwordVersion = (hash: string) => createHash("sha256").update(hash).digest("hex");

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const forwarded = request?.headers?.["x-forwarded-for"];
        const realIp = request?.headers?.["x-real-ip"];
        const headers = new Headers();
        if (typeof forwarded === "string") headers.set("x-forwarded-for", forwarded);
        if (typeof realIp === "string") headers.set("x-real-ip", realIp);
        const network = clientIp({ headers });
        if (!(await rateLimit("login:network:" + network, 120, 60)).allowed) return null;
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const identity = createHash("sha256").update(email).digest("hex");
        if (!(await rateLimit("login:account:" + identity, 20, 60)).allowed) return null;
        const user = await userRepository.findAuthByEmail(email);
        if (!user) {
          // Keep the expensive Argon2 work on both paths, without a reusable dummy credential.
          await hashPassword(password);
          return null;
        }
        if (!(await verifyPassword(user.passwordHash, password))) return null;
        await userRepository.recordLogin?.(user.id).catch(() => {});
        return {
          id: user.id,
          passwordVersion: passwordVersion(user.passwordHash),
          name: user.name,
          email: user.email,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    redirect({ url, baseUrl }) {
      try {
        const target = new URL(url, baseUrl);
        if (
          target.origin === new URL(baseUrl).origin &&
          !target.username &&
          !target.password &&
          !target.pathname.startsWith("//")
        )
          return target.href;
      } catch {
        // Invalid callback URLs fall back to the configured application origin.
      }
      return baseUrl;
    },
    jwt: async ({ token, user }) => {
      if (user) {
        token.passwordVersion = user.passwordVersion;
        token.role = user.role;
        token.mustChangePassword = user.mustChangePassword;
      }
      if (!user) {
        if (!token.sub || !token.passwordVersion) throw new Error("Session revoked");
        const current = await userRepository.findSessionById(token.sub);
        if (!current || passwordVersion(current.passwordHash) !== token.passwordVersion)
          throw new Error("Session revoked");
        token.name = current.name;
        token.email = current.email;
        token.role = current.role;
        token.mustChangePassword = current.mustChangePassword;
      }
      return token;
    },
    session: ({ session, token }) => {
      if (session.user) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.mustChangePassword = token.mustChangePassword;
      }
      return session;
    },
  },
};
