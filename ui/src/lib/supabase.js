import { createClient } from "@supabase/supabase-js";
import { getAuthStatusApi } from "../api/authApi";

let clientPromise = null;
let credentialsPromise = null;
const callbackResultCache = new Map();

async function resolveSupabaseCredentials() {
  if (!credentialsPromise) {
    credentialsPromise = (async () => {
      const envUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
      const envAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

      if (envUrl && envAnonKey) {
        return { url: envUrl.replace(/\/+$/, ""), anonKey: envAnonKey };
      }

      const response = await getAuthStatusApi();
      const supabaseConfig = response.data?.supabase;

      if (
        !supabaseConfig?.configured ||
        !supabaseConfig.url ||
        !supabaseConfig.anonKey
      ) {
        return null;
      }

      return {
        url: supabaseConfig.url.replace(/\/+$/, ""),
        anonKey: supabaseConfig.anonKey,
      };
    })().catch((error) => {
      credentialsPromise = null;
      throw error;
    });
  }

  return credentialsPromise;
}

export async function isGoogleProviderEnabled() {
  const creds = await resolveSupabaseCredentials();
  if (!creds) return false;

  try {
    const response = await fetch(`${creds.url}/auth/v1/settings`, {
      headers: { apikey: creds.anonKey },
    });
    if (!response.ok) return true;
    const settings = await response.json();
    return settings?.external?.google !== false;
  } catch {
    return true;
  }
}

export async function getSupabaseClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const creds = await resolveSupabaseCredentials();
      if (!creds) {
        clientPromise = null;
        return null;
      }

      return createClient(creds.url, creds.anonKey, {
        auth: {
          flowType: "pkce",
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: false,
        },
      });
    })().catch((error) => {
      clientPromise = null;
      throw error;
    });
  }

  return clientPromise;
}

export async function resolveOAuthCallbackSession(callbackKey) {
  if (callbackResultCache.has(callbackKey)) {
    return callbackResultCache.get(callbackKey);
  }

  const pending = (async () => {
    const supabase = await getSupabaseClient();
    if (!supabase) {
      throw new Error("Google sign-in is not configured on the server.");
    }

    const { data, error } = await supabase.auth.getSession();
    if (error) {
      throw error;
    }

    if (data?.session?.access_token) {
      return { supabase, session: data.session };
    }

    const searchParams = new URLSearchParams(window.location.search);
    const code = searchParams.get("code");
    if (code) {
      const { data: exchangeData, error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        throw exchangeError;
      }
      if (exchangeData?.session?.access_token) {
        return { supabase, session: exchangeData.session };
      }
    }

    throw new Error("Could not complete Google sign-in session.");
  })();

  callbackResultCache.set(callbackKey, pending);

  try {
    return await pending;
  } catch (error) {
    callbackResultCache.delete(callbackKey);
    throw error;
  }
}
