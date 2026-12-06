-- =====================================================================
-- BANHEZA OFICINA — Produtos e peças (cadastro + estoque inicial)
-- Rode DEPOIS do supabase-oficina-base.sql. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga todos os produtos):
--   drop table if exists of_produtos cascade;
-- =====================================================================

create table if not exists of_produtos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  fornecedor      text not null default '',          -- quem vende para a oficina (ex.: Super Soldas)
  cod_fornecedor  text,                              -- código que o fornecedor usa no catálogo
  codigo_interno  text not null default '',          -- código próprio da oficina (opcional)
  nome            text not null,
  categoria       text not null default '',          -- Caixas, Defletores, Hélices, Conexões...
  montadora       text not null default '',          -- Fiat, Ford, Mercedes Benz...
  linha           text not null default '' check (linha in ('','leve','pesada')),
  importado       boolean not null default false,
  posicao         text not null default '',          -- Superior / Inferior / Reservatório
  aplicacao       text not null default '',          -- veículos/modelos em que serve
  medidas         text not null default '',          -- ex.: 420mm x 42mm
  comprimento_mm  numeric(8,1),
  largura_mm      numeric(8,1),
  unidade         text not null default 'un',
  estoque         numeric(12,3) not null default 0,
  estoque_minimo  numeric(12,3) not null default 0,
  preco_custo     numeric(12,2),
  preco_venda     numeric(12,2),
  localizacao     text not null default '',          -- prateleira / gaveta
  obs             text not null default '',
  fonte           text not null default '',          -- de onde veio o cadastro
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index if not exists of_produtos_empresa_idx on of_produtos (empresa_id);
-- o mesmo código do mesmo fornecedor não pode ser cadastrado duas vezes (produtos sem código não entram nessa regra)
create unique index if not exists of_produtos_forn_uk on of_produtos (empresa_id, fornecedor, cod_fornecedor);

create or replace function of_produtos_toque() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists trg_of_produtos_toque on of_produtos;
create trigger trg_of_produtos_toque before update on of_produtos
  for each row execute function of_produtos_toque();

-- segurança: igual às outras tabelas (só quem tem acesso à oficina enxerga e mexe)
alter table of_produtos enable row level security;
drop policy if exists of_produtos_all on of_produtos;
create policy of_produtos_all on of_produtos for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_produtos from anon;
grant select, insert, update, delete on of_produtos to authenticated;

-- conferência: devem aparecer 3 linhas "ok"
select 'tabela of_produtos' as item,
       case when to_regclass('public.of_produtos') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'segurança (RLS) ligada',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_produtos')) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_produtos', 'select') then 'ok' else 'FALHOU' end;
