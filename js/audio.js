// =============================================================
//  ÁUDIO — tudo sintetizado na hora com WebAudio (sem arquivos):
//  efeitos curtos + uma trilha lo-fi tranquila que se repete
// =============================================================

const Som = (() => {
  let ac = null, mestre, busEfeitos, busMusica, ruido = null;
  const ultimo = {};

  function iniciar() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    mestre = ac.createDynamicsCompressor(); mestre.connect(ac.destination);
    busEfeitos = ac.createGain(); busEfeitos.connect(mestre);
    busMusica = ac.createGain(); busMusica.connect(mestre);
    // ruído branco reaproveitado (chiado, chimbal, passos)
    ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes();
    iniciarMusica();
    return true;
  }

  function volumes() {
    if (!ac) return;
    const agora = ac.currentTime;
    const k = cfg.mudo ? 0 : 1;   // v2.09: "sem som" no menu silencia tudo de uma vez
    busEfeitos.gain.setTargetAtTime(cfg.efeitos * 0.9 * k, agora, 0.05);
    busMusica.gain.setTargetAtTime(cfg.musica * 0.55 * k, agora, 0.3);
  }

  // ---------- blocos ----------
  function tom(freq, ini, dur, { tipo = 'sine', vol = 0.3, ataque = 0.005, destino = busEfeitos, desliza = 0, filtro = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(freq, ini);
    if (desliza) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * desliza), ini + dur);
    g.gain.setValueAtTime(0.0001, ini);
    g.gain.exponentialRampToValueAtTime(vol, ini + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, ini + dur);
    let saida = g;
    if (filtro) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filtro; g.connect(f); saida = f; }
    o.connect(g); saida.connect(destino);
    o.start(ini); o.stop(ini + dur + 0.05);
  }
  function chiado(ini, dur, { vol = 0.2, freq = 2000, q = 1, tipo = 'bandpass', destino = busEfeitos } = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = ruido; f.type = tipo; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, ini); g.gain.exponentialRampToValueAtTime(0.0001, ini + dur);
    s.connect(f); f.connect(g); g.connect(destino);
    s.start(ini, Math.random() * 0.5); s.stop(ini + dur + 0.02);
  }

  // ---------- efeitos ----------
  const EFEITOS = {
    clique: t => { tom(1500, t, 0.05, { tipo: 'triangle', vol: 0.12 }); },
    abrir: t => { tom(520, t, 0.09, { tipo: 'triangle', vol: 0.12 }); tom(780, t + 0.05, 0.1, { tipo: 'triangle', vol: 0.1 }); },
    fechar: t => { tom(700, t, 0.08, { tipo: 'triangle', vol: 0.1 }); tom(470, t + 0.05, 0.1, { tipo: 'triangle', vol: 0.1 }); },
    caixa: t => {   // "ka-tching": gaveta + sininho
      chiado(t, 0.07, { vol: 0.25, freq: 900, q: 0.8 });
      tom(2093, t + 0.06, 0.5, { vol: 0.16 }); tom(2637, t + 0.06, 0.6, { vol: 0.12 });
      tom(3136, t + 0.12, 0.7, { vol: 0.09 });
    },
    moeda: t => { tom(1318, t, 0.08, { tipo: 'square', vol: 0.05, filtro: 4000 }); tom(1976, t + 0.07, 0.25, { tipo: 'square', vol: 0.05, filtro: 4000 }); },
    porta: t => {   // sineta da porta
      [1760, 2217].forEach((f, i) => tom(f, t + i * 0.09, 0.9, { vol: 0.08 }));
      chiado(t, 0.12, { vol: 0.05, freq: 300, q: 3 });
    },
    passo: t => { chiado(t, 0.05, { vol: 0.07, freq: 160 + Math.random() * 80, q: 1.2, tipo: 'lowpass' }); },
    notificacao: t => { tom(988, t, 0.14, { vol: 0.14 }); tom(1319, t + 0.1, 0.25, { vol: 0.13 }); },
    conquista: t => { [523, 659, 784, 1047].forEach((f, i) => tom(f, t + i * 0.08, 0.4, { tipo: 'triangle', vol: 0.13 })); tom(1568, t + 0.34, 0.8, { vol: 0.07 }); },
    erro: t => { tom(220, t, 0.18, { tipo: 'square', vol: 0.06, filtro: 1200 }); tom(185, t + 0.12, 0.22, { tipo: 'square', vol: 0.06, filtro: 1200 }); },
    obra: t => { for (let i = 0; i < 3; i++) { chiado(t + i * 0.13, 0.06, { vol: 0.22, freq: 1800, q: 2 }); tom(160, t + i * 0.13, 0.08, { vol: 0.15 }); } },
    bravo: t => { tom(300, t, 0.3, { tipo: 'sawtooth', vol: 0.04, desliza: 0.6, filtro: 900 }); },
    // fanfarra curta de subida de nível: arpejo + acorde final brilhante
    nivel: t => {
      [392, 523, 659, 784].forEach((f, i) => tom(f, t + i * 0.09, 0.22, { tipo: 'square', vol: 0.05, filtro: 2600 }));
      [523, 659, 784, 1047].forEach(f => tom(f, t + 0.4, 1.1, { tipo: 'triangle', vol: 0.09, ataque: 0.02 }));
      tom(2093, t + 0.42, 0.9, { vol: 0.05 });
      chiado(t + 0.4, 0.5, { vol: 0.05, freq: 7000, q: 0.8, tipo: 'highpass' });
    },
    // "tchan!" de imprevisto: duas notas em tensão que resolvem
    evento: t => { tom(587, t, 0.16, { tipo: 'triangle', vol: 0.11 }); tom(831, t + 0.12, 0.35, { tipo: 'triangle', vol: 0.1 }); tom(880, t + 0.3, 0.45, { vol: 0.07 }); },
    // vassoura: três "vush" e um brilho de limpo
    faxina: t => { for (let i = 0; i < 3; i++) chiado(t + i * 0.16, 0.13, { vol: 0.16, freq: 3000 + i * 600, q: 0.6 }); tom(1760, t + 0.5, 0.35, { vol: 0.06 }); tom(2637, t + 0.58, 0.45, { vol: 0.05 }); },
    // estalo do confete
    festa: t => { for (let i = 0; i < 2; i++) { chiado(t + i * 0.12, 0.08, { vol: 0.18, freq: 2500, q: 0.7 }); tom(1400 + i * 500, t + i * 0.12 + 0.03, 0.25, { vol: 0.06 }); } },
  };
  // intervalo mínimo entre repetições (evita "metralhadora" no tempo acelerado)
  const RESPIRO = { passo: 0.11, caixa: 0.12, moeda: 0.08, porta: 0.5, notificacao: 0.3, clique: 0.03 };

  function tocar(nome) {
    if (!ac || ac.state !== 'running' || cfg.mudo || cfg.efeitos <= 0 || !EFEITOS[nome]) return;
    const agora = ac.currentTime;
    if (agora - (ultimo[nome] || -9) < (RESPIRO[nome] || 0.05)) return;
    ultimo[nome] = agora;
    EFEITOS[nome](agora + 0.005);
  }

  // ---------- trilha lo-fi ----------
  // 4 acordes (Fmaj7 · Em7 · Dm7 · Cmaj7), 2 compassos cada, a 76 bpm
  const BPM = 76, TEMPO = 60 / BPM;
  const ACORDES = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
  const ESCALA = [60, 62, 64, 67, 69, 72, 74, 76];
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  let proximo = 0, passoMus = 0, timerMus = null;

  function iniciarMusica() {
    proximo = ac.currentTime + 0.3;
    clearInterval(timerMus);
    timerMus = setInterval(agendar, 120);
  }
  function agendar() {
    if (!ac || ac.state !== 'running' || cfg.mudo || cfg.musica <= 0) { if (ac) proximo = ac.currentTime + 0.2; return; }
    while (proximo < ac.currentTime + 0.5) { colcheia(passoMus, proximo); passoMus++; proximo += TEMPO / 2; }
  }
  function colcheia(i, t) {
    const compasso = Math.floor(i / 8), acorde = ACORDES[Math.floor(compasso / 2) % 4], pos = i % 8;
    const balanco = pos % 2 ? TEMPO * 0.08 : 0;   // swing leve
    const tt = t + balanco;
    if (pos === 0 && compasso % 2 === 0) acorde.forEach((n, k) =>   // pad do acorde
      tom(hz(n), t + k * 0.02, TEMPO * 7.6, { tipo: 'triangle', vol: 0.035, ataque: 0.35, destino: busMusica, filtro: 1400 }));
    if (pos === 0 || pos === 5) tom(hz(acorde[0] - 12), tt, TEMPO * 1.4, { vol: 0.12, ataque: 0.02, destino: busMusica });  // baixo
    if (pos === 0 || pos === 4) chiado(t, 0.12, { vol: 0.09, freq: 110, q: 0.7, tipo: 'lowpass', destino: busMusica });     // bumbo abafado
    if (pos === 4) chiado(t, 0.09, { vol: 0.04, freq: 1800, q: 0.9, destino: busMusica });                                  // caixa suave
    chiado(tt, 0.03, { vol: pos % 2 ? 0.012 : 0.02, freq: 8000, q: 1.5, tipo: 'highpass', destino: busMusica });             // chimbal
    // melodia esparsa, sempre dentro da escala
    if (Math.random() < (pos % 2 ? 0.12 : 0.28)) {
      const n = sorteiaNota(acorde);
      tom(hz(n), tt, TEMPO * 1.2, { tipo: 'sine', vol: 0.05, ataque: 0.01, destino: busMusica });
      tom(hz(n + 12), tt, TEMPO * 0.5, { tipo: 'sine', vol: 0.012, destino: busMusica });
    }
  }
  function sorteiaNota(acorde) {
    const doAcorde = ESCALA.filter(n => acorde.some(a => (a - n) % 12 === 0));
    const lista = Math.random() < 0.7 && doAcorde.length ? doAcorde : ESCALA;
    return lista[Math.floor(Math.random() * lista.length)];
  }

  // o navegador só libera som depois de um toque/clique
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, iniciar, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else ac.resume();
  });

  // o anúncio tem som próprio: o jogo fica mudo enquanto ele passa
  function pausar(sim) { if (ac) sim ? ac.suspend() : ac.resume(); }

  return { tocar, volumes, iniciar, pausar };
})();

// vibração leve nos momentos importantes (Android; o iPhone não deixa sites vibrarem)
const VIBRA = { nivel: [40, 60, 40, 60, 80], festa: [20, 40, 20], evento: [25, 40], conquista: [30, 60, 30], notificacao: 18, erro: [45, 35, 45], moeda: 15, obra: [12, 40, 12], bravo: 25 };
const podeVibrar = () => typeof navigator.vibrate === 'function';
let ultimaVibra = 0;
function vibrar(nome) {
  if (!podeVibrar() || !cfg.vibracao || !VIBRA[nome]) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;   // só depois do primeiro toque
  const agora = performance.now();
  if (agora - ultimaVibra < 250) return;
  ultimaVibra = agora;
  try { navigator.vibrate(VIBRA[nome]); } catch (e) {}
}

function som(nome) { Som.tocar(nome); vibrar(nome); }
function aplicarVolumes() { Som.volumes(); }

// cliques em botões da interface
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.matches('.swatch, .cri-opcao')) return;   // esses já tocam o próprio som
  som(b.matches('.btn-perigo') ? 'fechar' : 'clique');
}, true);
