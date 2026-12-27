/* Banheza Oficina — telas internas. Este arquivo só é carregado depois do login (veja carregaApp em index.html).
   Usa o que já existe em index.html: $, supa, show. A proteção dos dados está nas regras do banco. */
"use strict";

$("#v-app").innerHTML=`
  <aside class="side" id="side">
    <div class="lockup"><img class="mk" src="assets/symbol-b.png" alt=""><div class="wm"><img src="assets/wordmark-white.png" alt="Banheza"><span>OFICINA</span></div></div>
    <nav class="sidenav" id="sidenav"></nav>
    <div class="who"><span id="who-nome"></span><button class="btn ghostw sm" id="b-sair" type="button">Sair</button></div>
  </aside>
  <div class="main">
    <header class="top"><div class="lockup sm"><img class="mk" src="assets/symbol-b.png" alt=""><div class="wm"><img src="assets/wordmark-white.png" alt="Banheza"><span>OFICINA</span></div></div></header>
    <div class="wrap" id="view"></div>
  </div>
  <nav class="nav" id="nav"></nav>
`;

/* ===================== utilitários ===================== */
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const RE_ACENTOS=new RegExp("["+String.fromCharCode(768)+"-"+String.fromCharCode(879)+"]","g");
const semAcento=s=>String(s==null?"":s).normalize("NFD").replace(RE_ACENTOS,"").toLowerCase();
const chave=s=>semAcento(s).replace(/[^a-z0-9]/g,"");
const dig=s=>String(s==null?"":s).replace(/\D/g,"");
const fmtData=d=>{try{return new Date(d).toLocaleDateString("pt-BR");}catch(e){return "";}};
const IC=(n,c)=>`<span class="ic ${c||""}" style="--i:url(https://unpkg.com/lucide-static@0.454.0/icons/${n}.svg)"></span>`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function fmtDoc(s){const d=dig(s);if(d.length===14)return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,"$1.$2.$3/$4-$5");if(d.length===11)return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,"$1.$2.$3-$4");return String(s||"").trim();}
function fmtCep(s){const d=dig(s);return d.length===8?d.slice(0,5)+"-"+d.slice(5):String(s||"").trim();}
function fmtTel(s){let d=dig(s);if(d.length>=12&&d.startsWith("55"))d=d.slice(2);if(d.length===11)return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;if(d.length===10)return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;return String(s||"").trim();}
const hrefTel=s=>{const d=dig(s);return d?"tel:+55"+(d.startsWith("55")&&d.length>11?d.slice(2):d):"";};
const hrefWpp=s=>{let d=dig(s);if(d.length>=12&&d.startsWith("55"))d=d.slice(2);return d.length>=10?"https://wa.me/55"+d:"";};
const ehCelular=s=>{let d=dig(s);if(d.length>=12&&d.startsWith("55"))d=d.slice(2);return d.length===11&&d[2]==="9";};
const nomeCli=c=>(c.fantasia||c.razao||"").trim();
const iniciais=c=>(nomeCli(c).replace(/[^A-Za-zÀ-ÿ0-9]/g," ").trim()[0]||"?").toUpperCase();

function toast(t){const e=document.createElement("div");e.className="toast";e.textContent=t;e.setAttribute("role","status");document.body.appendChild(e);setTimeout(()=>e.remove(),3200);}
function sheet(html,onReady){
  closeSheet();
  const d=document.createElement("div");d.className="scrim";d.id="scrim";d.innerHTML=`<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener("click",e=>{if(e.target===d)closeSheet();});document.body.appendChild(d);
  onReady&&onReady(d);return d;
}
function closeSheet(){const d=$("#scrim");if(d)d.remove();}
function confirma(titulo,texto,rotulo,fn){
  sheet(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="actbar"><button class="btn sec" id="cn">Cancelar</button><button class="btn danger" id="cs">${esc(rotulo)}</button></div>`,d=>{
    d.querySelector("#cn").onclick=closeSheet;d.querySelector("#cs").onclick=()=>{closeSheet();fn();};
  });
}

/* ===================== CSV / planilha ===================== */
function lerCSV(texto){
  texto=String(texto||"");if(texto.charCodeAt(0)===65279)texto=texto.slice(1);
  const prim=texto.split(/\r?\n/)[0]||"";
  const sep=[";","\t",","].map(s=>[s,prim.split(s).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const linhas=[];let cel="",lin=[],asp=false;
  const fim=()=>{lin.push(cel);cel="";if(lin.some(x=>x.trim()!==""))linhas.push(lin);lin=[];};
  for(let i=0;i<texto.length;i++){
    const c=texto[i];
    if(asp){if(c==='"'){if(texto[i+1]==='"'){cel+='"';i++;}else asp=false;}else cel+=c;}
    else if(c==='"')asp=true;
    else if(c===sep){lin.push(cel);cel="";}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&texto[i+1]==="\n")i++;fim();}
    else cel+=c;
  }
  if(cel!==""||lin.length)fim();
  return linhas;
}
function decodifica(buf){
  try{return new TextDecoder("utf-8",{fatal:true}).decode(buf);}
  catch(e){return new TextDecoder("windows-1252").decode(buf);}   // planilhas antigas (Excel em português)
}
function parseMoney(s){
  const orig=String(s==null?"":s).trim();s=orig.replace(/[^\d.,-]/g,"");
  if(!s)return orig?NaN:null;   // campo vazio = sem venda; texto sem número = valor inválido
  if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");
  else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");   // "1.234" = mil duzentos e trinta e quatro
  const n=parseFloat(s);return isFinite(n)&&n>=0?Math.round(n*100)/100:NaN;
}
const money=n=>(+n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
function chaveCab(h){return semAcento(h).replace(/\s+/g," ").trim();}
function adivinhar(cab){
  const map={},usado=new Set(),norm=cab.map(chaveCab);
  const salvo=(()=>{try{return JSON.parse(localStorage.getItem("of_map_"+norm.join("|"))||"null");}catch(e){return null;}})();
  if(salvo){for(const k in salvo){if(salvo[k]>=0&&salvo[k]<cab.length)map[k]=salvo[k];}return{map,salvo:true};}
  for(const f of CAMPOS){
    const i=norm.findIndex((h,ix)=>!usado.has(ix)&&f.syn.includes(h));
    if(i>=0){map[f.k]=i;usado.add(i);}
  }
  return{map,salvo:false};
}
function limpaEndereco(o){
  let rua=String(o.endereco||"").trim().replace(/[,\s]+$/,"").replace(/\s{2,}/g," ");
  let num=String(o.numero||"").trim().replace(/\s{2,}/g," "),comp=String(o.complemento||"").trim();
  const m=/^(.*?),\s*(\d+[A-Za-z]?)$/.exec(rua);
  if(m){
    if(!num||/^s\/?n$/i.test(num)||!/^\d/.test(num)){ if(num&&!/^s\/?n$/i.test(num))comp=(comp+" "+num).trim(); num=m[2]; }
    rua=m[1].trim();
  }
  if(/^s\/?n$/i.test(num))num="S/N";
  o.endereco=rua;o.numero=num;o.complemento=comp;
  return o;
}
function normalizaLinha(l,map,tipoLimpo){
  const g=k=>map[k]==null?"":String(l[map[k]]==null?"":l[map[k]]).replace(/\s+\n/g,"\n").trim();
  const o={razao:g("razao"),fantasia:g("fantasia"),doc:dig(g("doc")),ie:g("ie"),cep:dig(g("cep")),endereco:g("endereco"),numero:g("numero"),complemento:g("complemento"),bairro:g("bairro"),
    cidade:g("cidade"),uf:g("uf").toUpperCase().slice(0,2),tel:fmtTel(g("tel")),celular:fmtTel(g("celular")),email:g("email"),obs:g("obs"),id_externo:g("id_externo")};
  if(o.cep.length!==8)o.cep=o.cep.length===7?"0"+o.cep:o.cep;
  if(o.doc&&o.doc.length!==11&&o.doc.length!==14){ if(o.doc.length===13)o.doc="0"+o.doc; else if(o.doc.length===10)o.doc="0"+o.doc; }
  if(o.fantasia&&chave(o.fantasia)===chave(o.razao))o.fantasia="";
  limpaEndereco(o);
  o._contato=g("contato");o._tipo=g("tipo");o._situacao=g("situacao");
  return o;
}
const chaveNomeCidade=o=>chave(o.razao)+"|"+chave(o.cidade);

/* ===================== leitura de planilhas ===================== */
let xlsxP=null;
function carregaXLSX(){
  if(window.XLSX)return Promise.resolve(window.XLSX);
  if(xlsxP)return xlsxP;
  xlsxP=new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";s.onload=()=>res(window.XLSX);s.onerror=()=>{xlsxP=null;rej(new Error("Não foi possível carregar o leitor de Excel. Verifique a internet."));};document.head.appendChild(s);});
  return xlsxP;
}
async function lerArquivo(file){
  const buf=await file.arrayBuffer();
  if(/\.(xlsx|xls)$/i.test(file.name)){
    const X=await carregaXLSX();const wb=X.read(buf,{type:"array"});
    // planilhas com várias abas (ex.: "Parâmetros" + os dados): usa a aba com mais linhas preenchidas
    let melhor=null;
    for(const nome of wb.SheetNames){
      const l=X.utils.sheet_to_json(wb.Sheets[nome],{header:1,raw:false,defval:""}).map(r=>r.map(c=>String(c==null?"":c))).filter(r=>r.some(c=>c.trim()!==""));
      if(!melhor||l.length>melhor.length)melhor=l;
    }
    return melhor||[];
  }
  return lerCSV(decodifica(buf));
}

/* ===================== estado e dados ===================== */
const S={uid:null,email:"",empresa:null,clientes:[],veiculos:[],servicos:[],produtos:[],produtosErro:"",os:[],osErro:"",fornecedores:[],compras:[],vendas:[],estoqueErro:"",lanc:[],finOk:false,finErro:"",notas:[],fiscalErro:"",meis:[],cnpjOk:false,carregouErro:""};
function indexaProd(p){p._b=semAcento([p.nome,p.cod_fornecedor,p.codigo_interno,p.fornecedor,p.categoria,p.montadora,p.posicao,p.aplicacao,p.medidas,p.localizacao].join(" "));return p;}
async function pagina(tabela){
  const out=[];
  for(let de=0;;de+=1000){
    const{data,error}=await supa.from(tabela).select("*").order("id").range(de,de+999);
    if(error)throw error;out.push(...(data||[]));if(!data||data.length<1000)break;
  }
  return out;
}
async function carregar(){
  const[e,c,v,s]=await Promise.all([supa.from("of_empresas").select("*").limit(1),pagina("of_clientes"),pagina("of_veiculos"),pagina("of_servicos")]);
  if(e.error)throw e.error;
  S.empresa=(e.data&&e.data[0])||{};S.clientes=c;S.veiculos=v;S.servicos=s;S.carregouErro="";
  await carregarProdutos();
  await carregarOS();
  await carregarEstoque();
  await carregarFin();
  await carregarFiscal();
  await carregarMeis();
}
// produtos ficam à parte: se o arquivo supabase-oficina-produtos.sql ainda não foi rodado, o resto do app continua funcionando
async function carregarProdutos(){
  try{S.produtos=(await pagina("of_produtos")).map(indexaProd);S.produtosErro="";}
  catch(e){S.produtos=[];S.produtosErro=erroBanco(e);}
}
const cliPorId=id=>S.clientes.find(c=>c.id===id);
const veicDe=id=>S.veiculos.filter(v=>v.cliente_id===id);
function erroBanco(e){
  const m=String((e&&e.message)||e||"");
  if(/of_os_fotos|bucket not found/i.test(m)&&/does not exist|could not find|schema cache|bucket not found/i.test(m))return "O espaço das fotos ainda não foi criado no banco. Rode o arquivo supabase-oficina-fotos.sql no SQL Editor do Supabase.";
  if(/of_meis_cnpj_uk/i.test(m))return "Este CNPJ já está cadastrado na oficina.";
  if(/of_meis|mei_id|nota_(servico|pecas)_(num|data)/i.test(m)&&/does not exist|could not find|schema cache/i.test(m))return "O cadastro dos dois CNPJs ainda não foi criado no banco. Rode o arquivo supabase-oficina-dois-cnpjs.sql no SQL Editor do Supabase.";
  if(/of_produtos_codint_uk/i.test(m))return "Número de produto repetido. Rode de novo o arquivo supabase-oficina-numeracao.sql no SQL Editor do Supabase.";
  if(/of_produtos_forn_uk/i.test(m))return "Já existe um produto com este código deste fornecedor.";
  if(/of_os_cliente_id_fkey/i.test(m))return "Este cliente tem ordens de serviço e não pode ser excluído. O histórico dele fica guardado.";
  if(/of_notas|of_bling_conexoes|fiscal_|\bncm\b/i.test(m)&&/does not exist|could not find|schema cache/i.test(m))return "As tabelas das notas fiscais ainda não foram criadas no banco. Rode o arquivo supabase-oficina-fiscal.sql no SQL Editor do Supabase.";
  if(/of_lancamentos|pago_em/i.test(m)&&/does not exist|could not find|schema cache/i.test(m))return "As tabelas do financeiro ainda não foram criadas no banco. Rode o arquivo supabase-oficina-financeiro.sql no SQL Editor do Supabase.";
  if(/of_(estoque_mov|compras|vendas|fornecedores)/i.test(m)&&/does not exist|could not find the table|schema cache/i.test(m))return "As tabelas de estoque, compras e vendas ainda não foram criadas no banco. Rode o arquivo supabase-oficina-estoque.sql no SQL Editor do Supabase.";
  if(/of_os/i.test(m)&&/does not exist|could not find the table|schema cache/i.test(m))return "A tabela de ordens de serviço ainda não foi criada no banco. Rode o arquivo supabase-oficina-os.sql no SQL Editor do Supabase.";
  if(/of_clientes_doc_uk|duplicate key/i.test(m))return "Já existe um cliente com este CNPJ/CPF.";
  if(/of_produtos/i.test(m)&&/does not exist|could not find the table|schema cache/i.test(m))return "A tabela de produtos ainda não foi criada no banco. Rode o arquivo supabase-oficina-produtos.sql no SQL Editor do Supabase.";
  if(/relation .* does not exist|could not find the table|schema cache/i.test(m))return "As tabelas da oficina ainda não foram criadas no banco. Rode o arquivo supabase-oficina-base.sql no SQL Editor do Supabase.";
  if(/JWT|not authenticated|permission denied|row-level security|violates not-null/i.test(m))return "Sua sessão expirou ou este e-mail não tem acesso. Entre de novo.";
  if(/network|failed to fetch/i.test(m))return "Sem conexão com a internet. Tente de novo.";
  return "Não foi possível salvar. Tente de novo.";
}
const TIPOS_CLI={consumidor:"Consumidor",parceiro:"Parceiro",frota:"Frota"};
const TIPOS_VEIC=[["carro","Carro de passeio","leve"],["utilitario","Utilitário / pickup","leve"],["moto","Moto","leve"],["caminhao","Caminhão","pesada"],["onibus","Ônibus","pesada"],["trator","Trator / máquina agrícola","pesada"],["maquina","Máquina / equipamento","pesada"],["outro","Outro","leve"]];
const nomeTipoVeic=k=>(TIPOS_VEIC.find(t=>t[0]===k)||[k,k])[1];
const fmtPlaca=s=>{const p=String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");return /^[A-Z]{3}\d{4}$/.test(p)?p.slice(0,3)+"-"+p.slice(3):p;};
const brl=n=>n==null||n===""?"—":"R$ "+money(n);
const hojeISO=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const diasDesde=iso=>Math.floor((Date.now()-new Date(iso).getTime())/86400000);
const lsGet=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};

/* ===================== entrada e saída ===================== */
async function iniciaApp(user){
  S.uid=user.id;S.email=user.email||"";
  try{await carregar();}catch(e){S.carregouErro=erroBanco(e);S.empresa=S.empresa||{};}
  carregaFotosIdx();
  $("#b-sair").onclick=sair;
  show("v-app");
  if(!location.hash||location.hash==="#")location.hash="#/inicio";
  rota();
}
// recarrega a página para não deixar telas nem dados na memória do navegador
async function sair(){
  try{const{error}=await supa.auth.signOut();if(error)throw error;}
  catch(e){try{await supa.auth.signOut({scope:"local"});}catch(e2){}}
  location.reload();
}

/* ===================== roteador ===================== */
const NAV_MOB=[["inicio","house","Início"],["os","clipboard-list","Ordens"],["clientes","users","Clientes"],["servicos","wrench","Serviços"],["mais","ellipsis","Mais"]];
const NAV_SIDE=[["inicio","house","Início"],["painel","layout-dashboard","Painel, DRE e balanço"],["os","clipboard-list","Ordens de serviço"],["-"],["clientes","users","Clientes"],["veiculos","car-front","Veículos e máquinas"],["servicos","wrench","Serviços e preços"],["produtos","package","Produtos e peças"],["cnpj","search-check","Consulta CNPJ"],["-"],
  ["estoque","boxes","Estoque"],["compras","truck","Compras"],["fornecedores","contact","Fornecedores"],["vendas","shopping-cart","Balcão (vendas)"],["financeiro","wallet","Financeiro"],["relatorios","chart-column","Relatórios"],["fiscal","file-text","Notas fiscais"],["-"],
  ["importar","file-spreadsheet","Importar planilha"],["empresa","building-2","Minha empresa"],["backup","download","Backup"]];
function desenhaNav(atual){
  const grupoMob={inicio:"inicio",os:"os",clientes:"clientes",servicos:"servicos"}[atual]||"mais";
  $("#nav").innerHTML=NAV_MOB.map(([k,i,t])=>`<a href="#/${k}" class="${k===grupoMob?"on":""}">${IC(i)}<span>${t}</span></a>`).join("");
  $("#sidenav").innerHTML=NAV_SIDE.map(([k,i,t])=>k==="-"?'<div class="sep"></div>':k[0]==="!"?`<a class="soon" aria-disabled="true">${IC(i)}<span>${t}</span><em>Em breve</em></a>`:`<a href="#/${k}" class="${k===atual?"on":""}">${IC(i)}<span>${t}</span></a>`).join("");
  $("#who-nome").textContent=S.email||"";
}
function rota(){
  if(!S.uid)return;
  const [r,a]=(location.hash.replace(/^#\/?/,"")||"inicio").split("/");
  const v=$("#view");window.scrollTo(0,0);
  desenhaNav(r);
  const mapa={inicio:telaInicio,os:()=>a?telaOrdem(v,a):telaOS(v),clientes:()=>a?telaCliente(v,a):telaClientes(v),veiculos:telaVeiculos,servicos:telaServicos,produtos:telaProdutos,estoque:telaEstoque,fornecedores:telaFornecedores,financeiro:telaFinanceiro,relatorios:telaRelatorios,painel:telaPainel,fiscal:telaFiscal,compras:()=>a?telaCompra(v,a):telaCompras(v),vendas:()=>a?telaVenda(v,a):telaVendas(v),cnpj:()=>telaCnpj(v,a),importar:telaImportar,empresa:telaEmpresa,backup:telaBackup,mais:telaMais};
  (mapa[r]||telaInicio)(v);
}
window.addEventListener("hashchange",rota);
const nomeEmpresa=()=>(S.empresa&&S.empresa.nome)||"Radiadores Banheza";

/* ===================== início ===================== */
function telaInicio(v){
  const e=S.empresa||{};
  const ult=lsGet("of_backup");const dias=ult?diasDesde(ult):null;
  const precisaBackup=S.clientes.length>0&&(dias==null||dias>30);
  const empOk=!!(e.nome&&(e.cnpj||e.telefone||e.whatsapp));
  const servOk=S.servicos.some(s=>s.preco_leve!=null||s.preco_pesada!=null);
  const passos=[
    ["#/empresa",empOk,"Dados da empresa","Nome, CNPJ e telefone que vão nos documentos."],
    ["#/servicos",servOk,"Serviços e preços","Cadastre o que a oficina faz, com o preço da linha leve e da linha pesada."],
    ["#/clientes",S.clientes.length>0,"Clientes","Cadastre à mão ou importe uma planilha."],
    ["#/backup",!!ult,"Primeiro backup","Baixe uma cópia dos seus dados. O ideal é repetir uma vez por mês."]
  ];
  const feitos=passos.filter(p=>p[1]).length;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Início</p><h1>${esc(nomeEmpresa())}</h1></div></div>
    ${S.carregouErro?`<div class="msg err">${esc(S.carregouErro)}</div>`:""}
    ${S.produtosErro?`<div class="msg warn">${esc(S.produtosErro)}</div>`:""}
    ${precisaBackup?`<div class="msg warn row between"><span>${dias==null?"Você ainda não fez nenhum backup dos seus dados.":"O último backup foi há "+dias+" dias."}</span><a class="btn sec sm" href="#/backup">Fazer backup</a></div>`:""}
    ${cartaoMEI()}
    <div class="kpis4">
      <div class="kpi"><b>${S.clientes.length}</b><span>Clientes</span></div>
      <div class="kpi"><b>${S.veiculos.length}</b><span>Veículos e máquinas</span></div>
      <div class="kpi"><b>${S.veiculos.filter(x=>x.linha==="leve").length} · ${S.veiculos.filter(x=>x.linha==="pesada").length}</b><span>Linha leve · pesada</span></div>
      <div class="kpi"><b>${S.servicos.filter(s=>s.ativo).length}</b><span>Serviços cadastrados</span></div>
      <a class="kpi" href="#/produtos" style="text-decoration:none;color:inherit"><b>${S.produtos.filter(p=>p.ativo).length.toLocaleString("pt-BR")}</b><span>Produtos e peças</span></a>
    </div>
    <div class="dash">
      <div class="card"><h2>Primeiros passos ${feitos===passos.length?"· tudo pronto":"· "+feitos+" de "+passos.length}</h2>
        <ul class="passos">${passos.map(([h,ok,t,d])=>`<li class="${ok?"feito":""}"><a href="${h}" style="display:contents;color:inherit;text-decoration:none"><span class="ck">${ok?IC("check","sm"):""}</span><div class="grow"><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div>${IC("chevron-right","sm")}</a></li>`).join("")}</ul>
      </div>
      <div class="card"><h2>Oficina agora</h2>
        ${S.osErro?`<p>${esc(S.osErro)}</p>`:`<div class="list" style="border:0;border-radius:0">
          ${[["entrada","Entrada (aguardando orçamento)","inbox"],["orcamento","Orçamento enviado (aguardando o cliente)","send"],["aprovado","Aprovadas (prontas para começar)","check"],["servico","Em serviço","wrench"],["pronto","Prontas para retirar","package-check"]].map(([k,n,ic])=>`<a class="item" href="#/os" data-st="${k}" style="min-height:52px">${IC(ic)}<div class="grow"><div class="t">${esc(n)}</div></div><b>${S.os.filter(o=>o.status===k).length}</b></a>`).join("")}
          ${S.os.filter(atrasada).length?`<a class="item" href="#/os" data-st="abertas" style="min-height:52px">${IC("clock")}<div class="grow"><div class="t" style="color:var(--danger)">Com prazo vencido</div></div><b style="color:var(--danger)">${S.os.filter(atrasada).length}</b></a>`:""}
          ${S.os.filter(emGarantia).length?`<a class="item" href="#/os" data-st="garantia" style="min-height:52px">${IC("shield-check")}<div class="grow"><div class="t">Entregues em garantia</div></div><b>${S.os.filter(emGarantia).length}</b></a>`:""}
        </div>
        <div class="actbar" style="margin-top:14px"><a class="btn primary" href="#/os/novo">${IC("plus","sm")} Nova ordem de serviço</a></div>`}
      </div>
      <div class="card"><h2>Estoque e balcão</h2>
        ${S.estoqueErro?`<p>${esc(S.estoqueErro)}</p>`:`<div class="list" style="border:0;border-radius:0">
          <a class="item" href="#/estoque" onclick="FE.f='repor'" style="min-height:52px">${IC("triangle-alert")}<div class="grow"><div class="t">Produtos para repor</div></div><b${S.produtos.filter(p=>p.ativo!==false&&abaixoMin(p)).length?' style="color:var(--danger)"':""}>${S.produtos.filter(p=>p.ativo!==false&&abaixoMin(p)).length}</b></a>
          <a class="item" href="#/vendas" style="min-height:52px">${IC("shopping-cart")}<div class="grow"><div class="t">Vendido hoje no balcão</div></div><b>${esc(brl(S.vendas.filter(x=>x.status==="concluida"&&x.data===hojeISO()).reduce((s,x)=>s+(+x.total),0)))}</b></a>
        </div>
        <div class="actbar" style="margin-top:14px"><a class="btn sec" href="#/vendas/novo">${IC("plus","sm")} Nova venda</a><a class="btn sec" href="#/compras/novo">${IC("truck","sm")} Registrar compra</a></div>`}
      </div>
      <div class="card"><h2>Financeiro</h2>
        ${S.finErro?`<p>${esc(S.finErro)}</p>`:(()=>{const pe=movimentos().filter(m=>!m.pago),rc=pe.filter(m=>m.sent==="in"),pg=pe.filter(m=>m.sent==="out"),vc=pg.filter(m=>m.data<hojeISO());return `<div class="list" style="border:0;border-radius:0">
          <a class="item" href="#/financeiro" onclick="FIN.aba='receber'" style="min-height:52px">${IC("hand-coins")}<div class="grow"><div class="t">A receber (${rc.length})</div></div><b>${esc(brl(somaV(rc)))}</b></a>
          <a class="item" href="#/financeiro" onclick="FIN.aba='pagar'" style="min-height:52px">${IC("receipt")}<div class="grow"><div class="t">A pagar (${pg.length})</div></div><b>${esc(brl(somaV(pg)))}</b></a>
          ${vc.length?`<a class="item" href="#/financeiro" onclick="FIN.aba='pagar'" style="min-height:52px">${IC("clock")}<div class="grow"><div class="t" style="color:var(--danger)">Contas vencidas</div></div><b style="color:var(--danger)">${vc.length}</b></a>`:""}
        </div>
        <div class="actbar" style="margin-top:14px"><a class="btn primary" href="#/painel">${IC("layout-dashboard","sm")} Painel do mês</a><a class="btn sec" href="#/financeiro">${IC("wallet","sm")} Abrir financeiro</a><a class="btn sec" href="#/relatorios">${IC("chart-column","sm")} Relatórios</a></div>`;})()}
      </div>
      <div class="card"><h2>O que vem a seguir</h2>
        <ul class="futuro">
          <li>${IC("camera","sm")}<span><b>Fotos na entrada:</b> registro do estado em que o radiador chegou.</span></li>
        </ul>
      </div>
    </div>`;
  v.querySelectorAll("[data-st]").forEach(a=>a.addEventListener("click",()=>{FO.st=a.dataset.st;}));
  if(!S.finErro)mostraSemResposta(v);
}
function telaMais(v){
  v.innerHTML=`<p class="eyebrow">Mais</p><h1>Mais opções</h1><p class="lead">${esc(S.email)}</p>
    <div class="list">
      <a class="item" href="#/veiculos"><span class="avatar">${IC("car-front")}</span><div class="grow"><div class="t">Veículos e máquinas</div><div class="d">${S.veiculos.length} cadastrados · placas, frotas e máquinas dos clientes</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/produtos"><span class="avatar">${IC("package")}</span><div class="grow"><div class="t">Produtos e peças</div><div class="d">${S.produtos.length} cadastrados · caixas, defletores, hélices e mais</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/estoque"><span class="avatar">${IC("boxes")}</span><div class="grow"><div class="t">Estoque</div><div class="d">Saldo das peças, entradas, saídas e lista de reposição</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/compras"><span class="avatar">${IC("truck")}</span><div class="grow"><div class="t">Compras</div><div class="d">${S.compras.length} registradas · entrada de mercadoria dos fornecedores</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/vendas"><span class="avatar">${IC("shopping-cart")}</span><div class="grow"><div class="t">Balcão (vendas)</div><div class="d">${S.vendas.length} vendas · produtos prontos sem ordem de serviço</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/fornecedores"><span class="avatar">${IC("contact")}</span><div class="grow"><div class="t">Fornecedores</div><div class="d">${S.fornecedores.length} cadastrados</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/cnpj"><span class="avatar">${IC("search-check")}</span><div class="grow"><div class="t">Consulta CNPJ</div><div class="d">Dados da Receita Federal · cadastre cliente ou fornecedor com um toque</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/painel"><span class="avatar">${IC("layout-dashboard")}</span><div class="grow"><div class="t">Painel, DRE e balanço</div><div class="d">Panorama do mês, faturamento do MEI, resultado e patrimônio</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/financeiro"><span class="avatar">${IC("wallet")}</span><div class="grow"><div class="t">Financeiro</div><div class="d">Contas a receber e a pagar, despesas e caixa do mês</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/relatorios"><span class="avatar">${IC("chart-column")}</span><div class="grow"><div class="t">Relatórios</div><div class="d">Faturamento, lucro, serviços e clientes por período</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/fiscal"><span class="avatar">${IC("file-text")}</span><div class="grow"><div class="t">Notas fiscais</div><div class="d">${S.notas.length} criadas · NFS-e e NF-e pelo Bling</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/importar"><span class="avatar">${IC("file-spreadsheet")}</span><div class="grow"><div class="t">Importar planilha</div><div class="d">Traga clientes do Bling ou de qualquer sistema</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/empresa"><span class="avatar">${IC("building-2")}</span><div class="grow"><div class="t">Minha empresa</div><div class="d">Dados, garantia e documentos</div></div>${IC("chevron-right","sm")}</a>
      <a class="item" href="#/backup"><span class="avatar">${IC("download")}</span><div class="grow"><div class="t">Backup</div><div class="d">Baixe uma cópia dos seus dados</div></div>${IC("chevron-right","sm")}</a>
    </div>
    <div style="margin-top:20px"><button class="btn sec block" id="sair">Sair</button></div>`;
  v.querySelector("#sair").onclick=sair;
}

/* ===================== clientes ===================== */
let FILTRO={q:"",tipo:""};
function telaClientes(v){
  const cont=t=>S.clientes.filter(c=>c.ativo&&(!t||c.tipo===t)).length;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Clientes</h1></div><div class="actbar"><a class="btn sec" href="#/importar">${IC("file-spreadsheet","sm")} Importar</a><a class="btn primary" href="#/clientes/novo">${IC("plus","sm")} Novo cliente</a></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar nome, CNPJ/CPF, telefone, cidade ou placa" value="${esc(FILTRO.q)}" aria-label="Buscar clientes"></div>
    <div class="chips" id="chips"><button class="chip ${FILTRO.tipo===""?"on":""}" data-t="">Todos (${cont("")})</button>${Object.entries(TIPOS_CLI).map(([k,n])=>`<button class="chip ${FILTRO.tipo===k?"on":""}" data-t="${k}">${n} (${cont(k)})</button>`).join("")}</div>
    <p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FILTRO.q).trim();
    const lista=S.clientes.filter(c=>c.ativo).filter(c=>!FILTRO.tipo||c.tipo===FILTRO.tipo).filter(c=>{
      if(!q)return true;
      const t=semAcento([c.razao,c.fantasia,c.cidade,c.bairro,c.contato,veicDe(c.id).map(x=>x.placa+" "+x.modelo+" "+x.marca).join(" ")].join(" "));
      const td=dig(c.doc),tt=dig(c.tel)+" "+dig(c.celular);
      return q.split(/\s+/).every(w=>t.includes(w)||(dig(w).length>=3&&(td.includes(dig(w))||tt.includes(dig(w)))));
    }).sort((a,b)=>nomeCli(a).localeCompare(nomeCli(b),"pt-BR"));
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" cliente":" clientes");
    const mostra=lista.slice(0,300);
    if(!lista.length){
      v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.clientes.length?"Nenhum cliente encontrado. Tente outra busca.":"Você ainda não tem clientes. Cadastre o primeiro ou importe uma planilha."}</p>${S.clientes.length?"":`<div class="actbar" style="justify-content:center"><a class="btn primary" href="#/clientes/novo">Novo cliente</a><a class="btn sec" href="#/importar">Importar planilha</a></div>`}</div>`;
      return;
    }
    const tb=c=>`<span class="badge ${c.tipo==="consumidor"?"":"azul"}">${esc(TIPOS_CLI[c.tipo]||c.tipo)}</span>`;
    const mob=`<div class="list only-mob">${mostra.map(c=>`<a class="item" href="#/clientes/${esc(c.id)}"><span class="avatar">${esc(iniciais(c))}</span><div class="grow"><div class="t">${esc(nomeCli(c))}</div><div class="d">${esc([c.cidade&&(c.cidade+(c.uf?"/"+c.uf:"")),fmtTel(c.celular||c.tel)].filter(Boolean).join(" · ")||"Sem endereço")}</div></div>${tb(c)}${IC("chevron-right","sm")}</a>`).join("")}</div>`;
    const desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th>Cliente</th><th>Tipo</th><th>Contato</th><th>Telefone</th><th>Cidade</th><th>Veículos</th></tr></thead><tbody>${mostra.map(c=>`<tr data-cli="${esc(c.id)}"><td><b>${esc(nomeCli(c))}</b>${c.fantasia&&c.razao&&c.fantasia!==c.razao?`<div style="color:var(--n-500);font-size:12px">${esc(c.razao)}</div>`:""}</td><td>${tb(c)}</td><td>${esc(c.contato)}</td><td style="white-space:nowrap">${esc(fmtTel(c.celular||c.tel))}</td><td>${esc([c.cidade,c.uf].filter(Boolean).join("/"))}</td><td>${veicDe(c.id).length||"—"}</td></tr>`).join("")}</tbody></table></div>`;
    v.querySelector("#lista").innerHTML=mob+desk+(lista.length>300?`<p class="lead" style="margin-top:10px">Mostrando 300 de ${lista.length}. Use a busca para achar os demais.</p>`:"");
    v.querySelectorAll("#lista tr[data-cli]").forEach(tr=>tr.onclick=()=>{location.hash="#/clientes/"+tr.dataset.cli;});
  };
  v.querySelector("#q").oninput=e=>{FILTRO.q=e.target.value;desenha();};
  v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{FILTRO.tipo=b.dataset.t;v.querySelectorAll("#chips .chip").forEach(x=>x.classList.toggle("on",x===b));desenha();});
  desenha();
}

/* CEP -> endereço (ViaCEP). ids: prefixo_cep, prefixo_endereco, prefixo_bairro, prefixo_cidade, prefixo_uf, prefixo_numero */
function ligaCep(root,p){
  const cep=root.querySelector("#"+p+"_cep"),cm=root.querySelector("#"+p+"_cepmsg");
  cep.oninput=async()=>{
    const d=dig(cep.value);if(d.length>5)cep.value=d.slice(0,5)+"-"+d.slice(5,8);
    if(d.length!==8){cm.textContent="Digite o CEP para preencher o endereço.";return;}
    cm.textContent="Buscando…";
    try{
      const r=await fetch("https://viacep.com.br/ws/"+d+"/json/");const j=await r.json();
      if(j.erro){cm.textContent="CEP não encontrado. Preencha o endereço à mão.";return;}
      const set=(k,val)=>{const e=root.querySelector("#"+p+"_"+k);if(e&&!e.value.trim()&&val)e.value=val;};
      set("endereco",j.logradouro);set("bairro",j.bairro);set("cidade",j.localidade);set("uf",j.uf);
      cm.textContent="Endereço preenchido. Confira e informe o número.";root.querySelector("#"+p+"_numero").focus();
    }catch(e){cm.textContent="Não foi possível buscar o CEP agora. Preencha o endereço à mão.";}
  };
}
const cardEndereco=(p,o)=>`<div class="f"><label for="${p}_cep">CEP</label><input id="${p}_cep" inputmode="numeric" maxlength="9" value="${esc(fmtCep(o.cep))}" placeholder="00000-000"><span class="hint" id="${p}_cepmsg">Digite o CEP para preencher o endereço.</span></div>
  <div class="f"><label for="${p}_endereco">Rua / avenida</label><input id="${p}_endereco" value="${esc(o.endereco)}"></div>
  <div class="grid2"><div class="f"><label for="${p}_numero">Número</label><input id="${p}_numero" value="${esc(o.numero)}"></div><div class="f"><label for="${p}_complemento">Complemento</label><input id="${p}_complemento" value="${esc(o.complemento)}"></div></div>
  <div class="grid2"><div class="f"><label for="${p}_bairro">Bairro</label><input id="${p}_bairro" value="${esc(o.bairro)}"></div><div class="grid2 keep"><div class="f"><label for="${p}_cidade">Cidade</label><input id="${p}_cidade" value="${esc(o.cidade)}"></div><div class="f"><label for="${p}_uf">UF</label><input id="${p}_uf" maxlength="2" value="${esc(o.uf)}"></div></div></div>`;

function telaCliente(v,id){
  const novo=id==="novo";
  const c=novo?{id:null,tipo:"consumidor",razao:"",fantasia:"",doc:"",ie:"",cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",tel:"",celular:"",email:"",contato:"",obs:"",origem:"manual",ativo:true}:cliPorId(id);
  const doCnpj=novo&&PRE_CLI;if(doCnpj){Object.assign(c,PRE_CLI);PRE_CLI=null;}
  if(!c){v.innerHTML=`<div class="empty"><p>Cliente não encontrado.</p><a class="btn sec" href="#/clientes">Voltar</a></div>`;return;}
  const campo=(k,rot,extra)=>`<div class="f"><label for="c_${k}">${rot}</label><input id="c_${k}" value="${esc(c[k]==null?"":c[k])}" ${extra||""}></div>`;
  const veics=()=>veicDe(c.id).sort((a,b)=>String(a.placa).localeCompare(String(b.placa)));
  const desenhaVeics=()=>{
    const el=v.querySelector("#veics");if(!el)return;
    el.innerHTML=veics().length?`<div class="list" style="border:0;border-radius:0">${veics().map(x=>`<div class="item" data-vei="${esc(x.id)}"><span class="avatar">${IC(x.linha==="pesada"?"truck":"car-front")}</span><div class="grow"><div class="t">${esc([x.marca,x.modelo].filter(Boolean).join(" ")||nomeTipoVeic(x.tipo))}${x.ano?" · "+esc(x.ano):""}</div><div class="d">${esc(fmtPlaca(x.placa)||"Sem placa")} · ${esc(nomeTipoVeic(x.tipo))}</div></div><span class="badge ${x.linha==="pesada"?"warn":"azul"}">Linha ${x.linha}</span>${IC("chevron-right","sm")}</div>`).join("")}</div>`:`<p style="margin:0">Nenhum veículo ou máquina cadastrado para este cliente.</p>`;
    el.querySelectorAll("[data-vei]").forEach(e=>e.onclick=()=>formVeiculo(S.veiculos.find(x=>x.id===e.dataset.vei),c.id,desenhaVeics));
  };
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/clientes" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px">Cliente</p><h1>${novo?"Novo cliente":esc(nomeCli(c))}</h1></div></div>
      <div class="actbar"><button class="btn primary" id="salvar2" type="button">Salvar cliente</button></div></div>
    <div id="msg">${doCnpj?`<div class="msg info">Dados trazidos da Receita Federal. Confira o tipo de cliente e o contato e toque em Salvar.</div>`:""}</div>
    <div class="formgrid">
    <div class="card"><h2>Dados do cliente</h2>
      <div class="f"><label for="c_tipo">Tipo de cliente</label><select id="c_tipo">${Object.entries(TIPOS_CLI).map(([k,n])=>`<option value="${k}" ${c.tipo===k?"selected":""}>${n}</option>`).join("")}</select><span class="hint">Consumidor: pessoa física. Parceiro: loja ou mecânica que traz serviço. Frota: transportadora ou empresa com vários veículos.</span></div>
      <div class="f"><label for="c_razao">Nome ou razão social</label><input id="c_razao" value="${esc(c.razao)}" autocomplete="off"></div>
      ${campo("fantasia","Nome fantasia")}
      <div class="grid2">${campo("doc","CPF ou CNPJ",'inputmode="numeric"')}${campo("ie","Inscrição estadual")}</div>
      ${btnBuscaCnpj("c_rf","c_rfmsg","Com o CNPJ, preenche nome, endereço e contato.")}
    </div>
    <div class="card"><h2>Contato</h2>
      ${campo("contato","Nome da pessoa de contato")}
      <div class="grid2">${campo("celular","Celular / WhatsApp",'inputmode="tel"')}${campo("tel","Telefone",'inputmode="tel"')}</div>
      ${campo("email","E-mail",'type="email"')}
      <div class="actbar">${hrefTel(c.celular||c.tel)?`<a class="btn sec sm" href="${hrefTel(c.celular||c.tel)}">${IC("phone","sm")} Ligar</a>`:""}${hrefWpp(c.celular||c.tel)?`<a class="btn sec sm" target="_blank" rel="noopener" href="${hrefWpp(c.celular||c.tel)}">${IC("message-circle","sm")} WhatsApp</a>`:""}</div>
    </div>
    <div class="card"><h2>Endereço</h2>${cardEndereco("c",c)}</div>
    <div class="card"><h2>Observações</h2><div class="f" style="margin:0"><textarea id="c_obs" placeholder="Combinados, preferências, cuidados com este cliente…">${esc(c.obs)}</textarea></div></div>
    <div class="card span2"><div class="sec-h" style="margin-top:0"><h2 style="margin:0">Veículos e máquinas</h2>${novo?"":`<button class="btn sec sm" id="addv" type="button">${IC("plus","sm")} Adicionar veículo</button>`}</div>
      ${novo?`<p style="margin:0">Salve o cliente para cadastrar os veículos e máquinas dele.</p>`:`<div id="veics"></div>`}</div>
    ${novo?"":`<div class="card span2"><div class="sec-h" style="margin-top:0"><h2 style="margin:0">Ordens de serviço</h2><a class="btn sec sm" href="#/os/novo?cliente=${esc(c.id)}">${IC("plus","sm")} Nova ordem de serviço</a></div>
      ${osDe(c.id).length?`<div class="list" style="border:0;border-radius:0">${osDe(c.id).slice(0,30).map(o=>`<a class="item" href="#/os/${esc(o.id)}"><div class="grow"><div class="t">${esc(fmtNumOS(o.numero))} · ${esc(o.veiculo_desc||"Sem veículo")}</div><div class="d">${esc(dataBR(o.entrada_em))}${o.defeito?" · "+esc(o.defeito.slice(0,70)):""}</div></div><span class="badge ${COR_ST[o.status]}">${esc(NOME_ST[o.status]||o.status)}</span><b style="white-space:nowrap">${o.total>0?esc(brl(o.total)):""}</b></a>`).join("")}</div>`:`<p style="margin:0">${S.osErro?esc(S.osErro):"Este cliente ainda não tem ordens de serviço."}</p>`}</div>`}
    </div>
    <div class="actbar" style="margin-top:16px"><button class="btn primary" id="salvar">Salvar cliente</button>${novo?"":'<button class="btn danger" id="excluir">Excluir</button>'}<a class="btn sec" href="#/clientes">Cancelar</a></div>`;
  if(!novo){desenhaVeics();v.querySelector("#addv").onclick=()=>formVeiculo(null,c.id,desenhaVeics);}
  v.querySelector("#salvar2").onclick=()=>v.querySelector("#salvar").click();
  ligaCep(v,"c");
  ligaBuscaCnpj(v,"#c_doc","#c_rf","#c_rfmsg",(r,set)=>set("#c_razao",r.razao)+set("#c_fantasia",r.fantasia)+set("#c_ie",r.ie)+set("#c_celular",r.celular)+set("#c_tel",r.tel)+set("#c_email",r.email)+set("#c_cep",fmtCep(r.cep))+set("#c_endereco",r.endereco)+set("#c_numero",r.numero)+set("#c_complemento",r.complemento)+set("#c_bairro",r.bairro)+set("#c_cidade",r.cidade)+set("#c_uf",r.uf));
  v.querySelector("#salvar").onclick=async()=>{
    const g=k=>v.querySelector("#c_"+k).value.trim();
    const msg=t=>{v.querySelector("#msg").innerHTML=`<div class="msg err">${esc(t)}</div>`;window.scrollTo(0,0);};
    if(!g("razao"))return msg("Digite o nome ou a razão social do cliente.");
    const doc=dig(g("doc"));
    if(doc&&doc.length!==11&&doc.length!==14)return msg("O CNPJ tem 14 números e o CPF tem 11. Confira o que foi digitado.");
    const dup=doc&&S.clientes.find(x=>x.doc===doc&&x.id!==c.id);
    if(dup)return msg("Já existe um cliente com este CNPJ/CPF: "+nomeCli(dup)+".");
    const obj={tipo:v.querySelector("#c_tipo").value,razao:g("razao"),fantasia:g("fantasia"),doc,ie:g("ie"),cep:dig(g("cep")),endereco:g("endereco"),numero:g("numero"),complemento:g("complemento"),bairro:g("bairro"),cidade:g("cidade"),uf:g("uf").toUpperCase(),
      tel:g("tel"),celular:g("celular"),email:g("email"),contato:g("contato"),obs:v.querySelector("#c_obs").value.trim(),atualizado_em:new Date().toISOString()};
    const b=v.querySelector("#salvar");b.disabled=true;b.textContent="Salvando…";
    try{
      const q=novo?supa.from("of_clientes").insert({...obj,origem:"manual"}).select().single():supa.from("of_clientes").update(obj).eq("id",c.id).select().single();
      const{data,error}=await q;if(error)throw error;
      if(novo){S.clientes.push(data);toast("Cliente salvo. Agora você pode cadastrar os veículos.");location.hash="#/clientes/"+data.id;}
      else{Object.assign(c,data);toast("Cliente salvo.");location.hash="#/clientes";}
    }catch(e){msg(erroBanco(e));b.disabled=false;b.textContent="Salvar cliente";}
  };
  const ex=v.querySelector("#excluir");
  ex&&(ex.onclick=()=>confirma("Excluir cliente?","Os veículos e máquinas deste cliente também serão apagados. Isso não pode ser desfeito.","Excluir",async()=>{
    const{error}=await supa.from("of_clientes").delete().eq("id",c.id);
    if(error)return toast(erroBanco(error));
    S.clientes=S.clientes.filter(x=>x.id!==c.id);S.veiculos=S.veiculos.filter(x=>x.cliente_id!==c.id);
    toast("Cliente excluído.");location.hash="#/clientes";
  }));
}

/* ===================== consulta CNPJ (dados públicos da Receita Federal · API publica.cnpj.ws) =====================
   Mesmo serviço usado no app da H2O. Gratuito, sem chave, até 3 consultas por minuto por aparelho.
   As 10 últimas consultas ficam guardadas no aparelho e reabrem sem gastar consulta. */
const CNPJ_API="https://publica.cnpj.ws/cnpj/";
const CNPJ_DIAS_CACHE=7;
let CNPJ_ATUAL=null;   // última consulta aberta na tela
let PRE_CLI=null;      // dados que a tela de consulta manda para "Novo cliente"
function cnpjValido(s){
  const d=dig(s);if(d.length!==14||/^(\d)\1{13}$/.test(d))return false;
  const dv=n=>{let soma=0,p=n-7;for(let i=0;i<n;i++){soma+=+d[i]*p--;if(p<2)p=9;}const r=soma%11;return r<2?0:11-r;};
  return dv(12)===+d[12]&&dv(13)===+d[13];
}
function mascaraCnpj(s){const d=dig(s).slice(0,14);let r=d.slice(0,2);if(d.length>2)r+="."+d.slice(2,5);if(d.length>5)r+="."+d.slice(5,8);if(d.length>8)r+="/"+d.slice(8,12);if(d.length>12)r+="-"+d.slice(12);return r;}
function ultimasCnpj(){try{const l=JSON.parse(lsGet("of_cnpj_ult")||"[]");return Array.isArray(l)?l:[];}catch(e){return [];}}
function guardaCnpj(j,em){
  const d=dig(j&&j.estabelecimento&&j.estabelecimento.cnpj);if(!d)return;
  const l=ultimasCnpj().filter(x=>x.cnpj!==d);
  l.unshift({cnpj:d,nome:(j.estabelecimento.nome_fantasia||j.razao_social||"").trim(),sit:j.estabelecimento.situacao_cadastral||"",em,j});
  lsSet("of_cnpj_ult",JSON.stringify(l.slice(0,10)));
}
/* devolve {j, em, cache}. Usa a cópia guardada (até 7 dias) a menos que forcar=true. */
async function consultaCnpj(s,forcar){
  const d=dig(s);
  if(!d)throw new Error("Digite o CNPJ.");
  if(d.length===11)throw new Error("Isso é um CPF. A consulta na Receita é só para CNPJ (14 números).");
  if(d.length!==14)throw new Error("O CNPJ tem 14 números. Confira o que foi digitado.");
  if(!cnpjValido(d))throw new Error("Este CNPJ não existe: os dois últimos números (dígitos verificadores) não conferem. Confira o que foi digitado.");
  if(!forcar){
    const g=ultimasCnpj().find(x=>x.cnpj===d);
    if(g&&g.j&&(Date.now()-new Date(g.em).getTime())<CNPJ_DIAS_CACHE*864e5){guardaCnpj(g.j,g.em);return{j:g.j,em:g.em,cache:true};}
  }
  if(navigator.onLine===false)throw new Error("Sem internet. A consulta de CNPJ precisa de conexão.");
  let r;
  try{r=await fetch(CNPJ_API+d);}
  catch(e){throw new Error("Não foi possível falar com a Receita agora. Verifique a internet e tente de novo.");}
  if(r.status===404)throw new Error("CNPJ não encontrado na base da Receita Federal.");
  if(r.status===429){const w=parseInt(r.headers.get("retry-after"),10);throw new Error("A consulta gratuita permite 3 CNPJs por minuto. Espere "+(w>0&&w<600?w+" segundos":"um minuto")+" e tente de novo.");}
  if(!r.ok)throw new Error("A Receita não respondeu (erro "+r.status+"). Tente de novo em instantes.");
  let j;try{j=await r.json();}catch(e){throw new Error("A resposta da Receita veio incompleta. Tente de novo.");}
  if(!j||!j.estabelecimento)throw new Error("A Receita não devolveu os dados deste CNPJ. Tente de novo em instantes.");
  const em=new Date().toISOString();guardaCnpj(j,em);
  return{j,em,cache:false};
}
/* resposta da Receita -> campos do cadastro (mesmos nomes da tabela of_clientes) */
function cnpjParaCadastro(j){
  const e=(j&&j.estabelecimento)||{},uf=(e.estado&&e.estado.sigla)||"";
  const ies=e.inscricoes_estaduais||[];
  const ie=(ies.find(x=>x.ativo&&x.estado&&x.estado.sigla===uf)||{}).inscricao_estadual||"";
  const fones=[[e.ddd1,e.telefone1],[e.ddd2,e.telefone2]].map(([a,b])=>dig((a||"")+(b||""))).filter(x=>x.length>=10);
  const cel=fones.find(x=>x.length===11&&x[2]==="9")||"";
  const fixo=fones.find(x=>x!==cel)||"";
  return{razao:(j.razao_social||"").trim(),fantasia:(e.nome_fantasia||"").trim(),doc:dig(e.cnpj),ie,cep:dig(e.cep),
    endereco:[e.tipo_logradouro,e.logradouro].filter(Boolean).join(" ").replace(/\s+/g," ").trim(),numero:(e.numero||"").trim(),
    complemento:(e.complemento||"").replace(/\s+/g," ").trim(),bairro:(e.bairro||"").trim(),cidade:(e.cidade&&e.cidade.nome)||"",uf,
    celular:cel?fmtTel(cel):"",tel:fixo?fmtTel(fixo):"",email:(e.email||"").trim().toLowerCase(),situacao:e.situacao_cadastral||"",abertura:String(e.data_inicio_atividade||"").slice(0,10)};
}
/* linhas de informação: [rótulo, valor, ícone, ocupa 2 colunas] */
function camposCnpj(j){
  const e=j.estabelecimento||{},r=cnpjParaCadastro(j),s=j.simples;
  const fones=[[e.ddd1,e.telefone1],[e.ddd2,e.telefone2]].map(([a,b])=>fmtTel(dig((a||"")+(b||"")))).filter(Boolean);
  const ies=(e.inscricoes_estaduais||[]).map(x=>x.inscricao_estadual+(x.estado&&x.estado.sigla?" ("+x.estado.sigla+")":"")+(x.ativo?"":" · inativa"));
  const at=e.atividade_principal;
  const simples=s?[s.simples==="Sim"?"Optante"+(s.data_opcao_simples?" desde "+dataBR(s.data_opcao_simples):""):"Não optante",s.mei==="Sim"?"MEI":""].filter(Boolean).join(" · "):"";
  return[
    ["Endereço",[r.endereco,r.numero,r.complemento,r.bairro].filter(Boolean).join(", "),"map-pin",2],
    ["Cidade / UF",[r.cidade,r.uf].filter(Boolean).join(" / "),"map",1],
    ["CEP",fmtCep(r.cep),"mailbox",1],
    ["Telefone",fones.join(" · "),"phone",1],
    ["E-mail",r.email,"mail",1],
    ["CNAE principal",at?[at.subclasse,at.descricao].filter(Boolean).join(" — "):"","tag",2],
    ["Inscrições estaduais",ies.join(" · "),"file-text",2],
    ["Capital social",j.capital_social!=null&&j.capital_social!==""?brl(+j.capital_social):"","banknote",1],
    ["Porte",j.porte&&j.porte.descricao,"building",1],
    ["Natureza jurídica",j.natureza_juridica&&j.natureza_juridica.descricao,"landmark",1],
    ["Início da atividade",dataBR(e.data_inicio_atividade),"calendar",1],
    ["Simples Nacional",simples,"receipt",1]
  ].filter(x=>x[1]);
}
const rotuloCampo=k=>k.replace(/^estabelecimento\./,"").replace(/\[(\d+)\]/g," $1").replace(/\./g," › ").replace(/_/g," ");
function achataJson(o,p,out){
  out=out||[];
  if(o==null||o===""){out.push([p,""]);return out;}
  if(Array.isArray(o)){if(!o.length)out.push([p,""]);o.forEach((x,i)=>achataJson(x,p+"["+(i+1)+"]",out));return out;}
  if(typeof o==="object"){Object.keys(o).forEach(k=>achataJson(o[k],p?p+"."+k:k,out));return out;}
  out.push([p,String(o).trim()]);return out;
}
function baixarArq(nome,conteudo,tipo){
  const u=URL.createObjectURL(new Blob([conteudo],{type:tipo}));
  const a=document.createElement("a");a.href=u;a.download=nome;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),1500);
}
async function copiaTexto(t,ok){try{await navigator.clipboard.writeText(t);toast(ok);}catch(e){toast("Não foi possível copiar neste navegador.");}}
function resumoCnpj(j){
  const r=cnpjParaCadastro(j);
  return [j.razao_social,r.fantasia&&"Nome fantasia: "+r.fantasia,"CNPJ: "+fmtDoc(r.doc),"Situação: "+(r.situacao||"—")]
    .concat(camposCnpj(j).map(([k,v])=>k+": "+v)).filter(Boolean).join("\n");
}
function docCnpj(j){
  const e=j.estabelecimento||{},r=cnpjParaCadastro(j),soc=j.socios||[],sec=e.atividades_secundarias||[];
  return `<div class="pdoc"><div class="ph1">${logoDoc()}<div class="pinfo"><div class="emp">${esc(j.razao_social)}</div>${r.fantasia?`<div>${esc(r.fantasia)}</div>`:""}<div>CNPJ ${esc(fmtDoc(r.doc))}${e.tipo?" · "+esc(e.tipo):""}</div></div>
    <div class="num"><div class="t">CONSULTA CNPJ</div><div>Situação: <b>${esc(r.situacao||"—")}</b>${e.data_situacao_cadastral?" desde "+esc(dataBR(e.data_situacao_cadastral)):""}</div><div>Emitido em ${esc(new Date().toLocaleDateString("pt-BR"))}</div></div></div>
    ${camposCnpj(j).map(([k,v])=>`<div class="bx"><b>${esc(k)}:</b> ${esc(v)}</div>`).join("")}
    ${soc.length?`<div class="bx"><b>Sócios:</b> ${soc.map(s=>esc(s.nome)+(s.qualificacao_socio&&s.qualificacao_socio.descricao?" ("+esc(s.qualificacao_socio.descricao.trim())+")":"")).join("; ")}</div>`:""}
    ${sec.length?`<div class="bx sm"><b>Atividades secundárias:</b> ${sec.map(a=>esc(a.subclasse+" "+a.descricao)).join("; ")}</div>`:""}
    <div class="rod">Fonte: dados públicos da Receita Federal${j.atualizado_em?" (atualizados em "+esc(dataBR(j.atualizado_em))+")":""}. Emitido por ${esc(nomeEmpresa())}.</div></div>`;
}
/* botão "Buscar na Receita" ao lado do campo CNPJ de um formulário.
   Preenche só os campos vazios e avisa quantos foram mantidos. aplicar(r,set) devolve a soma dos set(). */
function ligaBuscaCnpj(root,docSel,btnSel,msgSel,aplicar){
  const b=root.querySelector(btnSel),m=root.querySelector(msgSel),inp=root.querySelector(docSel);if(!b||!inp)return;
  b.onclick=async()=>{
    const rot=b.innerHTML;b.disabled=true;b.textContent="Buscando…";m.textContent="";
    try{
      const{j}=await consultaCnpj(inp.value);
      const r=cnpjParaCadastro(j);let mantidos=0;
      const set=(sel,val)=>{const e=root.querySelector(sel);if(!e||!val)return 0;const atual=e.value.trim();if(atual){if(semAcento(atual)!==semAcento(String(val)))mantidos++;return 0;}e.value=val;return 1;};
      inp.value=r.doc;
      const n=aplicar(r,set);
      m.innerHTML=(r.situacao&&r.situacao!=="Ativa"?`<b style="color:var(--danger)">Atenção: CNPJ ${esc(r.situacao.toLowerCase())} na Receita.</b> `:"")+
        esc(n?(n===1?"1 campo preenchido":n+" campos preenchidos")+" com os dados da Receita. Confira antes de salvar.":"Nenhum campo vazio para preencher.")+
        (mantidos?esc(" "+(mantidos===1?"1 campo que já estava preenchido foi mantido":mantidos+" campos que já estavam preenchidos foram mantidos")+"."):"");
    }catch(e){m.textContent=e.message;}
    finally{b.disabled=false;b.innerHTML=rot;}
  };
}
const btnBuscaCnpj=(id,msgId,dica)=>`<div class="cnpj-fbusca"><button class="btn sec sm" type="button" id="${id}">${IC("search-check","sm")} Buscar CNPJ na Receita</button><span class="hint" id="${msgId}">${esc(dica||"Digite o CNPJ acima e toque aqui para preencher o resto.")}</span></div>`;

function telaCnpj(v,a){
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Consulta CNPJ</h1></div></div>
    <p class="lead">Dados públicos da Receita Federal: razão social, situação, endereço, contato, atividades e sócios. Depois é só cadastrar como cliente ou fornecedor.</p>
    <form class="card cnpj-form" id="cf" autocomplete="off" novalidate>
      <label for="cq">CNPJ</label>
      <div class="cnpj-linha"><input id="cq" inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00"><button class="btn primary" id="cb" type="submit">${IC("search","sm")} Consultar</button></div>
      <span class="hint">Pode colar com ou sem pontos, a máscara entra sozinha. Gratuito: até 3 CNPJs por minuto. Consultas dos últimos ${CNPJ_DIAS_CACHE} dias reabrem sem gastar consulta.</span>
    </form>
    <div id="cult"></div><div id="cmsg"></div><div id="cres"></div>`;
  const inp=v.querySelector("#cq"),btn=v.querySelector("#cb"),res=v.querySelector("#cres"),msg=v.querySelector("#cmsg"),ult=v.querySelector("#cult");
  inp.oninput=()=>{inp.value=mascaraCnpj(inp.value);};
  const vazio=()=>{res.innerHTML=`<div class="empty"><p>Digite um CNPJ para começar. A consulta traz razão social, situação cadastral, endereço, telefone, e-mail, CNAE, inscrições estaduais, Simples Nacional e sócios.</p></div>`;};
  const desenhaUlt=()=>{
    const l=ultimasCnpj();
    ult.innerHTML=l.length?`<div class="card"><div class="row between" style="margin-bottom:10px"><h2 style="margin:0;font-size:15px">${IC("history","sm")} Últimas consultas</h2><button class="btn sec sm" id="climp" type="button">Limpar</button></div>
      <div class="chips" style="margin:0;flex-wrap:wrap">${l.map(x=>`<button class="chip cnpj-chip" type="button" data-c="${esc(x.cnpj)}"><i class="dot ${x.sit==="Ativa"?"ok":"no"}"></i>${esc(x.nome||fmtDoc(x.cnpj))}<small>${esc(fmtDoc(x.cnpj))}</small></button>`).join("")}</div></div>`:"";
    ult.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{inp.value=mascaraCnpj(b.dataset.c);busca(false);});
    const lp=ult.querySelector("#climp");lp&&(lp.onclick=()=>{lsSet("of_cnpj_ult","[]");desenhaUlt();toast("Lista de consultas apagada deste aparelho.");});
  };
  const busca=async forcar=>{
    msg.innerHTML="";btn.disabled=true;btn.textContent="Consultando…";
    res.innerHTML=`<div class="empty"><p>Consultando a Receita Federal…</p></div>`;
    try{
      const c=await consultaCnpj(inp.value,forcar);CNPJ_ATUAL=c;
      history.replaceState(null,"","#/cnpj/"+dig(inp.value));
      desenhaCnpj(res,c,()=>busca(true));desenhaUlt();
    }catch(e){res.innerHTML="";msg.innerHTML=`<div class="msg err">${esc(e.message)}</div>`;if(!res.innerHTML)vazio();}
    finally{btn.disabled=false;btn.innerHTML=IC("search","sm")+" Consultar";}
  };
  v.querySelector("#cf").onsubmit=e=>{e.preventDefault();busca(false);};
  desenhaUlt();
  if(a&&dig(a)){inp.value=mascaraCnpj(a);busca(false);}
  else if(CNPJ_ATUAL){inp.value=mascaraCnpj(CNPJ_ATUAL.j.estabelecimento.cnpj);desenhaCnpj(res,CNPJ_ATUAL,()=>busca(true));}
  else{vazio();inp.focus();}
}
function desenhaCnpj(el,c,refazer){
  const j=c.j,e=j.estabelecimento||{},r=cnpjParaCadastro(j),d=r.doc;
  const cor={Ativa:"good",Suspensa:"warn",Inapta:"crit",Baixada:"crit",Nula:"crit"}[r.situacao]||"";
  const cli=S.clientes.find(x=>dig(x.doc)===d),forn=(S.fornecedores||[]).find(x=>dig(x.doc)===d);
  const soc=j.socios||[],sec=e.atividades_secundarias||[];
  const todos=achataJson(j,"");
  const cheios=todos.filter(x=>x[1]!=="");
  const mot=e.motivo_situacao_cadastral&&e.motivo_situacao_cadastral.descricao;
  const quando=new Date(c.em);
  el.innerHTML=`${r.situacao&&r.situacao!=="Ativa"?`<div class="msg warn">Atenção: na Receita este CNPJ está <b>${esc(r.situacao)}</b>${mot?" ("+esc(mot)+")":""}. Confira antes de fechar negócio ou emitir nota.</div>`:""}
    <div class="card cnpj-res">
      <div class="cnpj-hd"><div class="grow"><p class="eyebrow" style="margin-bottom:6px">Razão social</p><h2 class="cnpj-nome">${esc(j.razao_social)}</h2>
        ${r.fantasia?`<div class="cnpj-fant">Nome fantasia: <b>${esc(r.fantasia)}</b></div>`:""}<div class="cnpj-num">${esc(fmtDoc(d))}</div></div>
        <div class="cnpj-st"><span class="badge ${cor}">${esc(r.situacao||"—")}</span>${e.data_situacao_cadastral?`<small>desde ${esc(dataBR(e.data_situacao_cadastral))}</small>`:""}
          <div class="badges">${e.tipo?`<span class="badge azul">${esc(e.tipo)}</span>`:""}${j.simples&&j.simples.mei==="Sim"?'<span class="badge">MEI</span>':""}</div></div></div>
      <div class="cnpj-tiles">${camposCnpj(j).map(([k,val,ic,sp])=>`<div class="cnpj-tile${sp===2?" span2":""}"><span class="avatar">${IC(ic,"sm")}</span><div class="grow"><div class="k">${esc(k)}</div><div class="v">${esc(val)}</div></div></div>`).join("")}</div>
      <p class="cnpj-at">${j.atualizado_em?"Base da Receita atualizada em "+esc(dataBR(j.atualizado_em))+" · ":""}${c.cache?"consulta guardada de ":"consultado em "}${esc(quando.toLocaleDateString("pt-BR"))} às ${esc(quando.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}))}</p>
      <div class="actbar">
        ${cli?`<a class="btn primary" href="#/clientes/${esc(cli.id)}">${IC("user","sm")} Abrir cliente</a>`:`<button class="btn primary" id="ccli" type="button">${IC("user-plus","sm")} Cadastrar como cliente</button>`}
        <button class="btn sec" id="cfor" type="button">${IC(forn?"contact":"truck","sm")} ${forn?"Abrir fornecedor":"Cadastrar como fornecedor"}</button>
        <button class="btn sec" id="ccop" type="button">${IC("copy","sm")} Copiar resumo</button>
        <button class="btn sec" id="cimp" type="button">${IC("printer","sm")} Imprimir / PDF</button>
        <button class="btn sec" id="cref" type="button">${IC("refresh-cw","sm")} Consultar de novo</button>
      </div>
    </div>
    ${soc.length?`<div class="sec-h"><h2>Quadro de sócios (${soc.length})</h2></div><div class="list">${soc.map(s=>`<div class="item" style="cursor:default"><span class="avatar">${IC(s.tipo==="Pessoa Jurídica"?"building-2":"user","sm")}</span><div class="grow"><div class="t">${esc(s.nome)}</div><div class="d">${esc([s.qualificacao_socio&&s.qualificacao_socio.descricao&&s.qualificacao_socio.descricao.trim(),s.data_entrada&&"desde "+dataBR(s.data_entrada),s.faixa_etaria].filter(Boolean).join(" · "))}</div></div></div>`).join("")}</div>`:""}
    ${sec.length?`<div class="sec-h"><h2>Atividades secundárias (${sec.length})</h2></div><div class="list">${sec.map(a=>`<div class="item" style="cursor:default;min-height:0"><div class="grow"><div class="t" style="font-weight:500">${esc(a.descricao)}</div><div class="d">CNAE ${esc(a.subclasse)}</div></div></div>`).join("")}</div>`:""}
    <details class="card cnpj-tudo"><summary>${IC("braces","sm")} <b>Todos os dados retornados</b><span>${cheios.length} campos com informação</span></summary>
      <div class="actbar" style="margin:14px 0 12px"><button class="btn sec sm" id="ccsv" type="button">${IC("file-spreadsheet","sm")} Baixar CSV</button><button class="btn sec sm" id="cjson" type="button">${IC("download","sm")} Baixar JSON</button><button class="btn sec sm" id="ccopj" type="button">${IC("copy","sm")} Copiar JSON</button><label class="chk" style="margin:0 0 0 auto"><input type="checkbox" id="cvaz"> Mostrar campos vazios</label></div>
      <div class="tblwrap"><table><tbody id="ctb"></tbody></table></div></details>`;
  const tb=el.querySelector("#ctb");
  const linhas=vaz=>{tb.innerHTML=(vaz?todos:cheios).map(([k,val])=>`<tr><td style="color:var(--n-500);white-space:nowrap">${esc(rotuloCampo(k))}</td><td>${val===""?'<span style="color:var(--n-400)">—</span>':esc(val)}</td></tr>`).join("");};
  linhas(false);
  el.querySelector("#cvaz").onchange=ev=>linhas(ev.target.checked);
  const ccli=el.querySelector("#ccli");
  ccli&&(ccli.onclick=()=>{const x=cnpjParaCadastro(j);delete x.situacao;delete x.abertura;PRE_CLI=Object.assign({tipo:"parceiro"},x);location.hash="#/clientes/novo";});
  el.querySelector("#cfor").onclick=()=>{
    const redesenha=()=>desenhaCnpj(el,c,refazer);
    if(forn)return formFornecedor(forn,redesenha);
    formFornecedor(null,redesenha,null,{nome:r.fantasia||r.razao,doc:r.doc,cidade:r.cidade,whatsapp:r.celular,tel:r.tel,email:r.email});
  };
  el.querySelector("#ccop").onclick=()=>copiaTexto(resumoCnpj(j),"Resumo copiado.");
  el.querySelector("#cimp").onclick=()=>imprimir(docCnpj(j),"size:A4;margin:12mm");
  el.querySelector("#cref").onclick=()=>refazer&&refazer();
  el.querySelector("#cjson").onclick=()=>baixarArq("cnpj-"+d+".json",JSON.stringify(j,null,2),"application/json");
  el.querySelector("#ccopj").onclick=()=>copiaTexto(JSON.stringify(j,null,2),"JSON copiado.");
  el.querySelector("#ccsv").onclick=()=>{
    const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
    baixarArq("cnpj-"+d+".csv","﻿"+["campo;valor"].concat(todos.map(([k,val])=>q(rotuloCampo(k))+";"+q(val))).join("\r\n"),"text/csv;charset=utf-8");
  };
}

/* ===================== veículos e máquinas ===================== */
let FV={q:"",linha:""};
function telaVeiculos(v){
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Veículos e máquinas</h1></div><div class="actbar"><button class="btn primary" id="novo">${IC("plus","sm")} Novo veículo</button></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar placa, marca, modelo ou cliente" value="${esc(FV.q)}" aria-label="Buscar veículos"></div>
    <div class="chips" id="chips">${[["","Todos"],["leve","Linha leve"],["pesada","Linha pesada"]].map(([k,n])=>`<button class="chip ${FV.linha===k?"on":""}" data-l="${k}">${n}</button>`).join("")}</div>
    <p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FV.q).trim();
    const lista=S.veiculos.filter(x=>x.ativo).filter(x=>!FV.linha||x.linha===FV.linha).filter(x=>{
      if(!q)return true;
      const c=cliPorId(x.cliente_id);
      const t=semAcento([x.placa,x.marca,x.modelo,x.ano,x.cor,nomeTipoVeic(x.tipo),c?nomeCli(c):""].join(" "));
      return q.split(/\s+/).every(w=>t.includes(w));
    }).sort((a,b)=>String(a.placa||"~").localeCompare(String(b.placa||"~")));
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" veículo":" veículos");
    if(!lista.length){
      v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.veiculos.length?"Nenhum veículo encontrado. Tente outra busca.":S.clientes.length?"Você ainda não cadastrou veículos ou máquinas.":"Cadastre primeiro um cliente para depois cadastrar os veículos dele."}</p></div>`;return;
    }
    const mostra=lista.slice(0,300);
    const nome=x=>[x.marca,x.modelo].filter(Boolean).join(" ")||nomeTipoVeic(x.tipo);
    const mob=`<div class="list only-mob">${mostra.map(x=>{const c=cliPorId(x.cliente_id);return `<div class="item" data-vei="${esc(x.id)}"><span class="avatar">${IC(x.linha==="pesada"?"truck":"car-front")}</span><div class="grow"><div class="t">${esc(nome(x))}${x.ano?" · "+esc(x.ano):""}</div><div class="d">${esc(fmtPlaca(x.placa)||"Sem placa")} · ${esc(c?nomeCli(c):"")}</div></div><span class="badge ${x.linha==="pesada"?"warn":"azul"}">${x.linha==="pesada"?"Pesada":"Leve"}</span></div>`;}).join("")}</div>`;
    const desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th>Placa</th><th>Veículo ou máquina</th><th>Tipo</th><th>Linha</th><th>Cliente</th></tr></thead><tbody>${mostra.map(x=>{const c=cliPorId(x.cliente_id);return `<tr data-vei="${esc(x.id)}"><td><b>${esc(fmtPlaca(x.placa)||"—")}</b></td><td>${esc(nome(x))}${x.ano?" · "+esc(x.ano):""}${x.cor?`<div style="color:var(--n-500);font-size:12px">${esc(x.cor)}</div>`:""}</td><td>${esc(nomeTipoVeic(x.tipo))}</td><td><span class="badge ${x.linha==="pesada"?"warn":"azul"}">${x.linha==="pesada"?"Pesada":"Leve"}</span></td><td>${c?`<a href="#/clientes/${esc(c.id)}" onclick="event.stopPropagation()">${esc(nomeCli(c))}</a>`:""}</td></tr>`;}).join("")}</tbody></table></div>`;
    v.querySelector("#lista").innerHTML=mob+desk+(lista.length>300?`<p class="lead" style="margin-top:10px">Mostrando 300 de ${lista.length}. Use a busca para achar os demais.</p>`:"");
    v.querySelectorAll("#lista [data-vei]").forEach(e=>e.onclick=()=>formVeiculo(S.veiculos.find(x=>x.id===e.dataset.vei),null,desenha));
  };
  v.querySelector("#q").oninput=e=>{FV.q=e.target.value;desenha();};
  v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{FV.linha=b.dataset.l;v.querySelectorAll("#chips .chip").forEach(x=>x.classList.toggle("on",x===b));desenha();});
  v.querySelector("#novo").onclick=()=>{
    if(!S.clientes.length)return toast("Cadastre primeiro um cliente.");
    formVeiculo(null,null,desenha);
  };
  desenha();
}
function formVeiculo(x,cliId,depois){
  let clienteId=x?x.cliente_id:cliId;
  let linhaTocada=!!x;
  const o=x||{linha:"leve",tipo:"carro",placa:"",marca:"",modelo:"",ano:"",cor:"",obs:""};
  const pick=!clienteId;
  sheet(`<h2>${x?"Editar veículo ou máquina":"Novo veículo ou máquina"}</h2>
    ${pick?`<div class="f"><label for="vc">Cliente</label><input id="vc" placeholder="Digite o nome para buscar" autocomplete="off"><div class="pickbox" id="vcl" hidden></div></div>`:`<p style="margin:0 0 12px">Cliente: <b>${esc(cliPorId(clienteId)?nomeCli(cliPorId(clienteId)):"")}</b></p>`}
    <div class="grid2"><div class="f"><label for="vt">Tipo</label><select id="vt">${TIPOS_VEIC.map(([k,n])=>`<option value="${k}" ${o.tipo===k?"selected":""}>${n}</option>`).join("")}</select></div>
      <div class="f"><label for="vl">Linha</label><select id="vl"><option value="leve" ${o.linha==="leve"?"selected":""}>Linha leve</option><option value="pesada" ${o.linha==="pesada"?"selected":""}>Linha pesada</option></select></div></div>
    <div class="grid2"><div class="f"><label for="vp">Placa</label><input id="vp" value="${esc(fmtPlaca(o.placa))}" maxlength="8" autocapitalize="characters" placeholder="ABC-1D23"></div><div class="f"><label for="va">Ano</label><input id="va" inputmode="numeric" maxlength="4" value="${esc(o.ano)}"></div></div>
    <div class="grid2"><div class="f"><label for="vm">Marca</label><input id="vm" value="${esc(o.marca)}" placeholder="Ex.: Volvo"></div><div class="f"><label for="vd">Modelo</label><input id="vd" value="${esc(o.modelo)}" placeholder="Ex.: FH 460"></div></div>
    <div class="f"><label for="vk">Cor</label><input id="vk" value="${esc(o.cor)}"></div>
    <div class="f"><label for="vo">Observações</label><textarea id="vo">${esc(o.obs)}</textarea></div>
    <div id="vm2"></div>
    <div class="actbar"><button class="btn primary" id="vs">Salvar</button>${x?'<button class="btn danger" id="vx">Excluir</button>':""}<button class="btn sec" id="vcn">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#vm2").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#vcn").onclick=closeSheet;
    d.querySelector("#vl").onchange=()=>{linhaTocada=true;};
    d.querySelector("#vt").onchange=e=>{if(!linhaTocada){const t=TIPOS_VEIC.find(z=>z[0]===e.target.value);if(t)d.querySelector("#vl").value=t[2];}};
    d.querySelector("#vp").oninput=e=>{e.target.value=e.target.value.toUpperCase();};
    if(pick){
      const inp=d.querySelector("#vc"),box=d.querySelector("#vcl");
      const lista=()=>{
        const q=semAcento(inp.value).trim();
        const l=S.clientes.filter(c=>c.ativo&&(!q||q.split(/\s+/).every(w=>semAcento(nomeCli(c)+" "+c.razao+" "+c.cidade).includes(w)))).sort((a,b)=>nomeCli(a).localeCompare(nomeCli(b),"pt-BR")).slice(0,40);
        box.hidden=!l.length;box.innerHTML=l.map(c=>`<button type="button" data-c="${esc(c.id)}">${esc(nomeCli(c))}<small>${esc([c.cidade,fmtDoc(c.doc)].filter(Boolean).join(" · "))}</small></button>`).join("");
        box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{clienteId=b.dataset.c;inp.value=nomeCli(cliPorId(clienteId));box.hidden=true;});
      };
      inp.oninput=()=>{clienteId=null;lista();};inp.onfocus=lista;
    }
    d.querySelector("#vs").onclick=async()=>{
      if(!clienteId)return msg("Escolha o cliente na lista.");
      const g=id=>d.querySelector(id).value.trim();
      const ano=g("#va");if(ano&&!/^\d{4}$/.test(ano))return msg("O ano deve ter 4 números. Exemplo: 2018.");
      const obj={cliente_id:clienteId,tipo:g("#vt"),linha:g("#vl"),placa:g("#vp").toUpperCase().replace(/[^A-Z0-9]/g,""),marca:g("#vm"),modelo:g("#vd"),ano,cor:g("#vk"),obs:g("#vo")};
      if(!obj.placa&&!obj.modelo&&!obj.marca)return msg("Informe pelo menos a placa, a marca ou o modelo.");
      const dup=obj.placa&&S.veiculos.find(z=>z.placa===obj.placa&&z.id!==(x&&x.id));
      if(dup)return msg("Já existe um veículo com esta placa"+(cliPorId(dup.cliente_id)?" (cliente "+nomeCli(cliPorId(dup.cliente_id))+")":"")+".");
      const b=d.querySelector("#vs");b.disabled=true;b.textContent="Salvando…";
      const q=x?supa.from("of_veiculos").update(obj).eq("id",x.id).select().single():supa.from("of_veiculos").insert(obj).select().single();
      const{data,error}=await q;
      if(error){msg(erroBanco(error));b.disabled=false;b.textContent="Salvar";return;}
      if(x)Object.assign(x,data);else S.veiculos.push(data);
      closeSheet();toast("Veículo salvo.");depois&&depois();
    };
    x&&(d.querySelector("#vx").onclick=()=>confirma("Excluir veículo?","Isso não pode ser desfeito.","Excluir",async()=>{
      const{error}=await supa.from("of_veiculos").delete().eq("id",x.id);
      if(error)return toast(erroBanco(error));
      S.veiculos=S.veiculos.filter(z=>z.id!==x.id);toast("Veículo excluído.");depois&&depois();
    }));
  });
}

/* ===================== serviços e preços ===================== */
const SERV_COMUNS=[["Teste de vazamento (pressurização)","Diagnóstico"],["Limpeza e desentupimento da colmeia","Limpeza"],["Limpeza química","Limpeza"],["Reparo de vazamento (solda)","Reparo"],["Troca de colmeia","Reparo"],["Troca de tanque","Reparo"],["Recuperação completa do radiador","Reparo"],["Troca de tampa e válvula","Peças"],["Troca de mangueiras","Peças"],["Revisão do sistema de arrefecimento","Revisão"],["Pintura do radiador","Acabamento"]];
const fmtDur=m=>{m=Math.round(m);const h=Math.floor(m/60),r=m%60;return h?(h+"h"+(r?" "+String(r).padStart(2,"0")+"min":"")):m+" min";};
let FS={q:""};
function telaServicos(v){
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Serviços e preços</h1></div><div class="actbar"><button class="btn sec" id="comuns">${IC("list-plus","sm")} Serviços comuns</button><button class="btn primary" id="novo">${IC("plus","sm")} Novo serviço</button></div></div>
    <p class="lead">O preço de cada serviço pode ser diferente na linha leve (carros, utilitários e motos) e na linha pesada (caminhões, ônibus e máquinas). Na ordem de serviço, o app usa o preço da linha do veículo.</p>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar serviço ou categoria" value="${esc(FS.q)}" aria-label="Buscar serviços"></div>
    <div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FS.q).trim();
    const lista=S.servicos.filter(s=>!q||q.split(/\s+/).every(w=>semAcento(s.nome+" "+s.categoria).includes(w))).sort((a,b)=>(a.categoria||"~").localeCompare(b.categoria||"~","pt-BR")||a.nome.localeCompare(b.nome,"pt-BR"));
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.servicos.length?"Nenhum serviço encontrado.":"Nenhum serviço cadastrado. Crie o primeiro ou use a lista de serviços comuns de radiador como ponto de partida."}</p></div>`;return;}
    const mob=`<div class="list only-mob">${lista.map(s=>`<div class="item" data-s="${esc(s.id)}"><span class="avatar">${IC("wrench")}</span><div class="grow"><div class="t">${esc(s.nome)}${s.ativo?"":" (inativo)"}</div><div class="d">Leve ${esc(brl(s.preco_leve))} · Pesada ${esc(brl(s.preco_pesada))}</div></div>${IC("chevron-right","sm")}</div>`).join("")}</div>`;
    const desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th>Serviço</th><th>Categoria</th><th>Linha leve</th><th>Linha pesada</th><th>Tempo</th><th>Garantia</th><th></th></tr></thead><tbody>${lista.map(s=>`<tr data-s="${esc(s.id)}"><td><b>${esc(s.nome)}</b></td><td>${esc(s.categoria)}</td><td style="white-space:nowrap">${esc(brl(s.preco_leve))}</td><td style="white-space:nowrap">${esc(brl(s.preco_pesada))}</td><td>${s.tempo_min?esc(fmtDur(s.tempo_min)):"—"}</td><td>${s.garantia_dias!=null?s.garantia_dias+" dias":"padrão"}</td><td>${s.ativo?"":'<span class="badge">Inativo</span>'}</td></tr>`).join("")}</tbody></table></div>`;
    v.querySelector("#lista").innerHTML=mob+desk;
    v.querySelectorAll("#lista [data-s]").forEach(e=>e.onclick=()=>formServico(S.servicos.find(s=>s.id===e.dataset.s),desenha));
  };
  v.querySelector("#q").oninput=e=>{FS.q=e.target.value;desenha();};
  v.querySelector("#novo").onclick=()=>formServico(null,desenha);
  v.querySelector("#comuns").onclick=()=>{
    const faltam=SERV_COMUNS.filter(([n])=>!S.servicos.some(s=>chave(s.nome)===chave(n)));
    if(!faltam.length)return toast("Você já tem todos os serviços da lista.");
    sheet(`<h2>Adicionar serviços comuns?</h2><p>Vamos criar ${faltam.length} serviços típicos de oficina de radiador, ainda sem preço. Depois você toca em cada um para colocar o valor da linha leve e da linha pesada.</p><div class="actbar"><button class="btn primary" id="cs2">Adicionar</button><button class="btn sec" id="cn2">Cancelar</button></div>`,d=>{
      d.querySelector("#cn2").onclick=closeSheet;
      d.querySelector("#cs2").onclick=async()=>{
        const{data,error}=await supa.from("of_servicos").insert(faltam.map(([nome,categoria])=>({nome,categoria}))).select();
        closeSheet();
        if(error)return toast(erroBanco(error));
        S.servicos.push(...data);toast(data.length+" serviços adicionados.");desenha();
      };
    });
  };
  desenha();
}
function formServico(s,depois){
  const o=s||{nome:"",categoria:"",preco_leve:null,preco_pesada:null,tempo_min:null,garantia_dias:null,descricao:"",ativo:true};
  const mv=n=>n==null?"":String(n).replace(".",",");
  sheet(`<h2>${s?"Editar serviço":"Novo serviço"}</h2>
    <div class="f"><label for="sn">Nome do serviço</label><input id="sn" value="${esc(o.nome)}" placeholder="Ex.: Troca de colmeia"></div>
    <div class="f"><label for="sc">Categoria</label><input id="sc" list="sclist" value="${esc(o.categoria)}" placeholder="Ex.: Reparo"><datalist id="sclist">${[...new Set(SERV_COMUNS.map(z=>z[1]).concat(S.servicos.map(z=>z.categoria).filter(Boolean)))].map(c=>`<option value="${esc(c)}">`).join("")}</datalist></div>
    <div class="grid2"><div class="f"><label for="spl">Preço na linha leve (R$)</label><input id="spl" inputmode="decimal" value="${esc(mv(o.preco_leve))}" placeholder="Ex.: 180,00"></div><div class="f"><label for="spp">Preço na linha pesada (R$)</label><input id="spp" inputmode="decimal" value="${esc(mv(o.preco_pesada))}" placeholder="Ex.: 450,00"></div></div>
    <p style="margin:-4px 0 12px;font-size:12px;color:var(--n-500)">Deixe em branco o preço da linha em que você não faz este serviço.</p>
    <div class="grid2"><div class="f"><label for="st">Tempo estimado (minutos)</label><input id="st" inputmode="numeric" value="${o.tempo_min==null?"":esc(o.tempo_min)}"></div><div class="f"><label for="sg">Garantia (dias)</label><input id="sg" inputmode="numeric" value="${o.garantia_dias==null?"":esc(o.garantia_dias)}" placeholder="Padrão: ${esc((S.empresa&&S.empresa.garantia_dias)||90)}"></div></div>
    <div class="f"><label for="sd">Descrição</label><textarea id="sd" placeholder="O que está incluído neste serviço">${esc(o.descricao)}</textarea></div>
    <label class="chk"><input type="checkbox" id="sa" ${o.ativo?"checked":""}> Serviço ativo (aparece nas ordens de serviço)</label>
    <div id="sm"></div>
    <div class="actbar" style="margin-top:8px"><button class="btn primary" id="ss">Salvar</button>${s?'<button class="btn danger" id="sx">Excluir</button>':""}<button class="btn sec" id="scn">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#sm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#scn").onclick=closeSheet;
    d.querySelector("#ss").onclick=async()=>{
      const g=id=>d.querySelector(id).value.trim();
      if(!g("#sn"))return msg("Digite o nome do serviço.");
      const pl=parseMoney(g("#spl")),pp=parseMoney(g("#spp"));
      if(Number.isNaN(pl)||Number.isNaN(pp))return msg("Confira os preços: use apenas números, como 180,00.");
      const ni=k=>{const t=g(k);return t===""?null:Math.max(0,parseInt(t,10)||0);};
      const obj={nome:g("#sn"),categoria:g("#sc"),preco_leve:pl,preco_pesada:pp,tempo_min:ni("#st"),garantia_dias:ni("#sg"),descricao:g("#sd"),ativo:d.querySelector("#sa").checked};
      const b=d.querySelector("#ss");b.disabled=true;b.textContent="Salvando…";
      const q=s?supa.from("of_servicos").update(obj).eq("id",s.id).select().single():supa.from("of_servicos").insert(obj).select().single();
      const{data,error}=await q;
      if(error){msg(erroBanco(error));b.disabled=false;b.textContent="Salvar";return;}
      if(s)Object.assign(s,data);else S.servicos.push(data);
      closeSheet();toast("Serviço salvo.");depois&&depois();
    };
    s&&(d.querySelector("#sx").onclick=()=>confirma("Excluir serviço?","Isso não pode ser desfeito. Se preferir apenas esconder, desmarque \"Serviço ativo\".","Excluir",async()=>{
      const{error}=await supa.from("of_servicos").delete().eq("id",s.id);
      if(error)return toast(erroBanco(error));
      S.servicos=S.servicos.filter(z=>z.id!==s.id);toast("Serviço excluído.");depois&&depois();
    }));
  });
}

/* ===================== produtos e peças ===================== */
const UNIDADES=[["un","unidade"],["pct","pacote"],["cx","caixa"],["kg","quilo"],["L","litro"],["m","metro"],["par","par"],["kit","kit"]];
const CATALOGOS=[{id:"supersoldas",nome:"Super Soldas",desc:"Caixas, defletores, hélices, conexões, soldas e acessórios (catálogos Leve 2027, Importada, Pesada e Acessórios 2026)",arquivo:"produtos-super-soldas.json"}];
const COL=new Intl.Collator("pt-BR",{numeric:true,sensitivity:"base"});
/* fotos dos produtos do catálogo da Super Soldas: arquivos fotos-produtos/<código>.jpg, listados em indice.json */
let FOTOS_IDX=null;
async function carregaFotosIdx(){
  if(FOTOS_IDX)return;
  const s=new Set();
  try{const r=await fetch("fotos-produtos/indice.json");if(r.ok)(await r.json()).forEach(c=>s.add(String(c)));}catch(e){}
  FOTOS_IDX=s;
}
const fotoProd=p=>p&&p.cod_fornecedor&&FOTOS_IDX&&/super\s*soldas/i.test(p.fornecedor||"")&&FOTOS_IDX.has(String(p.cod_fornecedor))?"fotos-produtos/"+encodeURIComponent(p.cod_fornecedor)+".jpg":"";
const miniFoto=p=>{const u=fotoProd(p);return u?`<img class="pfoto" src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">`:"";};
const fmtQtd=n=>(+n||0).toLocaleString("pt-BR",{maximumFractionDigits:3});
const nomeLinha=l=>l==="leve"?"Leve":l==="pesada"?"Pesada":"";
let FP={q:"",cat:"",mont:"",linha:"",est:"",ord:"",lim:100};
const CAT_PRIM=["Caixas","Defletores","Hélices","Suportes e torneirinhas","Conexões e adaptadores"];   // aparecem primeiro na lista
const rankCat=c=>{const i=CAT_PRIM.indexOf(c);return i<0?99:i;};
const repete=p=>!p.aplicacao||semAcento(p.nome).includes(semAcento(p.aplicacao));
/* matéria-prima: material de uso da oficina; entra em compras e estoque, mas não aparece para vender */
const CAT_MP="Matéria-prima";
const ehMP=p=>/^\s*mat[eé]ria[\s-]*prima\s*$/i.test((p&&p.categoria)||"");
/* "Meu número" (codigo_interno): dado pelo banco, não muda. O código do fornecedor fica à parte. */
const meuNum=p=>p.codigo_interno?"Nº "+p.codigo_interno:"";
const codForn=p=>p.cod_fornecedor?"forn. "+p.cod_fornecedor:"";
// no item de venda ou OS vai o meu número; na compra, o código do fornecedor
const codItem=(p,campo)=>{const c=campo==="preco_custo"?p.cod_fornecedor:(p.codigo_interno||p.cod_fornecedor);return c?" (cód. "+c+")":"";};
// quem digitou um número exato vê esse produto primeiro (meu número antes do código do fornecedor)
const exatoPrimeiro=(l,t)=>{if(!/^\d+$/.test(t))return l;const peso=p=>/^\d+$/.test(p.codigo_interno||"")&&+p.codigo_interno===+t?2:p.cod_fornecedor===t?1:0;return l.sort((a,b)=>peso(b)-peso(a));};
function opcoesProd(campo,atual,rotulo){
  const m=new Map();S.produtos.forEach(p=>{const v=p[campo];if(v)m.set(v,(m.get(v)||0)+1);});
  return `<option value="">${esc(rotulo)}</option>`+[...m.entries()].sort((a,b)=>COL.compare(a[0],b[0])).map(([v,n])=>`<option value="${esc(v)}" ${v===atual?"selected":""}>${esc(v)} (${n})</option>`).join("");
}
function telaProdutos(v){
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Produtos e peças</h1></div><div class="actbar"><button class="btn sec" id="cat">${IC("book-open","sm")} Catálogo de fornecedor</button><button class="btn primary" id="novo">${IC("plus","sm")} Novo produto</button></div></div>
    <p class="lead">Peças e produtos que a oficina compra e vende, com o código que o fornecedor usa. O estoque começa zerado e passa a ser movimentado pelas compras e vendas nas próximas etapas.</p>
    ${S.produtosErro?`<div class="msg warn">${esc(S.produtosErro)}</div>`:""}
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar nome, código, veículo ou medida" value="${esc(FP.q)}" aria-label="Buscar produtos"></div>
    <div class="filtros">
      <select id="fc" aria-label="Categoria">${opcoesProd("categoria",FP.cat,"Todas as categorias")}</select>
      <select id="fm" aria-label="Montadora">${opcoesProd("montadora",FP.mont,"Todas as montadoras")}</select>
      <select id="fl" aria-label="Linha"><option value="">Todas as linhas</option><option value="leve" ${FP.linha==="leve"?"selected":""}>Linha leve</option><option value="pesada" ${FP.linha==="pesada"?"selected":""}>Linha pesada</option></select>
      <select id="fe" aria-label="Estoque"><option value="">Todo o estoque</option><option value="com" ${FP.est==="com"?"selected":""}>Com estoque</option><option value="zero" ${FP.est==="zero"?"selected":""}>Estoque zerado</option><option value="baixo" ${FP.est==="baixo"?"selected":""}>Abaixo do mínimo</option></select>
      <select id="fo" aria-label="Ordem da lista"><option value="">Ordem: categoria</option><option value="num" ${FP.ord==="num"?"selected":""}>Ordem: meu número</option></select>
    </div>
    <p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FP.q).trim().split(/\s+/).filter(Boolean);
    const lista=S.produtos.filter(p=>(!FP.cat||p.categoria===FP.cat)&&(!FP.mont||p.montadora===FP.mont)&&(!FP.linha||p.linha===FP.linha)
      &&(!FP.est||(FP.est==="com"?+p.estoque>0:FP.est==="zero"?!(+p.estoque>0):(+p.estoque_minimo>0&&+p.estoque<+p.estoque_minimo)))
      &&q.every(w=>p._b.includes(w)))
      .sort((a,b)=>(FP.ord==="num"?COL.compare(a.codigo_interno||"~",b.codigo_interno||"~"):0)||rankCat(a.categoria)-rankCat(b.categoria)||COL.compare(a.categoria||"~",b.categoria||"~")||COL.compare(a.montadora,b.montadora)||COL.compare(a.nome,b.nome));
    v.querySelector("#cont").textContent=lista.length.toLocaleString("pt-BR")+(lista.length===1?" produto":" produtos");
    if(!lista.length){
      v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.produtos.length?"Nenhum produto encontrado. Tente outra busca ou limpe os filtros.":"Você ainda não tem produtos. Cadastre o primeiro ou traga o catálogo de um fornecedor."}</p>${S.produtos.length||S.produtosErro?"":`<div class="actbar" style="justify-content:center"><button class="btn primary" id="cat2">Catálogo de fornecedor</button><button class="btn sec" id="novo2">Novo produto</button></div>`}</div>`;
      const c2=v.querySelector("#cat2");c2&&(c2.onclick=()=>catalogoFornecedor(v));const n2=v.querySelector("#novo2");n2&&(n2.onclick=()=>formProduto(null,()=>telaProdutos(v)));
      return;
    }
    const mostra=lista.slice(0,FP.lim);
    const bd=p=>[nomeLinha(p.linha)&&`<span class="badge azul">${nomeLinha(p.linha)}</span>`,p.importado&&'<span class="badge">Importado</span>',ehMP(p)&&'<span class="badge warn">Matéria-prima</span>',p.ativo===false&&'<span class="badge">Inativo</span>'].filter(Boolean).join(" ");
    const est=p=>{const baixo=+p.estoque_minimo>0&&+p.estoque<+p.estoque_minimo;return `<span class="${baixo?"badge warn":""}">${esc(fmtQtd(p.estoque))} ${esc(p.unidade||"un")}</span>`;};
    const mob=`<div class="list only-mob">${mostra.map(p=>`<div class="item" data-p="${esc(p.id)}">${miniFoto(p)||`<span class="avatar">${IC("package")}</span>`}<div class="grow"><div class="t">${esc(p.nome)}</div><div class="d">${esc([meuNum(p),codForn(p),p.medidas,p.montadora].filter(Boolean).join(" · "))}</div><div class="badges">${bd(p)}</div></div><div style="text-align:right;font-size:13px">${est(p)}<div class="sub">${esc(brl(p.preco_venda))}</div></div></div>`).join("")}</div>`;
    const desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th style="width:70px"></th><th>Meu nº</th><th>Cód. fornecedor</th><th>Produto</th><th>Categoria</th><th>Medidas</th><th>Estoque</th><th>Preço de venda</th></tr></thead><tbody>${mostra.map(p=>`<tr data-p="${esc(p.id)}"><td>${miniFoto(p)}</td><td><b>${esc(p.codigo_interno||"—")}</b></td><td><span class="cod">${esc(p.cod_fornecedor||"—")}</span><div class="sub">${esc(p.fornecedor)}</div></td><td><b>${esc(p.nome)}</b>${repete(p)?"":`<div class="sub">${esc(p.aplicacao.length>90?p.aplicacao.slice(0,88)+"…":p.aplicacao)}</div>`}<div class="badges">${bd(p)}</div></td><td>${esc(p.categoria)}</td><td style="white-space:nowrap">${esc(p.medidas||"—")}</td><td style="white-space:nowrap">${est(p)}</td><td style="white-space:nowrap">${esc(brl(p.preco_venda))}</td></tr>`).join("")}</tbody></table></div>`;
    v.querySelector("#lista").innerHTML=mob+desk+(lista.length>mostra.length?`<div style="margin-top:12px"><button class="btn sec block" id="mais">Mostrar mais ${Math.min(100,lista.length-mostra.length)} (faltam ${(lista.length-mostra.length).toLocaleString("pt-BR")})</button></div>`:"");
    v.querySelectorAll("#lista [data-p]").forEach(e=>e.onclick=()=>formProduto(S.produtos.find(p=>p.id===e.dataset.p),()=>telaProdutos(v)));
    const mais=v.querySelector("#mais");mais&&(mais.onclick=()=>{FP.lim+=100;desenha();});
  };
  const reinicia=()=>{FP.lim=100;desenha();};
  v.querySelector("#q").oninput=e=>{FP.q=e.target.value;reinicia();};
  v.querySelector("#fc").onchange=e=>{FP.cat=e.target.value;reinicia();};
  v.querySelector("#fm").onchange=e=>{FP.mont=e.target.value;reinicia();};
  v.querySelector("#fl").onchange=e=>{FP.linha=e.target.value;reinicia();};
  v.querySelector("#fe").onchange=e=>{FP.est=e.target.value;reinicia();};
  v.querySelector("#fo").onchange=e=>{FP.ord=e.target.value;reinicia();};
  v.querySelector("#novo").onclick=()=>formProduto(null,()=>telaProdutos(v));
  v.querySelector("#cat").onclick=()=>catalogoFornecedor(v);
  desenha();
  if(!FOTOS_IDX)carregaFotosIdx().then(()=>{if(FOTOS_IDX.size&&v.isConnected&&location.hash.startsWith("#/produtos"))desenha();});
}
function formProduto(p,depois){
  const o=p||{nome:"",fornecedor:"",cod_fornecedor:"",codigo_interno:"",categoria:"",montadora:"",linha:"",importado:false,posicao:"",aplicacao:"",medidas:"",comprimento_mm:null,largura_mm:null,unidade:"un",estoque:0,estoque_minimo:0,preco_custo:null,preco_venda:null,localizacao:"",obs:"",ativo:true};
  const mv=n=>n==null||n===""?"":String(n).replace(".",",");
  const lista=(campo,id)=>`<datalist id="${id}">${[...new Set(S.produtos.map(z=>z[campo]).filter(Boolean))].sort((a,b)=>COL.compare(a,b)).map(c=>`<option value="${esc(c)}">`).join("")}</datalist>`;
  sheet(`<h2>${p?"Editar produto":"Novo produto"}</h2>
    ${fotoProd(o)?`<img class="pfoto-g" src="${esc(fotoProd(o))}" alt="Foto do produto" onerror="this.remove()">`:""}
    <div class="f"><label for="pn">Nome do produto</label><input id="pn" value="${esc(o.nome)}" placeholder="Ex.: Caixa Palio Fire Inferior (Fiat)"></div>
    <div class="grid2"><div class="f"><label for="pf">Fornecedor</label><input id="pf" list="pflist" value="${esc(o.fornecedor)}" placeholder="Ex.: Super Soldas">${lista("fornecedor","pflist")}</div><div class="f"><label for="pc">Código do fornecedor</label><input id="pc" value="${esc(o.cod_fornecedor||"")}" placeholder="O código que ele usa"></div></div>
    <div class="grid2"><div class="f"><label for="pi">Meu número</label><input id="pi" value="${esc(o.codigo_interno||"")}" placeholder="Automático ao salvar" readonly tabindex="-1" style="background:var(--n-100,#eef1f6)"><span class="hint">Dado pelo sistema; não muda.</span></div><div class="f"><label for="pl">Localização no estoque</label><input id="pl" value="${esc(o.localizacao)}" placeholder="Ex.: Prateleira B2"></div></div>
    ${S.fiscalErro?"":`<div class="f"><label for="pncm">NCM (para a nota fiscal)</label><input id="pncm" inputmode="numeric" value="${esc(o.ncm||"")}" placeholder="8 números; vazio usa o NCM padrão"></div>`}
    <div class="grid2"><div class="f"><label for="pg">Categoria</label><input id="pg" list="pglist" value="${esc(o.categoria)}" placeholder="Ex.: Caixas">${lista("categoria","pglist")}</div><div class="f"><label for="pm">Montadora</label><input id="pm" list="pmlist" value="${esc(o.montadora)}" placeholder="Ex.: Fiat">${lista("montadora","pmlist")}</div></div>
    <div class="grid2"><div class="f"><label for="pt">Linha</label><select id="pt"><option value="">Não se aplica</option><option value="leve" ${o.linha==="leve"?"selected":""}>Linha leve</option><option value="pesada" ${o.linha==="pesada"?"selected":""}>Linha pesada</option></select></div><div class="f"><label for="pp">Posição</label><input id="pp" list="pplist" value="${esc(o.posicao)}" placeholder="Superior, Inferior…"><datalist id="pplist"><option value="Superior"><option value="Inferior"><option value="Reservatório"></datalist></div></div>
    <label class="chk"><input type="checkbox" id="pim" ${o.importado?"checked":""}> Produto importado</label>
    <div class="f"><label for="pa">Aplicação (veículos em que serve)</label><textarea id="pa" placeholder="Modelos, anos, detalhes">${esc(o.aplicacao)}</textarea></div>
    <div class="grid3"><div class="f"><label for="pcm">Comprimento (mm)</label><input id="pcm" inputmode="decimal" value="${esc(mv(o.comprimento_mm))}"></div><div class="f"><label for="plg">Largura (mm)</label><input id="plg" inputmode="decimal" value="${esc(mv(o.largura_mm))}"></div><div class="f"><label for="pu">Unidade</label><select id="pu">${UNIDADES.map(([k,n])=>`<option value="${k}" ${o.unidade===k?"selected":""}>${k} — ${n}</option>`).join("")}</select></div></div>
    <div class="grid2"><div class="f"><label for="pe">Estoque atual</label><input id="pe" inputmode="decimal" value="${esc(mv(o.estoque))}">${S.estoqueErro?"":'<span class="hint">Se mudar aqui, fica registrado um ajuste no histórico.</span>'}</div><div class="f"><label for="pem">Estoque mínimo (aviso)</label><input id="pem" inputmode="decimal" value="${esc(mv(o.estoque_minimo))}"></div></div>
    <div class="grid2"><div class="f"><label for="pcu">Preço de custo (R$)</label><input id="pcu" inputmode="decimal" value="${esc(mv(o.preco_custo))}"></div><div class="f"><label for="pv">Preço de venda (R$)</label><input id="pv" inputmode="decimal" value="${esc(mv(o.preco_venda))}"></div></div>
    <label class="chk"><input type="checkbox" id="pmp" ${ehMP(o)?"checked":""}> Matéria-prima (uso da oficina, não é para venda)</label>
    <div class="f"><label for="po">Observações</label><textarea id="po">${esc(o.obs)}</textarea></div>
    <label class="chk"><input type="checkbox" id="pat" ${o.ativo!==false?"checked":""}> Produto ativo</label>
    <div id="pmsg"></div>
    <div class="actbar" style="margin-top:8px"><button class="btn primary" id="ps">Salvar</button>${p?'<button class="btn danger" id="px">Excluir</button>':""}<button class="btn sec" id="pcn">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#pmsg").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#pcn").onclick=closeSheet;
    const mp=d.querySelector("#pmp"),cat=d.querySelector("#pg"),venda=d.querySelector("#pv");
    const aplicaMP=()=>{
      cat.readOnly=venda.disabled=mp.checked;
      if(mp.checked){cat.value=CAT_MP;venda.value="";}
      else if(ehMP({categoria:cat.value})){cat.value=ehMP(o)?"":o.categoria;venda.value=mv(o.preco_venda);}
    };
    mp.onchange=aplicaMP;if(mp.checked)aplicaMP();
    d.querySelector("#ps").onclick=async()=>{
      const g=id=>d.querySelector(id).value.trim();
      if(!g("#pn"))return msg("Digite o nome do produto.");
      const num=(id,rot)=>{const n=parseMoney(g(id));if(Number.isNaN(n))throw new Error("Confira "+rot+": use apenas números, como 12,50.");return n;};
      let est,min,cu,pv,cm,lg;
      try{const rawE=g("#pe");   // o estoque pode estar negativo (venda feita sem saldo)
      if(/^\s*-/.test(rawE)){const t=parseMoney(rawE.replace(/^\s*-/,""));if(t==null||Number.isNaN(t))throw new Error("Confira o estoque atual: use apenas números, como 12,50.");est=-t;}else est=num("#pe","o estoque atual");min=num("#pem","o estoque mínimo");cu=num("#pcu","o preço de custo");pv=num("#pv","o preço de venda");cm=num("#pcm","o comprimento");lg=num("#plg","a largura");}catch(e){return msg(e.message);}
      const medidas=cm!=null&&lg!=null?`${String(cm).replace(".",",")}mm x ${String(lg).replace(".",",")}mm`:(p&&p.comprimento_mm==null&&p.largura_mm==null?o.medidas:"");
      const obj={nome:g("#pn"),fornecedor:g("#pf"),cod_fornecedor:g("#pc")||null,localizacao:g("#pl"),categoria:g("#pg"),montadora:g("#pm"),linha:g("#pt"),posicao:g("#pp"),importado:d.querySelector("#pim").checked,aplicacao:g("#pa"),medidas,comprimento_mm:cm,largura_mm:lg,unidade:g("#pu")||"un",estoque:est||0,estoque_minimo:min||0,preco_custo:cu,preco_venda:pv,obs:g("#po"),ativo:d.querySelector("#pat").checked};
      if(ehMP(obj)){obj.categoria=CAT_MP;obj.preco_venda=null;}
      if(!S.fiscalErro){const nc=dig(g("#pncm"));if(nc&&nc.length!==8)return msg("O NCM tem 8 números. Confira o que foi digitado.");obj.ncm=nc;}
      // com as tabelas de estoque criadas, o saldo só muda por movimento (fica no histórico); sem elas, grava direto como antes
      const viaMov=!S.estoqueErro;const antes=p?(+p.estoque||0):0;
      if(viaMov){if(p)delete obj.estoque;else obj.estoque=0;}
      const b=d.querySelector("#ps");b.disabled=true;b.textContent="Salvando…";
      const q=p?supa.from("of_produtos").update(obj).eq("id",p.id).select().single():supa.from("of_produtos").insert(obj).select().single();
      const{data,error}=await q;
      if(error){msg(erroBanco(error));b.disabled=false;b.textContent="Salvar";return;}
      if(p){Object.assign(p,data);indexaProd(p);}else S.produtos.push(indexaProd(data));
      let avisoMov="";
      if(viaMov){
        const delta=r3((est||0)-antes);
        if(delta){const err=await movEstoque([{produto_id:data.id,qtd:delta,origem:p?"ajuste":"inicial",obs:p?"Ajuste no cadastro do produto":"Estoque inicial"}]);if(err)avisoMov=" Mas o estoque não foi atualizado: "+erroBanco(err);}
      }
      closeSheet();toast("Produto salvo"+(!p&&data.codigo_interno?" com o número "+data.codigo_interno:"")+"."+avisoMov);depois&&depois();
    };
    p&&(d.querySelector("#px").onclick=()=>confirma("Excluir produto?","Isso não pode ser desfeito. Se preferir apenas esconder, desmarque \"Produto ativo\".","Excluir",async()=>{
      const{error}=await supa.from("of_produtos").delete().eq("id",p.id);
      if(error)return toast(erroBanco(error));
      S.produtos=S.produtos.filter(z=>z.id!==p.id);toast("Produto excluído.");depois&&depois();
    }));
  });
}
/* traz de uma vez todos os produtos de um catálogo de fornecedor (estoque zerado, sem preço) */
function catalogoFornecedor(v){
  const dentro=(html,fn)=>{const s=$("#scrim .sheet");s.innerHTML=html;fn&&fn(s);};
  sheet(`<h2>Catálogo de fornecedor</h2><p>Cadastra de uma vez os produtos de um catálogo, com o <b>código que o fornecedor usa</b>, as medidas e os veículos em que cada peça serve. Tudo entra com <b>estoque zerado</b> e sem preço. Quem já estiver cadastrado não é alterado.</p>
    <div class="list">${CATALOGOS.map(c=>`<div class="item" data-c="${c.id}"><span class="avatar">${IC("book-open")}</span><div class="grow"><div class="t">${esc(c.nome)}</div><div class="d">${esc(c.desc)}</div></div>${IC("chevron-right","sm")}</div>`).join("")}</div>
    <div class="actbar" style="margin-top:12px"><button class="btn sec" id="cfx">Fechar</button></div>`,d=>{
    d.querySelector("#cfx").onclick=closeSheet;
    d.querySelectorAll("[data-c]").forEach(el=>el.onclick=async()=>{
      const cat=CATALOGOS.find(c=>c.id===el.dataset.c);
      dentro(`<h2>${esc(cat.nome)}</h2><p>Lendo o catálogo…</p>`);
      let itens;
      try{
        const r=await fetch(cat.arquivo,{cache:"no-cache"});if(!r.ok)throw new Error("arquivo");
        itens=await r.json();
      }catch(e){return dentro(`<h2>${esc(cat.nome)}</h2><div class="msg err">Não foi possível ler o catálogo. Confira a internet e tente de novo.</div><div class="actbar"><button class="btn sec" id="cfx">Fechar</button></div>`,s=>{s.querySelector("#cfx").onclick=closeSheet;});}
      const jaTem=new Set(S.produtos.map(p=>(p.fornecedor||"")+"|"+(p.cod_fornecedor||"")));
      const faltam=itens.filter(i=>!jaTem.has(i.fornecedor+"|"+i.cod_fornecedor));
      if(!faltam.length)return dentro(`<h2>${esc(cat.nome)}</h2><p>Todos os ${itens.length.toLocaleString("pt-BR")} produtos deste catálogo já estão cadastrados.</p><div class="actbar"><button class="btn sec" id="cfx">Fechar</button></div>`,s=>{s.querySelector("#cfx").onclick=closeSheet;});
      const cats=new Map();faltam.forEach(i=>cats.set(i.categoria,(cats.get(i.categoria)||0)+1));
      dentro(`<h2>${esc(cat.nome)}</h2><p>Vamos cadastrar <b>${faltam.length.toLocaleString("pt-BR")} produtos</b>${itens.length>faltam.length?` (${(itens.length-faltam.length).toLocaleString("pt-BR")} já estavam cadastrados)`:""}, todos com estoque zerado:</p>
        <p style="font-size:13px;color:var(--n-600)">${[...cats.entries()].sort((a,b)=>b[1]-a[1]).map(([c,n])=>esc(c)+" ("+n+")").join(" · ")}</p>
        <div id="cprog"></div><div class="actbar"><button class="btn primary" id="cgo">Cadastrar ${faltam.length.toLocaleString("pt-BR")} produtos</button><button class="btn sec" id="cfx">Cancelar</button></div>`,s=>{
        s.querySelector("#cfx").onclick=closeSheet;
        s.querySelector("#cgo").onclick=async()=>{
          const go=s.querySelector("#cgo"),pr=s.querySelector("#cprog");go.disabled=true;s.querySelector("#cfx").disabled=true;
          const campos=["fornecedor","cod_fornecedor","nome","categoria","montadora","linha","importado","posicao","aplicacao","medidas","comprimento_mm","largura_mm","unidade","fonte"];
          let feitos=0;
          for(let i=0;i<faltam.length;i+=400){
            const lote=faltam.slice(i,i+400).map(it=>{const o={};campos.forEach(k=>{if(it[k]!==undefined&&it[k]!==null)o[k]=it[k];});return o;});
            pr.innerHTML=`<div class="msg">Cadastrando… ${feitos.toLocaleString("pt-BR")} de ${faltam.length.toLocaleString("pt-BR")}</div>`;
            const{error}=await supa.from("of_produtos").insert(lote);
            if(error){pr.innerHTML=`<div class="msg err">${esc(erroBanco(error))} ${feitos?"Já foram cadastrados "+feitos+" produtos; rode de novo para continuar de onde parou.":""}</div>`;go.disabled=false;s.querySelector("#cfx").disabled=false;await carregarProdutos();return;}
            feitos+=lote.length;
          }
          await carregarProdutos();
          closeSheet();toast(feitos.toLocaleString("pt-BR")+" produtos cadastrados.");
          if(location.hash==="#/produtos")telaProdutos(v);
        };
      });
    });
  });
}

/* ===================== CNPJs (MEI) da oficina =====================
   Cada ordem, venda e receita guarda em mei_id o CNPJ que de fato fez o trabalho. Quem escolhe é sempre a pessoa:
   o app não sugere nem troca o CNPJ por causa do limite. Sem o arquivo supabase-oficina-dois-cnpjs.sql, ou com um
   CNPJ só, as telas funcionam como antes. */
const SEM_MEI={id:null,sem:true};
async function carregarMeis(){
  try{
    const l=await pagina("of_meis");
    const r=await Promise.all([supa.from("of_os").select("mei_id,nota_servico_num").limit(1),supa.from("of_vendas").select("mei_id,nota_pecas_num").limit(1)]);
    const ruim=r.find(x=>x.error);if(ruim)throw ruim.error;
    S.meis=l.sort((a,b)=>(b.principal?1:0)-(a.principal?1:0)||String(a.criado_em).localeCompare(b.criado_em));S.cnpjOk=true;
  }catch(e){
    S.meis=[];S.cnpjOk=false;
    if(!/does not exist|could not find|schema cache/i.test(String((e&&e.message)||e)))throw e;   // sem internet não é o mesmo que "arquivo não rodado"
  }
}
const temDois=()=>S.cnpjOk&&S.meis.length>1;
const meisAtivos=()=>S.meis.filter(m=>m.ativo!==false);
const meiPorId=id=>id?S.meis.find(m=>m.id===id)||null:null;
const meiPadrao=()=>{const a=meisAtivos();return a.length===1?a[0].id:null;};
const nomeMei=m=>!m||m.sem?"Sem CNPJ escolhido":(m.apelido||m.titular||m.razao_social||(m.cnpj?fmtDoc(m.cnpj):"CNPJ atual"));
/* undefined = todos os CNPJs; SEM_MEI = só o que ficou sem CNPJ */
const doMei=(x,mei)=>mei===undefined||!temDois()||(x.mei_id||null)===mei.id;
const meiDe=x=>!S.cnpjOk?undefined:(meiPorId(x.mei_id)||(temDois()?SEM_MEI:S.meis[0]));
const campoMei=(id,valor,rot)=>{
  if(!temDois())return "";
  const l=S.meis.filter(m=>m.ativo!==false||m.id===valor);
  return `<div class="f"><label for="${id}">${esc(rot)}</label><select id="${id}"><option value="">— Escolha o CNPJ —</option>${l.map(m=>`<option value="${esc(m.id)}" ${m.id===valor?"selected":""}>${esc(nomeMei(m)+(m.cnpj?" · "+fmtDoc(m.cnpj):""))}</option>`).join("")}</select><span class="hint" id="${id}h">Quem de fato faz o trabalho, recebe e emite a nota.</span></div>`;
};
const lerMei=(campo,atual)=>campo?(campo.value||null):(atual||meiPadrao());
/* cabeçalho dos impressos: dados do CNPJ escolhido; telefone e endereço vazios usam os da oficina */
function dadosEmp(mei){
  const e=S.empresa||{};
  const end=[[e.endereco,e.numero].filter(Boolean).join(", "),e.bairro,[e.cidade,e.uf].filter(Boolean).join("/")].filter(Boolean).join(" - ");
  const d={nome:e.nome||nomeEmpresa(),razao:e.razao_social||"",cnpj:e.cnpj||"",doc:e.cnpj?"CNPJ "+fmtDoc(e.cnpj):"",fone:e.telefone||e.whatsapp||"",end};
  if(!S.cnpjOk)return d;
  if(mei===undefined&&temDois())return{...d,razao:"",cnpj:"",doc:meisAtivos().filter(m=>m.cnpj).map(m=>"CNPJ "+fmtDoc(m.cnpj)).join(" · ")};
  const m=mei===undefined?S.meis[0]:mei;
  if(!m||m.sem)return{...d,razao:"",cnpj:"",doc:""};
  return{...d,razao:m.razao_social||"",cnpj:m.cnpj||"",doc:m.cnpj?"CNPJ "+fmtDoc(m.cnpj):"",fone:m.telefone||d.fone,end:m.endereco||d.end};
}
/* o que entrou no faturamento sem CNPJ escolhido: precisa aparecer, porque conta no limite de alguém */
function semCnpj(a,b){
  if(!temDois())return[];
  return[...osEntregues(a,b,SEM_MEI).map(o=>({rot:"Ordem "+fmtNumOS(o.numero),valor:+o.total||0,href:"#/os/"+o.id})),
    ...vendasFeitas(a,b,SEM_MEI).map(x=>({rot:"Venda "+fmtNumOS(x.numero),valor:+x.total||0,href:"#/vendas/"+x.id})),
    ...avulsasMEI(a,b,SEM_MEI).map(l=>({rot:l.descricao,valor:+l.valor||0,href:"#/financeiro"}))].filter(x=>x.valor>0);
}
/* faturado, limite e quanto falta de cada CNPJ */
function cartaoMeis(ano,comBotao){
  if(S.finErro||!temDois())return "";
  const l=S.meis.map(m=>({m,s:situacaoMEI(ano,m)})).filter(({m,s})=>m.ativo!==false||s.total>0);
  const sem=semCnpj(ano+"-01-01",ano+"-12-31"),vSem=somaV(sem);
  const soma=r2(l.reduce((t,{s})=>t+s.fat,0)+vSem);
  return `<div class="card" style="margin-bottom:16px"><h2>Limite de cada CNPJ em ${ano}</h2>
    ${l.map(({m,s},i)=>`<div data-mei="${esc(m.id)}" style="${i?"border-top:1px solid var(--n-200);padding-top:14px;":""}margin-bottom:14px">
      <div class="row between"><b>${esc(nomeMei(m))}</b><span class="sub">${esc(m.cnpj?fmtDoc(m.cnpj):"CNPJ não informado")}${m.ativo===false?" · desativado":""}</span></div>
      ${s.aviso?`<div class="msg ${s.nivel==="danger"?"err":"warn"}" style="margin:8px 0">${esc(s.aviso)}</div>`:""}
      <p style="margin:6px 0 0">Faturado: <b>${esc(brl(s.fat))}</b> de ${esc(brl(s.parte))} (${Math.floor(s.pct)}%)</p>${medidorMEI(s)}
      <p style="margin:0">Falta para o limite: <b>${esc(brl(s.falta))}</b></p>
      ${s.meses>0&&s.meses<12?`<p class="sub" style="margin:4px 0 0">Limite proporcional: ${s.meses} ${s.meses===1?"mês":"meses"}, a partir da abertura em ${esc(dataBR(m.abertura))}.</p>`:""}
      ${s.fora?`<p class="sub" style="margin:4px 0 0">Limite ${esc(brl(s.lim))} menos ${esc(brl(s.fora))} de fora da oficina.</p>`:""}</div>`).join("")}
    ${sem.length?`<div class="msg err">${sem.length===1?"1 registro está":sem.length+" registros estão"} sem CNPJ escolhido e ${sem.length===1?"soma":"somam"} ${esc(brl(vSem))}. Esse valor ainda não está em nenhum dos limites acima: ${sem.slice(0,6).map(x=>`<a href="${esc(x.href)}">${esc(x.rot)}</a>`).join(", ")}${sem.length>6?"…":""}</div>`:""}
    <p style="margin:0"><b>Oficina toda: ${esc(brl(soma))}</b></p>
    <p class="sub" style="margin:4px 0 0">Conta tudo o que foi faturado, com ou sem nota. Se os dois CNPJs funcionarem como um negócio só, a Receita pode somar os dois.</p>
    ${comBotao?`<p id="meipend" style="margin:8px 0 0;color:#6b4600" hidden></p>
    <div class="actbar" style="margin-top:12px"><a class="btn sec" href="#/painel" onclick="PN.aba='mei'">${IC("chart-column","sm")} Ver relatório do MEI</a></div>`:""}</div>`;
}
/* trocar o CNPJ de uma venda que já existe */
function trocaMei(x,depois){
  sheet(`<h2>CNPJ da venda ${esc(fmtNumOS(x.numero))}</h2>${campoMei("tm",x.mei_id,"CNPJ que fez a venda")}<div id="tmm"></div><div class="actbar"><button class="btn primary" id="tmok" type="button">Salvar</button><button class="btn sec" id="tmc" type="button">Cancelar</button></div>`,d=>{
    d.querySelector("#tmc").onclick=closeSheet;
    d.querySelector("#tmok").onclick=async()=>{
      const erro=t=>{d.querySelector("#tmm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
      const id=d.querySelector("#tm").value;if(!id)return erro("Escolha o CNPJ.");
      const{data,error}=await supa.from("of_vendas").update({mei_id:id}).eq("id",x.id).select().single();
      if(error)return erro(erroBanco(error));
      Object.assign(x,data);closeSheet();toast("CNPJ salvo.");depois();
    };
  });
}
/* ---------- cadastro (dentro de Minha empresa) ---------- */
const faltaMei=m=>[!m.cnpj&&"CNPJ",!m.razao_social&&"razão social",!m.titular&&"titular",!m.abertura&&"data de abertura"].filter(Boolean);
function pintaMeis(el){
  if(!S.cnpjOk){el.innerHTML=`<h2>CNPJs da oficina</h2><p style="margin:0">Para usar dois CNPJs, rode o arquivo supabase-oficina-dois-cnpjs.sql no SQL Editor do Supabase.</p>`;return;}
  const tit=meisAtivos().map(m=>semAcento(m.titular).trim()).filter(Boolean),repete=new Set(tit).size<tit.length;
  el.innerHTML=`<h2>CNPJs da oficina</h2><p style="margin:0 0 10px;color:var(--n-600)">Em cada ordem e venda você escolhe qual CNPJ faz o trabalho.</p>
    ${repete?`<div class="msg err">Os dois CNPJs estão com o mesmo titular. A mesma pessoa não pode ter dois MEIs. Confira o cadastro e fale com um contador.</div>`:""}
    <div class="list" style="margin-bottom:12px">${S.meis.map(m=>{const f=faltaMei(m);return `<button type="button" class="item" data-m="${esc(m.id)}" style="width:100%;text-align:left;background:none;border-width:0 0 1px;font:inherit;cursor:pointer"><span class="avatar">${IC("building-2")}</span><div class="grow"><div class="t">${esc(nomeMei(m))}</div><div class="d">${esc([m.cnpj&&fmtDoc(m.cnpj),m.titular&&"Titular: "+m.titular,m.abertura&&"Aberto em "+dataBR(m.abertura)].filter(Boolean).join(" · "))}</div>${f.length?`<div class="d" style="color:#6b4600">Falta informar: ${esc(f.join(", "))}.</div>`:""}</div>${m.ativo===false?'<span class="badge">Desativado</span>':""}${IC("chevron-right","sm")}</button>`;}).join("")}</div>
    ${meisAtivos().length<2?`<button type="button" class="btn sec" id="nmei">${IC("plus","sm")} Adicionar o segundo CNPJ</button>`:""}`;
  el.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>formMei(meiPorId(b.dataset.m),()=>pintaMeis(el)));
  const n=el.querySelector("#nmei");n&&(n.onclick=()=>formMei(null,()=>pintaMeis(el)));
}
function formMei(item,depois){
  const o=item||{};
  const c=(k,rot,extra,dica)=>`<div class="f"><label for="m_${k}">${rot}</label><input id="m_${k}" value="${esc(o[k]==null?"":o[k])}" ${extra||""}>${dica?`<span class="hint">${dica}</span>`:""}</div>`;
  sheet(`<h2>${item?"Alterar CNPJ":"Segundo CNPJ"}</h2>${item?"":`<p>Cada MEI precisa ser um negócio de verdade do seu titular. Fale com um contador antes de usar o segundo.</p>`}
    <div class="f"><label for="m_cnpj">CNPJ</label><input id="m_cnpj" inputmode="numeric" value="${esc(o.cnpj?fmtDoc(o.cnpj):"")}"></div>
    ${btnBuscaCnpj("m_rf","m_rfmsg","Com o CNPJ, preenche a razão social, a data de abertura e o endereço.")}
    ${c("razao_social","Razão social")}${c("titular","Titular (nome da pessoa)")}${c("apelido","Nome curto para as telas (opcional)",'maxlength="40"',"Se ficar vazio, aparece o nome do titular.")}
    <div class="grid2">${c("abertura","Data de abertura",'type="date"',"No ano da abertura, o limite é proporcional.")}<div class="f"><label for="m_limite">Limite por ano (opcional)</label><input id="m_limite" inputmode="decimal" value="${o.limite==null?"":esc(money(o.limite))}" placeholder="Limite da lei"><span class="hint">Vazio usa o da lei: R$ 81 mil em 2026, R$ 110 mil em 2027 e R$ 140 mil de 2028 em diante.</span></div></div>
    <div class="grid2">${c("ie","Inscrição estadual (opcional)")}${c("telefone","Telefone (opcional)",'inputmode="tel"',"Vazio usa o da oficina.")}</div>
    ${c("endereco","Endereço nos documentos (opcional)","","Vazio usa o da oficina.")}
    ${item?`<label class="chk"><input type="checkbox" id="m_ativo" ${o.ativo!==false?"checked":""}> Em uso (aparece para escolher em ordens e vendas)</label>`:""}
    <div id="mmsg"></div><div class="actbar"><button class="btn primary" id="mok" type="button">Salvar</button><button class="btn sec" id="mc" type="button">Cancelar</button></div>`,d=>{
    ligaBuscaCnpj(d,"#m_cnpj","#m_rf","#m_rfmsg",(r,set)=>set("#m_razao_social",r.razao)+set("#m_abertura",r.abertura)+set("#m_ie",r.ie)+set("#m_endereco",[[r.endereco,r.numero].filter(Boolean).join(", "),r.bairro,[r.cidade,r.uf].filter(Boolean).join("/")].filter(Boolean).join(" - ")));
    d.querySelector("#mc").onclick=closeSheet;
    d.querySelector("#mok").onclick=async()=>{
      const g=k=>d.querySelector("#m_"+k).value.trim(),erro=t=>{d.querySelector("#mmsg").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
      const cnpj=dig(g("cnpj")),lim=g("limite")?parseMoney(g("limite")):null,at=d.querySelector("#m_ativo"),ativo=at?at.checked:true;
      if(!cnpjValido(cnpj))return erro("Confira o CNPJ: são 14 números.");
      if(S.meis.some(m=>m.cnpj===cnpj&&m!==item))return erro("Este CNPJ já está cadastrado na oficina.");
      if(!g("razao_social"))return erro("Digite a razão social.");
      if(!g("titular"))return erro("Digite o nome do titular.");
      if(!g("abertura"))return erro("Escolha a data de abertura.");
      if(lim!=null&&!(lim>0))return erro("Confira o limite: use apenas números, como 81.000,00, ou deixe vazio.");
      if(!ativo&&!S.meis.some(m=>m!==item&&m.ativo!==false))return erro("A oficina precisa de pelo menos um CNPJ em uso.");
      if(ativo&&S.meis.filter(m=>m!==item&&m.ativo!==false).length>1)return erro("Já existem dois CNPJs em uso. Desative um deles antes.");
      const obj={cnpj,razao_social:g("razao_social"),titular:g("titular"),apelido:g("apelido"),abertura:g("abertura"),limite:lim==null?null:r2(lim),ie:g("ie"),telefone:g("telefone"),endereco:g("endereco"),ativo};
      const b=d.querySelector("#mok");b.disabled=true;b.textContent="Salvando…";
      const{data,error}=await(item?supa.from("of_meis").update(obj).eq("id",item.id).select().single():supa.from("of_meis").insert(obj).select().single());
      if(error){b.disabled=false;b.textContent="Salvar";return erro(erroBanco(error));}
      if(item)Object.assign(item,data);else S.meis.push(data);
      if(data.principal){const r=await supa.from("of_empresas").update({razao_social:data.razao_social,cnpj:data.cnpj,ie:data.ie}).eq("id",S.empresa.id).select().single();if(!r.error)S.empresa=r.data;}
      closeSheet();toast("CNPJ salvo.");depois();
    };
  });
}

/* ===================== minha empresa ===================== */
function telaEmpresa(v){
  const e=S.empresa||{};
  const campo=(k,rot,extra)=>`<div class="f"><label for="e_${k}">${rot}</label><input id="e_${k}" value="${esc(e[k]==null?"":e[k])}" ${extra||""}></div>`;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Configurações</p><h1>Minha empresa</h1></div><div class="actbar"><button class="btn primary" id="salvar2" type="button">Salvar</button></div></div>
    <p class="lead">Esses dados aparecem no cabeçalho das ordens de serviço, orçamentos e recibos.</p>
    <div id="msg"></div>
    <div class="formgrid">
    <div class="card"><h2>Identificação</h2>
      ${campo("nome","Nome da oficina")}${S.cnpjOk?"":`${campo("razao_social","Razão social")}
      <div class="grid2">${campo("cnpj","CNPJ",'inputmode="numeric"')}${campo("ie","Inscrição estadual")}</div>
      ${btnBuscaCnpj("e_rf","e_rfmsg","Com o CNPJ, preenche razão social, endereço e contato.")}`}
    </div>
    <div class="card" id="cnpjs"></div>
    <div class="card"><h2>Contato</h2>
      <div class="grid2">${campo("telefone","Telefone",'inputmode="tel"')}${campo("whatsapp","WhatsApp",'inputmode="tel"')}</div>
      ${campo("email","E-mail",'type="email"')}
    </div>
    <div class="card"><h2>Endereço</h2>${cardEndereco("e",e)}</div>
    <div class="card"><h2>Garantia e documentos</h2>
      <p style="margin:0 0 10px;color:var(--n-600)">A garantia é só para o seu controle: não sai nos documentos impressos.</p>
      <div class="f"><label for="e_garantia_dias">Garantia padrão (dias)</label><input id="e_garantia_dias" inputmode="numeric" value="${esc(e.garantia_dias==null?90:e.garantia_dias)}"></div>
      <div class="f"><label for="e_termo_garantia">Termo de garantia</label><textarea id="e_termo_garantia" placeholder="Ex.: A garantia cobre defeitos do serviço executado e não cobre mau uso, superaquecimento do motor, uso de aditivo inadequado ou violação do lacre.">${esc(e.termo_garantia)}</textarea></div>
      <div class="f"><label for="e_rodape">Rodapé dos documentos</label><textarea id="e_rodape" placeholder="Ex.: Obrigado pela preferência! Horário: seg a sex, 8h às 18h.">${esc(e.rodape)}</textarea></div>
    </div>
    </div>
    <div class="actbar" style="margin-top:16px"><button class="btn primary" id="salvar">Salvar</button></div>`;
  ligaCep(v,"e");pintaMeis(v.querySelector("#cnpjs"));
  ligaBuscaCnpj(v,"#e_cnpj","#e_rf","#e_rfmsg",(r,set)=>set("#e_nome",r.fantasia||r.razao)+set("#e_razao_social",r.razao)+set("#e_ie",r.ie)+set("#e_telefone",r.tel||r.celular)+set("#e_whatsapp",r.celular)+set("#e_email",r.email)+set("#e_cep",fmtCep(r.cep))+set("#e_endereco",r.endereco)+set("#e_numero",r.numero)+set("#e_complemento",r.complemento)+set("#e_bairro",r.bairro)+set("#e_cidade",r.cidade)+set("#e_uf",r.uf));
  v.querySelector("#salvar2").onclick=()=>v.querySelector("#salvar").click();
  v.querySelector("#salvar").onclick=async()=>{
    const g=k=>v.querySelector("#e_"+k).value.trim();
    const msg=t=>{v.querySelector("#msg").innerHTML=`<div class="msg err">${esc(t)}</div>`;window.scrollTo(0,0);};
    if(!g("nome"))return msg("Digite o nome da oficina.");
    const cnpj=S.cnpjOk?"":dig(g("cnpj"));if(cnpj&&cnpj.length!==14&&cnpj.length!==11)return msg("O CNPJ tem 14 números. Confira o que foi digitado.");
    const gd=parseInt(g("garantia_dias"),10);if(!isFinite(gd)||gd<0)return msg("Informe a garantia padrão em dias. Exemplo: 90.");
    if(!S.empresa||!S.empresa.id)return msg("Não foi possível carregar os dados da empresa. Recarregue a página.");
    const obj={nome:g("nome"),...(S.cnpjOk?{}:{razao_social:g("razao_social"),cnpj,ie:g("ie")}),telefone:g("telefone"),whatsapp:g("whatsapp"),email:g("email"),cep:dig(g("cep")),endereco:g("endereco"),numero:g("numero"),complemento:g("complemento"),bairro:g("bairro"),cidade:g("cidade"),uf:g("uf").toUpperCase(),garantia_dias:gd,termo_garantia:v.querySelector("#e_termo_garantia").value.trim(),rodape:v.querySelector("#e_rodape").value.trim()};
    const b=v.querySelector("#salvar");b.disabled=true;b.textContent="Salvando…";
    const{data,error}=await supa.from("of_empresas").update(obj).eq("id",S.empresa.id).select().single();
    b.disabled=false;b.textContent="Salvar";
    if(error)return msg(erroBanco(error));
    S.empresa=data;toast("Dados da empresa salvos.");
  };
}

/* ===================== ordens de serviço e orçamentos ===================== */
const ST_FLUXO=[["entrada","Entrada","inbox"],["orcamento","Orçamento enviado","send"],["aprovado","Aprovado","check"],["servico","Em serviço","wrench"],["pronto","Pronto para retirar","package-check"],["entregue","Entregue","badge-check"]];
const NOME_ST={entrada:"Entrada",orcamento:"Orçamento enviado",aprovado:"Aprovado",servico:"Em serviço",pronto:"Pronto para retirar",entregue:"Entregue",recusado:"Recusado",cancelado:"Cancelado"};
const COR_ST={entrada:"",orcamento:"warn",aprovado:"azul",servico:"azul",pronto:"good",entregue:"good",recusado:"crit",cancelado:""};
const FORMAS_APROV=["WhatsApp","Pessoalmente","Telefone","E-mail","Outro"];
const FORMAS_PGTO=["Pix","Dinheiro","Cartão de débito","Cartão de crédito","Boleto / a prazo","Combinado (cobrar depois)"];
const ABERTA=o=>!["entregue","recusado","cancelado"].includes(o.status);
const atrasada=o=>ABERTA(o)&&o.status!=="pronto"&&!!o.prazo_em&&o.prazo_em<hojeISO();
const emGarantia=o=>o.status==="entregue"&&!!o.garantia_ate&&o.garantia_ate>=hojeISO();
const fmtNumOS=n=>n==null?"Nova":"#"+String(n).padStart(4,"0");
const dataBR=s=>s?String(s).slice(0,10).split("-").reverse().join("/"):"";
const isoDe=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
/* vencimento: boleto, a prazo e "cobrar depois" entram como não pagos e pedem a data */
const aPrazo=f=>/boleto|prazo|cobrar depois/i.test(f||"");
const exigeVenc=f=>/boleto|prazo/i.test(f||"");
const campoVenc=(id,valor,pronto)=>`<div class="f" id="${id}w" hidden><label for="${id}">Vence em</label><input id="${id}" type="date" value="${esc(valor||"")}"><div class="chips" style="margin:6px 0 0">${[7,15,30,60].map(n=>`<button type="button" class="chip" data-d="${n}">${n} dias</button>`).join("")}</div>${pronto===false?'<span class="hint">Para guardar a data, rode o arquivo supabase-oficina-vencimento.sql no Supabase.</span>':""}</div>`;
function ligaVenc(raiz,sForma,sPago,sVenc,dataBase){
  const forma=raiz.querySelector(sForma),pago=raiz.querySelector(sPago),caixa=raiz.querySelector(sVenc+"w"),inp=raiz.querySelector(sVenc);
  const mostra=()=>{caixa.hidden=pago.checked;};
  forma.addEventListener("change",()=>{pago.checked=!aPrazo(forma.value);mostra();});
  pago.addEventListener("change",mostra);
  caixa.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{inp.value=addDias((dataBase&&dataBase())||hojeISO(),+b.dataset.d);});
  mostra();
}
/* colocar ou corrigir o vencimento de uma venda ou ordem que já existe */
function editaVencimento(tabela,obj,depois){
  sheet(`<h2>Data de vencimento</h2><div class="f"><label for="ev">Vence em</label><input id="ev" type="date" value="${esc(obj.vencimento||"")}"></div><div id="evm"></div><div class="actbar"><button class="btn primary" id="evok">Salvar</button><button class="btn sec" id="evc">Cancelar</button></div>`,d=>{
    d.querySelector("#evc").onclick=closeSheet;
    d.querySelector("#evok").onclick=async()=>{
      const{data,error}=await supa.from(tabela).update({vencimento:d.querySelector("#ev").value||null}).eq("id",obj.id).select().single();
      if(error){d.querySelector("#evm").innerHTML=`<div class="msg err">${esc(erroBanco(error))}</div>`;return;}
      Object.assign(obj,{vencimento:data.vencimento});closeSheet();toast("Vencimento salvo.");depois&&depois();
    };
  });
}
const txtVenc=x=>!x.pago&&x.vencimento?" · vence em "+dataBR(x.vencimento):"";
const addDias=(iso,n)=>{const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return isoDe(d);};
const r2=n=>Math.round((+n||0)*100)/100;
const totalItens=its=>r2(its.reduce((s,i)=>s+(+i.qtd||0)*(+i.preco_unit||0),0));
const osPorId=id=>S.os.find(o=>o.id===id);
const osDe=cid=>S.os.filter(o=>o.cliente_id===cid).sort((a,b)=>b.numero-a.numero);
const uniq=a=>{const s=new Set();return a.filter(x=>{const k=semAcento(x);if(!k||s.has(k))return false;s.add(k);return true;});};
const descVeic=x=>{if(!x)return "";const f=/^frota/i.test(x.obs||"")?String(x.obs).split(/[;(]/)[0].trim():"";return uniq([[x.marca,x.modelo].filter(Boolean).join(" ")||nomeTipoVeic(x.tipo),fmtPlaca(x.placa),f]).join(" · ");};
const novoId=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==="x"?r:(r&3|8)).toString(16);});
const precoServ=(s,linha)=>{const p=linha==="pesada"?s.preco_pesada:s.preco_leve;return p==null?null:+p;};
async function carregarOS(){
  try{S.os=await pagina("of_os");S.osErro="";}
  catch(e){S.os=[];S.osErro=erroBanco(e);}
}

let FO={q:"",st:"abertas"};
const FILTROS_OS=[["abertas","Em aberto",ABERTA],["entrada","Entrada",o=>o.status==="entrada"],["orcamento","Orçamento enviado",o=>o.status==="orcamento"],["aprovado","Aprovadas",o=>o.status==="aprovado"],["servico","Em serviço",o=>o.status==="servico"],["pronto","Prontas",o=>o.status==="pronto"],["entregue","Entregues",o=>o.status==="entregue"],["garantia","Em garantia",emGarantia],["fora","Recusadas e canceladas",o=>o.status==="recusado"||o.status==="cancelado"],["todas","Todas",()=>true]];
function telaOS(v){
  if(S.osErro){v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Ordens de serviço</h1></div></div><div class="msg err">${esc(S.osErro)}</div>`;return;}
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Ordens de serviço</h1></div><div class="actbar"><a class="btn primary" href="#/os/novo">${IC("plus","sm")} Nova ordem de serviço</a></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar número, cliente, placa ou defeito" value="${esc(FO.q)}" aria-label="Buscar ordens de serviço"></div>
    <div class="chips" id="chips">${FILTROS_OS.map(([k,n,f])=>`<button class="chip ${FO.st===k?"on":""}" data-s="${k}">${n} (${S.os.filter(f).length})</button>`).join("")}</div>
    <p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const cliN=o=>{const c=cliPorId(o.cliente_id);return c?nomeCli(c):"Cliente removido";};
  const sel=()=>{
    const f=(FILTROS_OS.find(z=>z[0]===FO.st)||FILTROS_OS[0])[2];
    const q=semAcento(FO.q).trim();
    return S.os.filter(f).filter(o=>!q||q.split(/\s+/).every(w=>semAcento([fmtNumOS(o.numero),o.numero,cliN(o),o.veiculo_desc,o.defeito,o.status,NOME_ST[o.status]].join(" ")).includes(w)));
  };
  const badgeSt=o=>`<span class="badge ${COR_ST[o.status]}">${esc(NOME_ST[o.status]||o.status)}</span>`;
  const extra=o=>atrasada(o)?'<span class="badge crit">Atrasada</span>':emGarantia(o)?`<span class="badge good">Garantia até ${esc(dataBR(o.garantia_ate))}</span>`:o.tipo==="retorno"?'<span class="badge warn">Retorno</span>':"";
  const card=o=>`<a class="ocard" href="#/os/${esc(o.id)}"><div class="row between"><span class="n">${esc(fmtNumOS(o.numero))}</span>${extra(o)}</div><div class="c">${esc(cliN(o))}</div>${o.veiculo_desc?`<div class="v">${esc(o.veiculo_desc)}</div>`:""}${o.defeito?`<div class="v">${esc(o.defeito.length>80?o.defeito.slice(0,80)+"…":o.defeito)}</div>`:""}<div class="row between" style="margin-top:6px"><span class="sub">${o.prazo_em?"Prazo "+esc(dataBR(o.prazo_em)):"Entrada "+esc(dataBR(o.entrada_em))}${temDois()?" · "+esc(nomeMei(meiDe(o))):""}</span><b>${o.total>0?esc(brl(o.total)):""}</b></div></a>`;
  const desenha=()=>{
    const lista=sel().sort((a,b)=>b.numero-a.numero);
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" ordem de serviço":" ordens de serviço");
    if(!S.os.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>Nenhuma ordem de serviço ainda. Quando um radiador ou equipamento chegar na oficina, comece por aqui.</p><a class="btn primary" href="#/os/novo">Nova ordem de serviço</a></div>`;return;}
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>Nenhuma ordem de serviço encontrada.</p></div>`;return;}
    const quadro=FO.st==="abertas";
    const mostra=lista.slice(0,300);
    const mob=`<div class="list only-mob">${mostra.map(o=>`<a class="item" href="#/os/${esc(o.id)}"><span class="avatar">${IC((ST_FLUXO.find(z=>z[0]===o.status)||["","","clipboard-list"])[2])}</span><div class="grow"><div class="t">${esc(fmtNumOS(o.numero))} · ${esc(cliN(o))}</div><div class="d">${esc([temDois()&&nomeMei(meiDe(o)),o.veiculo_desc,o.defeito].filter(Boolean).join(" · ")||"Sem detalhes")}</div><div class="badges">${badgeSt(o)}${extra(o)}</div></div><b style="white-space:nowrap">${o.total>0?esc(brl(o.total)):""}</b></a>`).join("")}</div>`;
    let desk;
    if(quadro){
      desk=`<div class="board only-desk">${ST_FLUXO.slice(0,5).map(([k,n,ic])=>{const ds=lista.filter(o=>o.status===k).sort((a,b)=>(a.prazo_em||"9999").localeCompare(b.prazo_em||"9999")||a.numero-b.numero);return `<div class="col"><h3><span>${IC(ic,"sm")} ${esc(n)}</span><span class="badge">${ds.length}</span></h3>${ds.map(card).join("")||'<p class="sub" style="margin:4px">Nenhuma</p>'}</div>`;}).join("")}</div>`;
    }else{
      desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th>Nº</th><th>Cliente</th><th>Veículo ou máquina</th><th>Entrada</th><th>Prazo</th><th>Situação</th><th style="text-align:right">Total</th></tr></thead><tbody>${mostra.map(o=>`<tr data-os="${esc(o.id)}"><td><b>${esc(fmtNumOS(o.numero))}</b></td><td>${esc(cliN(o))}${temDois()?`<br><span class="sub">${esc(nomeMei(meiDe(o)))}</span>`:""}</td><td>${esc(o.veiculo_desc)}</td><td style="white-space:nowrap">${esc(dataBR(o.entrada_em))}</td><td style="white-space:nowrap">${esc(dataBR(o.prazo_em))}</td><td>${badgeSt(o)} ${extra(o)}</td><td style="text-align:right;white-space:nowrap">${o.total>0?esc(brl(o.total)):"—"}</td></tr>`).join("")}</tbody></table></div>`;
    }
    v.querySelector("#lista").innerHTML=mob+desk+(lista.length>300&&!quadro?`<p class="lead" style="margin-top:10px">Mostrando 300 de ${lista.length}. Use a busca para achar as demais.</p>`:"");
    v.querySelectorAll("#lista tr[data-os]").forEach(tr=>tr.onclick=()=>{location.hash="#/os/"+tr.dataset.os;});
  };
  v.querySelector("#q").oninput=e=>{FO.q=e.target.value;desenha();};
  v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{FO.st=b.dataset.s;v.querySelectorAll("#chips .chip").forEach(x=>x.classList.toggle("on",x===b));desenha();});
  desenha();
}

/* ---------- mensagens de WhatsApp ---------- */
function linhasItens(itens){return itens.filter(i=>String(i.descricao).trim()).map(i=>`• ${+i.qtd!==1?fmtQtd(i.qtd)+"x ":""}${String(i.descricao).trim()} — ${brl(r2(i.qtd*i.preco_unit))}`);}
function msgOrcamento(o,c,itens){
  const nome=c&&(c.contato||nomeCli(c));
  const L=[`Olá${nome?", "+nome:""}! Aqui é da ${nomeEmpresa()}.`,"",`Segue o orçamento ${fmtNumOS(o.numero)}${o.veiculo_desc?" para "+o.veiculo_desc:""}:`,""];
  const li=linhasItens(itens);
  if(li.length)L.push(...li);else L.push("(itens a combinar)");
  if(+o.desconto>0)L.push("","Desconto: -"+brl(o.desconto));
  L.push("",`*Total: ${brl(o.total)}*`);
  if(o.prazo_em)L.push(`Prazo previsto: ${dataBR(o.prazo_em)}`);
  L.push("","Para aprovar, é só responder esta mensagem com *APROVADO*. Qualquer dúvida, estamos à disposição!");
  return L.join("\n");
}
function msgPronto(o,c){
  const nome=c&&(c.contato||nomeCli(c));
  const L=[`Olá${nome?", "+nome:""}! Aqui é da ${nomeEmpresa()}.`,"",`Seu serviço ${fmtNumOS(o.numero)}${o.veiculo_desc?" ("+o.veiculo_desc+")":""} está *pronto para retirada*.`];
  if(+o.total>0)L.push(`Total: ${brl(o.total)}`);
  L.push("","Aguardamos você!");
  return L.join("\n");
}
const urlWpp=(c,texto)=>{const base=c&&hrefWpp(c.celular||c.tel);return (base||"https://wa.me/")+"?text="+encodeURIComponent(texto);};

/* ---------- impressão (ordem de serviço, orçamento e etiqueta) ---------- */
const logoDoc=()=>`<img class="plogo" src="assets/logo-radiadores.jpg" alt="Banheza Radiadores">`;
function imprimir(html,paginaCss){
  let r=$("#print-root");if(!r){r=document.createElement("div");r.id="print-root";document.body.appendChild(r);}
  let s=$("#pgstyle");if(!s){s=document.createElement("style");s.id="pgstyle";document.head.appendChild(s);}
  s.textContent="@page{"+paginaCss+"}";r.innerHTML=html;
  const fim=()=>{r.innerHTML="";window.removeEventListener("afterprint",fim);};
  window.addEventListener("afterprint",fim);
  const imgs=[...r.querySelectorAll("img")].map(i=>i.decode?i.decode().catch(()=>{}):0);
  Promise.race([Promise.all(imgs),new Promise(z=>setTimeout(z,2000))]).then(()=>setTimeout(()=>window.print(),60));
}
function docOS(o,c,itens){
  const e=S.empresa||{},d=dadosEmp(meiDe(o));
  const sub=totalItens(itens),desc=r2(+o.desconto||0),total=r2(Math.max(0,sub-desc));
  const orc=["entrada","orcamento","recusado"].includes(o.status);
  const cEnd=c?[[c.endereco,c.numero].filter(Boolean).join(", "),c.bairro,[c.cidade,c.uf].filter(Boolean).join("/")].filter(Boolean).join(" - "):"";
  const lin=itens.filter(i=>String(i.descricao).trim());
  return `<div class="pdoc">
    <div class="ph1">${logoDoc()}<div class="pinfo"><div class="emp">${esc(d.nome)}</div>${d.razao?`<div>${esc(d.razao)}</div>`:""}<div>${esc([d.doc,d.fone].filter(Boolean).join(" · "))}</div><div>${esc(d.end)}</div></div>
      <div class="num"><div class="t">${orc?"ORÇAMENTO":"ORDEM DE SERVIÇO"}</div><div class="n">${esc(fmtNumOS(o.numero))}</div><div>Entrada: ${esc(dataBR(o.entrada_em))}</div>${o.prazo_em?`<div>Prazo: ${esc(dataBR(o.prazo_em))}</div>`:""}</div></div>
    <div class="bx"><b>Cliente:</b> ${esc(c?c.razao:"")}${c&&c.doc?` · ${esc(fmtDoc(c.doc))}`:""}<br>${esc([c&&fmtTel(c.celular||c.tel),cEnd].filter(Boolean).join(" · "))}</div>
    <div class="bx"><b>Veículo / equipamento:</b> ${esc(o.veiculo_desc||"—")} · Linha ${esc(nomeLinha(o.linha).toLowerCase())}</div>
    ${o.defeito?`<div class="bx"><b>Defeito relatado:</b> ${esc(o.defeito)}</div>`:""}
    ${o.condicao?`<div class="bx"><b>Condição na entrada:</b> ${esc(o.condicao)}</div>`:""}
    ${o.diagnostico?`<div class="bx"><b>Diagnóstico:</b> ${esc(o.diagnostico)}</div>`:""}
    <table class="pt"><thead><tr><th>Descrição</th><th style="width:60px;text-align:right">Qtd</th><th style="width:90px;text-align:right">Unitário</th><th style="width:100px;text-align:right">Total</th></tr></thead><tbody>${lin.map(i=>`<tr><td>${esc(i.descricao)}</td><td style="text-align:right">${esc(fmtQtd(i.qtd))}</td><td style="text-align:right">${esc(money(i.preco_unit))}</td><td style="text-align:right">${esc(money(r2(i.qtd*i.preco_unit)))}</td></tr>`).join("")||'<tr><td colspan="4" style="text-align:center;color:#666">Itens a combinar após análise.</td></tr>'}</tbody>
      <tfoot>${desc>0?`<tr><td colspan="3" style="text-align:right">Subtotal</td><td style="text-align:right">${esc(money(sub))}</td></tr><tr><td colspan="3" style="text-align:right">Desconto</td><td style="text-align:right">-${esc(money(desc))}</td></tr>`:""}<tr class="tt"><td colspan="3" style="text-align:right">TOTAL</td><td style="text-align:right">R$ ${esc(money(total))}</td></tr></tfoot></table>
    ${orc?`<div class="bx sm">Orçamento válido por 7 dias. O serviço só começa após a aprovação do cliente.</div>`:""}
    ${o.status==="entregue"&&o.forma_pgto?`<div class="bx sm"><b>Pagamento:</b> ${esc(o.forma_pgto)} · ${o.pago?"pago":"a receber"+esc(txtVenc(o))}</div>`:""}
    <div class="ass"><div><span></span>${orc?"De acordo / aprovo o orçamento":"Autorizo o serviço"}</div><div><span></span>Recebi o equipamento ${o.status==="entregue"?"(retirada)":"(entrega)"}</div></div>
    ${e.rodape?`<div class="rod">${esc(e.rodape)}</div>`:""}</div>`;
}
/* etiqueta de 9 × 5 cm (cartão de visita) para recortar e colar na peça.
   A folha A4 tem 10 lugares (2 colunas × 5 linhas); pos vai de 0 a 9, da esquerda para a direita, de cima para baixo. */
function escolheEtiqueta(o,c){
  const casas=Array.from({length:10},(_,i)=>`<button type="button" data-p="${i}" aria-label="Lugar ${i+1}: linha ${Math.floor(i/2)+1}, ${i%2?"direita":"esquerda"}">${i+1}</button>`).join("");
  sheet(`<h2>Onde imprimir a etiqueta?</h2><p>Toque em um lugar da folha A4 que ainda está livre.</p><div class="folha">${casas}</div><div class="actbar"><button class="btn sec" id="etqx" type="button">Cancelar</button></div>`,d=>{
    d.querySelector("#etqx").onclick=closeSheet;
    d.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{closeSheet();imprimir(docEtiqueta(o,c,+b.dataset.p),"size:A4;margin:0");});
  });
}
function docEtiqueta(o,c,pos=0){
  return `<div class="pet" style="margin:${10+Math.floor(pos/2)*55}mm 0 0 ${10+(pos%2)*100}mm"><img src="assets/logo-radiadores.jpg" alt="Banheza Radiadores"><div class="t"><div class="a">${esc(nomeEmpresa())}</div><div class="b">${esc(fmtNumOS(o.numero))}</div><div class="c">${esc(c?nomeCli(c):"")}</div><div class="d">${esc(o.veiculo_desc||"")}</div>${o.defeito?`<div class="d">${esc(o.defeito.length>70?o.defeito.slice(0,70)+"…":o.defeito)}</div>`:""}<div class="e">Entrada ${esc(dataBR(o.entrada_em))}</div></div></div>`;
}

/* ---------- dados para a nota: para copiar e colar num emissor de fora (NFS-e do governo etc.) ---------- */
function dadosNota({ref,veiculo,data,desconto,itens,cliente:c,nomeAvulso,mei}){
  const copias=[];
  const linha=(rot,mostra,copia)=>mostra?`<div class="dn"><div><span>${esc(rot)}</span><b>${esc(mostra)}</b></div><button class="btn sec sm" type="button" data-c="${copias.push(String(copia||mostra))-1}" aria-label="Copiar ${esc(rot.toLowerCase())}">Copiar</button></div>`:"";
  const dinheiro=(rot,n)=>linha(rot,brl(n),money(n).replace(/\./g,""));   // copia sem "R$" e sem ponto de milhar
  const its=itens.filter(i=>String(i.descricao).trim()&&(+i.qtd)*(+i.preco_unit)>0);
  const serv=its.filter(i=>i.tipo!=="produto"),pecas=its.filter(i=>i.tipo==="produto");
  /* o desconto é dividido entre serviços e peças na proporção de cada um */
  const bruto=totalItens(its),desc=Math.min(r2(+desconto||0),bruto);
  const descServ=bruto>0?r2(desc*totalItens(serv)/bruto):0,descPec=r2(desc-descServ);

  let h=`<h2>Dados para a nota</h2><p>Toque em <b>Copiar</b> e cole no emissor.</p>${!temDois()?"":!mei||mei.sem?'<div class="msg err">Escolha primeiro o CNPJ que faz este trabalho.</div>':`<div class="msg info">Emita no emissor de <b>${esc(nomeMei(mei))}</b>, CNPJ ${esc(mei.cnpj?fmtDoc(mei.cnpj):"não informado")}.</div>`}<h3 class="dnh">Cliente</h3>`;
  if(c){
    const tel=c.celular||c.tel||"";
    h+=linha("CPF / CNPJ",c.doc?fmtDoc(c.doc):"",dig(c.doc||""))+linha("Nome / razão social",c.razao)+linha("Inscrição estadual",c.ie)
      +linha("E-mail",c.email)+linha("Telefone",tel?fmtTel(tel):"",dig(tel))+linha("CEP",c.cep?fmtCep(c.cep):"",dig(c.cep||""))
      +linha("Endereço",c.endereco)+linha("Número",c.numero)+linha("Complemento",c.complemento)+linha("Bairro",c.bairro)
      +linha("Cidade / UF",[c.cidade,c.uf].filter(Boolean).join("/"),c.cidade);
    if(!c.doc)h+=`<div class="msg err">Este cliente está sem CPF/CNPJ no cadastro.</div>`;
  }else h+=linha("Nome",nomeAvulso)+`<p>Sem cliente cadastrado: não há CPF/CNPJ para copiar.</p>`;

  if(serv.length){
    const texto=serv.map(i=>(+i.qtd!==1?fmtQtd(i.qtd)+"x ":"")+String(i.descricao).trim()).join("; ")+". "+ref+(veiculo?" - "+veiculo:"")+".";
    h+=`<h3 class="dnh">Nota de serviço</h3>`+linha("Descrição do serviço",texto)+dinheiro("Valor do serviço",r2(totalItens(serv)-descServ))+linha("Data do serviço",data);
  }
  if(pecas.length){
    h+=`<h3 class="dnh">Nota de ${serv.length?"peças":"venda"}</h3>`+pecas.map((i,n)=>{
      const p=i.produto_id&&prodPorId(i.produto_id);
      return `<p class="dnit">Item ${n+1}</p>`+linha("Descrição",String(i.descricao).trim())+linha("Quantidade",fmtQtd(i.qtd))+dinheiro("Valor unitário",i.preco_unit)+linha("NCM",p&&p.ncm);
    }).join("")+`<p class="dnit">Fechamento</p>`+(descPec>0?dinheiro("Desconto",descPec):"")+dinheiro("Total "+(serv.length?"das peças":"da venda"),r2(totalItens(pecas)-descPec));
  }
  if(!its.length)h+=`<div class="msg err">Não há itens com valor para colocar na nota.</div>`;

  sheet(h+`<div class="actbar"><button class="btn sec" type="button" id="dnx">Fechar</button></div>`,d=>{
    d.querySelector("#dnx").onclick=closeSheet;
    d.querySelectorAll("[data-c]").forEach(b=>b.onclick=async()=>{await copiaTexto(copias[+b.dataset.c],"Copiado.");b.textContent="Copiado ✓";});
  });
}

/* ---------- saiu nota fiscal? (controle do MEI) ---------- */
const extraNota=(id,num,data)=>`<div class="grid2"><div class="f"><label for="${id}n">Número da nota</label><input id="${id}n" value="${esc(num||"")}"></div><div class="f"><label for="${id}d">Data da nota</label><input id="${id}d" type="date" value="${esc(data||hojeISO())}"></div></div>`;
const selNota=(id,rot,v,num,data)=>`<div class="f"><label for="${id}">${rot}</label><select id="${id}"><option value="">Responder depois</option><option value="s" ${v===true?"selected":""}>Sim, emiti</option><option value="n" ${v===false?"selected":""}>Não emiti</option></select></div>${S.cnpjOk?`<div id="${id}x" ${v===true?"":"hidden"}>${extraNota(id,num,data)}</div>`:""}`;
const lerNota=s=>s==="s"?true:s==="n"?false:null;
/* mostra número e data só quando a resposta é "Sim, emiti" */
const ligaSelNota=(raiz,id)=>{const s=raiz.querySelector("#"+id),x=raiz.querySelector("#"+id+"x");if(s&&x)s.onchange=()=>{x.hidden=s.value!=="s";};};
const lerSelNota=(raiz,id,campo)=>{
  const s=raiz.querySelector("#"+id);if(!s)return{};
  const v=lerNota(s.value),r={[campo]:v};
  if(S.cnpjOk){r[campo+"_num"]=v?raiz.querySelector("#"+id+"n").value.trim():"";r[campo+"_data"]=v?(raiz.querySelector("#"+id+"d").value||null):null;}
  return r;
};
const linhaNota=(campo,o)=>!S.cnpjOk||o[campo]!==true?"":`<div class="row between" style="margin:0 0 10px"><span class="sub">${esc([o[campo+"_num"]?"Nota nº "+o[campo+"_num"]:"Número da nota não informado",dataBR(o[campo+"_data"])].filter(Boolean).join(" · "))}</span><button class="btn sec sm" type="button" data-numnota="${campo}">${o[campo+"_num"]?"Alterar":"Informar"}</button></div>`;
const temNota=(o,origem)=>o.nota_servico===true||o.nota_pecas===true||S.notas.some(n=>n.origem===origem&&n.origem_id===o.id&&n.situacao!=="cancelada");
const botoesNota=(campo,rot,v)=>`<div class="simnao"><span>${rot}</span><div>${[["s","Sim",true],["n","Não",false]].map(([k,n,b])=>`<button type="button" data-nota="${campo}" data-v="${k}" class="${v===b?"on":""}" aria-pressed="${v===b}">${n}</button>`).join("")}</div></div>`;
function ligaNota(raiz,tabela,obj,depois){
  const grava=async patch=>{
    if(S.cnpjOk&&obj.mei_id)patch.mei_id=obj.mei_id;   // a nota fica anotada junto com o CNPJ que está na tela
    const{data,error}=await supa.from(tabela).update(patch).eq("id",obj.id).select().single();
    if(error){toast(erroBanco(error));return false;}
    Object.assign(obj,patch);
    const lista=tabela==="of_os"?S.os:S.vendas,i=lista.findIndex(z=>z.id===obj.id);if(i>=0)lista[i]=data;
    toast("Anotado.");depois();return true;
  };
  const pede=campo=>{
    const mei=meiDe(obj);
    if(mei&&mei.sem)return toast("Escolha primeiro o CNPJ que faz este trabalho.");
    sheet(`<h2>Nota emitida</h2>${temDois()?`<p>Emitida pelo CNPJ de <b>${esc(nomeMei(mei))}</b>${mei.cnpj?" ("+esc(fmtDoc(mei.cnpj))+")":""}.</p>`:""}${extraNota("nn",obj[campo+"_num"],obj[campo+"_data"])}<div id="nnm"></div><div class="actbar"><button class="btn primary" id="nnok" type="button">Salvar</button><button class="btn sec" id="nnc" type="button">Cancelar</button></div>`,d=>{
      d.querySelector("#nnc").onclick=closeSheet;
      d.querySelector("#nnok").onclick=async()=>{
        const dt=d.querySelector("#nnd").value;
        if(!dt){d.querySelector("#nnm").innerHTML='<div class="msg err">Escolha a data da nota.</div>';return;}
        if(await grava({[campo]:true,[campo+"_num"]:d.querySelector("#nnn").value.trim(),[campo+"_data"]:dt}))closeSheet();
      };
    });
  };
  raiz.querySelectorAll("[data-nota]").forEach(b=>b.onclick=()=>{
    const campo=b.dataset.nota,val=b.dataset.v==="s";
    if(!S.cnpjOk)return grava({[campo]:val});
    if(val)return pede(campo);
    const limpa=()=>grava({[campo]:false,[campo+"_num"]:"",[campo+"_data"]:null});
    if(obj[campo+"_num"])return confirma("Marcar como não emitida?","O número da nota anotado aqui será apagado. A nota em si não é cancelada.","Marcar como não emitida",limpa);
    limpa();
  });
  raiz.querySelectorAll("[data-numnota]").forEach(b=>b.onclick=()=>pede(b.dataset.numnota));
}

/* ---------- tela da ordem de serviço ---------- */
async function telaOrdem(v,arg){
  const[idRaw,qs]=String(arg).split("?");
  const par=new URLSearchParams(qs||"");
  const novo=idRaw==="novo";
  if(S.osErro){v.innerHTML=`<div class="msg err">${esc(S.osErro)}</div><a class="btn sec" href="#/os">Voltar</a>`;return;}
  let o,itens=[],itensOrig=[],semCobr=false,salvando=false;
  const hojeOk=hojeISO();
  if(novo){
    const orig=par.get("retorno")?osPorId(par.get("retorno")):null;
    const vei=orig?S.veiculos.find(x=>x.id===orig.veiculo_id):S.veiculos.find(x=>x.id===par.get("veiculo"));
    const cid=orig?orig.cliente_id:(vei?vei.cliente_id:(par.get("cliente")||null));
    o={id:null,numero:null,cliente_id:cid,veiculo_id:vei?vei.id:null,veiculo_desc:orig?orig.veiculo_desc:descVeic(vei),linha:orig?orig.linha:(vei?vei.linha:"leve"),tipo:orig?"retorno":"normal",os_origem_id:orig?orig.id:null,status:"entrada",entrada_em:hojeOk,prazo_em:null,defeito:"",condicao:"",diagnostico:"",obs_internas:"",desconto:0,total:0,garantia_dias:+(S.empresa&&S.empresa.garantia_dias)||0,garantia_ate:null,aprovado_em:null,aprovado_por:"",pronto_em:null,entregue_em:null,forma_pgto:"",pago:false,mei_id:orig&&orig.mei_id||meiPadrao()};
  }else{
    const x=osPorId(idRaw);
    if(!x){v.innerHTML=`<div class="empty"><p>Ordem de serviço não encontrada.</p><a class="btn sec" href="#/os">Voltar</a></div>`;return;}
    o={...x};
    v.innerHTML=`<p class="lead">Carregando…</p>`;
    const{data,error}=await supa.from("of_os_itens").select("*").eq("os_id",o.id).order("ordem");
    if(location.hash.indexOf(idRaw)<0)return;
    if(error){v.innerHTML=`<div class="msg err">${esc(erroBanco(error))}</div><a class="btn sec" href="#/os">Voltar</a>`;return;}
    itens=(data||[]).map(i=>({...i,qtd:+i.qtd,preco_unit:+i.preco_unit}));
    itensOrig=itens.map(i=>i.id);
    semCobr=o.tipo==="retorno"&&+o.desconto>0&&+o.desconto>=totalItens(itens);
  }
  const orig=o.os_origem_id?osPorId(o.os_origem_id):null;
  let cliId=o.cliente_id;
  const cli=()=>cliPorId(cliId);
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/os" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px" id="eyb"></p><h1 id="h1"></h1></div></div>
      <div class="actbar"><button class="btn primary" id="salvar2" type="button">Salvar</button><button class="btn sec" id="imp" type="button">${IC("printer","sm")} Imprimir</button><button class="btn sec" id="etq" type="button">${IC("tag","sm")} Etiqueta</button><button class="btn sec" id="dnf" type="button">${IC("file-text","sm")} Dados para a nota</button></div></div>
    <div id="msg"></div><div id="banner"></div>
    <div class="formgrid">
      <div class="card"><h2>Cliente e equipamento</h2>
        <div class="f"><label for="o_cli">Cliente</label><input id="o_cli" placeholder="Digite o nome para buscar" autocomplete="off" value="${esc(cli()?nomeCli(cli()):"")}"><div class="pickbox" id="o_cll" hidden></div></div>
        <div class="f"><label for="o_vei">Veículo ou máquina</label><select id="o_vei"></select></div>
        <div class="grid2"><div class="f"><label for="o_linha">Linha</label><select id="o_linha"><option value="leve">Linha leve</option><option value="pesada">Linha pesada</option></select><span class="hint">Define o preço dos serviços.</span></div>
          <div class="f"><label for="o_tipo">Tipo</label><select id="o_tipo"><option value="normal">Serviço normal</option><option value="retorno">Retorno em garantia</option></select></div></div>
      </div>
      <div class="card"><h2>Entrada</h2>
        ${campoMei("o_mei",o.mei_id,"CNPJ que faz o serviço")}
        <div class="grid2"><div class="f"><label for="o_ent">Data de entrada</label><input id="o_ent" type="date"></div><div class="f"><label for="o_prazo">Prazo prometido</label><input id="o_prazo" type="date"></div></div>
        <div class="f"><label for="o_def">Defeito relatado pelo cliente</label><textarea id="o_def" placeholder="Ex.: esquentando, vazando água pela colmeia…"></textarea></div>
        <div class="f"><label for="o_cond">Condição e acessórios na chegada</label><textarea id="o_cond" placeholder="Ex.: veio com tampa, sem hélice, amassado do lado esquerdo…"></textarea></div>
      </div>
      <div class="card span2"><h2>Fotos</h2><div id="fotos"></div></div>
      <div class="card span2"><div class="sec-h" style="margin-top:0"><h2 style="margin:0">Serviços e peças</h2><div class="actbar"><button class="btn sec sm" id="addS" type="button">${IC("plus","sm")} Serviço</button><button class="btn sec sm" id="addP" type="button">${IC("plus","sm")} Peça ou produto</button><button class="btn sec sm" id="addA" type="button">${IC("plus","sm")} Item avulso</button></div></div>
        <div id="itens"></div><div id="tot"></div></div>
      <div class="card"><h2>Andamento</h2><div id="and"></div></div>
      <div class="card"><h2>Diagnóstico e observações</h2>
        <div class="f"><label for="o_diag">Diagnóstico (aparece no documento)</label><textarea id="o_diag" placeholder="O que foi encontrado e o que será feito"></textarea></div>
        <div class="f"><label for="o_int">Anotações internas (não saem no documento)</label><textarea id="o_int"></textarea></div>
        <div class="f" style="max-width:220px"><label for="o_gar">Garantia (dias após a entrega)</label><input id="o_gar" inputmode="numeric"></div>
      </div>
    </div>
    <div class="actbar" style="margin-top:16px"><button class="btn primary" id="salvar" type="button">Salvar</button>${novo?"":'<button class="btn danger" id="excluir" type="button">Excluir</button>'}<a class="btn sec" href="#/os">Fechar</a></div>`;
  const q=s=>v.querySelector(s);
  const msg=(t,tipo)=>{q("#msg").innerHTML=t?`<div class="msg ${tipo||"err"}">${esc(t)}</div>`:"";if(t)window.scrollTo(0,0);};
  /* campos */
  q("#o_linha").value=o.linha;q("#o_tipo").value=o.tipo;q("#o_ent").value=o.entrada_em||"";q("#o_prazo").value=o.prazo_em||"";
  q("#o_def").value=o.defeito;q("#o_cond").value=o.condicao;q("#o_diag").value=o.diagnostico;q("#o_int").value=o.obs_internas;q("#o_gar").value=o.garantia_dias;
  const selMei=q("#o_mei");if(selMei)selMei.onchange=()=>{o.mei_id=selMei.value||null;};
  /* com nota emitida, o CNPJ não muda: a nota já saiu por ele */
  const travaMei=()=>{if(!selMei)return;const t=!!o.mei_id&&temNota(o,"os");selMei.disabled=t;if(t)selMei.value=o.mei_id;q("#o_meih").textContent=t?"Já tem nota por este CNPJ. Para trocar, marque antes que a nota não foi emitida.":"Quem de fato faz o trabalho, recebe e emite a nota.";};
  const titulo=()=>{q("#h1").textContent=novo&&!o.id?"Nova ordem de serviço":"Ordem de serviço "+fmtNumOS(o.numero);q("#eyb").textContent=o.tipo==="retorno"?"Retorno em garantia":"Oficina";};
  titulo();
  const desenhaBanner=()=>{
    let h="";
    if(o.tipo==="retorno"){
      const dentro=orig&&orig.garantia_ate&&orig.garantia_ate>=hojeISO();
      h=`<div class="msg ${dentro?"ok":"warn"}">${orig?`Retorno da ordem ${esc(fmtNumOS(orig.numero))}. ${orig.garantia_ate?(dentro?"Dentro da garantia (até "+esc(dataBR(orig.garantia_ate))+").":"Garantia vencida em "+esc(dataBR(orig.garantia_ate))+"."):"A ordem original ainda não foi entregue."}`:"Retorno em garantia."} <a href="#/os/${orig?esc(orig.id):""}" ${orig?"":"hidden"}>Ver ordem original</a></div>`;
    }else if(o.status==="entregue"&&o.garantia_ate){
      h=`<div class="msg ${emGarantia(o)?"ok":"warn"}">${emGarantia(o)?"Em garantia até "+esc(dataBR(o.garantia_ate))+".":"Garantia vencida em "+esc(dataBR(o.garantia_ate))+"."}</div>`;
    }
    q("#banner").innerHTML=h;
  };
  /* cliente / veículo */
  const opVeic=sel=>{
    const vs=cliId?veicDe(cliId).filter(x=>x.ativo!==false).sort((a,b)=>descVeic(a).localeCompare(descVeic(b),"pt-BR")):[];
    q("#o_vei").innerHTML=`<option value="">${cliId?(vs.length?"— Escolha o veículo —":"Nenhum veículo cadastrado"):"Escolha primeiro o cliente"}</option>`+vs.map(x=>`<option value="${esc(x.id)}">${esc(descVeic(x))}</option>`).join("")+(cliId?'<option value="__novo">+ Cadastrar novo veículo…</option>':"")
      +(o.veiculo_id&&!vs.some(x=>x.id===o.veiculo_id)&&o.veiculo_desc?`<option value="${esc(o.veiculo_id)}">${esc(o.veiculo_desc)}</option>`:"");
    q("#o_vei").value=sel||"";
  };
  opVeic(o.veiculo_id);
  const inpC=q("#o_cli"),boxC=q("#o_cll");
  const listaC=()=>{
    const t=semAcento(inpC.value).trim();
    const l=S.clientes.filter(c=>c.ativo&&(!t||t.split(/\s+/).every(w=>semAcento(nomeCli(c)+" "+c.razao+" "+c.cidade).includes(w)))).sort((a,b)=>nomeCli(a).localeCompare(nomeCli(b),"pt-BR")).slice(0,40);
    boxC.hidden=!l.length;boxC.innerHTML=l.map(c=>`<button type="button" data-c="${esc(c.id)}">${esc(nomeCli(c))}<small>${esc([c.cidade,fmtDoc(c.doc)].filter(Boolean).join(" · "))}</small></button>`).join("");
    boxC.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{cliId=b.dataset.c;inpC.value=nomeCli(cliPorId(cliId));boxC.hidden=true;o.veiculo_id=null;o.veiculo_desc="";opVeic("");desenhaAnd();});
  };
  inpC.oninput=()=>{cliId=null;o.veiculo_id=null;o.veiculo_desc="";opVeic("");listaC();};inpC.onfocus=listaC;
  const reprecifica=(velha,nova)=>{
    itens.forEach(i=>{const s=i.servico_id&&S.servicos.find(z=>z.id===i.servico_id);if(!s)return;const a=precoServ(s,velha),b=precoServ(s,nova);if(b!=null&&+i.preco_unit===(a==null?0:a))i.preco_unit=b;});
    desenhaItens();
  };
  q("#o_linha").onchange=e=>{const velha=o.linha;o.linha=e.target.value;if(velha!==o.linha)reprecifica(velha,o.linha);};
  q("#o_vei").onchange=e=>{
    const val=e.target.value;
    if(val==="__novo"){opVeic(o.veiculo_id);formVeiculo(null,cliId,()=>{const nv=veicDe(cliId).slice(-1)[0];if(nv){o.veiculo_id=nv.id;o.veiculo_desc=descVeic(nv);opVeic(nv.id);const velha=o.linha;o.linha=nv.linha;q("#o_linha").value=nv.linha;if(velha!==nv.linha)reprecifica(velha,nv.linha);}});return;}
    const x=S.veiculos.find(z=>z.id===val);
    o.veiculo_id=x?x.id:null;o.veiculo_desc=x?descVeic(x):"";
    if(x&&x.linha!==o.linha){const velha=o.linha;o.linha=x.linha;q("#o_linha").value=x.linha;reprecifica(velha,x.linha);}
  };
  q("#o_tipo").onchange=e=>{o.tipo=e.target.value;if(o.tipo!=="retorno")semCobr=false;titulo();desenhaBanner();desenhaTot();};
  /* itens */
  const desenhaTot=()=>{
    const sub=totalItens(itens);
    const desc=semCobr?sub:r2(+o.desconto||0);
    const total=r2(Math.max(0,sub-desc));
    q("#tot").innerHTML=`<div class="totbox"><div class="row between"><span>Subtotal</span><b>${esc(brl(sub))}</b></div>
      ${o.tipo==="retorno"?`<label class="chk"><input type="checkbox" id="o_sc" ${semCobr?"checked":""}> Sem cobrança (retorno dentro da garantia)</label>`:""}
      <div class="row between"><span>Desconto (R$)</span><input id="o_desc" inputmode="decimal" value="${semCobr?esc(money(sub)):(+o.desconto?esc(money(o.desconto)):"")}" placeholder="0,00" ${semCobr?"disabled":""} style="width:120px;height:40px;border-radius:12px;border:1px solid var(--n-300);padding:0 10px;text-align:right;font:400 14.5px var(--font)"></div>
      <div class="row between tt"><span>Total</span><b id="vtotal">${esc(brl(total))}</b></div></div>`;
    const d=q("#o_desc");if(d)d.oninput=()=>{const n=parseMoney(d.value);o.desconto=Number.isNaN(n)||n==null?0:n;const t=r2(Math.max(0,totalItens(itens)-r2(+o.desconto||0)));q("#vtotal").textContent=brl(t);};
    const sc=q("#o_sc");if(sc)sc.onchange=()=>{semCobr=sc.checked;desenhaTot();};
  };
  const desenhaItens=()=>{
    const el=q("#itens");
    if(!itens.length){el.innerHTML=`<p style="margin:0 0 10px;color:var(--n-500)">Nenhum item ainda. Você pode salvar a entrada agora e montar o orçamento depois do diagnóstico.</p>`;desenhaTot();return;}
    el.innerHTML=`<div class="itrow ithead only-desk-grid"><span>Descrição</span><span>Qtd</span><span>Preço un. (R$)</span><span style="text-align:right">Subtotal</span><span></span></div>`+itens.map((i,n)=>`<div class="itrow" data-n="${n}"><input class="d" data-k="descricao" value="${esc(i.descricao)}" placeholder="Descrição do item" aria-label="Descrição"><input data-k="qtd" inputmode="decimal" value="${esc(fmtQtd(i.qtd))}" aria-label="Quantidade"><input data-k="preco_unit" inputmode="decimal" value="${esc(money(i.preco_unit))}" aria-label="Preço unitário"><span class="sub sbt" style="text-align:right">${esc(brl(r2(i.qtd*i.preco_unit)))}</span><button class="iconbtn" data-del="${n}" type="button" aria-label="Remover item">${IC("x","sm")}</button></div>`).join("");
    el.querySelectorAll(".itrow[data-n]").forEach(r=>{
      const i=itens[+r.dataset.n];
      r.querySelectorAll("input[data-k]").forEach(inp=>{
        inp.oninput=()=>{
          const k=inp.dataset.k;
          if(k==="descricao")i.descricao=inp.value;
          else{const n=parseMoney(inp.value);i[k]=(n==null||Number.isNaN(n))?NaN:n;}
          r.querySelector(".sbt").textContent=brl(r2((+i.qtd||0)*(+i.preco_unit||0)));
          desenhaTotSoft();
        };
        inp.onblur=()=>{if(inp.dataset.k==="qtd"&&i.qtd>0)inp.value=fmtQtd(i.qtd);if(inp.dataset.k==="preco_unit"&&i.preco_unit>=0)inp.value=money(i.preco_unit);};
      });
    });
    el.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{itens.splice(+b.dataset.del,1);desenhaItens();});
    desenhaTot();
  };
  const desenhaTotSoft=()=>{const sub=totalItens(itens);const desc=semCobr?sub:r2(+o.desconto||0);const t=q("#vtotal");if(t)t.textContent=brl(r2(Math.max(0,sub-desc)));};
  const addItem=it=>{itens.push({id:novoId(),tipo:"servico",servico_id:null,produto_id:null,descricao:"",qtd:1,preco_unit:0,...it});desenhaItens();};
  q("#addA").onclick=()=>{addItem({});const ins=q("#itens").querySelectorAll(".itrow[data-n] .d");ins[ins.length-1]&&ins[ins.length-1].focus();};
  q("#addS").onclick=()=>{
    if(!S.servicos.some(s=>s.ativo))return toast("Cadastre primeiro os serviços e preços.");
    let fq="";
    sheet(`<h2>Adicionar serviço</h2><p>Preços da <b id="lnh"></b>. Toque para adicionar; pode escolher vários.</p><div class="search" style="max-width:none"><input id="sq" type="search" placeholder="Buscar serviço" aria-label="Buscar serviço"></div><div class="list" id="sl" style="max-height:48vh;overflow:auto"></div><div class="actbar" style="margin-top:12px"><button class="btn primary" id="sok">Concluir</button></div>`,d=>{
      d.querySelector("#lnh").textContent=o.linha==="pesada"?"linha pesada":"linha leve";
      const des=()=>{
        const t=semAcento(fq).trim();
        const l=S.servicos.filter(s=>s.ativo&&(!t||t.split(/\s+/).every(w=>semAcento(s.nome+" "+s.categoria).includes(w)))).sort((a,b)=>(a.categoria||"~").localeCompare(b.categoria||"~","pt-BR")||a.nome.localeCompare(b.nome,"pt-BR"));
        d.querySelector("#sl").innerHTML=l.map(s=>{const p=precoServ(s,o.linha);return `<div class="item" data-s="${esc(s.id)}"><div class="grow"><div class="t">${esc(s.nome)}</div><div class="d">${esc(s.categoria||"")}</div></div><b>${p==null?'<span class="sub">sem preço</span>':esc(brl(p))}</b></div>`;}).join("")||'<div class="item"><span class="sub">Nenhum serviço encontrado.</span></div>';
        d.querySelectorAll("#sl [data-s]").forEach(e=>e.onclick=()=>{const s=S.servicos.find(z=>z.id===e.dataset.s);addItem({tipo:"servico",servico_id:s.id,descricao:s.nome,preco_unit:precoServ(s,o.linha)||0});toast("Adicionado: "+s.nome);});
      };
      d.querySelector("#sq").oninput=e=>{fq=e.target.value;des();};d.querySelector("#sok").onclick=closeSheet;des();
    });
  };
  q("#addP").onclick=()=>{
    if(S.produtosErro)return toast(S.produtosErro);
    let fq="";
    sheet(`<h2>Adicionar peça ou produto</h2><p>Busque por nome, código do fornecedor ou aplicação. O estoque ainda não é baixado automaticamente (isso vem na próxima etapa).</p><div class="search" style="max-width:none"><input id="sq" type="search" placeholder="Ex.: caixa palio, 1234, tampa" aria-label="Buscar produto"></div><div class="list" id="sl" style="max-height:48vh;overflow:auto"></div><div class="actbar" style="margin-top:12px"><button class="btn primary" id="sok">Concluir</button></div>`,d=>{
      const des=()=>{
        const t=semAcento(fq).trim();
        if(!t){d.querySelector("#sl").innerHTML='<div class="item"><span class="sub">Digite para buscar entre os '+S.produtos.length.toLocaleString("pt-BR")+' produtos.</span></div>';return;}
        const l=exatoPrimeiro(S.produtos.filter(p=>p.ativo&&!ehMP(p)&&t.split(/\s+/).every(w=>p._b.includes(w))),t).slice(0,40);
        d.querySelector("#sl").innerHTML=l.map(p=>`<div class="item" data-p="${esc(p.id)}">${miniFoto(p)}<div class="grow"><div class="t">${esc(p.nome)}</div><div class="d">${esc([meuNum(p),codForn(p),p.fornecedor,+p.estoque>0?"estoque "+fmtQtd(p.estoque):""].filter(Boolean).join(" · "))}</div></div><b>${p.preco_venda==null?'<span class="sub">sem preço</span>':esc(brl(p.preco_venda))}</b></div>`).join("")||'<div class="item"><span class="sub">Nada encontrado.</span></div>';
        d.querySelectorAll("#sl [data-p]").forEach(e=>e.onclick=()=>{const p=S.produtos.find(z=>z.id===e.dataset.p);addItem({tipo:"produto",produto_id:p.id,descricao:p.nome+codItem(p,"preco_venda"),preco_unit:+p.preco_venda||0});toast("Adicionado: "+p.nome);});
      };
      d.querySelector("#sq").oninput=e=>{fq=e.target.value;des();};d.querySelector("#sok").onclick=closeSheet;des();
    });
  };
  /* salvar */
  const lerForm=()=>{
    o.linha=q("#o_linha").value;o.tipo=q("#o_tipo").value;o.entrada_em=q("#o_ent").value||hojeISO();o.prazo_em=q("#o_prazo").value||null;
    o.defeito=q("#o_def").value.trim();o.condicao=q("#o_cond").value.trim();o.diagnostico=q("#o_diag").value.trim();o.obs_internas=q("#o_int").value.trim();
    o.garantia_dias=Math.max(0,parseInt(q("#o_gar").value,10)||0);
    if(S.cnpjOk)o.mei_id=lerMei(selMei,o.mei_id);
  };
  const efeitos=(antes,novoSt)=>{
    const agora=new Date().toISOString();
    if(novoSt==="aprovado"&&!o.aprovado_em)o.aprovado_em=agora;
    if(novoSt==="pronto"&&!o.pronto_em)o.pronto_em=agora;
    if(novoSt==="entregue"){if(!o.entregue_em)o.entregue_em=agora;o.garantia_ate=+o.garantia_dias>0?addDias(hojeISO(),+o.garantia_dias):null;}
    if(antes==="entregue"&&novoSt!=="entregue"){o.entregue_em=null;o.garantia_ate=null;o.pago_em=null;o.vencimento=null;}
  };
  async function salvar(extra,quieto){
    if(salvando)return null;
    lerForm();msg("");
    if(!cliId){msg("Escolha o cliente na lista.");return null;}
    if(temDois()&&!o.mei_id){msg("Escolha o CNPJ que faz o serviço.");return null;}
    if(o.prazo_em&&o.prazo_em<o.entrada_em){msg("O prazo prometido não pode ser antes da data de entrada.");return null;}
    for(const i of itens){
      if(!String(i.descricao).trim()){msg("Preencha a descrição de todos os itens ou remova os que estiverem vazios.");return null;}
      if(!(i.qtd>0)){msg("A quantidade de cada item precisa ser maior que zero.");return null;}
      if(!(i.preco_unit>=0)){msg("Confira o preço de cada item: use apenas números, como 180,00.");return null;}
    }
    const sub=totalItens(itens);
    if(semCobr)o.desconto=sub;
    if(+o.desconto<0||+o.desconto>sub){msg("O desconto não pode ser maior que o subtotal.");return null;}
    const antes=o.status;
    if(extra)Object.assign(o,extra);
    efeitos(antes,o.status);
    o.total=r2(Math.max(0,sub-r2(+o.desconto||0)));
    const x=veicDe(cliId).find(z=>z.id===o.veiculo_id);if(x)o.veiculo_desc=descVeic(x);
    const obj={cliente_id:cliId,veiculo_id:o.veiculo_id||null,veiculo_desc:o.veiculo_desc||"",linha:o.linha,tipo:o.tipo,os_origem_id:o.tipo==="retorno"?(o.os_origem_id||null):null,status:o.status,entrada_em:o.entrada_em,prazo_em:o.prazo_em,defeito:o.defeito,condicao:o.condicao,diagnostico:o.diagnostico,obs_internas:o.obs_internas,desconto:r2(+o.desconto||0),total:o.total,garantia_dias:o.garantia_dias,garantia_ate:o.garantia_ate||null,aprovado_em:o.aprovado_em||null,aprovado_por:o.aprovado_por||"",pronto_em:o.pronto_em||null,entregue_em:o.entregue_em||null,forma_pgto:o.forma_pgto||"",pago:!!o.pago,...(S.finOk?{pago_em:o.pago?(o.pago_em||null):null}:{}),...(S.vencOk?{vencimento:o.vencimento||null}:{}),...(S.meiOk?{nota_servico:o.nota_servico??null,nota_pecas:o.nota_pecas??null}:{}),...(S.cnpjOk?{mei_id:o.mei_id||null,nota_servico_num:o.nota_servico_num||"",nota_servico_data:o.nota_servico_data||null,nota_pecas_num:o.nota_pecas_num||"",nota_pecas_data:o.nota_pecas_data||null}:{})};
    salvando=true;["#salvar","#salvar2"].forEach(s=>{const b=q(s);if(b){b.disabled=true;}});
    try{
      const{data,error}=await(o.id?supa.from("of_os").update(obj).eq("id",o.id).select().single():supa.from("of_os").insert(obj).select().single());
      if(error)throw error;
      o.id=data.id;o.numero=data.numero;
      const rows=itens.map((i,n)=>({id:i.id,os_id:data.id,tipo:i.tipo,servico_id:i.servico_id||null,produto_id:i.produto_id||null,descricao:String(i.descricao).trim(),qtd:i.qtd,preco_unit:i.preco_unit,ordem:n}));
      if(rows.length){const{error:e2}=await supa.from("of_os_itens").upsert(rows);if(e2)throw e2;}
      const fora=itensOrig.filter(id=>!rows.some(r=>r.id===id));
      if(fora.length){const{error:e3}=await supa.from("of_os_itens").delete().in("id",fora);if(e3)throw e3;}
      itensOrig=rows.map(r=>r.id);
      const ix=S.os.findIndex(z=>z.id===data.id);if(ix>=0)S.os[ix]=data;else S.os.push(data);
      Object.assign(o,data);
      const eEst=await sincronizaEstoqueOS(data.id,data.numero,data.status,itens);
      if(eEst)toast("A ordem foi salva, mas o estoque não foi atualizado: "+erroBanco(eEst));
      if(!quieto)toast("Ordem de serviço salva.");
      return data;
    }catch(e){msg(erroBanco(e));return null;}
    finally{salvando=false;["#salvar","#salvar2"].forEach(s=>{const b=q(s);if(b)b.disabled=false;});}
  }
  const depoisSalvar=async(extra,aviso)=>{
    const r=await salvar(extra,!!aviso);if(!r)return null;
    if(location.hash!=="#/os/"+r.id){history.replaceState(null,"","#/os/"+r.id);}
    titulo();desenhaBanner();desenhaAnd();if(aviso)toast(aviso);
    return r;
  };
  q("#salvar").onclick=q("#salvar2").onclick=()=>depoisSalvar();
  /* andamento */
  const abreWpp=async(extra,gerar,aviso)=>{
    const w=window.open("","_blank");
    const r=await depoisSalvar(extra,aviso);
    if(!r){w&&w.close();return;}
    const url=urlWpp(cli(),gerar());
    if(w)w.location.href=url;else sheet(`<h2>Abrir o WhatsApp</h2><p>O navegador bloqueou a nova janela. Toque no botão para abrir a conversa com a mensagem pronta.</p><div class="actbar"><a class="btn primary" target="_blank" rel="noopener" href="${esc(url)}">Abrir o WhatsApp</a><button class="btn sec" id="x">Fechar</button></div>`,d=>{d.querySelector("#x").onclick=closeSheet;});
  };
  const pergunta=(titulo,corpo,rotulo,fn)=>sheet(`<h2>${esc(titulo)}</h2>${corpo}<div class="actbar"><button class="btn primary" id="pk">${esc(rotulo)}</button><button class="btn sec" id="pc">Cancelar</button></div>`,d=>{d.querySelector("#pc").onclick=closeSheet;d.querySelector("#pk").onclick=()=>{const r=fn(d);if(r===false)return;closeSheet();};});
  const fiscalHtml=()=>{
    if(!o.id||!["pronto","entregue"].includes(o.status)||S.fiscalErro)return "";
    const val=i=>(+i.qtd)*(+i.preco_unit)>0;
    const linha=(tipo,tem)=>{
      if(!tem)return "";
      const n=notaDe(tipo,"os",o.id);
      return n?`<div class="row between" style="margin-top:6px"><span>${NOME_TIPO_NOTA[tipo]}: <span class="badge ${SIT_NOTA[n.situacao][1]}">${SIT_NOTA[n.situacao][0]}</span>${n.numero?" · nº "+esc(n.numero):""}</span><a class="btn sec sm" href="#/fiscal">Ver</a></div>`
        :`<div style="margin-top:6px"><button class="btn sec sm" id="n_${tipo}" type="button">${IC("file-text","sm")} Criar ${NOME_TIPO_NOTA[tipo]}</button></div>`;
    };
    const h=linha("nfse",itens.some(i=>i.tipo!=="produto"&&val(i)))+linha("nfe",itens.some(i=>i.tipo==="produto"&&val(i)));
    return h?`<div class="f" style="margin:0 0 14px"><label>Nota fiscal (Bling)</label>${h}</div>`:"";
  };
  const temValor=pecas=>itens.some(i=>(i.tipo==="produto")===pecas&&(+i.qtd)*(+i.preco_unit)>0);
  const notaHtml=()=>{
    if(!S.meiOk||!o.id||!["pronto","entregue"].includes(o.status)||!(+o.total>0))return "";
    const h=(temValor(false)?botoesNota("nota_servico","Nota do serviço",o.nota_servico)+linhaNota("nota_servico",o):"")+(temValor(true)?botoesNota("nota_pecas","Nota das peças",o.nota_pecas)+linhaNota("nota_pecas",o):"");
    return h?`<div class="f" id="notasn" style="margin:0 0 14px"><label>Emitiu nota fiscal?</label>${h}</div>`:"";
  };
  const desenhaAnd=()=>{
    const st=o.status;
    const passos=ST_FLUXO.map(([k,n])=>`<span class="badge ${k===st?(COR_ST[k]||"azul"):""}" style="${k===st?"":"opacity:.55"}">${esc(n)}</span>`).join(" ");
    const info=[o.aprovado_em&&`Aprovado em ${fmtData(o.aprovado_em)}${o.aprovado_por?" ("+o.aprovado_por+")":""}`,o.pronto_em&&`Ficou pronto em ${fmtData(o.pronto_em)}`,o.entregue_em&&`Entregue em ${fmtData(o.entregue_em)}${o.forma_pgto?" · "+o.forma_pgto:""}${o.pago?" · pago":" · a receber"+txtVenc(o)}`].filter(Boolean);
    const B=(id,rot,cls,ic)=>`<button class="btn ${cls}" id="${id}" type="button">${ic?IC(ic,"sm")+" ":""}${rot}</button>`;
    let ac="";
    if(st==="entrada")ac=B("a_wpp","Enviar orçamento por WhatsApp","primary","message-circle")+B("a_env","Já entreguei o orçamento","sec","send");
    else if(st==="orcamento")ac=B("a_apr","Cliente aprovou","primary","check")+B("a_rec","Cliente recusou","danger","x")+B("a_wpp","Reenviar por WhatsApp","sec","message-circle");
    else if(st==="aprovado")ac=B("a_ini","Iniciar o serviço","primary","wrench");
    else if(st==="servico")ac=B("a_pro","Serviço pronto","primary","package-check");
    else if(st==="pronto")ac=B("a_ent","Entregar ao cliente","primary","badge-check")+B("a_wpp2","Avisar que está pronto","sec","message-circle");
    else if(st==="entregue")ac=(o.pago?"":B("a_rcb","Marcar como recebida","primary","badge-check")+(S.vencOk?B("a_venc",o.vencimento?"Alterar vencimento":"Informar vencimento","sec","calendar"):""))+B("a_ret","Abrir retorno (garantia)","sec","rotate-ccw");
    else ac=B("a_reab","Reabrir (voltar para Entrada)","sec","rotate-ccw");
    q("#and").innerHTML=`<div class="badges" style="margin:0 0 12px">${st==="recusado"||st==="cancelado"?`<span class="badge ${COR_ST[st]}">${esc(NOME_ST[st])}</span>`:passos}</div>
      ${info.length?`<p style="margin:0 0 12px">${info.map(esc).join("<br>")}</p>`:""}
      <div class="actbar" style="margin-bottom:14px">${ac}</div>
      ${notaHtml()}
      ${fiscalHtml()}
      <div class="f" style="margin:0"><label for="o_st">Mudar a situação manualmente</label><div class="row"><select id="o_st" style="flex:1">${Object.keys(NOME_ST).map(k=>`<option value="${k}" ${k===st?"selected":""}>${esc(NOME_ST[k])}</option>`).join("")}</select><button class="btn sec sm" id="a_set" type="button">Aplicar</button></div></div>`;
    const on=(id,fn)=>{const e=q(id);if(e)e.onclick=fn;};
    ligaNota(q("#and"),"of_os",o,desenhaAnd);travaMei();
    on("#a_wpp",()=>abreWpp({status:"orcamento"},()=>msgOrcamento(o,cli(),itens),"Situação: orçamento enviado."));
    on("#a_env",()=>depoisSalvar({status:"orcamento"},"Situação: orçamento enviado."));
    on("#a_apr",()=>pergunta("Como o cliente aprovou?",`<div class="f"><label for="pa">Forma de aprovação</label><select id="pa">${FORMAS_APROV.map(f=>`<option>${esc(f)}</option>`).join("")}</select></div>`,"Registrar aprovação",d=>{depoisSalvar({status:"aprovado",aprovado_por:d.querySelector("#pa").value},"Orçamento aprovado.");}));
    on("#a_rec",()=>confirma("Cliente recusou?","A ordem vai para \"Recusadas\". Você pode reabrir depois.","Sim, recusou",()=>depoisSalvar({status:"recusado"},"Orçamento recusado.")));
    on("#a_ini",()=>depoisSalvar({status:"servico"},"Serviço iniciado."));
    on("#a_pro",()=>depoisSalvar({status:"pronto"},"Serviço pronto."));
    on("#a_wpp2",()=>abreWpp(null,()=>msgPronto(o,cli())));
    on("#a_ent",()=>{
      if(temDois()&&!o.mei_id)return msg("Escolha o CNPJ que faz o serviço antes de entregar.");
      pergunta("Entregar ao cliente",`<div class="f"><label for="pf">Forma de pagamento</label><select id="pf">${FORMAS_PGTO.map(f=>`<option>${esc(f)}</option>`).join("")}</select></div><label class="chk"><input type="checkbox" id="pp" checked> Já foi pago</label>${campoVenc("pv",o.vencimento,S.vencOk)}${S.meiOk?(temValor(false)?selNota("pns","Emitiu a nota do serviço?",o.nota_servico,o.nota_servico_num,o.nota_servico_data):"")+(temValor(true)?selNota("pnp","Emitiu a nota das peças?",o.nota_pecas,o.nota_pecas_num,o.nota_pecas_data):""):""}<div id="pmsgv"></div><p style="margin:8px 0 0">A garantia de ${+o.garantia_dias||0} dias começa hoje.</p>`,"Confirmar entrega",d=>{
        const pg=d.querySelector("#pp").checked,forma=d.querySelector("#pf").value,venc=pg?null:(d.querySelector("#pv").value||null);
        if(!pg&&S.vencOk&&exigeVenc(forma)&&!venc){d.querySelector("#pmsgv").innerHTML='<div class="msg err">Informe a data de vencimento.</div>';return false;}
        const notas={...lerSelNota(d,"pns","nota_servico"),...lerSelNota(d,"pnp","nota_pecas")};
        depoisSalvar({status:"entregue",forma_pgto:forma,pago:pg,pago_em:pg?hojeISO():null,vencimento:venc,...notas},"Entrega registrada.");
      });
      ligaVenc(document,"#pf","#pp","#pv");ligaSelNota(document,"pns");ligaSelNota(document,"pnp");
    });
    on("#a_venc",()=>editaVencimento("of_os",o,desenhaAnd));
    ["nfse","nfe"].forEach(t=>on("#n_"+t,()=>criarNotaApp(t,"os",o.id,desenhaAnd,async()=>!!(await salvar(null,true)))));
    on("#a_rcb",()=>depoisSalvar({pago:true,pago_em:hojeISO()},"Recebimento registrado."));
    on("#a_ret",()=>{if(!o.id)return;location.hash="#/os/novo?retorno="+o.id;});
    on("#a_reab",()=>depoisSalvar({status:"entrada"},"Ordem reaberta."));
    on("#a_set",()=>depoisSalvar({status:q("#o_st").value},"Situação alterada."));
  };
  /* impressão */
  const dadosDoc=()=>{lerForm();const sub=totalItens(itens);const x={...o};if(semCobr)x.desconto=sub;x.total=r2(Math.max(0,sub-(+x.desconto||0)));return x;};
  q("#imp").onclick=async()=>{if(!o.id){const r=await depoisSalvar(null,"Ordem salva.");if(!r)return;}imprimir(docOS(dadosDoc(),cli(),itens),"size:A4;margin:12mm");};
  q("#etq").onclick=async()=>{if(!o.id){const r=await depoisSalvar(null,"Ordem salva.");if(!r)return;}escolheEtiqueta(dadosDoc(),cli());};
  q("#dnf").onclick=()=>{const x=dadosDoc();dadosNota({ref:x.numero?"Ordem de serviço "+fmtNumOS(x.numero):"Ordem de serviço",veiculo:x.veiculo_desc,data:fmtData(x.entregue_em||x.pronto_em||new Date()),desconto:x.desconto,itens,cliente:cli(),mei:meiDe(x)});};
  const ex=q("#excluir");
  ex&&(ex.onclick=()=>confirma("Excluir esta ordem de serviço?","Os itens dela também serão apagados e isso não pode ser desfeito. Se o serviço foi cancelado, é melhor mudar a situação para Cancelado.","Excluir",async()=>{
    const eDev=await sincronizaEstoqueOS(o.id,o.numero,"cancelado",[]);   // devolve ao estoque as peças que já tinham sido baixadas
    if(eDev)return toast(erroBanco(eDev));
    await removeFotosOS(o.id);
    const{error}=await supa.from("of_os").delete().eq("id",o.id);
    if(error)return toast(erroBanco(error));
    S.os=S.os.filter(z=>z.id!==o.id);toast("Ordem de serviço excluída.");location.hash="#/os";
  }));
  desenhaBanner();desenhaItens();desenhaAnd();
  painelFotos(q("#fotos"),o,async()=>{if(o.id)return o.id;const r=await depoisSalvar(null,"Ordem salva.");return r?r.id:null;});
}

/* ===================== fotos das ordens de serviço ===================== */
const BUCKET_FOTOS="of-fotos";
const MOMENTOS_FOTO={entrada:"Entrada",servico:"Durante o serviço",entrega:"Entrega"};
/* reduz a foto do celular (vários MB) para ~300 KB, para caber muito mais no armazenamento gratuito */
function reduzFoto(file,max=1600,qualidade=.82){
  return new Promise((res,rej)=>{
    const img=new Image(),url=URL.createObjectURL(file);
    img.onload=()=>{
      URL.revokeObjectURL(url);
      const k=Math.min(1,max/Math.max(img.width,img.height));
      const w=Math.max(1,Math.round(img.width*k)),h=Math.max(1,Math.round(img.height*k));
      const c=document.createElement("canvas");c.width=w;c.height=h;
      c.getContext("2d").drawImage(img,0,0,w,h);
      c.toBlob(b=>b?res(b):rej(new Error("Não foi possível preparar a foto.")),"image/jpeg",qualidade);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("Não foi possível ler esta imagem. Use fotos em JPG ou PNG."));};
    img.src=url;
  });
}
async function removeFotosOS(osId){   // apaga os arquivos antes de excluir a ordem
  try{
    const{data}=await supa.from("of_os_fotos").select("path").eq("os_id",osId);
    if(data&&data.length)await supa.storage.from(BUCKET_FOTOS).remove(data.map(f=>f.path));
  }catch(e){}
}
function painelFotos(el,o,garanteId){
  let fotos=[],urls={},erro="",enviando="";
  const msgErro=erroBanco;
  async function carrega(){
    if(!o.id){fotos=[];urls={};return pinta();}
    const{data,error}=await supa.from("of_os_fotos").select("*").eq("os_id",o.id).order("criado_em");
    if(error){erro=msgErro(error);return pinta();}
    erro="";fotos=data||[];urls={};
    if(fotos.length){
      const r=await supa.storage.from(BUCKET_FOTOS).createSignedUrls(fotos.map(f=>f.path),3600);
      if(r.error)erro=msgErro(r.error);
      else(r.data||[]).forEach(x=>{if(x.signedUrl)urls[x.path]=x.signedUrl;});
    }
    pinta();
  }
  function pinta(){
    if(erro){el.innerHTML=`<div class="msg err">${esc(erro)}</div>`;return;}
    el.innerHTML=`<div class="actbar" style="margin-bottom:12px"><button class="btn primary sm" id="f_cam" type="button" ${enviando?"disabled":""}>${IC("camera","sm")} Tirar foto</button><button class="btn sec sm" id="f_gal" type="button" ${enviando?"disabled":""}>${IC("image","sm")} Escolher da galeria</button></div>
      <input type="file" id="f_i1" accept="image/*" capture="environment" hidden><input type="file" id="f_i2" accept="image/*" multiple hidden>
      ${enviando?`<div class="msg">${esc(enviando)}</div>`:""}
      ${fotos.length?`<div class="fotos">${fotos.map((f,i)=>`<button type="button" class="ft" data-i="${i}" aria-label="Abrir foto ${i+1}">${urls[f.path]?`<img src="${esc(urls[f.path])}" alt="${esc(f.legenda||MOMENTOS_FOTO[f.momento])}" loading="lazy">`:'<span class="ft-vazio">sem imagem</span>'}<span class="badge azul">${esc(MOMENTOS_FOTO[f.momento]||"")}</span></button>`).join("")}</div>`
        :`<p style="margin:0;color:var(--n-500)">Nenhuma foto ainda. Fotografe o estado em que o equipamento chegou: amassados, peças que faltam, vazamentos.</p>`}`;
    el.querySelector("#f_cam").onclick=()=>el.querySelector("#f_i1").click();
    el.querySelector("#f_gal").onclick=()=>el.querySelector("#f_i2").click();
    ["#f_i1","#f_i2"].forEach(s=>el.querySelector(s).onchange=ev=>{const l=[...ev.target.files];ev.target.value="";l.length&&envia(l);});
    el.querySelectorAll(".ft").forEach(b=>b.onclick=()=>abre(+b.dataset.i));
  }
  async function envia(lista){
    const id=await garanteId();if(!id)return;
    const falhas=[];let feitas=0;
    for(const [n,file] of lista.entries()){
      enviando=`Enviando foto ${n+1} de ${lista.length}…`;pinta();
      let path=null;
      try{
        const blob=await reduzFoto(file);
        const momento=o.status==="entregue"?"entrega":(["servico","pronto"].includes(o.status)?"servico":"entrada");
        path=`${S.empresa.id}/${id}/${novoId()}.jpg`;
        const up=await supa.storage.from(BUCKET_FOTOS).upload(path,blob,{contentType:"image/jpeg",upsert:false});
        if(up.error)throw up.error;
        const ins=await supa.from("of_os_fotos").insert({os_id:id,path,momento}).select().single();
        if(ins.error){await supa.storage.from(BUCKET_FOTOS).remove([path]);throw ins.error;}
        feitas++;
      }catch(e){falhas.push((file.name||("foto "+(n+1)))+": "+msgErro(e));}
    }
    enviando="";
    await carrega();
    if(feitas)toast(feitas+(feitas===1?" foto salva.":" fotos salvas."));
    if(falhas.length)erroSheet(falhas.join("\n"),"Algumas fotos não foram salvas");
  }
  function abre(i){
    const f=fotos[i];if(!f)return;
    sheet(`<h2>Foto ${i+1} de ${fotos.length}</h2>
      ${urls[f.path]?`<img src="${esc(urls[f.path])}" alt="" style="width:100%;max-height:58vh;object-fit:contain;border-radius:14px;background:var(--n-100);margin-bottom:12px">`:""}
      <div class="grid2"><div class="f"><label for="fm">Momento</label><select id="fm">${Object.entries(MOMENTOS_FOTO).map(([k,n])=>`<option value="${k}" ${f.momento===k?"selected":""}>${n}</option>`).join("")}</select></div>
        <div class="f"><label for="fl">Legenda</label><input id="fl" value="${esc(f.legenda)}" placeholder="Ex.: amassado do lado esquerdo"></div></div>
      <div id="fe"></div>
      <div class="actbar"><button class="btn primary" id="fs">Salvar</button>${urls[f.path]?`<a class="btn sec" href="${esc(urls[f.path])}" target="_blank" rel="noopener">Abrir inteira</a>`:""}<button class="btn danger" id="fx">Excluir</button><button class="btn sec" id="fc">Fechar</button></div>`,d=>{
      d.querySelector("#fc").onclick=closeSheet;
      d.querySelector("#fs").onclick=async()=>{
        const{data,error}=await supa.from("of_os_fotos").update({momento:d.querySelector("#fm").value,legenda:d.querySelector("#fl").value.trim()}).eq("id",f.id).select().single();
        if(error){d.querySelector("#fe").innerHTML=`<div class="msg err">${esc(erroBanco(error))}</div>`;return;}
        Object.assign(f,data);closeSheet();pinta();toast("Foto atualizada.");
      };
      d.querySelector("#fx").onclick=()=>confirma("Excluir esta foto?","A foto é apagada de vez e isso não pode ser desfeito.","Excluir",async()=>{
        const r1=await supa.storage.from(BUCKET_FOTOS).remove([f.path]);
        if(r1.error)return toast("Não foi possível apagar o arquivo da foto. Tente de novo.");
        const r2=await supa.from("of_os_fotos").delete().eq("id",f.id);
        if(r2.error)return toast(erroBanco(r2.error));
        fotos=fotos.filter(z=>z.id!==f.id);pinta();toast("Foto excluída.");
      });
    });
  }
  pinta();carrega();
}

/* ===================== estoque, fornecedores, compras e balcão ===================== */
const r3=n=>Math.round((+n||0)*1000)/1000;
const abaixoMin=p=>+p.estoque_minimo>0&&+p.estoque<+p.estoque_minimo;
const fornPorId=id=>S.fornecedores.find(f=>f.id===id);
const prodPorId=id=>S.produtos.find(p=>p.id===id);
const ORIGEM_MOV={inicial:"Estoque inicial",compra:"Compra",venda:"Venda no balcão",os:"Ordem de serviço",ajuste:"Ajuste manual"};
async function carregarEstoque(){
  try{
    const[f,c,vd]=await Promise.all([pagina("of_fornecedores"),pagina("of_compras"),pagina("of_vendas")]);
    const m=await supa.from("of_estoque_mov").select("id").limit(1);
    if(m.error)throw m.error;
    S.fornecedores=f;S.compras=c;S.vendas=vd;S.estoqueErro="";
  }catch(e){S.fornecedores=[];S.compras=[];S.vendas=[];S.estoqueErro=erroBanco(e);}
}
/* registra movimentos no histórico; o banco atualiza o saldo do produto e aqui espelhamos o mesmo número */
async function movEstoque(rows){
  const r=rows.filter(x=>x.qtd);
  if(!r.length)return null;
  const{error}=await supa.from("of_estoque_mov").insert(r);
  if(error)return error;
  r.forEach(x=>{const p=prodPorId(x.produto_id);if(p)p.estoque=r3((+p.estoque||0)+x.qtd);});
  return null;
}
/* baixa as peças da ordem de serviço quando ela entra "em serviço"; devolve ao estoque se a ordem voltar atrás */
async function sincronizaEstoqueOS(osId,numero,status,itens){
  if(S.estoqueErro)return null;
  const ativo=["servico","pronto","entregue"].includes(status);
  const desej=new Map();
  if(ativo)itens.filter(i=>i.tipo==="produto"&&i.produto_id&&prodPorId(i.produto_id)).forEach(i=>desej.set(i.produto_id,r3((desej.get(i.produto_id)||0)+(+i.qtd||0))));
  const{data,error}=await supa.from("of_estoque_mov").select("produto_id,qtd").eq("origem","os").eq("ref_id",osId);
  if(error)return error;
  const atual=new Map();
  (data||[]).forEach(m=>atual.set(m.produto_id,r3((atual.get(m.produto_id)||0)-(+m.qtd))));
  const rows=[];
  new Set([...desej.keys(),...atual.keys()]).forEach(id=>{
    const d=r3((desej.get(id)||0)-(atual.get(id)||0));
    if(d)rows.push({produto_id:id,qtd:-d,origem:"os",ref_id:osId,obs:(d>0?"Baixa":"Devolução")+" - ordem de serviço "+fmtNumOS(numero)});
  });
  return await movEstoque(rows);
}
const semTabelasEstoque=v=>{
  if(!S.estoqueErro)return false;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Estoque, compras e vendas</h1></div></div><div class="msg err">${esc(S.estoqueErro)}</div>`;
  return true;
};

/* ---------- busca de produto (usada em compras e vendas) ---------- */
function buscaProdutoSheet(campo,onPick,qual){   // "qual" = nome do item da nota, quando é para escolher um só
  let fq="";
  sheet(`<h2>${qual?"Qual produto seu é este?":"Adicionar produto"}</h2><p>${qual?`Na nota: <b>${esc(qual)}</b>. Busque pelo nome ou código e toque no produto.`:"Busque por nome, código do fornecedor ou aplicação. Toque para adicionar; pode escolher vários."}</p><div class="search" style="max-width:none"><input id="sq" type="search" placeholder="Ex.: caixa palio, 1234, tampa" aria-label="Buscar produto"></div><div class="list" id="sl" style="max-height:48vh;overflow:auto"></div><div class="actbar" style="margin-top:12px"><button class="btn ${qual?"sec":"primary"}" id="sok">${qual?"Cancelar":"Concluir"}</button></div>`,d=>{
    const des=()=>{
      const t=semAcento(fq).trim();
      if(!t){d.querySelector("#sl").innerHTML='<div class="item"><span class="sub">Digite para buscar entre os '+S.produtos.length.toLocaleString("pt-BR")+' produtos.</span></div>';return;}
      const l=exatoPrimeiro(S.produtos.filter(p=>p.ativo!==false&&!(campo==="preco_venda"&&ehMP(p))&&t.split(/\s+/).every(w=>p._b.includes(w))),t).slice(0,40);
      d.querySelector("#sl").innerHTML=l.map(p=>`<div class="item" data-p="${esc(p.id)}">${miniFoto(p)}<div class="grow"><div class="t">${esc(p.nome)}</div><div class="d">${esc([meuNum(p),codForn(p),p.fornecedor,"estoque "+fmtQtd(p.estoque)].filter(Boolean).join(" · "))}</div></div><b>${p[campo]==null?'<span class="sub">sem preço</span>':esc(brl(p[campo]))}</b></div>`).join("")||'<div class="item"><span class="sub">Nada encontrado.</span></div>';
      d.querySelectorAll("#sl [data-p]").forEach(e=>e.onclick=()=>{const p=prodPorId(e.dataset.p);onPick(p);toast((qual?"Escolhido: ":"Adicionado: ")+p.nome);});
    };
    d.querySelector("#sq").oninput=e=>{fq=e.target.value;des();};d.querySelector("#sok").onclick=closeSheet;des();
    d.querySelector("#sq").focus();
  });
}
/* ---------- editor de itens (compras e vendas) ---------- */
function editorItens(el,itens,cfg){
  const avisos=()=>cfg.avisoEstoque?itens.filter(i=>i.produto_id&&prodPorId(i.produto_id)&&(+i.qtd||0)>(+prodPorId(i.produto_id).estoque||0)).map(i=>`${i.descricao}: ${fmtQtd(i.qtd)} na venda, mas o estoque mostra ${fmtQtd(prodPorId(i.produto_id).estoque)}. A venda é permitida e o estoque ficará negativo.`):[];
  const pintaAv=()=>{const a=avisos();el.querySelector("[data-av]").innerHTML=a.length?`<div class="msg warn" style="margin-top:8px">${a.map(esc).join("<br>")}</div>`:"";};
  const add=it=>{itens.push({id:novoId(),produto_id:null,descricao:"",qtd:1,preco_unit:0,...it});desenha();};
  const desenha=()=>{
    el.querySelector("[data-r]").innerHTML=itens.length?`<div class="itrow ithead"><span>Descrição</span><span>Qtd</span><span>${esc(cfg.rotulo)}</span><span style="text-align:right">Subtotal</span><span></span></div>`+itens.map((i,n)=>`<div class="itrow" data-n="${n}"><input class="d" data-k="descricao" value="${esc(i.descricao)}" placeholder="Descrição do item" aria-label="Descrição"${i.produto_id?" readonly":""}><input data-k="qtd" inputmode="decimal" value="${esc(fmtQtd(i.qtd))}" aria-label="Quantidade"><input data-k="preco_unit" inputmode="decimal" value="${esc(money(i.preco_unit))}" aria-label="${esc(cfg.rotulo)}"><span class="sub sbt" style="text-align:right">${esc(brl(r2((+i.qtd||0)*(+i.preco_unit||0))))}</span><button class="iconbtn" data-del="${n}" type="button" aria-label="Remover item">${IC("x","sm")}</button></div>${cfg.info?cfg.info(i,n):""}`).join(""):`<p style="margin:0;color:var(--n-500)">Nenhum item ainda. Toque em "Produto" para adicionar.</p>`;
    el.querySelectorAll(".itrow[data-n]").forEach(r=>{
      const i=itens[+r.dataset.n];
      r.querySelectorAll("input[data-k]").forEach(inp=>{
        inp.oninput=()=>{
          const k=inp.dataset.k;
          if(k==="descricao")i.descricao=inp.value;
          else{const n=parseMoney(inp.value);i[k]=(n==null||Number.isNaN(n))?NaN:n;}
          r.querySelector(".sbt").textContent=brl(r2((+i.qtd||0)*(+i.preco_unit||0)));
          pintaAv();cfg.onChange&&cfg.onChange();
        };
        inp.onblur=()=>{if(inp.dataset.k==="qtd"&&i.qtd>0)inp.value=fmtQtd(i.qtd);if(inp.dataset.k==="preco_unit"&&i.preco_unit>=0)inp.value=money(i.preco_unit);};
      });
    });
    el.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{itens.splice(+b.dataset.del,1);desenha();});
    cfg.depois&&cfg.depois(el,desenha);
    pintaAv();cfg.onChange&&cfg.onChange();
  };
  el.innerHTML=`<div class="actbar" style="margin-bottom:10px"><button class="btn sec sm" data-a="p" type="button">${IC("plus","sm")} Produto</button>${cfg.avulso?`<button class="btn sec sm" data-a="a" type="button">${IC("plus","sm")} Item avulso (sem estoque)</button>`:""}</div><div data-r></div><div data-av></div>`;
  el.querySelector('[data-a="p"]').onclick=()=>{
    if(S.produtosErro)return toast(S.produtosErro);
    buscaProdutoSheet(cfg.campo,p=>add({produto_id:p.id,descricao:p.nome+codItem(p,cfg.campo),preco_unit:+p[cfg.campo]||0}));
  };
  const a=el.querySelector('[data-a="a"]');
  a&&(a.onclick=()=>{add({});const ins=el.querySelectorAll(".itrow[data-n] .d");ins[ins.length-1]&&ins[ins.length-1].focus();});
  desenha();
  return{redesenha:desenha};
}
function validaItens(itens,rot){
  if(!itens.length)return "Adicione pelo menos um item.";
  for(const i of itens){
    if(!String(i.descricao).trim())return "Preencha a descrição de todos os itens ou remova os que estiverem vazios.";
    if(!(i.qtd>0))return "A quantidade de cada item precisa ser maior que zero.";
    if(!(i.preco_unit>=0))return "Confira o "+rot+" de cada item: use apenas números, como 12,50.";
  }
  return "";
}
function ligaPickerCliente(inp,box,onPick,onLimpa){
  const lista=()=>{
    const t=semAcento(inp.value).trim();
    const l=S.clientes.filter(c=>c.ativo&&(!t||t.split(/\s+/).every(w=>semAcento(nomeCli(c)+" "+c.razao+" "+c.cidade).includes(w)))).sort((a,b)=>nomeCli(a).localeCompare(nomeCli(b),"pt-BR")).slice(0,40);
    box.hidden=!l.length;box.innerHTML=l.map(c=>`<button type="button" data-c="${esc(c.id)}">${esc(nomeCli(c))}<small>${esc([c.cidade,fmtDoc(c.doc)].filter(Boolean).join(" · "))}</small></button>`).join("");
    box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const c=cliPorId(b.dataset.c);inp.value=nomeCli(c);box.hidden=true;onPick(c);});
  };
  inp.oninput=()=>{onLimpa();lista();};inp.onfocus=lista;
}

/* ---------- estoque ---------- */
let FE={q:"",f:"estoque",lim:100};
const FIL_EST=[["estoque","Em estoque",p=>+p.estoque>0],["repor","Para repor",abaixoMin],["negativo","Negativos",p=>+p.estoque<0],["todos","Todos os produtos",()=>true]];
function telaEstoque(v){
  if(semTabelasEstoque(v))return;
  const ativos=S.produtos.filter(p=>p.ativo!==false);
  const emEst=ativos.filter(p=>+p.estoque>0),repor=ativos.filter(abaixoMin);
  const valor=emEst.reduce((s,p)=>s+(+p.estoque)*(+p.preco_custo||0),0);
  const semCusto=emEst.filter(p=>p.preco_custo==null).length;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Estoque</h1></div><div class="actbar"><a class="btn sec" href="#/vendas/novo">${IC("shopping-cart","sm")} Venda no balcão</a><a class="btn primary" href="#/compras/novo">${IC("plus","sm")} Registrar compra</a></div></div>
    <div class="kpis4"><div class="kpi"><b>${emEst.length.toLocaleString("pt-BR")}</b><span>Produtos em estoque</span></div>
      <div class="kpi"><b>${esc(brl(valor))}</b><span>Valor a preço de custo${semCusto?" ("+semCusto+" sem custo)":""}</span></div>
      <div class="kpi"><b>${repor.length}</b><span>Para repor</span></div>
      <div class="kpi"><b>${ativos.filter(p=>+p.estoque<0).length}</b><span>Com saldo negativo</span></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar nome, código, localização ou aplicação" value="${esc(FE.q)}" aria-label="Buscar no estoque"></div>
    <div class="chips" id="chips">${FIL_EST.map(([k,n,f])=>`<button class="chip ${FE.f===k?"on":""}" data-f="${k}">${n} (${k==="todos"?ativos.length.toLocaleString("pt-BR"):ativos.filter(f).length})</button>`).join("")}</div>
    <div class="row between" style="margin-bottom:10px"><p class="lead" id="cont" style="margin:0"></p>${repor.length?`<button class="btn sec sm" id="copia" type="button">${IC("copy","sm")} Copiar lista de reposição</button>`:""}</div><div id="lista"></div>`;
  const desenha=()=>{
    const f=(FIL_EST.find(z=>z[0]===FE.f)||FIL_EST[0])[2];
    const q=semAcento(FE.q).trim().split(/\s+/).filter(Boolean);
    const lista=ativos.filter(f).filter(p=>q.every(w=>p._b.includes(w))).sort((a,b)=>COL.compare(a.nome,b.nome));
    v.querySelector("#cont").textContent=lista.length.toLocaleString("pt-BR")+(lista.length===1?" produto":" produtos");
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>${FE.f==="estoque"&&!FE.q?"Nenhum produto com estoque ainda. Registre uma compra ou use \"Todos os produtos\" para dar entrada manual.":"Nenhum produto encontrado."}</p></div>`;return;}
    const mostra=lista.slice(0,FE.lim);
    const bd=p=>`<span class="badge ${+p.estoque<0?"crit":abaixoMin(p)?"warn":+p.estoque>0?"good":""}">${esc(fmtQtd(p.estoque))} ${esc(p.unidade||"un")}</span>`;
    const mob=`<div class="list only-mob">${mostra.map(p=>`<div class="item" data-p="${esc(p.id)}">${miniFoto(p)||`<span class="avatar">${IC("package")}</span>`}<div class="grow"><div class="t">${esc(p.nome)}</div><div class="d">${esc([meuNum(p),codForn(p),p.localizacao,+p.estoque_minimo>0&&"mínimo "+fmtQtd(p.estoque_minimo)].filter(Boolean).join(" · "))}</div></div>${bd(p)}</div>`).join("")}</div>`;
    const desk=`<div class="tblwrap only-desk"><table class="tbl-click"><thead><tr><th style="width:70px"></th><th>Meu nº</th><th>Cód. fornecedor</th><th>Produto</th><th>Localização</th><th style="text-align:right">Mínimo</th><th style="text-align:right">Estoque</th><th style="text-align:right">Custo</th></tr></thead><tbody>${mostra.map(p=>`<tr data-p="${esc(p.id)}"><td>${miniFoto(p)}</td><td><b>${esc(p.codigo_interno||"—")}</b></td><td><span class="cod">${esc(p.cod_fornecedor||"—")}</span><div class="sub">${esc(p.fornecedor)}</div></td><td><b>${esc(p.nome)}</b></td><td>${esc(p.localizacao||"—")}</td><td style="text-align:right">${+p.estoque_minimo>0?esc(fmtQtd(p.estoque_minimo)):"—"}</td><td style="text-align:right;white-space:nowrap">${bd(p)}</td><td style="text-align:right;white-space:nowrap">${esc(brl(p.preco_custo))}</td></tr>`).join("")}</tbody></table></div>`;
    v.querySelector("#lista").innerHTML=mob+desk+(lista.length>mostra.length?`<div style="margin-top:12px"><button class="btn sec block" id="mais">Mostrar mais (faltam ${(lista.length-mostra.length).toLocaleString("pt-BR")})</button></div>`:"");
    v.querySelectorAll("#lista [data-p]").forEach(e=>e.onclick=()=>movimentarProduto(prodPorId(e.dataset.p),()=>telaEstoque(v)));
    const mais=v.querySelector("#mais");mais&&(mais.onclick=()=>{FE.lim+=100;desenha();});
  };
  v.querySelector("#q").oninput=e=>{FE.q=e.target.value;FE.lim=100;desenha();};
  v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{FE.f=b.dataset.f;FE.lim=100;v.querySelectorAll("#chips .chip").forEach(x=>x.classList.toggle("on",x===b));desenha();});
  const cp=v.querySelector("#copia");
  cp&&(cp.onclick=async()=>{
    const grupos=new Map();
    repor.forEach(p=>{const k=p.fornecedor||"Sem fornecedor";(grupos.get(k)||grupos.set(k,[]).get(k)).push(p);});
    const L=["Lista de reposição - "+nomeEmpresa()+" ("+fmtData(new Date())+")"];
    [...grupos.entries()].sort((a,b)=>COL.compare(a[0],b[0])).forEach(([k,ps])=>{L.push("","*"+k+"*");ps.sort((a,b)=>COL.compare(a.nome,b.nome)).forEach(p=>L.push(`• ${p.nome}${p.cod_fornecedor?" (cód. "+p.cod_fornecedor+")":""} — tem ${fmtQtd(p.estoque)}, mínimo ${fmtQtd(p.estoque_minimo)}, comprar ${fmtQtd(Math.max(1,r3(p.estoque_minimo-p.estoque)))}`));});
    try{await navigator.clipboard.writeText(L.join("\n"));toast("Lista copiada. Cole no WhatsApp do fornecedor.");}
    catch(e){sheet(`<h2>Lista de reposição</h2><p>Copie o texto abaixo:</p><div class="f"><textarea style="min-height:200px">${esc(L.join("\n"))}</textarea></div><div class="actbar"><button class="btn primary" id="x">Fechar</button></div>`,d=>{d.querySelector("#x").onclick=closeSheet;});}
  });
  desenha();
}
async function movimentarProduto(p,depois){
  if(!p)return;
  sheet(`<h2>${esc(p.nome)}</h2>
    <p style="margin-bottom:10px">${esc([meuNum(p),codForn(p),p.fornecedor,p.localizacao].filter(Boolean).join(" · "))}</p>
    <div class="row between" style="margin-bottom:12px"><span>Estoque atual</span><b style="font:600 22px var(--display)" id="mest">${esc(fmtQtd(p.estoque))} ${esc(p.unidade||"un")}</b></div>
    <div class="grid2"><div class="f"><label for="mt">O que aconteceu?</label><select id="mt"><option value="in">Entrada de peças</option><option value="out">Saída de peças</option><option value="set">Contagem (acertar o estoque)</option></select></div>
      <div class="f"><label for="mq" id="mql">Quantidade</label><input id="mq" inputmode="decimal" placeholder="Ex.: 5"></div></div>
    <div class="f"><label for="mo">Motivo (opcional)</label><input id="mo" placeholder="Ex.: contagem de dezembro, peça quebrada, devolução"></div>
    <div id="mm"></div>
    <div class="actbar"><button class="btn primary" id="mok">Registrar</button><button class="btn sec" id="med" type="button">Editar produto</button><button class="btn sec" id="mfc">Fechar</button></div>
    <div class="sec-h"><h2>Últimos movimentos</h2></div><div class="list" id="mh"><div class="item"><span class="sub">Carregando…</span></div></div>`,d=>{
    const msg=t=>{d.querySelector("#mm").innerHTML=t?`<div class="msg err">${esc(t)}</div>`:"";};
    const hist=async()=>{
      const{data,error}=await supa.from("of_estoque_mov").select("*").eq("produto_id",p.id).order("criado_em",{ascending:false}).limit(15);
      const el=d.querySelector("#mh");if(!el)return;
      el.innerHTML=error?`<div class="item"><span class="sub">${esc(erroBanco(error))}</span></div>`:((data||[]).map(m=>`<div class="item" style="min-height:48px"><div class="grow"><div class="t">${esc(ORIGEM_MOV[m.origem]||m.origem)}</div><div class="d">${esc(fmtData(m.criado_em))}${m.obs?" · "+esc(m.obs):""}</div></div><b style="color:${+m.qtd<0?"var(--danger)":"var(--ok-ink)"}">${+m.qtd>0?"+":""}${esc(fmtQtd(m.qtd))}</b></div>`).join("")||'<div class="item"><span class="sub">Nenhum movimento registrado ainda.</span></div>');
    };
    hist();
    d.querySelector("#mt").onchange=e=>{d.querySelector("#mql").textContent=e.target.value==="set"?"Quantidade que tem de verdade":"Quantidade";};
    d.querySelector("#mfc").onclick=closeSheet;
    d.querySelector("#med").onclick=()=>{closeSheet();formProduto(p,depois);};
    d.querySelector("#mok").onclick=async()=>{
      const n=parseMoney(d.querySelector("#mq").value);const tipo=d.querySelector("#mt").value;
      if(n==null||Number.isNaN(n))return msg("Digite a quantidade, usando apenas números.");
      if(tipo!=="set"&&!(n>0))return msg("A quantidade precisa ser maior que zero.");
      const delta=tipo==="in"?n:tipo==="out"?-n:r3(n-(+p.estoque||0));
      if(!delta)return msg("O estoque já está com essa quantidade.");
      const mot=d.querySelector("#mo").value.trim();
      const b=d.querySelector("#mok");b.disabled=true;b.textContent="Salvando…";
      const err=await movEstoque([{produto_id:p.id,qtd:delta,custo_unit:null,origem:"ajuste",obs:(tipo==="in"?"Entrada manual":tipo==="out"?"Saída manual":"Contagem")+(mot?": "+mot:"")}]);
      if(err){msg(erroBanco(err));b.disabled=false;b.textContent="Registrar";return;}
      toast("Estoque atualizado: "+fmtQtd(p.estoque)+" "+(p.unidade||"un"));
      closeSheet();depois&&depois();
    };
  });
}

/* ---------- fornecedores ---------- */
let FF={q:""};
function telaFornecedores(v){
  if(semTabelasEstoque(v))return;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Cadastro</p><h1>Fornecedores</h1></div><div class="actbar"><button class="btn primary" id="novo">${IC("plus","sm")} Novo fornecedor</button></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar fornecedor, contato ou cidade" value="${esc(FF.q)}" aria-label="Buscar fornecedores"></div><p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const nProd=f=>S.produtos.filter(p=>p.fornecedor===f.nome).length;
  const desenha=()=>{
    const q=semAcento(FF.q).trim().split(/\s+/).filter(Boolean);
    const lista=S.fornecedores.filter(f=>q.every(w=>semAcento([f.nome,f.contato,f.cidade,f.doc].join(" ")).includes(w))).sort((a,b)=>COL.compare(a.nome,b.nome));
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" fornecedor":" fornecedores");
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.fornecedores.length?"Nenhum fornecedor encontrado.":"Nenhum fornecedor cadastrado ainda."}</p></div>`;return;}
    v.querySelector("#lista").innerHTML=`<div class="list">${lista.map(f=>`<div class="item" data-f="${esc(f.id)}"><span class="avatar">${esc((f.nome[0]||"?").toUpperCase())}</span><div class="grow"><div class="t">${esc(f.nome)}${f.ativo?"":" (inativo)"}</div><div class="d">${esc([f.contato,fmtTel(f.whatsapp||f.tel),f.cidade].filter(Boolean).join(" · ")||"Sem contato cadastrado")}</div></div><span class="badge azul">${nProd(f).toLocaleString("pt-BR")} produtos</span>${IC("chevron-right","sm")}</div>`).join("")}</div>`;
    v.querySelectorAll("#lista [data-f]").forEach(e=>e.onclick=()=>formFornecedor(fornPorId(e.dataset.f),desenha));
  };
  v.querySelector("#q").oninput=e=>{FF.q=e.target.value;desenha();};
  v.querySelector("#novo").onclick=()=>formFornecedor(null,desenha);
  desenha();
}
function formFornecedor(f,depois,aoSalvar,pre){
  const o=f||Object.assign({nome:"",doc:"",contato:"",tel:"",whatsapp:"",email:"",cidade:"",obs:"",ativo:true},pre||{});
  const campo=(id,rot,k,extra)=>`<div class="f"><label for="${id}">${rot}</label><input id="${id}" value="${esc(o[k]||"")}" ${extra||""}></div>`;
  sheet(`<h2>${f?"Editar fornecedor":"Novo fornecedor"}</h2>
    ${campo("fn","Nome do fornecedor","nome",'placeholder="Ex.: Super Soldas"')}
    <div class="grid2">${campo("fd","CNPJ ou CPF","doc",'inputmode="numeric"')}${campo("fc","Cidade","cidade")}</div>
    ${btnBuscaCnpj("frf","frfmsg","Com o CNPJ, preenche nome, cidade e contato.")}
    ${campo("fct","Pessoa de contato (vendedor)","contato")}
    <div class="grid2">${campo("fw","WhatsApp","whatsapp",'inputmode="tel"')}${campo("ft","Telefone","tel",'inputmode="tel"')}</div>
    ${campo("fe","E-mail","email",'type="email"')}
    <div class="f"><label for="fo">Observações</label><textarea id="fo" placeholder="Prazo de entrega, condições de pagamento, frete…">${esc(o.obs||"")}</textarea></div>
    <label class="chk"><input type="checkbox" id="fa" ${o.ativo!==false?"checked":""}> Fornecedor ativo</label>
    <div id="fm"></div>
    <div class="actbar" style="margin-top:8px"><button class="btn primary" id="fs">Salvar</button>${f&&hrefWpp(o.whatsapp||o.tel)?`<a class="btn sec" target="_blank" rel="noopener" href="${hrefWpp(o.whatsapp||o.tel)}">${IC("message-circle","sm")} WhatsApp</a>`:""}${f?'<button class="btn danger" id="fx">Excluir</button>':""}<button class="btn sec" id="fcn">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#fm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#fcn").onclick=closeSheet;
    ligaBuscaCnpj(d,"#fd","#frf","#frfmsg",(r,set)=>set("#fn",r.fantasia||r.razao)+set("#fc",r.cidade)+set("#fw",r.celular)+set("#ft",r.tel)+set("#fe",r.email));
    d.querySelector("#fs").onclick=async()=>{
      const g=id=>d.querySelector(id).value.trim();
      if(!g("#fn"))return msg("Digite o nome do fornecedor.");
      const doc=dig(g("#fd"));if(doc&&doc.length!==11&&doc.length!==14)return msg("O CNPJ tem 14 números e o CPF tem 11. Confira o que foi digitado.");
      const obj={nome:g("#fn"),doc,cidade:g("#fc"),contato:g("#fct"),whatsapp:fmtTel(g("#fw")),tel:fmtTel(g("#ft")),email:g("#fe"),obs:g("#fo"),ativo:d.querySelector("#fa").checked};
      const b=d.querySelector("#fs");b.disabled=true;b.textContent="Salvando…";
      const{data,error}=await(f?supa.from("of_fornecedores").update(obj).eq("id",f.id).select().single():supa.from("of_fornecedores").insert(obj).select().single());
      if(error){msg(erroBanco(error));b.disabled=false;b.textContent="Salvar";return;}
      if(f&&f.nome!==obj.nome){   // mantém os produtos ligados ao fornecedor com o nome novo
        const r=await supa.from("of_produtos").update({fornecedor:obj.nome}).eq("fornecedor",f.nome);
        if(!r.error)S.produtos.forEach(p=>{if(p.fornecedor===f.nome){p.fornecedor=obj.nome;indexaProd(p);}});
      }
      if(f)Object.assign(f,data);else S.fornecedores.push(data);
      closeSheet();toast("Fornecedor salvo.");depois&&depois();aoSalvar&&aoSalvar(data);
    };
    f&&(d.querySelector("#fx").onclick=()=>confirma("Excluir fornecedor?","As compras e os produtos dele continuam guardados, só o cadastro do fornecedor é apagado. Se preferir apenas esconder, desmarque \"Fornecedor ativo\".","Excluir",async()=>{
      const{error}=await supa.from("of_fornecedores").delete().eq("id",f.id);
      if(error)return toast(erroBanco(error));
      S.fornecedores=S.fornecedores.filter(z=>z.id!==f.id);toast("Fornecedor excluído.");depois&&depois();
    }));
  });
}

/* ---------- compras ---------- */
let FCP={q:""};
function telaCompras(v){
  if(semTabelasEstoque(v))return;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Compras</h1></div><div class="actbar"><a class="btn primary" href="#/compras/novo">${IC("plus","sm")} Registrar compra</a></div></div>
    <p class="lead">Cada compra registrada dá entrada das peças no estoque e atualiza o preço de custo dos produtos.</p>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar fornecedor, número ou nota fiscal" value="${esc(FCP.q)}" aria-label="Buscar compras"></div><p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FCP.q).trim().split(/\s+/).filter(Boolean);
    const lista=S.compras.filter(c=>q.every(w=>semAcento([c.fornecedor_nome,c.numero,c.nf].join(" ")).includes(w))).sort((a,b)=>b.numero-a.numero);
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" compra":" compras");
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.compras.length?"Nenhuma compra encontrada.":"Nenhuma compra registrada ainda. Quando chegar mercadoria do fornecedor, registre aqui para dar entrada no estoque."}</p>${S.compras.length?"":'<a class="btn primary" href="#/compras/novo">Registrar compra</a>'}</div>`;return;}
    const mostra=lista.slice(0,200);
    v.querySelector("#lista").innerHTML=`<div class="list">${mostra.map(c=>`<a class="item" href="#/compras/${esc(c.id)}"><span class="avatar">${IC("truck")}</span><div class="grow"><div class="t">Compra ${esc(fmtNumOS(c.numero))} · ${esc(c.fornecedor_nome||"Sem fornecedor")}</div><div class="d">${esc(dataBR(c.data))}${c.nf?" · NF "+esc(c.nf):""}</div></div>${c.pago?"":'<span class="badge warn">A pagar</span>'}<b style="white-space:nowrap">${esc(brl(c.total))}</b></a>`).join("")}</div>`+(lista.length>200?`<p class="lead" style="margin-top:10px">Mostrando 200 de ${lista.length}. Use a busca.</p>`:"");
  };
  v.querySelector("#q").oninput=e=>{FCP.q=e.target.value;desenha();};
  desenha();
}
async function telaCompra(v,arg){
  if(semTabelasEstoque(v))return;
  const[idRaw]=String(arg).split("?");
  if(idRaw==="novo")return novaCompra(v);
  const c=S.compras.find(z=>z.id===idRaw);
  if(!c){v.innerHTML=`<div class="empty"><p>Compra não encontrada.</p><a class="btn sec" href="#/compras">Voltar</a></div>`;return;}
  v.innerHTML=`<p class="lead">Carregando…</p>`;
  const{data,error}=await supa.from("of_compras_itens").select("*").eq("compra_id",c.id).order("ordem");
  if(location.hash.indexOf(idRaw)<0)return;
  if(error){v.innerHTML=`<div class="msg err">${esc(erroBanco(error))}</div><a class="btn sec" href="#/compras">Voltar</a>`;return;}
  const its=data||[];
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/compras" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px">Compra</p><h1>Compra ${esc(fmtNumOS(c.numero))}</h1></div></div></div>
    <div class="formgrid"><div class="card"><h2>Dados</h2><p style="margin:0 0 6px"><b>Fornecedor:</b> ${esc(c.fornecedor_nome||"—")}</p><p style="margin:0 0 6px"><b>Data:</b> ${esc(dataBR(c.data))}${c.nf?" · <b>NF:</b> "+esc(c.nf):""}</p><p style="margin:0 0 6px"><b>Pagamento:</b> ${esc(c.forma_pgto||"—")} · ${c.pago?"pago"+(c.pago_em?" em "+esc(dataBR(c.pago_em)):""):"a pagar"+(c.vencimento?" até "+esc(dataBR(c.vencimento)):"")}</p>${c.obs?`<p style="margin:0;white-space:pre-line;overflow-wrap:anywhere">${esc(c.obs)}</p>`:""}
        <div class="actbar" style="margin-top:12px">${c.pago?"":'<button class="btn primary" id="paga">Marcar como paga</button>'}<button class="btn sec" id="alt">${rotAlterar(c)}</button><button class="btn danger" id="exc">Excluir compra</button></div></div>
      <div class="card span2"><h2>Itens</h2><div class="tblwrap"><table><thead><tr><th>Descrição</th><th style="text-align:right">Qtd</th><th style="text-align:right">Custo un.</th><th style="text-align:right">Subtotal</th></tr></thead><tbody>${its.map(i=>`<tr><td>${esc(i.descricao)}</td><td style="text-align:right">${esc(fmtQtd(i.qtd))}</td><td style="text-align:right">${esc(money(i.custo_unit))}</td><td style="text-align:right">${esc(money(r2(i.qtd*i.custo_unit)))}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="3" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>${esc(brl(c.total))}</b></td></tr></tfoot></table></div></div></div>`;
  v.querySelector("#alt").onclick=()=>alterarData(c,()=>telaCompra(v,arg));
  const pg=v.querySelector("#paga");
  pg&&(pg.onclick=async()=>{const{data:d2,error:e2}=await supa.from("of_compras").update({pago:true,pago_em:hojeISO()}).eq("id",c.id).select().single();if(e2)return toast(erroBanco(e2));Object.assign(c,d2);toast("Compra marcada como paga.");telaCompra(v,arg);});
  v.querySelector("#exc").onclick=()=>confirma("Excluir esta compra?","As peças dela saem do estoque (ficará registrado um estorno no histórico) e a compra é apagada. Isso não pode ser desfeito.","Excluir",async()=>{
    const rows=its.filter(i=>i.produto_id&&prodPorId(i.produto_id)).map(i=>({produto_id:i.produto_id,qtd:-(+i.qtd),origem:"compra",ref_id:c.id,obs:"Estorno - compra "+fmtNumOS(c.numero)+" excluída"}));
    const err=await movEstoque(rows);if(err)return toast(erroBanco(err));
    const{error:e3}=await supa.from("of_compras").delete().eq("id",c.id);
    if(e3)return toast(erroBanco(e3));
    S.compras=S.compras.filter(z=>z.id!==c.id);toast("Compra excluída e estoque ajustado.");location.hash="#/compras";
  });
}
/* ---------- importar a compra pelo XML da nota (NF-e) ---------- */
function lerNFe(texto){
  const x=new DOMParser().parseFromString(texto,"application/xml");
  if(x.getElementsByTagName("parsererror").length)throw new Error("Não consegui ler o arquivo. Escolha o XML da nota.");
  const filhos=(el,n)=>el?[...el.children].filter(c=>c.localName===n):[];
  const um=(el,caminho)=>caminho.split("/").reduce((e,n)=>filhos(e,n)[0],el);
  const tx=(el,c)=>{const e=um(el,c);return e?e.textContent.trim():"";};
  const num=(el,c)=>parseFloat(tx(el,c))||0;
  const inf=x.getElementsByTagNameNS("*","infNFe")[0];
  if(!inf)throw new Error("Este arquivo não é o XML de uma nota fiscal de produtos (NF-e).");
  const itens=filhos(inf,"det").map(d=>{
    const p=um(d,"prod"),imp=um(d,"imposto"),icms=um(imp,"ICMS"),g=icms&&icms.children[0],qtd=num(p,"qCom");
    /* custo de verdade: produto menos desconto, mais frete, seguro, outras despesas, IPI e ICMS-ST */
    const total=num(p,"vProd")-num(p,"vDesc")+num(p,"vFrete")+num(p,"vSeg")+num(p,"vOutro")+num(imp,"IPI/IPITrib/vIPI")+(g?num(g,"vICMSST")+num(g,"vFCPST"):0);
    return{cod:tx(p,"cProd"),nome:tx(p,"xProd"),ncm:dig(tx(p,"NCM")),un:tx(p,"uCom"),qtd:r3(qtd),custo:qtd>0?r2(total/qtd):0};
  }).filter(i=>i.qtd>0&&i.nome);
  if(!itens.length)throw new Error("A nota não tem itens.");
  return{itens,
    emit:{cnpj:dig(tx(inf,"emit/CNPJ")||tx(inf,"emit/CPF")),nome:tx(inf,"emit/xNome"),fantasia:tx(inf,"emit/xFant")},
    dest:dig(tx(inf,"dest/CNPJ")||tx(inf,"dest/CPF")),numero:tx(inf,"ide/nNF"),data:(tx(inf,"ide/dhEmi")||tx(inf,"ide/dEmi")).slice(0,10),
    chave:dig(inf.getAttribute("Id")),total:num(inf,"total/ICMSTot/vNF"),tpag:tx(inf,"pag/detPag/tPag"),
    parcelas:filhos(um(inf,"cobr"),"dup").map(d=>({venc:tx(d,"dVenc"),valor:num(d,"vDup")})).filter(d=>d.venc).sort((a,b)=>a.venc<b.venc?-1:1)};
}
const soLetras=s=>semAcento(s).replace(/[^a-z0-9]/g,"");
const codNorm=s=>String(s||"").trim().toUpperCase().replace(/^0+(?=.)/,"");
/* o fornecedor é reconhecido pelo CNPJ; na primeira vez, pelo nome parecido */
function fornecedorDaNota(e){
  const porCnpj=S.fornecedores.find(f=>e.cnpj&&dig(f.doc)===e.cnpj);
  if(porCnpj)return porCnpj.nome;
  const alvo=soLetras(e.nome+" "+e.fantasia);
  const nomes=[...S.fornecedores.map(f=>f.nome),...S.produtos.map(p=>p.fornecedor)];
  const parecido=nomes.filter(n=>soLetras(n).length>=4&&alvo.includes(soLetras(n))).sort((a,b)=>b.length-a.length)[0];
  return parecido||e.fantasia||e.nome;
}
/* o código só vale dentro do mesmo fornecedor: fornecedores diferentes podem repetir códigos */
function produtoDaNota(item,forn){
  const meus=S.produtos.filter(p=>soLetras(p.fornecedor)===soLetras(forn));
  return meus.find(p=>item.cod&&p.cod_fornecedor&&codNorm(p.cod_fornecedor)===codNorm(item.cod))||meus.find(p=>soLetras(p.nome)===soLetras(item.nome))||null;
}
const unidadeNota=u=>{const t=soLetras(u);return /^(pct|pac)/.test(t)?"pct":/^(cx|caixa)/.test(t)?"cx":/^kg/.test(t)?"kg":/^(l|lt|litro)$/.test(t)?"L":/^(m|mt|metro)$/.test(t)?"m":t==="par"?"par":/^(kit|jg|cj)/.test(t)?"kit":"un";};

function novaCompra(v){
  const itens=[];let salvando=false,nota=null;
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/compras" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px">Compras</p><h1>Registrar compra</h1></div></div><div class="actbar"><button class="btn primary" id="salvar2" type="button">Salvar compra</button></div></div>
    <div id="msg"></div>
    <div class="card" style="margin-bottom:12px"><h2>Tem o arquivo XML da nota?</h2><p style="margin:0 0 10px">Importe e o app preenche fornecedor, número, itens, custos e vencimento. O fornecedor costuma mandar o XML por e-mail, junto com o PDF.</p>
      <button class="btn sec" type="button" id="xmlbt">${IC("file-text","sm")} Importar XML da nota</button><input type="file" id="xmlarq" accept=".xml,text/xml,application/xml" hidden><div id="xmlinfo"></div></div>
    <div class="formgrid">
      <div class="card"><h2>Fornecedor e nota</h2>
        <div class="f"><label for="c_forn">Fornecedor</label><input id="c_forn" list="c_fl" placeholder="Escolha ou digite um novo" autocomplete="off"><datalist id="c_fl">${S.fornecedores.filter(f=>f.ativo).map(f=>`<option value="${esc(f.nome)}">`).join("")}</datalist><span class="hint">Se digitar um nome novo, o fornecedor é cadastrado automaticamente.</span></div>
        <div class="grid2"><div class="f"><label for="c_data">Data da compra</label><input id="c_data" type="date" value="${hojeISO()}"></div><div class="f"><label for="c_nf">Nº da nota fiscal</label><input id="c_nf"></div></div>
      </div>
      <div class="card"><h2>Pagamento</h2>
        <div class="f"><label for="c_forma">Forma de pagamento</label><select id="c_forma"><option value="">—</option>${FORMAS_PGTO.map(f=>`<option>${esc(f)}</option>`).join("")}</select></div>
        <label class="chk"><input type="checkbox" id="c_pago" checked> Já foi paga</label>
        ${campoVenc("c_venc","")}
        <div class="f" style="margin-top:8px"><label for="c_obs">Observações</label><textarea id="c_obs"></textarea></div>
      </div>
      <div class="card span2"><h2>Produtos comprados</h2><div id="ed"></div><div id="tot"></div></div>
    </div>
    <div class="actbar" style="margin-top:16px"><button class="btn primary" id="salvar" type="button">Salvar compra e dar entrada no estoque</button><a class="btn sec" href="#/compras">Cancelar</a></div>`;
  const q=s=>v.querySelector(s);
  const msg=t=>{q("#msg").innerHTML=t?`<div class="msg err">${esc(t)}</div>`:"";if(t)window.scrollTo(0,0);};
  const tot=()=>{q("#tot").innerHTML=`<div class="totbox"><div class="row between tt"><span>Total da compra</span><b>${esc(brl(totalItens(itens)))}</b></div></div>`;};
  /* linha de situação embaixo de cada item que veio do XML */
  const info=(i,n)=>{
    if(!i.nota)return "";
    const p=i.produto_id&&prodPorId(i.produto_id),bt=(a,t)=>`<button type="button" class="linkbt" data-x="${a}" data-i="${n}">${t}</button>`;
    const naNota=[i.nota.cod&&"cód. "+i.nota.cod,i.nota.un&&"unidade "+i.nota.un].filter(Boolean).join(", ");
    return `<div class="itinfo ${p?"ok":i.novo?"novo":""}">${naNota?`<span class="nanota">Na nota: ${esc(naNota)}</span>`:""}${p?`✓ Produto seu: ${esc([meuNum(p),p.nome].filter(Boolean).join(" · "))} ${bt("escolher","Trocar")}`:i.novo?`Produto novo: será cadastrado ao salvar ${bt("escolher","Já tenho este")} ${bt("sem","Não cadastrar")}`:`Sem controle de estoque ${bt("escolher","Já tenho este")} ${bt("novo","Cadastrar")}`}</div>`;
  };
  const ligaInfo=(el,redesenha)=>el.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>{
    const i=itens[+b.dataset.i];
    if(b.dataset.x==="escolher")return buscaProdutoSheet("preco_custo",p=>{i.produto_id=p.id;i.novo=false;i.manual=true;i.descricao=p.nome+codItem(p,"preco_custo");closeSheet();redesenha();},i.nota.nome);
    i.produto_id=null;i.novo=b.dataset.x==="novo";i.manual=true;i.descricao=i.nota.nome;redesenha();
  });
  const editor=editorItens(q("#ed"),itens,{rotulo:"Custo un. (R$)",campo:"preco_custo",avulso:false,onChange:tot,info,depois:ligaInfo});
  ligaVenc(v,"#c_forma","#c_pago","#c_venc",()=>q("#c_data").value);
  /* procura cada item da nota entre os produtos do fornecedor escolhido (não mexe no que você já ajustou) */
  const casar=()=>{
    const forn=q("#c_forn").value.trim();
    itens.filter(i=>i.nota&&!i.manual).forEach(i=>{const p=produtoDaNota(i.nota,forn);if(p)i.descricao=p.nome+codItem(p,"preco_custo");else if(i.produto_id)i.descricao=i.nota.nome;i.produto_id=p?p.id:null;i.novo=!p;});
    editor.redesenha();
  };
  q("#c_forn").addEventListener("change",()=>{if(nota)casar();});
  const preenche=n=>{
    const ja=S.compras.find(c=>n.chave&&String(c.obs||"").includes(n.chave));
    if(ja)return msg("Esta nota já foi lançada na compra "+fmtNumOS(ja.numero)+".");
    nota=n;
    q("#c_forn").value=fornecedorDaNota(n.emit);
    q("#c_data").value=n.data||hojeISO();q("#c_nf").value=n.numero;
    const aPagar=n.parcelas.length>0||["05","14","15"].includes(n.tpag);
    const forma=aPagar?"Boleto / a prazo":({"01":"Dinheiro","03":"Cartão de crédito","04":"Cartão de débito","17":"Pix","20":"Pix"})[n.tpag]||"";
    q("#c_forma").value=forma;q("#c_pago").checked=!aPagar;q("#c_pago").dispatchEvent(new Event("change"));
    q("#c_venc").value=n.parcelas[0]?n.parcelas[0].venc:"";
    q("#c_obs").value=[n.chave&&"Chave NF-e: "+n.chave,n.parcelas.length>1&&"Parcelas: "+n.parcelas.map(p=>dataBR(p.venc)+" "+brl(p.valor)).join("; ")].filter(Boolean).join("\n");
    for(let k=itens.length-1;k>=0;k--)if(itens[k].nota)itens.splice(k,1);
    n.itens.forEach(i=>itens.push({id:novoId(),produto_id:null,descricao:i.nome,qtd:i.qtd,preco_unit:i.custo,nota:i}));
    casar();
    const novos=itens.filter(i=>i.nota&&i.novo).length,dif=r2(totalItens(itens.filter(i=>i.nota))-n.total);
    const folga=Math.max(0.05,n.itens.reduce((s,i)=>s+i.qtd*0.005,0));
    const meus=(S.cnpjOk?S.meis.map(m=>m.cnpj):[dig((S.empresa||{}).cnpj)]).filter(Boolean);
    q("#xmlinfo").innerHTML=`<div class="msg info" style="margin:12px 0 0">Nota ${esc(n.numero)} de ${esc(n.emit.nome)}: ${n.itens.length} item(ns), ${n.itens.length-novos} já cadastrado(s) e ${novos} novo(s). Confira e toque em <b>Salvar compra</b>.<br>Se o fornecedor já existe com outro nome, escolha-o no campo Fornecedor: os produtos são procurados de novo.</div>`
      +(n.total&&Math.abs(dif)>folga?`<div class="msg warn" style="margin:8px 0 0">A soma dos itens (${esc(brl(totalItens(itens.filter(i=>i.nota))))}) é diferente do total da nota (${esc(brl(n.total))}). Confira os custos.</div>`:"")
      +(meus.length&&n.dest&&!meus.includes(n.dest)?`<div class="msg warn" style="margin:8px 0 0">Esta nota não foi emitida para o CNPJ da oficina.</div>`:"")
      +(n.parcelas.length>1?`<div class="msg warn" style="margin:8px 0 0">A nota tem ${n.parcelas.length} parcelas. O Financeiro guarda uma data só (a primeira); as outras ficaram anotadas em Observações.</div>`:"");
  };
  q("#xmlbt").onclick=()=>q("#xmlarq").click();
  q("#xmlarq").onchange=async e=>{
    const arq=e.target.files[0];e.target.value="";if(!arq)return;
    msg("");
    if(S.produtosErro)return msg(S.produtosErro);
    if(arq.size>3e6)return msg("Arquivo grande demais para ser o XML de uma nota.");
    try{preenche(lerNFe(await arq.text()));}catch(err){msg(err.message);}
  };
  const salvar=async()=>{
    if(salvando)return;msg("");
    const nome=q("#c_forn").value.trim();
    const e0=validaItens(itens,"custo");if(e0)return msg(e0);
    const pago=q("#c_pago").checked;const venc=q("#c_venc").value||null;
    salvando=true;["#salvar","#salvar2"].forEach(s=>q(s).disabled=true);
    let compra=null;
    try{
      let forn=nome?S.fornecedores.find(f=>semAcento(f.nome)===semAcento(nome)):null;
      const cnpjNota=nota?nota.emit.cnpj:"";
      if(nome&&!forn){const r=await supa.from("of_fornecedores").insert(cnpjNota?{nome,doc:cnpjNota}:{nome}).select().single();if(r.error)throw r.error;forn=r.data;S.fornecedores.push(forn);}
      else if(forn&&cnpjNota&&!dig(forn.doc)){const r=await supa.from("of_fornecedores").update({doc:cnpjNota}).eq("id",forn.id);if(!r.error)forn.doc=cnpjNota;}
      /* cadastra os produtos novos que vieram na nota */
      const nomeForn=forn?forn.nome:"";
      for(const i of itens){
        if(i.produto_id||!i.novo)continue;
        let p=produtoDaNota(i.nota,nomeForn);
        if(!p){
          const r=await supa.from("of_produtos").insert({nome:String(i.descricao).trim()||i.nota.nome,fornecedor:nomeForn,cod_fornecedor:i.nota.cod||null,unidade:unidadeNota(i.nota.un),preco_custo:i.preco_unit,...(S.fiscalErro?{}:{ncm:i.nota.ncm.length===8?i.nota.ncm:""})}).select().single();
          if(r.error)throw r.error;
          p=indexaProd(r.data);S.produtos.push(p);
        }
        i.produto_id=p.id;i.novo=false;
      }
      const total=totalItens(itens);
      const r1=await supa.from("of_compras").insert({fornecedor_id:forn?forn.id:null,fornecedor_nome:forn?forn.nome:"",data:q("#c_data").value||hojeISO(),nf:q("#c_nf").value.trim(),total,forma_pgto:q("#c_forma").value,pago,vencimento:pago?null:venc,obs:q("#c_obs").value.trim()}).select().single();
      if(r1.error)throw r1.error;
      compra=r1.data;
      const rows=itens.map((i,n)=>({id:i.id,compra_id:compra.id,produto_id:i.produto_id||null,descricao:String(i.descricao).trim(),qtd:i.qtd,custo_unit:i.preco_unit,ordem:n}));
      const r2_=await supa.from("of_compras_itens").insert(rows);if(r2_.error)throw r2_.error;
      const err=await movEstoque(itens.filter(i=>i.produto_id).map(i=>({produto_id:i.produto_id,qtd:+i.qtd,custo_unit:i.preco_unit,origem:"compra",ref_id:compra.id,obs:"Compra "+fmtNumOS(compra.numero)+(forn?" - "+forn.nome:"")})));
      if(err)throw err;
      // o custo mais recente passa a ser o custo do produto
      for(const i of itens){const p=i.produto_id&&prodPorId(i.produto_id);if(p&&i.preco_unit>0&&+p.preco_custo!==+i.preco_unit){const r=await supa.from("of_produtos").update({preco_custo:i.preco_unit}).eq("id",p.id);if(!r.error)p.preco_custo=i.preco_unit;}}
      S.compras.push(compra);
      toast("Compra registrada e estoque atualizado.");location.hash="#/compras/"+compra.id;
    }catch(e){
      if(compra)await supa.from("of_compras").delete().eq("id",compra.id);   // desfaz para não ficar compra pela metade
      msg(erroBanco(e));
    }finally{salvando=false;["#salvar","#salvar2"].forEach(s=>{const b=q(s);if(b)b.disabled=false;});}
  };
  q("#salvar").onclick=q("#salvar2").onclick=salvar;
  tot();
}

/* ---------- vendas no balcão ---------- */
let FV2={q:""};
function telaVendas(v){
  if(semTabelasEstoque(v))return;
  const hoje=hojeISO();
  const doDia=S.vendas.filter(x=>x.status==="concluida"&&x.data===hoje);
  const aReceber=S.vendas.filter(x=>x.status==="concluida"&&!x.pago);
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Balcão (vendas)</h1></div><div class="actbar"><a class="btn primary" href="#/vendas/novo">${IC("plus","sm")} Nova venda</a></div></div>
    <div class="kpis4" style="grid-template-columns:repeat(2,1fr)"><div class="kpi"><b>${esc(brl(doDia.reduce((s,x)=>s+(+x.total),0)))}</b><span>Vendido hoje (${doDia.length} ${doDia.length===1?"venda":"vendas"})</span></div><div class="kpi"><b>${esc(brl(aReceber.reduce((s,x)=>s+(+x.total),0)))}</b><span>A receber (${aReceber.length})</span></div></div>
    <div class="search">${IC("search")}<input id="q" type="search" placeholder="Buscar número ou cliente" value="${esc(FV2.q)}" aria-label="Buscar vendas"></div><p class="lead" id="cont" style="margin-bottom:10px"></p><div id="lista"></div>`;
  const desenha=()=>{
    const q=semAcento(FV2.q).trim().split(/\s+/).filter(Boolean);
    const lista=S.vendas.filter(x=>q.every(w=>semAcento([x.cliente_nome,x.numero].join(" ")).includes(w))).sort((a,b)=>b.numero-a.numero);
    v.querySelector("#cont").textContent=lista.length+(lista.length===1?" venda":" vendas");
    if(!lista.length){v.querySelector("#lista").innerHTML=`<div class="empty"><p>${S.vendas.length?"Nenhuma venda encontrada.":"Nenhuma venda registrada. Use para vender produtos prontos no balcão, sem ordem de serviço."}</p>${S.vendas.length?"":'<a class="btn primary" href="#/vendas/novo">Nova venda</a>'}</div>`;return;}
    const mostra=lista.slice(0,200);
    v.querySelector("#lista").innerHTML=`<div class="list">${mostra.map(x=>`<a class="item" href="#/vendas/${esc(x.id)}"><span class="avatar">${IC("shopping-cart")}</span><div class="grow"><div class="t">Venda ${esc(fmtNumOS(x.numero))} · ${esc(x.cliente_nome||"Cliente do balcão")}</div><div class="d">${esc(dataBR(x.data))}${x.forma_pgto?" · "+esc(x.forma_pgto):""}${temDois()?" · "+esc(nomeMei(meiDe(x))):""}</div></div>${x.status==="cancelada"?'<span class="badge crit">Cancelada</span>':x.pago?"":'<span class="badge warn">A receber</span>'}<b style="white-space:nowrap${x.status==="cancelada"?";text-decoration:line-through":""}">${esc(brl(x.total))}</b></a>`).join("")}</div>`+(lista.length>200?`<p class="lead" style="margin-top:10px">Mostrando 200 de ${lista.length}. Use a busca.</p>`:"");
  };
  v.querySelector("#q").oninput=e=>{FV2.q=e.target.value;desenha();};
  desenha();
}
function docVenda(x,its,c){
  const e=S.empresa||{},d=dadosEmp(meiDe(x));
  const sub=totalItens(its.map(i=>({qtd:i.qtd,preco_unit:i.preco_unit})));
  return `<div class="pdoc"><div class="ph1">${logoDoc()}<div class="pinfo"><div class="emp">${esc(d.nome)}</div>${d.razao?`<div>${esc(d.razao)}</div>`:""}<div>${esc([d.doc,d.fone].filter(Boolean).join(" · "))}</div>${temDois()&&d.end?`<div>${esc(d.end)}</div>`:""}</div><div class="num"><div class="t">RECIBO DE VENDA</div><div class="n">${esc(fmtNumOS(x.numero))}</div><div>Data: ${esc(dataBR(x.data))}</div></div></div>
    <div class="bx"><b>Cliente:</b> ${esc(x.cliente_nome||"Cliente do balcão")}${c&&c.doc?` · ${esc(fmtDoc(c.doc))}`:""}</div>
    <table class="pt"><thead><tr><th>Descrição</th><th style="width:60px;text-align:right">Qtd</th><th style="width:90px;text-align:right">Unitário</th><th style="width:100px;text-align:right">Total</th></tr></thead><tbody>${its.map(i=>`<tr><td>${esc(i.descricao)}</td><td style="text-align:right">${esc(fmtQtd(i.qtd))}</td><td style="text-align:right">${esc(money(i.preco_unit))}</td><td style="text-align:right">${esc(money(r2(i.qtd*i.preco_unit)))}</td></tr>`).join("")}</tbody><tfoot>${+x.desconto>0?`<tr><td colspan="3" style="text-align:right">Subtotal</td><td style="text-align:right">${esc(money(sub))}</td></tr><tr><td colspan="3" style="text-align:right">Desconto</td><td style="text-align:right">-${esc(money(x.desconto))}</td></tr>`:""}<tr class="tt"><td colspan="3" style="text-align:right">TOTAL</td><td style="text-align:right">R$ ${esc(money(x.total))}</td></tr></tfoot></table>
    <div class="bx sm"><b>Pagamento:</b> ${esc(x.forma_pgto||"—")} · ${x.pago?"pago":"a receber"+esc(txtVenc(x))}</div>${e.rodape?`<div class="rod">${esc(e.rodape)}</div>`:""}</div>`;
}
async function telaVenda(v,arg){
  if(semTabelasEstoque(v))return;
  const[idRaw]=String(arg).split("?");
  if(idRaw==="novo")return novaVenda(v);
  const x=S.vendas.find(z=>z.id===idRaw);
  if(!x){v.innerHTML=`<div class="empty"><p>Venda não encontrada.</p><a class="btn sec" href="#/vendas">Voltar</a></div>`;return;}
  v.innerHTML=`<p class="lead">Carregando…</p>`;
  const{data,error}=await supa.from("of_vendas_itens").select("*").eq("venda_id",x.id).order("ordem");
  if(location.hash.indexOf(idRaw)<0)return;
  if(error){v.innerHTML=`<div class="msg err">${esc(erroBanco(error))}</div><a class="btn sec" href="#/vendas">Voltar</a>`;return;}
  const its=(data||[]).map(i=>({...i,qtd:+i.qtd,preco_unit:+i.preco_unit}));
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/vendas" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px">Balcão</p><h1>Venda ${esc(fmtNumOS(x.numero))}</h1></div></div><div class="actbar"><button class="btn sec" id="imp">${IC("printer","sm")} Imprimir recibo</button>${x.status==="concluida"?`<button class="btn sec" id="dnf">${IC("file-text","sm")} Dados para a nota</button>`:""}</div></div>
    ${x.status==="cancelada"?'<div class="msg err">Venda cancelada. As peças voltaram para o estoque.</div>':""}
    <div class="formgrid"><div class="card"><h2>Dados</h2><p style="margin:0 0 6px"><b>Cliente:</b> ${esc(x.cliente_nome||"Cliente do balcão")}</p><p style="margin:0 0 6px"><b>Data:</b> ${esc(dataBR(x.data))}</p><p style="margin:0 0 6px"><b>Pagamento:</b> ${esc(x.forma_pgto||"—")} · ${x.pago?"pago":"a receber"+esc(txtVenc(x))}</p>${temDois()?`<p style="margin:0 0 6px"><b>CNPJ:</b> ${esc(nomeMei(meiDe(x)))}${x.status!=="concluida"?"":x.mei_id&&temNota(x,"venda")?'<br><span class="sub">Já tem nota por este CNPJ. Para trocar, marque antes que a nota não foi emitida.</span>':` <button class="btn sec sm" id="tmei" type="button">${x.mei_id?"Trocar":"Escolher"}</button>`}</p>`:""}${x.obs?`<p style="margin:0">${esc(x.obs)}</p>`:""}
        <div class="actbar" style="margin-top:12px">${x.status==="concluida"&&!x.pago?'<button class="btn primary" id="recebi">Marcar como recebida</button>':""}${x.status==="concluida"&&!x.pago&&S.vencOk?`<button class="btn sec" id="venc">${x.vencimento?"Alterar vencimento":"Informar vencimento"}</button>`:""}${x.status==="concluida"?'<button class="btn danger" id="canc">Cancelar venda</button>':""}</div>
        ${S.meiOk&&x.status==="concluida"?`<div id="notasn" style="margin-top:12px">${botoesNota("nota_pecas","Emitiu nota fiscal?",x.nota_pecas)}${linhaNota("nota_pecas",x)}</div>`:""}
${x.status==="concluida"&&!S.fiscalErro&&its.some(i=>i.produto_id)?(()=>{const n=notaDe("nfe","venda",x.id);return n?`<p style="margin:12px 0 0">NF-e: <span class="badge ${SIT_NOTA[n.situacao][1]}">${SIT_NOTA[n.situacao][0]}</span>${n.numero?" · nº "+esc(n.numero):""} <a href="#/fiscal">Ver</a></p>`:`<div class="actbar" style="margin-top:12px"><button class="btn sec" id="nfe">${IC("file-text","sm")} Criar NF-e (Bling)</button></div>`;})():""}</div>
      <div class="card span2"><h2>Itens</h2><div class="tblwrap"><table><thead><tr><th>Descrição</th><th style="text-align:right">Qtd</th><th style="text-align:right">Preço un.</th><th style="text-align:right">Subtotal</th></tr></thead><tbody>${its.map(i=>`<tr><td>${esc(i.descricao)}</td><td style="text-align:right">${esc(fmtQtd(i.qtd))}</td><td style="text-align:right">${esc(money(i.preco_unit))}</td><td style="text-align:right">${esc(money(r2(i.qtd*i.preco_unit)))}</td></tr>`).join("")}</tbody><tfoot>${+x.desconto>0?`<tr><td colspan="3" style="text-align:right">Desconto</td><td style="text-align:right">-${esc(money(x.desconto))}</td></tr>`:""}<tr><td colspan="3" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>${esc(brl(x.total))}</b></td></tr></tfoot></table></div></div></div>`;
  v.querySelector("#imp").onclick=()=>imprimir(docVenda(x,its,x.cliente_id?cliPorId(x.cliente_id):null),"size:A4;margin:12mm");
  ligaNota(v,"of_vendas",x,()=>telaVenda(v,arg));
  const tm=v.querySelector("#tmei");tm&&(tm.onclick=()=>trocaMei(x,()=>telaVenda(v,arg)));
  const dn=v.querySelector("#dnf");
  dn&&(dn.onclick=()=>dadosNota({ref:"Venda "+fmtNumOS(x.numero),data:dataBR(x.data),desconto:x.desconto,itens:its.map(i=>({...i,tipo:"produto"})),cliente:x.cliente_id?cliPorId(x.cliente_id):null,nomeAvulso:x.cliente_nome,mei:meiDe(x)}));
  const rc=v.querySelector("#recebi");
  rc&&(rc.onclick=async()=>{const{data:d2,error:e2}=await supa.from("of_vendas").update({pago:true,pago_em:hojeISO()}).eq("id",x.id).select().single();if(e2)return toast(erroBanco(e2));Object.assign(x,d2);toast("Venda marcada como recebida.");telaVenda(v,arg);});
  const bv=v.querySelector("#venc");bv&&(bv.onclick=()=>editaVencimento("of_vendas",x,()=>telaVenda(v,arg)));
  const nf=v.querySelector("#nfe");
  nf&&(nf.onclick=()=>criarNotaApp("nfe","venda",x.id,()=>telaVenda(v,arg)));
  const cn=v.querySelector("#canc");
  cn&&(cn.onclick=()=>confirma("Cancelar esta venda?","As peças voltam para o estoque e a venda fica marcada como cancelada.","Cancelar venda",async()=>{
    const err=await movEstoque(its.filter(i=>i.produto_id&&prodPorId(i.produto_id)).map(i=>({produto_id:i.produto_id,qtd:+i.qtd,origem:"venda",ref_id:x.id,obs:"Estorno - venda "+fmtNumOS(x.numero)+" cancelada"})));
    if(err)return toast(erroBanco(err));
    const{data:d2,error:e2}=await supa.from("of_vendas").update({status:"cancelada"}).eq("id",x.id).select().single();
    if(e2)return toast(erroBanco(e2));
    Object.assign(x,d2);toast("Venda cancelada e estoque ajustado.");telaVenda(v,arg);
  }));
}
function novaVenda(v){
  const itens=[];let cliId=null,salvando=false;
  v.innerHTML=`<div class="ph"><div class="row"><a class="iconbtn" href="#/vendas" aria-label="Voltar">${IC("arrow-left")}</a><div><p class="eyebrow" style="margin:0 0 4px">Balcão</p><h1>Nova venda</h1></div></div><div class="actbar"><button class="btn primary" id="salvar2" type="button">Concluir venda</button></div></div>
    <div id="msg"></div>
    <div class="formgrid">
      <div class="card"><h2>Cliente</h2>
        <div class="f"><label for="v_cli">Cliente (opcional)</label><input id="v_cli" placeholder="Busque um cliente cadastrado ou digite um nome" autocomplete="off"><div class="pickbox" id="v_cll" hidden></div><span class="hint">Deixe em branco para "Cliente do balcão".</span></div>
        <div class="f"><label for="v_data">Data da venda</label><input id="v_data" type="date" value="${hojeISO()}"></div>
        ${campoMei("v_mei",meiPadrao(),"CNPJ que faz a venda")}
      </div>
      <div class="card"><h2>Pagamento</h2>
        <div class="f"><label for="v_forma">Forma de pagamento</label><select id="v_forma"><option value="">—</option>${FORMAS_PGTO.map(f=>`<option>${esc(f)}</option>`).join("")}</select></div>
        <label class="chk"><input type="checkbox" id="v_pago" checked> Já foi paga</label>
        ${campoVenc("v_venc","",S.vencOk)}
        ${S.meiOk?`<div style="margin-top:8px">${selNota("v_nota","Emitiu nota fiscal?",null)}</div>`:""}
        <div class="f" style="margin-top:8px"><label for="v_obs">Observações</label><textarea id="v_obs"></textarea></div>
      </div>
      <div class="card span2"><h2>Produtos vendidos</h2><div id="ed"></div><div id="tot"></div></div>
    </div>
    <div class="actbar" style="margin-top:16px"><button class="btn primary" id="salvar" type="button">Concluir venda e baixar o estoque</button><a class="btn sec" href="#/vendas">Cancelar</a></div>`;
  const q=s=>v.querySelector(s);
  const msg=t=>{q("#msg").innerHTML=t?`<div class="msg err">${esc(t)}</div>`:"";if(t)window.scrollTo(0,0);};
  let desconto=0;
  const tot=()=>{
    const sub=totalItens(itens);
    q("#tot").innerHTML=`<div class="totbox"><div class="row between"><span>Subtotal</span><b>${esc(brl(sub))}</b></div><div class="row between"><span>Desconto (R$)</span><input id="v_desc" inputmode="decimal" value="${desconto?esc(money(desconto)):""}" placeholder="0,00" style="width:120px;height:40px;border-radius:12px;border:1px solid var(--n-300);padding:0 10px;text-align:right;font:400 14.5px var(--font)"></div><div class="row between tt"><span>Total</span><b id="vtotal">${esc(brl(r2(Math.max(0,sub-desconto))))}</b></div></div>`;
    q("#v_desc").oninput=e=>{const n=parseMoney(e.target.value);desconto=Number.isNaN(n)||n==null?0:n;q("#vtotal").textContent=brl(r2(Math.max(0,totalItens(itens)-desconto)));};
  };
  const softTot=()=>{const t=q("#vtotal");if(t)t.textContent=brl(r2(Math.max(0,totalItens(itens)-desconto)));const s=q("#tot .totbox .row b");if(s)s.textContent=brl(totalItens(itens));};
  editorItens(q("#ed"),itens,{rotulo:"Preço un. (R$)",campo:"preco_venda",avulso:true,avisoEstoque:true,onChange:()=>{if(q("#v_desc"))softTot();else tot();}});
  ligaVenc(v,"#v_forma","#v_pago","#v_venc",()=>q("#v_data").value);ligaSelNota(v,"v_nota");
  ligaPickerCliente(q("#v_cli"),q("#v_cll"),c=>{cliId=c.id;},()=>{cliId=null;});
  const salvar=async()=>{
    if(salvando)return;msg("");
    const e0=validaItens(itens,"preço");if(e0)return msg(e0);
    const sub=totalItens(itens);
    if(desconto<0||desconto>sub)return msg("O desconto não pode ser maior que o subtotal.");
    const meiV=lerMei(q("#v_mei"),null);
    if(temDois()&&!meiV)return msg("Escolha o CNPJ que faz a venda.");
    const pagaV=q("#v_pago").checked,vencV=pagaV?null:(q("#v_venc").value||null);
    if(!pagaV&&S.vencOk&&exigeVenc(q("#v_forma").value)&&!vencV)return msg("Informe a data de vencimento.");
    const nomeCliente=cliId?nomeCli(cliPorId(cliId)):q("#v_cli").value.trim();
    salvando=true;["#salvar","#salvar2"].forEach(s=>q(s).disabled=true);
    let venda=null;
    try{
      const r1=await supa.from("of_vendas").insert({cliente_id:cliId,cliente_nome:nomeCliente,data:q("#v_data").value||hojeISO(),desconto:r2(desconto),total:r2(Math.max(0,sub-desconto)),forma_pgto:q("#v_forma").value,pago:pagaV,obs:q("#v_obs").value.trim(),...(S.vencOk?{vencimento:vencV}:{}),...(S.meiOk?lerSelNota(v,"v_nota","nota_pecas"):{}),...(S.cnpjOk?{mei_id:meiV}:{})}).select().single();
      if(r1.error)throw r1.error;
      venda=r1.data;
      const rows=itens.map((i,n)=>{const p=i.produto_id&&prodPorId(i.produto_id);return{id:i.id,venda_id:venda.id,produto_id:i.produto_id||null,descricao:String(i.descricao).trim(),qtd:i.qtd,preco_unit:i.preco_unit,custo_unit:p&&p.preco_custo!=null?+p.preco_custo:null,ordem:n};});
      const r2_=await supa.from("of_vendas_itens").insert(rows);if(r2_.error)throw r2_.error;
      const err=await movEstoque(itens.filter(i=>i.produto_id&&prodPorId(i.produto_id)).map(i=>({produto_id:i.produto_id,qtd:-(+i.qtd),origem:"venda",ref_id:venda.id,obs:"Venda "+fmtNumOS(venda.numero)})));
      if(err)throw err;
      S.vendas.push(venda);
      toast("Venda concluída e estoque atualizado.");location.hash="#/vendas/"+venda.id;
    }catch(e){
      if(venda)await supa.from("of_vendas").delete().eq("id",venda.id);
      msg(erroBanco(e));
    }finally{salvando=false;["#salvar","#salvar2"].forEach(s=>{const b=q(s);if(b)b.disabled=false;});}
  };
  q("#salvar").onclick=q("#salvar2").onclick=salvar;
  tot();
}

/* ===================== financeiro e relatórios ===================== */
const CATS_DESP=["Aluguel","Água, luz e internet","Salários e retiradas","Impostos (DAS/MEI)","Material de consumo","Combustível e frete","Manutenção de equipamentos","Marketing","Taxas de cartão e banco","Outras despesas"];
const CATS_REC=["Outras receitas","Reembolso","Venda de sucata"];
const FORMAS_REAL=["Pix","Dinheiro","Cartão de débito","Cartão de crédito","Boleto","Transferência"];
const diaLocal=s=>{if(!s)return"";s=String(s);if(/^\d{4}-\d\d-\d\d$/.test(s))return s;const d=new Date(s);return isNaN(d.getTime())?"":isoDe(d);};
const mesAtual=()=>hojeISO().slice(0,7);
const somaMes=(m,n)=>{const[y,mm]=m.split("-").map(Number);const d=new Date(y,mm-1+n,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");};
const nomeMes=m=>{const[y,mm]=m.split("-").map(Number);const s=new Date(y,mm-1,1).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});return s.charAt(0).toUpperCase()+s.slice(1);};
const ultimoDia=m=>{const[y,mm]=m.split("-").map(Number);return m+"-"+String(new Date(y,mm,0).getDate()).padStart(2,"0");};
const addMesData=(iso,k)=>{const[y,m,d]=iso.split("-").map(Number);const a=new Date(y,m-1+k,1);const ult=new Date(a.getFullYear(),a.getMonth()+1,0).getDate();return a.getFullYear()+"-"+String(a.getMonth()+1).padStart(2,"0")+"-"+String(Math.min(d,ult)).padStart(2,"0");};
const diasAtras=iso=>Math.max(0,Math.round((new Date(hojeISO()+"T12:00:00")-new Date(iso+"T12:00:00"))/86400000));
const brlS=n=>(n<0?"−":"")+brl(Math.abs(n));
const somaV=a=>r2(a.reduce((s,m)=>s+(+m.valor||0),0));
const cmpData=(a,b)=>a.data<b.data?-1:a.data>b.data?1:0;

async function carregarFin(){
  try{
    S.lanc=await pagina("of_lancamentos");
    const p=await supa.from("of_os").select("pago_em").limit(1);if(p.error)throw p.error;
    const vc=await Promise.all([supa.from("of_os").select("vencimento").limit(1),supa.from("of_vendas").select("vencimento").limit(1)]);S.vencOk=!vc[0].error&&!vc[1].error;
    const mn=await Promise.all([supa.from("of_os").select("nota_servico,nota_pecas").limit(1),supa.from("of_vendas").select("nota_pecas").limit(1)]);S.meiOk=!mn[0].error&&!mn[1].error;
    try{S.meiFora=await pagina("of_mei_fora");S.meiForaOk=true;}catch(e){S.meiFora=[];S.meiForaOk=false;}
    S.finOk=true;S.finErro="";
  }catch(e){S.lanc=[];S.finOk=false;S.finErro=erroBanco(e);}
}
const semTabelasFin=(v,titulo)=>{
  if(!S.finErro)return false;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>${esc(titulo||"Financeiro")}</h1></div></div><div class="msg err">${esc(S.finErro)}</div>`;
  return true;
};

/* tudo que entra e sai dinheiro, de todas as origens, num formato só */
const ARR_ORIG=()=>({os:S.os,venda:S.vendas,compra:S.compras,lanc:S.lanc});
const TAB_ORIG={os:"of_os",venda:"of_vendas",compra:"of_compras",lanc:"of_lancamentos"};
function movimentos(){
  const r=[];
  const cn=id=>{const c=cliPorId(id);return c?nomeCli(c):"";};
  S.os.forEach(o=>{
    if(o.status!=="entregue"||!(+o.total>0))return;
    const ent=diaLocal(o.entregue_em)||o.entrada_em;
    r.push({k:"os:"+o.id,sent:"in",orig:"os",id:o.id,desc:"Ordem de serviço "+fmtNumOS(o.numero)+" · "+cn(o.cliente_id),sub:[o.veiculo_desc,temDois()&&nomeMei(meiDe(o))].filter(Boolean).join(" · "),valor:+o.total,pago:!!o.pago,data:o.pago?(o.pago_em||ent):(o.vencimento||ent),venc:o.vencimento||"",base:ent,forma:o.forma_pgto||"",href:"#/os/"+o.id,obj:o});
  });
  S.vendas.forEach(x=>{
    if(x.status!=="concluida"||!(+x.total>0))return;
    r.push({k:"venda:"+x.id,sent:"in",orig:"venda",id:x.id,desc:"Venda "+fmtNumOS(x.numero)+" · "+(x.cliente_nome||"Cliente do balcão"),sub:"Balcão"+(temDois()?" · "+nomeMei(meiDe(x)):""),valor:+x.total,pago:!!x.pago,data:x.pago?(x.pago_em||x.data):(x.vencimento||x.data),venc:x.vencimento||"",base:x.data,forma:x.forma_pgto||"",href:"#/vendas/"+x.id,obj:x});
  });
  S.compras.forEach(c=>{
    if(!(+c.total>0))return;
    r.push({k:"compra:"+c.id,sent:"out",orig:"compra",id:c.id,desc:"Compra "+fmtNumOS(c.numero)+" · "+(c.fornecedor_nome||"Sem fornecedor"),sub:c.nf?"NF "+c.nf:"Mercadoria",valor:+c.total,pago:!!c.pago,data:c.pago?(c.pago_em||c.data):(c.vencimento||c.data),base:c.data,forma:c.forma_pgto||"",href:"#/compras/"+c.id,obj:c});
  });
  S.lanc.forEach(l=>r.push({k:"lanc:"+l.id,sent:l.tipo==="receita"?"in":"out",orig:"lanc",id:l.id,desc:l.descricao,sub:(l.categoria||(l.tipo==="receita"?"Receita avulsa":"Despesa"))+(l.tipo==="receita"&&temDois()?" · "+nomeMei(meiDe(l)):""),valor:+l.valor,pago:!!l.pago,data:l.pago?(l.pago_em||l.data):l.data,base:l.data,forma:l.forma_pgto||"",obj:l}));
  return r;
}
async function marcaPago(m,patch){
  const{data,error}=await supa.from(TAB_ORIG[m.orig]).update(patch).eq("id",m.id).select().single();
  if(error)return error;
  Object.assign(m.obj,data);return null;
}
function quitar(m,depois){
  const rec=m.sent==="in";
  sheet(`<h2>${rec?"Registrar recebimento":"Registrar pagamento"}</h2>
    <p style="margin-bottom:12px"><b>${esc(m.desc)}</b><br>${esc(brl(m.valor))}</p>
    <div class="grid2"><div class="f"><label for="qf">Forma</label><select id="qf"><option value="">—</option>${FORMAS_REAL.map(f=>`<option ${m.forma===f?"selected":""}>${esc(f)}</option>`).join("")}</select></div>
      <div class="f"><label for="qd">${rec?"Data do recebimento":"Data do pagamento"}</label><input id="qd" type="date" value="${hojeISO()}"></div></div>
    <div id="qm"></div>
    <div class="actbar"><button class="btn primary" id="qok">Confirmar</button><button class="btn sec" id="qc">Cancelar</button></div>`,d=>{
    d.querySelector("#qc").onclick=closeSheet;
    d.querySelector("#qok").onclick=async()=>{
      const dt=d.querySelector("#qd").value;
      if(!dt){d.querySelector("#qm").innerHTML='<div class="msg err">Escolha a data.</div>';return;}
      const b=d.querySelector("#qok");b.disabled=true;b.textContent="Salvando…";
      const forma=d.querySelector("#qf").value||m.forma;
      const err=await marcaPago(m,{pago:true,pago_em:dt,forma_pgto:forma});
      if(err){d.querySelector("#qm").innerHTML=`<div class="msg err">${esc(erroBanco(err))}</div>`;b.disabled=false;b.textContent="Confirmar";return;}
      closeSheet();toast(rec?"Recebimento registrado.":"Pagamento registrado.");depois&&depois();
    };
  });
}
/* corrigir a data de uma compra já lançada: o vencimento (se falta pagar) ou o dia em que foi paga */
const rotAlterar=c=>c.pago?"Alterar data do pagamento":"Alterar vencimento";
function alterarData(c,depois){
  const pago=!!c.pago;
  sheet(`<h2>${rotAlterar(c)}</h2>
    <p style="margin-bottom:12px"><b>Compra ${esc(fmtNumOS(c.numero))} · ${esc(c.fornecedor_nome||"Sem fornecedor")}</b><br>${esc(brl(c.total))}</p>
    <div class="f"><label for="ad">${pago?"Paga em":"Vence em"}</label><input id="ad" type="date" value="${esc((pago?c.pago_em:c.vencimento)||c.data||"")}"></div>
    <div id="am"></div>
    <div class="actbar"><button class="btn primary" id="aok">Salvar</button><button class="btn sec" id="ac">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#am").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#ac").onclick=closeSheet;
    d.querySelector("#aok").onclick=async()=>{
      const dt=d.querySelector("#ad").value;
      if(!dt)return msg("Escolha a data.");
      const b=d.querySelector("#aok");b.disabled=true;b.textContent="Salvando…";
      const{data,error}=await supa.from("of_compras").update(pago?{pago_em:dt}:{vencimento:dt}).eq("id",c.id).select().single();
      if(error){msg(erroBanco(error));b.disabled=false;b.textContent="Salvar";return;}
      Object.assign(c,data);closeSheet();toast("Data alterada.");depois&&depois();
    };
  });
}
function detalheMov(m,depois){
  const rec=m.sent==="in";
  const lanc=m.orig==="lanc";
  sheet(`<h2>${esc(m.desc)}</h2>
    <p style="margin-bottom:6px">${esc(m.sub||"")}</p>
    <div class="row between" style="margin-bottom:6px"><span>Valor</span><b style="font:600 20px var(--display)">${esc(brl(m.valor))}</b></div>
    <p style="margin:0 0 12px">${m.pago?(rec?"Recebido":"Pago")+" em "+esc(dataBR(m.data))+(m.forma?" · "+esc(m.forma):""):(rec?"A receber":"A pagar")+" · "+(rec?"desde "+esc(dataBR(m.base))+(m.venc?" · vence em "+esc(dataBR(m.venc)):""):"vence em "+esc(dataBR(m.data)))}</p>
    <div class="actbar">${m.pago?'<button class="btn sec" id="dd">Desfazer (voltar para '+(rec?"a receber":"a pagar")+')</button>':`<button class="btn primary" id="dq">${rec?"Receber":"Pagar"}</button>`}${m.orig==="compra"?`<button class="btn sec" id="dv">${rotAlterar(m.obj)}</button>`:""}${lanc?'<button class="btn sec" id="de">Editar</button>':`<a class="btn sec" href="${esc(m.href)}" id="da">Abrir ${m.orig==="os"?"a ordem":m.orig==="venda"?"a venda":"a compra"}</a>`}<button class="btn sec" id="dx">Fechar</button></div>`,d=>{
    d.querySelector("#dx").onclick=closeSheet;
    const da=d.querySelector("#da");da&&(da.onclick=()=>closeSheet());
    const dq=d.querySelector("#dq");dq&&(dq.onclick=()=>{closeSheet();quitar(m,depois);});
    const de=d.querySelector("#de");de&&(de.onclick=()=>{closeSheet();formLancamento(m.obj.tipo,m.obj,depois);});
    const dv=d.querySelector("#dv");dv&&(dv.onclick=()=>{closeSheet();alterarData(m.obj,depois);});
    const dd=d.querySelector("#dd");dd&&(dd.onclick=async()=>{
      const err=await marcaPago(m,{pago:false,pago_em:null});
      if(err)return toast(erroBanco(err));
      closeSheet();toast("Voltou para "+(rec?"a receber":"a pagar")+".");depois&&depois();
    });
  });
}

/* ---------- lançamentos avulsos (despesas e receitas) ---------- */
function formLancamento(tipo,l,depois){
  const desp=tipo==="despesa";
  const o=l||{descricao:"",categoria:"",valor:"",data:hojeISO(),pago:false,pago_em:null,forma_pgto:"",obs:"",grupo_id:null};
  const cats=desp?CATS_DESP:CATS_REC;
  const outros=l&&l.grupo_id?S.lanc.filter(z=>z.grupo_id===l.grupo_id&&z.data>l.data&&z.id!==l.id):[];
  sheet(`<h2>${l?"Editar":"Nova"} ${desp?"despesa":"receita avulsa"}</h2>
    <div class="f"><label for="ld">Descrição</label><input id="ld" value="${esc(o.descricao)}" placeholder="${desp?"Ex.: Aluguel da oficina":"Ex.: Venda de sucata de cobre"}"></div>
    <div class="grid2"><div class="f"><label for="lc">Categoria</label><input id="lc" list="lcl" value="${esc(o.categoria)}" placeholder="Escolha ou digite"><datalist id="lcl">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist></div>
      <div class="f"><label for="lv">Valor (R$)</label><input id="lv" inputmode="decimal" value="${o.valor===""?"":esc(money(o.valor))}" placeholder="0,00"></div></div>
    ${desp?"":campoMei("lmei",o.mei_id||meiPadrao(),"CNPJ que recebe")}
    <div class="f"><label for="ldt">${desp?"Vence em":"Data prevista"}</label><input id="ldt" type="date" value="${esc(o.data)}"></div>
    <label class="chk"><input type="checkbox" id="lp" ${o.pago?"checked":""}> ${desp?"Já foi paga":"Já foi recebida"}</label>
    <div id="lpw" ${o.pago?"":"hidden"}><div class="grid2"><div class="f"><label for="lf">Forma</label><select id="lf"><option value="">—</option>${FORMAS_REAL.map(f=>`<option ${o.forma_pgto===f?"selected":""}>${esc(f)}</option>`).join("")}</select></div>
      <div class="f"><label for="lpd">${desp?"Data do pagamento":"Data do recebimento"}</label><input id="lpd" type="date" value="${esc(o.pago_em||hojeISO())}"></div></div></div>
    ${l?"":`<div class="f"><label for="lr">Repetir por quantos meses?</label><input id="lr" inputmode="numeric" value="1"><span class="hint">Para contas fixas como aluguel e internet: cria um lançamento por mês. Só o primeiro entra como pago, se estiver marcado.</span></div>`}
    <div class="f"><label for="lo">Observações</label><textarea id="lo">${esc(o.obs)}</textarea></div>
    <div id="lm"></div>
    <div class="actbar"><button class="btn primary" id="ls">Salvar</button>${l?'<button class="btn danger" id="lx">Excluir</button>':""}${outros.length?'<button class="btn danger" id="lxx">Excluir este e os próximos</button>':""}<button class="btn sec" id="lc2">Cancelar</button></div>`,d=>{
    const msg=t=>{d.querySelector("#lm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#lc2").onclick=closeSheet;
    d.querySelector("#lp").onchange=e=>{d.querySelector("#lpw").hidden=!e.target.checked;};
    d.querySelector("#ls").onclick=async()=>{
      const g=id=>d.querySelector(id).value.trim();
      if(!g("#ld"))return msg("Digite a descrição.");
      const v=parseMoney(g("#lv"));
      if(v==null||Number.isNaN(v)||!(v>0))return msg("Digite o valor, usando apenas números, como 350,00.");
      const data=g("#ldt");if(!data)return msg("Escolha a data.");
      const pago=d.querySelector("#lp").checked;const pdt=g("#lpd");
      if(pago&&!pdt)return msg("Escolha a data do pagamento.");
      const meiL=desp?null:lerMei(d.querySelector("#lmei"),o.mei_id);
      if(!desp&&temDois()&&!meiL)return msg("Escolha o CNPJ que recebe.");
      const base={...(S.cnpjOk?{mei_id:meiL}:{}),tipo,descricao:g("#ld"),categoria:g("#lc"),valor:r2(v),data,pago,pago_em:pago?pdt:null,forma_pgto:pago?g("#lf"):"",obs:g("#lo")};
      const b=d.querySelector("#ls");b.disabled=true;b.textContent="Salvando…";
      try{
        if(l){
          const{data:nv,error}=await supa.from("of_lancamentos").update(base).eq("id",l.id).select().single();
          if(error)throw error;Object.assign(l,nv);
        }else{
          const n=Math.max(1,Math.min(36,parseInt(g("#lr"),10)||1));
          const grupo=n>1?novoId():null;
          const rows=[];for(let i=0;i<n;i++)rows.push({...base,data:addMesData(data,i),pago:i===0?pago:false,pago_em:i===0&&pago?pdt:null,forma_pgto:i===0&&pago?base.forma_pgto:"",grupo_id:grupo});
          const{data:nv,error}=await supa.from("of_lancamentos").insert(rows).select();
          if(error)throw error;S.lanc.push(...(nv||[]));
        }
        closeSheet();toast("Lançamento salvo.");depois&&depois();
      }catch(e){msg(erroBanco(e));b.disabled=false;b.textContent="Salvar";}
    };
    const apaga=async(ids,txt)=>{
      const{error}=await supa.from("of_lancamentos").delete().in("id",ids);
      if(error)return toast(erroBanco(error));
      S.lanc=S.lanc.filter(z=>!ids.includes(z.id));toast(txt);depois&&depois();
    };
    const lx=d.querySelector("#lx");lx&&(lx.onclick=()=>confirma("Excluir este lançamento?","Isso não pode ser desfeito.","Excluir",()=>apaga([l.id],"Lançamento excluído.")));
    const lxx=d.querySelector("#lxx");lxx&&(lxx.onclick=()=>confirma("Excluir este e os próximos?","Serão apagados este lançamento e os "+outros.length+" seguintes da mesma série. Isso não pode ser desfeito.","Excluir",()=>apaga([l.id,...outros.map(z=>z.id)],"Lançamentos excluídos.")));
  });
}

/* ---------- tela Financeiro ---------- */
let FIN={mes:null,aba:"receber"};
function telaFinanceiro(v){
  if(semTabelasFin(v,"Financeiro"))return;
  if(!FIN.mes)FIN.mes=mesAtual();
  const hoje=hojeISO();
  const all=movimentos();
  const pend=all.filter(m=>!m.pago);
  const recP=pend.filter(m=>m.sent==="in").sort(cmpData);
  const pagP=pend.filter(m=>m.sent==="out").sort(cmpData);
  const venc=pagP.filter(m=>m.data<hoje);
  const vencR=recP.filter(m=>m.venc&&m.venc<hoje);
  const ini=FIN.mes+"-01",fim=ultimoDia(FIN.mes);
  const doMes=all.filter(m=>m.pago&&m.data>=ini&&m.data<=fim);
  const entrou=somaV(doMes.filter(m=>m.sent==="in")),saiu=somaV(doMes.filter(m=>m.sent==="out"));
  const saldo=r2(entrou-saiu);
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Financeiro</h1></div><div class="actbar"><button class="btn sec" id="nrec">${IC("plus","sm")} Receita avulsa</button><button class="btn primary" id="ndes">${IC("plus","sm")} Nova despesa</button></div></div>
    <div class="row between" style="margin-bottom:12px"><button class="iconbtn" id="mp" aria-label="Mês anterior">${IC("chevron-left")}</button><b style="font:600 18px var(--display);color:var(--navy-900)">${esc(nomeMes(FIN.mes))}</b><button class="iconbtn" id="mn" aria-label="Próximo mês">${IC("chevron-right")}</button></div>
    <div class="kpis4">
      <div class="kpi"><b style="color:var(--ok-ink)">${esc(brl(entrou))}</b><span>Entrou no mês</span></div>
      <div class="kpi"><b style="color:var(--danger)">${esc(brl(saiu))}</b><span>Saiu no mês</span></div>
      <div class="kpi"><b style="color:${saldo<0?"var(--danger)":"var(--navy-900)"}">${esc(brlS(saldo))}</b><span>Saldo do mês</span></div>
      <div class="kpi"><b>${esc(brl(somaV(recP)))}</b><span>A receber (${recP.length})${vencR.length?" · "+vencR.length+" vencida"+(vencR.length>1?"s":""):""}</span></div>
      <div class="kpi"><b>${esc(brl(somaV(pagP)))}</b><span>A pagar (${pagP.length})${venc.length?" · "+venc.length+" vencida"+(venc.length>1?"s":""):""}</span></div>
    </div>
    <div class="chips" id="chips"><button class="chip ${FIN.aba==="receber"?"on":""}" data-a="receber">A receber (${recP.length})</button><button class="chip ${FIN.aba==="pagar"?"on":""}" data-a="pagar">A pagar (${pagP.length})</button><button class="chip ${FIN.aba==="extrato"?"on":""}" data-a="extrato">Extrato de ${esc(nomeMes(FIN.mes).split(" ")[0].toLowerCase())} (${doMes.length})</button></div>
    <div id="lista"></div>
    ${temDois()?`<div style="margin-top:20px">${cartaoMeis(+FIN.mes.slice(0,4))}</div>`:""}`;
  const refaz=()=>telaFinanceiro(v);
  const linha=(m,modo)=>{
    const rec=m.sent==="in";
    let sub,badge="";
    if(modo==="extrato"){sub=[dataBR(m.data),m.forma,m.sub].filter(Boolean).join(" · ");}
    else if(rec&&m.venc){sub=[m.sub,(m.venc<hoje?"venceu em ":"vence em ")+dataBR(m.venc)].filter(Boolean).join(" · ");if(m.venc<hoje)badge='<span class="badge crit">Vencida</span>';else if(m.venc===hoje)badge='<span class="badge warn">Vence hoje</span>';}
    else if(rec){const n=diasAtras(m.base);sub=[m.sub,(m.orig==="venda"?"vendida em ":m.orig==="os"?"entregue em ":"em ")+dataBR(m.base)+(n>0?" · há "+n+" dias":"")].filter(Boolean).join(" · ");if(n>30)badge='<span class="badge warn">Há '+n+' dias</span>';}
    else{sub=[m.sub,(m.data<hoje?"venceu em ":"vence em ")+dataBR(m.data)].filter(Boolean).join(" · ");if(m.data<hoje)badge='<span class="badge crit">Vencida</span>';else if(m.data===hoje)badge='<span class="badge warn">Vence hoje</span>';}
    const val=`<b style="white-space:nowrap;color:${modo==="extrato"?(rec?"var(--ok-ink)":"var(--danger)"):"inherit"}">${modo==="extrato"?(rec?"+":"−"):""}${esc(brl(m.valor))}</b>`;
    return `<div class="item" data-k="${esc(m.k)}"><span class="avatar">${IC(m.orig==="os"?"clipboard-list":m.orig==="venda"?"shopping-cart":m.orig==="compra"?"truck":rec?"circle-plus":"circle-minus")}</span><div class="grow"><div class="t">${esc(m.desc)}</div><div class="d">${esc(sub)}</div></div>${badge}${val}${modo==="extrato"?"":`<button class="btn sec sm" data-q="${esc(m.k)}" type="button">${rec?"Receber":"Pagar"}</button>`}</div>`;
  };
  const desenha=()=>{
    const el=v.querySelector("#lista");
    const lista=FIN.aba==="receber"?recP:FIN.aba==="pagar"?pagP:doMes.slice().sort((a,b)=>cmpData(b,a));
    if(!lista.length){el.innerHTML=`<div class="empty"><p>${FIN.aba==="receber"?"Nada a receber. As ordens entregues e as vendas ainda não pagas aparecem aqui.":FIN.aba==="pagar"?"Nenhuma conta a pagar. Compras a prazo e despesas não pagas aparecem aqui.":"Nenhuma movimentação paga neste mês."}</p></div>`;return;}
    el.innerHTML=`<div class="list">${lista.map(m=>linha(m,FIN.aba==="extrato"?"extrato":"pend")).join("")}</div>`;
    const porK=Object.fromEntries(all.map(m=>[m.k,m]));
    el.querySelectorAll("[data-k]").forEach(e=>e.onclick=()=>detalheMov(porK[e.dataset.k],refaz));
    el.querySelectorAll("[data-q]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();quitar(porK[b.dataset.q],refaz);});
  };
  v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{FIN.aba=b.dataset.a;v.querySelectorAll("#chips .chip").forEach(x=>x.classList.toggle("on",x===b));desenha();});
  v.querySelector("#mp").onclick=()=>{FIN.mes=somaMes(FIN.mes,-1);refaz();};
  v.querySelector("#mn").onclick=()=>{FIN.mes=somaMes(FIN.mes,1);refaz();};
  v.querySelector("#ndes").onclick=()=>formLancamento("despesa",null,refaz);
  v.querySelector("#nrec").onclick=()=>formLancamento("receita",null,refaz);
  desenha();
}

/* ===================== painel, DRE e balanço ===================== */
let PN={mes:null,aba:"painel"};
const COR_SERIE=["#0050d1","#d9730d"];   // ordens de serviço, balcão
const ABAS_PN=[["painel","Painel"],["mei","Faturamento MEI"],["dre","DRE"],["balanco","Balanço"]];
const noIntervalo=(d,a,b)=>!!d&&d>=a&&d<=b;
const osEntregues=(a,b,mei)=>S.os.filter(o=>o.status==="entregue"&&noIntervalo(diaLocal(o.entregue_em),a,b)&&doMei(o,mei));
const vendasFeitas=(a,b,mei)=>S.vendas.filter(x=>x.status==="concluida"&&noIntervalo(x.data,a,b)&&doMei(x,mei));
const ehImposto=c=>/imposto|simples|\bdas\b|tribut|\biss\b|\bicms\b/i.test(c||"");
const curtoMes=m=>nomeMes(m).slice(0,3).toLowerCase();
const num2=n=>(n<0?"−":"")+money(Math.abs(n));

function calcDRE(ini,fim,D){
  const R=calcRel(ini,fim,D.osIt,D.vIt);
  const osIds=new Set(osEntregues(ini,fim).map(o=>o.id)),vIds=new Set(vendasFeitas(ini,fim).map(x=>x.id));
  const soma=l=>r2(l.reduce((s,i)=>s+(+i.qtd)*(+i.preco_unit),0));
  const itOs=D.osIt.filter(i=>osIds.has(i.os_id));
  const servicos=soma(itOs.filter(i=>i.tipo!=="produto")),pecasOS=soma(itOs.filter(i=>i.tipo==="produto")),balcao=soma(D.vIt.filter(i=>vIds.has(i.venda_id)));
  const bruta=r2(servicos+pecasOS+balcao),liquida=R.fat,descontos=r2(bruta-liquida);
  const impostos=somaV(R.cats.filter(c=>ehImposto(c.k)));
  // matéria-prima não é vendida: o custo entra quando se dá saída no estoque
  const mp=r2(D.movs.reduce((s,m)=>{
    const p=prodPorId(m.produto_id);
    if(m.origem!=="ajuste"||!(+m.qtd<0)||!p||!ehMP(p)||!noIntervalo(diaLocal(m.criado_em),ini,fim))return s;
    return s+(-m.qtd)*(+(m.custo_unit!=null?m.custo_unit:p.preco_custo)||0);
  },0));
  const despesas=R.cats.filter(c=>!ehImposto(c.k)).map(c=>({k:c.k,valor:r2(c.valor)}));
  const totDesp=somaV(despesas);
  const lucroBruto=r2(liquida-impostos-R.custo-mp);
  return{servicos,pecasOS,balcao,bruta,descontos,liquida,impostos,custo:R.custo,mp,lucroBruto,despesas,totDesp,outras:R.outras,resultado:r2(lucroBruto-totDesp+R.outras),semCusto:R.semCusto};
}
function linhasDRE(cols){
  const L=[];
  const l=(rot,f,tipo)=>L.push({rot,vals:cols.map(f),tipo:tipo||""});
  l("Receita bruta",d=>d.bruta,"grupo");
  l("Serviços",d=>d.servicos,"sub");
  l("Peças usadas em ordens",d=>d.pecasOS,"sub");
  l("Vendas de balcão",d=>d.balcao,"sub");
  l("(−) Descontos",d=>-d.descontos);
  l("Receita líquida",d=>d.liquida,"total");
  l("(−) Impostos",d=>-d.impostos);
  l("(−) Custo das peças vendidas",d=>-d.custo);
  l("(−) Matéria-prima usada",d=>-d.mp);
  l("Lucro bruto",d=>d.lucroBruto,"total");
  l("(−) Despesas",d=>-d.totDesp,"grupo");
  [...new Set(cols.flatMap(d=>d.despesas.map(x=>x.k)))].sort((a,b)=>COL.compare(a,b))
    .forEach(k=>l(k,d=>-((d.despesas.find(x=>x.k===k)||{}).valor||0),"sub"));
  l("(+) Outras receitas",d=>d.outras);
  l("Resultado",d=>d.resultado,"final");
  return L;
}
function calcBalanco(patr){
  const hoje=hojeISO(),fimMes=ultimoDia(mesAtual());
  const movs=movimentos();
  const cx=patr.filter(p=>p.tipo==="caixa").sort((a,b)=>String(b.data).localeCompare(String(a.data))||String(b.criado_em).localeCompare(String(a.criado_em)))[0];
  const caixa=cx?r2(+cx.valor+movs.filter(m=>m.pago&&m.data>=cx.data&&m.data<=hoje).reduce((s,m)=>s+(m.sent==="in"?m.valor:-m.valor),0)):null;
  // despesas e receitas dos próximos meses (repetidas) ainda não são dívida nem direito
  const pend=movs.filter(m=>!m.pago&&(m.orig!=="lanc"||m.base<=fimMes));
  const receber=somaV(pend.filter(m=>m.sent==="in"));
  const forn=somaV(pend.filter(m=>m.orig==="compra"));
  const desp=somaV(pend.filter(m=>m.sent==="out"&&m.orig!=="compra"));
  const emEst=S.produtos.filter(p=>+p.estoque>0);
  const estoque=r2(emEst.reduce((s,p)=>s+(+p.estoque)*(+p.preco_custo||0),0)),semCusto=emEst.filter(p=>p.preco_custo==null).length;
  const bens=patr.filter(p=>p.tipo==="bem"),dividas=patr.filter(p=>p.tipo==="divida");
  const ac=r2((caixa||0)+receber+estoque),anc=somaV(bens),pc=r2(forn+desp),pnc=somaV(dividas);
  return{caixa,cx,receber,estoque,semCusto,forn,desp,bens,dividas,ac,anc,ativo:r2(ac+anc),pc,pnc,passivo:r2(pc+pnc),pl:r2(ac+anc-pc-pnc)};
}

/* ---------- documentos para imprimir ---------- */
function cabDoc(titulo,sub,mei){
  const d=dadosEmp(mei);
  return `<div class="ph1">${logoDoc()}<div class="pinfo"><div class="emp">${esc(d.nome)}</div>${temDois()&&d.razao?`<div>${esc(d.razao)}</div>`:""}<div>${esc([d.doc,d.fone].filter(Boolean).join(" · "))}</div><div>${esc(d.end)}</div></div>
    <div class="num"><div class="t">${esc(titulo)}</div><div class="n2">${esc(sub)}</div><div>Emitido em ${esc(new Date().toLocaleDateString("pt-BR"))}</div></div></div>`;
}
const NOTA_GERENCIAL="Demonstrativo gerencial, montado com o que foi lançado no sistema. Não substitui a contabilidade oficial.";
function docDRE(L,titulos,mes){
  return `<div class="pdoc">${cabDoc("DRE",nomeMes(mes))}
    <table class="pt"><thead><tr><th>Conta (R$)</th>${titulos.map(t=>`<th style="text-align:right">${esc(t)}</th>`).join("")}</tr></thead><tbody>${L.map(l=>`<tr><td style="${l.tipo==="sub"?"padding-left:22px;color:#5d6a7e":l.tipo?"font-weight:700":""}">${esc(l.rot)}</td>${l.vals.map(v=>`<td style="text-align:right${l.tipo&&l.tipo!=="sub"?";font-weight:700":""}">${esc(num2(v))}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <div class="bx sm">${esc(NOTA_GERENCIAL)}</div></div>`;
}
function linhasBalanco(B){
  return{
    ativo:[["Ativo circulante",B.ac,"grupo"],["Caixa e bancos",B.caixa,"sub"],["Contas a receber",B.receber,"sub"],["Estoque (a preço de custo)",B.estoque,"sub"],
      ["Bens da oficina",B.anc,"grupo"],...B.bens.map(b=>[b.descricao,+b.valor,"sub"]),["Total do ativo",B.ativo,"total"]],
    passivo:[["Passivo circulante",B.pc,"grupo"],["Fornecedores a pagar",B.forn,"sub"],["Despesas a pagar",B.desp,"sub"],
      ["Empréstimos e financiamentos",B.pnc,"grupo"],...B.dividas.map(b=>[b.descricao,+b.valor,"sub"]),["Patrimônio líquido",B.pl,"grupo"],["Total do passivo + patrimônio",r2(B.passivo+B.pl),"total"]]
  };
}
const celBal=v=>v==null?"não informado":num2(v);
function docBalanco(B){
  const L=linhasBalanco(B);
  const tb=(tit,ls)=>`<table class="pt"><thead><tr><th>${esc(tit)} (R$)</th><th style="text-align:right">Valor</th></tr></thead><tbody>${ls.map(([r,v,t])=>`<tr><td style="${t==="sub"?"padding-left:22px;color:#5d6a7e":"font-weight:700"}">${esc(r)}</td><td style="text-align:right${t==="sub"?"":";font-weight:700"}">${esc(celBal(v))}</td></tr>`).join("")}</tbody></table>`;
  return `<div class="pdoc">${cabDoc("Balanço",dataBR(hojeISO()))}${tb("Ativo",L.ativo)}${tb("Passivo e patrimônio",L.passivo)}<div class="bx sm">${esc(NOTA_GERENCIAL)}${B.caixa==null?" O saldo de caixa não foi informado e não está somado.":""}</div></div>`;
}

/* ---------- gráfico: colunas empilhadas por mês ---------- */
function graficoMeses(el,serie){
  const W=Math.max(280,el.clientWidth||600),H=230,esq=46,topo=18,base=H-26,n=serie.length;
  const max=Math.max(...serie.map(s=>s.os+s.vd),1);
  const passo=[1,2,2.5,5,10].map(k=>k*Math.pow(10,Math.floor(Math.log10(max/4)))).find(p=>p*4>=max)||max/4;
  const teto=passo*4,y=v=>base-(base-topo)*v/teto;
  const curto=v=>v>=1000?(v/1000).toLocaleString("pt-BR")+" mil":v.toLocaleString("pt-BR");
  const faixa=(W-esq-4)/n,larg=Math.min(24,faixa*.64);
  const col=(x,y0,h,cor,arred)=>{if(h<=0)return "";const r=arred?Math.min(4,h,larg/2):0;return `<path fill="${cor}" d="M${x},${y0+h}V${y0+r}q0,-${r} ${r},-${r}h${larg-2*r}q${r},0 ${r},${r}V${y0+h}Z"/>`;};
  let s="";
  for(let i=0;i<=4;i++){const v=passo*i;s+=`<line x1="${esq}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--n-200)" stroke-width="1"/><text x="${esq-6}" y="${y(v)+4}" text-anchor="end" font-size="10.5" fill="var(--n-500)">${curto(v)}</text>`;}
  serie.forEach((d,i)=>{
    const x=esq+faixa*i+(faixa-larg)/2,hOS=base-y(d.os),hVd=base-y(d.vd),gap=hOS>0&&hVd>0?2:0;
    s+=col(x,base-hOS,hOS,COR_SERIE[0],!(hVd>0))+col(x,base-hOS-hVd,Math.max(0,hVd-gap),COR_SERIE[1],true);
    /* o valor do último mês só aparece em cima da coluna quando cabe sem encostar na vizinha */
    if(i===n-1&&faixa>=52&&d.os+d.vd>0)s+=`<text x="${Math.min(x+larg/2,W-30)}" y="${y(d.os+d.vd)-6}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--navy-900)">${curto(Math.round(d.os+d.vd))}</text>`;
    s+=`<text x="${x+larg/2}" y="${H-8}" text-anchor="middle" font-size="10.5" fill="var(--n-500)">${curtoMes(d.m)}</text>`;
    s+=`<rect data-i="${i}" tabindex="0" x="${esq+faixa*i}" y="${topo-10}" width="${faixa}" height="${base-topo+10}" fill="transparent" aria-label="${esc(nomeMes(d.m)+": ordens "+brl(d.os)+", balcão "+brl(d.vd))}"/>`;
  });
  el.style.position="relative";
  el.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento por mês">${s}</svg><div class="gtip" hidden></div>`;
  const tip=el.querySelector(".gtip");
  el.querySelectorAll("rect[data-i]").forEach(r=>{
    const mostra=()=>{const d=serie[+r.dataset.i];const x=esq+faixa*(+r.dataset.i+.5);
      tip.innerHTML=`<b>${esc(nomeMes(d.m))}</b><div><i style="background:${COR_SERIE[0]}"></i>Ordens: ${esc(brl(d.os))}</div><div><i style="background:${COR_SERIE[1]}"></i>Balcão: ${esc(brl(d.vd))}</div><div>Total: <b>${esc(brl(r2(d.os+d.vd)))}</b></div>`;
      tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,x-tip.offsetWidth/2))+"px";};
    r.onmouseenter=r.onfocus=r.onclick=mostra;r.onmouseleave=r.onblur=()=>{tip.hidden=true;};
  });
}

/* ---------- faturamento do MEI ---------- */
/* limite anual: R$ 81 mil até 2026, R$ 110 mil em 2027 e R$ 140 mil a partir de 2028 (LC 238/2026) */
const MEI_LIMITE=a=>a<=2026?81000:a===2027?110000:140000;
/* receita bruta: ordens na data da entrega, vendas na data da venda e receitas avulsas (reembolso não é receita) */
const avulsasMEI=(a,b,mei)=>S.lanc.filter(l=>l.tipo==="receita"&&l.categoria!=="Reembolso"&&noIntervalo(l.data,a,b)&&doMei(l,mei));
const totalMEI=(a,b,mei)=>r2(osEntregues(a,b,mei).reduce((s,o)=>s+(+o.total||0),0)+vendasFeitas(a,b,mei).reduce((s,x)=>s+(+x.total||0),0)+avulsasMEI(a,b,mei).reduce((s,l)=>s+(+l.valor||0),0));
/* limite do CNPJ no ano. No ano de abertura é proporcional: um doze avos por mês, e o mês da abertura conta inteiro
   (LC 123/2006, art. 18-A, § 2º). Um limite próprio só vale se for menor que o da lei. */
function limiteMEI(ano,mei){
  const lei=MEI_LIMITE(ano),cheio=mei&&+mei.limite>0?Math.min(+mei.limite,lei):lei;
  const ab=(mei&&mei.abertura)||"",anoAb=+ab.slice(0,4)||0;
  if(anoAb>ano)return{lim:0,meses:0,ini:13};
  if(anoAb<ano)return{lim:cheio,meses:12,ini:1};
  const ini=+ab.slice(5,7),meses=13-ini;
  return{lim:Math.min(cheio,r2(r2(cheio/12)*meses)),meses,ini};
}
/* ordens e vendas do período sem a resposta sobre a nota; só busca os itens das ordens que podem estar incompletas */
async function semRespostaMEI(a,b){
  if(!S.meiOk)return 0;
  const vendas=vendasFeitas(a,b).filter(x=>+x.total>0&&x.nota_pecas==null).length;
  const duvida=osEntregues(a,b).filter(o=>+o.total>0&&(o.nota_servico==null||o.nota_pecas==null));
  const itens=[];
  for(let i=0;i<duvida.length;i+=200){
    const{data,error}=await supa.from("of_os_itens").select("os_id,tipo,qtd,preco_unit").in("os_id",duvida.slice(i,i+200).map(o=>o.id));
    if(error)return vendas;
    itens.push(...data);
  }
  return vendas+duvida.filter(o=>itens.some(i=>i.os_id===o.id&&(+i.qtd)*(+i.preco_unit)>0&&o[i.tipo==="produto"?"nota_pecas":"nota_servico"]==null)).length;
}
async function mostraSemResposta(v){
  const ano=hojeISO().slice(0,4),n=await semRespostaMEI(ano+"-01-01",ano+"-12-31"),p=v.querySelector("#meipend");
  if(p&&n){p.textContent=n+" venda(s) ou ordem(ns) sem informar se saiu nota.";p.hidden=false;}
}
/* receita do mesmo MEI que não é da oficina (um contrato, por exemplo): só conta para o limite */
const mesesDoAno=a=>Array.from({length:12},(_,i)=>a+"-"+String(i+1).padStart(2,"0"));
const foraDoMes=(m,mei)=>(S.meiFora||[]).filter(f=>f.inicio.slice(0,7)<=m&&(!f.fim||f.fim.slice(0,7)>=m)&&doMei(f,mei));
const foraNoMes=(m,mei)=>r2(foraDoMes(m,mei).reduce((s,f)=>s+(+f.valor||0),0));
const foraNoAno=(a,ate,mei)=>r2(mesesDoAno(a).filter(m=>!ate||m<=ate).reduce((s,m)=>s+foraNoMes(m,mei),0));
function situacaoMEI(ano,mei){
  const atual=+hojeISO().slice(0,4),mesNum=+hojeISO().slice(5,7),{lim,meses,ini}=limiteMEI(ano,mei);
  const fora=foraNoAno(ano,null,mei),foraFeito=foraNoAno(ano,mesAtual(),mei);
  const parte=r2(Math.max(0,lim-fora)),media=meses?r2(parte/meses):0;   // o que sobra do limite para a oficina
  const fat=totalMEI(ano+"-01-01",ano+"-12-31",mei),pct=parte?fat/parte*100:(fat>0?100:0);
  const total=r2(fat+foraFeito);   // já faturado no MEI inteiro
  const falta=r2(Math.max(0,parte-fat)),restam=ano<atual?0:ano>atual?meses:Math.max(0,13-Math.max(mesNum,ini));
  const porMes=restam?r2(falta/restam):0;
  const feitos=mesNum-ini+1,projecao=ano===atual&&fat>0&&feitos>0?r2(fat/feitos*meses):null;
  const antes=mei&&mei.abertura&&+mei.abertura.slice(0,4)>=ano?totalMEI(ano+"-01-01",ano<+mei.abertura.slice(0,4)?ano+"-12-31":addDias(mei.abertura,-1),mei):0;
  let nivel="",aviso="";
  if(antes>0){nivel="danger";aviso="Há "+brl(antes)+" faturado antes da abertura deste CNPJ ("+dataBR(mei.abertura)+"). Confira a data de abertura e o CNPJ dessas ordens e vendas.";}
  else if(total>lim*1.2){nivel="danger";aviso="Passou mais de 20% do limite. Pela regra do MEI, o desenquadramento volta para "+(meses<12?"a abertura do CNPJ":"o começo do ano")+", com impostos atrasados. Procure um contador agora.";}
  else if(total>lim){nivel="danger";aviso="Passou do limite do ano (em até 20%). Pela regra do MEI, há uma guia complementar sobre o excesso e a mudança para ME no ano seguinte. Procure um contador.";}
  else if(fat+fora>lim){nivel="danger";aviso="Somando o que não é da oficina até dezembro, o MEI vai passar do limite de "+brl(lim)+". Fale com um contador.";}
  else if(pct>=80){nivel="warn";aviso=fora?"Atenção: a oficina já usou "+Math.floor(pct)+"% da parte dela no limite.":"Atenção: você já usou "+Math.floor(pct)+"% do limite do ano.";}
  else if(projecao!=null&&projecao>parte){nivel="warn";aviso="No ritmo atual, "+(fora?"a oficina fecharia o ano em "+brl(projecao)+", acima da parte dela.":"o ano fecharia em "+brl(projecao)+", acima do limite.");}
  return{ano,lim,meses,fora,foraFeito,parte,media,fat,total,pct,falta,porMes,projecao,nivel,aviso};
}
const medidorMEI=s=>`<div class="medidor ${s.nivel}" role="img" aria-label="${Math.floor(s.pct)}% usado"><i style="width:${Math.min(100,s.pct)}%"></i></div>`;
function cartaoMEI(){
  if(S.finErro)return "";
  if(temDois())return cartaoMeis(+mesAtual().slice(0,4),true);
  const m=mesAtual(),s=situacaoMEI(+m.slice(0,4),S.meis[0]),noMes=totalMEI(m+"-01",ultimoDia(m));
  const fora27=foraNoAno(2027),media27=r2(Math.max(0,110000-fora27)/12);
  return `<div class="card" style="margin-bottom:16px"><h2>${s.fora?"Limite do MEI para a oficina":"Faturamento do MEI"} em ${s.ano}</h2>
    ${s.aviso?`<div class="msg ${s.nivel==="danger"?"err":"warn"}" style="margin-bottom:10px">${esc(s.aviso)}</div>`:""}
    <p style="margin:0"><b>${esc(brl(s.fat))}</b> de ${esc(brl(s.parte))} no ano (${Math.floor(s.pct)}%)</p>${medidorMEI(s)}
    <p style="margin:0">Em ${esc(nomeMes(m).split(" ")[0].toLowerCase())}: <b>${esc(brl(noMes))}</b> · média ${s.fora?"disponível para a oficina":"do limite por mês"}: ${esc(brl(s.media))}${noMes>s.media?" (acima da média; o que vale é o total do ano)":""}</p>
    ${s.fora?`<p class="sub" style="margin:6px 0 0">Limite do MEI ${esc(brl(s.lim))} menos ${esc(brl(s.fora))} que não é da oficina.</p>`:""}
    ${s.ano<2027?`<p style="margin:8px 0 0;color:var(--n-500)">Em 2027 o limite passa para ${esc(brl(110000))} no ano${fora27?"; para a oficina sobra a média de "+esc(brl(media27))+" por mês":" (média de "+esc(brl(media27))+" por mês)"}.</p>`:""}
    <p id="meipend" style="margin:8px 0 0;color:#6b4600" hidden></p>
    <div class="actbar" style="margin-top:12px"><a class="btn sec" href="#/painel" onclick="PN.aba='mei'">${IC("chart-column","sm")} Ver relatório do MEI</a></div></div>`;
}
/* o relatório oficial é do MEI inteiro: aqui entra também o que não é da oficina, como serviço */
function comFora(r,mes,mei){
  const x={...r};
  foraDoMes(mes,mei).forEach(f=>{const v=+f.valor||0;x[f.com_nota?"serCom":"serSem"]=r2(x[f.com_nota?"serCom":"serSem"]+v);x.ser=r2(x.ser+v);x.total=r2(x.total+v);});
  x.fora=foraNoMes(mes,mei);
  return x;
}
function formMeiFora(item,redesenha,mei){
  const o=item||{descricao:"",valor:null,inicio:"",fim:null,com_nota:true,mei_id:mei&&mei.id||null};
  sheet(`<h2>Receita fora da oficina</h2><p>Para outra atividade no mesmo MEI. Conta só para o limite; não entra na DRE nem no Financeiro.</p>
    <div class="f"><label for="fd">Descrição</label><input id="fd" value="${esc(o.descricao)}" placeholder="Ex.: contrato de outro serviço"></div>
    ${campoMei("fmei",o.mei_id,"CNPJ que recebe")}
    <div class="f"><label for="fv">Valor por mês (R$)</label><input id="fv" inputmode="decimal" value="${o.valor==null?"":esc(money(o.valor))}" placeholder="0,00"></div>
    <div class="grid2"><div class="f"><label for="fi">Primeiro mês</label><input id="fi" type="month" value="${esc((o.inicio||"").slice(0,7))}"></div><div class="f"><label for="ff">Último mês (opcional)</label><input id="ff" type="month" value="${esc((o.fim||"").slice(0,7))}"></div></div>
    <label class="chk"><input type="checkbox" id="fn" ${o.com_nota?"checked":""}> Emito nota fiscal desse valor</label>
    <div id="fm2"></div>
    <div class="actbar"><button class="btn primary" id="fok">Salvar</button>${item?'<button class="btn danger" id="fx">Excluir</button>':""}<button class="btn sec" id="fc2">Cancelar</button></div>`,d=>{
    const erro=t=>{d.querySelector("#fm2").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#fc2").onclick=closeSheet;
    d.querySelector("#fok").onclick=async()=>{
      const desc=d.querySelector("#fd").value.trim(),val=parseMoney(d.querySelector("#fv").value),ini=d.querySelector("#fi").value,fim=d.querySelector("#ff").value;
      if(!desc)return erro("Escreva a descrição.");
      if(val==null||Number.isNaN(val)||val<=0)return erro("Confira o valor por mês, como 1.500,00.");
      if(!/^\d{4}-\d\d$/.test(ini))return erro("Escolha o primeiro mês.");
      if(fim&&(!/^\d{4}-\d\d$/.test(fim)||fim<ini))return erro("O último mês não pode ser antes do primeiro.");
      const meiF=lerMei(d.querySelector("#fmei"),o.mei_id);
      if(temDois()&&!meiF)return erro("Escolha o CNPJ que recebe.");
      const obj={...(S.cnpjOk?{mei_id:meiF}:{}),descricao:desc,valor:r2(val),inicio:ini+"-01",fim:fim?fim+"-01":null,com_nota:d.querySelector("#fn").checked};
      const{data,error}=await(item?supa.from("of_mei_fora").update(obj).eq("id",item.id).select().single():supa.from("of_mei_fora").insert(obj).select().single());
      if(error)return erro(erroBanco(error));
      if(item)Object.assign(item,data);else S.meiFora.push(data);
      closeSheet();toast("Salvo.");redesenha();
    };
    item&&(d.querySelector("#fx").onclick=()=>confirma("Excluir esta receita?","Ela deixa de contar no limite do MEI.","Excluir",async()=>{
      const{error}=await supa.from("of_mei_fora").delete().eq("id",item.id);
      if(error)return toast(erroBanco(error));
      S.meiFora=S.meiFora.filter(z=>z.id!==item.id);toast("Excluída.");redesenha();
    }));
  });
}
/* separa as receitas em comércio e serviço, com e sem nota (modelo do relatório mensal do MEI) */
function calcMEI(ini,fim,D,mei){
  const r={comSem:0,comCom:0,serSem:0,serCom:0,pend:[]};
  const itensDe=new Map();
  D.osIt.forEach(i=>{if(!itensDe.has(i.os_id))itensDe.set(i.os_id,[]);itensDe.get(i.os_id).push(i);});
  osEntregues(ini,fim,mei).forEach(o=>{
    const total=+o.total||0;if(!(total>0))return;
    const it=itensDe.get(o.id)||[],bruto=totalItens(it);
    const pecas=bruto>0?r2(total*totalItens(it.filter(i=>i.tipo==="produto"))/bruto):0,serv=r2(total-pecas);
    r[o.nota_servico===true?"serCom":"serSem"]+=serv;
    r[o.nota_pecas===true?"comCom":"comSem"]+=pecas;
    if((serv>0&&o.nota_servico==null)||(pecas>0&&o.nota_pecas==null))r.pend.push({rot:"Ordem de serviço "+fmtNumOS(o.numero),data:diaLocal(o.entregue_em),valor:total,href:"#/os/"+o.id});
  });
  vendasFeitas(ini,fim,mei).forEach(x=>{
    const total=+x.total||0;if(!(total>0))return;
    r[x.nota_pecas===true?"comCom":"comSem"]+=total;
    if(x.nota_pecas==null)r.pend.push({rot:"Venda "+fmtNumOS(x.numero),data:x.data,valor:total,href:"#/vendas/"+x.id});
  });
  avulsasMEI(ini,fim,mei).forEach(l=>{r.comSem+=+l.valor||0;});
  ["comSem","comCom","serSem","serCom"].forEach(k=>r[k]=r2(r[k]));
  r.com=r2(r.comSem+r.comCom);r.ser=r2(r.serSem+r.serCom);r.total=r2(r.com+r.ser);
  return r;
}
const linhasMEI=r=>[
  ["Revenda de mercadorias (comércio)"],
  ["I – Com dispensa de nota fiscal",r.comSem],["II – Com nota fiscal emitida",r.comCom],["III – Total do comércio (I + II)",r.com,1],
  ["Venda de produtos industrializados (indústria)"],
  ["IV – Com dispensa de nota fiscal",0],["V – Com nota fiscal emitida",0],["VI – Total da indústria (IV + V)",0,1],
  ["Prestação de serviços"],
  ["VII – Com dispensa de nota fiscal",r.serSem],["VIII – Com nota fiscal emitida",r.serCom],["IX – Total dos serviços (VII + VIII)",r.ser,1],
  ["X – Total geral das receitas (III + VI + IX)",r.total,2]
];
function docMEI(r,mes,mei){
  const d=dadosEmp(mei);
  return `<div class="pdoc">${cabDoc("RECEITAS DO MEI",nomeMes(mes),mei)}
    <div class="bx"><b>Relatório mensal das receitas brutas</b><br>CNPJ: ${esc(d.cnpj?fmtDoc(d.cnpj):"")} · Empreendedor individual: ${esc((mei&&mei.titular)||d.razao||d.nome)}</div>
    <table class="pt"><tbody>${linhasMEI(r).map(([rot,v,f])=>v===undefined?`<tr><td colspan="2" style="font-weight:700;background:#eef3fb">${esc(rot)}</td></tr>`:`<tr><td style="${f?"font-weight:700":""}">${esc(rot)}</td><td style="text-align:right;width:130px;${f?"font-weight:700":""}">R$ ${esc(money(v))}</td></tr>`).join("")}</tbody></table>
    ${r.fora?`<div class="bx sm">Os serviços incluem R$ ${esc(money(r.fora))} de outra atividade do mesmo MEI.</div>`:""}
    <div class="bx sm">Anexe a este relatório as notas fiscais de compra e as notas que você emitiu no mês.</div>
    <div class="ass"><div><span></span>Local e data</div><div><span></span>Assinatura do empreendedor</div></div></div>`;
}
function abaMEI(el,acoes,D,redesenha){
  const atual=+hojeISO().slice(0,4);
  if(!PN.ano)PN.ano=Math.max(atual,2027);
  const anos=[...new Set([2026,2027,2028,atual])].sort();
  const mei=temDois()?(meiPorId(PN.mei)||S.meis[0]):S.meis[0];
  const ano=PN.ano,s=situacaoMEI(ano,mei);
  const meses=mesesDoAno(ano);
  if(!PN.mesMei||PN.mesMei.slice(0,4)!==String(ano))PN.mesMei=ano===atual?mesAtual():ano+"-01";
  const porMes=meses.map(m=>({m,...calcMEI(m+"-01",ultimoDia(m),D,mei)}));
  const doAno=calcMEI(ano+"-01-01",ano+"-12-31",D,mei),doMes=comFora(porMes.find(x=>x.m===PN.mesMei),PN.mesMei,mei);
  const sem=semCnpj(ano+"-01-01",ano+"-12-31"),fora=(S.meiFora||[]).filter(f=>doMei(f,mei));
  let acum=0;
  const dir=' style="text-align:right;white-space:nowrap"';
  const kpi=(v,rot)=>`<div class="kpi"><b>${esc(v)}</b><span>${rot}</span></div>`;
  acoes.innerHTML=`<button class="btn sec" id="mei_imp" type="button">${IC("printer","sm")} Imprimir / PDF</button>`;
  el.innerHTML=`${S.meiOk?"":'<div class="msg warn">Para anotar se saiu nota, rode o arquivo supabase-oficina-mei.sql no SQL Editor do Supabase.</div>'}
    ${temDois()?`<div class="chips" id="cmeis">${S.meis.map(m=>`<button type="button" class="chip ${m===mei?"on":""}" data-mei="${esc(m.id)}">${esc(nomeMei(m))}</button>`).join("")}</div>`:""}
    ${sem.length?`<div class="msg err">${sem.length} registro(s) sem CNPJ escolhido, somando ${esc(brl(somaV(sem)))}: ${sem.slice(0,6).map(x=>`<a href="${esc(x.href)}">${esc(x.rot)}</a>`).join(", ")}${sem.length>6?"…":""}. Escolha o CNPJ para entrarem no limite certo.</div>`:""}
    <div class="chips" id="anos">${anos.map(a=>`<button type="button" class="chip ${a===ano?"on":""}" data-ano="${a}">${a}${a>atual?" (previsão)":""}</button>`).join("")}</div>
    ${s.aviso?`<div class="msg ${s.nivel==="danger"?"err":"warn"}">${esc(s.aviso)}</div>`:""}
    <div class="card" style="margin-bottom:12px"><span class="sub">${s.fora?"Oficina em "+ano:"Faturado em "+ano}</span><div style="font:700 40px/1.2 var(--font);color:var(--navy-900)">${esc(brl(s.fat))}</div>${medidorMEI(s)}<span class="sub">${Math.floor(s.pct)}% ${s.fora?"da parte da oficina, que é de "+esc(brl(s.parte)):"do limite de "+esc(brl(s.lim))}</span>${s.fora?`<br><span class="sub">MEI inteiro até agora: ${esc(brl(s.total))} de ${esc(brl(s.lim))}.</span>`:""}</div>
    ${s.meses<12?`<p class="lead">${s.meses?`Limite proporcional: ${s.meses} ${s.meses===1?"mês":"meses"}, porque este CNPJ abriu em ${esc(dataBR(mei.abertura))}.`:`Este CNPJ ainda não estava aberto em ${ano} (abertura em ${esc(dataBR(mei.abertura))}).`}</p>`:""}
    ${ano>=2027?`<p class="sub" style="margin:0 0 12px">Os limites de 2027 em diante estão na LC 238/2026, mas dependem do orçamento do governo. Confirme com o contador.</p>`:""}
    <div class="kpis4 pn">${kpi(brl(s.lim),"Limite do MEI no ano")}${s.fora?kpi(brl(s.fora),"Fora da oficina no ano")+kpi(brl(s.parte),"Sobra para a oficina"):""}${kpi(brl(s.media),s.fora?"Oficina: média por mês":"Média por mês")}${kpi(brl(s.falta),"Ainda pode faturar")}${ano>=atual?kpi(brl(s.porMes),ano>atual?"Por mês no ano":"Por mês até dezembro"):""}${s.projecao!=null?kpi(brl(s.projecao),"Se o ritmo continuar"):""}</div>
    <div class="card" style="margin-bottom:12px"><h2>Mês a mês</h2><div class="tblwrap"><table class="dre"><thead><tr><th>Mês</th>${(s.fora?["Oficina","Fora","Total MEI"]:["Serviços","Peças","Total"]).map(t=>`<th${dir}>${t}</th>`).join("")}<th${dir}>No ano</th></tr></thead><tbody>${porMes.map(x=>{const f=foraNoMes(x.m,mei),tot=r2(x.total+f);acum=r2(acum+tot);return `<tr><td>${esc(curtoMes(x.m))}</td><td${dir}>${esc(money(s.fora?x.total:x.ser))}</td><td${dir}>${esc(money(s.fora?f:x.com))}</td><td${dir}><b>${esc(money(tot))}</b></td><td${dir}>${esc(money(acum))}</td></tr>`;}).join("")}<tr class="final"><td>Ano</td><td${dir}>${esc(money(s.fora?doAno.total:doAno.ser))}</td><td${dir}>${esc(money(s.fora?s.fora:doAno.com))}</td><td${dir}>${esc(money(r2(doAno.total+s.fora)))}</td><td${dir}></td></tr></tbody></table></div>
      <p class="sub" style="margin:8px 0 0">${s.fora?"O que é fora da oficina já aparece em todos os meses combinados, inclusive os que ainda vão chegar. ":""}Passar da média em um mês não é problema; o que vale é o total do ano.</p></div>
    <div class="card" style="margin-bottom:12px"><h2>Fora da oficina (mesmo MEI)</h2>
      ${S.meiForaOk?`${fora.length?`<div class="list" style="margin-bottom:12px">${fora.map(f=>`<button type="button" class="item" data-fora="${f.id}" style="width:100%;text-align:left;background:none;border-width:0 0 1px;font:inherit;cursor:pointer"><div class="grow"><div class="t">${esc(f.descricao)}</div><div class="d">${esc("De "+nomeMes(f.inicio.slice(0,7)).toLowerCase()+(f.fim?" até "+nomeMes(f.fim.slice(0,7)).toLowerCase():", sem data para acabar")+(f.com_nota?" · com nota":" · sem nota"))}</div></div><b>${esc(brl(f.valor))}/mês</b></button>`).join("")}</div>`:`<p style="margin:0 0 12px">Tem outra atividade no mesmo MEI? Informe aqui para o limite da oficina ser descontado.</p>`}<button type="button" class="btn sec" id="nfora">${IC("plus","sm")} Adicionar</button>`:`<p style="margin:0">Para usar, rode o arquivo supabase-oficina-mei-fora.sql no SQL Editor do Supabase.</p>`}</div>
    <div class="card" style="margin-bottom:12px"><h2>Relatório mensal de receitas</h2>
      <div class="f"><label for="mei_mes">Mês</label><select id="mei_mes">${meses.map(m=>`<option value="${m}" ${m===PN.mesMei?"selected":""}>${esc(nomeMes(m))}</option>`).join("")}</select></div>
      <div class="tblwrap"><table class="dre"><tbody>${linhasMEI(doMes).map(([rot,v,f])=>v===undefined?`<tr class="grupo"><td colspan="2">${esc(rot)}</td></tr>`:`<tr class="${f===2?"final":f?"total":""}"><td>${esc(rot)}</td><td${dir}>${esc(money(v))}</td></tr>`).join("")}</tbody></table></div>
      <p class="sub" style="margin:8px 0 0">Pela regra do MEI, este relatório é preenchido até o dia 20 do mês seguinte. Venda sem resposta conta como "sem nota". Receitas avulsas (sucata, outras) entram no comércio.${doMes.fora?" Os serviços incluem "+esc(brl(doMes.fora))+" que não é da oficina, porque o relatório é do MEI inteiro.":""}</p></div>
    ${doAno.pend.length?`<h2 style="font-size:16px">Falta informar se saiu nota (${doAno.pend.length})</h2><div class="list">${doAno.pend.slice(0,30).map(p=>`<a class="item" href="${p.href}"><div class="grow"><div class="t">${esc(p.rot)}</div><div class="d">${esc(dataBR(p.data))}</div></div><b>${esc(brl(p.valor))}</b></a>`).join("")}</div>`:""}`;
  el.querySelectorAll("#anos [data-ano]").forEach(b=>b.onclick=()=>{PN.ano=+b.dataset.ano;redesenha();});
  el.querySelectorAll("#cmeis [data-mei]").forEach(b=>b.onclick=()=>{PN.mei=b.dataset.mei;redesenha();});
  const nf=el.querySelector("#nfora");nf&&(nf.onclick=()=>formMeiFora(null,redesenha,mei));
  el.querySelectorAll("[data-fora]").forEach(b=>b.onclick=()=>formMeiFora(S.meiFora.find(f=>f.id===b.dataset.fora),redesenha));
  el.querySelector("#mei_mes").onchange=e=>{PN.mesMei=e.target.value;redesenha();};
  acoes.querySelector("#mei_imp").onclick=()=>imprimir(docMEI(doMes,PN.mesMei,mei),"size:A4;margin:12mm");
}

/* ---------- a tela ---------- */
async function telaPainel(v){
  if(semTabelasFin(v,"Painel"))return;
  if(!PN.mes)PN.mes=mesAtual();
  v.innerHTML=`<p class="lead">Carregando…</p>`;
  let D;
  try{
    const[osIt,vIt,movs]=await Promise.all([S.osErro?[]:pagina("of_os_itens"),S.estoqueErro?[]:pagina("of_vendas_itens"),S.estoqueErro?[]:pagina("of_estoque_mov")]);
    D={osIt,vIt,movs,patr:[],patrErro:""};
  }catch(e){v.innerHTML=`<div class="msg err">${esc(erroBanco(e))}</div>`;return;}
  try{D.patr=await pagina("of_patrimonio");}
  catch(e){D.patrErro="Para informar caixa, bens e empréstimos, rode o arquivo supabase-oficina-resultados.sql no SQL Editor do Supabase.";}
  if(!location.hash.startsWith("#/painel"))return;
  desenhaPainel(v,D);
}
function desenhaPainel(v,D){
  const comMes=PN.aba==="painel"||PN.aba==="dre";
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Resultados</p><h1>${PN.aba==="dre"?"DRE":PN.aba==="balanco"?"Balanço":PN.aba==="mei"?"Faturamento MEI":"Painel do mês"}</h1></div><div class="actbar" id="pacoes"></div></div>
    <div class="chips" id="abas">${ABAS_PN.map(([k,n])=>`<button class="chip ${PN.aba===k?"on":""}" data-a="${k}" type="button">${n}</button>`).join("")}</div>
    ${comMes?`<div class="row between" style="margin-bottom:12px"><button class="iconbtn" id="mant" aria-label="Mês anterior">${IC("chevron-left")}</button><b style="font:600 18px var(--display);color:var(--navy-900)">${esc(nomeMes(PN.mes))}</b><button class="iconbtn" id="mprox" aria-label="Próximo mês">${IC("chevron-right")}</button></div>`:""}
    <div id="corpo"></div>`;
  v.querySelectorAll("#abas .chip").forEach(b=>b.onclick=()=>{PN.aba=b.dataset.a;desenhaPainel(v,D);});
  if(comMes){
    v.querySelector("#mant").onclick=()=>{PN.mes=somaMes(PN.mes,-1);desenhaPainel(v,D);};
    v.querySelector("#mprox").onclick=()=>{PN.mes=somaMes(PN.mes,1);desenhaPainel(v,D);};
  }
  const corpo=v.querySelector("#corpo"),acoes=v.querySelector("#pacoes");
  ({painel:abaPainel,mei:abaMEI,dre:abaDRE,balanco:abaBalanco})[PN.aba](corpo,acoes,D,()=>desenhaPainel(v,D),v);
}
function abaPainel(el,acoes,D){
  const m=PN.mes,ini=m+"-01",fim=ultimoDia(m),ma=somaMes(m,-1);
  const R=calcRel(ini,fim,D.osIt,D.vIt),A=calcRel(ma+"-01",ultimoDia(ma),D.osIt,D.vIt),dre=calcDRE(ini,fim,D);
  const entraram=S.os.filter(o=>noIntervalo(o.entrada_em,ini,fim)&&o.status!=="cancelado").length;
  const atend=R.osP.length+R.vdP.length;
  const var_=A.fat>0?Math.round((R.fat-A.fat)/A.fat*100):null;
  const comp=var_==null?"sem faturamento em "+curtoMes(ma):`<b style="display:inline;font:600 13px var(--font);color:${var_<0?"var(--danger)":"var(--ok-ink)"}">${var_<0?"▼ ":"▲ +"}${Math.abs(var_)}%</b> sobre ${curtoMes(ma)}${m===mesAtual()?" (o mês ainda não terminou)":""}`;
  const kpi=(val,rot,cor)=>`<div class="kpi"><b${cor?` style="color:${cor}"`:""}>${esc(val)}</b><span>${rot}</span></div>`;
  const serie=[];for(let i=11;i>=0;i--){const k=somaMes(m,-i),a=k+"-01",b=ultimoDia(k);serie.push({m:k,os:somaV(osEntregues(a,b).map(o=>({valor:o.total}))),vd:somaV(vendasFeitas(a,b).map(x=>({valor:x.total})))});}
  const abertas=["entrada","orcamento","aprovado","servico","pronto"].map(k=>({k,n:S.os.filter(o=>o.status===k).length}));
  const maxA=Math.max(1,...abertas.map(a=>a.n));
  const top=(tit,heads,rows,vazio)=>`<div class="card"><h2>${tit}</h2>${rows.length?`<div class="tblwrap"><table><thead><tr>${heads.map((h,i)=>`<th${i?' style="text-align:right"':""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i?' style="text-align:right;white-space:nowrap"':""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:`<p style="margin:0;color:var(--n-500)">${vazio}</p>`}</div>`;
  el.innerHTML=`<div class="card" style="margin-bottom:12px"><span class="sub">Faturamento do mês</span><div style="font:700 48px/1.15 var(--font);color:var(--navy-900)">${esc(brl(R.fat))}</div><span class="sub">${comp}</span></div>
    <div class="kpis4 pn">${kpi(brl(R.fatOS),R.osP.length+" ordem(ns) entregue(s)")}${kpi(brl(R.fatV),R.vdP.length+" venda(s) no balcão")}${kpi(String(entraram),"Ordens que entraram")}${kpi(atend?brl(r2(R.fat/atend)):"—","Valor médio por atendimento")}${kpi(brlS(dre.resultado),"Resultado do mês (DRE)",dre.resultado<0?"var(--danger)":"")}</div>
    ${cartaoMeis(+m.slice(0,4))}
    <div class="card" style="margin-bottom:12px"><h2>Faturamento nos últimos 12 meses</h2>
      <div class="gleg"><span><i style="background:${COR_SERIE[0]}"></i>Ordens de serviço</span><span><i style="background:${COR_SERIE[1]}"></i>Balcão</span></div>
      <div id="graf"></div>
      <details style="margin-top:8px"><summary style="cursor:pointer;color:var(--blue-700)">Ver em tabela</summary><div class="tblwrap" style="margin-top:8px"><table><thead><tr><th>Mês</th><th style="text-align:right">Ordens</th><th style="text-align:right">Balcão</th><th style="text-align:right">Total</th></tr></thead><tbody>${serie.map(d=>`<tr><td>${esc(nomeMes(d.m))}</td><td style="text-align:right">${esc(money(d.os))}</td><td style="text-align:right">${esc(money(d.vd))}</td><td style="text-align:right"><b>${esc(money(r2(d.os+d.vd)))}</b></td></tr>`).join("")}</tbody></table></div></details></div>
    <div class="card" style="margin-bottom:12px"><h2>Ordens em andamento hoje</h2>${abertas.map(a=>`<a class="gbar" href="#/os"><span>${esc(NOME_ST[a.k])}</span><em><i style="width:${a.n/maxA*100}%"></i></em><b>${a.n}</b></a>`).join("")}</div>
    ${top("Serviços mais feitos no mês",["Serviço","Vezes","Valor"],R.servG.slice(0,5).map(s=>[s.k,String(s.n),brl(r2(s.valor))]),"Nenhum serviço entregue neste mês.")}
    <div style="height:12px"></div>
    ${top("Peças mais vendidas no mês",["Peça","Qtd","Valor"],R.pecasG.slice(0,5).map(p=>[p.nome,fmtQtd(p.qtd),brl(r2(p.valor))]),"Nenhuma peça vendida neste mês.")}`;
  graficoMeses(el.querySelector("#graf"),serie);
}
function abaDRE(el,acoes,D){
  const m=PN.mes,ma=somaMes(m,-1),ano=m.slice(0,4);
  const cols=[calcDRE(m+"-01",ultimoDia(m),D),calcDRE(ma+"-01",ultimoDia(ma),D),calcDRE(ano+"-01-01",ultimoDia(m),D)];
  const titulos=[curtoMes(m)+"/"+m.slice(2,4),curtoMes(ma)+"/"+ma.slice(2,4),"Ano "+ano];
  const L=linhasDRE(cols),at=cols[0];
  acoes.innerHTML=`<button class="btn sec" id="pimp" type="button">${IC("printer","sm")} Imprimir / PDF</button>`;
  el.innerHTML=`${at.semCusto?`<div class="msg warn">${at.semCusto} item(ns) vendido(s) neste mês sem preço de custo: o lucro aparece maior que o real.</div>`:""}
    <div class="tblwrap"><table class="dre"><thead><tr><th>Conta (R$)</th>${titulos.map(t=>`<th style="text-align:right">${esc(t)}</th>`).join("")}</tr></thead><tbody>${L.map(l=>`<tr class="${l.tipo}"><td>${esc(l.rot)}</td>${l.vals.map(x=>`<td style="text-align:right;white-space:nowrap${x<0&&(l.tipo==="final"||l.tipo==="total")?";color:var(--danger)":""}">${esc(num2(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="lead" style="margin-top:12px">Margem do mês: <b>${at.liquida>0?Math.round(at.resultado/at.liquida*100)+"%":"—"}</b>. Ordens contam na data da entrega e despesas na data do vencimento, pagas ou não. Compras de peças não são despesa: entram como custo quando a peça é vendida. Despesas com a categoria "Imposto" ou "DAS" aparecem em Impostos.</p>
    <p class="lead">${esc(NOTA_GERENCIAL)}</p>`;
  acoes.querySelector("#pimp").onclick=()=>imprimir(docDRE(L,titulos,m),"size:A4;margin:12mm");
}
const TIPOS_PATR={caixa:["Saldo de caixa e bancos","Quanto havia no começo do dia (dinheiro + contas)","Saldo inicial"],bem:["Bem da oficina","Quanto vale hoje","Ex.: Compressor, bancada de teste, veículo"],divida:["Empréstimo ou financiamento","Quanto ainda falta pagar","Ex.: Empréstimo do banco"]};
function formPatrimonio(tipo,item,D,depois){
  const[titulo,rotValor,exemplo]=TIPOS_PATR[tipo];
  const o=item||{descricao:"",valor:null,data:hojeISO()};
  sheet(`<h2>${titulo}</h2>
    ${tipo==="caixa"?`<p>A partir desta data o sistema soma o que você receber e tira o que pagar.</p>`:`<div class="f"><label for="xd">Descrição</label><input id="xd" value="${esc(o.descricao)}" placeholder="${exemplo}"></div>`}
    <div class="grid2"><div class="f"><label for="xv">${rotValor}</label><input id="xv" inputmode="decimal" value="${o.valor==null?"":esc(money(o.valor))}" placeholder="0,00"></div><div class="f"><label for="xt">Data</label><input id="xt" type="date" value="${esc(o.data||hojeISO())}"></div></div>
    <div id="xm"></div>
    <div class="actbar"><button class="btn primary" id="xok">Salvar</button>${item?'<button class="btn danger" id="xx">Excluir</button>':""}<button class="btn sec" id="xc">Cancelar</button></div>`,d=>{
    const erro=t=>{d.querySelector("#xm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
    d.querySelector("#xc").onclick=closeSheet;
    d.querySelector("#xok").onclick=async()=>{
      const desc=tipo==="caixa"?exemplo:d.querySelector("#xd").value.trim();
      const val=parseMoney(d.querySelector("#xv").value),dt=d.querySelector("#xt").value;
      if(!desc)return erro("Escreva a descrição.");
      if(val==null||Number.isNaN(val)||(tipo!=="caixa"&&val<0))return erro("Confira o valor: use apenas números, como 1.500,00.");
      if(!dt)return erro("Escolha a data.");
      const obj={tipo,descricao:desc,valor:r2(val),data:dt};
      const{data,error}=await(item?supa.from("of_patrimonio").update(obj).eq("id",item.id).select().single():supa.from("of_patrimonio").insert(obj).select().single());
      if(error)return erro(erroBanco(error));
      if(item)Object.assign(item,data);else D.patr.push(data);
      closeSheet();toast("Salvo.");depois();
    };
    item&&(d.querySelector("#xx").onclick=async()=>{
      const{error}=await supa.from("of_patrimonio").delete().eq("id",item.id);
      if(error)return erro(erroBanco(error));
      D.patr.splice(D.patr.indexOf(item),1);closeSheet();toast("Excluído.");depois();
    });
  });
}
function abaBalanco(el,acoes,D,refaz){
  const B=calcBalanco(D.patr),L=linhasBalanco(B);
  acoes.innerHTML=`<button class="btn sec" id="pimp" type="button">${IC("printer","sm")} Imprimir / PDF</button>`;
  const tb=(tit,ls)=>`<div class="card"><h2>${tit}</h2><div class="tblwrap"><table class="dre"><tbody>${ls.map(([r,x,t])=>`<tr class="${t==="total"?"final":t}"><td>${esc(r)}</td><td style="text-align:right;white-space:nowrap">${esc(celBal(x))}</td></tr>`).join("")}</tbody></table></div></div>`;
  const info=[...(B.cx?[B.cx]:[]),...B.bens,...B.dividas];
  el.innerHTML=`<p class="lead">Posição de hoje, ${esc(dataBR(hojeISO()))}: o que a oficina tem (ativo), o que deve (passivo) e o que sobra (patrimônio líquido).</p>
    ${D.patrErro?`<div class="msg warn">${esc(D.patrErro)}</div>`:B.caixa==null?`<div class="msg warn">Informe o saldo de caixa e bancos para o balanço ficar completo.</div>`:""}
    ${B.semCusto?`<div class="msg warn">${B.semCusto} produto(s) em estoque sem preço de custo não entram no valor do estoque.</div>`:""}
    <div class="kpis4 pn"><div class="kpi"><b>${esc(brl(B.ativo))}</b><span>Ativo (o que tem)</span></div><div class="kpi"><b>${esc(brl(B.passivo))}</b><span>Passivo (o que deve)</span></div><div class="kpi"><b style="color:${B.pl<0?"var(--danger)":"var(--ok-ink)"}">${esc(brlS(B.pl))}</b><span>Patrimônio líquido</span></div></div>
    ${D.patrErro?"":`<div class="actbar" style="margin-bottom:12px"><button class="btn sec" data-novo="caixa" type="button">${IC("wallet","sm")} Informar saldo de caixa</button><button class="btn sec" data-novo="bem" type="button">${IC("plus","sm")} Bem</button><button class="btn sec" data-novo="divida" type="button">${IC("plus","sm")} Empréstimo</button></div>`}
    <div class="formgrid">${tb("Ativo",L.ativo)}${tb("Passivo e patrimônio",L.passivo)}</div>
    ${info.length?`<div class="sec-h"><h2>Informado por você (toque para alterar)</h2></div><div class="list">${info.map((p,i)=>`<div class="item" data-x="${i}"><div class="grow"><div class="t">${esc(p.tipo==="caixa"?"Saldo de caixa e bancos":p.descricao)}</div><div class="d">${esc(TIPOS_PATR[p.tipo][0]+" · "+dataBR(p.data))}</div></div><b>${esc(brlS(+p.valor))}</b></div>`).join("")}</div>`:""}
    <p class="lead" style="margin-top:12px">${esc(NOTA_GERENCIAL)}</p>`;
  acoes.querySelector("#pimp").onclick=()=>imprimir(docBalanco(B),"size:A4;margin:12mm");
  el.querySelectorAll("[data-novo]").forEach(b=>b.onclick=()=>formPatrimonio(b.dataset.novo,null,D,refaz));
  el.querySelectorAll("[data-x]").forEach(e=>e.onclick=()=>{const p=info[+e.dataset.x];formPatrimonio(p.tipo,p,D,refaz);});
}

/* ---------- relatórios ---------- */
let RP={pre:"mes",ini:"",fim:"",mei:""};
/* faturamento do período por CNPJ, com e sem nota */
function porCnpj(ini,fim,osIt){
  if(!temDois())return[];
  return[...S.meis,SEM_MEI].map(m=>{const r=calcMEI(ini,fim,{osIt},m);return{m,com:r2(r.comCom+r.serCom),sem:r2(r.comSem+r.serSem),total:r.total};}).filter(x=>x.total>0||(!x.m.sem&&x.m.ativo!==false));
}
function periodoRel(){
  const hoje=hojeISO(),m=hoje.slice(0,7);
  if(RP.pre==="mes")return[m+"-01",ultimoDia(m)];
  if(RP.pre==="passado"){const a=somaMes(m,-1);return[a+"-01",ultimoDia(a)];}
  if(RP.pre==="tres"){return[somaMes(m,-2)+"-01",ultimoDia(m)];}
  if(RP.pre==="ano")return[hoje.slice(0,4)+"-01-01",hoje.slice(0,4)+"-12-31"];
  return[RP.ini||m+"-01",RP.fim||hoje];
}
const agrupa=(arr,chave,fn)=>{const m=new Map();arr.forEach(x=>{const k=chave(x);if(!m.has(k))m.set(k,{k,n:0,qtd:0,valor:0,custo:0});fn(m.get(k),x);});return [...m.values()];};
function calcRel(ini,fim,osIt,vIt,mei){
  const no=d=>d&&d>=ini&&d<=fim;
  const osP=S.os.filter(o=>o.status==="entregue"&&no(diaLocal(o.entregue_em))&&doMei(o,mei));
  const vdP=S.vendas.filter(x=>x.status==="concluida"&&no(x.data)&&doMei(x,mei));
  const osIds=new Set(osP.map(o=>o.id)),vIds=new Set(vdP.map(x=>x.id));
  const itOs=osIt.filter(i=>osIds.has(i.os_id)),itV=vIt.filter(i=>vIds.has(i.venda_id));
  const custoProd=id=>{const p=id&&prodPorId(id);return p&&p.preco_custo!=null?+p.preco_custo:null;};
  let custo=0,semCusto=0;
  const pecas=[];
  itOs.filter(i=>i.tipo==="produto").forEach(i=>{const c=custoProd(i.produto_id);if(c==null)semCusto++;else custo+=(+i.qtd)*c;pecas.push({k:i.produto_id||i.descricao,nome:i.descricao,qtd:+i.qtd,valor:r2(i.qtd*i.preco_unit),custo:c==null?0:r2(i.qtd*c)});});
  itV.filter(i=>i.produto_id).forEach(i=>{const c=i.custo_unit!=null?+i.custo_unit:custoProd(i.produto_id);if(c==null)semCusto++;else custo+=(+i.qtd)*c;pecas.push({k:i.produto_id,nome:i.descricao,qtd:+i.qtd,valor:r2(i.qtd*i.preco_unit),custo:c==null?0:r2(i.qtd*c)});});
  custo=r2(custo);
  const fatOS=somaV(osP.map(o=>({valor:o.total}))),fatV=somaV(vdP.map(x=>({valor:x.total})));
  const fat=r2(fatOS+fatV);
  // despesas e compras são da oficina toda: com um CNPJ escolhido, ficam de fora
  const lancP=S.lanc.filter(l=>no(l.data)&&(!mei||(l.tipo==="receita"&&doMei(l,mei))));
  const desp=somaV(lancP.filter(l=>l.tipo==="despesa")),outras=somaV(lancP.filter(l=>l.tipo==="receita"));
  const lucro=r2(fat-custo);
  const dias=osP.map(o=>Math.round((new Date(diaLocal(o.entregue_em)+"T12:00:00")-new Date(o.entrada_em+"T12:00:00"))/86400000)).filter(n=>n>=0);
  const pecasG=agrupa(pecas,p=>p.k,(a,p)=>{a.nome=p.nome;a.qtd+=p.qtd;a.valor+=p.valor;a.custo+=p.custo;}).sort((a,b)=>b.valor-a.valor);
  const servG=agrupa(itOs.filter(i=>i.tipo==="servico"),i=>i.descricao,(a,i)=>{a.n++;a.qtd+=+i.qtd;a.valor+=i.qtd*i.preco_unit;}).sort((a,b)=>b.valor-a.valor);
  const cliG=agrupa([...osP.map(o=>({c:o.cliente_id,v:+o.total})),...vdP.filter(x=>x.cliente_id).map(x=>({c:x.cliente_id,v:+x.total}))],x=>x.c,(a,x)=>{a.n++;a.valor+=x.v;}).sort((a,b)=>b.valor-a.valor);
  const pagos=movimentos().filter(m=>m.pago&&no(m.data)&&(!mei||(m.sent==="in"&&doMei(m.obj,mei))));
  const formas=agrupa(pagos.filter(m=>m.sent==="in"),m=>m.forma||"Não informada",(a,m)=>{a.n++;a.valor+=m.valor;}).sort((a,b)=>b.valor-a.valor);
  const cats=agrupa(lancP.filter(l=>l.tipo==="despesa"),l=>l.categoria||"Sem categoria",(a,l)=>{a.n++;a.valor+=+l.valor;}).sort((a,b)=>b.valor-a.valor);
  const linhas=["leve","pesada"].map(ln=>{const o=osP.filter(x=>x.linha===ln);return{k:ln,n:o.length,valor:somaV(o.map(x=>({valor:x.total})))};});
  const compraP=mei?[]:S.compras.filter(c=>no(c.data));
  return{osP,vdP,fat,fatOS,fatV,custo,semCusto,lucro,desp,outras,resultado:r2(lucro+outras-desp),pecasG,servG,cliG,formas,cats,linhas,
    retornos:osP.filter(o=>o.tipo==="retorno").length,prazo:dias.length?Math.round(dias.reduce((s,n)=>s+n,0)/dias.length*10)/10:null,comprasTotal:somaV(compraP)};
}
function serie6(mei){
  const m0=mesAtual(),out=[];
  for(let i=5;i>=0;i--){
    const m=somaMes(m0,-i),a=m+"-01",b=ultimoDia(m);
    const f=r2(osEntregues(a,b,mei).reduce((s,o)=>s+(+o.total||0),0)+vendasFeitas(a,b,mei).reduce((s,x)=>s+(+x.total||0),0));
    out.push({m,f});
  }
  return out;
}
function docRelatorio(R,ini,fim,nomeCliId,mei,PC){
  const e=S.empresa||{},d=dadosEmp(mei);
  const tb=(tit,heads,rows)=>rows.length?`<h3 class="ptit">${esc(tit)}</h3><table class="pt"><thead><tr>${heads.map(([h,r])=>`<th${r?' style="text-align:right"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${heads[i][1]?' style="text-align:right"':""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`:"";
  const kp=(k,v,cor)=>`<div class="pk"><span>${esc(k)}</span><b${cor?` style="color:${cor}"`:""}>${esc(v)}</b></div>`;
  return `<div class="pdoc"><div class="ph1">${logoDoc()}<div class="pinfo"><div class="emp">${esc(d.nome)}</div>${temDois()&&d.razao?`<div>${esc(d.razao)}</div>`:""}<div>${esc([mei&&mei.sem?"Registros sem CNPJ escolhido":d.doc,d.fone].filter(Boolean).join(" · "))}</div><div>${esc(d.end)}</div></div>
    <div class="num"><div class="t">Relatório</div><div class="n2">${esc(dataBR(ini))}<br>a ${esc(dataBR(fim))}</div><div>Emitido em ${esc(new Date().toLocaleDateString("pt-BR"))}</div></div></div>
    <div class="pks">${kp("Faturamento",brl(R.fat))}${kp("Custo das peças",brl(R.custo))}${kp("Lucro bruto"+(R.fat>0?" ("+Math.round(R.lucro/R.fat*100)+"%)":""),brl(R.lucro))}${mei?kp("Receitas avulsas",brl(R.outras)):kp("Despesas",brl(R.desp))+kp("Resultado estimado",brlS(R.resultado),R.resultado<0?"#e2453c":"#006b3c")}${kp("Ordens · vendas",R.osP.length+" · "+R.vdP.length)}</div>
    <div class="bx sm">${mei?"Relatório de um CNPJ só. Despesas e compras são da oficina toda e não aparecem aqui.":`Resultado estimado = faturamento − custo das peças usadas − despesas${R.outras?" + receitas avulsas ("+esc(brl(R.outras))+")":""}.`} O faturamento conta as ordens pela data de entrega e as vendas pela data da venda.${R.semCusto?" Atenção: "+R.semCusto+" item(ns) vendido(s) sem preço de custo; o lucro pode estar acima do real.":""}</div>
    ${tb("Por CNPJ (com receitas avulsas)",[["CNPJ"],["Com nota",1],["Sem nota",1],["Total",1]],(PC||[]).map(x=>[nomeMei(x.m)+(x.m.cnpj?" · "+fmtDoc(x.m.cnpj):""),brl(x.com),brl(x.sem),brl(x.total)]))}
    ${tb("Por linha",[["Origem"],["Ordens",1],["Faturamento",1],["Ticket médio",1]],[...R.linhas.map(l=>[l.k==="leve"?"Linha leve":"Linha pesada",String(l.n),brl(l.valor),l.n?brl(r2(l.valor/l.n)):"—"]),["Balcão",String(R.vdP.length),brl(R.fatV),R.vdP.length?brl(r2(R.fatV/R.vdP.length)):"—"]])}
    ${tb("Serviços mais realizados",[["Serviço"],["Vezes",1],["Valor",1]],R.servG.slice(0,10).map(s=>[s.k,String(s.n),brl(r2(s.valor))]))}
    ${tb("Peças mais vendidas",[["Peça"],["Qtd",1],["Valor",1],["Lucro",1]],R.pecasG.slice(0,10).map(p=>[p.nome,fmtQtd(p.qtd),brl(r2(p.valor)),brl(r2(p.valor-p.custo))]))}
    ${tb("Melhores clientes",[["Cliente"],["Ordens e vendas",1],["Valor",1]],R.cliG.slice(0,10).map(c=>[nomeCliId(c.k),String(c.n),brl(r2(c.valor))]))}
    ${tb("Recebido por forma de pagamento",[["Forma"],["Recebimentos",1],["Valor",1]],R.formas.map(f=>[f.k,String(f.n),brl(r2(f.valor))]))}
    ${tb("Despesas por categoria",[["Categoria"],["Lançamentos",1],["Valor",1]],R.cats.map(c=>[c.k,String(c.n),brl(r2(c.valor))]))}
    <div class="rod">Relatório gerado pelo Banheza Oficina${e.whatsapp?" · WhatsApp "+esc(fmtTel(e.whatsapp)):""}</div></div>`;
}
async function telaRelatorios(v){
  if(semTabelasFin(v,"Relatórios"))return;
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Relatórios</h1></div></div><p class="lead">Carregando…</p>`;
  let osIt=[],vIt=[];
  try{[osIt,vIt]=await Promise.all([S.osErro?[]:pagina("of_os_itens"),S.estoqueErro?[]:pagina("of_vendas_itens")]);}
  catch(e){v.innerHTML=`<div class="msg err">${esc(erroBanco(e))}</div>`;return;}
  if(!/^#\/relatorios/.test(location.hash))return;
  const PRE=[["mes","Este mês"],["passado","Mês passado"],["tres","Últimos 3 meses"],["ano","Este ano"],["outro","Escolher datas"]];
  const tab=(heads,rows,vazio)=>rows.length?`<div class="tblwrap"><table><thead><tr>${heads.map(([h,r])=>`<th${r?' style="text-align:right"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${heads[i][1]?' style="text-align:right;white-space:nowrap"':""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:`<p style="margin:0;color:var(--n-500)">${esc(vazio||"Sem dados neste período.")}</p>`;
  const nomeCliId=id=>{const c=cliPorId(id);return c?nomeCli(c):"(cliente removido)";};
  let R=null;
  const desenha=()=>{
    const[ini,fim]=periodoRel();
    const mei=!temDois()||!RP.mei?undefined:RP.mei==="sem"?SEM_MEI:(meiPorId(RP.mei)||undefined);
    R=calcRel(ini,fim,osIt,vIt,mei);
    const PC=mei?[]:porCnpj(ini,fim,osIt);
    const s6=serie6(mei),mx=Math.max(1,...s6.map(x=>x.f));
    const tk=R.osP.length?r2(R.fatOS/R.osP.length):null;
    v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Relatórios</h1></div><div class="actbar"><button class="btn sec" id="pdfrel">${IC("printer","sm")} Imprimir / PDF</button><button class="btn sec" id="xl">${IC("download","sm")} Baixar relatório (.xlsx)</button></div></div>
      <div class="chips" id="chips">${PRE.map(([k,n])=>`<button class="chip ${RP.pre===k?"on":""}" data-p="${k}">${n}</button>`).join("")}</div>
      ${temDois()?`<div class="chips" id="cmeis">${[["","Todos os CNPJs"],...S.meis.map(m=>[m.id,nomeMei(m)]),...(RP.mei==="sem"||semCnpj(ini,fim).length?[["sem","Sem CNPJ"]]:[])].map(([k,n])=>`<button class="chip ${RP.mei===k?"on":""}" data-mei="${esc(k)}" type="button">${esc(n)}</button>`).join("")}</div>`:""}
      ${RP.pre==="outro"?`<div class="grid2" style="max-width:420px;margin-bottom:12px"><div class="f"><label for="ri">De</label><input id="ri" type="date" value="${esc(ini)}"></div><div class="f"><label for="rf">Até</label><input id="rf" type="date" value="${esc(fim)}"></div></div>`:""}
      <p class="lead">${esc(dataBR(ini))} a ${esc(dataBR(fim))}. O faturamento conta as ordens pela data de entrega e as vendas pela data da venda, mesmo que ainda não tenham sido pagas.</p>
      <div class="kpis4">
        <div class="kpi"><b>${esc(brl(R.fat))}</b><span>Faturamento (${R.osP.length} ordens · ${R.vdP.length} vendas)</span></div>
        <div class="kpi"><b>${esc(brl(R.custo))}</b><span>Custo das peças usadas</span></div>
        <div class="kpi"><b>${esc(brl(R.lucro))}</b><span>Lucro bruto${R.fat>0?" ("+Math.round(R.lucro/R.fat*100)+"%)":""}</span></div>
        ${mei?`<div class="kpi"><b>${esc(brl(R.outras))}</b><span>Receitas avulsas</span></div>`:`<div class="kpi"><b>${esc(brl(R.desp))}</b><span>Despesas lançadas</span></div>
        <div class="kpi"><b style="color:${R.resultado<0?"var(--danger)":"var(--ok-ink)"}">${esc(brlS(R.resultado))}</b><span>Resultado estimado</span></div>`}
      </div>
      ${R.semCusto?`<div class="msg warn">${R.semCusto} ${R.semCusto===1?"item vendido está":"itens vendidos estão"} sem preço de custo cadastrado, então o custo e o lucro podem estar mais otimistas do que a realidade. Preencha o custo nos produtos ou registre as compras.</div>`:""}
      ${mei?`<p class="lead" style="margin:-4px 0 16px">Despesas e compras são da oficina toda. Para ver o resultado, escolha "Todos os CNPJs".</p>`:`<p class="lead" style="margin:-4px 0 16px">Resultado estimado = faturamento − custo das peças usadas − despesas${R.outras?" + receitas avulsas ("+esc(brl(R.outras))+")":""}. Compras de mercadoria do período: ${esc(brl(R.comprasTotal))} (já contam no custo quando a peça é usada). Para ver o dinheiro que entrou e saiu de verdade, use o <a href="#/financeiro">Financeiro</a>.</p>`}
      <div class="dash">
        ${PC.length?`<div class="card"><h2>Por CNPJ</h2>${tab([["CNPJ"],["Com nota",1],["Sem nota",1],["Total",1]],PC.map(x=>[esc(nomeMei(x.m)),esc(brl(x.com)),esc(brl(x.sem)),`<b>${esc(brl(x.total))}</b>`]))}<p class="sub" style="margin:8px 0 0">Inclui as receitas avulsas. Sem resposta conta como sem nota.</p></div>`:""}
        <div class="card"><h2>Faturamento nos últimos 6 meses</h2><div style="display:flex;align-items:flex-end;gap:10px;height:150px;padding-top:8px">${s6.map(x=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0"><span style="font:600 11px var(--font);color:var(--n-600);white-space:nowrap">${x.f?esc(brl(x.f).replace("R$ ","")):""}</span><div title="${esc(nomeMes(x.m)+": "+brl(x.f))}" style="width:100%;max-width:44px;border-radius:8px 8px 0 0;background:${x.m===mesAtual()?"var(--blue-700)":"var(--cyan-100)"};height:${Math.max(3,Math.round(x.f/mx*100))}px;margin-top:4px"></div><span style="font:500 11px var(--font);color:var(--n-500);margin-top:6px">${esc(nomeMes(x.m).slice(0,3).toLowerCase())}</span></div>`).join("")}</div></div>
        <div class="card"><h2>Por linha</h2>${tab([["Origem"],["Ordens",1],["Faturamento",1],["Ticket médio",1]],[...R.linhas.map(l=>[l.k==="leve"?"Linha leve":"Linha pesada",String(l.n),esc(brl(l.valor)),l.n?esc(brl(r2(l.valor/l.n))):"—"]),["Balcão",String(R.vdP.length),esc(brl(R.fatV)),R.vdP.length?esc(brl(r2(R.fatV/R.vdP.length))):"—"]])}
          <p style="margin:12px 0 0;color:var(--n-600)">${R.prazo==null?"":"Prazo médio entre a entrada e a entrega: <b>"+String(R.prazo).replace(".",",")+" dias</b>. "}Retornos em garantia entre as entregues: <b>${R.retornos}</b>${R.osP.length?" ("+Math.round(R.retornos/R.osP.length*100)+"%)":""}.</p></div>
        <div class="card"><h2>Serviços mais realizados</h2>${tab([["Serviço"],["Vezes",1],["Valor",1]],R.servG.slice(0,10).map(s=>[esc(s.k),String(s.n),esc(brl(r2(s.valor)))]),"Nenhum serviço entregue neste período.")}</div>
        <div class="card"><h2>Peças mais vendidas</h2>${tab([["Peça"],["Qtd",1],["Valor",1],["Lucro",1]],R.pecasG.slice(0,10).map(p=>[esc(p.nome),esc(fmtQtd(p.qtd)),esc(brl(r2(p.valor))),esc(brl(r2(p.valor-p.custo)))]),"Nenhuma peça vendida neste período.")}</div>
        <div class="card"><h2>Melhores clientes</h2>${tab([["Cliente"],["Ordens e vendas",1],["Valor",1]],R.cliG.slice(0,10).map(c=>[esc(nomeCliId(c.k)),String(c.n),esc(brl(r2(c.valor)))]),"Sem movimento neste período.")}</div>
        <div class="card"><h2>Recebido por forma de pagamento</h2>${tab([["Forma"],["Recebimentos",1],["Valor",1]],R.formas.map(f=>[esc(f.k),String(f.n),esc(brl(r2(f.valor)))]),"Nenhum recebimento neste período.")}</div>
        ${mei?"":`<div class="card"><h2>Despesas por categoria</h2>${tab([["Categoria"],["Lançamentos",1],["Valor",1]],R.cats.map(c=>[esc(c.k),String(c.n),esc(brl(r2(c.valor)))]),"Nenhuma despesa lançada neste período.")}</div>`}
      </div>`;
    v.querySelectorAll("#chips .chip").forEach(b=>b.onclick=()=>{RP.pre=b.dataset.p;if(RP.pre==="outro"&&!RP.ini){const[a,z]=periodoRel();RP.ini=a;RP.fim=z;}desenha();});
    v.querySelectorAll("#cmeis .chip").forEach(b=>b.onclick=()=>{RP.mei=b.dataset.mei;desenha();});
    const ri=v.querySelector("#ri"),rf=v.querySelector("#rf");
    if(ri){ri.onchange=()=>{RP.ini=ri.value;desenha();};rf.onchange=()=>{RP.fim=rf.value;desenha();};}
    v.querySelector("#pdfrel").onclick=()=>imprimir(docRelatorio(R,ini,fim,nomeCliId,mei,PC),"size:A4;margin:12mm");
    v.querySelector("#xl").onclick=async()=>{
      const b=v.querySelector("#xl");b.disabled=true;
      try{
        const X=await carregaXLSX();const wb=X.utils.book_new();
        const add=(n,l)=>X.utils.book_append_sheet(wb,X.utils.json_to_sheet(l.length?l:[{}]),n);
        add("Resumo",[{Período:dataBR(ini)+" a "+dataBR(fim),...(temDois()?{CNPJ:mei?nomeMei(mei):"Todos"}:{}),Faturamento:R.fat,"Faturamento ordens":R.fatOS,"Faturamento balcão":R.fatV,"Custo das peças":R.custo,"Lucro bruto":R.lucro,"Receitas avulsas":R.outras,...(mei?{}:{Despesas:R.desp,"Resultado estimado":R.resultado}),"Ordens entregues":R.osP.length,"Vendas balcão":R.vdP.length,"Retornos em garantia":R.retornos,"Prazo médio (dias)":R.prazo}]);
        if(PC.length)add("Por CNPJ",PC.map(x=>({Nome:nomeMei(x.m),CNPJ:x.m.cnpj?fmtDoc(x.m.cnpj):"","Com nota":x.com,"Sem nota":x.sem,Total:x.total})));
        add("Serviços",R.servG.map(s=>({Serviço:s.k,Vezes:s.n,Quantidade:s.qtd,Valor:r2(s.valor)})));
        add("Peças",R.pecasG.map(p=>({Peça:p.nome,Quantidade:p.qtd,Valor:r2(p.valor),Custo:r2(p.custo),Lucro:r2(p.valor-p.custo)})));
        add("Clientes",R.cliG.map(c=>({Cliente:nomeCliId(c.k),"Ordens e vendas":c.n,Valor:r2(c.valor)})));
        add("Formas de pagamento",R.formas.map(f=>({Forma:f.k,Recebimentos:f.n,Valor:r2(f.valor)})));
        if(!mei)add("Despesas",R.cats.map(c=>({Categoria:c.k,Lançamentos:c.n,Valor:r2(c.valor)})));
        X.writeFile(wb,"oficina-relatorio-"+ini+"-a-"+fim+".xlsx");
      }catch(e){toast("Não foi possível gerar a planilha. Confira a internet e tente de novo.");}
      b.disabled=false;
    };
  };
  desenha();
}

/* ===================== notas fiscais (Bling) ===================== */
const SIT_NOTA={rascunho:["Rascunho no Bling","warn"],enviando:["Enviando…","warn"],emitida:["Emitida","good"],rejeitada:["Rejeitada","crit"],cancelada:["Cancelada",""],outra:["Ver no Bling",""]};
const NOME_TIPO_NOTA={nfse:"NFS-e (serviços)",nfe:"NF-e (peças)"};
async function carregarFiscal(){
  try{S.notas=await pagina("of_notas");S.fiscalErro="";}
  catch(e){S.notas=[];S.fiscalErro=erroBanco(e);}
}
async function chamaBling(acao,extra){
  let r;
  try{r=await supa.functions.invoke("oficina-bling",{body:{acao,...(extra||{})}});}catch(e){r={error:e};}
  if(r.error)throw new Error("Não foi possível falar com o servidor das notas. Confira a internet e se a função oficina-bling foi publicada no Supabase (veja o passo 1f do SETUP-OFICINA.md).");
  if(!r.data||r.data.ok===false)throw new Error((r.data&&r.data.erro)||"Não foi possível concluir. Tente de novo.");
  return r.data;
}
const notaDe=(tipo,origem,id)=>S.notas.find(n=>n.tipo===tipo&&n.origem===origem&&n.origem_id===id&&n.situacao!=="cancelada");
const guardaNota=n=>{if(!n)return;const i=S.notas.findIndex(z=>z.id===n.id);if(i>=0)S.notas[i]=n;else S.notas.push(n);};
const erroSheet=(msg,titulo)=>sheet(`<h2>${esc(titulo||"Não foi possível")}</h2><p>${esc(msg)}</p><div class="actbar"><button class="btn primary" id="ok">Entendi</button></div>`,d=>{d.querySelector("#ok").onclick=closeSheet;});
const confirmaP=(titulo,texto,rotulo,fn)=>sheet(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="actbar"><button class="btn primary" id="cs">${esc(rotulo)}</button><button class="btn sec" id="cn">Cancelar</button></div>`,d=>{d.querySelector("#cn").onclick=closeSheet;d.querySelector("#cs").onclick=()=>{closeSheet();fn();};});
const nomeCliSeg=id=>{const c=cliPorId(id);return c?nomeCli(c):"";};
const rotuloOrigem=n=>{
  if(n.origem==="os"){const o=S.os.find(z=>z.id===n.origem_id);return{t:"Ordem "+(o?fmtNumOS(o.numero):""),c:o?nomeCliSeg(o.cliente_id):"",h:"#/os/"+n.origem_id};}
  const x=S.vendas.find(z=>z.id===n.origem_id);return{t:"Venda "+(x?fmtNumOS(x.numero):""),c:x?(x.cliente_nome||""):"",h:"#/vendas/"+n.origem_id};
};
let criandoNota=false;
/* o Bling conectado é de um CNPJ só: não deixa criar nota de um trabalho feito pelo outro CNPJ (o servidor confere de novo) */
async function confereBling(origem,id){
  const x=(origem==="os"?S.os:S.vendas).find(z=>z.id===id),mei=x&&meiDe(x);
  if(!S.cnpjOk||!mei)return;
  if(mei.sem)throw new Error("Escolha primeiro o CNPJ que faz este trabalho.");
  if(!mei.cnpj)throw new Error("Preencha o CNPJ de "+nomeMei(mei)+" em Minha empresa.");
  const st=await chamaBling("status");
  if(!st.conectado)throw new Error("O Bling ainda não está conectado. Toque em Conectar ao Bling na tela Notas fiscais.");
  if(dig(st.conta_cnpj)!==mei.cnpj)throw new Error("O Bling conectado é "+(st.conta_cnpj?"do CNPJ "+fmtDoc(st.conta_cnpj):"de uma conta sem CNPJ identificado")+", mas este trabalho é do CNPJ "+fmtDoc(mei.cnpj)+" ("+nomeMei(mei)+"). A nota não foi criada. Emita no emissor deste CNPJ e anote o número aqui.");
}
function criarNotaApp(tipo,origem,id,depois,antes){
  if(S.fiscalErro)return erroSheet(S.fiscalErro);
  confirmaP("Criar "+NOME_TIPO_NOTA[tipo]+" no Bling?","O app cria a nota no Bling já preenchida com o cliente e os itens, como rascunho. Nada é enviado para a prefeitura nem para a Sefaz agora: você confere e emite depois, na tela Notas fiscais ou no próprio Bling.","Criar rascunho",async()=>{
    if(criandoNota)return;criandoNota=true;
    toast("Criando a nota no Bling… pode levar alguns segundos.");
    try{
      if(antes){const ok=await antes();if(!ok)return;}
      await confereBling(origem,id);
      const d=await chamaBling("criar",{tipo,origem,id});
      guardaNota(d.nota);
      toast("Rascunho criado no Bling. Confira e emita na tela Notas fiscais.");
      depois&&depois();
    }catch(e){erroSheet(e.message,"A nota não foi criada");}
    finally{criandoNota=false;}
  });
}

/* ---------- tela Notas fiscais ---------- */
let FISC={st:null,nat:null};
function telaFiscal(v){
  const qs=new URLSearchParams(location.search);
  if(qs.get("bling")){
    const ok=qs.get("bling")==="conectado",msg=qs.get("msg");
    history.replaceState(null,"",location.pathname+location.hash);
    if(ok)toast("Bling conectado. Confira abaixo se é a conta certa.");else erroSheet(msg||"Não foi possível conectar o Bling.","Conexão com o Bling");
  }
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Oficina</p><h1>Notas fiscais</h1></div><div class="actbar"><a class="btn sec" href="https://www.bling.com.br/" target="_blank" rel="noopener">${IC("external-link","sm")} Abrir o Bling</a></div></div>
    ${S.fiscalErro?`<div class="msg err">${esc(S.fiscalErro)}</div>`:`
    <p class="lead">O app prepara as notas e o Bling as emite. Nada é transmitido sem o seu OK: primeiro vira rascunho no Bling.</p>
    ${temDois()?`<div class="msg info">O Bling conecta uma conta, de um CNPJ só. O app não cria nota no Bling para trabalho feito pelo outro CNPJ: nesse caso, emita no emissor dele e anote o número na ordem ou na venda.</div>`:""}
    <div class="dash"><div class="card" id="cx"><h2>Conexão com o Bling</h2><p>Verificando…</p></div>
      <div class="card" id="cfg"></div></div>
    <div id="pend"></div><div class="sec-h"><h2>Notas criadas</h2></div><div id="lista"></div>`}`;
  if(S.fiscalErro)return;
  const e=S.empresa||{};
  /* conexão */
  const cx=v.querySelector("#cx");
  const pintaCx=()=>{
    const s=FISC.st;let h="<h2>Conexão com o Bling</h2>";
    if(!s)h+="<p>Verificando…</p>";
    else if(s.erro)h+=`<div class="msg err">${esc(s.erro)}</div><div class="actbar"><button class="btn sec" id="rx">Tentar de novo</button></div>`;
    else if(s.conectado)h+=`<p><span class="badge good">Conectado</span> ${s.conta_nome?"Conta: <b>"+esc(s.conta_nome)+"</b>":"Conta ainda não identificada"}${s.conta_cnpj?" · CNPJ "+esc(fmtDoc(s.conta_cnpj)):""}</p><p style="color:var(--n-600)">Confira se é a conta do Bling que emite as notas da oficina. Se for outra, desconecte e conecte de novo.</p>${s.ultimo_erro?`<div class="msg warn">${esc(s.ultimo_erro)}</div>`:""}<div class="actbar"><button class="btn sec" id="cc">Reconectar</button><button class="btn danger" id="cd">Desconectar</button></div>`;
    else h+=`<p>O Bling ainda não está conectado.</p>${s.preparado?"":`<div class="msg warn">Antes de conectar, é preciso criar o aplicativo no Bling e os Secrets no Supabase. O passo a passo está no arquivo SETUP-OFICINA.md (passo 1f).</div>`}<div class="actbar"><button class="btn primary" id="cc" ${s.preparado?"":"disabled"}>Conectar ao Bling</button></div>`;
    cx.innerHTML=h;
    const rx=cx.querySelector("#rx");rx&&(rx.onclick=carregaSt);
    const cc=cx.querySelector("#cc");cc&&(cc.onclick=()=>confirmaP("Conectar ao Bling","O Bling vai abrir e pedir para você autorizar o aplicativo \"Banheza Oficina\". Ele usa a conta do Bling que estiver aberta neste navegador. Depois de voltar, confira o nome e o CNPJ da conta mostrados aqui.","Ir para o Bling",async()=>{
      try{const d=await chamaBling("autorizar");window.location.href=d.url;}catch(er){erroSheet(er.message,"Conexão com o Bling");}
    }));
    const cd=cx.querySelector("#cd");cd&&(cd.onclick=()=>confirma("Desconectar o Bling?","O app deixa de falar com o Bling. As notas já criadas continuam no Bling e nesta lista.","Desconectar",async()=>{
      try{await chamaBling("desconectar");toast("Bling desconectado.");FISC.st=null;pintaCx();carregaSt();}catch(er){erroSheet(er.message);}
    }));
  };
  const carregaSt=()=>{FISC.st=null;pintaCx();chamaBling("status").then(d=>{FISC.st=d;pintaCx();}).catch(er=>{FISC.st={erro:er.message};pintaCx();});};
  /* dados fiscais */
  const cfg=v.querySelector("#cfg");
  const pintaCfg=()=>{
    const nats=FISC.nat||[];
    const atual=e.fiscal_natureza_id?[{id:e.fiscal_natureza_id,descricao:e.fiscal_natureza_nome||("Natureza "+e.fiscal_natureza_id)}]:[];
    const lista=[...atual,...nats.filter(n=>!atual.some(a=>a.id===n.id))];
    cfg.innerHTML=`<h2>Dados fiscais</h2><p style="color:var(--n-600)">Peça ao seu contador estes dados. Eles valem para todas as notas.</p>
      <div class="f"><label for="fn">Natureza de operação (NF-e)</label><div class="row"><select id="fn" style="flex:1"><option value="">Escolha…</option>${lista.map(n=>`<option value="${n.id}" ${String(n.id)===String(e.fiscal_natureza_id||"")?"selected":""}>${esc(n.descricao)}</option>`).join("")}</select><button class="btn sec sm" id="fb" type="button">Buscar no Bling</button></div><span class="hint">Lista vinda do cadastro de naturezas do Bling (ex.: Venda de mercadorias).</span></div>
      <div class="grid2"><div class="f"><label for="fs">Código do serviço (NFS-e)</label><input id="fs" value="${esc(e.fiscal_servico_codigo||"")}" placeholder="Ex.: 14.01"></div><div class="f"><label for="fc">NCM padrão das peças</label><input id="fc" inputmode="numeric" value="${esc(e.fiscal_ncm_padrao||"")}" placeholder="8 números"><span class="hint">Usado quando a peça não tem NCM próprio.</span></div></div>
      <div class="f"><label for="fd">Texto complementar da NFS-e (opcional)</label><input id="fd" value="${esc(e.fiscal_servico_desc||"")}" placeholder="Ex.: Serviço de manutenção de radiadores"></div>
      <div id="fm"></div><div class="actbar"><button class="btn primary" id="fx">Salvar dados fiscais</button></div>`;
    cfg.querySelector("#fb").onclick=async()=>{
      const b=cfg.querySelector("#fb");b.disabled=true;b.textContent="Buscando…";
      try{const d=await chamaBling("opcoes");FISC.nat=d.naturezas;pintaCfg();toast(d.naturezas.length+" naturezas encontradas.");}
      catch(er){b.disabled=false;b.textContent="Buscar no Bling";erroSheet(er.message,"Natureza de operação");}
    };
    cfg.querySelector("#fx").onclick=async()=>{
      const m=t=>{cfg.querySelector("#fm").innerHTML=`<div class="msg err">${esc(t)}</div>`;};
      const ncm=dig(cfg.querySelector("#fc").value);
      if(ncm&&ncm.length!==8)return m("O NCM tem 8 números. Confira o que foi digitado.");
      const sel=cfg.querySelector("#fn"),opt=sel.options[sel.selectedIndex];
      const obj={fiscal_natureza_id:sel.value?Number(sel.value):null,fiscal_natureza_nome:sel.value?opt.textContent:"",fiscal_servico_codigo:cfg.querySelector("#fs").value.trim(),fiscal_servico_desc:cfg.querySelector("#fd").value.trim(),fiscal_ncm_padrao:ncm};
      const b=cfg.querySelector("#fx");b.disabled=true;b.textContent="Salvando…";
      const{data,error}=await supa.from("of_empresas").update(obj).eq("id",S.empresa.id).select().single();
      b.disabled=false;b.textContent="Salvar dados fiscais";
      if(error)return m(erroBanco(error));
      S.empresa=data;Object.assign(e,data);toast("Dados fiscais salvos.");
    };
  };
  /* ordens entregues sem nota */
  const pend=v.querySelector("#pend");
  const semNota=S.os.filter(o=>o.status==="entregue"&&+o.total>0&&!S.notas.some(n=>n.origem==="os"&&n.origem_id===o.id&&n.situacao!=="cancelada")&&diasAtras(diaLocal(o.entregue_em)||o.entrada_em)<=90).sort((a,b)=>String(b.entregue_em).localeCompare(String(a.entregue_em)));
  pend.innerHTML=semNota.length?`<div class="sec-h"><h2>Ordens entregues sem nota (${semNota.length})</h2></div><div class="list">${semNota.slice(0,12).map(o=>`<a class="item" href="#/os/${esc(o.id)}"><span class="avatar">${IC("clipboard-list")}</span><div class="grow"><div class="t">Ordem ${esc(fmtNumOS(o.numero))} · ${esc(nomeCliSeg(o.cliente_id))}</div><div class="d">Entregue em ${esc(dataBR(diaLocal(o.entregue_em)))} · abra a ordem para criar a nota</div></div><b>${esc(brl(o.total))}</b></a>`).join("")}</div>`:"";
  /* notas */
  const lista=v.querySelector("#lista");
  const pintaLista=()=>{
    const ns=S.notas.slice().sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em)));
    if(!ns.length){lista.innerHTML=`<div class="empty"><p>Nenhuma nota criada ainda. Abra uma ordem de serviço pronta ou entregue e toque em Criar NFS-e ou NF-e.</p></div>`;return;}
    lista.innerHTML=`<div class="list">${ns.map(n=>{
      const ro=rotuloOrigem(n),st=SIT_NOTA[n.situacao]||SIT_NOTA.outra;
      return `<div class="item" style="flex-wrap:wrap;align-items:flex-start" data-n="${esc(n.id)}"><span class="avatar">${IC("file-text")}</span><div class="grow"><div class="t">${esc(NOME_TIPO_NOTA[n.tipo])} · <a href="${esc(ro.h)}">${esc(ro.t)}</a></div><div class="d">${esc([ro.c,temDois()&&nomeMei(meiDe(n)),n.numero&&"nº "+n.numero,dataBR(diaLocal(n.criado_em))].filter(Boolean).join(" · "))}</div></div><span class="badge ${st[1]}">${esc(st[0])}</span><b style="white-space:nowrap">${esc(brl(n.valor))}</b>
        <div class="actbar" style="width:100%;margin-top:8px"><button class="btn sec sm" data-a="atu" type="button">${IC("refresh-cw","sm")} Atualizar</button>${["rascunho","rejeitada"].includes(n.situacao)?`<button class="btn primary sm" data-a="emi" type="button">Emitir agora</button>`:""}${n.link?`<a class="btn sec sm" href="${esc(n.link)}" target="_blank" rel="noopener">Abrir nota</a>`:""}${["enviando","emitida"].includes(n.situacao)?"":`<button class="btn sec sm" data-a="des" type="button">Descartar</button>`}</div></div>`;}).join("")}</div>`;
    lista.querySelectorAll("[data-n]").forEach(el=>{
      const n=S.notas.find(z=>z.id===el.dataset.n);
      const on=(a,fn)=>{const b=el.querySelector(`[data-a="${a}"]`);b&&(b.onclick=fn);};
      const roda=async(btn,fn)=>{btn.disabled=true;try{await fn();}catch(er){erroSheet(er.message);}pintaLista();};
      on("atu",ev=>roda(ev.currentTarget,async()=>{const d=await chamaBling("atualizar",{nota_id:n.id});guardaNota(d.nota);toast("Situação atualizada.");}));
      on("emi",ev=>{const b=ev.currentTarget;confirmaP("Emitir esta nota agora?","A nota será transmitida para a prefeitura (NFS-e) ou para a Sefaz (NF-e) e passa a valer como documento fiscal. Confira os dados no Bling antes. Cancelar depois tem prazo e pode ter custo.","Emitir agora",()=>roda(b,async()=>{const d=await chamaBling("emitir",{nota_id:n.id});guardaNota(d.nota);toast(d.nota.situacao==="emitida"?"Nota emitida.":"Nota enviada. Toque em Atualizar para ver a resposta.");}));});
      on("des",ev=>{const b=ev.currentTarget;confirma("Descartar esta nota do app?","A nota só sai desta lista. Se ela já foi criada no Bling, apague o rascunho lá também.","Descartar",()=>roda(b,async()=>{await chamaBling("descartar",{nota_id:n.id});S.notas=S.notas.filter(z=>z.id!==n.id);toast("Nota descartada.");}));});
    });
  };
  pintaCfg();pintaLista();carregaSt();
}

/* ===================== backup ===================== */
function telaBackup(v){
  const ult=lsGet("of_backup");
  v.innerHTML=`<div class="ph"><div><p class="eyebrow">Segurança</p><h1>Backup</h1></div></div>
    <div class="dash">
      <div class="card"><h2>Baixar uma cópia dos seus dados</h2>
        <p>O plano gratuito do banco de dados não faz backup automático. Por isso, baixe uma cópia <b>uma vez por mês</b> e guarde o arquivo no seu computador e em um pen drive ou no Google Drive.</p>
        <p>O arquivo é uma planilha do Excel com uma aba para clientes, uma para veículos, uma para serviços, uma para produtos e peças (com o estoque), duas para as ordens de serviço (e seus itens) e uma para os dados da empresa.</p>
        <p>As <b>fotos</b> das ordens de serviço ficam guardadas à parte e não vão neste arquivo. Para uma cópia delas, use o Supabase (Storage → of-fotos → baixar).</p>
        <div id="bm"></div>
        <button class="btn primary" id="bk">${IC("download","sm")} Baixar backup (.xlsx)</button>
        <p style="margin-top:14px">${ult?"Último backup neste computador: <b>"+esc(fmtData(ult))+"</b> (há "+diasDesde(ult)+" dias).":"Você ainda não baixou nenhum backup neste computador."}</p>
      </div>
      <div class="card"><h2>O que entra no backup</h2>
        <ul class="futuro"><li>${IC("users","sm")}<span><b>${S.clientes.length}</b> clientes</span></li><li>${IC("car-front","sm")}<span><b>${S.veiculos.length}</b> veículos e máquinas</span></li><li>${IC("wrench","sm")}<span><b>${S.servicos.length}</b> serviços</span></li><li>${IC("package","sm")}<span><b>${S.produtos.length.toLocaleString("pt-BR")}</b> produtos e peças</span></li><li>${IC("clipboard-list","sm")}<span><b>${S.os.length}</b> ordens de serviço (com todos os itens)</span></li><li>${IC("building-2","sm")}<span>Dados da empresa</span></li></ul>
        <ul class="futuro" style="margin-top:8px"><li>${IC("truck","sm")}<span><b>${S.fornecedores.length}</b> fornecedores, <b>${S.compras.length}</b> compras e <b>${S.vendas.length}</b> vendas de balcão (com itens e histórico de estoque)</span></li></ul>
        <ul class="futuro" style="margin-top:8px"><li>${IC("wallet","sm")}<span><b>${S.lanc.length}</b> lançamentos avulsos (despesas e receitas)</span></li></ul>
      </div>
    </div>`;
  v.querySelector("#bk").onclick=async()=>{
    const b=v.querySelector("#bk"),m=v.querySelector("#bm");b.disabled=true;m.innerHTML="";
    try{
      await carregar();
      const X=await carregaXLSX();
      const wb=X.utils.book_new();
      const cn=id=>{const c=cliPorId(id);return c?nomeCli(c):"";};
      const nCnpj=x=>{const m=meiPorId(x.mei_id);return m?(m.cnpj?fmtDoc(m.cnpj):nomeMei(m)):"";};
      const add=(nome,linhas)=>X.utils.book_append_sheet(wb,X.utils.json_to_sheet(linhas.length?linhas:[{}]),nome);
      add("Clientes",S.clientes.map(c=>({Tipo:TIPOS_CLI[c.tipo]||c.tipo,"Nome / Razão social":c.razao,Fantasia:c.fantasia,"CPF/CNPJ":c.doc,IE:c.ie,Contato:c.contato,Celular:c.celular,Telefone:c.tel,"E-mail":c.email,CEP:c.cep,Endereço:c.endereco,Número:c.numero,Complemento:c.complemento,Bairro:c.bairro,Cidade:c.cidade,UF:c.uf,Observações:c.obs,Origem:c.origem,Ativo:c.ativo?"sim":"não","Criado em":c.criado_em})));
      add("Veículos",S.veiculos.map(x=>({Cliente:cn(x.cliente_id),Placa:fmtPlaca(x.placa),Tipo:nomeTipoVeic(x.tipo),Linha:x.linha,Marca:x.marca,Modelo:x.modelo,Ano:x.ano,Cor:x.cor,Observações:x.obs,"Criado em":x.criado_em})));
      add("Serviços",S.servicos.map(s=>({Serviço:s.nome,Categoria:s.categoria,"Preço linha leve":s.preco_leve,"Preço linha pesada":s.preco_pesada,"Tempo (min)":s.tempo_min,"Garantia (dias)":s.garantia_dias,Descrição:s.descricao,Ativo:s.ativo?"sim":"não"})));
      add("Produtos",S.produtos.map(p=>({Produto:p.nome,"Cód. fornecedor":p.cod_fornecedor,Fornecedor:p.fornecedor,"Meu número":p.codigo_interno,Categoria:p.categoria,Montadora:p.montadora,Linha:p.linha,Importado:p.importado?"sim":"não",Posição:p.posicao,Aplicação:p.aplicacao,Medidas:p.medidas,Unidade:p.unidade,Estoque:p.estoque,NCM:p.ncm,"Estoque mínimo":p.estoque_minimo,"Preço de custo":p.preco_custo,"Preço de venda":p.preco_venda,Localização:p.localizacao,Observações:p.obs,Ativo:p.ativo?"sim":"não"})));
      if(!S.osErro){
        const its=await pagina("of_os_itens");
        const nos=id=>{const x=osPorId(id);return x?x.numero:"";};
        add("Ordens de serviço",S.os.slice().sort((a,b)=>a.numero-b.numero).map(o=>({"Nº":o.numero,Cliente:cn(o.cliente_id),"Veículo / equipamento":o.veiculo_desc,Linha:o.linha,Tipo:o.tipo==="retorno"?"retorno em garantia":"normal","Retorno da OS":o.os_origem_id?nos(o.os_origem_id):"",Situação:NOME_ST[o.status]||o.status,Entrada:o.entrada_em,Prazo:o.prazo_em,Defeito:o.defeito,Condição:o.condicao,Diagnóstico:o.diagnostico,"Anotações internas":o.obs_internas,Desconto:o.desconto,Total:o.total,"Garantia (dias)":o.garantia_dias,"Garantia até":o.garantia_ate,"Aprovado em":o.aprovado_em,"Aprovado por":o.aprovado_por,"Pronto em":o.pronto_em,"Entregue em":o.entregue_em,"Forma de pagamento":o.forma_pgto,Pago:o.pago?"sim":"não",Vencimento:o.vencimento,"Nota do serviço":o.nota_servico==null?"":o.nota_servico?"sim":"não","Nota das peças":o.nota_pecas==null?"":o.nota_pecas?"sim":"não",...(S.cnpjOk?{CNPJ:nCnpj(o),"Nº da nota do serviço":o.nota_servico_num,"Data da nota do serviço":o.nota_servico_data,"Nº da nota das peças":o.nota_pecas_num,"Data da nota das peças":o.nota_pecas_data}:{})})));
        add("Itens das OS",its.map(i=>({"Nº da OS":nos(i.os_id),Tipo:i.tipo==="produto"?"peça/produto":"serviço",Descrição:i.descricao,Qtd:i.qtd,"Preço unitário":i.preco_unit,Subtotal:r2(i.qtd*i.preco_unit),Ordem:i.ordem})).sort((a,b)=>a["Nº da OS"]-b["Nº da OS"]||a.Ordem-b.Ordem));
      }
      if(!S.estoqueErro){
        const pn=id=>{const p=prodPorId(id);return p?p.nome:"";};
        const[ci,vi,mv]=await Promise.all([pagina("of_compras_itens"),pagina("of_vendas_itens"),pagina("of_estoque_mov")]);
        const nc=id=>{const x=S.compras.find(z=>z.id===id);return x?x.numero:"";},nv=id=>{const x=S.vendas.find(z=>z.id===id);return x?x.numero:"";};
        add("Fornecedores",S.fornecedores.map(f=>({Nome:f.nome,"CNPJ/CPF":f.doc,Contato:f.contato,WhatsApp:f.whatsapp,Telefone:f.tel,"E-mail":f.email,Cidade:f.cidade,Observações:f.obs,Ativo:f.ativo?"sim":"não"})));
        add("Compras",S.compras.slice().sort((a,b)=>a.numero-b.numero).map(c=>({"Nº":c.numero,Data:c.data,Fornecedor:c.fornecedor_nome,NF:c.nf,Total:c.total,"Forma de pagamento":c.forma_pgto,Pago:c.pago?"sim":"não",Vencimento:c.vencimento,Observações:c.obs})));
        add("Itens das compras",ci.map(i=>({"Nº da compra":nc(i.compra_id),Descrição:i.descricao,Qtd:i.qtd,"Custo unitário":i.custo_unit,Subtotal:r2(i.qtd*i.custo_unit)})).sort((a,b)=>a["Nº da compra"]-b["Nº da compra"]));
        add("Vendas balcão",S.vendas.slice().sort((a,b)=>a.numero-b.numero).map(x=>({"Nº":x.numero,Data:x.data,Cliente:x.cliente_nome,Desconto:x.desconto,Total:x.total,"Forma de pagamento":x.forma_pgto,Pago:x.pago?"sim":"não",Vencimento:x.vencimento,"Nota emitida":x.nota_pecas==null?"":x.nota_pecas?"sim":"não",...(S.cnpjOk?{CNPJ:nCnpj(x),"Nº da nota":x.nota_pecas_num,"Data da nota":x.nota_pecas_data}:{}),Situação:x.status==="cancelada"?"cancelada":"concluída",Observações:x.obs})));
        add("Itens das vendas",vi.map(i=>({"Nº da venda":nv(i.venda_id),Descrição:i.descricao,Qtd:i.qtd,"Preço unitário":i.preco_unit,"Custo unitário":i.custo_unit,Subtotal:r2(i.qtd*i.preco_unit)})).sort((a,b)=>a["Nº da venda"]-b["Nº da venda"]));
        add("Movimentos de estoque",mv.sort((a,b)=>String(a.criado_em).localeCompare(b.criado_em)).map(m=>({Data:m.criado_em,Produto:pn(m.produto_id),Quantidade:m.qtd,"Custo unitário":m.custo_unit,Origem:ORIGEM_MOV[m.origem]||m.origem,Observação:m.obs})));
      }
      if(!S.fiscalErro)add("Notas fiscais",S.notas.slice().sort((a,b)=>String(a.criado_em).localeCompare(b.criado_em)).map(n=>({Tipo:n.tipo==="nfe"?"NF-e":"NFS-e",Origem:n.origem==="os"?"ordem de serviço":"venda",Número:n.numero,Situação:(SIT_NOTA[n.situacao]||[n.situacao])[0],Valor:n.valor,Link:n.link,"Criada em":n.criado_em})));
      if(!S.finErro)add("Lançamentos",S.lanc.slice().sort((a,b)=>String(a.data).localeCompare(b.data)).map(l=>({Tipo:l.tipo==="receita"?"receita":"despesa",Descrição:l.descricao,Categoria:l.categoria,Valor:l.valor,Vencimento:l.data,Pago:l.pago?"sim":"não","Pago em":l.pago_em,Forma:l.forma_pgto,...(S.cnpjOk?{CNPJ:l.tipo==="receita"?nCnpj(l):""}:{}),Observações:l.obs})));
      const e=S.empresa||{};
      try{const pt=await pagina("of_patrimonio");add("Caixa, bens e empréstimos",pt.map(x=>({Tipo:x.tipo,Descrição:x.descricao,Valor:x.valor,Data:x.data})));}catch(err){}
      if(S.meiForaOk)add("MEI fora da oficina",S.meiFora.map(f=>({Descrição:f.descricao,"Valor por mês":f.valor,"Primeiro mês":f.inicio,"Último mês":f.fim,"Com nota":f.com_nota?"sim":"não",...(S.cnpjOk?{CNPJ:nCnpj(f)}:{})})));
      if(S.cnpjOk)add("CNPJs",S.meis.map(m=>({"Nome curto":m.apelido,"Razão social":m.razao_social,CNPJ:m.cnpj,Titular:m.titular,IE:m.ie,Abertura:m.abertura,"Limite próprio":m.limite,Telefone:m.telefone,Endereço:m.endereco,"Em uso":m.ativo!==false?"sim":"não"})));
      add("Empresa",[{Nome:e.nome,"Razão social":e.razao_social,CNPJ:e.cnpj,IE:e.ie,Telefone:e.telefone,WhatsApp:e.whatsapp,"E-mail":e.email,CEP:e.cep,Endereço:e.endereco,Número:e.numero,Complemento:e.complemento,Bairro:e.bairro,Cidade:e.cidade,UF:e.uf,"Garantia padrão (dias)":e.garantia_dias,"Termo de garantia":e.termo_garantia,Rodapé:e.rodape}]);
      X.writeFile(wb,"oficina-backup-"+hojeISO()+".xlsx");
      lsSet("of_backup",new Date().toISOString());
      m.innerHTML='<div class="msg ok">Backup baixado. Guarde o arquivo em um lugar seguro.</div>';
      setTimeout(()=>{if(location.hash==="#/backup")telaBackup(v);},1800);
    }catch(e){m.innerHTML=`<div class="msg err">${esc(e&&e.message&&!/supabase|postgres|JWT/i.test(e.message)?e.message:erroBanco(e))}</div>`;b.disabled=false;}
  };
}

/* ===================== importação de planilha de clientes ===================== */
const CAMPOS=[
  {k:"razao",t:"Nome ou razão social",req:1,syn:["nome","razao social","razao","empresa","nome da empresa","cliente","nome do cliente"]},
  {k:"fantasia",t:"Nome fantasia",syn:["fantasia","nome fantasia"]},
  {k:"doc",t:"CPF ou CNPJ",syn:["cnpj / cpf","cnpj/cpf","cnpj","cpf","cpf/cnpj","cpf / cnpj","documento","cnpj cpf"]},
  {k:"ie",t:"Inscrição estadual",syn:["ie / rg","ie","inscricao estadual"]},
  {k:"cep",t:"CEP",syn:["cep"]},
  {k:"endereco",t:"Endereço (rua)",syn:["endereco","logradouro","rua"]},
  {k:"numero",t:"Número",syn:["numero","nro","num"]},
  {k:"complemento",t:"Complemento",syn:["complemento","compl"]},
  {k:"bairro",t:"Bairro",syn:["bairro"]},
  {k:"cidade",t:"Cidade",syn:["cidade","municipio"]},
  {k:"uf",t:"UF",syn:["uf","estado"]},
  {k:"tel",t:"Telefone",syn:["fone","telefone","tel","telefone fixo"]},
  {k:"celular",t:"Celular / WhatsApp",syn:["celular","whatsapp","movel","cel"]},
  {k:"email",t:"E-mail",syn:["e-mail","email"]},
  {k:"contato",t:"Nome da pessoa de contato",syn:["contatos","contato","comprador","responsavel","nome do contato"]},
  {k:"obs",t:"Observações",syn:["observacoes","observacao","obs"]},
  {k:"tipo",t:"Tipo de contato (cliente / fornecedor)",filtro:1,syn:["tipo contato","tipo de contato","tipo"]},
  {k:"situacao",t:"Situação (ativo / inativo)",filtro:1,syn:["situacao","status"]},
  {k:"id_externo",t:"Código no sistema de origem",syn:["id","codigo","cod"]}
];
let IMP=null;

function telaImportar(v){
  if(!IMP||IMP.fim)IMP={passo:1,fim:false};
  const passos=()=>`<div class="steps">${[1,2,3,4].map(n=>`<i class="${n<=IMP.passo?"on":""}"></i>`).join("")}</div>`;
  const cab=()=>`<div class="row between"><div><p class="eyebrow">Importar planilha</p><h1>${["","Escolher o arquivo","Conferir as colunas","Conferir os clientes","Importando"][IMP.passo]}</h1></div></div>${passos()}`;

  if(IMP.passo===1){
    v.innerHTML=cab()+`<p class="lead">Traga os seus clientes de qualquer sistema. Aceitamos arquivos <b>CSV</b> e <b>Excel</b> (.xlsx). No Bling: Cadastros → Contatos → Exportar.</p>
      <div id="msg"></div>
      <label class="btn primary block" for="arq" style="height:56px">${IC("upload")} Escolher arquivo</label>
      <input type="file" id="arq" accept=".csv,.txt,.xlsx,.xls,text/csv" hidden>
      <p class="lead" style="margin-top:16px">Antes de gravar, você confere tudo. Quem já está cadastrado (mesmo CPF/CNPJ) não é duplicado.</p>`;
    v.querySelector("#arq").onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      if(f.size>8*1024*1024)return v.querySelector("#msg").innerHTML='<div class="msg err">Arquivo muito grande (máximo de 8 MB).</div>';
      try{
        const linhas=await lerArquivo(f);
        if(linhas.length<2)return v.querySelector("#msg").innerHTML='<div class="msg err">A planilha está vazia ou só tem o cabeçalho.</div>';
        const cabecalho=linhas[0].map(x=>String(x||"").trim());
        const{map,salvo}=adivinhar(cabecalho);
        IMP={passo:2,fim:false,nome:f.name,cab:cabecalho,linhas:linhas.slice(1),map,salvo,
             bling:cabecalho.map(chaveCab).includes("tipo contato")&&cabecalho.map(chaveCab).includes("cliente desde"),
             tipoCli:"consumidor",tipos:null,soAtivos:true};
        telaImportar(v);
      }catch(err){v.querySelector("#msg").innerHTML=`<div class="msg err">${esc(err.message||"Não foi possível ler o arquivo.")}</div>`;}
    };
    return;
  }

  if(IMP.passo===2){
    const col=(k)=>IMP.map[k]==null?[]:IMP.linhas.map(l=>String(l[IMP.map[k]]||"").trim());
    const contar=a=>{const m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return[...m.entries()].sort((p,q)=>q[1]-p[1]);};
    const tipos=contar(col("tipo").map(x=>x||"(sem tipo)")),sits=contar(col("situacao").filter(Boolean));
    if(IMP.tipos==null)IMP.tipos=new Set(tipos.map(t=>t[0]).filter(n=>!/fornec/i.test(n)));
    const opcoesCol=`<option value="">— não usar —</option>`+IMP.cab.map((h,i)=>`<option value="${i}">${esc(h||"(coluna "+(i+1)+")")}</option>`).join("");
    v.innerHTML=cab()+`<p class="lead">Arquivo: <b>${esc(IMP.nome)}</b> · ${IMP.linhas.length} linha(s).${IMP.bling?" Planilha do Bling reconhecida.":""}${IMP.salvo?" Usando as colunas que você escolheu da última vez.":""}</p>
      <div id="msg"></div>
      <div class="card"><h2>Cadastrar como</h2>
        <div class="f"><label for="tcli">Tipo de cliente</label><select id="tcli">${Object.entries(TIPOS_CLI).map(([k,n])=>`<option value="${k}" ${IMP.tipoCli===k?"selected":""}>${n}</option>`).join("")}</select><span class="hint">Todos os clientes desta planilha entram com este tipo. Você pode mudar um por um depois.</span></div>
      </div>
      <div class="card"><h2>Quem entra na importação</h2>
        ${IMP.map.tipo!=null?`<p>Tipo de contato</p>${tipos.map(([n,q])=>`<label class="chk"><input type="checkbox" data-tipo="${esc(n)}" ${IMP.tipos.has(n)?"checked":""}> ${esc(n)} <span class="badge">${q}</span></label>`).join("")}`:""}
        ${IMP.map.situacao!=null&&sits.length?`<label class="chk"><input type="checkbox" id="soat" ${IMP.soAtivos?"checked":""}> Somente cadastros ativos</label>`:""}
        ${IMP.map.tipo==null&&IMP.map.situacao==null?`<p>Todas as linhas serão conferidas na próxima etapa.</p>`:""}
      </div>
      <div class="card"><h2>Colunas da planilha</h2><p>Confira se cada informação está ligada à coluna certa.</p>
        ${CAMPOS.map(f=>`<div class="maprow"><div class="lab">${esc(f.t)}${f.req?" *":""}</div><div class="f"><select data-campo="${f.k}" aria-label="${esc(f.t)}">${opcoesCol}</select></div></div>`).join("")}
      </div>
      <div class="actbar"><button class="btn primary" id="seg">Conferir clientes</button><button class="btn sec" id="vol">Escolher outro arquivo</button></div>`;
    v.querySelectorAll("select[data-campo]").forEach(s=>{s.value=IMP.map[s.dataset.campo]==null?"":String(IMP.map[s.dataset.campo]);s.onchange=()=>{if(s.value==="")delete IMP.map[s.dataset.campo];else IMP.map[s.dataset.campo]=+s.value;IMP.tipos=null;IMP.salvo=false;};});
    v.querySelector("#tcli").onchange=e=>{IMP.tipoCli=e.target.value;};
    v.querySelectorAll("[data-tipo]").forEach(c=>c.onchange=()=>{c.checked?IMP.tipos.add(c.dataset.tipo):IMP.tipos.delete(c.dataset.tipo);});
    v.querySelector("#soat")&&(v.querySelector("#soat").onchange=e=>{IMP.soAtivos=e.target.checked;});
    v.querySelector("#vol").onclick=()=>{IMP=null;telaImportar(v);};
    v.querySelector("#seg").onclick=()=>{
      if(IMP.map.razao==null)return v.querySelector("#msg").innerHTML='<div class="msg err">Escolha a coluna do nome do cliente (razão social).</div>',window.scrollTo(0,0);
      lsSet("of_map_"+IMP.cab.map(chaveCab).join("|"),JSON.stringify(IMP.map));
      montaPrevia();IMP.passo=3;telaImportar(v);
    };
    return;
  }

  if(IMP.passo===3){
    const P=IMP.previa,cont={novo:0,existe:0,repetido:0,erro:0};
    P.forEach(r=>{cont[r.estado==="semnome"?"erro":r.estado]=(cont[r.estado==="semnome"?"erro":r.estado]||0)+1;});
    const ROT={novo:["good","Novo"],existe:["","Já existe — completa os dados"],repetido:["warn","Repetido na planilha"],semnome:["crit","Sem nome"]};
    const marc=()=>P.filter(r=>r.marcado).length;
    v.innerHTML=cab()+`<p class="lead"><b>${P.length}</b> cliente(s) para conferir: ${cont.novo} novo(s), ${cont.existe} já cadastrado(s)${cont.repetido?`, ${cont.repetido} repetido(s)`:""}${cont.erro?`, ${cont.erro} sem nome`:""}. Desmarque o que não quiser importar.</p>
      <div class="tblwrap" style="max-height:56vh"><table><thead><tr><th></th><th>Cliente</th><th>Cidade</th><th>Situação</th></tr></thead><tbody>
      ${P.map((r,i)=>`<tr><td><input type="checkbox" data-r="${i}" style="width:20px;height:20px" ${r.marcado?"checked":""} ${r.estado==="semnome"||r.estado==="repetido"?"disabled":""} aria-label="Importar ${esc(r.o.razao)}"></td>
        <td><b>${esc(r.o.fantasia||r.o.razao)}</b>${r.o.fantasia?`<div style="font-size:12px;color:var(--n-500)">${esc(r.o.razao)}</div>`:""}<div style="font-size:12px;color:var(--n-500)">${esc(fmtDoc(r.o.doc))}${r.o._contato?" · "+esc(r.o._contato):""}</div></td>
        <td>${esc(r.o.cidade)}${r.o.uf?"/"+esc(r.o.uf):""}</td>
        <td><span class="badge ${ROT[r.estado][0]}">${ROT[r.estado][1]}</span>${!r.o.cep&&!r.o.endereco&&r.estado!=="semnome"?' <span class="badge warn">sem endereço</span>':""}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="actbar" style="margin-top:16px"><button class="btn primary" id="go"></button><button class="btn sec" id="vol">Voltar</button></div>`;
    const atual=()=>{const n=marc(),b=v.querySelector("#go");b.textContent=n?`Importar ${n} cliente${n>1?"s":""}`:"Nada para importar";b.disabled=!n;};
    v.querySelectorAll("[data-r]").forEach(c=>c.onchange=()=>{P[+c.dataset.r].marcado=c.checked;atual();});
    v.querySelector("#vol").onclick=()=>{IMP.passo=2;telaImportar(v);};
    v.querySelector("#go").onclick=()=>{IMP.passo=4;telaImportar(v);executaImportacao(v);};
    atual();return;
  }

  if(IMP.passo===4){
    v.innerHTML=cab()+`<div class="card"><p id="stt">Preparando…</p><div class="progress"><i id="bar"></i></div></div><div id="res"></div>`;
  }
}

function montaPrevia(){
  const tipoSel=IMP.tipos;
  const existentesDoc=new Map(S.clientes.filter(c=>c.doc).map(c=>[c.doc,c]));
  const existentesNome=new Map(S.clientes.filter(c=>!c.doc).map(c=>[chaveNomeCidade(c),c]));
  const vistos=new Set(),out=[];
  for(const l of IMP.linhas){
    const o=normalizaLinha(l,IMP.map);
    if(IMP.map.tipo!=null&&!tipoSel.has(o._tipo||"(sem tipo)"))continue;
    if(IMP.soAtivos&&IMP.map.situacao!=null&&o._situacao&&!/^ativ/i.test(o._situacao))continue;
    let estado="novo",ex=null;
    if(!o.razao)estado="semnome";
    else{
      const k=o.doc||chaveNomeCidade(o);
      if(vistos.has(k))estado="repetido";
      vistos.add(k);
      if(estado==="novo"){ex=(o.doc&&existentesDoc.get(o.doc))||(!o.doc&&existentesNome.get(chaveNomeCidade(o)))||null;if(ex)estado="existe";}
    }
    out.push({o,estado,ex,marcado:estado==="novo"||estado==="existe"});
  }
  IMP.previa=out;
}

async function executaImportacao(v){
  const stt=v.querySelector("#stt"),bar=v.querySelector("#bar"),res=v.querySelector("#res");
  const set=(t,p)=>{stt.textContent=t;bar.style.width=Math.round(p*100)+"%";};
  const sel=IMP.previa.filter(r=>r.marcado);
  let falhas=0,novos=0,atualizados=0,motivo="";
  const guardaMotivo=e=>{if(!motivo&&e)motivo=String(e.message||e).slice(0,240);};
  try{
    {const{error:e0}=await supa.from("of_clientes").select("id").range(0,0);if(e0)throw e0;}   // as tabelas existem?
    const camposBase=["razao","fantasia","doc","ie","cep","endereco","numero","complemento","bairro","cidade","uf","tel","celular","email","obs","id_externo"];
    const novosRows=sel.filter(r=>r.estado==="novo"),exist=sel.filter(r=>r.estado==="existe");
    const total=Math.max(1,novosRows.length+exist.length);let feito=0;
    const origem=IMP.bling?"bling":"planilha";
    const montaRow=r=>{const x={};camposBase.forEach(k=>x[k]=r.o[k]||"");x.contato=r.o._contato||"";x.tipo=IMP.tipoCli;x.origem=origem;return x;};
    // 1) clientes novos, em lotes
    for(let i=0;i<novosRows.length;i+=100){
      const lote=novosRows.slice(i,i+100);
      const rows=lote.map(montaRow);
      const{data,error}=await supa.from("of_clientes").insert(rows).select();
      if(error){
        // se algum lote falhar (ex.: CNPJ repetido), tenta um a um para não perder o resto
        for(let j=0;j<rows.length;j++){
          const{data:d1,error:e1}=await supa.from("of_clientes").insert(rows[j]).select().single();
          if(e1){falhas++;guardaMotivo(e1);continue;}
          S.clientes.push(d1);novos++;
        }
      }else{S.clientes.push(...data);novos+=data.length;}
      feito+=lote.length;set(`Cadastrando clientes… ${feito} de ${total}`,feito/total*0.85);
    }
    set("Atualizando clientes que já existiam…",0.9);
    // 2) já existentes: completa só os campos que estavam vazios
    for(const r of exist){
      const c=r.ex,upd={};
      camposBase.forEach(k=>{if(!String(c[k]||"").trim()&&String(r.o[k]||"").trim())upd[k]=r.o[k];});
      if(!String(c.contato||"").trim()&&r.o._contato)upd.contato=r.o._contato;
      if(Object.keys(upd).length){
        upd.atualizado_em=new Date().toISOString();
        const{data,error}=await supa.from("of_clientes").update(upd).eq("id",c.id).select().single();
        if(error){falhas++;guardaMotivo(error);continue;}Object.assign(c,data);atualizados++;
      }
      feito++;
    }
    set("Pronto.",1);
    IMP.fim=true;
    res.innerHTML=`<div class="msg ${falhas?"warn":"ok"}">${novos} cliente(s) novo(s), ${atualizados} atualizado(s).${falhas?` ${falhas} não puderam ser gravados.`:""}${motivo?`<br><small>Motivo: ${esc(motivo)}</small>`:""}</div>
      <div class="actbar"><a class="btn primary" href="#/clientes">Ver clientes</a><button class="btn sec" id="outra">Importar outra planilha</button></div>`;
    res.querySelector("#outra").onclick=()=>{IMP=null;telaImportar(v);};
  }catch(e){
    set("Não foi possível terminar.",0);
    res.innerHTML=`<div class="msg err">${esc(erroBanco(e))} O que já foi gravado antes do erro continua salvo; você pode importar de novo — quem já existe não duplica.</div><div class="actbar"><button class="btn sec" id="vol3">Voltar</button></div>`;
    res.querySelector("#vol3").onclick=()=>{IMP.passo=3;telaImportar(v);};
  }
}

