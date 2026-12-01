# Barberia Garofalo

Sito e prenotazioni (barberiagarofalo.it). Parte di M×E Barber Lab. Next.js 15.5 (App Router) + Tailwind v4 + Supabase. Deploy: Vercel da GitHub Actions a ogni push su `main`.
Repo: sfondiitaliani23-svg/garofalo-barberia. Amministratori: Luigi Garofalo (titolare) ed Eliseo (co-founder, dal 17/10/2026, ruolo `admin`).

## Regole fisse
- Partita IVA della barberia: 04564070714 (Luigi, 13/11/2026), in `SITE_CONFIG.vatNumber`: piè di pagina, privacy, dati Google (`vatID`).
- Risposte a Eliseo in italiano, frasi corte e semplici. Il suo nome è Eliseo.
- Testi del sito sempre in italiano e inglese: `L(lang, it, en)` e `useLang`.
- Ogni testo nuovo che leggono i clienti (pagine, email, avvisi, notifiche, messaggi WhatsApp) passa prima dalla skill `testo-umano`: niente frasi da IA. Non cambiare fatti, prezzi, orari o promesse.
- Mai chiavi segrete in `NEXT_PUBLIC_*`. La chiave di servizio Supabase sta solo lato server.
- Ogni azione admin passa da `requireAdmin` (`@/lib/auth`). Le rotte cron richiedono il codice segreto.
- `createServiceClient()` non ha sessione (`auth.getUser()` dà null): il controllo admin è `requireAdmin()`.
- Nuove tabelle: RLS nella migrazione. Le migrazioni SQL le esegue Eliseo in Supabase: non dire "fatto" finché non conferma.
- Nessuna foto di persone senza liberatoria. Nessuna promessa medica nei testi sui massaggi.
- Non toccare il repository di Maurizio Barber Shop da qui.
- Dati dei clienti: mai in log, mai nei prompt dell'assistente IA.
- WhatsApp: i colori di stato (verde, rosso) restano com'è, di proposito.

## Azioni del server
- In produzione Next nasconde i messaggi di errore lanciati. Le azioni restituiscono `{ ok: true, … }` o `{ ok: false, error }`, non lanciano. Il client mostra `error`.
- Non mettere funzioni di invio dentro file `'use server'`: ogni funzione esportata diventa chiamabile da chiunque.

## Prima di un push
- `npx tsc --noEmit`, poi `git checkout tsconfig.tsbuildinfo`.
- `npm test` (174 test al 29/11/2026, Node 22, alias `@/…` da `tests/register-alias.mjs`). I moduli in `lib/` usano solo TypeScript "cancellabile" (niente enum, niente parametri con modificatori).
- `tests/booking-e2e.test.mjs`: prenotazione vera su Postgres in memoria (PGlite) con le migrazioni di `supabase/migrations`; finto Supabase in `tests/helpers/fake-supabase.mjs`, finti moduli in `tests/mocks/`. Una migrazione che tocca le prenotazioni va nella lista `MIGRATIONS` lì. Nei test serve `NEXT_PUBLIC_SUPABASE_URL`, altrimenti il sito usa gli orari di ripiego.
- `tests/links.test.mjs` boccia `revalidatePath` e link verso pagine che non esistono.
- `next build` funziona anche in locale (font nel progetto, vedi sotto); avvisi di Supabase irraggiungibile durante la build sono normali e non la fermano. Il controllo finale resta il deploy. Niente eslint.
- Font locali (29/11/2026): Montserrat (file variabile, pesi 400–700) e Rye (400), solo caratteri latini, in `app/fonts/*.woff2`, caricati con `next/font/local` in `app/layout.tsx` (variabili `--font-sans` e `--font-display`). Non tornare a `next/font/google`: il 29/11/2026 Google Fonts ha risposto male durante la build su Vercel (`next/font` … `reading '1'`) e il deploy è fallito. Per un nuovo peso o carattere: scaricare il `.woff2` latino da Google Fonts in `app/fonts/` e aggiungerlo lì.
- Commit in italiano, chiari, con le righe di attribuzione della sessione. Solo documenti: `[skip ci]`.

## Deploy
- Un push nuovo annulla la corsa precedente. Prima di dire "è online", verificare per SHA (`gh run list`) che "Deploy su Vercel" sia `completed success`. Il flusso "Controllo backend" è separato.
- Se un passo Vercel fallisce senza motivo: `gh run rerun --failed`.
- Il repository è **pubblico**, quindi anche i registri delle GitHub Actions. Le rotte cron rispondono solo con conteggi (mai nomi, telefoni, email) e i workflow chiamano il sito con `curl -fsS -o /dev/null -w "Esito HTTP %{http_code}\n"`. Il 29/11/2026 il promemoria stampava nome e telefono dei clienti: 181 registri cancellati (API `DELETE .../actions/runs/<id>/logs`); `gh run view --log` tiene una copia in `%LOCALAPPDATA%\GitHub CLI\run-log-*.zip`, da cancellare dopo.
- Promemoria (29/11/2026): l'invio si prenota prima di mandarlo (`claimReminder`/`releaseReminder` in `lib/utils/reminder-claim.ts`, test `reminder-claim.test.mjs`), così un giro doppio non manda due messaggi.
- Il sito vero non è raggiungibile dal sandbox: Eliseo verifica con Ctrl+F5 e screenshot.
- `sleep` è bloccato: per aspettare `timeout 25 tail -f /dev/null`.

