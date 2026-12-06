-- =====================================================================
-- BANHEZA OFICINA — Etapa 2: ordens de serviço e orçamentos
-- Rode DEPOIS do supabase-oficina-base.sql. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga TODAS as ordens de serviço):
--   drop table if exists of_os_itens cascade;
--   drop table if exists of_os cascade;
--   drop sequence if exists of_os_numero_seq;
-- =====================================================================

create sequence if not exists of_os_numero_seq;

create table if not exists of_os (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  numero          int  not null default nextval('of_os_numero_seq'),
  cliente_id      uuid not null references of_clientes(id) on delete restrict,   -- cliente com ordem de serviço não pode ser apagado
  veiculo_id      uuid references of_veiculos(id) on delete set null,
  veiculo_desc    text not null default '',          -- texto do veículo/máquina no dia (fica nos documentos mesmo se o cadastro mudar)
  linha           text not null default 'leve' check (linha in ('leve','pesada')),
  tipo            text not null default 'normal' check (tipo in ('normal','retorno')),   -- retorno = volta em garantia
  os_origem_id    uuid references of_os(id) on delete set null,                       -- ordem de serviço que está sendo refeita
  status          text not null default 'entrada'
                  check (status in ('entrada','orcamento','aprovado','servico','pronto','entregue','recusado','cancelado')),
  entrada_em      date not null default current_date,
  prazo_em        date,
  defeito         text not null default '',          -- o que o cliente relatou
  condicao        text not null default '',          -- como o equipamento chegou / acessórios que vieram
  diagnostico     text not null default '',          -- o que foi encontrado (aparece no documento)
  obs_internas    text not null default '',          -- só para a oficina (não imprime)
  desconto        numeric(12,2) not null default 0,
  total           numeric(12,2) not null default 0,
  garantia_dias   int  not null default 0,
  garantia_ate    date,
  aprovado_em     timestamptz,
  aprovado_por    text not null default '',          -- WhatsApp, pessoalmente, telefone...
  pronto_em       timestamptz,
  entregue_em     timestamptz,
  forma_pgto      text not null default '',
  pago            boolean not null default false,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create unique index if not exists of_os_numero_uk on of_os (empresa_id, numero);
create index if not exists of_os_empresa_idx on of_os (empresa_id);
create index if not exists of_os_cliente_idx on of_os (cliente_id);
create index if not exists of_os_status_idx  on of_os (empresa_id, status);

create table if not exists of_os_itens (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  os_id       uuid not null references of_os(id) on delete cascade,
  tipo        text not null default 'servico' check (tipo in ('servico','produto')),
  servico_id  uuid references of_servicos(id) on delete set null,
  produto_id  uuid,                                   -- sem vínculo rígido: produto pode ser apagado do catálogo sem mexer no histórico
  descricao   text not null,
  qtd         numeric(12,3) not null default 1 check (qtd > 0),
  preco_unit  numeric(12,2) not null default 0 check (preco_unit >= 0),
  ordem       int not null default 0
);
create index if not exists of_os_itens_os_idx on of_os_itens (os_id);
create index if not exists of_os_itens_empresa_idx on of_os_itens (empresa_id);

create or replace function of_os_toque() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists trg_of_os_toque on of_os;
create trigger trg_of_os_toque before update on of_os
  for each row execute function of_os_toque();

-- segurança: igual às outras tabelas (só quem tem acesso à oficina enxerga e mexe)
alter table of_os        enable row level security;
alter table of_os_itens  enable row level security;
drop policy if exists of_os_all on of_os;
create policy of_os_all on of_os for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_os_itens_all on of_os_itens;
create policy of_os_itens_all on of_os_itens for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_os, of_os_itens from anon;
grant select, insert, update, delete on of_os, of_os_itens to authenticated;
grant usage, select on sequence of_os_numero_seq to authenticated;

-- conferência: devem aparecer 4 linhas "ok"
select 'tabela of_os' as item,
       case when to_regclass('public.of_os') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'tabela of_os_itens',
       case when to_regclass('public.of_os_itens') is not null then 'ok' else 'FALHOU' end
union all
select 'segurança (RLS) ligada',
       case when (select bool_and(relrowsecurity) from pg_class where oid in (to_regclass('public.of_os'), to_regclass('public.of_os_itens'))) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_os', 'select') and not has_table_privilege('anon', 'public.of_os_itens', 'select') then 'ok' else 'FALHOU' end;
