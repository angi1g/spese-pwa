# Spese Famiglia PWA (prototype)

Questa cartella contiene una versione web **PWA** dell'app, con funzionalità base:

- Login semplice tramite nome utente.
- Sessione persistita in `localStorage`.
- Caricamento spese già presenti su Firebase (`collection: spese`) all'avvio.
- Sincronizzazione verso Firebase quando si aggiunge/rimuove una spesa propria.
- Spese separate per utente.
- Somma totale per ciascun utente visibile a tutti gli utenti autenticati.
- Ogni utente può aggiungere/cancellare solo le proprie spese.
- Tutti gli utenti autenticati possono vedere le spese degli altri in sola lettura.
- Filtro per categoria.
- Manifest + Service Worker per installazione e supporto offline.

## Avvio locale

Da root repository:

```bash
python3 -m http.server 8080 --directory pwa-app
```

Poi apri `http://localhost:8080`.

## Se vedi errore 404

1. Assicurati di essere nella root del repo (`/workspace/gSpeseFamiglia`) quando lanci il server.
2. Verifica di usare esattamente `--directory pwa-app`.
3. Apri `http://localhost:8080/` (con slash finale).
4. Se avevi già installato la PWA, rimuovi l'app installata e reinstallala (il `start_url` ora è relativo, `./`).

> Nota: la PWA (installazione + service worker) funziona su HTTPS o localhost.
> Questo login è **solo demo lato client** (non autenticazione sicura server-side).
