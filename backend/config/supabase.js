function deriveSupabaseUrlFromDbUser() {
  const dbUser =
    process.env.user || process.env.DB_USER || process.env.PGUSER || "";
  const match = dbUser.match(/^postgres\.([a-z0-9]+)$/i);
  if (!match) return "";
  return `https://${match[1]}.supabase.co`;
}

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || deriveSupabaseUrlFromDbUser()).replace(
    /\/+$/,
    ""
  );
  const anonKey = (process.env.SUPABASE_ANON_KEY || "").trim();

  return {
    configured: Boolean(url && anonKey),
    url: url || null,
    anonKey: anonKey || null,
  };
}

export async function verifySupabaseAccessToken(accessToken) {
  const { configured, url, anonKey } = getSupabaseConfig();

  if (!configured) {
    const err = new Error(
      "Supabase Auth is not configured. Add SUPABASE_ANON_KEY to backend/.env."
    );
    err.statusCode = 503;
    throw err;
  }

  const response = await fetch(`${url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = "Invalid or expired Google session";
    try {
      const payload = await response.json();
      message = payload?.msg || payload?.message || payload?.error_description || message;
    } catch {
      // Ignore JSON parse errors
    }
    const err = new Error(message);
    err.statusCode = response.status === 401 || response.status === 403 ? 401 : 502;
    throw err;
  }

  return response.json();
}
