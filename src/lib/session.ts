import { supabase } from "@/integrations/supabase/client";

/** Stores the session the server returned after a successful login. */
export async function applySession(tokens: { access_token: string; refresh_token: string }) {
  const { error } = await supabase.auth.setSession(tokens);
  if (error) throw error;
}
