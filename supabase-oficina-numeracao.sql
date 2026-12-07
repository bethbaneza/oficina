-- =====================================================================
-- BANHEZA OFICINA — numeração própria dos produtos ("Meu número")
-- Rode DEPOIS do supabase-oficina-produtos.sql. Pode rodar mais de uma vez.
--
-- O número é automático (0001, 0002…), não muda depois de dado e não é reaproveitado
-- quando um produto é excluído. O código do fornecedor continua como está.
--
-- Para desfazer a automação (os números já dados continuam nos produtos):
--   drop trigger if exists trg_of_produtos_numera on of_produtos;
--   drop function if exists of_produtos_numera();
--   drop index if exists of_produtos_codint_uk;
--   alter table of_empresas drop column if exists ult_num_produto;
-- =====================================================================

-- último número já usado (o app não consegue alterar este campo)
alter table of_empresas add column if not exists ult_num_produto bigint not null default 0;

-- numera os produtos que já existem, agrupados por categoria, montadora e nome
with base as (
  select empresa_id,
         coalesce(max(codigo_interno::bigint) filter (where codigo_interno ~ '^[0-9]{1,9}$'), 0) as ult
    from of_produtos group by empresa_id
), novos as (
  select p.id,
         b.ult + row_number() over (partition by p.empresa_id
                                    order by p.categoria, p.montadora, p.nome, p.fornecedor, p.cod_fornecedor) as n
    from of_produtos p join base b on b.empresa_id = p.empresa_id
   where p.codigo_interno = ''
)
update of_produtos p
   set codigo_interno = lpad(novos.n::text, greatest(4, length(novos.n::text)), '0')
  from novos
 where p.id = novos.id;

update of_empresas e
   set ult_num_produto = greatest(e.ult_num_produto, coalesce((
         select max(p.codigo_interno::bigint) from of_produtos p
          where p.empresa_id = e.id and p.codigo_interno ~ '^[0-9]{1,9}$'), 0));

create unique index if not exists of_produtos_codint_uk on of_produtos (empresa_id, codigo_interno)
  where codigo_interno <> '';

-- produto novo recebe o próximo número; número já dado não muda
create or replace function of_produtos_numera() returns trigger
  language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  if tg_op = 'UPDATE' then
    if old.codigo_interno <> '' then new.codigo_interno := old.codigo_interno; end if;
    return new;
  end if;
  update of_empresas set ult_num_produto = ult_num_produto + 1
   where id = new.empresa_id returning ult_num_produto into n;
  new.codigo_interno := lpad(n::text, greatest(4, length(n::text)), '0');
  return new;
end $$;
revoke all on function of_produtos_numera() from public, anon, authenticated;
drop trigger if exists trg_of_produtos_numera on of_produtos;
create trigger trg_of_produtos_numera before insert or update on of_produtos
  for each row execute function of_produtos_numera();

-- conferência: devem aparecer 3 linhas "ok"
select 'todos os produtos numerados' as item,
       case when not exists (select 1 from of_produtos where codigo_interno = '') then 'ok' else 'FALHOU' end as resultado
union all
select 'numeração automática ligada',
       case when exists (select 1 from pg_trigger where tgname = 'trg_of_produtos_numera') then 'ok' else 'FALHOU' end
union all
select 'número não se repete',
       case when to_regclass('public.of_produtos_codint_uk') is not null then 'ok' else 'FALHOU' end;
