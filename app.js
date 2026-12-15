import { FilesetResolver, PoseLandmarker } from './vendor/vision_bundle.js';

const $ = id => document.getElementById(id);
const video = $('video'), canvas = $('scene'), ctx = canvas.getContext('2d');
let detecteur, points = null, dernierTemps = -1, montrerVideo = true, url;

async function charger() {
  const fichiers = await FilesetResolver.forVisionTasks('./vendor/wasm');
  const options = delegate => ({
    baseOptions: { modelAssetPath: './vendor/pose.task', delegate },
    runningMode: 'VIDEO', numPoses: 1
  });
  try { detecteur = await PoseLandmarker.createFromOptions(fichiers, options('GPU')); }
  catch { detecteur = await PoseLandmarker.createFromOptions(fichiers, options('CPU')); }
  $('etat').textContent = 'Prêt. Choisis une vidéo avec une personne visible en entier.';
}

function dessiner() {
  requestAnimationFrame(dessiner);
  if (!detecteur || video.readyState < 2) return;
  if (video.currentTime !== dernierTemps) {
    dernierTemps = video.currentTime;
    points = detecteur.detectForVideo(video, performance.now()).landmarks[0] || null;
  }
  const L = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, L, H);
  if (montrerVideo) ctx.drawImage(video, 0, 0, L, H);
  if (!points) return;
  ctx.lineWidth = Math.max(2, L / 120);
  ctx.strokeStyle = '#e8ebf0';
  for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(points[start].x * L, points[start].y * H);
    ctx.lineTo(points[end].x * L, points[end].y * H);
    ctx.stroke();
  }
  points.forEach((p, i) => {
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
  points = null; dernierTemps = -1;
  video.src = url;
};
video.onloadeddata = () => {
  const echelle = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = video.videoWidth * echelle;
  canvas.height = video.videoHeight * echelle;
  $('lecture').disabled = $('fond').disabled = false;
  $('etat').textContent = '';
  video.play();
};
video.onerror = () => $('etat').textContent = 'Vidéo illisible. Essaie un fichier MP4.';
video.onplay = () => $('lecture').textContent = 'Pause';
video.onpause = () => $('lecture').textContent = 'Lecture';
$('lecture').onclick = () => video.paused ? video.play() : video.pause();
$('fond').onclick = () => {
  montrerVideo = !montrerVideo;
  $('fond').textContent = montrerVideo ? 'Cacher la vidéo' : 'Montrer la vidéo';
  dernierTemps = -1;
};

charger().catch(e => $('etat').textContent = 'Le modèle n’a pas chargé : ' + e.message);
dessiner();