## Prenotazioni
- Online i tagli ("Taglio e shampoo", "Taglio baby") solo con Luigi (richiesta di Francesco, 16/10/2026). Francesco e Vittorio: barba e styling. Dall'admin si prenota con tutti. Codice: `isBarberAllowedForCut` (`lib/utils/barber-schedule.ts`), filtro in `BookingWizard.tsx`, controlli server in `lib/actions/bookings.ts` e `availability.ts`.
- Prenotazione istantanea (admin): `AdminInstantBookingModal.tsx`, 3 passi (Dati, Servizi, Riepilogo, che compare solo al passo 3).
- Voce: `lib/utils/voice-booking.ts` (`parseBookingSpeech`, test `voice-booking.test.mjs`), usato anche da `AdminAppointmentForm.tsx`. Solo Chrome. `recognition.phrases` rifiutato. L'errore `aborted` è normale. `Permissions-Policy` in `next.config.ts` deve restare `microphone=(self)`.
- Giorni sbloccati (13/11/2026, richiesta di Luigi): restano prenotabili anche dentro ferie e chiusure. Elenco in `site_content` (chiave `prenotazioni:giorni-sbloccati`, nessuna migrazione); senza salvataggio valgono 22 e 23 dicembre 2026. Calcolo puro `applyUnlockedDays` (`lib/utils/unlocked-days.ts`, test `unlocked-days.test.mjs`), lettura `lib/unlocked-days-server.ts`, applicato in `fetchBookingContext`. L'admin li gestisce in Team (`/admin/staff`, `UnlockedDaysCard.tsx`, azione `saveUnlockedDaysAction`).
- Orari natalizi 2026 (locandina del 13/11/2026) in `lib/utils/special-openings.ts`: 20 (08:30-13:30), 21 e 28 (spezzato), 22 e 23 (08:30-20:30 continuato), 30 (08:30-20:30 continuato, richiesta di Luigi del 01/12/2026), 31 (09:00-14:30); chiusi 24-27 dicembre e 1-6 gennaio (`SPECIAL_CLOSURES`, valgono più dei giorni sbloccati). Nei giorni speciali valgono gli orari del salone, non i turni settimanali, e le ferie non li bloccano. Online prenotabili tutti dal 1° dicembre (`bookableFrom`), anche 22 e 23 (richiesta di Luigi, 13/11/2026); dall'admin sempre.
- Dopo disdetta o "completato" compare "Annulla" per 8 secondi (`undoStatusToast`). Eliminare un cliente richiede di scrivere ELIMINA (`AdminCustomerDialogs.tsx`).

## Lista d'attesa
- Giorno al completo: `WaitlistForm.tsx` (in `BookingWizard`) → `joinWaitlist` (`lib/actions/waitlist.ts`). Tabella `waitlist_entries`, migrazione `014_lista_attesa.sql` (eseguita da Eliseo).
- Dopo una disdetta (`cancelAppointment`, o `updateAppointmentStatus` con `cancelled`) `notifyWaitlistForDate` (`lib/utils/waitlist-notify.ts`) scrive a chi aspetta: al massimo 3 per volta, solo se c'è un orario libero. Non lancia mai errori.

## Notifiche sul telefono
- Web Push in `lib/utils/push.ts` (chiavi VAPID create da sole, iscrizioni in `site_content`), `components/customer/PushManager.tsx`, invio dall'admin in Inbox → "Notifiche ai clienti" (`lib/actions/push-admin.ts`).

## Recensioni
- Email "com'è andata?" (`lib/utils/review-request.ts`, scelta dei destinatari in `review-request-select.ts`): parte 24 ore dopo la fine di un appuntamento confermato o completato, con email, mai disdetto. Gira ogni 15 minuti dentro `/api/cron/appointment-reminders`, solo tra le 08:00 e le 22:00. Una richiesta ogni 30 giorni, 10 per giro. Si spegne con `REVIEW_EMAILS=off`; `/api/cron/review-requests?dry=1` mostra chi la riceverebbe.
- Le stelle nell'email portano a `/recensioni/nuova?stelle=N` (e `/en/...`). "Non inviarmele più" è separato da quello di "è ora di tornare" (`optout-rec:` contro `optout:`).
- Non c'è un campo "prenotato dal sito": l'email parte per ogni appuntamento con email, anche se inserito dall'admin. Per limitarla al sito serve una colonna `source` (migrazione, la esegue Eliseo).

