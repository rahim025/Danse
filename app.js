import { FilesetResolver, PoseLandmarker } from './vendor/vision_bundle.js';

const $ = id => document.getElementById(id);

// La mascotte est chargée à part : si avatar.js manque, le squelette marche quand même
let dessinerMascotte = () => {}, changerLook = () => {}, erreurAvatar = '';
import('./avatar.js')
  .then(m => { dessinerMascotte = m.dessinerMascotte; changerLook = m.changerLook; })
  .catch(e => { erreurAvatar = 'avatar.js ne charge pas : ' + e.message; $('etat').textContent = erreurAvatar; });
const video = $('video'), canvas = $('scene'), ctx = canvas.getContext('2d');
let detecteur, images = [], horloge = 0, tour = 0, montrerVideo = true, url;

async function charger() {
  const fichiers = await FilesetResolver.forVisionTasks('./vendor/wasm');
  const options = delegate => ({
    baseOptions: { modelAssetPath: './vendor/pose.task', delegate },
    runningMode: 'VIDEO', numPoses: 1
  });
  const delai = ms => new Promise((_, non) => setTimeout(() => non(new Error('délai dépassé')), ms));
  try { detecteur = await Promise.race([PoseLandmarker.createFromOptions(fichiers, options('GPU')), delai(8000)]); }
  catch { detecteur = await PoseLandmarker.createFromOptions(fichiers, options('CPU')); }
  $('etat').textContent = 'Prêt. Choisis une vidéo avec une personne visible en entier.' + (erreurAvatar ? ' (' + erreurAvatar + ')' : '');
}

const IPS = 15; // images analysées par seconde de vidéo

const aller = t => new Promise(ok => { video.onseeked = ok; video.currentTime = t; });

async function analyser() {
  const moi = ++tour;
  const brut = [], total = Math.max(1, Math.floor(video.duration * IPS));
  for (let i = 0; i < total; i++) {
    await aller((i + 0.5) / IPS);
    if (moi !== tour) return;
    horloge += 1000 / IPS;
    brut.push(detecteur.detectForVideo(video, horloge));
    const d = brut[i];
    brut[i] = d.landmarks[0] ? [...d.landmarks[0], ...d.worldLandmarks[0]] : null;
    $('etat').textContent = 'Analyse : ' + Math.round(100 * (i + 1) / total) + ' %';
    dessinerImage(brut[i]);
  }
  images = lisser(brut);
  await aller(0);
  $('lecture').disabled = $('fond').disabled = false;
  $('etat').textContent = '';
  video.muted = coupe;
  video.play().catch(() => $('etat').textContent = 'Touche Lecture pour lancer la danse avec le son.');
}

// Moyenne sur les images voisines (avant et après) : moins de tremblement, sans retard
function lisser(brut) {
  const poids = [1, 2, 3, 2, 1];
  return brut.map((image, i) => image && image.map((_, j) => {
    let x = 0, y = 0, z = 0, n = 0;
    poids.forEach((w, k) => {
      const v = brut[i + k - 2];
      if (v) { x += v[j].x * w; y += v[j].y * w; z += v[j].z * w; n += w; }
    });
    return { x: x / n, y: y / n, z: z / n };
  }));
}

// Positions intermédiaires entre deux images analysées
function dessiner() {
  requestAnimationFrame(dessiner);
  if (!images.length) return;
  const t = Math.max(0, Math.min(images.length - 1, video.currentTime * IPS - 0.5));
  const i = Math.floor(t), r = t - i;
  const a = images[i], b = images[Math.min(i + 1, images.length - 1)];
  dessinerImage(a && b ? a.map((p, j) => ({ x: p.x + (b[j].x - p.x) * r, y: p.y + (b[j].y - p.y) * r, z: p.z + (b[j].z - p.z) * r })) : a);
}

function dessinerImage(points) {
  const L = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, L, H);
  if (montrerVideo) ctx.drawImage(video, 0, 0, L, H);
  if (!points) return;
  dessinerMascotte(points.slice(33));
  ctx.lineWidth = Math.max(2, L / 120);
  ctx.strokeStyle = '#e8ebf0';
  for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(points[start].x * L, points[start].y * H);
    ctx.lineTo(points[end].x * L, points[end].y * H);
    ctx.stroke();
  }
  points.slice(0, 33).forEach((p, i) => {
    ctx.fillStyle = i < 11 ? '#ff5fd2' : i % 2 ? '#2ee6e6' : '#5cf25c';
    ctx.beginPath();
    ctx.arc(p.x * L, p.y * H, ctx.lineWidth * 1.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

$('fichier').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(f);
  tour++; images = [];
  video.pause();
  $('lecture').disabled = $('fond').disabled = true;
  video.src = url;
};
video.onloadeddata = () => {
  const echelle = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = video.videoWidth * echelle;
  canvas.height = video.videoHeight * echelle;
  if (!detecteur) { $('etat').textContent = 'Le modèle charge encore, rechoisis la vidéo dans un instant.'; return; }
  analyser().catch(e => $('etat').textContent = 'Analyse impossible : ' + e.message);
};
video.onerror = () => $('etat').textContent = 'Vidéo illisible. Essaie un fichier MP4.';
video.onplay = () => { $('lecture').textContent = 'Pause'; $('etat').textContent = ''; };
video.onpause = () => $('lecture').textContent = 'Lecture';
let coupe = false;
$('son').onclick = () => {
  coupe = !coupe;
  video.muted = coupe;
  $('son').textContent = coupe ? 'Remettre le son' : 'Couper le son';
};
$('vitesse').onclick = () => {
  const v = video.playbackRate === 1 ? 0.5 : 1;
  video.defaultPlaybackRate = video.playbackRate = v;
  $('vitesse').textContent = v === 1 ? 'Vitesse 1×' : 'Vitesse 0,5×';
};
$('avatar').onclick = () => changerLook();
$('scene').onclick = () => document.querySelector('.plateau').classList.toggle('inverse');
$('lecture').onclick = () => video.paused ? video.play() : video.pause();
$('fond').onclick = () => {
  montrerVideo = !montrerVideo;
  $('fond').textContent = montrerVideo ? 'Cacher la vidéo' : 'Montrer la vidéo';
};

charger().catch(e => $('etat').textContent = 'Le modèle n’a pas chargé : ' + e.message);
dessiner();
