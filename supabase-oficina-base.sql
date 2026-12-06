-- =====================================================================
-- Banheza Oficina — BASE (Etapa 1)
-- Rode no SQL Editor do projeto Supabase do Assist (o "geracampo"), UMA vez.
-- É seguro rodar de novo: nada é duplicado nem sobrescrito.
--
-- O que faz:
--   1) Cria as tabelas da oficina (todas começam com "of_"): empresa, acesso, clientes,
--      veículos/máquinas e catálogo de serviços.
--   2) SEGURANÇA: só entra nos dados quem estiver na lista de acesso (of_acesso). Mesmo que
--      um estranho consiga criar uma conta neste projeto, o banco não mostra nada a ele.
--   3) Ensina o cadastro do Assist a IGNORAR o e-mail liberado para a oficina
--      (senão ele ganharia, sem querer, uma "empresa" do Assist).
--
-- NÃO mexe em nenhuma tabela, tela ou dado do Assist nem do Rota.
--
-- COMO DESFAZER (se algum dia precisar):
--   drop trigger if exists trg_of_auth_user on auth.users;
--   drop function if exists of_on_auth_user();
--   drop table if exists of_servicos, of_veiculos, of_clientes, of_acesso, of_emails_permitidos, of_empresas cascade;
--   drop function if exists of_minha_empresa(); drop function if exists of_liberar_email(text);
--   (e, para o cadastro do Assist voltar ao original, o bloco "create or replace function on_auth_user_created()"
--    do arquivo supabase-saas.sql do Assist)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 1. Empresa, lista de e-mails liberados e acesso ----------
create table if not exists of_empresas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null default 'Radiadores Banheza',
  razao_social   text not null default '',
  cnpj           text not null default '',
  ie             text not null default '',
  telefone       text not null default '',
  whatsapp       text not null default '',
  email          text not null default '',
  cep            text not null default '',
  endereco       text not null default '',
  numero         text not null default '',
  complemento    text not null default '',
  bairro         text not null default '',
  cidade         text not null default '',
  uf             text not null default '',
  garantia_dias  int  not null default 90,
  termo_garantia text not null default '',
  rodape         text not null default '',
  criado_em      timestamptz not null default now()
);

-- e-mails que PODEM ter acesso (só o administrador do banco mexe aqui, pelo SQL Editor)
create table if not exists of_emails_permitidos (
  email     text primary key,
  criado_em timestamptz not null default now()
);

-- quem tem acesso a qual empresa
create table if not exists of_acesso (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null references of_empresas(id) on delete cascade,
  criado_em  timestamptz not null default now()
);

-- empresa da pessoa logada (NULL se ela não tem acesso => não enxerga nada)
create or replace function of_minha_empresa() returns uuid
  language sql stable security definer set search_path = public as $$
  select empresa_id from of_acesso where user_id = auth.uid() limit 1
$$;
revoke all on function of_minha_empresa() from public, anon;
grant execute on function of_minha_empresa() to authenticated;