## Storie (Wrapped + storie di Instagram)
- 02/11/2026: la pagina si chiama **Stories** (storie del giorno), indirizzo `/stories` e `/en/stories`; `/wrapped` reindirizza lì (`next.config.ts`). «Wrapped» non compare più al pubblico: il riepilogo personale è il cerchio «Il tuo anno».
- Tabella `stories` e spazio file `storie` (pubblico, 20 MB, solo immagini e video): migrazione `016_storie.sql`, eseguita da Eliseo il 26/10/2026. Se mancasse, il sito funziona e il cerchio "Novità" non compare.
- Calcoli puri in `lib/utils/stories.ts` (test `stories.test.mjs`); lettura pubblica in `lib/stories-server.ts` (cache 60 s, tag `stories`); azioni in `lib/actions/stories.ts`.
- Home: `components/stories/StoriesBar.tsx` sotto "Prenota ora"; visore `StoriesViewer.tsx`; immagine da condividere `shareCard.ts` (1080x1920, niente dati privati).
- Wrapped personale: solo per il cliente con accesso, visite fatte dell'anno, combo = una visita, **mai importi**.
- Stories veloci (02/11/2026): per admin, dipendente e tester, scorrendo il dito sul pulsante dell'IA (`EliseoChat.tsx`, niente pulsantino) si passa alla fotocamera (`components/stories/QuickStory.tsx`, scelta in `localStorage` `gb-fab-mode`). Menu: scatta una foto, allega una foto, registra un video, allega un video. Foto tagliata al centro in 9:16 1080x1920 JPEG. Video: tenuto così se verticale 9:16, ≤15 s e ≤20 MB; altrimenti rifatto nel browser (canvas + MediaRecorder, 720x1280, primi 15 s, MP4 o WebM). Liberatoria obbligatoria, 24 ore, stesse azioni dell'admin. Chi può: `canQuickStoryAction`.
- Admin: `/admin/storie`. Admin, dipendente e tester caricano e riordinano; il tester modifica ed elimina solo le sue. Foto e video richiedono la casella della liberatoria. Video fino a 15 secondi. Solo formato verticale 9:16 (`isStoryRatio`, tolleranza 2%), controllato nel browser e nell'azione.

## Sessione e uscita
- Accesso valido almeno 3 mesi (sito e app): `CUSTOMER_SESSION_MAX_AGE_SECONDS` = 95 giorni; chi era entrato con la regola dei 60 giorni riceve 35 giorni in più (`LEGACY_GRACE_MS`).
- Server in Europa: `vercel.json` ha `regions: ["fra1"]` (vicino a Supabase). Senza, le funzioni girano negli Stati Uniti e l'area riservata è lenta.
- `lib/supabase/session-config.ts`: i cookie rimossi tengono `maxAge: 0`, altrimenti l'uscita non funziona.
- `LogoutSubmit.tsx`: pulsante di uscita con attesa. `middleware.ts`: senza cookie `sb-*-auth-token` → /login; admin e tester → /admin/dashboard.
- Dopo l'accesso (`LoginForm.tsx`, `AdminLoginForm.tsx`) usare `window.location.assign`, non `router.push`.

## Grafica "Insegna" (nero e oro)
- Cliente (dal 02/11/2026 in stile app, modello «Video Apps»): `components/layout/cust-skin.css` (`.cust-skin`, classi `app-*`), schede arrotondate, riquadri icona d'oro, dashboard in `app/area-cliente/dashboard/page.tsx`. Admin: `admin-insegna.css` (`.adm-skin`, `.adm-side`), caricato dopo `admin-skin.css`; sopra, dal 02/11/2026, `admin-app.css` (stile app «Video Apps»: schede marroni arrotondate, icone in riquadri d'oro, saluto in scheda col legno, barra del telefono a pillola `.adm-tabbar`). Telefono come app (02/11/2026, 5 schermate approvate da Eliseo nella tavola «Garofalo Admin — App»): barra Oggi · Agenda · Clienti · Numeri · Altro (`AdminSidebar.tsx`), schermata «Oggi» `components/admin/app/AdminTodayApp.tsx` in cima alla dashboard (prossimo cliente, righe da scorrere Fatto/Disdici con Annulla 8 s, usa `updateAppointmentStatus`), pulsante + tondo (`.adm-fab`), prenotazione istantanea come foglio dal basso (`.adm-sheet`). Prossimi: Agenda a colonne per barbiere, Scheda cliente, Numeri. Dashboard: classi `ov-*` in `components/admin/overview/overview.css`; scheda "Oggi" in `AdminOverview.tsx` (`todaySummary` in `lib/utils/dashboard-overview.ts`).
- Numeri principali della dashboard (16/11/2026): le schede `.ov-kpi` entrano una dopo l'altra e il numero sale da 0 al valore vero solo alla prima apertura (`CountUp.tsx`, calcoli in `lib/utils/count-up.ts`, test `count-up.test.mjs`). Fermi con movimento ridotto.
- Selezione del testo nell'admin (16/11/2026, Eliseo): `.adm-skin` e `.adm-side` non si selezionano (niente scritte evidenziate col doppio clic); restano copiabili campi, celle `td`, link tel:/mailto:, `[data-copiabile]`. Regola in fondo a `admin-app.css`.
- Solo grafica, la logica non si tocca. Oro `#cd9a4f`. Sito pubblico: titoli in Rye. Aree cliente e admin (dal 02/11/2026): stile app, angoli arrotondati, titoli in grassetto pulito.
- Finestre e portali stanno fuori da `.adm-skin` e vanno stilizzati a parte (le `role="dialog"` hanno sfondo pieno in `admin-insegna.css`).

