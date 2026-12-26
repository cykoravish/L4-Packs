import { connectPatreonPage, disconnectPatreon, getPatreonEnv, premiumState } from "@/db/queries/premium";
import { getActor, isFresh, type Actor } from "@/lib/guard";
import { authorizeUrl, connectMember, handleWebhook, patreonReady, type PatreonEnv } from "@/lib/patreon";
import { isActive, isOwner } from "@/lib/permissions";
import { CATALOG_TAG } from "@/lib/site-cache";
import { readToken, signToken } from "@/lib/upload-core";
import { json, sameOrigin } from "@/lib/site-api";
import { revalidateTag } from "next/cache";

/**
 * Patreon ke saare raaste (Phase 8), ek hi file mein (Worker chhota rahe):
 * GET  connect        member "Connect Patreon" → Patreon ka page
 * GET  connect-page   owner "Connect Patreon page" → Patreon ka page
 * GET  callback       dono yahin wapas aate hain. `state` signed hai aur usi login ka: kisi aur ka link khol ke
 *                     apna Patreon doosre ke account mein nahi jod sakta
 * GET  status         Account → Subscription
 * POST disconnect     member apna Patreon hataye
 * POST webhook        Patreon khud bhejta hai (signature check lib/patreon.ts mein, login nahi)
 */
type Ctx = RouteContext<"/api/patreon/[step]">;
type State = { user: string; kind: "member" | "owner"; exp: number };

const MEMBER_PAGE = "/account/subscription";
const OWNER_PAGE = "/admin/premium";
const go = (env: PatreonEnv, path: string) => new Response(null, { status: 302, headers: { location: `${env.BETTER_AUTH_URL}${path}`, "cache-control": "no-store" } });

export async function GET(req: Request, { params }: Ctx) {
  const { step } = await params;
  const actor = await getActor();
  if (step === "status") {
    if (!actor) return json({ ok: false }, 401);
    const { premium, patreon, gift } = await premiumState(actor.id);
    return json({ ok: true, premium, patreon, gift: gift && { until: gift.until } });
  }
  const env = await getPatreonEnv();
  if (step === "connect" || step === "connect-page") {
    const kind = step === "connect" ? "member" : "owner";
    if (!actor) return go(env, MEMBER_PAGE); // login card wahin hai
    if (!isActive(actor)) return go(env, MEMBER_PAGE);
    if (kind === "owner" && !(isOwner(actor) && isFresh(actor))) return go(env, OWNER_PAGE);
    if (!patreonReady(env)) return go(env, kind === "owner" ? OWNER_PAGE : `${MEMBER_PAGE}?patreon=off`);
    const state = await signToken(env, "patreon", { user: actor.id, kind }, 15 * 60_000);
    return new Response(null, { status: 302, headers: { location: authorizeUrl(env, kind, state), "cache-control": "no-store" } });
  }
  if (step === "callback") return callback(req, env, actor);
  return json({ ok: false }, 404);
}

async function callback(req: Request, env: PatreonEnv, actor: Actor | null) {
  const q = new URL(req.url).searchParams;
  const state = await readToken<State>(env, q.get("state"), "patreon");
  const page = state?.kind === "owner" ? OWNER_PAGE : MEMBER_PAGE;
  const back = (result: string) => go(env, `${page}?patreon=${result}`);
  if (!state || !actor || !isActive(actor) || actor.id !== state.user) return back("expired");
  const code = q.get("code");
  if (!code) return back("cancelled");
  try {
    if (state.kind === "owner") {
      await connectPatreonPage(actor, code);
      revalidateTag(CATALOG_TAG, "max");
      return back("page");
    }
    return back(await connectMember(env, actor.id, code));
  } catch (e) {
    console.error("[patreon] callback", e instanceof Error ? e.message : e);
    return back("failed");
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { step } = await params;
  if (step === "webhook") {
    const body = await req.text();
    if (body.length > 1_000_000) return json({ ok: false }, 413);
    const status = await handleWebhook(await getPatreonEnv(), body, req.headers.get("x-patreon-signature"), req.headers.get("x-patreon-event") ?? "");
    return json({ ok: status === 200 }, status);
  }
  if (step === "disconnect") {
    if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
    const actor = await getActor();
    if (!actor) return json({ ok: false, message: "Log in first." }, 401);
    await disconnectPatreon(actor.id);
    return json({ ok: true });
  }
  return json({ ok: false }, 404);
}
