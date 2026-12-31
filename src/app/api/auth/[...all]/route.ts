import { getAuth } from "@/lib/auth";

/**
 * Better Auth ke sirf woh raaste jo site use karti hai, baaki sab 404. Library ke saath aur bhi khule aate hain: update-user
 * se koi bhi member apna naam "L4 Team" aur photo koi bhi link kar sakta tha (naam + photo sirf Discord se aane chahiye).
 * auth-client.ts mein naya kaam use karo toh uska raasta yahan jodo.
 */
const ALLOWED = new Set(["get-session", "sign-in/social", "callback/discord", "sign-out", "revoke-other-sessions", "error"]);

async function handler(request: Request) {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth\//, "").replace(/\/+$/, "");
  if (!ALLOWED.has(path)) return new Response("Not found", { status: 404 });
  const auth = await getAuth();
  return auth.handler(request);
}

export { handler as GET, handler as POST };
