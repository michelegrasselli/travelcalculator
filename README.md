# TravelCalculator by MG V0

Applicazione web per la **stima dei costi di una trasferta lavorativa**, by Michele Grasselli.
Funziona offline, senza installazione né dipendenze: basta aprire `index.html` nel browser.
Può anche essere installata su Windows con la cartella `TravelCalculator-Installazione`.

## Funzioni

- **Setup** in alto: trasferta **Italia / Estero** (estero di default), switch
  **Trasferta Italia senza voli**, indennità per notte fuori (Italia 15 €, estero 26 €),
  pranzo (25 €), cena (35 €), hotel (80 €/notte), auto per/da aeroporto (150 €/tratta),
  auto in loco (150 €/giorno), volo solo andata (da inserire).
- **Settimane** (Settimana 1, 2, 3…, non legate al calendario: l'app serve solo a preventivare): si aggiungono le persone per categoria **HW, SW, PMPE, Varie**, numerate
  (HW1, HW2, SW1…). Per ogni persona si spuntano i giorni Lun–Dom (tutti spuntati di default).
- **Drag & drop**: trascinando una risorsa (es. HW1) su un'altra settimana la stessa persona
  resta on site nel weekend, senza voli in mezzo. Il pulsante *on site / rientra* permette di
  scegliere se la risorsa rientra tra due settimane.
- **Spese varie** con descrizione, quantità e importo.
- **Riepilogo**: ripartizione per voce, per categoria, per settimana e per risorsa,
  subtotale, **maggiorazione %** e totale.
- **Export**: JSON (reimportabile), PDF, Excel (.xlsx). Salvataggio automatico nel browser.

## Regole di calcolo

Per ogni permanenza continua di una persona (dal giorno di arrivo a quello di partenza):

| Voce | Regola |
|---|---|
| Voli | 2 voli solo andata (andata + ritorno) |
| Auto per/da aeroporto | 1 tratta all'arrivo e 1 alla partenza, **1 auto ogni 3 persone** che viaggiano lo stesso giorno |
| Auto in loco | ogni giorno di presenza, **1 auto ogni 3 persone** presenti quel giorno |
| Pranzo e cena | ogni giorno di presenza |
| Hotel e indennità | ogni notte: **notti = giorni − 1** |

- Giorni spuntati non contigui nella stessa settimana = viaggi separati.
- Stessa risorsa in due settimane consecutive e collegata = un'unica permanenza: i giorni in
  mezzo (weekend) contano come on site (hotel, indennità, pasti, auto in loco) e non ci sono
  voli né auto aeroporto tra le due settimane.
- *Trasferta Italia senza voli* azzera voli e auto per/da aeroporto.
- I costi delle auto sono ripartiti tra le persone che le usano per il dettaglio per risorsa.

## Struttura

```
index.html                  interfaccia
css/styles.css              stile (come GanttCT)
js/calc.js                  modello dati e motore di calcolo (window.TCCalc)
js/app.js                   interfaccia, eventi, drag & drop, import/export
js/pdf.js                   generatore PDF senza librerie (window.TCPdf)
js/xlsx.js                  generatore Excel .xlsx senza librerie (window.TCXlsx)
assets/                     icone (generate da crea-pacchetto.ps1)
crea-pacchetto.ps1          rigenera icone e cartella di installazione
TravelCalculator-Installazione/   cartella da copiare su un altro PC
```

Dopo ogni modifica all'app: `powershell -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1`.

## Installazione su un altro PC

Copia la cartella `TravelCalculator-Installazione` e fai doppio clic su
**Installa TravelCalculator.bat** (collegamenti "TravelCalculator by MG V0" su Desktop e
menu Start, voce in *App installate*). Per rimuoverla: **Disinstalla TravelCalculator.bat**.
Dettagli in `TravelCalculator-Installazione/LEGGIMI.txt`.

## Formato file JSON

```json
{
  "format": "travelcalculator-project",
  "version": 2,
  "project": {
    "name": "Trasferta cliente",
    "setup": { "mode": "estero", "noFlights": false, "allowanceItaly": 15, "allowanceAbroad": 26,
               "lunch": 25, "dinner": 35, "hotel": 80, "airportCar": 150, "siteCar": 150,
               "flight": 300 },
    "markupPct": 10,
    "weeks": [ { "id": "w1", "people": [ { "rid": "HW1", "days": [true,true,true,true,true,true,true], "linked": true } ] } ],
    "extras": [ { "id": "e1", "desc": "Visto", "qty": 2, "unit": 60 } ]
  }
}
```

I file JSON della versione 1 (che contenevano la data della prima settimana) restano importabili:
la data viene semplicemente ignorata.
