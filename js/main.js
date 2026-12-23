// MaPa Software: menu, voce attiva del menu e neve.

/* ================= Menu ================= */

document.documentElement.classList.add('js');

(() => {
  const testa = document.querySelector('.top');
  const bottone = testa?.querySelector('.menu-btn');
  const menu = testa?.querySelector('nav');
  if (!bottone || !menu) return;

  const chiudi = () => { testa.classList.remove('aperto'); bottone.setAttribute('aria-expanded', 'false'); };
  bottone.addEventListener('click', () => {
    const aperto = testa.classList.toggle('aperto');
    bottone.setAttribute('aria-expanded', String(aperto));
  });
  menu.addEventListener('click', e => { if (e.target.closest('a')) chiudi(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && testa.classList.contains('aperto')) { chiudi(); bottone.focus(); } });
  document.addEventListener('click', e => { if (!testa.contains(e.target)) chiudi(); });

  // Segna nel menu la sezione che si sta leggendo
  const voci = new Map([...menu.querySelectorAll('a[href^="#"]')].map(a => [a.getAttribute('href').slice(1), a]));
  const viste = new IntersectionObserver(righe => {
    for (const r of righe) {
      if (!r.isIntersecting) continue;
      for (const a of voci.values()) a.removeAttribute('aria-current');
      voci.get(r.target.id)?.setAttribute('aria-current', 'true');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of voci.keys()) { const el = document.getElementById(id); if (el) viste.observe(el); }

  const anno = document.querySelector('[data-anno]');
  if (anno) anno.textContent = new Date().getFullYear();
})();

/* ================= Neve =================
   Cade dietro ai testi, con fiocchi vicini e lontani, mossa da un vento che cambia.
   Si posa su logo, pulsanti e schede; il mouse (o il dito) smuove l'aria
   e, passandoci sopra, toglie la neve posata. */

// 'auto' = si accende da sola nel periodo indicato, 'sempre' = sempre accesa, 'mai' = spenta
const NEVE = 'auto';
const PERIODO_NEVE = { dal: '12-01', al: '01-31' };    // mese-giorno

// Su che cosa si posa la neve, e quanto può diventare alta (in pixel).
// curva: la neve segue gli angoli arrotondati dell'elemento, letti dal suo CSS
const APPOGGI = [
  { cerca: '.marchio', alta: 16, esagono: true },
  { cerca: 'main .btn', alta: 10, curva: true },
  { cerca: '.app', alta: 20, curva: true },
  { cerca: '.icona-app', alta: 14, curva: true },
  { cerca: 'footer', alta: 20 }
];

const DENSITA = 1;    // 1 = normale, 0.5 = metà fiocchi, 2 = il doppio
const RAGGIO = 24;    // quanto è larga la "spazzata" del mouse
const PASSO = 3;      // larghezza di una colonnina di neve posata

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

// Un fiocco disegnato una volta sola, poi copiato: bordo morbido come nella realtà.
// Sul chiaro il fiocco è grigio-lilla, come la neve vista contro un cielo bianco.
function sagoma(chiara, morbida) {
  const t = document.createElement('canvas'), n = 64, c = t.getContext('2d');
  t.width = t.height = n;
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  const [r, v, b] = chiara ? [128, 112, 170] : [255, 255, 255];
  const col = a => `rgba(${r},${v},${b},${a})`;
  if (morbida) {           // fiocco fuori fuoco, vicinissimo
    g.addColorStop(0, col(0.55)); g.addColorStop(0.4, col(0.35)); g.addColorStop(0.75, col(0.1)); g.addColorStop(1, col(0));
  } else {                 // fiocco a fuoco
    g.addColorStop(0, col(1)); g.addColorStop(0.32, col(0.95)); g.addColorStop(0.55, col(0.45)); g.addColorStop(1, col(0));
  }
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  return t;
}

function avviaNeve() {
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scala = Math.min(devicePixelRatio || 1, 2);
  document.documentElement.classList.add('nevica');

  const sagome = { scura: sagoma(false, false), scuraMorbida: sagoma(false, true), chiara: sagoma(true, false), chiaraMorbida: sagoma(true, true) };
  const dietro = nuovaTela('neve-dietro'), davanti = nuovaTela('neve-davanti');
  const cd = dietro.getContext('2d'), cf = davanti.getContext('2d');
  let L = 0, A = 0, fiocchi = [], sbuffi = [], zone = [], sporca = false;
  let id = 0, prima = 0, tempo = Math.random() * 100;
  let scrollPrima = scrollY;
  const mouse = { x: -999, y: -999, vx: 0, vy: 0 };

  /* ---------- Vento ----------
     Somma di onde lente: una brezza di fondo con raffiche che vanno e vengono,
     un po' diversa a ogni altezza dello schermo. */
  function vento(t, y) {
    const raffica = Math.max(0, Math.sin(t * 0.09) * Math.sin(t * 0.23 + 1.7)) * 34;
    return 7 + 9 * Math.sin(t * 0.11) + 5 * Math.sin(t * 0.29 + 1.3) + 3 * Math.sin(t * 0.67 + 4.1)
      + raffica + 5 * Math.sin(y * 0.0045 + t * 0.21);
  }

  /* ---------- Neve posata ---------- */

  const mucchi = [];
  for (const tipo of APPOGGI)
    for (const el of document.querySelectorAll(tipo.cerca))
      mucchi.push({ el, tipo, tela: nuovaTela('neve-posata'), h: [], w: 0 });

  // Linea su cui la neve si appoggia: piatta, gli angoli arrotondati di un'icona,
  // oppure i due spioventi del logo
  function linea(m, i) {
    if (m.raggio) {
      const R = m.raggio, d = Math.min(i * PASSO, m.w - i * PASSO);
      return d >= R ? 0 : R - Math.sqrt(Math.max(0, R * R - (R - d) ** 2));
    }
    if (!m.tipo.esagono) return 0;
    const u = Math.abs((i * PASSO) / m.w - 0.5);
    return m.alt * Math.max(0.006, (u - 0.02) * 0.515);
  }

  // Altezza massima: scende arrotondata verso i bordi, con qualche onda
  function tetto(m, i) {
    const x = i * PASSO, inizio = m.tipo.esagono ? m.w * 0.03 : 0;
    const bordo = Math.min(x - inizio, m.w - inizio - x);
    if (bordo <= 0 || !m.w) return 0;
    // Sugli angoli arrotondati la neve si assottiglia dove il bordo scende ripido, e lì scivola via
    let presa = 1;
    if (m.raggio) {
      const pendenza = Math.abs(linea(m, i + 1) - linea(m, i - 1)) / (2 * PASSO);
      presa = Math.max(0, 1 - pendenza * 0.85);
      if (presa < 0.25) return 0;
    }
    const onde = 0.8 + 0.13 * Math.sin(x / 31 + m.seme) + 0.07 * Math.sin(x / 9.7 + m.seme * 3);
    return m.tipo.alta * Math.min(1, Math.sqrt(bordo / (m.raggio ? 6 : 20))) * onde * presa;
  }

  function sistema() {
    // Su telefono la barra del browser compare e scompare scorrendo: l'altezza
    // della tela resta la più grande vista, così la neve non si ridisegna a scatti
    const nuovaL = document.documentElement.clientWidth;
    A = nuovaL === L ? Math.max(A, innerHeight) : innerHeight;
    L = nuovaL;
    for (const t of [dietro, davanti]) { t.width = L * scala; t.height = A * scala; t.style.height = A + 'px'; }
    cd.setTransform(scala, 0, 0, scala, 0, 0);
    cf.setTransform(scala, 0, 0, scala, 0, 0);

    zone = [...document.querySelectorAll('.hero, .serv article, main > section, footer')].map(el => {
      const r = el.getBoundingClientRect();
      return { x1: r.left, x2: r.right, y1: r.top + scrollY, y2: r.bottom + scrollY, chiara: sfondoChiaro(el) };
    });

    for (const m of mucchi) {
      const r = m.el.getBoundingClientRect(), n = Math.floor(r.width / PASSO) + 1;
      m.seme ??= Math.random() * 6;
      m.x = r.left + scrollX; m.y = r.top + scrollY; m.w = r.width; m.alt = r.height;
      if (m.tipo.curva) {
        const forma = m.el.querySelector(':scope > img') || m.el, v = getComputedStyle(forma).borderTopLeftRadius;
        m.raggio = Math.min(m.w / 2, m.alt, v.endsWith('%') ? parseFloat(v) / 100 * m.w : parseFloat(v) || 0);
      }
      m.chiara = sfondoChiaro(m.el.parentElement);
      if (m.h.length !== n || m.raggioPrima !== m.raggio) {
        m.raggioPrima = m.raggio;
        const vecchia = m.h;
        m.h = Array.from({ length: n }, (_, i) => vecchia.length
          ? Math.min(tetto(m, i), vecchia[Math.floor(i * vecchia.length / n)])
          : tetto(m, i) * (calma ? 0.92 : 0.45 + 0.1 * Math.random()));
      }
      m.su = m.tipo.alta + 8;
      const alto = m.su + 6 + (m.tipo.esagono ? m.alt * 0.26 : m.raggio ? m.raggio : 0);
      m.alto = alto;
      m.tela.width = Math.max(1, m.w * scala); m.tela.height = alto * scala;
      m.tela.style.cssText = `left:${m.x}px;top:${m.y - m.su}px;width:${m.w}px;height:${alto}px`;
      disegnaMucchio(m);
    }

    const quanti = Math.round(Math.min(320, L * A / 4600) * DENSITA);
    while (fiocchi.length < quanti) fiocchi.push(fiocco(Math.random() * A));
    fiocchi.length = quanti;
    disegna();
  }

  function disegnaMucchio(m) {
    const c = m.tela.getContext('2d');
    c.setTransform(scala, 0, 0, scala, 0, 0);
    c.clearRect(0, 0, m.w, m.alto);
    const base = k => m.su + linea(m, k) + 1.5;

    // Bianco in cima, un'ombra fredda verso la base: dà volume al mucchio
    const g = c.createLinearGradient(0, m.su - m.tipo.alta, 0, m.su + 2);
    if (m.chiara) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f8f7fc'); g.addColorStop(1, '#e2deee'); }
    else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#f7f8fc'); g.addColorStop(1, '#dde1ee'); }
    c.fillStyle = g;
    // Sul chiaro un'ombra leggera la stacca dallo sfondo; sullo scuro non serve
    // e farebbe sembrare la neve sospesa sopra il pulsante
    c.shadowColor = m.chiara ? 'rgba(52,36,92,.28)' : 'transparent';
    c.shadowBlur = 3;
    c.shadowOffsetY = 0;

    // Ogni tratto continuo di neve è una forma a sé, con il profilo arrotondato
    for (let i = 0; i < m.h.length; i++) {
      if (m.h[i] < 0.5) continue;
      let f = i;
      while (f + 1 < m.h.length && m.h[f + 1] >= 0.5) f++;
      const cima = k => base(k) - m.h[k];
      c.beginPath();
      c.moveTo(i * PASSO - 1, base(i));
      c.lineTo(i * PASSO, cima(i));
      for (let k = i; k < f; k++) {
        const mx = (k + 0.5) * PASSO, my = (cima(k) + cima(k + 1)) / 2;
        c.quadraticCurveTo(k * PASSO, cima(k), mx, my);
      }
      c.lineTo(f * PASSO, cima(f));
      c.lineTo(f * PASSO + 1, base(f));
      for (let k = f; k >= i; k--) c.lineTo(k * PASSO, base(k));
      c.closePath();
      c.fill();
      i = f;
    }

    // Un filo di luce sul bordo alto
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(255,255,255,.9)';
    c.lineWidth = 0.8;
    c.beginPath();
    for (let k = 0; k < m.h.length; k++) {
      if (m.h[k] < 1.2) { continue; }
      const y = base(k) - m.h[k] + 0.4;
      if (k === 0 || m.h[k - 1] < 1.2) c.moveTo(k * PASSO, y); else c.lineTo(k * PASSO, y);
    }
    c.stroke();
  }

  let daRidisegnare = new Set();
  function posa(m, i, r) {
    const largo = Math.max(2, Math.round(r * 1.6));
    for (let k = -largo; k <= largo; k++) {
      const j = i + k;
      if (j < 0 || j >= m.h.length) continue;
      m.h[j] = Math.min(tetto(m, j), m.h[j] + r * 0.42 * (1 - Math.abs(k) / (largo + 1)));
    }
    // La neve scivola un po' verso i punti più bassi
    for (let j = Math.max(1, i - 10); j < Math.min(m.h.length - 1, i + 10); j++)
      m.h[j] += ((m.h[j - 1] + m.h[j + 1]) / 2 - m.h[j]) * 0.22;
    daRidisegnare.add(m);
  }

  // Il mouse (o il dito) che passa sulla neve posata la fa volare via
  function spazza(x, y, vx, vy) {
    const xd = x + scrollX, yd = y + scrollY;
    for (const m of mucchi) {
      if (!m.w || xd < m.x - RAGGIO || xd > m.x + m.w + RAGGIO) continue;
      const centro = Math.round((xd - m.x) / PASSO), largo = Math.ceil(RAGGIO / PASSO);
      let tolta = false;
      for (let i = Math.max(0, centro - largo); i <= Math.min(m.h.length - 1, centro + largo); i++) {
        const cima = m.y + linea(m, i);
        if (m.h[i] < 0.5 || yd < cima - m.h[i] - 16 || yd > cima + 20) continue;
        // Più si è vicini al centro della spazzata, più neve vola via
        const quanto = 1 - Math.abs(i - centro) / (largo + 1);
        if (!calma && sbuffi.length < 320 && Math.random() < 0.45 + quanto * 0.4)
          sbuffi.push({
            x: m.x + i * PASSO - scrollX, y: cima - m.h[i] * Math.random() - scrollY,
            vx: vx * (3 + Math.random() * 4) + (Math.random() - 0.5) * 70,
            vy: vy * 2.5 - 30 - Math.random() * 110,
            r: 0.8 + Math.random() * 2, vita: 0.8 + Math.random() * 0.6, chiara: m.chiara
          });
        m.h[i] *= quanto > 0.6 ? 0 : 0.35;
        tolta = true;
      }
      if (tolta) disegnaMucchio(m);
    }
    if (sbuffi.length && !id) avvia();
  }

  /* ---------- Neve che cade ----------
     z è la distanza: 0 lontanissimo, 1 vicino. I fiocchi lontani sono piccoli,
     lenti e tenui; i vicini grandi, rapidi e più netti; pochissimi sono fuori fuoco. */

  function fiocco(y = -10) {
    const z = 0.12 + 0.88 * Math.random() ** 1.7;
    const vicino = z > 0.93;
    const r = vicino ? 3.2 + Math.random() * 2.6 : 0.45 + z * z * 2.9 + Math.random() * 0.5;
    const cade = (12 + 58 * z) * (0.8 + Math.random() * 0.4);
    return {
      x: Math.random() * (L + 80) - 40, y, z, r, cade,
      vx: 0, vy: cade,
      fase: Math.random() * 6.28, giro: 0.5 + Math.random() * 1.3, ondeggia: 5 + 16 * z,
      rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 3,
      vicino, siPosa: !vicino && z > 0.5 && Math.random() < 0.75
    };
  }

  function chiaroIn(x, y) {
    for (const z of zone) if (y >= z.y1 && y < z.y2 && x >= z.x1 && x < z.x2) return z.chiara;
    return false;
  }

  function disegnaFiocco(c, f, chiara, alpha) {
    const s = f.vicino ? (chiara ? sagome.chiaraMorbida : sagome.scuraMorbida) : (chiara ? sagome.chiara : sagome.scura);
    const d = f.r * (f.vicino ? 3.4 : 2.6);
    c.globalAlpha = alpha;
    if (f.r > 1.8 && !f.vicino) {
      // I fiocchi grandi girano su sé stessi: di taglio sembrano più stretti
      const schiaccia = 0.62 + 0.38 * Math.abs(Math.cos(f.rot));
      c.drawImage(s, f.x - d * schiaccia / 2, f.y - d / 2, d * schiaccia, d);
    } else c.drawImage(s, f.x - d / 2, f.y - d / 2, d, d);
  }

  function disegna() {
    cd.clearRect(0, 0, L, A);
    for (const f of fiocchi) {
      const chiara = chiaroIn(f.x + scrollX, f.y + scrollY);
      const a = f.vicino ? 0.5 : (chiara ? 0.3 : 0.22) + 0.68 * f.z;
      disegnaFiocco(cd, f, chiara, Math.min(1, a));
    }
    cd.globalAlpha = 1;
    if (sbuffi.length || sporca) {
      cf.clearRect(0, 0, L, A);
      for (const s of sbuffi) {
        cf.globalAlpha = Math.max(0, Math.min(1, s.vita));
        const d = s.r * 2.6;
        cf.drawImage(s.chiara ? sagome.chiara : sagome.scura, s.x - d / 2, s.y - d / 2, d, d);
      }
      cf.globalAlpha = 1;
      sporca = sbuffi.length > 0;
    }
  }

  function passo(ora) {
    const dt = Math.min((ora - prima) / 1000, 0.05);
    prima = ora;
    tempo += dt;

    // Il mouse sposta l'aria nella direzione in cui si muove, poi l'aria si calma
    mouse.vx *= Math.exp(-dt * 6); mouse.vy *= Math.exp(-dt * 6);

    {
      const vicini = mucchi.filter(m => m.w && m.y + m.alt > scrollY - 40 && m.y < scrollY + A + 40);
      for (const f of fiocchi) {
        const primaY = f.y;
        f.fase += f.giro * dt;
        f.rot += f.rotV * dt;

        // Velocità verso cui tende il fiocco: caduta, vento e ondeggiamento
        const vuoleX = vento(tempo, f.y) * (0.3 + 0.7 * f.z) + Math.sin(f.fase) * f.ondeggia;
        const vuoleY = f.cade + Math.cos(f.fase * 1.7) * f.ondeggia * 0.25;
        const segue = Math.min(1, (1.4 + (1 - f.z) * 1.6) * dt);   // i piccoli seguono subito l'aria
        f.vx += (vuoleX - f.vx) * segue;
        f.vy += (vuoleY - f.vy) * segue;

        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 120 && d > 0) {
          const k = (1 - d / 120) ** 2;
          f.vx += (mouse.vx * 2.2 + dx / d * 40) * k * dt * 8;
          f.vy += (mouse.vy * 2.2 + dy / d * 30) * k * dt * 8;
        }

        f.x += f.vx * dt;
        f.y += f.vy * dt;

        // Fuori da un lato rientra dall'altro, così il vento non svuota lo schermo
        if (f.x < -40) f.x += L + 80; else if (f.x > L + 40) f.x -= L + 80;

        let via = f.y > A + 12;
        if (f.siPosa) for (const m of vicini) {
          const i = Math.round((f.x + scrollX - m.x) / PASSO);
          if (i < 0 || i >= m.h.length) continue;
          const cima = m.y + linea(m, i) - m.h[i] - scrollY;
          if (primaY <= cima + 2 && f.y >= cima && tetto(m, i) > 1) { posa(m, i, f.r); via = true; break; }
        }
        if (via) Object.assign(f, fiocco());
      }
      for (const m of daRidisegnare) disegnaMucchio(m);
      daRidisegnare.clear();
    }

    // Gli sbuffi di neve tolta: salgono, il vento li porta, poi ricadono e svaniscono
    for (const s of sbuffi) {
      s.vy += 300 * dt; s.vx += (vento(tempo, s.y) - s.vx) * dt * 1.5;
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.985; s.vita -= dt * 1.15; s.r *= 1 - dt * 0.3;
    }
    sbuffi = sbuffi.filter(s => s.vita > 0);
    disegna();
    id = !document.hidden && (!calma || sbuffi.length) ? requestAnimationFrame(passo) : 0;
  }

  function avvia() {
    cancelAnimationFrame(id);
    prima = performance.now();
    id = requestAnimationFrame(passo);
  }

  /* ---------- Mouse, dito e scorrimento ---------- */

  let ultimo = null;
  function muovi(e) {
    const x = e.clientX, y = e.clientY, p = ultimo || { x, y };
    const vx = x - p.x, vy = y - p.y;
    const tratti = Math.min(30, Math.max(1, Math.ceil(Math.hypot(vx, vy) / 12)));
    for (let k = 1; k <= tratti; k++) spazza(p.x + vx * k / tratti, p.y + vy * k / tratti, vx, vy);
    ultimo = { x, y };
    mouse.x = x; mouse.y = y;
    mouse.vx = mouse.vx * 0.6 + vx * 4; mouse.vy = mouse.vy * 0.6 + vy * 4;
  }
  addEventListener('pointermove', muovi, { passive: true });
  addEventListener('pointerdown', e => { ultimo = null; muovi(e); }, { passive: true });
  const esci = () => { ultimo = null; mouse.x = mouse.y = -999; };
  document.documentElement.addEventListener('pointerleave', esci);
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') esci(); });

  // Scorrendo la pagina, i fiocchi vicini si spostano più dei lontani: dà profondità
  addEventListener('scroll', () => {
    const d = scrollY - scrollPrima;
    scrollPrima = scrollY;
    ultimo = null;
    if (!calma && Math.abs(d) < A) for (const f of fiocchi) {
      f.y -= d * (0.08 + 0.32 * f.z);
      if (f.y < -12) f.y += A + 24; else if (f.y > A + 12) f.y -= A + 24;
    }
    if (!id) disegna();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => { if (!document.hidden && !calma) avvia(); });

  sistema();
  let attesa = 0;
  const risistema = () => { clearTimeout(attesa); attesa = setTimeout(sistema, 80); };
  new ResizeObserver(risistema).observe(document.body);
  addEventListener('resize', () => {
    // Cambia solo l'altezza (barra del browser): non serve rifare nulla
    if (document.documentElement.clientWidth === L && innerHeight <= A) return;
    risistema();
  });
  addEventListener('load', risistema);
  document.fonts?.ready.then(risistema);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', risistema);
  if (!calma) avvia();
}

if (NEVE === 'sempre' || (NEVE === 'auto' && nelPeriodo(PERIODO_NEVE))) {
  avviaNeve();
}
