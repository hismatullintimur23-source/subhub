import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { siteUrl, userClient } from "@/lib/server";
import { safeNext } from "@/lib/format";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const db = await userClient();
  const code = q.get("code"), hash = q.get("token_hash");
  const { error } = code ? await db.auth.exchangeCodeForSession(code)
    : hash ? await db.auth.verifyOtp({ token_hash: hash, type: q.get("type") as EmailOtpType })
    : { error: new Error("no token") };
  return NextResponse.redirect(new URL(error ? "/auth/login" : safeNext(q.get("next")), siteUrl()));
}
