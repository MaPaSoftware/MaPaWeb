# MaPa Software

Sito web di MaPa Software, il reparto informatico esterno per le piccole e medie imprese: cloud, gestionali e applicazioni interne.

È un sito statico in HTML, CSS e JavaScript, senza dipendenze da installare né passaggi di build.

## Struttura

```
.
├── index.html       testi, sezioni e contatti
├── css/
│   └── style.css    colori, caratteri e layout
├── js/
│   └── main.js      menu su telefono, voce attiva del menu ed effetto neve
├── img/
│   └── findfields.png  icona dell'app FindFields
└── logo.svg         logo
```

## Vederlo in locale

Apri `index.html` nel browser. In alternativa, con Python installato:

```bash
python3 -m http.server 8000
```

e poi vai su <http://localhost:8000>.

## Modifiche frequenti

### Contatti

Sono in `index.html`, nella sezione `id="contatti"`. È un contatto unico, senza nomi: l'email `info@mapasoftware.it` (anche nel piede) e due numeri, ognuno con il suo pulsante WhatsApp. Ogni numero e ogni email compaiono più volte: nel testo visibile e nei link.

| Link | Formato |
| --- | --- |
| WhatsApp | `https://wa.me/39XXXXXXXXXX` (senza `+` e senza spazi) |
| Telefono | `tel:+39XXXXXXXXXX` |
| Email | `mailto:nome@dominio.it` |

### Aggiungere un'app

Nella sezione `id="app"` di `index.html`, copia il blocco da `<article class="app">` a `</article>` e cambia testi e link. Metti l'icona dell'app (quadrata, almeno 512×512) nella cartella `img/` e cambia i due `src` che puntano a `img/findfields.png`. Con due schede, sugli schermi larghi si affiancano da sole.

### Colori

Quelli principali sono all'inizio di `css/style.css`, dentro `:root`. Ogni colore ha due valori, tema chiaro e tema scuro: `light-dark(chiaro, scuro)`. Il viola del logo è `#774bc4`.

## Effetto neve

La neve cade dietro ai testi, con fiocchi vicini e lontani mossi da un vento a raffiche, si posa su logo, pulsanti e schede; passando il mouse (o toccandola) la neve posata si toglie e i fiocchi che cadono si smuovono. Si regola all'inizio di `js/main.js`:

| Impostazione | Che cosa fa |
| --- | --- |
| `NEVE` | `'auto'` segue il periodo, `'sempre'` la tiene accesa, `'mai'` la spegne |
| `PERIODO_NEVE` | date di inizio e fine, nel formato `mese-giorno` |
| `APPOGGI` | elementi su cui si posa e altezza massima in pixel |
| `DENSITA` | quantità di fiocchi: `1` normale, `0.5` metà, `2` il doppio |

Chi ha attivato «riduci movimento» sul proprio dispositivo vede la neve già posata, senza fiocchi che cadono.

## Pubblicazione

Quando cambiate `css/style.css` o `js/main.js`, aumentate il numero `?v=` nei due link in cima a `index.html` (per esempio da `?v=1.2` a `?v=1.3`): così i browser, iPhone compresi, scaricano subito i file nuovi invece di usare quelli vecchi salvati in memoria.


Il sito è pensato per GitHub Pages:

1. In **Settings → Pages** scegli **Deploy from a branch**.
2. Seleziona il branch `main` e la cartella `/ (root)`, poi salva.

Da quel momento ogni push su `main` aggiorna il sito nel giro di qualche minuto. Il dominio personalizzato si imposta nella stessa pagina, alla voce **Custom domain**.
