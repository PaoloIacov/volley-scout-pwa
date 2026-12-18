# Evolutive

Richieste evolutive e stato di implementazione. **Tutte le voci sono state
implementate.**

## Riepilogo scout

- [x] **Annulla azione sticky** — la barra con punteggio, tab e pulsante
  "Annulla ultimo" resta fissa sotto l'header (`sticky top-16`) mentre si
  scorre il riepilogo; il pulsante è disponibile anche nella tab Riepilogo.
- [x] **Label delle azioni sticky** — l'intestazione della tabella
  (Ricezione / Attacco / Muro / Battuta con le 4 sotto-colonne di esito) resta
  sticky dentro il contenitore scrollabile del riepilogo.
- [x] **Ricezione `#` senza punto** — il `#` assegna un punto solo per attacco,
  muro e battuta; la ricezione perfetta resta un dato tecnico e non muove il
  punteggio. L'errore (`=`) assegna sempre un punto all'avversario.
- [x] **Contrasto label azioni** — intestazioni in grassetto con testo pieno
  (`text-ink`) e badge degli esiti colorati su sfondo pieno.
- [x] **Contrasto righe tabella** — righe alternate (`even:bg-panel-2/65`),
  hover evidente, bordi `line-strong` e testo `ink`.
- [x] **Divisori più spessi** — bordo verticale doppio tra i gruppi
  Ricezione / Attacco / Muro / Battuta e bordo orizzontale più marcato tra le
  righe e sopra il totale.
- [x] **Colonna Tot rimossa dal riepilogo** — la tabella del riepilogo mostra
  solo le 4 azioni con le sotto-colonne di esito, evitando slittamenti
  orizzontali. La tab Totali riporta la suddivisione completa per azione e le
  sintesi Punti fatti / Errori fatti / Palloni attaccati; il Tot aggregato resta
  negli export Excel/PDF.
- [x] **Dati legati al set** — la tabella del riepilogo mostra solo le azioni
  del set attivo: cambiando set dalla barra del punteggio (o aggiungendone uno
  nuovo) i numeri si aggiornano, così ogni set ha il suo riepilogo.

## Titolari e sostituzioni

- [x] **Scelta dei 6 titolari di movimento a ogni set** — all'aggiunta di un
  set, aprendo uno scout il cui set corrente non ha formazione (compreso il set
  1 appena creato) o selezionando un set senza formazione salvata si apre la
  modale "Titolari del set N": si scelgono solo i 6 giocatori di movimento. La
  scelta è salvata per set in `scout.formazioni`.
- [x] **Doppio libero** — i liberi convocati (fino a due) entrano
  automaticamente in formazione, senza doverli scegliere tra i titolari, e
  vengono mostrati in fondo alla tabella. Se in rosa ce ne sono di più, si può
  alternare quello in campo con uno dalla panchina.
- [x] **Solo i titolari in cima alla tabella** — il riepilogo della nostra
  squadra mostra esclusivamente i 6 titolari di movimento e i liberi del set
  attivo. I dati degli altri giocatori restano nella tab Totali e negli export.
- [x] **Sostituzione al posto del trascinamento** — rimossa la maniglia di
  riordino: accanto a ogni titolare c'è il pulsante di sostituzione, che apre
  la panchina (convocati non in campo) e fa entrare il giocatore scelto,
  mantenendo il vincolo 6 di movimento + 2 liberi.
- [x] **Modifica dei titolari** — dal riepilogo il pulsante "Cambia titolari"
  riapre la scelta per il set corrente. Come formazione proposta si usa quella
  del set (o del set precedente, o quella predefinita).

## Totali

- [x] **Tab Totali** — una terza tab replica la suddivisione Ricezione /
  Attacco / Muro / Battuta con i 4 esiti per tutti i convocati. In fondo, per
  ogni giocatore, tre sintesi: **Punti fatti** (i `#` di attacco, muro e
  battuta, esclusa la ricezione), **Errori fatti** (tutti i `=`) e **Palloni
  attaccati** (tutte le azioni di attacco, di qualunque esito). Il selettore
  Partita / Set N permette di vedere i dati dell'intera partita o del singolo
  set; una tabella separata riporta il numero di azioni di ogni giocatore set
  per set e il totale partita.

## Punteggio

- [x] **Nessun tetto a 25** — il punteggio non si blocca più a 25: si può
  continuare ad aggiungere punti e si gioca ai vantaggi (vince chi ha almeno
  2 punti di scarto). Nel quinto set il traguardo è 15.
