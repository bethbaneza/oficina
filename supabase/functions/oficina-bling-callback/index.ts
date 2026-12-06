// Banheza Oficina — volta do login do Bling (OAuth2).
// O Bling manda o navegador para cá depois que você autoriza o aplicativo, trazendo ?code=...&state=...
// Aqui trocamos o code por um access_token + refresh_token e guardamos em of_bling_conexoes.
//
// Deploy: Supabase -> Edge Functions -> Deploy a new function -> nome "oficina-bling-callback"
//   -> DESLIGUE "Verify JWT" (o Bling não manda o seu login).
// Secrets (Edge Functions -> Secrets):
//   BLING_OFICINA_CLIENT_ID     = Client ID do aplicativo "Banheza Oficina" criado no Bling
//   BLING_OFICINA_CLIENT_SECRET = Client Secret do mesmo aplicativo
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm preenchidos pelo Supabase.
//
// No Bling, o "Link de redirecionamento" do aplicativo tem que ser exatamente:
//   https://cahfugahdvrdpymztyhz.supabase.co/functions/v1/oficina-bling-callback

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CLIENT_ID = Deno.env.get("BLING_OFICINA_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("BLING_OFICINA_CLIENT_SECRET") ?? "";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// o ?parâmetro precisa vir ANTES do # (senão o navegador trata tudo depois do # como fragmento)
const APP_ORIGEM = "https://oficina.banheza.com.br";

function volta(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  return new Response(null, { status: 302, headers: { Location: `${APP_ORIGEM}/?${qs}#/fiscal` } });
}

Deno.serve(async (req: Request) => {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (url.searchParams.get("error")) return volta({ bling: "erro", msg: "A autorização foi recusada no Bling." });
    if (!code || !state) return volta({ bling: "erro", msg: "O Bling não enviou o código de autorização." });
    if (!CLIENT_ID || !CLIENT_SECRET) return volta({ bling: "erro", msg: "Os Secrets BLING_OFICINA_CLIENT_ID e BLING_OFICINA_CLIENT_SECRET ainda não foram criados." });

    // só aceita quem começou a conexão dentro do app (state guardado, válido por 10 minutos)
    const { data: conn } = await admin.from("of_bling_conexoes").select("empresa_id,state_expira").eq("state", state).maybeSingle();
    if (!conn || !conn.state_expira || new Date(conn.state_expira).getTime() < Date.now()) {
      return volta({ bling: "erro", msg: "Esta conexão expirou. Toque em Conectar ao Bling de novo." });
    }
    const empresaId = conn.empresa_id as string;

    const tokenRes = await fetch("https://www.bling.com.br/Api/v3/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({ grant_type: "authorization_code", code }),
    });
    const tok = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tok.access_token) {
      console.error("bling token erro:", tokenRes.status, tok);
      await admin.from("of_bling_conexoes").update({ ultimo_erro: `token: ${tokenRes.status} ${JSON.stringify(tok).slice(0, 300)}`, state: null }).eq("empresa_id", empresaId);
      return volta({ bling: "erro", msg: "O Bling recusou a conexão. Confira o Client ID e o Secret." });
    }

    // descobre QUAL conta do Bling foi conectada, para o app mostrar o nome e o CNPJ
    let nome: string | null = null, cnpj: string | null = null;
    try {
      const r = await fetch("https://api.bling.com.br/Api/v3/empresas/me/dados-basicos", {
        headers: { Authorization: `Bearer ${tok.access_token}`, Accept: "application/json" },
      });
      const d = r.ok ? (await r.json().catch(() => null))?.data : null;
      nome = d?.nome ?? null; cnpj = d?.cnpj ?? null;
    } catch (e) { console.error("identificar conta:", e); }

    const { error } = await admin.from("of_bling_conexoes").update({
      access_token: tok.access_token,
      refresh_token: tok.refresh_token,
      expira_em: new Date(Date.now() + (Number(tok.expires_in) || 3600) * 1000).toISOString(),
      state: null, state_expira: null,
      conta_nome: nome, conta_cnpj: cnpj,
      conectado_em: new Date().toISOString(),
      ultimo_erro: null,
      atualizado_em: new Date().toISOString(),
    }).eq("empresa_id", empresaId);
    if (error) { console.error("salvar conexão:", error); return volta({ bling: "erro", msg: "Não foi possível salvar a conexão." }); }

    return volta({ bling: "conectado" });
  } catch (e) {
    console.error("oficina-bling-callback falhou:", e);
    return volta({ bling: "erro", msg: "Erro interno ao conectar." });
  }
});