-- ---------- 2. Cadastros ----------
create table if not exists of_clientes (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  tipo         text not null default 'consumidor' check (tipo in ('consumidor','parceiro','frota')),
  razao        text not null,
  fantasia     text not null default '',
  doc          text not null default '',
  ie           text not null default '',
  cep          text not null default '',
  endereco     text not null default '',
  numero       text not null default '',
  complemento  text not null default '',
  bairro       text not null default '',
  cidade       text not null default '',
  uf           text not null default '',
  tel          text not null default '',
  celular      text not null default '',
  email        text not null default '',
  contato      text not null default '',
  obs          text not null default '',
  origem       text not null default 'manual',
  id_externo   text not null default '',
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists of_clientes_doc_uk on of_clientes (empresa_id, doc) where doc <> '';
create index if not exists of_clientes_empresa_idx on of_clientes (empresa_id);

create table if not exists of_veiculos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  cliente_id  uuid not null references of_clientes(id) on delete cascade,
  linha       text not null default 'leve' check (linha in ('leve','pesada')),
  tipo        text not null default 'carro',
  placa       text not null default '',
  marca       text not null default '',
  modelo      text not null default '',
  ano         text not null default '',
  cor         text not null default '',
  obs         text not null default '',
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
create index if not exists of_veiculos_cliente_idx on of_veiculos (cliente_id);
create index if not exists of_veiculos_empresa_idx on of_veiculos (empresa_id);

create table if not exists of_servicos (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  nome         text not null,
  categoria    text not null default '',
  preco_leve   numeric(12,2),
  preco_pesada numeric(12,2),
  tempo_min    int,
  garantia_dias int,
  descricao    text not null default '',
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now()
);
create index if not exists of_servicos_empresa_idx on of_servicos (empresa_id);

-- ---------- 3. Regras de segurança (RLS) ----------
alter table of_empresas          enable row level security;
alter table of_emails_permitidos enable row level security;   -- sem regras = ninguém lê pela API
alter table of_acesso            enable row level security;
alter table of_clientes          enable row level security;
alter table of_veiculos          enable row level security;
alter table of_servicos          enable row level security;

drop policy if exists of_empresas_sel on of_empresas;
create policy of_empresas_sel on of_empresas for select to authenticated using (id = of_minha_empresa());
drop policy if exists of_empresas_upd on of_empresas;
create policy of_empresas_upd on of_empresas for update to authenticated
  using (id = of_minha_empresa()) with check (id = of_minha_empresa());

drop policy if exists of_acesso_sel on of_acesso;
create policy of_acesso_sel on of_acesso for select to authenticated using (user_id = auth.uid());

drop policy if exists of_clientes_all on of_clientes;
create policy of_clientes_all on of_clientes for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_veiculos_all on of_veiculos;
create policy of_veiculos_all on of_veiculos for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_servicos_all on of_servicos;
create policy of_servicos_all on of_servicos for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());

-- permissões: visitante anônimo não tem acesso a nada; quem entrou só faz o que as regras acima permitem
revoke all on of_empresas, of_emails_permitidos, of_acesso, of_clientes, of_veiculos, of_servicos from anon;
revoke all on of_emails_permitidos from authenticated;
revoke all on of_acesso, of_empresas from authenticated;
grant select on of_acesso to authenticated;
grant select on of_empresas to authenticated;
grant update (nome, razao_social, cnpj, ie, telefone, whatsapp, email, cep, endereco, numero, complemento,
              bairro, cidade, uf, garantia_dias, termo_garantia, rodape) on of_empresas to authenticated;
grant select, insert, update, delete on of_clientes, of_veiculos, of_servicos to authenticated;

-- ---------- 4. Liberar um e-mail para a oficina ----------
-- Uso (no SQL Editor):   select of_liberar_email('seu-email@exemplo.com');
-- Só o administrador do banco consegue rodar isto (o app e visitantes não).
create or replace function of_liberar_email(p_email text) returns text
  language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(p_email));
  v_emp   uuid;
  v_user  uuid;
  v_conf  timestamptz;
begin
  if v_email is null or v_email !~ '^\S+@\S+\.\S+$' then raise exception 'E-mail inválido.'; end if;
  insert into of_emails_permitidos(email) values (v_email) on conflict do nothing;
  select id into v_emp from of_empresas order by criado_em limit 1;
  if v_emp is null then insert into of_empresas default values returning id into v_emp; end if;
  select id, email_confirmed_at into v_user, v_conf from auth.users where lower(email) = v_email limit 1;
  if v_user is not null then
    if v_conf is null then
      return 'E-mail liberado. O usuário já existe, mas ainda não confirmou o e-mail: o acesso é ativado assim que ele confirmar.';
    end if;
    insert into of_acesso(user_id, empresa_id) values (v_user, v_emp) on conflict (user_id) do nothing;
    return 'Acesso liberado para o usuário que já existia.';
  end if;
  return 'E-mail liberado. Agora crie o usuário em Authentication > Users > Add user, com este mesmo e-mail.';
