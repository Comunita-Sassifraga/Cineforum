#!/usr/bin/env bash
# Ricarica una copia dei dati (supabase db dump --data-only) in un database che
# ha già tutte le migrazioni. CANCELLA i dati che trova: le migrazioni mettono
# serate e film iniziali, e senza svuotare prima il ripristino si ferma sui doppioni.
#
#   strumenti/ripristina-dati.sh dati-AAAA-MM-GG.sql postgresql://postgres:postgres@127.0.0.1:54322/postgres
#
# Tutto in una transazione: se qualcosa va storto non cambia nulla.
set -euo pipefail

copia="${1:?manca il file della copia}"
database="${2:?manca il database}"
[ -s "$copia" ] || { echo "La copia non c'è o è vuota: $copia" >&2; exit 1; }

case "$database" in
  *@127.0.0.1:*|*@localhost:*) ;;
  *)
    # Fuori dal proprio computer si chiede conferma esplicita.
    [ "${CONFERMO_CANCELLAZIONE:-}" = "si" ] || {
      echo "Questo database non è sul tuo computer. Per procedere: CONFERMO_CANCELLAZIONE=si" >&2; exit 1; }
    ;;
esac

{
  # Durante il caricamento niente trigger né controlli tra tabelle: l'ordine nel file non conta.
  echo "set session_replication_role = replica;"
  echo "do \$\$ declare elenco text; begin
    select string_agg(format('%I.%I', schemaname, tablename), ', ') into elenco from pg_tables where schemaname = 'public';
    execute 'truncate ' || elenco || ' cascade';
    delete from auth.users;
  end \$\$;"
  cat "$copia"
} | psql "$database" --quiet --set ON_ERROR_STOP=1 --single-transaction --output /dev/null

echo "Ripristinato. Righe per tabella:"
psql "$database" --tuples-only --no-align --field-separator ' ' --command "
  select tablename, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', tablename), false, true, '')))[1]
  from pg_tables where schemaname = 'public' order by 1;
  select 'auth.users', count(*) from auth.users;"
