// Promemoria: "prenota" l'invio nel database prima di mandarlo.
// Se il controllo orario parte due volte quasi insieme, solo uno dei due
// trova il campo vuoto e lo riempie: l'altro salta, e il cliente non riceve
// due promemoria. Se l'invio fallisce, la prenotazione si toglie e il
// promemoria riparte al giro dopo (come prima).

export type ReminderColumn = 'reminder_whatsapp_sent_at' | 'reminder_email_sent_at';

// Il minimo del client Supabase che serve qui (così il test usa il finto Supabase).
type UpdateQuery = {
  in(column: string, values: string[]): UpdateQuery;
  is(column: string, value: null): UpdateQuery;
  eq(column: string, value: string): UpdateQuery;
  select(columns: string): PromiseLike<{ data: unknown[] | null; error: unknown }>;
  then: PromiseLike<{ error: unknown }>['then'];
};
export type ReminderDb = {
  from(table: 'appointments'): { update(values: Record<string, string | null>): UpdateQuery };
};

/** Segna l'orario solo dove è ancora vuoto. true = l'invio tocca a noi. */
export async function claimReminder(db: ReminderDb, column: ReminderColumn, ids: string[], nowIso: string): Promise<boolean> {
  if (ids.length === 0) return false;
  const { data, error } = await db
    .from('appointments')
    .update({ [column]: nowIso })
    .in('id', ids)
    .is(column, null)
    .select('id');
  return !error && (data?.length ?? 0) > 0;
}

/** Invio fallito: toglie solo il segno messo da noi (stesso orario). */
export async function releaseReminder(db: ReminderDb, column: ReminderColumn, ids: string[], nowIso: string): Promise<void> {
  if (ids.length === 0) return;
  await db.from('appointments').update({ [column]: null }).in('id', ids).eq(column, nowIso);
}