end $$;
revoke all on function of_liberar_email(text) from public, anon, authenticated;

-- Para REMOVER o acesso de alguém:  select of_remover_email('email@exemplo.com');
create or replace function of_remover_email(p_email text) returns text
  language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email));
begin
  delete from of_acesso where user_id in (select id from auth.users where lower(email) = v_email);
  delete from of_emails_permitidos where email = v_email;
  return 'Acesso removido.';
end $$;
revoke all on function of_remover_email(text) from public, anon, authenticated;

-- Quando o usuário liberado é criado (ou confirma o e-mail), ele recebe o acesso automaticamente.
create or replace function of_on_auth_user() returns trigger
  language plpgsql security definer set search_path = public as $$
declare v_emp uuid;
begin
  if new.email_confirmed_at is not null
     and exists (select 1 from of_emails_permitidos where email = lower(new.email)) then
    select id into v_emp from of_empresas order by criado_em limit 1;
    if v_emp is not null then
      insert into of_acesso(user_id, empresa_id) values (new.id, v_emp) on conflict (user_id) do nothing;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_of_auth_user on auth.users;
create trigger trg_of_auth_user after insert or update of email_confirmed_at on auth.users
  for each row execute function of_on_auth_user();

-- ---------- 5. Cadastro do Assist ignora o e-mail liberado para a oficina ----------
-- Lê a definição ATUAL da função do Assist e só acrescenta, logo depois do "begin", uma linha que sai
-- sem fazer nada quando o e-mail está na lista da oficina.
do $$
declare
  def text;
  guarda text := E'  -- Banheza Oficina: e-mail liberado para a oficina não vira empresa do Assist\n'
                 || E'  if exists (select 1 from public.of_emails_permitidos where email = lower(new.email)) then return new; end if;\n';
  n int;
begin
  def := pg_get_functiondef('public.on_auth_user_created()'::regprocedure);
  if position('of_emails_permitidos' in def) > 0 then
    raise notice 'Passo 5 já estava aplicado — nada a fazer.';
    return;
  end if;
  select count(*) into n from regexp_matches(def, E'\nbegin\r?\n', 'g');
  if n <> 1 then
    raise exception 'A função on_auth_user_created tem uma estrutura inesperada (% blocos begin). Nada foi alterado — me envie o resultado de: select pg_get_functiondef(''public.on_auth_user_created()''::regprocedure);', n;
  end if;
  def := regexp_replace(def, E'(\nbegin\r?\n)', E'\\1' || guarda);
  execute def;
  raise notice 'Passo 5 aplicado: o cadastro do Assist agora ignora o e-mail liberado para a oficina.';
end $$;

-- ---------- Conferência (resultado esperado: 5 linhas "ok") ----------
select 'tabelas da oficina' as item,
       case when (select count(*) from information_schema.tables where table_schema='public'
                  and table_name in ('of_empresas','of_acesso','of_emails_permitidos','of_clientes','of_veiculos','of_servicos')) = 6
            then 'ok' else 'FALTOU' end as situacao
union all
select 'segurança (RLS) ligada em todas',
       case when (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
                  where n.nspname='public' and c.relname like 'of\_%' and c.relkind='r' and c.relrowsecurity) = 6
            then 'ok' else 'FALTOU' end
union all
select 'função de acesso',
       case when to_regprocedure('public.of_minha_empresa()') is not null then 'ok' else 'FALTOU' end
union all
select 'gatilho da oficina',
       case when exists (select 1 from pg_trigger where tgname = 'trg_of_auth_user') then 'ok' else 'FALTOU' end
union all
select 'guarda no cadastro do Assist',
       case when position('of_emails_permitidos' in pg_get_functiondef('public.on_auth_user_created()'::regprocedure)) > 0
            then 'ok' else 'FALTOU' end;
