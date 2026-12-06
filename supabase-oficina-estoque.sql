-- =====================================================================
-- BANHEZA OFICINA — Etapa 3: estoque, compras, fornecedores e vendas de balcão
-- Rode DEPOIS do supabase-oficina-base.sql, do supabase-oficina-produtos.sql
-- e do supabase-oficina-os.sql. Pode rodar mais de uma vez.
--
-- Para desfazer (apaga fornecedores, compras, vendas e todo o histórico de estoque;
-- o saldo de estoque dos produtos fica como está):
--   drop table if exists of_vendas_itens, of_vendas, of_compras_itens, of_compras, of_estoque_mov, of_fornecedores cascade;
--   drop sequence if exists of_compra_numero_seq; drop sequence if exists of_venda_numero_seq;
--   drop function if exists of_estoque_aplica();
-- =====================================================================

create sequence if not exists of_compra_numero_seq;
create sequence if not exists of_venda_numero_seq;

-- ---------- fornecedores ----------
create table if not exists of_fornecedores (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  nome       text not null,
  doc        text not null default '',
  contato    text not null default '',
  tel        text not null default '',
  whatsapp   text not null default '',
  email      text not null default '',
  cidade     text not null default '',
  obs        text not null default '',
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);
create unique index if not exists of_fornecedores_nome_uk on of_fornecedores (empresa_id, lower(nome));

-- fornecedores que já aparecem nos produtos (ex.: Super Soldas) entram sozinhos
insert into of_fornecedores (empresa_id, nome)
select distinct p.empresa_id, p.fornecedor from of_produtos p where p.fornecedor <> ''
on conflict do nothing;

-- ---------- movimentos de estoque (livro-razão: só entra, nunca se apaga nem se altera) ----------
create table if not exists of_estoque_mov (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  produto_id  uuid not null references of_produtos(id) on delete cascade,
  qtd         numeric(12,3) not null check (qtd <> 0),      -- positivo = entrou, negativo = saiu
  custo_unit  numeric(12,2),
  origem      text not null check (origem in ('inicial','compra','venda','os','ajuste')),
  ref_id      uuid,                                         -- compra, venda ou ordem de serviço de onde veio
  obs         text not null default '',
  criado_em   timestamptz not null default now()
);
create index if not exists of_estoque_mov_prod_idx on of_estoque_mov (produto_id, criado_em desc);
create index if not exists of_estoque_mov_ref_idx  on of_estoque_mov (origem, ref_id);
create index if not exists of_estoque_mov_emp_idx  on of_estoque_mov (empresa_id);

-- cada movimento atualiza o saldo do produto na mesma operação (o saldo nunca fica fora de sincronia)
create or replace function of_estoque_aplica() returns trigger language plpgsql as $$
begin
  update of_produtos set estoque = estoque + new.qtd where id = new.produto_id;
  return new;
end $$;
drop trigger if exists trg_of_estoque_aplica on of_estoque_mov;
create trigger trg_of_estoque_aplica after insert on of_estoque_mov
  for each row execute function of_estoque_aplica();

-- ---------- compras ----------
create table if not exists of_compras (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  numero          int  not null default nextval('of_compra_numero_seq'),
  fornecedor_id   uuid references of_fornecedores(id) on delete set null,
  fornecedor_nome text not null default '',
  data            date not null default current_date,
  nf              text not null default '',
  total           numeric(12,2) not null default 0,
  forma_pgto      text not null default '',
  pago            boolean not null default true,
  vencimento      date,
  obs             text not null default '',
  criado_em       timestamptz not null default now()
);
create unique index if not exists of_compras_numero_uk on of_compras (empresa_id, numero);
create index if not exists of_compras_emp_idx on of_compras (empresa_id);

create table if not exists of_compras_itens (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  compra_id   uuid not null references of_compras(id) on delete cascade,
  produto_id  uuid references of_produtos(id) on delete set null,
  descricao   text not null,
  qtd         numeric(12,3) not null check (qtd > 0),
  custo_unit  numeric(12,2) not null default 0 check (custo_unit >= 0),
  ordem       int not null default 0
);
create index if not exists of_compras_itens_idx on of_compras_itens (compra_id);