- [x] **Indicatore di stato** — la barra del punteggio mostra "Set point",
  "Vantaggio" e "Set concluso" in base al punteggio del set attivo. Resta solo
  un limite tecnico di sicurezza 0–999 sull'input manuale.
- [x] **Errore avversario** — un tasto dedicato assegna un punto a noi e
  registra un errore avversario senza associarlo a un giocatore. I punti sono
  contati a parte nella cronologia, nel riepilogo (con percentuale sul totale
  dei nostri punti) e nell'export Excel/PDF.

## Tipo di gara

- [x] **Campionato / Amichevole** — il tipo è richiesto sia aggiungendo una
  partita al calendario sia creando uno scout da zero; viene salvato su partita
  e scout e mostrato come badge in Home, Calendario e sessione scout.
- [x] **Amichevole senza limiti** — in campionato restano i limiti dei
  convocati (12 di movimento + 2 liberi); in amichevole non c'è limite, si
  possono convocare tutti i giocatori della rosa (preselezionati).
- [x] **Compatibilità** — partite e scout esistenti senza tipo vengono letti
  come "Campionato"; gli scout senza formazioni usano la formazione
  predefinita (primi 6 di movimento + i liberi convocati, fino a due).

## Export

- [x] **Tot in export e Totali** — PDF ed Excel continuano a includere la
  colonna Tot con le sotto-colonne di esito e riportano anche il tipo di gara
  tra le informazioni della partita; la tab Totali mostra a schermo i totali di
  tutti i convocati, con la suddivisione per azione e le tre sintesi.
