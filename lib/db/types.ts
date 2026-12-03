/**
 * Tipi del database. Non generati: la CLI di Supabase li genera solo con Docker
 * (ruling R4). Ogni wrapper in `lib/db/` dichiara da sé il tipo di ciò che
 * restituisce; qui il client resta senza schema.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = any;
