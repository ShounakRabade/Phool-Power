import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Lands here from the password reset email.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const db = await supabaseServer();
  const code = q.get("code"), hash = q.get("token_hash"), type = q.get("type");
  const { error } = code ? await db.auth.exchangeCodeForSession(code)
    : hash && type ? await db.auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType })
    : { error: true };
  redirect(error ? "/login?link=expired" : "/reset-password");
}
