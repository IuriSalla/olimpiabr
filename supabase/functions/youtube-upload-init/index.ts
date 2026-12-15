// Supabase Edge Function: youtube-upload-init
// Inicia uma sessão Resumable Upload no YouTube Data API v3 usando credenciais
// armazenadas exclusivamente nos Secrets do Supabase (nunca expostas no frontend).
//
// Secrets necessários no Supabase (Dashboard → Edge Functions → Secrets):
//   - YOUTUBE_CLIENT_ID
//   - YOUTUBE_CLIENT_SECRET
//   - YOUTUBE_REFRESH_TOKEN
//
// O navegador recebe apenas a URL temporária de upload (`uploadUrl`) e faz o
// PUT do arquivo de vídeo direto para os servidores do Google/YouTube com progresso real.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  try {
    const clientId = Deno.env.get("YOUTUBE_CLIENT_ID");
    const clientSecret = Deno.env.get("YOUTUBE_CLIENT_SECRET");
    const refreshToken = Deno.env.get("YOUTUBE_REFRESH_TOKEN");

    if (!clientId || !clientSecret || !refreshToken) {
      return jsonResponse(
        {
          error:
            "Integração com YouTube ainda não configurada no servidor (configure YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET e YOUTUBE_REFRESH_TOKEN nos Secrets do Supabase).",
        },
        503
      );
    }

    // 1. Confirma no banco que a feature flag enable_phase_videos_youtube está ativa
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: settings, error: cfgErr } = await supabase
      .from("club_settings")
      .select("enable_phase_videos_youtube")
      .eq("id", 1)
      .single();

    if (cfgErr || !settings?.enable_phase_videos_youtube) {
      return jsonResponse(
        { error: "O envio de vídeos para o YouTube está desabilitado nas configurações do clube." },
        403
      );
    }

    const payload = await req.json();
    const title = String(payload?.title || "Jogada Olímpia BR").trim().slice(0, 95);
    const description = String(payload?.description || "Enviado pelo painel Olímpia BR — Plants on Fire.").trim().slice(0, 4000);
    const mimeType = String(payload?.mimeType || "video/mp4");
    const fileSize = Number(payload?.fileSize) || 0;
    const origin = req.headers.get("origin") || "https://iurisalla.github.io";

    if (fileSize <= 0 || fileSize > 250 * 1024 * 1024) {
      return jsonResponse({ error: "Tamanho de vídeo inválido (máximo 250 MB)." }, 400);
    }

    // 2. Troca o refresh_token por um access_token fresco do Google OAuth2
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson?.access_token) {
      return jsonResponse(
        {
          error:
            tokenJson?.error_description ||
            "Falha ao autenticar com o canal do YouTube. Gere um novo YOUTUBE_REFRESH_TOKEN.",
        },
        502
      );
    }

    // 3. Inicia sessão Resumable Upload no YouTube Data API v3 (Não listado para rodar em iframe)
    const initHeaders: Record<string, string> = {
      Authorization: `Bearer ${tokenJson.access_token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(fileSize),
      "X-Upload-Content-Type": mimeType,
      Origin: origin,
    };

    const ytRes = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: initHeaders,
        body: JSON.stringify({
          snippet: {
            title,
            description,
            categoryId: "20", // Gaming
          },
          status: {
            privacyStatus: "unlisted",
            embeddable: true,
            selfDeclaredMadeForKids: false,
          },
        }),
      }
    );

    if (!ytRes.ok) {
      const errText = await ytRes.text();
      return jsonResponse(
        { error: `YouTube recusou iniciar o upload (${ytRes.status}): ${errText.slice(0, 240)}` },
        502
      );
    }

    const uploadUrl = ytRes.headers.get("location");
    if (!uploadUrl) {
      return jsonResponse({ error: "YouTube não retornou a URL de upload resumable." }, 502);
    }

    return jsonResponse({ uploadUrl });
  } catch (err) {
    return jsonResponse({ error: (err as Error)?.message || "Erro interno ao iniciar upload no YouTube." }, 500);
  }
});
