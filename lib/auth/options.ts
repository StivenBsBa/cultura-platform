import { createHash } from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { userRepository } from "@/lib/repositories/user.repository";
import { verifyPassword } from "./password";

const passwordVersion = (hash: string) => createHash("sha256").update(hash).digest("hex");

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        if (!email || !credentials?.password) return null;
        const user = await userRepository.findAuthByEmail(email);
        if (!user || !(await verifyPassword(user.passwordHash, credentials.password))) return null;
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
