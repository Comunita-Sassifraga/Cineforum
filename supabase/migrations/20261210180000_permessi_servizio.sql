-- Permessi espliciti per la chiave di backend (ruolo service_role).
--
-- Le migrazioni precedenti lasciano "chiuse" tutte le tabelle ad anon e
-- authenticated e contavano sul fatto che service_role ricevesse da solo i
-- permessi su ciò che nasce nello schema public. Nei progetti Supabase nuovi
-- non succede più: senza una concessione esplicita, ogni lettura fatta dal
-- server con la chiave segreta (calendario, programma, classifica) fallisce con
-- "permission denied for table ...".
--
-- Si concede solo a service_role. anon e authenticated restano senza nulla.

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Anche per ciò che verrà creato dopo da una migrazione.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
