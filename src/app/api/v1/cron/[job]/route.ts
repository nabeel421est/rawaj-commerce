import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { runJob } from "@/lib/jobs";

/** For hosts without a long-running worker: call with header Authorization: Bearer CRON_SECRET */
export async function POST(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!secret || !safeEqual(auth, secret)) return new Response("forbidden", { status: 403 });
  const { job } = await params;
  try { return Response.json({ ok: true, result: await runJob(job, await req.json().catch(() => ({}))) }); }
  catch (e) { return Response.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}
