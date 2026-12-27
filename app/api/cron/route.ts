import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/server";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({}, { status: 401 });
  const { data, error } = await adminClient().rpc("auto_release");
  return NextResponse.json(error ? { error: error.message } : { released: data }, { status: error ? 500 : 200 });
}