## Altro
- `.agents/AGENTS.md` e `.gemini/` vengono da altri strumenti: il loro flusso di deploy (`git push origin master:main`, `npx vercel --prod`) è vecchio. Con Claude vale questo file.
- Migrazione `011_qr_login_sicuro.sql`: eseguita da Eliseo (login con QR).

## Eliseo (rubrica clienti)
- `/admin/eliseo`: rubrica costruita dagli appuntamenti degli ultimi 2 anni, nessuna tabella nuova. Stessa persona = stesso telefono (`normalizeItalianPhone`), poi email, poi account.
- Fasi calcolate in `lib/utils/eliseo.ts` (test `eliseo.test.mjs`): prenotato, nuovo, abituale (3+ visite in un anno), cliente, da richiamare (passati 35 giorni dal taglio, 42 baby, 21 altro), perso (oltre 90).
- «Scheda» si apre dentro la card (telefono, email, ultimi 12 appuntamenti). Non porta alla galleria: il `customer_id` di un appuntamento può essere l'account di chi ha prenotato (es. Luigi), non del cliente.
- Modelli di messaggio ed etichette dei contatti: salvati in `site_content` (chiavi `eliseo:modelli` ed `eliseo:etichette`, `is_active = false`, quindi privati). Nessuna migrazione. Azioni `saveModelliAction` e `setEtichetteAction` con `requireAdmin`; la chiave del contatto è controllata con `isContactKey`.
- «Da richiamare»: messaggio WhatsApp già scritto, lo manda a mano chi è in negozio. Nessun invio automatico. Il tester vede nomi e numeri nascosti (`maskForTester`).

- 16/11/2026: senza WhatsApp collegato (`waState !== 'authorized'`) i contatti con fonte `whatsapp` non si mostrano nella rubrica, nei conteggi e nelle campagne (`contattiVisibili` in `AdminEliseo.tsx`); restano nel database. Erano arrivati durante una prova di collegamento e comprendevano numeri privati: il 16/11/2026, con l'ok di Eliseo, lui ha cancellato dal database (SQL Editor) i 16 contatti `whatsapp` e i loro 103 messaggi in `eliseo_richieste` (motivo `whatsapp`/`informazioni`, stessi numeri), con il loro stato in `eliseo_casella_stato`. Il filtro resta per eventuali prove future. Rubrica: colonne meno utili nascoste quando il riquadro è stretto (`.ptable--rubrica`, container query in `eliseo.css`).

## Regole automatiche (Hookify, dal 01/11/2026)
In `.claude/hookify.*.local.md`. Bloccano: chiavi segrete in `NEXT_PUBLIC_*`, push forzato, modifiche al repository di Maurizio. Avvisano: migrazione già esistente modificata (farne una nuova), funzioni di invio in file `'use server'`, controlli prima del push.

## Chat IA (dal 01/11/2026)
- Solo Groq, poi il motore a regole. Gemini spento con `GEMINI_IN_USE = false` (`lib/chat/ai.ts`): il piano gratuito di Google non va bene per utenti in Europa ed Eliseo non vuole spese. Non riaccenderlo.
- Prima dell'invio all'IA, `redactContacts` toglie telefono ed email da messaggio, cronologia e risposta di riferimento.
- Modelli Groq: `openai/gpt-oss-120b`, poi `openai/gpt-oss-20b` (ragionamento "low"). I Llama 3.x sono stati spenti da Groq il 16/08/2026: stanno in `RETIRED_MODELS` e si saltano anche se salvati in admin. Quando Groq spegne un modello, aggiungerlo lì (elenco: console.groq.com/docs/deprecations).
