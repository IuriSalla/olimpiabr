/**
 * Script local (rodar 1 única vez no seu PC) para autorizar seu canal do YouTube
 * usando o arquivo client_secret_*.json e gerar o YOUTUBE_REFRESH_TOKEN para
 * configurar nos Secrets da Edge Function do Supabase.
 *
 * Uso:
 *   node supabase/get-youtube-refresh-token.mjs
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { exec } from "node:child_process";

const rootDir = process.cwd();
const secretFile = fs
  .readdirSync(rootDir)
  .find((f) => f.startsWith("client_secret") && f.endsWith(".json"));

if (!secretFile) {
  console.error("Arquivo client_secret_*.json não encontrado na raiz do projeto.");
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(path.join(rootDir, secretFile), "utf8"));
const cfg = raw.installed || raw.web;
if (!cfg?.client_id || !cfg?.client_secret) {
  console.error("Formato inválido em", secretFile);
  process.exit(1);
}

const PORT = 8787;
const REDIRECT_URI = `http://localhost:${PORT}`;
const SCOPE = "https://www.googleapis.com/auth/youtube.upload";

const authUrl =
  "https://accounts.google.com/o/oauth2/v2/auth?" +
  new URLSearchParams({
    client_id: cfg.client_id,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
  }).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT_URI);
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");

  if (err) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`Autorização cancelada: ${err}`);
    server.close();
    process.exit(1);
  }
  if (!code) {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Aguardando retorno do Google OAuth...");
    return;
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: cfg.client_id,
        client_secret: cfg.client_secret,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const tokenJson = await tokenRes.json();

    if (!tokenRes.ok || !tokenJson.refresh_token) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Erro ao obter refresh_token: " + JSON.stringify(tokenJson));
      console.error("Resposta Google:", tokenJson);
      server.close();
      process.exit(1);
    }

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<h2>Autorizado com sucesso! Pode fechar esta aba e voltar ao terminal.</h2>");

    console.log("\n==============================================================");
    console.log("SUCESSO! Configure estes 3 Secrets no Supabase Edge Functions:");
    console.log("==============================================================");
    console.log(`YOUTUBE_CLIENT_ID=${cfg.client_id}`);
    console.log(`YOUTUBE_CLIENT_SECRET=${cfg.client_secret}`);
    console.log(`YOUTUBE_REFRESH_TOKEN=${tokenJson.refresh_token}`);
    console.log("==============================================================\n");
    server.close();
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Erro: " + e.message);
    console.error(e);
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, () => {
  console.log(`\nServidor OAuth local aguardando em ${REDIRECT_URI}`);
  console.log("Abrindo navegador para autorizar seu canal do YouTube...\n");
  console.log("Se não abrir automaticamente, acesse:\n" + authUrl + "\n");
  exec(`start "" "${authUrl}"`);
});
