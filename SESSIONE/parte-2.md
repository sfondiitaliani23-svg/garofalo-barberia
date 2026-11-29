# Sessione 29/11/2026 (pomeriggio) — video agenti always-on, promemoria, privacy dei registri

## Decisioni (e perché)
- **Video analizzato**: «Come Costruire Agenti AI ALWAYS-ON (guida Anthropic)», Dario Fontanel. Trascrizione presa dal pannello «Trascrizione» di YouTube nel browser integrato (yt-dlp non installato; i sottotitoli via `timedtext` uscivano vuoti). Idea utile: non fare mai due volte lo stesso lavoro. Non costruito un agente always-on: per la barberia basta il cron che c'è.
- **Promemoria senza doppioni**: prima si prenota l'invio nel database (`update … where col is null returning id`), poi si manda; se fallisce si toglie il segno (solo quello con lo stesso orario). Prima era «invia poi segna».
- **Privacy**: il cron restituiva nome e telefono dei clienti e la Action li stampava nel registro pubblico. Ora la rotta risponde solo con conteggi e il workflow stampa solo il codice HTTP (doppia difesa).
- **Registri vecchi**: cancellati solo i registri (non le corse) con dati: 181. Gli altri puliti o già scaduti (GitHub li tiene 90 giorni: risposta 410).
- **Maurizio Barber Shop**: controllato in una sessione separata (regola: non toccarlo da qui). 1292 corse, 0 con dati: le sue Action non chiamano il sito. Solo una nota in `docs/AVANZAMENTO.md` (commit 65b00285).
- Eliseo vuole che si proceda in autonomia fino al deploy, anche con i link che manda.

## File toccati
- `lib/utils/reminder-claim.ts` (nuovo), `lib/utils/reminders.ts`, `tests/reminder-claim.test.mjs` (nuovo).
- `app/api/cron/appointment-reminders/route.ts`, `.github/workflows/appointment-reminders.yml`.
- `CLAUDE.md` (regole privacy e promemoria, 174 test).

## Commit
6bff31a promemoria senza doppioni · 143eb75 privacy dei registri. Deploy entrambi «completed success».

## Prove
- tsc pulito, `npm test` 174/174.
- Prima corsa automatica dopo la correzione (18:40): registro con solo «Esito HTTP 200».
- 181 cancellazioni verificate online (404). Copia locale di `gh` cancellata (1025 file).

## Attenzione per la prossima volta
- Il limite dell'API GitHub (5000 richieste l'ora) si esaurisce scaricando molti registri; quando è esaurito `gh run view --log` fallisce in silenzio: contare gli errori a parte.
- `gh run view --log` usa una copia locale: per verificare una cancellazione chiedere all'API (`gh api -i …/logs` → 404/410).

## Parole chiave
always-on, agenti, Dario Fontanel, trascrizione, promemoria, reminder, doppio invio, claimReminder, releaseReminder, privacy, registri, log, GitHub Actions, repository pubblico, curl, Esito HTTP, cancellare registri, 410 scaduti, rate limit, Maurizio, AVANZAMENTO
