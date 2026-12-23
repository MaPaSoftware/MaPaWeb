// Neve di MaPa Software: cade sullo sfondo, si posa sugli elementi
// e si toglie passandoci sopra il mouse (o il dito).

// 'auto' = si accende da sola nel periodo indicato, 'sempre' = sempre accesa, 'mai' = spenta
const NEVE = 'auto';
const PERIODO_NEVE = { dal: '12-01', al: '01-31' };    // mese-giorno
const PERIODO_AUGURI = { dal: '12-01', al: '01-06' };  // scritta "Buone feste"

// Su che cosa si posa la neve, e quanto può diventare alta (in pixel)
const APPOGGI = [
  { cerca: '.marchio', alta: 16, esagono: true },
  { cerca: '.btn', alta: 10 },
  { cerca: '.probs > div', alta: 13 },
  { cerca: '.app', alta: 20 },
  { cerca: '.campo', alta: 14 },
  { cerca: '.faq > div', alta: 11 },
  { cerca: '.con .duo > div', alta: 14 },
  { cerca: 'footer', alta: 20 }
];

const PASSO = 4;      // larghezza di una colonnina di neve
const RAGGIO = 24;    // quanto è larga la "spazzata" del mouse

function nelPeriodo({ dal, al }, oggi = new Date()) {
  const g = String(oggi.getMonth() + 1).padStart(2, '0') + '-' + String(oggi.getDate()).padStart(2, '0');
  return dal <= al ? g >= dal && g <= al : g >= dal || g <= al;
}

function nuovaTela(classe) {
  const tela = document.createElement('canvas');
  tela.className = classe;
  tela.setAttribute('aria-hidden', 'true');
  document.body.append(tela);
  return tela;
}

// Vero se lo sfondo dietro l'elemento è chiaro: lì la neve bianca non si vedrebbe
const provino = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function sfondoChiaro(el) {
  for (; el; el = el.parentElement) {
    const colore = getComputedStyle(el).backgroundColor;
    provino.clearRect(0, 0, 1, 1);
    provino.fillStyle = colore;
    provino.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = provino.getImageData(0, 0, 1, 1).data;
    if (a > 200) return r * 0.3 + g * 0.59 + b * 0.11 > 170;
  }
  return true;
}

