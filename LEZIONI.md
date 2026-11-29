# Lezioni del progetto

Regola: a fine sessione massimo 3 lezioni. Se una lezione c'è già, aumenta «Conferme».
Con 3 conferme: proporre a Eliseo una riga nel CLAUDE.md o una skill.
Mai dati di clienti, telefoni o chiavi.

<!-- Esempio
## 2026-11-23 — titolo corto
Errore:
Causa:
Regola:
Conferme: 1
-->

## 2026-11-29 — deploy fallito per colpa di Google Fonts
Errore: «Deploy su Vercel» fallito su un commit che cambiava solo un test (`next/font` … `reading '1'`).
Causa: la build scaricava Montserrat e Rye da Google Fonts, e Google ha risposto male.
Regola: i font stanno in `app/fonts/` con `next/font/local`. Se un deploy fallisce e il codice è uguale a uno andato bene, leggere il registro (`vercel inspect <url> --logs --scope eliseeshop`) prima di cambiare codice.
Conferme: 1

## 2026-11-29 — test che passava senza controllare niente su Windows
Errore: il test i18n falliva su Windows; il controllo hreflang invece passava ma non esaminava nessuna pagina.
Causa: `f.endsWith('/page.tsx')` su percorsi creati con `path.join`, che su Windows usa `\`.
Regola: nei test, per il nome di un file usare `path.basename(f)`; per confrontare percorsi, prima `.replace(/\\/g, '/')`.
Conferme: 1

## 2026-11-29 — regola grafica applicata solo ai file elencati
Errore: «testi minimo 10px» fatto in 9 file, ma nell'admin restavano scritte a 8,8–9,9px (intestazioni delle tabelle, «Area riservata», pallino notifiche).
Causa: quelle misure arrivavano da fogli di stile comuni (`admin-insegna.css`, `globals.css`), non dai file modificati.
Regola: dopo una regola grafica, misurare la pagina vera (stile calcolato nel browser, su tutte le pagine admin) e cercare anche nei CSS comuni, non solo nei file toccati.
Conferme: 1
