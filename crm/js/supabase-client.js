import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js?v=202612212047";
// Pinned on purpose: a new release only goes live when someone changes this line and tests it.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
