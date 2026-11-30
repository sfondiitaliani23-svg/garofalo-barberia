/**
 * Ferie e chiusure (30/11/2026): controllo dei periodi già bloccati.
 * Un nuovo blocco che sta tutto dentro uno già salvato non serve: l'admin riceve un messaggio chiaro
 * con le date del blocco esistente, invece di un salvataggio doppio.
 * Le sovrapposizioni parziali restano permesse (allungano un periodo).
 */

export type TimeOffRange = {
  id: string;
  barber_id: string | null;
  start_at: string;
  end_at: string;
};

/**
 * Restituisce il blocco già salvato che copre tutto il nuovo periodo, oppure null.
 * Un blocco del salone (barber_id null) copre ogni barbiere; un blocco di un barbiere copre solo lui.
 */
export function findCoveringTimeOff(
  entries: TimeOffRange[],
  next: { barberId: string | null; startAt: Date; endAt: Date }
): TimeOffRange | null {
  const start = next.startAt.getTime();
  const end = next.endAt.getTime();
  for (const entry of entries) {
    const sameScope = entry.barber_id === null || entry.barber_id === next.barberId;
    if (!sameScope) continue;
    const entryStart = new Date(entry.start_at).getTime();
    const entryEnd = new Date(entry.end_at).getTime();
    if (Number.isNaN(entryStart) || Number.isNaN(entryEnd)) continue;
    if (entryStart <= start && entryEnd >= end) return entry;
  }
  return null;
}
