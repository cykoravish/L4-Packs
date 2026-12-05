import { getAuth } from "@/lib/auth";

// Better Auth ke saare endpoints: /api/auth/sign-in/social, /api/auth/callback/discord,
// /api/auth/get-session, /api/auth/sign-out …
async function handler(request: Request) {
  const auth = await getAuth();
  return auth.handler(request);
}

export { handler as GET, handler as POST };
