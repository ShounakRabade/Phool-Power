"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

export const supabaseBrowser = () => createBrowserClient<Database>(env.url, env.key);
