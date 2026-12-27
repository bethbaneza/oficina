// Banheza Oficina — notas fiscais pelo Bling (API v3).
// O app chama esta função com o login do usuário (supabase.functions.invoke). Ela guarda as chaves do Bling
// (tabela of_bling_conexoes, que o app não consegue ler) e cria as notas no Bling:
//   NFS-e (serviços da ordem) e NF-e (peças da ordem e vendas de balcão).
// A nota é criada como RASCUNHO (pendente, não transmitida). Só vai para a prefeitura/Sefaz quando
// alguém toca em "Emitir agora" no app ou emite dentro do próprio Bling.
//
// Só existe uma conexão com o Bling, de um CNPJ. Trabalho feito pelo outro CNPJ da oficina é recusado (confereCnpj).
// Antes de publicar, rode supabase-oficina-dois-cnpjs.sql.
//
// Deploy: Supabase -> Edge Functions -> Deploy a new function -> nome "oficina-bling"
//   -> deixe "Verify JWT" LIGADO (a função confere quem é o usuário).
// Secrets: BLING_OFICINA_CLIENT_ID e BLING_OFICINA_CLIENT_SECRET (os mesmos da função oficina-bling-callback).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CLIENT_ID = Deno.env.get("BLING_OFICINA_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("BLING_OFICINA_CLIENT_SECRET") ?? "";
const API = "https://api.bling.com.br/Api/v3";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** erro esperado: vira mensagem em português na tela (resposta 200 com ok:false) */
class Erro extends Error {}
const resp = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...CORS, "Content-Type": "application/json" } });

const dig = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hojeBR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD
const agoraBR = () => new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" });      // AAAA-MM-DD HH:MM:SS

// ---------- quem está chamando ----------
async function empresaDoUsuario(req: Request): Promise<string> {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await admin.auth.getUser(jwt);
  if (!data?.user) throw new Erro("Sua sessão expirou. Entre de novo no app.");
  const { data: ac } = await admin.from("of_acesso").select("empresa_id").eq("user_id", data.user.id).maybeSingle();
  if (!ac) throw new Erro("Este e-mail não tem acesso à oficina.");
  return ac.empresa_id as string;
}

