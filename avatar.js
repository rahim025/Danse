// avatar.js — mascotte (collégienne anime de la fiche de personnage) dessinée en 2D,
// pilotée par les 33 points 3D (en mètres) de MediaPipe.
// app.js l'appelle à chaque image : dessinerMascotte(points.slice(33)).

const K = {
  cheveux: '#2d1a1e', clair: '#5c3b41', ombre: '#1c0f13',
  peau: '#ffe3d6', peauOmbre: '#f2c6b8',
  blouse: '#f5f0fb', blouseOmbre: '#d9d0ea', marine: '#23264f',
  jupe: '#262955', jupeClair: '#3d4182',
  rose: '#f7a3c6', roseVif: '#ff7ba8', rubis: '#c4162e', rubisOmbre: '#8e0f20',
  chaussette: '#f8f4fc', chaussetteOmbre: '#d6cde6', soulier: '#1d1618',
  iris: '#7c2a58', irisClair: '#e0679a'
};
const COIFFURES = ['longue', 'couettes', 'chignon', 'tresses'];

// Indices MediaPipe Pose
const NEZ = 0, OREILLE_G = 7, OREILLE_D = 8;
const COTES = [
  { epaule: 11, coude: 13, poignet: 15, mains: [17, 19, 21], hanche: 23, genou: 25, cheville: 27, talon: 29, orteil: 31, s: 1 },
  { epaule: 12, coude: 14, poignet: 16, mains: [18, 20, 22], hanche: 24, genou: 26, cheville: 28, talon: 30, orteil: 32, s: -1 }
];

let coiffure = 0, derniers = null, balance = null;

const milieu = (a, b, t = 0.5) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

function trait(ctx, pts, couleur, largeur) {
  ctx.strokeStyle = couleur; ctx.lineWidth = largeur; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}
function disque(ctx, p, r, couleur) {
  ctx.fillStyle = couleur; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, couleur, rot = 0) {
  ctx.fillStyle = couleur; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
}

// Mèche ondulée qui s'effile (cheveux longs, couettes)
function meche(ctx, x0, y0, x1, y1, w, onde, ondes, effilage, u) {
  const N = 14, G = [], D = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const cx = x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 2 * ondes) * onde * Math.min(1, t * 3);
    const cy = y0 + (y1 - y0) * t;
    const l = w * (0.3 + 0.7 * Math.min(1, t * 4)) * (1 - effilage * Math.pow(t, 1.4)) / 2;
    G.push({ x: cx - l, y: cy }); D.push({ x: cx + l, y: cy });
  }
  ctx.fillStyle = K.cheveux; ctx.strokeStyle = K.ombre; ctx.lineWidth = 1.5 * u; ctx.lineJoin = 'round';
  ctx.beginPath();
  G.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  for (let k = N; k >= 0; k--) ctx.lineTo(D[k].x, D[k].y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = K.clair + 'aa'; ctx.lineWidth = 2.5 * u; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 1; k < N - 2; k++) {
    const p = { x: G[k].x * 0.7 + D[k].x * 0.3, y: G[k].y };
    k === 1 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function ruban(ctx, x, y, s, c, o, queues, angle = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  if (queues) {
    ctx.fillStyle = c;
    for (const g of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0.1 * s); ctx.lineTo(g * 0.55 * s, 1.5 * s); ctx.lineTo(g * 0.08 * s, 1.25 * s); ctx.closePath(); ctx.fill();
    }
  }
  for (const g of [-1, 1]) {
    ellipse(ctx, g * 0.72 * s, 0, 0.72 * s, 0.46 * s, c, g * -0.3);
    ellipse(ctx, g * 0.78 * s, 0, 0.4 * s, 0.22 * s, o + '66', g * -0.3);
  }
  ellipse(ctx, 0, 0, 0.3 * s, 0.32 * s, o);
  ctx.restore();
}

function sakura(ctx, x, y, r) {
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5 - Math.PI / 2;
    ellipse(ctx, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, '#ffbcd3', a);
  }
  disque(ctx, { x, y }, r * 0.24, K.roseVif);
}