function avviaNeve() {
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scala = Math.min(devicePixelRatio || 1, 2);
  document.documentElement.classList.add('nevica');

  const dietro = nuovaTela('neve-dietro'), davanti = nuovaTela('neve-davanti');
  const cd = dietro.getContext('2d'), cf = davanti.getContext('2d');
  let L = 0, A = 0, fiocchi = [], sbuffi = [], zone = [];
  let ferma = calma, id = 0, prima = 0, sporca = false;
  const mouse = { x: -999, y: -999 };

  /* ---------- Neve posata ---------- */

  const mucchi = [];
  for (const tipo of APPOGGI)
    for (const el of document.querySelectorAll(tipo.cerca))
      mucchi.push({ el, tipo, tela: nuovaTela('neve-posata'), h: [], w: 0 });

  // Linea su cui la neve si appoggia: piatta, oppure i due spioventi del logo
  function linea(m, i) {
    if (!m.tipo.esagono) return 0;
    const u = Math.abs((i * PASSO) / m.w - 0.5);
    return m.alt * Math.max(0.006, (u - 0.02) * 0.515);
  }

  // Altezza massima, che scende verso i bordi
  function tetto(m, i) {
    const x = i * PASSO, inizio = m.tipo.esagono ? m.w * 0.03 : 0;
    const bordo = Math.min(x - inizio, m.w - inizio - x);
    if (bordo <= 0) return 0;
    return m.tipo.alta * Math.min(1, Math.sqrt(bordo / 22)) * (0.78 + 0.22 * Math.sin(x / 31 + m.seme));
  }

  function sistema() {
    L = document.documentElement.clientWidth;
    A = innerHeight;
    for (const t of [dietro, davanti]) { t.width = L * scala; t.height = A * scala; }
    cd.setTransform(scala, 0, 0, scala, 0, 0);
    cf.setTransform(scala, 0, 0, scala, 0, 0);

    zone = [...document.querySelectorAll('.hero, .serv article, main > section, footer')].map(el => {
      const r = el.getBoundingClientRect();
      return { x1: r.left, x2: r.right, y1: r.top + scrollY, y2: r.bottom + scrollY, chiara: sfondoChiaro(el) };
    });

    for (const m of mucchi) {
      const r = m.el.getBoundingClientRect(), n = Math.floor(r.width / PASSO) + 1;
      m.seme ??= Math.random() * 6;
      m.x = r.left; m.y = r.top + scrollY; m.w = r.width; m.alt = r.height;
      m.chiara = sfondoChiaro(m.el.parentElement);
      if (m.h.length !== n) {
        const vecchia = m.h;
        m.h = Array.from({ length: n }, (_, i) => vecchia.length
          ? vecchia[Math.floor(i * vecchia.length / n)]
          : tetto(m, i) * (calma ? 0.9 : 0.5));
      }
      m.su = m.tipo.alta + 6;
      const alto = m.su + 4 + (m.tipo.esagono ? m.alt * 0.26 : 0);
      m.tela.width = m.w * scala; m.tela.height = alto * scala;
      m.tela.style.cssText = `left:${m.x}px;top:${m.y - m.su}px;width:${m.w}px;height:${alto}px`;
      disegnaMucchio(m);
    }
    const quanti = Math.min(150, Math.round(L * A / 7500));
    while (fiocchi.length < quanti) fiocchi.push(fiocco(Math.random() * A));
    fiocchi.length = quanti;
    disegna();
  }

  function disegnaMucchio(m) {
    const c = m.tela.getContext('2d');
    c.setTransform(scala, 0, 0, scala, 0, 0);
    c.clearRect(0, 0, m.w, m.su + m.alt);
    c.fillStyle = m.chiara ? '#d8ccec' : '#fff';
    c.strokeStyle = m.chiara ? '#a996d2' : '#fff';
    c.lineWidth = 1.2;
    // Ogni tratto continuo di neve è una forma a sé
    for (let i = 0; i < m.h.length; i++) {
      if (m.h[i] < 0.6) continue;
      let f = i;
      while (f + 1 < m.h.length && m.h[f + 1] >= 0.6) f++;
      const base = k => m.su + linea(m, k) + 1;
      c.beginPath();
      c.moveTo(i * PASSO, base(i));
      for (let k = i; k <= f; k++) c.lineTo(k * PASSO, base(k) - m.h[k]);
      c.lineTo(f * PASSO, base(f));
      if (m.chiara) c.stroke();
      for (let k = f; k >= i; k--) c.lineTo(k * PASSO, base(k));
      c.fill();
      i = f;
    }
  }

  function posa(m, i, r) {
    for (let k = -4; k <= 4; k++) {
      const j = i + k;
      if (j < 0 || j >= m.h.length) continue;
      m.h[j] = Math.min(tetto(m, j), m.h[j] + r * 0.75 * (1 - Math.abs(k) / 5));
    }
    // La neve scivola un po' verso i punti più bassi
    for (let j = Math.max(1, i - 8); j < Math.min(m.h.length - 1, i + 8); j++)
      m.h[j] += ((m.h[j - 1] + m.h[j + 1]) / 2 - m.h[j]) * 0.25;
    disegnaMucchio(m);
  }

  function spazza(x, y, vx, vy) {
    const yd = y + scrollY;
    for (const m of mucchi) {
      if (x < m.x - RAGGIO || x > m.x + m.w + RAGGIO) continue;
      const centro = Math.round((x - m.x) / PASSO), largo = Math.ceil(RAGGIO / PASSO);
      let tolta = false;
      for (let i = Math.max(0, centro - largo); i <= Math.min(m.h.length - 1, centro + largo); i++) {
        const cima = m.y + linea(m, i);
        if (m.h[i] < 0.6 || yd < cima - m.h[i] - 16 || yd > cima + 20) continue;
        if (!calma && sbuffi.length < 260 && Math.random() < 0.7)
          sbuffi.push({
            x: m.x + i * PASSO, y: cima - m.h[i] * Math.random() - scrollY,
            vx: vx * 5 + (Math.random() - 0.5) * 90, vy: vy * 3 - 40 - Math.random() * 90,
            r: 1 + Math.random() * 2.2, vita: 1, chiara: m.chiara
          });
        m.h[i] = 0;
        tolta = true;
      }
      if (tolta) disegnaMucchio(m);
    }
    if (sbuffi.length && !id) avvia();
  }

  /* ---------- Neve che cade ---------- */

  function fiocco(y = -6) {
    return {
      x: Math.random() * L, y, r: 1 + Math.random() * 2.4, v: 26 + Math.random() * 44,
      fase: Math.random() * 6.28, siPosa: Math.random() < 0.6
    };
  }

  function chiaroIn(x, y) {
    const z = zone.find(z => y >= z.y1 && y < z.y2 && x >= z.x1 && x < z.x2);
    return z ? z.chiara : false;
  }

  function disegna() {
    cd.clearRect(0, 0, L, A);
    for (const f of fiocchi) {
      const chiara = chiaroIn(f.x, f.y + scrollY);
      cd.globalAlpha = (chiara ? 0.4 : 0.3) + f.r / 7;
      cd.fillStyle = chiara ? '#a996d2' : '#fff';
      cd.beginPath();
      cd.arc(f.x, f.y, f.r, 0, 6.284);
      cd.fill();
    }
    if (sbuffi.length || sporca) {
      cf.clearRect(0, 0, L, A);
      for (const s of sbuffi) {
        cf.globalAlpha = Math.max(0, s.vita);
        cf.fillStyle = s.chiara ? '#a996d2' : '#fff';
        cf.beginPath();
        cf.arc(s.x, s.y, s.r, 0, 6.284);
        cf.fill();
      }
      sporca = sbuffi.length > 0;
    }
  }

  function passo(ora) {
    const dt = Math.min((ora - prima) / 1000, 0.05);
    prima = ora;

    if (!ferma) {
      const vicini = mucchi.filter(m => m.y + m.alt > scrollY - 40 && m.y < scrollY + A + 40);
      for (const f of fiocchi) {
        const primaY = f.y;
        f.fase += dt * 0.9;
        f.x += Math.sin(f.fase) * 14 * dt;
        f.y += f.v * dt;

        // Il mouse smuove l'aria
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 80 && d > 0) { f.x += dx / d * (80 - d) * 3 * dt; f.y += dy / d * (80 - d) * 2 * dt; }

        let via = f.y > A + 8 || f.x < -20 || f.x > L + 20;
        if (f.siPosa) for (const m of vicini) {
          const i = Math.round((f.x - m.x) / PASSO);
          if (i < 0 || i >= m.h.length) continue;
          const cima = m.y + linea(m, i) - m.h[i] - scrollY;
          if (primaY <= cima + 2 && f.y >= cima && tetto(m, i) > 1) { posa(m, i, f.r); via = true; break; }
        }
        if (via) Object.assign(f, fiocco());
      }
    }

    for (const s of sbuffi) {
      s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.985; s.vita -= dt * 1.1;
    }
    sbuffi = sbuffi.filter(s => s.vita > 0);
    disegna();
    id = !ferma || sbuffi.length ? requestAnimationFrame(passo) : 0;
  }

  function avvia() {
    cancelAnimationFrame(id);
    prima = performance.now();
    id = requestAnimationFrame(passo);
  }

  /* ---------- Mouse, dito e comandi ---------- */

  let ultimo = null;
  function muovi(e) {
    const x = e.clientX, y = e.clientY, p = ultimo || { x, y };
    const vx = x - p.x, vy = y - p.y;
    const tratti = Math.min(30, Math.max(1, Math.ceil(Math.hypot(vx, vy) / 14)));
    for (let k = 1; k <= tratti; k++) spazza(p.x + vx * k / tratti, p.y + vy * k / tratti, vx, vy);
    ultimo = { x, y };
    mouse.x = x; mouse.y = y;
  }
  addEventListener('pointermove', muovi, { passive: true });
  addEventListener('pointerdown', e => { ultimo = null; muovi(e); }, { passive: true });
  const esci = () => { ultimo = null; mouse.x = mouse.y = -999; };
  document.documentElement.addEventListener('pointerleave', esci);
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') esci(); });
  addEventListener('scroll', () => { ultimo = null; if (!id) disegna(); }, { passive: true });

  const riga = document.createElement('div');
  riga.className = 'comandi-neve';
  riga.innerHTML = '<span></span><button type="button"></button>';
  riga.firstChild.textContent = matchMedia('(hover: hover)').matches
    ? 'Passate il mouse sulla neve per toglierla' : 'Toccate la neve per toglierla';
  const bottone = riga.lastChild;
  const scritta = () => { bottone.textContent = ferma ? 'Fai nevicare' : 'Ferma la neve'; };
  bottone.addEventListener('click', () => { ferma = !ferma; scritta(); avvia(); });
  document.querySelector('.hero').append(riga);

  scritta();
  sistema();
  let attesa = 0;
  const risistema = () => { clearTimeout(attesa); attesa = setTimeout(sistema, 80); };
  new ResizeObserver(risistema).observe(document.body);
  addEventListener('resize', risistema);
  addEventListener('load', risistema);
  document.fonts?.ready.then(risistema);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', risistema);
  if (!ferma) avvia();
}

if (NEVE === 'sempre' || (NEVE === 'auto' && nelPeriodo(PERIODO_NEVE))) {
  avviaNeve();
}