// ---------- chaves do Bling ----------
async function tokenValido(empresaId: string): Promise<string> {
  const { data: c } = await admin.from("of_bling_conexoes").select("*").eq("empresa_id", empresaId).maybeSingle();
  if (!c?.access_token) throw new Erro("O Bling ainda não está conectado. Toque em Conectar ao Bling na tela Notas fiscais.");
  if (c.expira_em && new Date(c.expira_em).getTime() > Date.now() + 60_000) return c.access_token;
  if (!CLIENT_ID || !CLIENT_SECRET) throw new Erro("Os Secrets BLING_OFICINA_CLIENT_ID e BLING_OFICINA_CLIENT_SECRET não foram criados no Supabase.");
  const r = await fetch("https://www.bling.com.br/Api/v3/oauth/token", {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)}`, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: c.refresh_token }),
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) {
    await admin.from("of_bling_conexoes").update({ ultimo_erro: `renovar: ${r.status} ${JSON.stringify(t).slice(0, 200)}` }).eq("empresa_id", empresaId);
    throw new Erro("A conexão com o Bling expirou. Toque em Reconectar ao Bling na tela Notas fiscais.");
  }
  await admin.from("of_bling_conexoes").update({
    access_token: t.access_token,
    refresh_token: t.refresh_token || c.refresh_token,
    expira_em: new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(),
    ultimo_erro: null, atualizado_em: new Date().toISOString(),
  }).eq("empresa_id", empresaId);
  return t.access_token;
}

function mensagemBling(j: any, status: number): string {
  const e = j?.error;
  if (status === 401) return "O Bling recusou o acesso. Toque em Reconectar ao Bling na tela Notas fiscais.";
  if (status === 403) return "O aplicativo no Bling não tem permissão para isso. Confira, no cadastro do aplicativo no Bling, se os escopos de Contatos, Notas fiscais e Notas fiscais de serviço estão marcados, e reconecte.";
  const campos = Array.isArray(e?.fields) ? e.fields.map((f: any) => [f.element, f.msg].filter(Boolean).join(": ")).filter(Boolean) : [];
  const base = e?.description || e?.message || `erro ${status}`;
  return "O Bling não aceitou: " + [base, ...campos].join(" · ");
}

let ultimaChamada = 0;
async function bling(empresaId: string, metodo: string, caminho: string, corpo?: unknown, tent = 0): Promise<any> {
  const espera = 380 - (Date.now() - ultimaChamada);   // o Bling aceita no máximo 3 chamadas por segundo
  if (espera > 0) await sleep(espera);
  ultimaChamada = Date.now();
  const tk = await tokenValido(empresaId);
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { Authorization: `Bearer ${tk}`, Accept: "application/json", ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 429 && tent < 3) { await sleep(1200); return bling(empresaId, metodo, caminho, corpo, tent + 1); }
  const txt = await r.text();
  let j: any = null;
  try { j = txt ? JSON.parse(txt) : null; } catch { /* resposta sem JSON */ }
  if (!r.ok) { console.error("bling", metodo, caminho, r.status, txt.slice(0, 500)); throw new Erro(mensagemBling(j, r.status)); }
  return j;
}

// ---------- contato do cliente no Bling ----------
const fmtDoc = (d: string) => d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
function faltasCliente(c: any, tipo: "nfse" | "nfe"): string[] {
  const f: string[] = [];
  const d = dig(c.doc);
  if (d.length !== 11 && d.length !== 14) f.push("CPF/CNPJ");
  if (!String(c.cidade || "").trim()) f.push("cidade");
  if (!String(c.uf || "").trim()) f.push("UF");
  if (!String(c.bairro || "").trim()) f.push("bairro");
  if (tipo === "nfe" && !String(c.endereco || "").trim()) f.push("endereço");
  return f;
}
async function contatoBling(empresaId: string, c: any): Promise<number> {
  const d = dig(c.doc);
  for (const t of [d, fmtDoc(d)]) {
    const r = await bling(empresaId, "GET", `/contatos?numeroDocumento=${encodeURIComponent(t)}&limite=1`);
    const achou = r?.data?.[0];
    if (achou?.id) return achou.id;
  }
  const pj = d.length === 14;
  const corpo: any = {
    nome: c.razao, tipo: pj ? "J" : "F", situacao: "A", numeroDocumento: d,
    indicadorIe: pj && dig(c.ie) ? 1 : 9,
    endereco: { geral: { endereco: c.endereco || "", numero: c.numero || "S/N", complemento: c.complemento || "", bairro: c.bairro || "", municipio: c.cidade || "", uf: c.uf || "", cep: dig(c.cep) } },
  };
  if (c.fantasia) corpo.fantasia = c.fantasia;
  if (pj && dig(c.ie)) corpo.ie = dig(c.ie);
  if (c.email) corpo.email = c.email;
  if (dig(c.tel)) corpo.telefone = dig(c.tel);
  if (dig(c.celular)) corpo.celular = dig(c.celular);
  const r = await bling(empresaId, "POST", "/contatos", corpo);
  return r.data.id;
}

// ---------- de qual CNPJ é o trabalho ----------
/** O Bling conectado é de um CNPJ só. Aqui é a trava: a nota só segue se o trabalho for desse mesmo CNPJ. */
async function confereCnpj(empresaId: string, meiId: string | null) {
  if (!meiId) throw new Erro("Escolha, na ordem ou na venda, o CNPJ que faz este trabalho.");
  const { data: mei } = await admin.from("of_meis").select("id,cnpj").eq("id", meiId).eq("empresa_id", empresaId).maybeSingle();
  if (!mei || !dig(mei.cnpj)) throw new Erro("Preencha em Minha empresa o CNPJ que faz este trabalho.");
  const { data: c } = await admin.from("of_bling_conexoes").select("conta_cnpj").eq("empresa_id", empresaId).maybeSingle();
  const conta = dig(c?.conta_cnpj);
  if (!conta) throw new Erro("Não foi possível saber de qual CNPJ é o Bling conectado. Desconecte e conecte de novo na tela Notas fiscais.");
  if (conta !== dig(mei.cnpj)) throw new Erro(`O Bling conectado é do CNPJ ${fmtDoc(conta)}, mas este trabalho é do CNPJ ${fmtDoc(dig(mei.cnpj))}. Emita no emissor deste CNPJ e anote o número no app.`);
}

// ---------- ordem/venda -> nota ----------
const nOS = (n: number) => "#" + String(n).padStart(4, "0");
async function carregarOrigem(empresaId: string, origem: string, id: string) {
  if (origem === "os") {
    const { data: o } = await admin.from("of_os").select("*").eq("id", id).eq("empresa_id", empresaId).maybeSingle();
    if (!o) throw new Erro("Ordem de serviço não encontrada.");
    const { data: its } = await admin.from("of_os_itens").select("*").eq("os_id", id).order("ordem");
    const { data: cli } = await admin.from("of_clientes").select("*").eq("id", o.cliente_id).maybeSingle();
    return { meiId: (o.mei_id ?? null) as string | null, ref: "Ordem de serviço " + nOS(o.numero), extra: o.veiculo_desc || "", valido: ["pronto", "entregue"].includes(o.status), motivoInvalido: "A nota só pode ser criada depois que a ordem estiver Pronta ou Entregue.", desconto: +o.desconto || 0, its: its || [], cli };
  }
  const { data: v } = await admin.from("of_vendas").select("*").eq("id", id).eq("empresa_id", empresaId).maybeSingle();
  if (!v) throw new Erro("Venda não encontrada.");
  const { data: its } = await admin.from("of_vendas_itens").select("*").eq("venda_id", id).order("ordem");
  const { data: cli } = v.cliente_id ? await admin.from("of_clientes").select("*").eq("id", v.cliente_id).maybeSingle() : { data: null };
  return { meiId: (v.mei_id ?? null) as string | null, ref: "Venda " + nOS(v.numero), extra: "", valido: v.status === "concluida", motivoInvalido: "Esta venda foi cancelada.", desconto: +v.desconto || 0, its: (its || []).map((i: any) => ({ ...i, tipo: "produto" })), cli };
}

async function criarNota(empresaId: string, tipo: "nfse" | "nfe", origem: string, origemId: string) {
  if (tipo === "nfse" && origem !== "os") throw new Erro("NFS-e (serviço) só é criada a partir de ordens de serviço.");
  const { data: emp } = await admin.from("of_empresas").select("*").eq("id", empresaId).maybeSingle();
  if (!emp) throw new Erro("Empresa não encontrada.");
  const o = await carregarOrigem(empresaId, origem, origemId);
  if (!o.valido) throw new Erro(o.motivoInvalido);
  await confereCnpj(empresaId, o.meiId);
  if (!o.cli) throw new Erro(tipo === "nfe" && origem === "venda" ? "Para emitir NF-e, a venda precisa ter um cliente cadastrado, com CPF/CNPJ e endereço. Cadastre o cliente e edite a venda." : "Cliente não encontrado.");
  const falta = faltasCliente(o.cli, tipo);
  if (falta.length) throw new Erro(`Complete o cadastro de ${o.cli.razao} antes de emitir. Faltam: ${falta.join(", ")}.`);

  const bruto = r2(o.its.reduce((s: number, i: any) => s + (+i.qtd) * (+i.preco_unit), 0));
  const eProduto = (i: any) => i.tipo === "produto";
  const itens = o.its.filter((i: any) => tipo === "nfe" ? eProduto(i) : !eProduto(i)).filter((i: any) => (+i.qtd) * (+i.preco_unit) > 0);
  const subtotal = r2(itens.reduce((s: number, i: any) => s + (+i.qtd) * (+i.preco_unit), 0));
  if (!itens.length) throw new Erro(tipo === "nfe" ? "Esta ordem não tem peças com valor para a NF-e." : "Esta ordem não tem serviços com valor para a NFS-e.");
  const desconto = bruto > 0 ? r2(o.desconto * (subtotal / bruto)) : 0;

  // reserva o lugar antes de falar com o Bling (a trava do banco impede nota duplicada, mesmo com dois toques seguidos)
  const { data: res, error: eRes } = await admin.from("of_notas").insert({ empresa_id: empresaId, mei_id: o.meiId, tipo, origem, origem_id: origemId, valor: r2(subtotal - desconto), situacao: "rascunho" }).select().single();
  if (eRes) throw new Erro("Já existe uma nota " + (tipo === "nfse" ? "de serviço" : "de produtos") + " para esta " + (origem === "os" ? "ordem" : "venda") + ". Veja na lista de notas fiscais.");
  try {
    let corpo: any, rota: string;
    if (tipo === "nfse") {
      if (!String(emp.fiscal_servico_codigo || "").trim()) throw new Erro("Preencha o código do serviço na tela Notas fiscais (peça ao seu contador).");
      const idContato = await contatoBling(empresaId, o.cli);
      corpo = {
        data: hojeBR(),
        contato: { id: idContato },
        servicos: itens.map((i: any) => ({ codigo: String(emp.fiscal_servico_codigo).trim(), descricao: ((+i.qtd) !== 1 ? `${i.qtd}x ` : "") + String(i.descricao), valor: r2((+i.qtd) * (+i.preco_unit)) })),
        desconto,
        observacoes: [emp.fiscal_servico_desc, `Ref.: ${o.ref}${o.extra ? " · " + o.extra : ""}`].filter(Boolean).join(" | "),
      };
      rota = "/nfse";
    } else {
      if (!emp.fiscal_natureza_id) throw new Erro("Escolha a natureza de operação na tela Notas fiscais (peça ao seu contador).");
      const ids = itens.map((i: any) => i.produto_id).filter(Boolean);
      const { data: prods } = ids.length ? await admin.from("of_produtos").select("*").in("id", ids) : { data: [] };
      const pm = new Map((prods || []).map((p: any) => [p.id, p]));
      const semNcm: string[] = [];
      const linhas = itens.map((i: any, n: number) => {
        const p: any = i.produto_id ? pm.get(i.produto_id) : null;
        const ncm = dig(p?.ncm) || dig(emp.fiscal_ncm_padrao);
        if (ncm.length !== 8) semNcm.push(i.descricao);
        return {
          codigo: String(p?.codigo_interno || p?.cod_fornecedor || `ITEM${n + 1}`).slice(0, 60),
          descricao: String(i.descricao).slice(0, 120),
          unidade: String(p?.unidade || "un").toUpperCase(),
          quantidade: +i.qtd, valor: +i.preco_unit, tipo: "P",
          classificacaoFiscal: ncm,
          origem: p?.importado ? 2 : 0,
        };
      });
      if (semNcm.length) throw new Erro(`Falta o NCM (8 números) de: ${semNcm.slice(0, 5).join("; ")}${semNcm.length > 5 ? "…" : ""}. Preencha no cadastro do produto ou o NCM padrão na tela Notas fiscais.`);
      const c = o.cli, d = dig(c.doc), pj = d.length === 14;
      const idContato = await contatoBling(empresaId, c);
      corpo = {
        tipo: 1, finalidade: 1, dataOperacao: agoraBR(),
        naturezaOperacao: { id: emp.fiscal_natureza_id },
        contato: {
          id: idContato, nome: c.razao, numeroDocumento: d, tipoPessoa: pj ? "J" : "F",
          contribuinte: pj && dig(c.ie) ? 1 : 9, ...(pj && dig(c.ie) ? { ie: dig(c.ie) } : {}),
          ...(c.email ? { email: c.email } : {}), ...(dig(c.tel || c.celular) ? { telefone: dig(c.tel || c.celular) } : {}),
          endereco: { endereco: c.endereco, numero: c.numero || "S/N", complemento: c.complemento || "", bairro: c.bairro, municipio: c.cidade, uf: c.uf, cep: dig(c.cep) },
        },
        itens: linhas, desconto,
        observacoes: `Ref.: ${o.ref}${o.extra ? " · " + o.extra : ""}`,
      };
      rota = "/nfe";
    }
    const r = await bling(empresaId, "POST", rota, corpo);
    const idBling = r?.data?.id;
    if (!idBling) throw new Erro("O Bling não devolveu o número da nota criada. Veja no Bling se ela foi criada.");
    await admin.from("of_notas").update({ bling_id: idBling, atualizado_em: new Date().toISOString() }).eq("id", res.id);
    return await atualizarNota(empresaId, res.id);
  } catch (e) {
    await admin.from("of_notas").delete().eq("id", res.id).is("bling_id", null);   // não deixa nota "fantasma" sem ligação com o Bling
    throw e;
  }
}

// ---------- situação ----------
const SIT_NFE: Record<number, string> = { 1: "rascunho", 2: "cancelada", 3: "enviando", 4: "rejeitada", 5: "emitida", 6: "emitida", 7: "emitida", 8: "enviando", 9: "rejeitada", 10: "enviando", 11: "rejeitada" };
const SIT_NFSE: Record<number, string> = { 0: "rascunho", 1: "emitida", 2: "emitida", 3: "cancelada" };
async function notaDaEmpresa(empresaId: string, id: string) {
  const { data: n } = await admin.from("of_notas").select("*").eq("id", id).eq("empresa_id", empresaId).maybeSingle();
  if (!n) throw new Erro("Nota não encontrada.");
  return n;
}
async function atualizarNota(empresaId: string, id: string) {
  const n = await notaDaEmpresa(empresaId, id);
  if (!n.bling_id) throw new Erro("Esta nota ainda não existe no Bling.");
  const r = await bling(empresaId, "GET", `${n.tipo === "nfe" ? "/nfe" : "/nfse"}/${n.bling_id}`);
  const d = r?.data || {};
  let sit = (n.tipo === "nfe" ? SIT_NFE : SIT_NFSE)[Number(d.situacao)] || "outra";
  if (sit === "rascunho" && n.situacao === "enviando") sit = "enviando";   // transmitida, esperando a resposta
  const upd = {
    situacao: sit,
    numero: String(d.numero ?? n.numero ?? ""),
    link: String(n.tipo === "nfe" ? (d.linkDanfe || d.linkPDF || "") : (d.link || "")),
    atualizado_em: new Date().toISOString(),
  };
  const { data: novo } = await admin.from("of_notas").update(upd).eq("id", id).select().single();
  return novo;
}
async function emitirNota(empresaId: string, id: string) {
  const n = await notaDaEmpresa(empresaId, id);
  if (!n.bling_id) throw new Erro("Esta nota ainda não existe no Bling.");
  if (!["rascunho", "rejeitada"].includes(n.situacao)) throw new Erro("Esta nota já foi enviada. Toque em Atualizar para ver a situação.");
  // o CNPJ da ordem ou a conta conectada podem ter mudado depois do rascunho
  const o = await carregarOrigem(empresaId, n.origem, n.origem_id);
  if (n.mei_id && n.mei_id !== o.meiId) throw new Erro("O CNPJ deste trabalho mudou depois que o rascunho foi criado. Descarte este rascunho e crie outro.");
  await confereCnpj(empresaId, o.meiId);
  await bling(empresaId, "POST", n.tipo === "nfe" ? `/nfe/${n.bling_id}/enviar?enviarEmail=false` : `/nfse/${n.bling_id}/enviar`);
  await admin.from("of_notas").update({ situacao: "enviando", erro: "", atualizado_em: new Date().toISOString() }).eq("id", id);
  await sleep(1500);
  return await atualizarNota(empresaId, id);
}

// ---------- entrada ----------
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const empresaId = await empresaDoUsuario(req);
    const b = await req.json().catch(() => ({}));
    switch (b.acao) {
      case "status": {
        const { data: c } = await admin.from("of_bling_conexoes").select("access_token,conta_nome,conta_cnpj,conectado_em,ultimo_erro").eq("empresa_id", empresaId).maybeSingle();
        return resp({ ok: true, preparado: !!(CLIENT_ID && CLIENT_SECRET), conectado: !!c?.access_token, conta_nome: c?.conta_nome ?? null, conta_cnpj: c?.conta_cnpj ?? null, conectado_em: c?.conectado_em ?? null, ultimo_erro: c?.ultimo_erro ?? null });
      }
      case "autorizar": {
        if (!CLIENT_ID || !CLIENT_SECRET) throw new Erro("Os Secrets BLING_OFICINA_CLIENT_ID e BLING_OFICINA_CLIENT_SECRET ainda não foram criados no Supabase. Veja o passo a passo em SETUP-OFICINA.md.");
        const state = crypto.randomUUID();
        const { error } = await admin.from("of_bling_conexoes").upsert({ empresa_id: empresaId, state, state_expira: new Date(Date.now() + 10 * 60_000).toISOString() }, { onConflict: "empresa_id" });
        if (error) throw new Erro("Não foi possível iniciar a conexão. As tabelas fiscais foram criadas? Rode supabase-oficina-fiscal.sql.");
        return resp({ ok: true, url: `https://www.bling.com.br/Api/v3/oauth/authorize?response_type=code&client_id=${CLIENT_ID}&state=${state}` });
      }
      case "desconectar":
        await admin.from("of_bling_conexoes").delete().eq("empresa_id", empresaId);
        return resp({ ok: true });
      case "opcoes": {
        const r = await bling(empresaId, "GET", "/naturezas-operacoes?situacao=1&limite=100");
        return resp({ ok: true, naturezas: (r?.data || []).map((x: any) => ({ id: x.id, descricao: x.descricao })) });
      }
      case "criar": {
        if (!["nfse", "nfe"].includes(b.tipo) || !["os", "venda"].includes(b.origem) || !b.id) throw new Erro("Pedido inválido.");
        return resp({ ok: true, nota: await criarNota(empresaId, b.tipo, b.origem, String(b.id)) });
      }
      case "atualizar":
        return resp({ ok: true, nota: await atualizarNota(empresaId, String(b.nota_id)) });
      case "emitir":
        return resp({ ok: true, nota: await emitirNota(empresaId, String(b.nota_id)) });
      case "descartar": {
        const n = await notaDaEmpresa(empresaId, String(b.nota_id));
        if (["emitida", "enviando"].includes(n.situacao)) throw new Erro("Esta nota já foi emitida ou está sendo enviada. Para cancelar, use o Bling.");
        await admin.from("of_notas").delete().eq("id", n.id);
        return resp({ ok: true });
      }
      default:
        throw new Erro("Ação desconhecida.");
    }
  } catch (e) {
    if (e instanceof Erro) return resp({ ok: false, erro: e.message });
    console.error("oficina-bling falhou:", e);
    return resp({ ok: false, erro: "Erro inesperado no servidor. Tente de novo; se repetir, veja os Logs da função no Supabase." });
  }
});
