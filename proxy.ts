import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const closed = ["/chats", "/sell", "/profile", "/wallet", "/notifications", "/favorites", "/purchases", "/sales", "/settings", "/orders", "/admin", "/auth/update-password"];

export async function proxy(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();
  let res = NextResponse.next({ request: req });
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await db.auth.getUser();
  if (!data.user && closed.some((p) => req.nextUrl.pathname.startsWith(p))) {
    const to = req.nextUrl.clone();
    to.pathname = "/auth/login";
    to.search = "?next=" + encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(to);
  }
  return res;
}
export const config = { matcher: ["/((?!_next|api/webhooks|api/cron|favicon.ico).*)"] };
