import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = [/^\/login/, /^\/api\/webhooks\//, /^\/api\/hooks\//, /^\/api\/cron\//, /^\/api\/mcp\//, /^\/c\//, /^\/f\//, /^\/api\/forms\//, /^\/share-target$/, /^\/sw\.js$/, /^\/manifest/, /^\/icon/];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await sb.auth.getUser();
  const path = req.nextUrl.pathname;
  if (!user && !PUBLIC.some((r) => r.test(path))) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = "";
    if (path !== "/") url.searchParams.set("next", path + req.nextUrl.search); // come back here after signing in
    return NextResponse.redirect(url);
  }
  if (user && path === "/login") { const url = req.nextUrl.clone(); url.pathname = "/"; return NextResponse.redirect(url); }
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|webmanifest)$).*)"] };