- [x] **Intestazione orizzontale** — i dati della partita sono disposti su più
  colonne (3 coppie etichetta/valore per riga nel PDF, 2 nell'Excel) invece che
  impilati in una sola colonna.
- [x] **Colonna numero di maglia** — PDF ed Excel hanno una colonna "N."
  dedicata, separata dal nome del giocatore.
- [x] **Divisori tra i gruppi** — linee verticali marcate separano Ricezione,
  Attacco, Muro, Battuta e Tot sia nel PDF sia nell'Excel.
- [x] **Raggruppamento per ruolo** — nei riepiloghi i giocatori sono raggruppati
  per ruolo (palleggiatore, opposto, schiacciatore, centrale, libero) e ordinati
  per numero di maglia dentro ogni gruppo.
- [x] **Pagine separate per tipo di informazione** — la prima pagina del PDF
  contiene i dati anagrafici della partita e il dettaglio dei set (punteggio,
  errori generici e punti da errori avversari); una pagina dedicata raccoglie
  tutti i riconoscimenti con una riga per giocatore (classifica, posizione,
  nome e valore), così le classifiche restano ordinate e visibili insieme;
  le pagine successive contengono il riepilogo completo dei giocatori (intera
  partita e singoli set), ognuno sempre interamente su una pagina.
- [x] **Foglio dedicato ai riconoscimenti** — nell'Excel i "Migliori" hanno un
  foglio separato da quello della partita, con le colonne Classifica, Pos.,
  Giocatore e Valore: ogni giocatore occupa la propria riga e la classifica
  si legge dall'alto verso il basso.
- [x] **Bordi marcati** — nella pagina dei riconoscimenti la griglia è più
  scura e una linea spessa separa l'inizio di ogni classifica, sia nel PDF sia
  nell'Excel, così le sezioni si distinguono a colpo d'occhio.

## Migliori e riconoscimenti

- [x] **Top 3 punti fatti** — la classifica non conta più solo i punti in
  attacco: somma i `#` di attacco, muro e battuta, con l'unica esclusione
  della ricezione perfetta.
- [x] **Top 3 efficienze** — le precedenti "miglior ricevitore", "miglior
  efficienza in attacco" e "miglior battitore" diventano rispettivamente
  top 3 efficienza in ricezione, top 3 efficienza in attacco e top 3
  efficienza in battuta.
- [x] **Top 3 Ace-man e Pericolo pubblico** — anche le classifiche degli ace
  e degli errori mostrano i primi tre giocatori invece del solo vincitore.
- [x] **Pari merito** — al terzo posto vengono inclusi anche gli eventuali
  giocatori a pari merito, così la classifica non taglia arbitrariamente
  chi ha lo stesso valore.
- [x] **Partita, squadra ed export** — le sei classifiche valgono sia per la
  singola partita (tab Migliori) sia per i dati cumulativi della rosa, e
  compaiono con le stesse voci nel PDF e nell'Excel.

## Profili giocatori e storico complessivo

- [x] **Card cliccabile** — nella rosa il pulsante matita è stato rimosso: tutta
  la card del giocatore apre la sua pagina profilo. Resta il pulsante di
  eliminazione.
- [x] **Foto profilo** — dal profilo (e dal form di creazione) si può caricare,
  sostituire o rimuovere una foto; viene mostrata nella card della rosa e
  nell'intestazione del profilo.
- [x] **Anagrafica modificabile** — dal profilo si modificano nome, cognome,
  numero di maglia, ruolo e foto, con gli stessi controlli di validazione della
  rosa.
- [x] **Storico complessivo** — il profilo somma le rilevazioni del giocatore
  su tutti gli scout della squadra (escluse le rilevazioni sull'avversaria):
  sintesi di Punti fatti / Errori fatti / Palloni attaccati, azioni per esito,
  set giocati e dettaglio delle singole partite.
- [x] **Identificativo stabile** — ogni giocatore ha un `id` salvato, così il
  profilo resta collegato anche modificando l'anagrafica. Le rose esistenti
  senza id vengono migrate automaticamente al primo accesso; l'import dei
  backup assegna gli id mancanti.

## Statistiche cumulative negli export

- [x] **Foglio e pagine cumulative** — oltre ai dati della singola partita,
  PDF ed Excel includono le statistiche cumulative di tutti gli scout della
  squadra (escluse le rilevazioni sull'avversaria): riepilogo per giocatore con
  la stessa suddivisione per azione ed esito e le sintesi Punti fatti / Errori
  fatti / Palloni attaccati. Nell'Excel sono due fogli dedicati ("Statistiche
  cumulative" e "Migliori cumulativi"), nel PDF due pagine finali.
- [x] **Top 3 panchinaro** — nelle statistiche cumulative il "Miglior
  panchinaro" diventa "Top 3 panchinaro" e mostra i primi tre giocatori, con
  gli eventuali pari merito al terzo posto, sia nell'app sia negli export.
  
  
  
  
  
## Hitora Banzai, login e Fantavolley (18/12/2026)

- [x] **Rebranding Hitora Banzai e logo HB** — titolo dell'app aggiornato a
  **Hitora Banzai** (HTML, manifest PWA, header, footer, toast offline, export
  backup) e nuovo logo **HB grande stilizzata** (`LogoHB.jsx`, `favicon.ico` e
  tutte le icone PWA rigenerate).
- [x] **Squadra unica** — rimossa la gestione multipla delle squadre e la
  pagina `/squadre`; l'app gestisce esclusivamente la nostra squadra e la sua
  rosa (dati modificabili da Impostazioni per gli admin, con migrazione
  automatica dei dati preesistenti).
- [x] **Login, registrazione e controllo rosa** — schermata di accesso con
  username, password, nome e cognome in registrazione. Al login/registrazione
  viene verificata la presenza di nome e cognome nella rosa della squadra
  (altrimenti accesso negato con messaggio esplicito). Credenziali e utenti sono
  salvati nel JSON complessivo dell'app (anche importabile dalla schermata di
  login su un nuovo dispositivo).
- [x] **Profilazione Giocatore / Admin** — ogni account nasce di default come
  `giocatore`; il ruolo `admin` è impostabile modificando `"ruolo": "admin"`
  nel backup JSON o direttamente dalla sezione Utenti di Impostazioni.
- [x] **Fantavolley (pronostici pre-partita)** — pagina dedicata `/fanta` dove
  ogni giocatore loggato inserisce prima della partita: Formazione fantatitolari
  (2 Centrali, 2 Bande, Opposto, Palleggio, Libero tramite select dalla rosa),
  Marcatore, Top Pericolo Pubblico, Risultato gara (es. `3-2 SCONFITTA`) e Jolly
  a testo libero, con pulsante rapido di copia in formato WhatsApp.
- [x] **Calcolo automatico punti a scout completato** — al completamento dello
  scout (`Completa scout` in sessione), il sistema assegna automaticamente i
  punti confrontando la formazione con i titolari del 1° set, il miglior
  marcatore (attacco + muro + battuta), il risultato e il top pericolo pubblico.
  Schema punteggi centralizzato in `REGOLE_PUNTI_FANTA_DEFAULT` (1 punto
  simbolico per voce) e personalizzabile dagli admin.
- [x] **Convalida manuale Jolly (Admin)** — modale dedicata e coda admin per
  convalidare manualmente per ogni giocatore se il Jolly si è verificato o meno.
- [x] **Controllo completo a posteriori (Admin)** — gli admin possono
  modificare qualsiasi pronostico anche a partita conclusa, sovrascrivere
  l'esito reale della partita, forzare i punti del singolo pronostico e
  modificare manualmente i punti in classifica di qualsiasi giocatore.