-- ---------- vendas de balcão ----------
create table if not exists of_vendas (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  numero        int  not null default nextval('of_venda_numero_seq'),
  cliente_id    uuid references of_clientes(id) on delete set null,
  cliente_nome  text not null default '',
  data          date not null default current_date,
  desconto      numeric(12,2) not null default 0,
  total         numeric(12,2) not null default 0,
  forma_pgto    text not null default '',
  pago          boolean not null default true,
  status        text not null default 'concluida' check (status in ('concluida','cancelada')),
  obs           text not null default '',
  criado_em     timestamptz not null default now()
);
create unique index if not exists of_vendas_numero_uk on of_vendas (empresa_id, numero);
create index if not exists of_vendas_emp_idx on of_vendas (empresa_id);

create table if not exists of_vendas_itens (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  venda_id    uuid not null references of_vendas(id) on delete cascade,
  produto_id  uuid references of_produtos(id) on delete set null,
  descricao   text not null,
  qtd         numeric(12,3) not null check (qtd > 0),
  preco_unit  numeric(12,2) not null default 0 check (preco_unit >= 0),
  custo_unit  numeric(12,2),                               -- custo do produto no dia da venda (para o lucro nos relatórios)
  ordem       int not null default 0
);
create index if not exists of_vendas_itens_idx on of_vendas_itens (venda_id);

-- ---------- segurança (igual às outras tabelas) ----------
alter table of_fornecedores   enable row level security;
alter table of_estoque_mov    enable row level security;
alter table of_compras        enable row level security;
alter table of_compras_itens  enable row level security;
alter table of_vendas         enable row level security;
alter table of_vendas_itens   enable row level security;

drop policy if exists of_fornecedores_all on of_fornecedores;
create policy of_fornecedores_all on of_fornecedores for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_estoque_mov_sel on of_estoque_mov;
create policy of_estoque_mov_sel on of_estoque_mov for select to authenticated using (empresa_id = of_minha_empresa());
drop policy if exists of_estoque_mov_ins on of_estoque_mov;
create policy of_estoque_mov_ins on of_estoque_mov for insert to authenticated with check (empresa_id = of_minha_empresa());
drop policy if exists of_compras_all on of_compras;
create policy of_compras_all on of_compras for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_compras_itens_all on of_compras_itens;
create policy of_compras_itens_all on of_compras_itens for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_vendas_all on of_vendas;
create policy of_vendas_all on of_vendas for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
drop policy if exists of_vendas_itens_all on of_vendas_itens;
create policy of_vendas_itens_all on of_vendas_itens for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());

revoke all on of_fornecedores, of_estoque_mov, of_compras, of_compras_itens, of_vendas, of_vendas_itens from anon;
grant select, insert, update, delete on of_fornecedores, of_compras, of_compras_itens, of_vendas, of_vendas_itens to authenticated;
revoke all on of_estoque_mov from authenticated;              -- o Supabase libera tudo por padrão; aqui tiramos
grant select, insert on of_estoque_mov to authenticated;      -- sem update/delete: o histórico de estoque não se apaga
grant usage, select on sequence of_compra_numero_seq, of_venda_numero_seq to authenticated;

-- conferência: devem aparecer 4 linhas "ok"
select 'tabelas criadas' as item,
       case when to_regclass('public.of_fornecedores') is not null and to_regclass('public.of_estoque_mov') is not null
             and to_regclass('public.of_compras') is not null and to_regclass('public.of_vendas') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'segurança (RLS) ligada',
       case when (select bool_and(relrowsecurity) from pg_class where oid in (to_regclass('public.of_fornecedores'), to_regclass('public.of_estoque_mov'),
            to_regclass('public.of_compras'), to_regclass('public.of_compras_itens'), to_regclass('public.of_vendas'), to_regclass('public.of_vendas_itens'))) then 'ok' else 'FALHOU' end
union all
select 'visitante sem acesso',
       case when not has_table_privilege('anon', 'public.of_estoque_mov', 'select') and not has_table_privilege('anon', 'public.of_vendas', 'select')
             and not has_table_privilege('anon', 'public.of_compras', 'select') then 'ok' else 'FALHOU' end
union all
select 'histórico de estoque não se apaga',
       case when not has_table_privilege('authenticated', 'public.of_estoque_mov', 'delete') and not has_table_privilege('authenticated', 'public.of_estoque_mov', 'update') then 'ok' else 'FALHOU' end;
