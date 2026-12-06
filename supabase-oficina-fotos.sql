-- =====================================================================
-- BANHEZA OFICINA — Etapa 6: fotos nas ordens de serviço
-- Rode DEPOIS dos arquivos base e os. Pode rodar mais de uma vez.
-- Cria a tabela das fotos e um espaço de armazenamento PRIVADO (só quem está logado vê).
--
-- Para desfazer (apaga o registro das fotos; os arquivos ficam no Storage até você apagar a pasta of-fotos):
--   drop table if exists of_os_fotos cascade;
--   drop policy if exists of_fotos_sel on storage.objects;
--   drop policy if exists of_fotos_ins on storage.objects;
--   drop policy if exists of_fotos_del on storage.objects;
-- =====================================================================

create table if not exists of_os_fotos (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default of_minha_empresa() references of_empresas(id) on delete cascade,
  os_id      uuid not null references of_os(id) on delete cascade,
  path       text not null,                                  -- caminho do arquivo no Storage
  momento    text not null default 'entrada' check (momento in ('entrada','servico','entrega')),
  legenda    text not null default '',
  criado_em  timestamptz not null default now()
);
create index if not exists of_os_fotos_os_idx  on of_os_fotos (os_id);
create index if not exists of_os_fotos_emp_idx on of_os_fotos (empresa_id);

alter table of_os_fotos enable row level security;
drop policy if exists of_os_fotos_all on of_os_fotos;
create policy of_os_fotos_all on of_os_fotos for all to authenticated
  using (empresa_id = of_minha_empresa()) with check (empresa_id = of_minha_empresa());
revoke all on of_os_fotos from anon;
grant select, insert, update, delete on of_os_fotos to authenticated;

-- espaço de armazenamento privado: só imagens, até 5 MB cada
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('of-fotos', 'of-fotos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- cada empresa só enxerga e mexe na própria pasta (o primeiro nível do caminho é o id da empresa)
drop policy if exists of_fotos_sel on storage.objects;
create policy of_fotos_sel on storage.objects for select to authenticated
  using (bucket_id = 'of-fotos' and (storage.foldername(name))[1] = of_minha_empresa()::text);
drop policy if exists of_fotos_ins on storage.objects;
create policy of_fotos_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'of-fotos' and (storage.foldername(name))[1] = of_minha_empresa()::text);
drop policy if exists of_fotos_del on storage.objects;
create policy of_fotos_del on storage.objects for delete to authenticated
  using (bucket_id = 'of-fotos' and (storage.foldername(name))[1] = of_minha_empresa()::text);

-- conferência: devem aparecer 4 linhas "ok"
select 'tabela criada' as item,
       case when to_regclass('public.of_os_fotos') is not null then 'ok' else 'FALHOU' end as resultado
union all
select 'segurança (RLS) ligada e visitante sem acesso',
       case when (select relrowsecurity from pg_class where oid = to_regclass('public.of_os_fotos'))
             and not has_table_privilege('anon', 'public.of_os_fotos', 'select') then 'ok' else 'FALHOU' end
union all
select 'espaço de fotos privado',
       case when exists (select 1 from storage.buckets where id = 'of-fotos' and public = false) then 'ok' else 'FALHOU' end
union all
select 'regras de acesso às fotos',
       case when (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
                  and policyname in ('of_fotos_sel','of_fotos_ins','of_fotos_del')) = 3 then 'ok' else 'FALHOU' end;