export function dessinerMascotte(pts) {
  const cv = document.getElementById('mascotte');
  if (!cv || !pts || pts.length < 33) return;
  derniers = pts;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  const S = H * 0.38;          // pixels par mètre
  const u = S / 243;           // unité d'épaisseur
  const P = i => ({ x: W / 2 + pts[i].x * S, y: H * 0.56 + pts[i].y * S });
  ctx.clearRect(0, 0, W, H);

  const cotes = COTES.map(c => {
    const o = { s: c.s };
    for (const k of ['epaule', 'coude', 'poignet', 'hanche', 'genou', 'cheville', 'talon', 'orteil']) o[k] = P(c[k]);
    o.z = pts[c.poignet].z; o.zJambe = pts[c.cheville].z;
    o.main = { x: c.mains.reduce((s, i) => s + P(i).x, 0) / 3, y: c.mains.reduce((s, i) => s + P(i).y, 0) / 3 };
    return o;
  });
  const [g, d] = cotes;
  const hanches = milieu(g.hanche, d.hanche), epaules = milieu(g.epaule, d.epaule);
  const oG = P(OREILLE_G), oD = P(OREILLE_D), nez = P(NEZ);
  const centre = milieu(oG, oD);
  const R = 38 * u;

  // Balancement des cheveux (retard sur le mouvement de la tête)
  if (balance === null) balance = centre.x;
  balance += (centre.x - balance) * 0.18;
  const sway = borne((balance - centre.x) * 1.6, -40 * u, 40 * u);
  const style = COIFFURES[coiffure];
  const bout = milieu(epaules, hanches, 0.85).y;

  // Ombre au sol
  const sol = Math.max(g.cheville.y, d.cheville.y, g.orteil.y, d.orteil.y);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(milieu(g.cheville, d.cheville).x, sol + 6 * u, 75 * u, 12 * u, 0, 0, Math.PI * 2); ctx.fill();

  // Cheveux de derrière
  if (style === 'longue') {
    meche(ctx, centre.x, centre.y - 0.3 * R, centre.x + sway * 1.3, bout, 4.5 * R, 0.2 * R, 2, 0.2, u);
  } else if (style === 'couettes') {
    for (const s of [-1, 1]) {
      const x0 = centre.x + s * 1.0 * R, y0 = centre.y - 0.55 * R;
      meche(ctx, x0, y0, x0 + s * 0.9 * R + sway * 1.5, centre.y + 3.6 * R, 1.1 * R, 0.3 * R, 2, 0.8, u);
    }
  }

  // Jambes : peau, puis chaussettes hautes blanches, mocassins noirs
  [...cotes].sort((a, b) => b.zJambe - a.zJambe).forEach(c => {
    const haut = milieu(c.hanche, c.genou, 0.55);
    trait(ctx, [c.hanche, c.genou], K.peau, 30 * u);
    trait(ctx, [c.genou, c.cheville], K.peau, 23 * u);
    trait(ctx, [haut, c.genou], K.chaussette, 31 * u);
    trait(ctx, [c.genou, c.cheville], K.chaussette, 25 * u);
    trait(ctx, [milieu(haut, c.genou, 0.1), c.genou, milieu(c.genou, c.cheville, 0.9)], K.chaussetteOmbre + '88', 4 * u);
    ruban(ctx, haut.x + c.s * 11 * u, haut.y + 2 * u, 5.5 * u, K.rose, K.roseVif, false);
    trait(ctx, [c.talon, c.orteil], K.soulier, 21 * u);
    trait(ctx, [milieu(c.talon, c.orteil, 0.4), milieu(c.talon, c.orteil, 0.9)], '#ffffff33', 3 * u);
  });

  // Jupe plissée bleu marine, liserés roses à l'ourlet
  const cote = (() => {
    const dx = g.hanche.x - d.hanche.x, dy = g.hanche.y - d.hanche.y, n = Math.hypot(dx, dy) || 1;
    return { x: dx / n * 24 * u, y: dy / n * 24 * u };
  })();
  const tailleG = milieu(g.epaule, g.hanche, 0.62), tailleD = milieu(d.epaule, d.hanche, 0.62);
  const ourletG = { x: g.hanche.x + (g.genou.x - g.hanche.x) * 0.42 + cote.x, y: g.hanche.y + (g.genou.y - g.hanche.y) * 0.42 + cote.y };
  const ourletD = { x: d.hanche.x + (d.genou.x - d.hanche.x) * 0.42 - cote.x, y: d.hanche.y + (d.genou.y - d.hanche.y) * 0.42 - cote.y };
  const ourlet = f => {
    const a = milieu(ourletG, tailleG, f), b = milieu(ourletD, tailleD, f), c = milieu(a, b);
    c.y += 18 * u * (1 - f);
    return { a, b, c };
  };
  const o0 = ourlet(0);
  ctx.fillStyle = K.jupe;
  ctx.beginPath();
  ctx.moveTo(tailleG.x, tailleG.y); ctx.lineTo(o0.a.x, o0.a.y);
  ctx.quadraticCurveTo(o0.c.x, o0.c.y, o0.b.x, o0.b.y);
  ctx.lineTo(tailleD.x, tailleD.y); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2 * u; ctx.lineCap = 'round';
  for (let k = 1; k < 8; k++) {
    const t = k / 8, h = milieu(tailleG, tailleD, t), b = milieu(o0.a, o0.b, t);
    ctx.strokeStyle = k % 2 ? K.jupeClair + 'aa' : K.ombre + '66';
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(b.x, b.y + 8 * u * Math.sin(t * Math.PI)); ctx.stroke();
  }
  for (const [f, col, w] of [[0.07, K.rose, 3 * u], [0.15, '#ffffffcc', 1.6 * u], [0.2, K.rose, 3 * u]]) {
    const o = ourlet(f);
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(o.a.x, o.a.y); ctx.quadraticCurveTo(o.c.x, o.c.y, o.b.x, o.b.y); ctx.stroke();
  }

  // Cou
  trait(ctx, [milieu(epaules, centre, 0.1), { x: centre.x, y: centre.y + 0.6 * R }], K.peauOmbre, 17 * u);

  // Chemisier court blanc
  ctx.fillStyle = ctx.strokeStyle = K.blouse; ctx.lineWidth = 8 * u; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(g.epaule.x, g.epaule.y); ctx.lineTo(d.epaule.x, d.epaule.y);
  ctx.lineTo(tailleD.x, tailleD.y); ctx.lineTo(tailleG.x, tailleG.y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  trait(ctx, [tailleG, tailleD], K.blouseOmbre, 3 * u);

  // Col marin en V + noeud rouge
  const pointe = milieu(epaules, milieu(tailleG, tailleD), 0.5);
  const colG = milieu(epaules, g.epaule, 0.3), colD = milieu(epaules, d.epaule, 0.3);
  ctx.fillStyle = K.marine; ctx.strokeStyle = K.marine; ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(colG.x, colG.y - 2 * u); ctx.lineTo(g.epaule.x, g.epaule.y);
  ctx.lineTo(pointe.x, pointe.y); ctx.lineTo(d.epaule.x, d.epaule.y);
  ctx.lineTo(colD.x, colD.y - 2 * u); ctx.lineTo(epaules.x, epaules.y + 6 * u);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  trait(ctx, [milieu(g.epaule, pointe, 0.1), pointe, milieu(d.epaule, pointe, 0.1)], '#f7a3c6', 2 * u);
  const noeud = milieu(epaules, pointe, 0.35);
  ruban(ctx, noeud.x, noeud.y, 13 * u, K.rubis, K.rubisOmbre, true);

  // Bras : manches courtes blanches, avant-bras nus
  [...cotes].sort((a, b) => b.z - a.z).forEach(c => {
    trait(ctx, [c.epaule, c.coude, c.poignet], K.peau, 17 * u);
    const bout = milieu(c.epaule, c.coude, 0.5);
    disque(ctx, c.epaule, 16 * u, K.blouse);
    trait(ctx, [c.epaule, bout], K.blouse, 31 * u);
    const dx = bout.x - c.epaule.x, dy = bout.y - c.epaule.y, n = Math.hypot(dx, dy) || 1;
    const p = { x: -dy / n * 15 * u, y: dx / n * 15 * u };
    trait(ctx, [{ x: bout.x - p.x, y: bout.y - p.y }, { x: bout.x + p.x, y: bout.y + p.y }], K.marine, 4 * u);
    trait(ctx, [c.poignet, c.main], K.peau, 13 * u);
    disque(ctx, c.main, 9.5 * u, K.peau);
  });

  // Mèches / tresses devant les épaules
  if (style === 'longue') {
    const finMeche = milieu(epaules, hanches, 0.32).y;
    for (const s of [-1, 1]) {
      const x0 = centre.x + s * 1.05 * R, y0 = centre.y + 0.2 * R;
      meche(ctx, x0, y0, x0 + s * 0.2 * R + sway, finMeche, 0.95 * R, 0.14 * R, 2, 0.8, u);
    }
  } else if (style === 'tresses') {
    for (const s of [-1, 1]) {
      const x0 = centre.x + s * 1.0 * R, y0 = centre.y + 0.7 * R, x1 = x0 + s * 0.5 * R + sway * 1.5, y1 = centre.y + 4.2 * R;
      for (let k = 0; k <= 9; k++) {
        const t = k / 9, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        const dec = (k % 2 ? 1 : -1) * 0.1 * R, rx = 0.34 * R * (1 - 0.35 * t);
        ellipse(ctx, x + dec, y, rx, 0.4 * R, K.cheveux);
        ctx.strokeStyle = K.ombre; ctx.lineWidth = 1.2 * u;
        ctx.beginPath(); ctx.ellipse(x + dec, y, rx, 0.4 * R, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ruban(ctx, x1, y1 + 0.2 * R, 0.5 * R, K.rose, K.roseVif, true);
    }
  }

  // Tête
  const dx = oG.x - oD.x, dy = oG.y - oD.y;
  const angle = dx > 10 * u ? borne(Math.atan2(dy, dx), -0.7, 0.7) : 0;
  const lacet = borne((nez.x - centre.x) / (R * 1.2), -1, 1);
  const hausse = borne((nez.y - centre.y) / (0.12 * S) - 0.2, -1, 1);
  const fx = lacet * R * 0.45, fy = hausse * R * 0.25;

  ctx.save();
  ctx.translate(centre.x, centre.y - 6 * u);
  ctx.rotate(angle);

  // calotte de cheveux derrière le visage
  ellipse(ctx, 0, -0.1 * R, 1.22 * R, 1.18 * R, K.cheveux);
  if (style === 'chignon') {
    ellipse(ctx, 0, -1.3 * R, 0.62 * R, 0.55 * R, K.cheveux);
    ellipse(ctx, -0.12 * R, -1.38 * R, 0.3 * R, 0.18 * R, K.clair + '99');
    ruban(ctx, 0.62 * R, -1.1 * R, 0.4 * R, K.rose, K.roseVif, true, 0.4);
  }
  // visage
  ellipse(ctx, 0, 0.12 * R, 0.93 * R, 0.92 * R, K.peau);
  ellipse(ctx, -0.55 * R + fx, 0.58 * R + fy, 0.22 * R, 0.11 * R, 'rgba(255,110,150,.4)');
  ellipse(ctx, 0.55 * R + fx, 0.58 * R + fy, 0.22 * R, 0.11 * R, 'rgba(255,110,150,.4)');
  // yeux
  for (const s of [-1, 1]) {
    const ex = s * 0.42 * R + fx, ey = 0.26 * R + fy;
    ellipse(ctx, ex, ey, 0.25 * R, 0.33 * R, '#ffffff');
    ellipse(ctx, ex, ey + 0.02 * R, 0.2 * R, 0.3 * R, K.iris);
    ellipse(ctx, ex, ey + 0.12 * R, 0.15 * R, 0.19 * R, K.irisClair);
    ellipse(ctx, ex, ey + 0.03 * R, 0.1 * R, 0.17 * R, '#1a0f18');
    disque(ctx, { x: ex - 0.07 * R, y: ey - 0.09 * R }, 0.07 * R, '#ffffff');
    disque(ctx, { x: ex + 0.07 * R, y: ey + 0.14 * R }, 0.035 * R, '#ffffffcc');
    ctx.strokeStyle = K.ombre; ctx.lineWidth = 3.2 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(ex, ey, 0.25 * R, 0.33 * R, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(ex + s * 0.24 * R, ey - 0.08 * R); ctx.lineTo(ex + s * 0.34 * R, ey - 0.14 * R); ctx.stroke();
  }
  // bouche
  ctx.strokeStyle = '#d9667a'; ctx.lineWidth = 2.2 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(fx * 0.9, 0.7 * R + fy * 0.5, 0.1 * R, 0.06 * R, 0, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();

  // mèches qui encadrent le visage
  for (const s of [-1, 1]) {
    ellipse(ctx, s * 0.98 * R, 0.5 * R, 0.24 * R, 0.78 * R, K.cheveux, s * 0.08);
  }
  // frange droite
  ctx.fillStyle = K.cheveux;
  ctx.beginPath();
  ctx.moveTo(-1.08 * R, 0.35 * R);
  ctx.bezierCurveTo(-1.4 * R, -1.2 * R, 1.4 * R, -1.2 * R, 1.08 * R, 0.35 * R);
  ctx.lineTo(0.95 * R, 0.02 * R);
  ctx.quadraticCurveTo(0.7 * R, 0.1 * R, 0.5 * R, -0.12 * R);
  ctx.quadraticCurveTo(0.25 * R, 0.04 * R, 0.02 * R, -0.16 * R);
  ctx.quadraticCurveTo(-0.2 * R, 0.04 * R, -0.5 * R, -0.12 * R);
  ctx.quadraticCurveTo(-0.72 * R, 0.1 * R, -0.95 * R, 0.02 * R);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = K.clair; ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -0.2 * R, 0.9 * R, Math.PI * 1.12, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -0.2 * R, 0.9 * R, Math.PI * 1.7, Math.PI * 1.88); ctx.stroke();
  // sourcils fins
  ctx.strokeStyle = K.ombre; ctx.lineWidth = 2 * u;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 0.22 * R + fx, -0.02 * R + fy); ctx.quadraticCurveTo(s * 0.45 * R + fx, -0.1 * R + fy, s * 0.68 * R + fx, 0.0 + fy); ctx.stroke();
  }
  // accessoires : ruban rose, fleur de cerisier et barrettes
  if (style !== 'chignon') ruban(ctx, -0.9 * R, -0.62 * R, 0.4 * R, K.rose, K.roseVif, true, -0.25);
  sakura(ctx, 0.78 * R, -0.55 * R, 0.3 * R);
  ctx.strokeStyle = K.rose; ctx.lineWidth = 2.5 * u;
  ctx.beginPath(); ctx.moveTo(0.4 * R, -0.78 * R); ctx.lineTo(0.62 * R, -0.62 * R); ctx.stroke();
  if (style === 'couettes') {
    for (const s of [-1, 1]) ruban(ctx, s * 1.0 * R, -0.55 * R, 0.38 * R, K.rose, K.roseVif, false);
  }
  ctx.restore();
}

export function changerLook() {
  coiffure = (coiffure + 1) % COIFFURES.length;
  if (derniers) dessinerMascotte(derniers);
  return COIFFURES[coiffure];
}

// Pose de repos affichée avant le choix d'une vidéo (même repère que MediaPipe : mètres, y vers le bas)
const REPOS = (() => {
  const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const mettre = (i, x, y) => { p[i] = { x, y, z: 0 }; };
  mettre(0, 0, -0.66); mettre(7, 0.08, -0.69); mettre(8, -0.08, -0.69);
  mettre(11, 0.18, -0.5); mettre(12, -0.18, -0.5);
  mettre(13, 0.22, -0.25); mettre(14, -0.22, -0.25);
  mettre(15, 0.24, -0.02); mettre(16, -0.24, -0.02);
  for (const i of [17, 19, 21]) mettre(i, 0.25, 0.04);
  for (const i of [18, 20, 22]) mettre(i, -0.25, 0.04);
  mettre(23, 0.09, 0); mettre(24, -0.09, 0);
  mettre(25, 0.1, 0.42); mettre(26, -0.1, 0.42);
  mettre(27, 0.1, 0.82); mettre(28, -0.1, 0.82);
  mettre(29, 0.1, 0.87); mettre(30, -0.1, 0.87);
  mettre(31, 0.12, 0.9); mettre(32, -0.12, 0.9);
  return p;
})();
dessinerMascotte(REPOS);
