/**
 * Parametri configurabili: unica fonte di verità per ogni limite che l'app
 * applica. Niente in `app/`, `lib/` o `tests/` ne scrive uno a mano.
 * Quelli del cineforum (date, soglie del voto) stanno in `config/cineforum.ts`.
 */

/** Validità del link di accesso, in minuti. */
export const VALIDITA_LINK_MINUTI = 15;

/** Durata della sessione, in giorni, contata dall'ultimo uso. */
export const DURATA_SESSIONE_GIORNI = 30;

/** Richieste di link consentite per indirizzo email, all'ora. */
export const MAX_LINK_PER_EMAIL_ORA = 5;

/** Richieste di link consentite per indirizzo di rete, all'ora. */
export const MAX_LINK_PER_RETE_ORA = 20;

/** Tentativi di codice di presenza consentiti per persona, all'ora. */
export const MAX_TENTATIVI_CODICE_ORA = 5;

/**
 * Ore dopo le quali una richiesta di link mai aperta viene rimossa. Un tale
 * indirizzo non ha profilo: esiste solo il residuo creato in Supabase Auth.
 */
export const ORE_RICHIESTE_INCOMPLETE = 24;

/**
 * Mesi senza accessi dopo i quali un account viene cancellato dalla pulizia
 * notturna (con gli stessi effetti di "Cancella il mio account"). Gli
 * amministratori non si cancellano. Meno di 6 mesi il database lo rifiuta.
 * Va tenuto uguale a quanto dice l'informativa privacy.
 */
export const MESI_INATTIVITA_ACCOUNT = 24;

/** Fuso in cui "oggi" si calcola sempre. */
export const FUSO_ORARIO = "Europe/Rome";

/** Mittente di ogni email in uscita. Mai il dominio principale. */
export const EMAIL_MITTENTE = "noreply@cineforum.sassifraga.org";

/** Dove risponde l'app (dominio da confermare). */
export const URL_APP = process.env.URL_APP ?? "https://cineforum.sassifraga.org";

/** Sito dell'associazione, collegato da logo e piè di pagina. */
export const URL_SITO = "https://www.sassifraga.org";

/** Informativa privacy dell'associazione (va aggiornata perché copra anche il Cineforum). */
export const URL_INFORMATIVA_PRIVACY = "https://www.sassifraga.org/trasparenza/privacy";

/** Ora d'inizio di ogni serata, se non se ne scrive un'altra. Il database usa lo stesso valore (21:00). */
export const ORA_INIZIO_SERATA = "21:00";

/** L'avviso per email parte quanti giorni prima della serata: il giorno in cui chiude il voto. */
export const GIORNI_AVVISO_SERATA = 7;

/** Ora di Roma (0-23) a cui parte l'avviso, quel giorno. */
export const ORA_INVIO_AVVISO = 9;

/** Pausa tra un'email e l'altra: Resend accetta 2 richieste al secondo. */
export const PAUSA_TRA_EMAIL_MS = 600;

/**
 * Email di avviso e di promemoria spedibili in un giorno (giorno UTC). Resend
 * gratuito ne concede 100 al giorno, e il tetto comprende anche le email di
 * accesso (link magico): qui se ne lasciano 20 libere per loro. Chi resta fuori
 * riceve l'email il giorno dopo.
 */
export const EMAIL_AVVISI_MAX_AL_GIORNO = 80;
