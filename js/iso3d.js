// =============================================================
//  MOTOR 3D (Three.js) — mesma interface do motor isométrico 2D:
//    Iso.init(canvas, callbacks) · Iso.set({...}) · Iso.W / Iso.D
//  Coordenadas do jogo: x (parede direita), y (parede esquerda), z (altura).
//  No Three.js: X = x do jogo, Z = y do jogo, Y = altura.
//  O canvas recebido vira a camada 2D por cima (nomes, balões, marcadores);
//  a cena 3D é desenhada num segundo canvas logo abaixo dele.
// =============================================================

const Iso3D = (() => {
  if (!window.THREE) return null;
  const T3 = THREE;
  if (T3.ColorManagement) T3.ColorManagement.legacyMode = false;   // cores em hex passam a ser tratadas como sRGB
  let W = 10, D = 8; const H = 3.4, ESP = 0.3;
  // v1.37: terreno = sala (W×D) + espaços 4×4 comprados; TWd×TDd é o retângulo que contém tudo
  let TWd = 10, TDd = 8, lotesR = [], lotesJ = '[]';
  const tw = () => Math.max(W, TWd), td = () => Math.max(D, TDd);
  const meuR = (x, y) => (x >= 0 && y >= 0 && x < W && y < D) || lotesR.some(([lx, ly]) => x >= lx && x < lx + 4 && y >= ly && y < ly + 4);
  let cv, ctx, glc, renderer, scene, camera, cw = 0, ch = 0, dpr = 1, escala = 60;
  let t = 0, ultimoQuadro = 0, hoverId = null, cb = {}, desloc = 0, camSuja = false, livreFrac = 1, livreAlvoMedido = 1, ultimaMedidaLivre = -1, ultimoPonteiro = "mouse", previaToque = null, foraDaCena = false, topoLivre = 0, topoLivreMedido = 0;
  const CAMADA_DETALHE = 1;   // v2.02: camada dos detalhes pequenos (rosto) que somem de longe
  let qualidade = 'alta';   // v2.60: declarada aqui em cima porque a montagem das peças já consulta
  let sujo = true, assinatura = '', assinaturaEquipe = '', assinaturaFantasma = '';
  let grupoSala, grupoEquipe, grupoClientes, grupoFantasma, grupoGrade, sol, hemi, janelaLuz, luminarias = [];
  let salaViva = [], paredesFixas = { dir: [], esq: [] };   // v2.39: trechos de parede já usados (janela, porta, quadro), para os itens de parede   // v2.38: peças da estrutura que mudam com a hora (vidro das janelas, relógio de parede)
  let pickaveis = [], animar = [], luzesParede = [], porta = null, voce = null, modelosEquipe = [];
  let caixasEntrega = [];   // v1.86: caixas de móveis que chegaram (balançam até alguém abrir)
  let chavesAntes = null;   // v1.95: móveis da última montagem (para saber qual é novo)
  const popsAtivos = new Map();   // chave do móvel → início do pop
  const modelosClientes = new Map();
  const ray = new T3.Raycaster(), mouse = new T3.Vector2(), chao = new T3.Plane(new T3.Vector3(0, 1, 0), 0);
  // v1.46: estilo visual claro (luz suave, creme e madeira). ?estilo=antigo mostra o visual de antes, para comparar
  const CLARO = (() => { try { return new URLSearchParams(location.search).get('estilo') !== 'antigo'; } catch (e) { return true; } })();
  const st = {
    conservacao: 5, escuro: 0.5, escuroAlvo: 0.5, marcador: null, nome: '', notificacao: false, interativo: false,
    reparos: {}, corParede: null, piso: null, moveis: [], tema: null,
    construcao: false, fantasma: null, tileHover: null,
    andantes: [], bolhas: [], funcionarios: [], rotinas: [], parados: [], letreiro: '', cartaz: '', alertas: [], poca: false, mapa: 0, medalhas: 0,
  };

  // ---------- utilidades ----------
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const rep = id => !!st.reparos[id];
  const defMovel = id => MOVEIS.find(m => m.id === id);
  const tamanho = (def, rot) => rot & 1 ? [def.d, def.w] : [def.w, def.d];
  const V = (x, y, z = 0) => new T3.Vector3(x, z, y);
  const hashStr = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

  const compartilhar = o => { o.userData.compartilhada = true; return o; };
  const GEO = {
    box: compartilhar(new T3.BoxGeometry(1, 1, 1)),
    esfera: compartilhar(new T3.SphereGeometry(1, 20, 14)),
    esferaLow: compartilhar(new T3.SphereGeometry(1, 9, 7)),
    tacha: compartilhar(new T3.SphereGeometry(1, 5, 4)),   // v2.25: preguinho, botão, semente
    arcoFone: compartilhar(new T3.TorusGeometry(0.215, 0.018, 8, 24, Math.PI)),
    cil: compartilhar(new T3.CylinderGeometry(1, 1, 1, 24)),
    cone: compartilhar(new T3.CylinderGeometry(0.7, 1, 1, 24)),
    perna: compartilhar(new T3.CapsuleGeometry(0.055, 0.7, 6, 12)),
    braco: compartilhar(new T3.CapsuleGeometry(0.035, 0.34, 6, 10)),
    manga: compartilhar(new T3.CapsuleGeometry(0.052, 0.08, 6, 12)),
    tronco: compartilhar(new T3.CapsuleGeometry(0.13, 0.32, 8, 20)),
    cabeca: compartilhar(new T3.SphereGeometry(0.21, 24, 18)),
    cabelo: compartilhar(new T3.SphereGeometry(0.221, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    cabeloVol: compartilhar(new T3.SphereGeometry(0.229, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.64)),
    franja: compartilhar(new T3.SphereGeometry(0.218, 16, 6, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.28, Math.PI * 0.14)),
    olho: compartilhar(new T3.SphereGeometry(0.036, 10, 8)),
    sorriso: compartilhar(new T3.TorusGeometry(0.055, 0.013, 6, 14, Math.PI)),
    aro: compartilhar(new T3.TorusGeometry(0.048, 0.01, 6, 16)),
    anelLuz: compartilhar(new T3.TorusGeometry(0.2, 0.028, 8, 32)),
    plano: compartilhar(new T3.PlaneGeometry(1, 1)),
    pico: compartilhar(new T3.ConeGeometry(1, 1, 20)),   // v1.74: cone de ponta (pinheiro)
    espinho: compartilhar(new T3.ConeGeometry(1, 1, 4)),   // v2.26: raminho de pinheiro
  };

  // v1.82: visual "traço de quadrinho" — sombra chapada em 3 tons + contorno escuro em personagens e móveis
  // (?estilo=antigo volta ao plástico liso)
  const TOON = false;   // v1.87: sem toon e sem contorno (fugir do visual "pixel art com contorno")
  // v2.71: os números da luz num lugar só
  const LUZ = { env: 0.8, envNoite: 0.42, hemi: 0.34, sol: 1.75, janela: 0.25, lampada: 0.55, expo: 1.0, reflexo: 0.5, brilho: 0.3, limiar: 0.8 };
  // A luz refletida do ambiente (mapa de ambiente) era igual de dia e de noite, e a sala nunca escurecia de verdade.
  // O three r149 não tem um controle geral: aqui todo material consulta o mesmo número, que só vale no desenho da sala.
  const AMBIENTE = { k: 1 };
  { const P = T3.MeshStandardMaterial.prototype, copia = P.copy;
    Object.defineProperty(P, 'envMapIntensity', { configurable: true, get() { return (this._env ?? 1) * AMBIENTE.k; }, set(v) { this._env = v; } });
    P.copy = function (o) { copia.call(this, o); this._env = o._env ?? 1; return this; }; }
  // pele clara puxava para o amarelo-manteiga: o tom vai um pouco para o rosado
  const tomPele = cor => { const c = new T3.Color(cor), h = {}; c.getHSL(h); if (h.h > 0.05 && h.h < 0.14) c.setHSL(h.h + (0.055 - h.h) * 0.5, h.s * (h.l > 0.6 ? 0.86 : 1), h.l); return '#' + c.getHexString(); };
  let GRAD_TOON = null;
  function gradToon() {
    if (GRAD_TOON) return GRAD_TOON;
    const d = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
    const t = new T3.DataTexture(d, 3, 1, T3.RGBAFormat);
    t.minFilter = t.magFilter = T3.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; t.userData.compartilhada = true;
    return (GRAD_TOON = t);
  }
  // o toon não usa o mapa de ambiente da sala: soma uma luz ambiente própria para não escurecer
  function prepararToon(m) {
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse += BRDF_Lambert( diffuseColor.rgb ) * 1.05;');
    };
    m.customProgramCacheKey = () => 'toon-amb';
    return m;
  }
  const corDeTom = (c, k) => "#" + new T3.Color(c).multiplyScalar(k).getHexString();
  // v2.64: a curva de cinema (ACES) apaga um pouco as cores vivas. Aqui verdes e azuis (folhas, carros, roupas) recuperam a cor;
  // madeira, pele e paredes ficam como estavam.
  function tomDeCor() {
    const nada = 'vec3 CustomToneMapping( vec3 color ) { return color; }', bloco = T3.ShaderChunk.tonemapping_pars_fragment;
    if (bloco.includes(nada)) T3.ShaderChunk.tonemapping_pars_fragment = bloco.replace(nada, `vec3 CustomToneMapping( vec3 color ) {
      vec3 c = ACESFilmicToneMapping( color );
      float frio = clamp( ( max( c.g, c.b ) - c.r ) * 5.0, 0.0, 1.0 );
      return clamp( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.05 + 0.25 * frio ), 0.0, 1.0 );
    }`);
    return T3.CustomToneMapping;
  }
  function novoToon(p) { return prepararToon(new T3.MeshToonMaterial({ gradientMap: gradToon(), ...p })); }

  // contorno: casca de faces de trás, empurrada na tela em pixels (largura igual de perto e de longe)
  const CONTORNO = { px: 1.5, visivel: true };
  let MAT_CONTORNO = null;
  function matContorno() {
    if (MAT_CONTORNO) return MAT_CONTORNO;
    const u = { uRes: { value: new T3.Vector2(1280, 800) }, uPx: { value: CONTORNO.px } };
    const m = new T3.MeshBasicMaterial({ color: 0x1d2433, side: T3.BackSide });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute vec3 contorno;\nuniform vec2 uRes;\nuniform float uPx;\n' + sh.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vec3 nC = normalize( normalMatrix * contorno );
        vec2 dC = ( projectionMatrix * vec4( nC, 0.0 ) ).xy;
        if ( dot( dC, dC ) > 1e-8 ) gl_Position.xy += normalize( dC ) * uPx * 2.0 / uRes * gl_Position.w;`);
    };
    m.customProgramCacheKey = () => 'contorno';
    m.userData.u = u;
    return (MAT_CONTORNO = m);
  }
  // normais suavizadas (média por posição): a casca não abre nas quinas
  function prepararContorno(geo) {
    if (geo.attributes.contorno) return true;
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    if (!pos || !nor) return false;
    const soma = new Map(), chave = i => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    for (let i = 0; i < pos.count; i++) {
      const k = chave(i), s = soma.get(k) || [0, 0, 0];
      s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i); soma.set(k, s);
    }
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const s = soma.get(chave(i)); arr.set(s, i * 3); }
    geo.setAttribute('contorno', new T3.BufferAttribute(arr, 3));
    return true;
  }
  const tamContorno = new T3.Vector2();
  function contornar(grupo) {
    if (!TOON) return;
    const alvos = [];
    grupo.traverse(o => {
      const m = o.material;
      if (!o.isMesh || o.userData.casca || o.userData.semContorno || !o.castShadow || !m || !m.isMeshToonMaterial || m.transparent || m.depthWrite === false) return;
      if (o.geometry.type === 'PlaneGeometry') return;
      alvos.push(o);
    });
    alvos.forEach(o => {
      if (!prepararContorno(o.geometry)) return;
      const c = new T3.Mesh(o.geometry, matContorno());
      c.userData.casca = true; c.castShadow = false; c.receiveShadow = false; c.raycast = () => {};
      c.visible = CONTORNO.visivel;
      c.onBeforeRender = r => { r.getDrawingBufferSize(tamContorno); MAT_CONTORNO.userData.u.uRes.value.copy(tamContorno); MAT_CONTORNO.userData.u.uPx.value = CONTORNO.px * r.getPixelRatio(); };
      o.add(c);
    });
  }
  const corViva = cor => { const c = new T3.Color(cor), h = {}; c.getHSL(h); c.setHSL(h.h, TOON ? Math.min(1, h.s * 1.2 + 0.05) : Math.min(1, h.s * 1.18 + 0.04), Math.min(0.92, h.l * 1.03)); return c; };   // v1.47: móveis com cor mais viva
  function material(cor, o = {}) {
    const mapa = o.map || null;
    if (o.estilo) { cor = corViva(cor); if (o.metal) o = { ...o, metal: o.metal * 0.65, rough: Math.max(o.rough ?? 0.72, 0.3) }; }
    // texturas de madeira e tecido também viram relevo (bump), para a luz "pegar" no veio e na trama
    const relevo = o.bump || (mapa && mapa.userData.relevo ? mapa : null);
    if (TOON && !o.liso && !o.transp && o.opac === undefined && !(o.metal > 0.3)) return novoToon({
      color: cor, map: mapa, bumpMap: relevo, bumpScale: relevo ? (o.bumpEscala ?? relevo.userData.relevo) : 1,
      emissive: o.emis ?? 0x000000, emissiveIntensity: o.emisI ?? 1, depthWrite: o.depthWrite ?? true,
    });
    return new T3.MeshStandardMaterial({
      color: cor, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0, map: mapa,
      bumpMap: relevo, bumpScale: relevo ? (o.bumpEscala ?? relevo.userData.relevo) : 1,
      transparent: !!o.transp || o.opac !== undefined, opacity: o.opac ?? 1,
      emissive: o.emis ?? 0x000000, emissiveIntensity: o.emisI ?? 1, flatShading: !!o.flat,
      depthWrite: o.depthWrite ?? true,
    });
  }
  // v1.77: estampa da roupa do personagem (listras, xadrez, bolinhas, diagonal), desenhada num canvas pequeno que se repete
  function texturaEstampa(cor, tipo) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), base = new T3.Color(cor), hsl = {}; base.getHSL(hsl);
    const outra = '#' + new T3.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.9), hsl.l > 0.55 ? hsl.l - 0.3 : Math.min(0.94, hsl.l + 0.32)).getHexString();
    x.fillStyle = cor; x.fillRect(0, 0, 64, 64); x.fillStyle = outra;
    if (tipo === 'listras') for (let y = 0; y < 64; y += 16) x.fillRect(0, y, 64, 6);
    if (tipo === 'xadrez') {
      x.globalAlpha = 0.5; for (let i = 0; i < 64; i += 32) { x.fillRect(i, 0, 14, 64); x.fillRect(0, i, 64, 14); }
      x.globalAlpha = 0.9; for (let i = 0; i < 64; i += 32) { x.fillRect(i + 20, 0, 2, 64); x.fillRect(0, i + 20, 64, 2); }
    }
    if (tipo === 'bolinhas') [[8, 8], [40, 8], [24, 40], [56, 40], [-8, 40]].forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill(); });
    if (tipo === 'diagonal') { x.lineWidth = 7; x.strokeStyle = outra; for (let i = -64; i < 128; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); } }
    const t = new T3.CanvasTexture(c);
    t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(5, 3); t.encoding = T3.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  function malha(geo, mat, pai, sombra = true) {
    const m = new T3.Mesh(geo, mat);
    m.castShadow = sombra; m.receiveShadow = true;
    if (pai) pai.add(m);
    return m;
  }
  // Caixa com quinas arredondadas (bisel), em cache por tamanho
  // v1.45: figuras recortadas (estrela, engrenagem) no formato do cilindro: raio 1, espessura 1 no eixo Y
  const GEO_FIG = {};
  function geoFigura(nome) {
    if (GEO_FIG[nome]) return GEO_FIG[nome];
    const s = new T3.Shape();
    if (nome === 'estrela') {
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    } else {   // engrenagem de 8 dentes com furo no meio
      const n = 8;
      for (let i = 0; i < n * 4; i++) { const a = i * Math.PI * 2 / (n * 4), r = (i % 4 < 2) ? 1 : 0.78; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const furo = new T3.Path(); furo.absarc(0, 0, 0.5, 0, Math.PI * 2, true); s.holes.push(furo);
    }
    const geo = new T3.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.05, bevelSegments: 2, curveSegments: 24 });
    geo.translate(0, 0, -0.5); geo.rotateX(-Math.PI / 2);
    compartilhar(geo);
    return (GEO_FIG[nome] = geo);
  }
  const GEO_ARRED = new Map();
  function geoArredondada(w, h, d, raio = 0.03) {
    const chave = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${raio}`;
    if (GEO_ARRED.has(chave)) return GEO_ARRED.get(chave);
    const r = Math.min(raio, Math.min(w, h, d) * 0.2), sw = w - 2 * r, sh = h - 2 * r, rc = Math.min(r * 0.6, sw / 2, sh / 2);
    const s = new T3.Shape(), x0 = -sw / 2, y0 = -sh / 2;
    s.moveTo(x0 + rc, y0); s.lineTo(x0 + sw - rc, y0); s.quadraticCurveTo(x0 + sw, y0, x0 + sw, y0 + rc);
    s.lineTo(x0 + sw, y0 + sh - rc); s.quadraticCurveTo(x0 + sw, y0 + sh, x0 + sw - rc, y0 + sh);
    s.lineTo(x0 + rc, y0 + sh); s.quadraticCurveTo(x0, y0 + sh, x0, y0 + sh - rc);
    s.lineTo(x0, y0 + rc); s.quadraticCurveTo(x0, y0, x0 + rc, y0);
    const prof = Math.max(0.0005, d - 2 * r);
    const geo = new T3.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 2 });
    geo.translate(0, 0, -prof / 2);
    compartilhar(geo);
    GEO_ARRED.set(chave, geo);
    return geo;
  }
  // Caixa no espaço do jogo: canto (x, y, z) e tamanho (w, d, h)
  function caixa(pai, x, y, z, w, d, h, cor, o = {}) {
    const arred = o.arred !== false && o.sombra !== false && Math.min(w, h, d) >= 0.035;
    const m = malha(arred ? geoArredondada(w, h, d, o.quina || (TOON ? 0.014 : (o.estilo ? 0.055 : 0.03))) : GEO.box, o.mat || material(cor, o), pai, o.sombra !== false);
    if (!arred) m.scale.set(w, h, d);
    m.position.set(x + w / 2, z + h / 2, y + d / 2);
    return m;
  }
  // Mancha escura e suave no chão onde algo encosta (sombra de contato / oclusão)
  function texBlob() {
    if (TX.blob) return TX.blob;
    const c = novaTela(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#6a6a6a'); gr.addColorStop(1, '#000');   // o alphaMap lê o canal verde
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    TX.blob = compartilhar(new T3.CanvasTexture(c));
    return TX.blob;
  }
  function texAO() {   // degradê: opaco no topo da textura, transparente embaixo
    if (TX.ao) return TX.ao;
    const c = novaTela(4, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#555'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    TX.ao = compartilhar(new T3.CanvasTexture(c));
    return TX.ao;
  }
  function sombraContato(cx, cy, w, d, forca = 0.4) {
    const p = new T3.Mesh(GEO.plano, new T3.MeshBasicMaterial({ color: 0x000000, alphaMap: texBlob(), transparent: true, opacity: forca, depthWrite: false }));
    p.rotation.x = -Math.PI / 2; p.scale.set(w, d, 1); p.position.set(cx, 0.006, cy);
    p.renderOrder = 1; p.raycast = () => {};   // a sombra não conta como clique no móvel
    return p;
  }
  // Cilindro em pé: centro da base em (x, y, z)
  function cilindro(pai, x, y, z, r, h, cor, o = {}) {
    const m = malha(o.geo || GEO.cil, material(cor, o), pai, o.sombra !== false);
    m.scale.set(r, h, r); m.position.set(x, z + h / 2, y);
    return m;
  }
  function esfera(pai, x, y, z, r, cor, o = {}) {
    const m = malha(o.geo || GEO.esfera, material(cor, o), pai, o.sombra !== false);
    m.scale.set(r * (o.sx || 1), r * (o.sz || 1), r * (o.sy || 1)); m.position.set(x, z, y);
    return m;
  }
  function descartar(obj) {
    obj.traverse(o => {
      if (!o.geometry || o.userData.casca) return;
      if (!o.geometry.userData.compartilhada) o.geometry.dispose();
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m) return;
        if (m.map && !m.map.userData.compartilhada) m.map.dispose();
        m.dispose();
      });
    });
  }
  function limparGrupo(g) { [...g.children].forEach(c => { g.remove(c); descartar(c); }); }

  // Junta as peças fixas de um grupo em poucas malhas (uma por textura/acabamento), com a cor de cada
  // peça gravada nos vértices. Mesmo visual, bem menos chamadas de desenho: jogo leve em celular simples.
  // Ficam de fora: peças com brilho próprio, transparentes, animadas (userData.anima) e as da lista "manter".
  // v2.60: 'brilho' junta também as peças acesas que não piscam (luzinhas). Na qualidade Baixa, acabamentos diferentes
  // (fosco, acetinado, metal) viram uma malha só: o que mais pesa no celular simples é a quantidade de peças.
  function fundir(grupo, manter, brilho) {
    const lotes = new Map(), simples = qualidade === 'baixa';
    grupo.children.forEach(o => {
      const m = o.material;
      if (!o.isMesh || (manter && manter.has(o)) || o.userData.anima || !m || !(m.isMeshStandardMaterial || m.isMeshToonMaterial)
        || m.transparent || m.vertexColors) return;
      const aceso = m.emissive.getHex() !== 0;
      if (aceso && (!brilho || m.map || m.emissiveMap)) return;
      const chave = [m.map ? m.map.uuid : '', m.bumpMap && !simples ? m.bumpMap.uuid + m.bumpScale : '', m.isMeshToonMaterial ? "toon" : "std", simples ? '' : Math.round((m.roughness ?? 0) * 3), simples ? '' : Math.round((m.metalness ?? 0) * 3), m.flatShading ? 1 : 0, aceso ? m.emissive.getHex() + '*' + m.emissiveIntensity : ''].join('|');
      if (!lotes.has(chave)) lotes.set(chave, []);
      lotes.get(chave).push(o);
    });
    lotes.forEach(lista => {
      if (lista.length < 2) return;
      // v2.58: escreve direto na malha nova, sem copiar cada peça antes (montar a sala ficou bem mais rápido)
      let total = 0, faces = 0;
      lista.forEach(o => { const q = o.geometry; total += q.attributes.position.count; faces += q.index ? q.index.count : q.attributes.position.count; });
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), cor = new Float32Array(total * 3);
      const ind = total > 65535 ? new Uint32Array(faces) : new Uint16Array(faces), mn = new T3.Matrix3();
      let i = 0, f = 0;
      lista.forEach(o => {
        o.updateMatrix(); mn.getNormalMatrix(o.matrix);
        const q = o.geometry, e = o.matrix.elements, r = mn.elements, c = o.material.color, n = q.attributes.position.count;
        const p = q.attributes.position.array, v = q.attributes.normal && q.attributes.normal.array;
        for (let k = 0; k < n; k++) {
          const a = k * 3, b = (i + k) * 3, x = p[a], y = p[a + 1], z = p[a + 2];
          pos[b] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[b + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (v) {
            const s = v[a], u = v[a + 1], w = v[a + 2], nx = r[0] * s + r[3] * u + r[6] * w, ny = r[1] * s + r[4] * u + r[7] * w, nz = r[2] * s + r[5] * u + r[8] * w, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            nor[b] = nx / l; nor[b + 1] = ny / l; nor[b + 2] = nz / l;
          }
          cor[b] = c.r; cor[b + 1] = c.g; cor[b + 2] = c.b;
        }
        if (q.attributes.uv) uv.set(q.attributes.uv.array, i * 2);
        if (q.index) { const d = q.index.array, m = q.index.count; for (let k = 0; k < m; k++) ind[f + k] = d[k] + i; f += m; } else { for (let k = 0; k < n; k++) ind[f + k] = i + k; f += n; }
        i += n;
      });
      const geo = new T3.BufferGeometry();
      geo.setIndex(new T3.BufferAttribute(ind, 1));
      geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T3.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new T3.BufferAttribute(uv, 2));
      geo.setAttribute('color', new T3.BufferAttribute(cor, 3));
      geo.computeBoundingSphere();
      const m0 = lista[0].material;
      const mat = m0.isMeshToonMaterial ? novoToon({ vertexColors: true, map: m0.map, bumpMap: m0.bumpMap, bumpScale: m0.bumpScale }) : new T3.MeshStandardMaterial({
        vertexColors: true, roughness: simples ? 0.6 : m0.roughness, metalness: simples ? 0.08 : m0.metalness, map: m0.map, envMapIntensity: m0.envMapIntensity,
        bumpMap: simples ? null : m0.bumpMap, bumpScale: m0.bumpScale, flatShading: m0.flatShading, emissive: m0.emissive.getHex(), emissiveIntensity: m0.emissiveIntensity,
      });
      const fundida = new T3.Mesh(geo, mat);
      fundida.castShadow = lista.some(o => o.castShadow); fundida.receiveShadow = true;
      const saem = new Set(lista); grupo.children = grupo.children.filter(o => !saem.has(o));
      lista.forEach(o => { o.parent = null; o.material.dispose(); });
      grupo.add(fundida);
    });
  }

  // ---------- texturas procedurais ----------
  function novaTela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function textura(c, rx = 1, ry = 1) {
    const tx = new T3.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T3.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = 8;
    tx.encoding = T3.sRGBEncoding;
    return tx;
  }
  function ruido(g, w, h, n, cor, tam = 2) {
    g.fillStyle = cor;
    for (let i = 0; i < n; i++) g.fillRect(Math.random() * w, Math.random() * h, tam, tam);
  }
  function mancha(g, x, y, r, cor) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, cor); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  }
  const TX = {};
  function texMadeira() {   // veio de madeira neutro (a cor vem do material)
    if (TX.madeira) return TX.madeira;
    const c = novaTela(256, 256), g = c.getContext('2d');
    g.fillStyle = '#f4eee6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) {
      const y = Math.random() * 256, a = 0.05 + Math.random() * 0.1;
      g.strokeStyle = `rgba(90,55,25,${a})`; g.lineWidth = 1 + Math.random() * 2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x / 30 + i) * 3);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(90,55,25,.18)'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 9, 4, 0, 0, 7); g.stroke(); }
    TX.madeira = compartilhar(textura(c));
    TX.madeira.userData.relevo = 0.012;
    return TX.madeira;
  }
  function texTecido() {
    if (TX.tecido) return TX.tecido;
    const c = novaTela(64, 64), g = c.getContext('2d');
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 2) { g.fillStyle = 'rgba(0,0,0,.045)'; g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); }
    ruido(g, 64, 64, 120, 'rgba(0,0,0,.05)', 1);
    TX.tecido = compartilhar(textura(c, 2, 2));
    TX.tecido.userData.relevo = 0.006;
    return TX.tecido;
  }
  const PX = 64;
  // v2.58: pisos desenhados na sala inteira (tábuas, tacos e placas com encaixe de verdade), em unidades de 64 por quadrado.
  // ox, oy: onde a peça começa, para o desenho continuar igual nos espaços extras do terreno
  const tomDe = (cor, k) => { const n = parseInt(cor.slice(1), 16), v = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k))); return `rgb(${v(16)},${v(8)},${v(0)})`; };
  function veioPedra(g, x, y, ang, comp, cor, larg, sem) {   // veio de pedra: linha quebrada suave, com um galho fino
    g.strokeStyle = cor; g.lineCap = 'round'; g.lineJoin = 'round';
    const pts = [[x, y]]; let a = ang;
    for (let k = 0; k < 7; k++) { a += (rnd(sem + k * 3) - 0.5) * 0.9; a = ang + (a - ang) * 0.8; const p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * comp / 7, p[1] + Math.sin(a) * comp / 7]); }
    const risca = (ps, l) => { g.lineWidth = l; g.beginPath(); g.moveTo(...ps[0]); for (let i = 1; i < ps.length - 1; i++) g.quadraticCurveTo(ps[i][0], ps[i][1], (ps[i][0] + ps[i + 1][0]) / 2, (ps[i][1] + ps[i + 1][1]) / 2); g.stroke(); };
    g.globalAlpha = 0.25; risca(pts, larg * 4); g.globalAlpha = 1; risca(pts, larg);
    const m = pts[3], b = ang + (rnd(sem + 40) < 0.5 ? 0.8 : -0.8), gal = [m]; for (let k = 1; k < 4; k++) gal.push([m[0] + Math.cos(b) * comp * 0.1 * k, m[1] + Math.sin(b) * comp * 0.1 * k + (rnd(sem + k + 50) - 0.5) * 8]);
    risca(gal, larg * 0.5);
  }
  function pintarPiso(g, p, ox, oy) {
    const U = 64, x0 = ox * U, y0 = oy * U, x1 = x0 + W * U, y1 = y0 + D * U;
    const cada = (passo, f) => { for (let i = Math.floor(x0 / passo); i * passo < x1; i++) for (let j = Math.floor(y0 / passo); j * passo < y1; j++) f(i * passo, j * passo, i, j, rnd(i * 37 + j * 91 + 5)); };
    if (p.tipo === 'madeira') {   // tábuas corridas: cada uma com tom, veio e emendas próprias
      const h = 14, L = 150;
      for (let r = Math.floor(y0 / h); r * h < y1; r++) {
        const des = rnd(r * 17 + 3) * L;
        for (let k = Math.floor((x0 - des) / L); k * L + des < x1; k++) {
          const s = r * 71 + k * 29, x = k * L + des, y = r * h, v = rnd(s);
          g.fillStyle = tomDe(v < 0.5 ? p.a : p.b, 0.93 + rnd(s + 1) * 0.15); g.fillRect(x, y, L, h);
          g.save(); g.beginPath(); g.rect(x, y, L, h); g.clip();
          g.strokeStyle = 'rgba(96,52,18,.17)'; g.lineWidth = 0.7;
          const cy = y + h * (0.2 + rnd(s + 2) * 0.6), cx = x + L * rnd(s + 3), no = rnd(s + 4) < 0.22;
          for (let q = -2; q <= 2; q++) { g.beginPath(); for (let xx = x; xx <= x + L; xx += 10) { const d = Math.exp(-Math.pow((xx - cx) / 22, 2)) * (no ? 4 : 1.8), yy = cy + q * 2.7 + (q < 0 ? -d : q > 0 ? d : 0) + Math.sin(xx / 26 + s) * 0.7; xx === x ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); }
          if (no) { g.fillStyle = 'rgba(92,50,20,.4)'; g.beginPath(); g.ellipse(cx, cy, 3.4, 1.5, 0, 0, 7); g.fill(); }
          g.restore();
          g.fillStyle = 'rgba(70,36,12,.42)'; g.fillRect(x, y + h - 1, L, 1); g.fillRect(x, y, 1, h);
          g.fillStyle = 'rgba(255,240,214,.2)'; g.fillRect(x + 1, y, L - 1, 1);
        }
      }
    } else if (p.tipo === 'espinha') {   // espinha de peixe de verdade: tacos em 90° um do outro, na diagonal da sala
      const b = 11, n = 5, R = Math.SQRT1_2, cs = [p.a, p.b, p.a, p.b];
      const quinas = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [(x + y) * R, (y - x) * R]);
      const i0 = Math.floor(Math.min(...quinas.map(q => q[0])) / b) - n, i1 = Math.ceil(Math.max(...quinas.map(q => q[0])) / b) + 1;
      const j0 = Math.floor(Math.min(...quinas.map(q => q[1])) / b) - n * 2, j1 = Math.ceil(Math.max(...quinas.map(q => q[1])) / b) + 1;
      g.save(); g.rotate(Math.PI / 4);
      const taco = (i, j, deitado) => {
        const s = i * 53 + j * 97 + (deitado ? 7 : 0), w = (deitado ? n : 1) * b, h = (deitado ? 1 : n) * b, x = i * b, y = j * b;
        g.fillStyle = tomDe(cs[Math.floor(rnd(s) * 4)], (deitado ? 1.04 : 0.95) * (0.94 + rnd(s + 1) * 0.13)); g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(84,44,14,.15)'; for (let q = 0; q < 3; q++) { const o = b * (0.2 + 0.27 * q + rnd(s + q + 3) * 0.1); deitado ? g.fillRect(x, y + o, w, 0.7) : g.fillRect(x + o, y, 0.7, h); }
        g.strokeStyle = 'rgba(62,32,10,.42)'; g.lineWidth = 0.9; g.strokeRect(x, y, w, h);
      };
      const mod = (a, m) => ((a % m) + m) % m;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (mod(i - j, 2 * n) === 0) taco(i, j, true);
        if (mod(i - j, 2 * n) === 2 * n - 1) taco(i, j, false);
      }
      g.restore();
    } else if (p.tipo === 'marmore') {   // placas de 2×2 com nuvens e veios que não passam de uma placa para outra
      const escuro = parseInt(p.a.slice(1, 3), 16) < 128;
      cada(U * 2, (x, y, i, j, v) => {
        const s = i * 131 + j * 77 + 900;
        g.save(); g.beginPath(); g.rect(x, y, U * 2, U * 2); g.clip();
        g.fillStyle = tomDe(v < 0.5 ? p.a : p.b, 0.97 + v * 0.05); g.fillRect(x, y, U * 2, U * 2);
        for (let k = 0; k < 5; k++) mancha(g, x + rnd(s + k) * U * 2, y + rnd(s + k + 9) * U * 2, 22 + rnd(s + k + 20) * 34, escuro ? 'rgba(130,134,150,.16)' : 'rgba(126,132,146,.17)');
        const ang = 0.6 + rnd(s + 31) * 0.5, cv1 = escuro ? 'rgba(226,196,140,.62)' : 'rgba(120,124,136,.27)', cv2 = escuro ? 'rgba(235,232,226,.4)' : 'rgba(160,144,118,.24)';
        veioPedra(g, x - 8, y + rnd(s + 32) * U, ang, U * 2.7, cv1, 1.1, s); veioPedra(g, x + rnd(s + 33) * U, y - 8, ang + 0.35, U * 2.4, cv2, 0.7, s + 60);
        if (v > 0.45) veioPedra(g, x + U * 2, y + rnd(s + 34) * U * 1.6, ang + 2.2, U * 1.3, cv2, 0.5, s + 120);
        g.restore();
        g.fillStyle = escuro ? 'rgba(12,12,16,.7)' : 'rgba(120,114,104,.55)'; g.fillRect(x, y, U * 2, 1.2); g.fillRect(x, y, 1.2, U * 2);
        g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 1.2, y + 1.2, U * 2, 0.8);
      });
    } else if (p.id === 'cimento') {   // cimento queimado: nuvens grandes, marcas de desempenadeira e juntas de dilatação
      g.fillStyle = p.a; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      cada(U, (x, y, i, j, v) => {
        const s = i * 41 + j * 67;
        mancha(g, x + rnd(s) * U, y + rnd(s + 1) * U, 40 + v * 52, v < 0.5 ? 'rgba(74,76,80,.17)' : 'rgba(255,253,246,.22)');
        g.strokeStyle = v < 0.5 ? 'rgba(255,255,255,.11)' : 'rgba(60,62,66,.08)';
        for (let k = 0; k < 3; k++) { g.lineWidth = 1 + rnd(s + k) * 2; const a = rnd(s + k + 4) * 6.3; g.beginPath(); g.arc(x + rnd(s + k + 8) * U, y + rnd(s + k + 12) * U, 18 + k * 9, a, a + 1.3); g.stroke(); }
      });
      cada(U * 3, (x, y) => { g.fillStyle = 'rgba(58,58,60,.5)'; g.fillRect(x, y, U * 3, 1.4); g.fillRect(x, y, 1.4, U * 3); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y + 1.4, U * 3, 0.8); g.fillRect(x + 1.4, y, 0.8, U * 3); });
    } else if (p.tipo === 'ladrilho') {   // ladrilho hidráulico: flor de oito pontas, estrela no miolo e quartos de círculo nas quinas
      cada(U, (x, y, i, j, v) => {
        const cx = x + U / 2, cy = y + U / 2;
        g.save(); g.beginPath(); g.rect(x, y, U, U); g.clip();
        g.fillStyle = tomDe(p.a, 0.96 + v * 0.05); g.fillRect(x, y, U, U);
        [[0, 0], [U, 0], [0, U], [U, U]].forEach(([dx, dy]) => [[21, p.b], [17.5, p.a], [14.5, p.c], [6, p.a], [3.4, p.b]].forEach(([r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }));
        g.translate(cx, cy);
        for (let k = 0; k < 8; k++) {
          const reto = k % 2 === 0, r = reto ? 25 : 16, l = reto ? 6.2 : 4;
          g.save(); g.rotate(k * Math.PI / 4); g.fillStyle = reto ? p.b : p.c; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(r * 0.55, -l * 1.5, r, 0); g.quadraticCurveTo(r * 0.55, l * 1.5, 4, 0); g.fill();
          if (reto) { g.fillStyle = tomDe(p.b, 1.45); g.beginPath(); g.ellipse(r * 0.55, 0, 6, 1.5, 0, 0, 7); g.fill(); }
          g.restore();
        }
        [[7.4, p.a], [5.6, p.c], [2.2, p.a]].forEach(([r, c]) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); });
        g.restore();
        g.fillStyle = 'rgba(70,60,48,.32)'; g.fillRect(x, y, U, 1); g.fillRect(x, y, 1, U);
      });
    } else if (p.tipo === 'granilite') {   // v2.65: granilite polido, com lascas de pedra de três cores e juntas de latão
      g.fillStyle = p.a; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      cada(U, (x, y, i, j, v) => {
        const s = i * 73 + j * 151; mancha(g, x + rnd(s) * U, y + rnd(s + 1) * U, 34 + v * 30, v < 0.5 ? 'rgba(90,80,70,.06)' : 'rgba(255,255,255,.16)');
        for (let k = 0; k < 34; k++) {
          const px = x + rnd(s * 3 + k) * U, py = y + rnd(s * 3 + k + 60) * U, r = 1 + Math.pow(rnd(s + k + 120), 2.4) * 4.2, n = 4 + k % 3, a0 = rnd(s + k + 7) * 6.3;
          g.fillStyle = [p.b, p.c, '#8f8a83', '#ffffff'][k % 4]; g.globalAlpha = 0.72; g.beginPath();
          for (let q = 0; q < n; q++) { const a = a0 + q / n * 6.283, d = r * (0.7 + rnd(s + k * 5 + q) * 0.5); q ? g.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d) : g.moveTo(px + Math.cos(a) * d, py + Math.sin(a) * d); }
          g.fill(); g.globalAlpha = 1;
        }
      });
      cada(U * 2, (x, y) => { g.fillStyle = '#b8965a'; g.fillRect(x, y, U * 2, 1.4); g.fillRect(x, y, 1.4, U * 2); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(x, y + 1.4, U * 2, 0.6); });
    } else if (p.tipo === 'hexagonal') {   // v2.65: placas sextavadas com três tons e florzinha de peças escuras
      const R = 15, lx = R * Math.sqrt(3), ly = R * 1.5;
      g.fillStyle = tomDe(p.a, 0.72); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let j = Math.floor(y0 / ly) - 1; j * ly < y1 + R; j++) for (let i = Math.floor(x0 / lx) - 1; i * lx < x1 + lx; i++) {
        const cx = i * lx + (Math.abs(j) % 2) * lx / 2, cy = j * ly, s = i * 41 + j * 89, q = ((i % 3) + 3) % 3, l = ((j % 4) + 4) % 4, flor = l % 2 === 0 && q === (l === 0 ? 0 : 1);
        g.fillStyle = tomDe(flor ? p.b : p.a, 0.95 + rnd(s) * 0.08); g.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; k ? g.lineTo(cx + Math.cos(a) * (R - 0.9), cy + Math.sin(a) * (R - 0.9)) : g.moveTo(cx + Math.cos(a) * (R - 0.9), cy + Math.sin(a) * (R - 0.9)); }
        g.fill(); mancha(g, cx - 3, cy - 4, 9, flor ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.3)');
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx - lx / 2 + 1.6, cy - R / 2 + 0.6); g.lineTo(cx, cy - R + 1.7); g.lineTo(cx + lx / 2 - 1.6, cy - R / 2 + 0.6); g.stroke();
      }
    } else if (p.tipo === 'demolicao') {   // v2.65: tábuas largas de demolição: tons misturados, frestas, nós e furos de prego
      const h = 21, L = 190;
      for (let r = Math.floor(y0 / h); r * h < y1; r++) {
        const des = rnd(r * 23 + 5) * L;
        for (let k = Math.floor((x0 - des) / L); k * L + des < x1; k++) {
          const s = r * 61 + k * 37, x = k * L + des, y = r * h;
          g.save(); g.beginPath(); g.rect(x, y, L, h); g.clip();
          g.fillStyle = tomDe([p.a, p.b, p.c, p.a][Math.floor(rnd(s) * 4)], 0.88 + rnd(s + 1) * 0.24); g.fillRect(x, y, L, h);
          for (let q = 0; q < 9; q++) { g.strokeStyle = q % 3 ? 'rgba(52,30,14,.2)' : 'rgba(255,232,200,.16)'; g.lineWidth = 0.6 + rnd(s + q) * 0.8; const yy = y + 1.5 + q * 2.2; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + L * 0.3, yy + (rnd(s + q + 9) - 0.5) * 5, x + L * 0.6, yy + (rnd(s + q + 19) - 0.5) * 5, x + L, yy); g.stroke(); }
          if (rnd(s + 4) < 0.5) { const nx = x + 20 + rnd(s + 5) * (L - 40), ny = y + 5 + rnd(s + 6) * 11; g.fillStyle = 'rgba(48,26,12,.55)'; g.beginPath(); g.ellipse(nx, ny, 4, 2.4, 0.2, 0, 7); g.fill(); g.strokeStyle = 'rgba(48,26,12,.3)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(nx, ny, 7.5, 4.2, 0.2, 0, 7); g.stroke(); }
          [5, L - 5].forEach(a => [4.5, h - 5].forEach(b => { g.fillStyle = 'rgba(30,20,14,.65)'; g.beginPath(); g.arc(x + a, y + b, 0.95, 0, 7); g.fill(); }));
          g.restore();
          g.fillStyle = 'rgba(34,18,8,.62)'; g.fillRect(x, y + h - 1.5, L, 1.5); g.fillRect(x, y, 1.5, h); g.fillStyle = 'rgba(255,234,204,.2)'; g.fillRect(x + 1.5, y, L, 0.9);
        }
      }
    } else if (p.tipo === 'carpete') {   // placas de carpete: fibra em sentidos alternados e fios de outro tom
      cada(U, (x, y, i, j, v) => {
        const vert = (i + j) % 2 !== 0, s = i * 61 + j * 43;
        g.fillStyle = tomDe(vert ? p.a : p.b, 0.97 + v * 0.06); g.fillRect(x, y, U, U);
        for (let k = 0; k < 90; k++) { const a = rnd(s * 3 + k) * U, b = rnd(s * 3 + k + 200) * U, l = 5 + rnd(k + s) * 9; g.fillStyle = k % 3 ? 'rgba(20,26,40,.1)' : 'rgba(214,226,250,.06)'; vert ? g.fillRect(x + a, y + b, 1.3, Math.min(l, U - b)) : g.fillRect(x + a, y + b, Math.min(l, U - a), 1.3); }
        g.fillStyle = 'rgba(12,16,28,.26)'; g.fillRect(x, y, U, 1); g.fillRect(x, y, 1, U);
      });
    } else if (p.tipo === 'lajota') {   // lajotas de barro com quinas arredondadas, borda queimada e rejunte cor de areia
      g.fillStyle = '#cbb08c'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      cada(U / 2, (x, y, i, j, v) => {
        const m = U / 2, s = i * 23 + j * 59;
        const q = (d, r) => { g.beginPath(); g.moveTo(x + d + r, y + d); g.arcTo(x + m - d, y + d, x + m - d, y + m - d, r); g.arcTo(x + m - d, y + m - d, x + d, y + m - d, r); g.arcTo(x + d, y + m - d, x + d, y + d, r); g.arcTo(x + d, y + d, x + m - d, y + d, r); g.fill(); };
        g.fillStyle = tomDe(p.b, 0.8 + v * 0.12); q(1, 3);
        g.fillStyle = tomDe(v < 0.5 ? p.a : p.b, 0.9 + rnd(s + 1) * 0.22); q(2, 2.6);
        mancha(g, x + m * (0.3 + rnd(s + 2) * 0.4), y + m * (0.3 + rnd(s + 3) * 0.4), 9 + v * 5, v < 0.35 ? 'rgba(92,40,20,.22)' : 'rgba(255,208,164,.24)');
        g.fillStyle = 'rgba(255,226,196,.3)'; g.fillRect(x + 4, y + 2.4, m - 8, 0.9);
      });
    } else {   // porcelanato e xadrez: placas com nuvem de pedra, bisel claro e rejunte
      const xad = p.id !== 'porcelanato';
      cada(U, (x, y, i, j, v) => {
        const cor = (i + j) % 2 ? p.a : p.b, esc = parseInt(cor.slice(1, 3), 16) < 128, s = i * 47 + j * 83 + 300;
        g.save(); g.beginPath(); g.rect(x, y, U, U); g.clip();
        g.fillStyle = tomDe(xad ? cor : p.a, 0.96 + v * 0.05); g.fillRect(x, y, U, U);
        for (let k = 0; k < 3; k++) mancha(g, x + rnd(s + k) * U, y + rnd(s + k + 5) * U, 14 + rnd(s + k + 9) * 20, esc ? 'rgba(190,190,210,.12)' : 'rgba(150,140,124,.17)');
        veioPedra(g, x - 4, y + rnd(s + 12) * U, 0.5 + rnd(s + 13) * 0.7, U * 1.4, esc ? 'rgba(232,228,224,.22)' : 'rgba(136,126,112,.26)', 0.7, s);
        g.restore();
        g.fillStyle = xad ? 'rgba(28,24,30,.36)' : 'rgba(116,108,96,.62)'; g.fillRect(x, y, U, 1.3); g.fillRect(x, y, 1.3, U);
        g.fillStyle = esc ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.6)'; g.fillRect(x + 1.3, y + 1.3, U - 1.3, 1); g.fillRect(x + 1.3, y + 1.3, 1, U - 1.3);
        g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(x + 2, y + U - 1.2, U - 2, 1.2); g.fillRect(x + U - 1.2, y + 2, 1.2, U - 2);
      });
    }
  }
  // o sol e o clareamento da imagem "lavam" as cores claras: cada piso recebe um tom que segura o contraste
  const tomPiso = p => { if (!p) return '#ffffff'; const n = parseInt(p.a.slice(1), 16), l = (0.3 * (n >> 16 & 255) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; return p.tipo === 'ladrilho' ? '#d3cfc8' : l > 0.85 ? '#cdc9c3' : l > 0.7 ? '#cfcdca' : l < 0.3 ? '#dcdce2' : l < 0.48 ? '#dedad8' : '#e0dad4'; };
  const brilhoPiso = p => !p ? 0.8 : p.tipo === 'carpete' ? 1 : p.tipo === 'marmore' ? 0.34 : p.id === 'porcelanato' ? 0.3 : p.tipo === 'granilite' ? 0.32 : p.tipo === 'demolicao' ? 0.7 : p.tipo === 'madeira' || p.tipo === 'espinha' ? 0.55 : p.tipo === 'lajota' ? 0.75 : p.id === 'cimento' ? 0.5 : 0.42;
  const nitidez = area => (window.matchMedia('(pointer: coarse)').matches ? 1.25 : area > 260 ? 1.25 : 1.75);   // pontos por unidade do desenho
  // v2.58: piso e paredes ficam guardados entre uma montagem da sala e outra; só redesenha o que mudou
  const desenhosSala = new Map(); let montagem = 0;
  function guardado(partes, fazer) {
    const k = JSON.stringify(partes); let e = desenhosSala.get(k);
    if (!e) desenhosSala.set(k, e = { tx: compartilhar(fazer()) });
    e.uso = montagem; return e.tx;
  }
  function soltarDesenhos() { desenhosSala.forEach((e, k) => { if (e.uso < montagem) { e.tx.dispose(); desenhosSala.delete(k); } }); }
  const texChao = (ox = 0, oy = 0) => guardado(['chao', W, D, ox, oy, st.piso, rep('faxina'), st.sujeira || 0], () => desenharChao(ox, oy));
  const texParede = (comprimento, cor, lado) => guardado(['parede', comprimento, H, cor, lado, st.corParede, rep('pintura'), rep('paredes')], () => desenharParede(comprimento, cor, lado));
  function desenharChao(ox, oy) {
    const nit = nitidez(W * D), c = novaTela(Math.round(W * PX * nit), Math.round(D * PX * nit)), g = c.getContext('2d'); g.scale(nit, nit);
    const novo = CLARO && st.piso && st.piso.tipo === 'madeira' ? { ...st.piso, a: '#c98a4f', b: '#bb7e45' } : st.piso;
    if (!novo) for (let gx = 0; gx < W; gx++) for (let gy = 0; gy < D; gy++) {
      const x0 = gx * PX, y0 = gy * PX;
      {
        let cor = (gx + gy) % 2 ? '#cdb791' : '#c0a982';
        if (rnd(gx * 13 + gy * 7) < 0.3) cor = '#a08a66';
        g.fillStyle = cor; g.fillRect(x0, y0, PX, PX);
        g.strokeStyle = 'rgba(70,50,30,.35)'; g.lineWidth = 2; g.strokeRect(x0 + 1, y0 + 1, PX - 2, PX - 2);
        if (rnd(gx * 5 + gy * 17) < 0.25) {
          g.strokeStyle = 'rgba(50,35,20,.55)'; g.lineWidth = 1.5; g.beginPath();
          g.moveTo(x0 + 12, y0 + 20); g.lineTo(x0 + 30, y0 + 30); g.lineTo(x0 + 50, y0 + 26); g.stroke();
        }
      }
    }
    if (novo) { g.save(); g.translate(-ox * PX, -oy * PX); pintarPiso(g, novo, ox, oy); g.restore(); }
    else ruido(g, W * PX, D * PX, W * D * 90, 'rgba(0,0,0,.05)', 1.5);
    if (!rep('faxina')) {
      for (let i = 0; i < 12; i++) mancha(g, (0.6 + rnd(i * 3 + 1) * (W - 1.2)) * PX, (0.6 + rnd(i * 3 + 2) * (D - 1.2)) * PX, (0.3 + rnd(i * 3 + 3) * 0.6) * PX, 'rgba(90,70,40,.35)');
      for (let i = 0; i < 9; i++) {   // papéis espalhados
        const x = (0.8 + rnd(i * 7 + 40) * (W - 1.6)) * PX, y = (1.5 + rnd(i * 7 + 41) * (D - 2.2)) * PX;
        g.save(); g.translate(x, y); g.rotate(rnd(i) * 3);
        g.fillStyle = '#f2ecdf'; g.fillRect(-8, -6, 16, 12); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(-8, -6, 16, 12);
        g.restore();
      }
    }
    if (st.sujeira) {   // sujeira do dia a dia: manchas de pegadas e papéis (some com a faxina)
      const k = st.sujeira;
      for (let i = 0; i < k * 5; i++) mancha(g, (0.5 + rnd(i * 5 + 300) * (W - 1)) * PX, (0.5 + rnd(i * 5 + 301) * (D - 1)) * PX, (0.2 + rnd(i * 5 + 302) * 0.4) * PX, `rgba(100,78,45,${0.12 + k * 0.05})`);
      for (let i = 0; i < k * 2; i++) {
        const x = (0.8 + rnd(i * 7 + 500) * (W - 1.6)) * PX, y = (1.2 + rnd(i * 7 + 501) * (D - 2)) * PX;
        g.save(); g.translate(x, y); g.rotate(rnd(i + 90) * 3);
        g.fillStyle = i % 3 ? "#f2ecdf" : "#e9d9b8"; g.fillRect(-7, -5, 14, 10); g.strokeStyle = "rgba(0,0,0,.22)"; g.strokeRect(-7, -5, 14, 10);
        g.restore();
      }
    }
    return textura(c);
  }
  // Parede: u em unidades ao longo da parede (0 = canto do fundo), z = altura
  function desenharParede(comprimento, cor, lado) {
    const nit = nitidez(comprimento * H * 2), c0 = novaTela(Math.round(comprimento * PX * nit), Math.round(H * PX * nit)), g = c0.getContext('2d'); g.scale(nit, nit);
    const c = { width: comprimento * PX, height: H * PX };   // medidas do desenho (a tela tem mais pontos)
    const U = u => u * PX, Z = z => (H - z) * PX;
    g.fillStyle = cor; g.fillRect(0, 0, c.width, c.height);
    if (!rep('pintura')) {   // papel de parede velho listrado
      for (let u = 0; u < comprimento; u += 0.5) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(U(u), 0, 6, c.height); }
      for (let u = 0.25; u < comprimento; u += 0.5) for (let z = 0.3; z < H; z += 0.5) {
        g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(U(u), Z(z), 4, 0, 7); g.fill();
      }
    }
    // v1.32 · Pack Estilo: desenhos por cima da cor (tijolinho, boiserie, listrado)
    const padrao = rep('pintura') && st.corParede && st.corParede.padrao;
    if (padrao === 'tijolo') {
      // v2.58: tijolo menor e queimado de verdade: cada um com tom próprio, borda clara em cima e sombra embaixo
      const alt = 0.125 * PX, larg = 0.33 * PX, esc = parseInt(cor.slice(1, 3), 16) < 110;
      g.fillStyle = esc ? '#a79f94' : '#cbb9a2'; g.fillRect(0, 0, c.width, c.height);   // argamassa
      for (let row = 0, y = c.height; y > 0; row++, y -= alt) for (let k = -1; k * larg < c.width; k++) {
        const x = k * larg + (row % 2) * larg / 2, s = row * 37 + k * 11 + (lado === 'dir' ? 0 : 999), t = rnd(s), bx = x + 0.9, by = y - alt + 0.9, bw = larg - 1.8, bh = alt - 1.8;
        g.fillStyle = tomDe(cor, t < 0.12 ? 0.72 : t > 0.9 ? 1.18 : 0.88 + rnd(s + 1) * 0.2); g.fillRect(bx, by, bw, bh);
        g.fillStyle = 'rgba(255,226,196,.2)'; g.fillRect(bx, by, bw, 0.8); g.fillStyle = 'rgba(40,16,8,.24)'; g.fillRect(bx, by + bh - 1, bw, 1);
        for (let q = 0; q < 3; q++) { g.fillStyle = q ? 'rgba(50,20,10,.16)' : 'rgba(255,220,190,.16)'; g.fillRect(bx + rnd(s + q + 5) * (bw - 2), by + rnd(s + q + 9) * (bh - 1), 1.6, 1); }
      }
    } else if (padrao === 'boiserie') {   // parte de baixo com molduras e um friso branco a 1 m
      const topo = Z(1.05);
      g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, topo, c.width, c.height - topo);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3;
      for (let u = 0.15; u + 0.7 < comprimento; u += 0.9) g.strokeRect(U(u), Z(0.9), 0.7 * PX, 0.6 * PX);
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1.5;
      for (let u = 0.15; u + 0.7 < comprimento; u += 0.9) g.strokeRect(U(u) + 3, Z(0.9) + 3, 0.7 * PX, 0.6 * PX);
      for (let u = 0.15; u + 0.7 < comprimento; u += 0.9) for (let z = 1.35; z < H - 0.4; z += 0.9) {   // quadros altos também
        g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2.5; g.strokeRect(U(u), Z(z + 0.75), 0.7 * PX, 0.75 * PX);
      }
      g.fillStyle = '#fbf8f2'; g.fillRect(0, topo - 5, c.width, 7);
      g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, topo + 2, c.width, 2);
    } else if (padrao === 'ripado') {   // v1.35: ripas verticais com fresta escura
      for (let u = 0, k = 0; u < comprimento; u += 0.105, k++) {   // v2.58: cada ripa com um tom e o veio da madeira
        g.fillStyle = `rgba(${rnd(k * 7) < 0.5 ? '40,20,6' : '255,226,186'},${0.05 + rnd(k * 7 + 1) * 0.1})`; g.fillRect(U(u) + 0.03 * PX, 0, 0.075 * PX, c.height);
        g.fillStyle = 'rgba(50,26,8,.13)'; for (let q = 0; q < 2; q++) g.fillRect(U(u) + (0.045 + q * 0.024 + rnd(k + q) * 0.01) * PX, 0, 0.7, c.height);
        g.fillStyle = 'rgba(40,25,10,.55)'; g.fillRect(U(u), 0, 0.03 * PX, c.height);
        g.fillStyle = 'rgba(255,240,220,.08)'; g.fillRect(U(u) + 0.03 * PX, 0, 0.015 * PX, c.height);
      }
    } else if (padrao === 'bicolor') {   // v1.35: metade de baixo colorida e um friso
      const topo = Z(1.1), base = st.corParede.base || '#4f6d8f';
      g.fillStyle = lado === 'dir' ? base : 'rgba(0,0,0,0)'; if (lado === 'dir') g.fillRect(0, topo, c.width, c.height - topo);
      if (lado !== 'dir') { g.fillStyle = base; g.fillRect(0, topo, c.width, c.height - topo); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, topo, c.width, c.height - topo); }
      g.fillStyle = '#fbf8f2'; g.fillRect(0, topo - 4, c.width, 6);
    } else if (padrao === 'azulejo') {   // v2.65: meia parede de azulejo de metrô, com brilho em cada peça e friso de acabamento
      const topo = 1.32, a = 0.12, l = 0.24, base = st.corParede.base || '#f7f5ef';
      g.fillStyle = tomDe(base, 0.8); g.fillRect(0, Z(topo), c.width, topo * PX);
      for (let z = 0, row = 0; z < topo - 0.01; z += a, row++) for (let u = -(row % 2) * l / 2; u < comprimento; u += l) {
        const s = row * 31 + Math.round(u * 50) + (lado === 'dir' ? 0 : 500), x = U(u) + 1, y = Z(z + a) + 1, w = l * PX - 2, h = a * PX - 2;
        g.fillStyle = tomDe(base, 0.95 + rnd(s) * 0.07); g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, y, w, 1.1); g.fillStyle = 'rgba(40,40,50,.13)'; g.fillRect(x, y + h - 1.1, w, 1.1);
        g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(x + w * 0.12, y + h); g.lineTo(x + w * 0.3, y); g.lineTo(x + w * 0.44, y); g.lineTo(x + w * 0.26, y + h); g.fill();
      }
      g.fillStyle = tomDe(base, 0.86); g.fillRect(0, Z(topo + 0.05), c.width, 0.05 * PX); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, Z(topo + 0.05), c.width, 1.2); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, Z(topo), c.width, 1.4);
    } else if (padrao === 'folhagem') {   // v2.65: papel de parede com ramos em dois tons da própria cor
      const tons = [tomDe(cor, 0.86), tomDe(cor, 1.1), tomDe(cor, 0.93)];
      for (let u = 0, k = 0; u < comprimento + 0.4; u += 0.42, k++) for (let z = (k % 2) * 0.35 - 0.2, q = 0; z < H; z += 0.7, q++) {
        const s = k * 17 + q * 5, vira = (k + q) % 2 ? 1 : -1, x = U(u), y = Z(z);
        g.save(); g.translate(x, y); g.rotate(vira * (0.25 + rnd(s) * 0.25)); g.strokeStyle = tons[s % 3]; g.fillStyle = tons[s % 3]; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, -18, 0, -40); g.stroke();
        for (let f = 0; f < 5; f++) [-1, 1].forEach(e => { g.save(); g.translate(2, -5 - f * 7.4); g.rotate(e * 0.95); g.beginPath(); g.ellipse(0, -6.5 + f * 0.4, 2.7 - f * 0.2, 7 - f * 0.6, 0, 0, 7); g.fill(); g.restore(); });
        g.beginPath(); g.ellipse(0, -43, 2.2, 5.5, 0, 0, 7); g.fill(); g.restore();
      }
    } else if (padrao === 'lambri') {   // v2.65: lambri de tábuas em pé até a altura da cadeira, com cantoneira
      const topo = 1.2, base = st.corParede.base || '#f4efe4';
      g.fillStyle = base; g.fillRect(0, Z(topo), c.width, topo * PX);
      for (let u = 0, k = 0; u < comprimento; u += 0.14, k++) { g.fillStyle = `rgba(60,40,20,${rnd(k * 3 + 7) * 0.05})`; g.fillRect(U(u), Z(topo), 0.14 * PX, topo * PX); g.fillStyle = 'rgba(50,34,18,.34)'; g.fillRect(U(u), Z(topo), 1.3, topo * PX); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(U(u) + 1.3, Z(topo), 1, topo * PX); }
      g.fillStyle = tomDe(base, 1.03); g.fillRect(0, Z(topo + 0.075), c.width, 0.075 * PX); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, Z(topo + 0.075), c.width, 1.3); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, Z(topo), c.width, 2);
    } else if (padrao === 'listras') {
      for (let u = 0; u < comprimento; u += 0.5) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(U(u), 0, 0.25 * PX, c.height); }
      for (let u = 0.25; u < comprimento; u += 0.5) { g.fillStyle = 'rgba(150,120,70,.18)'; g.fillRect(U(u) + 0.11 * PX, 0, 3, c.height); }
    }
    if (!rep('pintura')) ruido(g, c.width, c.height, comprimento * 400, 'rgba(0,0,0,.035)', 2);
    else if (!padrao || padrao !== 'tijolo' && padrao !== 'ripado') {   // v2.58: pintura de rolo, em nuvens largas e quase invisíveis (os pontos pretos de antes pareciam mofo)
      for (let i = 0; i < comprimento * 3; i++) mancha(g, rnd(i * 5 + 1) * c.width, rnd(i * 5 + 2) * c.height, 26 + rnd(i * 5 + 3) * 44, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,40,20,.028)');
    }
    if (rep('pintura')) {
      const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(70,44,18,.13)'); gr.addColorStop(0.16, 'rgba(70,44,18,0)'); gr.addColorStop(0.6, 'rgba(70,44,18,0)'); gr.addColorStop(1, 'rgba(70,44,18,.1)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    }
    if (!rep('paredes')) {
      const manchas = lado === 'dir' ? [[8.1, 2.9, 0.6], [4.0, 0.45, 0.5], [0.4, 3.1, 0.5]] : [[0.8, 0.5, 0.8], [6.5, 2.9, 0.5]];
      manchas.filter(m => m[0] < comprimento).forEach(([u, z, r]) => mancha(g, U(u), Z(z), r * PX, 'rgba(70,85,50,.45)'));
      g.fillStyle = '#d9cdb0';   // reboco descascado
      const casca = lado === 'dir' ? [0.6, 2.3] : [6.5, 2.8];
      if (casca[0] < comprimento) { g.beginPath(); g.ellipse(U(casca[0]), Z(casca[1]), 22, 15, 0.4, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(40,40,40,.6)'; g.lineWidth = 2;   // rachaduras
      const rach = lado === 'dir' ? [[7.6, 0.2], [7.8, 0.7], [7.5, 1.1], [7.7, 1.4], [7.55, 1.8]] : [[0.9, 3.2], [1.1, 2.8], [0.85, 2.4], [1.2, 2.0], [1.0, 1.6]];
      g.beginPath(); rach.forEach(([u, z], i) => i ? g.lineTo(U(u), Z(z)) : g.moveTo(U(u), Z(z))); g.stroke();
    }
    // rodapé
    g.fillStyle = rep('pintura') ? '#f7f4ee' : '#6e5a44'; g.fillRect(0, Z(0.2), c.width, 0.2 * PX);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, Z(0.2), c.width, 2);
    return textura(c0);
  }
  function texTexto(texto, w, h, cor, fundo, tamanho = 0.6) {
    const c = novaTela(Math.round(w * 160), Math.round(h * 160)), g = c.getContext('2d');
    if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, c.width, c.height); }
    let fs = c.height * tamanho;
    g.font = `700 ${fs}px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif`;
    const larg = g.measureText(texto).width;
    if (larg > c.width * 0.9) { fs *= c.width * 0.9 / larg; g.font = `700 ${fs}px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif`; }
    g.fillStyle = cor; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = cor; g.shadowBlur = fundo ? 0 : 10;
    g.fillText(texto, c.width / 2, c.height / 2 + fs * 0.05);
    const tx = new T3.CanvasTexture(c); tx.anisotropy = 8; tx.encoding = T3.sRGBEncoding;
    return tx;
  }
  function texTeia() {
    if (TX.teia) return TX.teia;
    const c = novaTela(128, 128), g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2;
    const raios = [0, 0.3, 0.65, 1.0, 1.35, Math.PI / 2];
    raios.forEach(a => { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 128, Math.sin(a) * 128); g.stroke(); });
    [35, 65, 95].forEach(r => { g.beginPath(); raios.forEach((a, i) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? g.quadraticCurveTo(x * 0.8, y * 0.8, x, y) : g.moveTo(x, y); }); g.stroke(); });
    TX.teia = compartilhar(new T3.CanvasTexture(c));
    return TX.teia;
  }
  function texTapete() {
    if (TX.tapete) return TX.tapete;
    const c = novaTela(256, 256), g = c.getContext('2d');
    g.fillStyle = '#c0504d'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#f0d9a8'; g.lineWidth = 6; g.strokeRect(22, 22, 212, 212);
    g.lineWidth = 2; g.strokeRect(36, 36, 184, 184);
    g.fillStyle = '#f0d9a8';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(64 + i * 32, 64 + j * 32); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); }
    ruido(g, 256, 256, 2500, 'rgba(0,0,0,.06)', 1);
    TX.tapete = compartilhar(new T3.CanvasTexture(c)); TX.tapete.encoding = T3.sRGBEncoding; TX.tapete.userData.relevo = 0.004;
    return TX.tapete;
  }
  // ---------- v2.38: janelas de verdade (vidro que reflete o céu, cortinas) e detalhes de parede ----------
  let texVidroCache = null, matVidroCache = null;
  function texVidro() {
    if (texVidroCache) return texVidroCache;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#8fc7e3'); gr.addColorStop(0.55, '#cfe9f4'); gr.addColorStop(1, '#f3fafc');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    // nuvens claras ao fundo e dois reflexos diagonais
    x.fillStyle = 'rgba(255,255,255,0.5)';
    [[30, 34, 16], [44, 30, 12], [92, 52, 14], [104, 48, 10]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); });
    x.save(); x.translate(64, 64); x.rotate(-0.6);
    x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(-40, -90, 16, 180);
    x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(-14, -90, 6, 180);
    x.restore();
    texVidroCache = new T3.CanvasTexture(c);
    if ('colorSpace' in texVidroCache) texVidroCache.colorSpace = T3.SRGBColorSpace; else texVidroCache.encoding = T3.sRGBEncoding;
    return texVidroCache;
  }
  // um só material para todo vidro de janela: de dia reflete o céu, à noite fica azul-escuro
  function matVidro() {
    if (!matVidroCache) matVidroCache = new T3.MeshBasicMaterial({ map: texVidro(), color: 0xffffff });
    return matVidroCache;
  }
  // v2.43: a mistura é em cor linear; com 0,85 o céu de dia (com nuvens) ainda aparecia à noite. Agora chega ao azul-escuro.
  const NOITE_VIDRO = new T3.Color(0x1c2a52), DIA_VIDRO = new T3.Color(0xf4f8ff);
  function atualizarVidro(ciclo) { if (matVidroCache) matVidroCache.color.copy(DIA_VIDRO).lerp(NOITE_VIDRO, Math.min(1, Math.pow(ciclo.noite, 0.7) * 1.08)); }
  // peça(b0, b1, z0, z1, cor, p0, p1, o): caixa presa na parede, de b0 a b1 ao longo dela, de p0 a p1 de profundidade
  // v2.40: pano de cortina com dobras sombreadas (tons de cinza; a cor vem do material)
  function texCortina() {
    if (TX.cortina) return TX.cortina;
    const c = novaTela(256, 32), g = c.getContext('2d');
    for (let x = 0; x < 256; x++) { const k = Math.sin(x / 256 * Math.PI * 2 * 5), luz = Math.round(205 + 50 * (0.5 + 0.5 * k) * (0.7 + 0.3 * Math.abs(k))); g.fillStyle = `rgb(${luz},${luz},${luz})`; g.fillRect(x, 0, 1, 32); }
    ruido(g, 256, 32, 500, 'rgba(0,0,0,.035)', 1);
    TX.cortina = compartilhar(new T3.CanvasTexture(c)); TX.cortina.encoding = T3.sRGBEncoding;
    return TX.cortina;
  }
  // v2.40: cortina pendurada à frente do peitoril, presa por uma faixa que franze o pano, com varão em suportes
  function cortinas(peca, b0, b1, z0, z1, cor = '#ffe6ba') {
    const madeira = '#6b5542', p0 = 0.095, p1 = 0.215, pano = { rough: 0.95, arred: false, liso: true };
    peca(b0 - 0.32, b1 + 0.32, z1 + 0.175, z1 + 0.205, madeira, 0.14, 0.17, { rough: 0.45 });                        // varão
    [b0 - 0.27, b1 + 0.24].forEach(b => peca(b, b + 0.03, z1 + 0.15, z1 + 0.19, madeira, 0, 0.155));                  // suportes
    [b0 - 0.38, b1 + 0.31].forEach(b => peca(b, b + 0.07, z1 + 0.16, z1 + 0.22, '#b8925a', 0.125, 0.185, { rough: 0.4 }));   // ponteiras
    const zt = z0 + 0.48, zTopo = z1 + 0.215, zPe = z0 - 0.3, W0 = 0.42;
    const larg = z => z >= zt ? 0.2 + 0.22 * Math.pow((z - zt) / (zTopo - zt), 0.6) : 0.2 + 0.17 * Math.pow((zt - z) / (zt - zPe), 0.7);
    [[b0 - 0.22, 1], [b1 + 0.22, -1]].forEach(([fora, dir]) => {
      const caixaPano = (w, za, zb, c, op, d0, d1) => peca(Math.min(fora, fora + dir * w), Math.max(fora, fora + dir * w), za, zb, c, d0, d1, op);
      // v2.58: pregas em relevo (antes eram listras pintadas numa tábua): cinco ondas que se apertam na faixa e abrem na barra
      const prega = (za, zb, cor2, folga, lin) => {
        const m = caixaPano(W0, za, zb, cor2, pano, p0, p1), eixoX = m.scale.x >= m.scale.z, N = 30, pos = [], idx = [];
        for (let lado = 0; lado < 2; lado++) for (let j = 0; j <= lin; j++) for (let i = 0; i <= N; i++) {
          const z = za + (zb - za) * j / lin, k = i / N, aperto = Math.min(1, Math.abs(z - zt) / 0.35), l = larg(z) / W0;
          const a = dir * (-0.5 + k * l), d = (0.17 + 0.3 * aperto) * Math.sin(k * Math.PI * 10 + 0.6) * folga + (lado ? -0.05 : 0.05);
          pos.push(eixoX ? a : d, j / lin - 0.5, eixoX ? d : a);
        }
        const T = (N + 1) * (lin + 1);
        for (let lado = 0; lado < 2; lado++) for (let j = 0; j < lin; j++) for (let i = 0; i < N; i++) {
          const a = lado * T + j * (N + 1) + i, b = a + 1, c = a + N + 1, e = c + 1, vira = (lado === 1) !== ((dir > 0) === eixoX);
          vira ? idx.push(a, b, c, b, e, c) : idx.push(a, c, b, b, c, e);
        }
        const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
        m.geometry = g; if (lin > 1 && CLARO) { m.material.emissive.set(cor2).multiplyScalar(0.16); m.receiveShadow = false; }   // pano claro: as pregas não escurecem umas às outras
      };
      prega(zPe, zTopo, cor, 1, 12);
      prega(zPe - 0.055, zPe + 0.004, '#' + new T3.Color(cor).multiplyScalar(0.84).getHexString(), 1.02, 1);   // barra
      caixaPano(0.225, zt - 0.035, zt + 0.035, '#b08a5e', { rough: 0.7 }, p0 + 0.02, p1 - 0.02);                 // faixa que abraça o pano
    });
  }
  // v2.58: a mesma janela em todas as paredes: guarnição clara, duas folhas com montante próprio, vidro, fecho de latão e peitoril com saia
  function janelaPronta(peca, b0, b1, z0, z1, limpa) {
    const mad = CLARO && limpa ? '#c07a42' : '#6d5236', esc = corDeTom(mad, 0.84), clara = limpa ? '#f4ead8' : '#c9bda4', liso = { rough: 0.5 }, bm = (b0 + b1) / 2;
    peca(b0 - 0.075, b1 + 0.075, z0 - 0.02, z1 + 0.075, clara, 0, 0.032, liso);                  // guarnição
    peca(b0 - 0.1, b1 + 0.1, z1 + 0.06, z1 + 0.105, clara, 0, 0.055, liso);                       // pingadeira
    peca(b0, b1, z0, z1, esc, 0, 0.05, liso);                                                     // marco
    if (limpa) peca(b0 + 0.05, b1 - 0.05, z0 + 0.05, z1 - 0.05, '#fff', 0.02, 0.056, { mat: matVidro(), arred: false });
    else peca(b0 + 0.05, b1 - 0.05, z0 + 0.05, z1 - 0.05, '#8a8a70', 0.02, 0.056, { emis: 0x202015, emisI: 0.4, rough: 0.15, metal: 0.1 });
    [[b0 + 0.035, bm - 0.005], [bm + 0.005, b1 - 0.035]].forEach(([a, b]) => {                    // folhas
      const e = 0.07, za = z0 + 0.035, zb = z1 - 0.035, zm = za + (zb - za) * 0.62;
      peca(a, a + e, za, zb, mad, 0.03, 0.09, liso); peca(b - e, b, za, zb, mad, 0.03, 0.09, liso);
      peca(a + e, b - e, zb - e, zb, mad, 0.03, 0.088, liso); peca(a + e, b - e, za, za + e * 1.25, mad, 0.03, 0.088, liso);
      peca(a + e, b - e, zm - 0.018, zm + 0.018, mad, 0.03, 0.078, liso);
    });
    if (limpa) { peca(bm - 0.016, bm + 0.016, (z0 + z1) / 2 - 0.07, (z0 + z1) / 2 + 0.05, '#c9a24c', 0.09, 0.1, { metal: 0.6, rough: 0.35 }); peca(bm - 0.012, bm + 0.075, (z0 + z1) / 2 - 0.012, (z0 + z1) / 2 + 0.014, '#d8b45e', 0.1, 0.122, { metal: 0.6, rough: 0.35 }); }   // fecho
    peca(b0 - 0.13, b1 + 0.13, z0 - 0.07, z0 - 0.015, CLARO ? '#f7efe0' : '#efe6d3', 0, 0.15, liso);   // peitoril
    peca(b0 - 0.075, b1 + 0.075, z0 - 0.15, z0 - 0.07, clara, 0, 0.035, liso);                    // saia do peitoril
  }
  // luz do sol no chão com o desenho da janela (as travessas fazem sombra e a borda é macia)
  function texSolJanela() {
    if (TX.solJanela) return TX.solJanela;
    const c = novaTela(128, 128), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(2.5px)'; g.fillStyle = '#fff';
    [[9, 57], [71, 119]].forEach(([a, b]) => { g.fillRect(a, 10, b - a, 38); g.fillRect(a, 55, b - a, 62); });
    TX.solJanela = compartilhar(new T3.CanvasTexture(c));
    return TX.solJanela;
  }
  // madeira de veio em pé, para folhas de porta (o veio deitado e enorme parecia compensado)
  function texMadeiraEmPe() {
    if (TX.madeiraEmPe) return TX.madeiraEmPe;
    const c = novaTela(256, 512), g = c.getContext('2d');
    g.fillStyle = '#f3ebe1'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i++) { const x = rnd(i * 3) * 256; g.strokeStyle = `rgba(96,52,20,${0.05 + rnd(i * 3 + 1) * 0.13})`; g.lineWidth = 0.6 + rnd(i * 3 + 2) * 1.6; g.beginPath(); for (let y = 0; y <= 512; y += 32) { const xx = x + Math.sin(y / 120 + i) * 4; y ? g.lineTo(xx, y) : g.moveTo(xx, y); } g.stroke(); }
    TX.madeiraEmPe = compartilhar(textura(c)); TX.madeiraEmPe.userData.relevo = 0.004;
    return TX.madeiraEmPe;
  }
  function texQuadro() {
    if (TX.quadro) return TX.quadro;
    const c = novaTela(128, 110), g = c.getContext('2d');
    g.fillStyle = '#ffe8b8'; g.fillRect(0, 0, 128, 110);
    g.fillStyle = '#ff9f1c'; g.beginPath(); g.moveTo(0, 110); g.lineTo(55, 40); g.lineTo(128, 110); g.fill();
    g.fillStyle = '#2ea8e6'; g.beginPath(); g.moveTo(40, 110); g.lineTo(88, 55); g.lineTo(128, 85); g.lineTo(128, 110); g.fill();
    g.fillStyle = '#e84a5f'; g.beginPath(); g.arc(92, 28, 13, 0, 7); g.fill();
    TX.quadro = compartilhar(new T3.CanvasTexture(c)); TX.quadro.encoding = T3.sRGBEncoding;
    return TX.quadro;
  }

  // Elementos presos nas paredes. Direita = plano y = 0; esquerda = plano x = 0
  const naDir = (g, x0, x1, z0, z1, cor, esp = 0.04, o) => caixa(g, x0, 0, z0, x1 - x0, esp, z1 - z0, cor, o);
  const naEsq = (g, y0, y1, z0, z1, cor, esp = 0.04, o) => caixa(g, 0, y0, z0, esp, y1 - y0, z1 - z0, cor, o);
  function planoParede(g, lado, a0, a1, z0, z1, mat, esp = 0.006) {
    const p = new T3.Mesh(new T3.PlaneGeometry(a1 - a0, z1 - z0), mat);
    if (lado === 'dir') p.position.set((a0 + a1) / 2, (z0 + z1) / 2, esp);
    else { p.rotation.y = Math.PI / 2; p.position.set(esp, (z0 + z1) / 2, (a0 + a1) / 2); }
    p.receiveShadow = true;
    g.add(p);
    return p;
  }

  // ---------- terreno (v1.37): espaços 4×4 encostados na sala ----------
  // Paredes genéricas em todas as bordas entre o que é seu e o que não é (menos o fundo e a esquerda da
  // sala, que continuam com porta, janelas e enfeites). Cada lado vai para o grupo do lado certo, para
  // sumir quando fica entre a câmera e a sala, como as paredes originais.
  function construirTerreno(g, cp, corRodape, semSombra) {
    // piso dos espaços
    lotesR.forEach(([lx, ly], i) => {
      caixa(g, lx, ly, -0.45, 4, 4, 0.43, CLARO ? '#c98450' : '#8a6e50', { sombra: false });
      const sw = W, sd = D; W = 4; D = 4;
      const tex = texChao(lx, ly);
      W = sw; D = sd;
      const piso = new T3.Mesh(new T3.PlaneGeometry(4, 4), new T3.MeshStandardMaterial({ roughness: brilhoPiso(st.piso), color: tomPiso(st.piso), map: tex }));   // v2.58: sem recuo de profundidade (de longe, o recuo escondia o piso atrás da base e da calçada)
      piso.rotation.x = -Math.PI / 2; piso.position.set(lx + 2, 0.001 + i * 0.0002, ly + 2); piso.material.bumpMap = tex; piso.material.bumpScale = 0.012; piso.receiveShadow = true;
      g.add(piso);
    });
    const baseSala = (x, y) => x < W && y < D;
    // bordas expostas, por lado: [linha, início, fim]
    const bordas = { dir: [], esq: [], frente: [], lado: [] };
    const X = tw(), Y = td();
    for (let x = 0; x < X; x++) for (let y = 0; y < Y; y++) {
      if (!meuR(x, y)) continue;
      if (!meuR(x, y + 1)) bordas.frente.push([y + 1, x]);
      if (!meuR(x + 1, y)) bordas.lado.push([x + 1, y]);
      if (!meuR(x, y - 1) && !(baseSala(x, y) && y === 0)) bordas.dir.push([y, x]);
      if (!meuR(x - 1, y) && !(baseSala(x, y) && x === 0)) bordas.esq.push([x, y]);
    }
    // junta quadrados vizinhos na mesma linha em trechos contínuos
    const trechos = lista => {
      const out = [];
      lista.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([l, a]) => {
        const u = out[out.length - 1];
        if (u && u[0] === l && u[2] === a) u[2] = a + 1; else out.push([l, a, a + 1]);
      });
      return out;
    };
    const grupos = {}, tocos = {};
    paredesVis.tocosExtra = {};
    for (const lado in bordas) {
      const gp = new T3.Group(), gt = new T3.Group(); g.add(gp, gt);
      grupos[lado] = gp; tocos[lado] = gt;
      paredesVis[lado].push(gp); paredesVis.tocosExtra[lado] = [gt];
      const corpo = lado === 'dir' || lado === 'frente' ? cp.dir : cp.esq;
      trechos(bordas[lado]).forEach(([l, a0, a1]) => {
        const a = a0 - ESP, n = a1 - a0 + 2 * ESP;
        // [x, y, w, d] da parede (fora do quadrado) e do rodapé (dentro)
        const caixaParede = lado === 'frente' ? [a, l, n, ESP] : lado === 'dir' ? [a, l - ESP, n, ESP]
          : lado === 'lado' ? [l, a, ESP, n] : [l - ESP, a, ESP, n];
        const rodape = lado === 'frente' ? [a0, l - 0.035, a1 - a0, 0.035] : lado === 'dir' ? [a0, l, a1 - a0, 0.035]
          : lado === 'lado' ? [l - 0.035, a0, 0.035, a1 - a0] : [l, a0, 0.035, a1 - a0];
        const [x, y, w, d] = caixaParede;
        caixa(gp, x, y, 0, w, d, H, corpo, semSombra);
        if (CLARO && lado === 'dir') caixa(gp, x, y - 0.03, H, w, d + 0.1, 0.11, '#d98b4a', { sombra: false, rough: 0.5 });   // v2.58: arremate de madeira igual ao da sala
        else if (CLARO && lado === 'esq') caixa(gp, x - 0.03, y, H, w + 0.1, d, 0.11, '#c97c3d', { sombra: false, rough: 0.5 });
        else caixa(gp, x, y, H, w, d, 0.02, '#efe6d3', semSombra);
        caixa(gp, rodape[0], rodape[1], 0, rodape[2], rodape[3], 0.18, corRodape, semSombra);
        caixa(gt, x, y, 0, w, d, 0.16, CLARO ? '#b8a585' : '#6f7d72', semSombra);
        caixa(gt, x, y, 0.16, w, d, 0.02, '#f1e9d8', semSombra);
        // v1.68: acabamento igual ao das paredes da sala: papel/pintura, moldura do teto e janelas
        const len = a1 - a0, mid = (a0 + a1) / 2;
        const tex = texParede(len, corpo, lado === 'esq' || lado === 'lado' ? 'esq' : 'dir');
        const pm = new T3.MeshStandardMaterial({ map: tex, roughness: 0.92 }); pm.bumpMap = tex; pm.bumpScale = 0.006;
        const pl = new T3.Mesh(new T3.PlaneGeometry(len, H), pm); pl.receiveShadow = true;
        if (lado === 'dir') pl.position.set(mid, H / 2, l + 0.006);
        else if (lado === 'frente') { pl.rotation.y = Math.PI; pl.position.set(mid, H / 2, l - 0.006); }
        else if (lado === 'esq') { pl.rotation.y = Math.PI / 2; pl.position.set(l + 0.006, H / 2, mid); }
        else { pl.rotation.y = -Math.PI / 2; pl.position.set(l - 0.006, H / 2, mid); }
        gp.add(pl);
        // peça presa na face de dentro da parede: [início, fim] ao longo dela, alturas z0..z1, saliência esp
        const naFace = (b0, b1, z0, z1, cor, esp, o) => lado === 'dir' ? caixa(gp, b0, l, z0, b1 - b0, esp, z1 - z0, cor, o)
          : lado === 'frente' ? caixa(gp, b0, l - esp, z0, b1 - b0, esp, z1 - z0, cor, o)
          : lado === 'esq' ? caixa(gp, l, b0, z0, esp, b1 - b0, z1 - z0, cor, o) : caixa(gp, l - esp, b0, z0, esp, b1 - b0, z1 - z0, cor, o);
        // mesma ideia, com profundidade p0..p1 a partir da face (para cortina e vidro)
        const pecaFace = (b0, b1, z0, z1, cor, p0, p1, o) => lado === 'dir' ? caixa(gp, b0, l + p0, z0, b1 - b0, p1 - p0, z1 - z0, cor, o)
          : lado === 'frente' ? caixa(gp, b0, l - p1, z0, b1 - b0, p1 - p0, z1 - z0, cor, o)
          : lado === 'esq' ? caixa(gp, l + p0, b0, z0, p1 - p0, b1 - b0, z1 - z0, cor, o) : caixa(gp, l - p1, b0, z0, p1 - p0, b1 - b0, z1 - z0, cor, o);
        naFace(a0, a1, H - 0.1, H, '#f6f1e6', 0.045, semSombra);   // moldura do teto
        for (let b = a0 + 0.9; b + 1.8 <= a1 - 0.7; b += 3.2) {
          janelaPronta(pecaFace, b, b + 1.8, 1.3, 2.75, true); cortinas(pecaFace, b, b + 1.8, 1.3, 2.75);
        }
      });
      fundir(gp); fundir(gt);
    }
    // tocos do fundo e da esquerda da sala (as paredes originais)
    const toco = (lado, partes) => {
      const gt = new T3.Group(); g.add(gt); paredesVis.tocos[lado] = gt;
      partes.forEach(([x, y, w, d]) => { caixa(gt, x, y, 0, w, d, 0.16, CLARO ? '#b8a585' : '#6f7d72', semSombra); caixa(gt, x, y, 0.16, w, d, 0.02, '#f1e9d8', semSombra); });
      fundir(gt);
    };
    const py = Number.isInteger(st.porta) ? st.porta : 5;
    toco('dir', [[-ESP, -ESP, W + ESP, ESP]]);
    toco('esq', [[-ESP, 0, ESP, py - 0.5], ...(D > py + 0.9 ? [[-ESP, py + 0.9, ESP, D - py - 0.9]] : [])]);
  }

  // v2.51: recado escrito a lápis na parede, escondido atrás do papel velho
  function texRecado98() {
    if (TX.recado98) return TX.recado98;
    const c = novaTela(512, 340), g = c.getContext('2d');
    g.translate(256, 170); g.rotate(-0.05); g.fillStyle = '#3b3f4e'; g.strokeStyle = '#3b3f4e'; g.textAlign = 'center';
    g.font = '700 62px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('Não vendam', 0, -62); g.fillText('a sala.', 0, 12);
    g.font = '700 50px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('Eu volto. 1998', 0, 98);
    g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-170, 120); g.quadraticCurveTo(0, 134, 175, 114); g.stroke();
    TX.recado98 = compartilhar(new T3.CanvasTexture(c)); TX.recado98.encoding = T3.sRGBEncoding; TX.recado98.anisotropy = 4;
    return TX.recado98;
  }

  // ---------- estrutura da sala ----------
  function construirSala(g) {
    salaViva = [];
    let cp = st.corParede || { dir: '#b9c7b9', esq: '#97ad9f' };
    if (CLARO && cp.id === 'gelo') cp = { ...cp, dir: '#f2dfbd', esq: '#e3cda6' };   // creme quentinho
    const madeiraClara = CLARO ? '#d98b4a' : null;
    // base e piso
    caixa(g, -ESP, -ESP, -0.45, W + 2 * ESP, D + 2 * ESP, 0.45, CLARO ? '#c98450' : '#8a6e50', { sombra: false });
    // cada parede num grupo próprio: a câmera gira 360° e esconde as que ficam entre ela e a sala
    const gD = new T3.Group(), gE = new T3.Group(); g.add(gD, gE);
    paredesVis = { dir: [gD], esq: [gE], frente: [], lado: [], tocos: {} };
    const piso = new T3.Mesh(new T3.PlaneGeometry(W, D), new T3.MeshStandardMaterial({
      roughness: brilhoPiso(st.piso), color: tomPiso(st.piso),
    }));
    piso.material.map = texChao(); piso.material.bumpMap = piso.material.map; piso.material.bumpScale = 0.012;
    piso.rotation.x = -Math.PI / 2; piso.position.set(W / 2, 0.001, D / 2); piso.receiveShadow = true;
    g.add(piso);
    // paredes (corpo + superfície interna texturizada)
    caixa(gD, -ESP, -ESP, 0, W + ESP, ESP, H, CLARO ? '#eadcc2' : '#7d8b80', { sombra: false });
    // v2.23: vão de verdade na porta (era uma chapa marrom, e quem entrava atravessava ela)
    const pv0 = (Number.isInteger(st.porta) ? st.porta : 5) - 0.5, pv1 = Math.min(D, pv0 + 1.4), corE = CLARO ? '#dccdb0' : '#6a7a6f';
    caixa(gE, -ESP, 0, 0, ESP, pv0, H, corE, { sombra: false }); caixa(gE, -ESP, pv0, 2.45, ESP, pv1 - pv0, H - 2.45, corE, { sombra: false });
    if (D > pv1) caixa(gE, -ESP, pv1, 0, ESP, D - pv1, H, corE, { sombra: false });
    if (CLARO) { caixa(gD, -ESP - 0.03, -ESP - 0.03, H, W + ESP + 0.03, ESP + 0.1, 0.11, madeiraClara, { sombra: false, rough: 0.5 }); caixa(gE, -ESP - 0.03, 0.07, H, ESP + 0.1, D - 0.07, 0.11, '#c97c3d', { sombra: false, rough: 0.5 }); } else {
    caixa(gD, -ESP, -ESP, H, W + ESP, ESP, 0.02, '#efe6d3', { sombra: false });
    caixa(gE, -ESP, 0, H, ESP, D, 0.02, '#e4dac4', { sombra: false }); }
    const temRelevo = rep('pintura') && st.corParede && /tijolo|ripado|boiserie|azulejo|lambri/.test(st.corParede.padrao || '');
    const paredeMat = (tex, luz = 0) => { const m = new T3.MeshStandardMaterial({ map: tex, roughness: 0.92 }); if (temRelevo || !rep('pintura')) { m.bumpMap = tex; m.bumpScale = 0.006; } if (luz) { m.emissive.set(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = luz; paredeClara.push(m); } return m; };
    paredeClara = [];
    planoParede(gD, 'dir', 0, W, 0, H, paredeMat(texParede(W, cp.dir, 'dir'), 0.13));
    const pe = planoParede(gE, 'esq', 0, D, 0, H, paredeMat(texParede(D, cp.esq, 'esq')));
    {   // recorta o vão na superfície da parede, mantendo a textura no lugar
      const f = new T3.Shape(), a = D / 2 - pv1, b = D / 2 - pv0, y0 = -H / 2, y1 = 2.45 - H / 2;
      [[-D / 2, y0], [a, y0], [a, y1], [b, y1], [b, y0], [D / 2, y0], [D / 2, H / 2], [-D / 2, H / 2]].forEach(([x, y], i) => (i ? f.lineTo(x, y) : f.moveTo(x, y)));
      const geo = new T3.ShapeGeometry(f), p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / D + 0.5, p.getY(i) / H + 0.5);
      pe.geometry.dispose(); pe.geometry = geo;
    }
    pe.material.map.wrapS = T3.RepeatWrapping; pe.material.map.repeat.x = -1;   // a parede esquerda é vista "de trás"
    // oclusão de ambiente: cantos e encontro parede/chão ficam mais escuros, como numa sala real
    const ao = texAO();
    const faixa = (x, y, z, w, h, rx, ry, rz, forca = 0.32, pai = g) => {
      const p = new T3.Mesh(GEO.plano, new T3.MeshBasicMaterial({ color: CLARO ? 0x5a3a1a : 0x000000, alphaMap: ao, transparent: true, opacity: CLARO ? forca * 0.45 : forca, depthWrite: false }));
      p.rotation.set(rx, ry, rz); p.scale.set(w, h, 1); p.position.set(x, z, y); p.renderOrder = 1;
      pai.add(p);
    };
    faixa(W / 2, 0.35, 0.004, W, 0.7, -Math.PI / 2, 0, 0, 0.32, gD);             // chão junto à parede direita
    faixa(0.35, D / 2, 0.004, D, 0.7, -Math.PI / 2, 0, Math.PI / 2, 0.32, gE);   // chão junto à parede esquerda
    faixa(W / 2, 0.009, 0.3, W, 0.6, 0, 0, Math.PI, 0.22, gD);                   // pé da parede direita
    faixa(0.009, pv0 / 2, 0.3, pv0, 0.6, 0, Math.PI / 2, Math.PI, 0.22, gE);    // pé da parede esquerda, dos dois lados da porta
    if (D > pv1) faixa(0.009, (pv1 + D) / 2, 0.3, D - pv1, 0.6, 0, Math.PI / 2, Math.PI, 0.22, gE);
    faixa(0.3, 0.01, H / 2, H, 0.6, 0, 0, Math.PI / 2, 0.22, gD);                // canto vertical (lado direito)
    faixa(0.01, 0.3, H / 2, H, 0.6, 0, Math.PI / 2, -Math.PI / 2, 0.22, gE);    // canto vertical (lado esquerdo)
    // rodapé e moldura do teto em relevo (a porta fica entre y 4,5 e 5,9 da parede esquerda)
    const corRodape = rep('pintura') ? '#f3efe6' : '#6e5a44', semSombra = { sombra: false };
    caixa(gD, 0, 0, 0, W, 0.035, 0.18, corRodape, { sombra: false, emis: rep('pintura') ? 0x2c2a26 : 0 });   // a parede do fundo fica de costas para o sol
    const py = Number.isInteger(st.porta) ? st.porta : 5, p0 = py - 0.5, p1 = py + 0.9;   // trecho da porta na parede
    caixa(gE, 0, 0, 0, 0.035, p0, 0.18, corRodape, semSombra);
    if (D > p1) caixa(gE, 0, p1, 0, 0.035, D - p1, 0.18, corRodape, semSombra);
    caixa(gD, 0, 0, H - 0.1, W, 0.045, 0.1, '#f6f1e6', semSombra);
    caixa(gE, 0, 0, H - 0.1, 0.045, D, 0.1, '#f6f1e6', semSombra);
    if (rep('pintura')) {   // v2.65: rodapé com filete e sanca em dois degraus
      const fil = '#e2d9c8', fD = new T3.Group(), fE = new T3.Group(); gD.add(fD); gE.add(fE);
      caixa(fD, 0, 0, 0.18, W, 0.022, 0.026, '#fbf8f1', semSombra); caixa(fE, 0, 0, 0.18, 0.022, p0 - 0.1, 0.026, '#fbf8f1', semSombra); if (D > p1 + 0.1) caixa(fE, 0, p1 + 0.1, 0.18, 0.022, D - p1 - 0.1, 0.026, '#fbf8f1', semSombra);
      caixa(fD, 0, 0, 0.012, W, 0.05, 0.022, fil, semSombra); caixa(fE, 0, 0, 0.012, 0.05, p0 - 0.1, 0.022, fil, semSombra); if (D > p1 + 0.1) caixa(fE, 0, p1 + 0.1, 0.012, 0.05, D - p1 - 0.1, 0.022, fil, semSombra);
      caixa(fD, 0, 0, H - 0.05, W, 0.085, 0.05, '#fbf8f1', semSombra); caixa(fE, 0, 0, H - 0.05, 0.085, D, 0.05, '#fbf8f1', semSombra);
      caixa(fD, 0, 0, H - 0.145, W, 0.022, 0.02, fil, semSombra); caixa(fE, 0, 0, H - 0.145, 0.022, D, 0.02, fil, semSombra); fundir(fD); fundir(fE);
    }

    // janelas
    // v2.38: o que já ocupa cada parede (para os detalhes novos não ficarem em cima de janela, porta ou quadro)
    const ocupado = { dir: [], esq: [] }, ocupa = (lado, a0, a1, z0, z1) => ocupado[lado].push([a0, a1, z0, z1]);
    const pecaDir = (b0, b1, z0, z1, cor, p0, p1, o) => caixa(gD, b0, p0, z0, b1 - b0, p1 - p0, z1 - z0, cor, o);
    const pecaEsq = (b0, b1, z0, z1, cor, p0, p1, o) => caixa(gE, p0, b0, z0, p1 - p0, b1 - b0, z1 - z0, cor, o);
    const janela = (x0, x1, z0, z1, limpa) => {
      janelaPronta(pecaDir, x0, x1, z0, z1, limpa);
      if (limpa) { cortinas(pecaDir, x0, x1, z0, z1); ocupa('dir', x0 - 0.24, x1 + 0.24, z0 - 0.38, z1 + 0.15); ocupa('dir', x0 - 0.38, x1 + 0.38, z1 + 0.14, z1 + 0.25); }
      else ocupa('dir', x0 - 0.1, x1 + 0.1, z0 - 0.15, z1 + 0.1);
    };
    if (rep('janelas')) janela(1.5, 3.3, 1.4, 2.75, true);
    else {
      naDir(gD, 1.5, 3.3, 1.4, 2.75, '#6d5236', 0.06);
      naDir(gD, 1.6, 3.2, 1.5, 2.65, '#34434a', 0.07, { rough: 0.3 });
      [[2.07, 0.3], [2.07, -0.3]].forEach(([zc, ang]) => {   // tábuas pregadas
        const tab = caixa(gD, 0, 0, 0, 2.1, 0.05, 0.22, '#a37c50', { map: texMadeira() });
        tab.position.set(2.4, zc, 0.12); tab.rotation.z = ang;
      });
    }
    janela(5, 7.2, 1.3, 2.75, rep('janelas'));
    if (W >= 12) janela(9.4, 11.4, 1.3, 2.75, true);
    if (W >= 15) janela(12.6, 14.4, 1.3, 2.75, true);
    for (let a = 15.8; a + 1.8 <= W - 0.4; a += 3.2) janela(a, a + 1.8, 1.3, 2.75, true);
    // janelas da parede esquerda (salas fundas): vidro, travessas e cortina, se a porta não estiver colada
    const janelaEsq = (y0, y1) => {
      const z0 = 1.3, z1 = 2.75; janelaPronta(pecaEsq, y0, y1, z0, z1, true);
      const pp = Number.isInteger(st.porta) ? st.porta : 5;
      if (y0 - 0.42 > pp + 0.95 || y1 + 0.42 < pp - 0.55) { cortinas(pecaEsq, y0, y1, z0, z1); ocupa('esq', y0 - 0.24, y1 + 0.24, z0 - 0.36, z1 + 0.15); ocupa('esq', y0 - 0.38, y1 + 0.38, z1 + 0.14, z1 + 0.25); }
      else ocupa('esq', y0 - 0.1, y1 + 0.1, z0 - 0.1, z1 + 0.1);
    };
    if (D >= 9) janelaEsq(7.2, 8.6);
    if (D >= 12) janelaEsq(10.2, 11.6);

    // feixe de luz da janela (no chão e "volume" no ar)
    const fx = (rep('janelas') ? 0.3 : 0.16) * (CLARO ? 0.45 : 1);
    const quad = (pts, op) => {
      const geo = new T3.BufferGeometry();
      geo.setAttribute('position', new T3.Float32BufferAttribute(pts.flatMap(p => [p[0], p[2], p[1]]), 3));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      geo.setAttribute('uv', new T3.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
      const m = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: 0xfff1c8, alphaMap: texSolJanela(), transparent: true, opacity: op, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending }));
      gD.add(m); salaViva.push(ciclo => { m.material.opacity = op * (1 - ciclo.noite * 0.9) * (1 + ciclo.dourado * 0.7); m.material.color.setRGB(1, 0.94 - ciclo.dourado * 0.16, 0.78 - ciclo.dourado * 0.3); });
    };
    quad([[5.1, 0.1, 0.01], [7.1, 0.1, 0.01], [7.9, 2.6, 0.01], [5.9, 2.6, 0.01]], fx * 0.8);
    quad([[5.1, 0.08, 2.6], [7.1, 0.08, 2.6], [7.9, 2.6, 0.02], [5.9, 2.6, 0.02]], fx * 0.25);
    if (rep('janelas')) quad([[1.6, 0.1, 0.01], [3.2, 0.1, 0.01], [4.0, 2.7, 0.01], [2.4, 2.7, 0.01]], fx * 0.6);
    if (rep('janelas')) [[9.4, 11.4, 12], [12.6, 14.4, 15]].forEach(([a, b, minimo]) => { if (W >= minimo) quad([[a + 0.1, 0.1, 0.01], [b - 0.1, 0.1, 0.01], [Math.min(W - 0.1, b + 0.7), 2.6, 0.01], [a + 0.9, 2.6, 0.01]], fx * 0.65); });   // v2.65

    // paredes estragadas: pôster rasgado / reformadas: quadro. Se a porta mudou para cima deles, vão para depois dela
    const gDeco = new T3.Group(); gE.add(gDeco);
    if (p0 < 3.1 && p1 > 0.9) gDeco.position.z = p1 + 0.4 - 1.0;
    if (!rep('paredes')) {
      naEsq(gDeco, 1.8, 2.9, 1.3, 2.4, '#e6d3a3', 0.02);
      naEsq(gDeco, 1.95, 2.75, 1.75, 2.3, '#c86b4a', 0.025, { opac: 0.6 });
      const ponta = naEsq(gDeco, 2.5, 2.9, 2.25, 2.6, '#c4ae7c', 0.03);
      ponta.rotation.x = 0.4;
    } else if (rep('pintura') && !st.mapa) {
      naEsq(gDeco, 1.7, 3.0, 1.4, 2.5, '#2d2a3e', 0.05);
      planoParede(gDeco, 'esq', 1.8, 2.9, 1.5, 2.4, new T3.MeshStandardMaterial({ map: texQuadro(), roughness: 0.6 }), 0.056);
    }
    if (st.mapa > 0) construirMapa(gDeco, st.mapa);
    // v2.43: conquistas de carreira num quadro só (antes era uma fileira de placas iguais, que parecia defeito).
    // Medalhas com fita em grade: bronze nos níveis 1-5, prata 6-10, ouro 11-15 e azul-cristal dali em diante;
    // cada 5º nível ganha uma estrela no lugar da medalha. Pula o letreiro em cima da porta.
    let carreira = null;
    {
      const n = st.medalhas || 0, pula = st.letreiro ? [py - 0.8, py + 1.2] : null;
      if (n) {
        const lin = n <= 8 ? 1 : n <= 26 ? 2 : 3, col = Math.ceil(n / lin), passo = 0.17, pz = 0.15;
        const larg = col * passo + 0.14, alt = lin * pz + 0.1, zT = 3.08, zB = zT - alt;   // embaixo fica o quadro/pôster (até 2,6 m)
        let y0 = 0.75;
        if (pula && y0 + larg > pula[0] && y0 < pula[1]) y0 = pula[1];
        if (y0 + larg > D - 0.3) y0 = Math.max(0.3, D - 0.3 - larg);
        carreira = [y0, y0 + larg, zB, zT];
        naEsq(gE, y0, y0 + larg, zB, zT, '#5b3f27', 0.045);                                      // moldura
        naEsq(gE, y0 + 0.04, y0 + larg - 0.04, zB + 0.04, zT - 0.04, '#24415f', 0.055, { rough: 0.9 });   // feltro
        const tier = i => i < 5 ? ['#c98a4b', '#b23a3a'] : i < 10 ? ['#d7dbe2', '#2f5fae'] : i < 15 ? ['#f0c24a', '#c2302f'] : ['#9fe3f2', '#6a3fb0'];
        for (let i = 0; i < n; i++) {
          const c = i % col, r = Math.floor(i / col), [metal, fita] = tier(i);
          const yc = y0 + 0.07 + passo * (c + 0.5), zc = zT - 0.05 - pz * r - 0.085;
          naEsq(gE, yc - 0.022, yc + 0.022, zc + 0.025, zc + 0.075, fita, 0.062, { sombra: false });   // fita
          if ((i + 1) % 5 === 0) {
            naEsq(gE, yc - 0.045, yc + 0.045, zc - 0.045, zc + 0.045, metal, 0.07, { metal: 0.7, rough: 0.3, sombra: false });
            esfera(gE, 0.075, yc, zc, 0.028, '#fff3c4', { metal: 0.6, rough: 0.25 });
          } else esfera(gE, 0.06, yc, zc, 0.04, metal, { metal: 0.75, rough: 0.3 });
        }
      }
    }

    // porta (abre quando um cliente chega perto). Na reforma dá para clicar nela e mudar de lugar.
    const gPorta = new T3.Group(); gPorta.userData.id = 'porta'; gE.add(gPorta);
    // batente em volta do vão, com soleira; quem chega aparece do lado de fora e atravessa
    const corBat = '#5b3f27', profB = ESP + 0.075;   // v2.40: batente até a folha (não sobra fresta para ver o lado de fora)
    caixa(gPorta, -ESP, p0, 0, profB, 0.1, 2.45, corBat, { arred: false }); caixa(gPorta, -ESP, p1 - 0.1, 0, profB, 0.1, 2.45, corBat, { arred: false });
    caixa(gPorta, -ESP, p0, 2.35, profB, p1 - p0, 0.1, corBat, { arred: false }); caixa(gPorta, -ESP, p0 + 0.1, 0, profB, p1 - p0 - 0.2, 0.012, '#8a6440', { sombra: false });
    // v2.40: guarnição em volta do vão, por cima do rodapé
    const corGu = rep('pintura') ? '#f1ebe0' : '#6b4a2e';
    caixa(gPorta, 0, p0 - 0.1, 0, 0.04, 0.1, 2.55, corGu, { rough: 0.5 }); caixa(gPorta, 0, p1, 0, 0.04, 0.1, 2.55, corGu, { rough: 0.5 });
    caixa(gPorta, 0, p0 - 0.1, 2.45, 0.04, p1 - p0 + 0.2, 0.1, corGu, { rough: 0.5 });
    porta = new T3.Group(); porta.position.set(-ESP, 0, py - 0.4);   // v2.53: na face de fora da parede e abrindo para a calçada (antes varria quem entrava e o móvel ao lado)
    gPorta.add(porta);
    const corPorta = rep('pintura') ? '#a0714a' : '#83603f';
    caixa(porta, 0, 0, 0, 0.05, 1.2, 2.35, corPorta, { map: texMadeiraEmPe(), arred: false });   // v2.40: sem a malha arredondada (as emendas da textura apareciam)
    // v2.38: visor de vidro em cima (dá para ver o movimento), almofada embaixo, maçaneta de alavanca, chapa e mola aérea
    const metalP = { metal: 0.8, rough: 0.28 }, bat2 = '#6b4a2e';
    caixa(porta, -0.012, 0.3, 1.35, 0.074, 0.6, 0.78, '#fff', { mat: matVidro(), arred: false });
    caixa(porta, -0.02, 0.25, 1.3, 0.09, 0.7, 0.05, bat2); caixa(porta, -0.02, 0.25, 2.13, 0.09, 0.7, 0.05, bat2);
    caixa(porta, -0.02, 0.25, 1.35, 0.09, 0.05, 0.78, bat2); caixa(porta, -0.02, 0.9, 1.35, 0.09, 0.05, 0.78, bat2);
    [1, -1].forEach(s => {   // v2.58: duas almofadas em relevo, com rebaixo e miolo saltado
      const cM = corDeTom(corPorta, 0.78), cA = corDeTom(corPorta, 1.08), X = (d, e) => s > 0 ? 0.05 + d : -d - e;
      [[0.2, 0.36], [0.64, 0.36]].forEach(([y, w]) => { caixa(porta, X(0, 0.004), y, 0.34, 0.004, w, 0.82, cM, { arred: false }); caixa(porta, X(0.003, 0.014), y + 0.045, 0.385, 0.014, w - 0.09, 0.73, cA, { map: texMadeiraEmPe() }); });
      caixa(porta, X(0, 0.008), 0.3, 1.71, 0.024, 0.6, 0.035, bat2); caixa(porta, X(0, 0.008), 0.583, 1.35, 0.024, 0.035, 0.78, bat2);   // travessas do visor
    });
    [0.25, 1.15, 2.05].forEach(z => caixa(porta, 0.045, -0.012, z, 0.022, 0.03, 0.13, '#b9904c', metalP));   // dobradiças
    [0.05, -0.02].forEach(x => {   // dos dois lados da folha
      const s = x > 0 ? 1 : -1, X = (d, e) => s > 0 ? 0.05 + d : -d - e;   // v2.58: puxador de barra em latão, com fechadura
      caixa(porta, X(0, 0.014), 1.045, 0.92, 0.014, 0.085, 0.56, '#a87f3f', metalP);
      [0.98, 1.38].forEach(z => caixa(porta, X(0.01, 0.055), 1.072, z, 0.055, 0.03, 0.03, '#c79c52', metalP));
      cilindro(porta, s > 0 ? 0.118 : -0.068, 1.087, 0.94, 0.018, 0.5, '#d9b264', metalP);
      caixa(porta, x, 0.06, 0.04, 0.01, 1.08, 0.2, '#b8bec7', { metal: 0.7, rough: 0.35 });
    });
    caixa(porta, 0.05, 0.12, 2.2, 0.06, 0.32, 0.07, '#9aa1ad', metalP);   // mola aérea
    caixa(porta, 0.08, 0.36, 2.235, 0.02, 0.34, 0.025, '#7d848f', metalP);
    fundir(porta); fundir(gPorta);   // v2.60: folha e batente em poucas malhas (eram mais de 40 peças)
    // capacho: borda de borracha escura e miolo listrado, para não parecer um pedaço de piso sem reforma
    caixa(g, 0.1, py - 0.3, 0, 0.7, 1.0, 0.022, '#2f2b28', { rough: 0.95, sombra: false });
    caixa(g, 0.16, py - 0.24, 0.004, 0.58, 0.88, 0.022, '#b8874f', { map: texTecido(), rough: 1, sombra: false });
    for (let k = 0; k < 4; k++) caixa(g, 0.16 + 0.07 + k * 0.13, py - 0.24, 0.006, 0.05, 0.88, 0.022, '#8f6438', { rough: 1, sombra: false });
    pickaveis.push(gPorta);

    if (st.letreiro) {
      naEsq(gE, py - 0.75, py + 1.15, 2.58, 3.2, '#2b2d42', 0.06);
      planoParede(gE, 'esq', py - 0.7, py + 1.1, 2.62, 3.16, new T3.MeshBasicMaterial({ map: texTexto(st.letreiro, 1.8, 0.54, '#ffd27a', '#2b2d42') }), 0.062);
      naEsq(gE, py - 0.75, py + 1.15, 2.56, 2.6, '#ff9f1c', 0.07, { emis: 0xff9f1c, emisI: 0.8 });
    }
    if (st.cartaz) {
      const grupo = new T3.Group(); gD.add(grupo);
      naDir(grupo, 3.6, 4.5, 0.9, 2.06, '#ff9f1c', 0.03);   // v2.40: mais estreito, cabe entre as cortinas
      planoParede(grupo, 'dir', 3.65, 4.45, 0.95, 2.01, new T3.MeshBasicMaterial({ map: texTexto(st.cartaz, 0.8, 0.8, '#fff', '#ff9f1c', 0.75) }), 0.036);
      planoParede(grupo, 'dir', 3.65, 4.45, 0.95, 1.28, new T3.MeshBasicMaterial({ map: texTexto('OFERTA!', 0.8, 0.33, '#fff', '#e8890c', 0.7) }), 0.037);
      animar.push(() => { grupo.rotation.z = Math.sin(t * 2.5) * 0.006; });
    }

    // arandelas com luz de verdade (piscam até a elétrica ser refeita)
    luzesParede = [];
    const arandela = (lado, a) => {
      // v2.58: espelho e braço de latão com cúpula de vidro leitoso (antes: caixa cinza com uma bola)
      const gq = new T3.Group(), pos = lado === 'dir' ? [a, 0.16, 2.48] : [0.16, a, 2.48], lat = { metal: 0.55, rough: 0.35 };
      if (lado === 'dir') gq.position.set(a, 0, 0); else { gq.rotation.y = Math.PI / 2; gq.position.set(0, 0, a); }
      (lado === 'dir' ? gD : gE).add(gq);
      const disco = (r, y, esp, cor) => { const d = cilindro(gq, 0, 0, 0, r, esp, cor, lat); d.rotation.x = Math.PI / 2; d.position.set(0, 2.5, y + esp / 2); };
      disco(0.085, 0, 0.018, '#b48a45'); disco(0.06, 0.018, 0.014, '#d0a75c');
      const braco = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3([[0, 2.5, 0.03], [0, 2.44, 0.1], [0, 2.45, 0.17], [0, 2.52, 0.18]].map(p => new T3.Vector3(...p))), 12, 0.013, 8), material('#c1964e', lat)); braco.castShadow = true; gq.add(braco);
      cilindro(gq, 0, 0.18, 2.515, 0.042, 0.022, '#c1964e', lat);
      const bulbo = new T3.Mesh(new T3.LatheGeometry([[0.001, 0], [0.045, 0.004], [0.078, 0.05], [0.088, 0.1], [0.112, 0.17], [0.104, 0.17], [0.08, 0.1], [0.001, 0.06]].map(p => new T3.Vector2(...p)), 24), material('#fff6dc', { emis: 0xffd27a, emisI: 1, rough: 0.4 })); bulbo.position.set(0, 2.535, 0.18); gq.add(bulbo);
      fundir(gq);
      const luz = new T3.PointLight(0xffc27a, 0.5, 9, 1.6);
      luz.position.copy(V(pos[0], pos[1] + 0.2, pos[2]));
      g.add(luz);
      luzesParede.push({ luz, bulbo });
      // v2.65: clarão quente na parede (em volta da cúpula e para baixo) e no chão, que cresce quando anoitece
      const posC = [], uv = [], cl = [], ind = [];
      [[2.6, 2.3, 0.012, 2.36, false, 1], [1.0, 0.8, 0.014, 2.6, false, 0.5], [2.8, 2.2, 1.0, 0.013, true, 0.65]].forEach(([w, h, y, z, deitado, k]) => { const b = posC.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q]) => { posC.push(p * w / 2, deitado ? z : z + q * h / 2, deitado ? y - q * h / 2 : y); uv.push((p + 1) / 2, (q + 1) / 2); cl.push(k, k, k); }); ind.push(b, b + 1, b + 2, b, b + 2, b + 3); });
      const gc = new T3.BufferGeometry(); gc.setAttribute('position', new T3.Float32BufferAttribute(posC, 3)); gc.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); gc.setAttribute('color', new T3.Float32BufferAttribute(cl, 3)); gc.setIndex(ind);
      const mc = new T3.Mesh(gc, new T3.MeshBasicMaterial({ color: 0xffbf73, vertexColors: true, alphaMap: texBlob(), transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending })); mc.renderOrder = 1; mc.raycast = () => {}; gq.add(mc);
      salaViva.push(ciclo => { mc.material.opacity = 0.4 * (0.12 + ciclo.noite * 0.88) * (rep('eletrica') ? 1 : 0.4); });
    };
    arandela('dir', 4.2);
    const yArandela = 3.6 > py - 0.85 && 3.4 < py + 1.25 ? (py - 1.25 >= 0.6 ? py - 1.25 : py + 1.6) : 3.5;
    if (rep('eletrica')) arandela('esq', yArandela);   // desvia da porta e do letreiro
    if (W >= 12) arandela('dir', 8.3);
    if (W >= 16) arandela('dir', 15.1);
    detalhesParede();

    // v2.38: o que uma sala de verdade tem na parede: ar-condicionado, câmera, relógio, tomadas e interruptor
    function detalhesParede() {
      [4.2, ...(W >= 12 ? [8.3] : []), ...(W >= 16 ? [15.1] : [])].forEach(a => ocupa('dir', a - 0.14, a + 0.14, 2.4, 2.85));
      if (rep('eletrica')) ocupa('esq', yArandela - 0.14, yArandela + 0.14, 2.4, 2.85);
      if (st.cartaz) ocupa('dir', 3.55, 4.55, 0.85, 2.1);
      ocupa('esq', p0 - 0.15, p1 + 0.15, 0, st.letreiro ? 3.25 : 2.6);                         // porta (e letreiro em cima)
      const dz = gDeco.position.z; ocupa('esq', 1.0 + dz, 3.0 + dz, 1.2, 2.6);                  // quadro, pôster ou mapa
      if (carreira) ocupa('esq', carreira[0] - 0.05, carreira[1] + 0.05, carreira[2] - 0.05, carreira[3] + 0.05);   // quadro de conquistas
      paredesFixas = { dir: ocupado.dir.slice(), esq: ocupado.esq.slice() };   // v2.39: antes dos enfeites de época (que vêm e vão)
      [['dir', 4.15], ['esq', 2.2], ['dir', 8.3]].forEach(([l, a]) => ocupa(l, a - 0.3, a + 0.3, 1.55, 2.25));   // enfeites de época
      const livre = (lado, a0, a1, z0, z1) => a0 >= 0.3 && a1 <= (lado === 'dir' ? W : D) - 0.3
        && !ocupado[lado].some(([b0, b1, y0, y1]) => a0 < b1 + 0.06 && a1 > b0 - 0.06 && z0 < y1 && z1 > y0);
      const acha = (lado, larg, z0, z1, centros) => centros.find(c => livre(lado, c - larg / 2, c + larg / 2, z0, z1));
      const faixaCentros = (de, ate, passo = 0.1) => { const r = []; for (let c = de; passo > 0 ? c <= ate : c >= ate; c += passo) r.push(+c.toFixed(2)); return r; };
      // cada detalhe é montado de frente (x ao longo da parede, y saindo dela, z para cima) e depois encostado no lado certo
      const montar = (lado, a, desenho, anima) => {
        const gq = new T3.Group(); desenho(gq);
        if (lado === 'dir') gq.position.set(a, 0, 0); else { gq.rotation.y = Math.PI / 2; gq.position.set(0, 0, a); }
        if (!anima) fundir(gq);
        (lado === 'dir' ? gD : gE).add(gq);
        return gq;
      };
      const branco = '#f2f2ee', liso = { rough: 0.45 };
      // ar-condicionado split no alto da parede do fundo (ou da esquerda, se não couber)
      const larAC = 1.0;
      let ladoAC = 'dir', aAC = acha('dir', larAC + 0.1, 2.36, 2.8, [...faixaCentros(7.9, W - 0.9), ...faixaCentros(4.9, 0.9, -0.1)]);
      if (aAC == null) { ladoAC = 'esq'; aAC = acha('esq', larAC + 0.1, 2.36, 2.8, faixaCentros(D - 0.9, 0.9, -0.1)); }
      if (aAC != null && rep('eletrica')) {   // ar e câmera só depois da elétrica refeita
        ocupa(ladoAC, aAC - 0.55, aAC + 0.55, 2.36, 2.8);
        montar(ladoAC, aAC, gq => {
          caixa(gq, -larAC / 2, 0, 2.42, larAC, 0.21, 0.32, branco, { rough: 0.4 });
          caixa(gq, -larAC / 2 + 0.03, 0.17, 2.47, larAC - 0.06, 0.05, 0.03, '#e2e3df', liso);       // vinco da tampa
          caixa(gq, -larAC / 2 + 0.06, 0.12, 2.425, larAC - 0.12, 0.1, 0.05, '#c9ccd0', liso);       // saída de ar
          caixa(gq, -larAC / 2 + 0.07, 0.15, 2.432, larAC - 0.14, 0.08, 0.012, '#9aa0a6', { rough: 0.6 });   // aleta
          caixa(gq, larAC / 2 - 0.16, 0.205, 2.6, 0.08, 0.012, 0.03, '#2c3036', liso);             // visor
          esfera(gq, larAC / 2 - 0.19, 0.212, 2.615, 0.008, '#5ef08a', { emis: 0x5ef08a, emisI: 1, sombra: false });
          caixa(gq, larAC / 2 - 0.08, 0.02, 1.0, 0.05, 0.05, 1.42, '#e7e7e2', { rough: 0.6 });      // canaleta descendo
        });
      }
      // câmera de segurança no canto de cima, com luzinha vermelha piscando
      if (rep('eletrica') && livre('dir', 0.3, 0.75, 2.85, 3.3)) {
        montar('dir', 0.55, gq => {
          caixa(gq, -0.06, 0, 3.0, 0.12, 0.05, 0.12, branco, liso);
          caixa(gq, -0.02, 0.04, 3.04, 0.04, 0.12, 0.04, '#d9dad6', liso);
          // corpo inclinado para baixo, num grupo com pivô no braço (a lente e a luz vão junto)
          const cab = new T3.Group(); cab.position.set(0, 3.06, 0.14); cab.rotation.x = 0.35; gq.add(cab);
          caixa(cab, -0.07, 0, -0.06, 0.14, 0.26, 0.11, branco, { rough: 0.4 });
          caixa(cab, -0.075, 0.2, 0.04, 0.15, 0.1, 0.02, '#e4e5e1', liso);                     // pala
          const lente = cilindro(cab, 0, 0.26, -0.018, 0.034, 0.02, '#1d2127', { rough: 0.2, metal: 0.4 }); lente.rotation.x = Math.PI / 2;
          const led = esfera(cab, 0.045, 0.262, 0.025, 0.009, '#ff3b30', { emis: 0xff3b30, emisI: 1, sombra: false });
          animar.push(() => { led.material.emissiveIntensity = (t % 2) < 0.18 ? 1.6 : 0.15; });
        });
        ocupa('dir', 0.3, 0.8, 2.85, 3.3);
      }
      // relógio de parede: os ponteiros mostram a hora do expediente (8h às 18h)
      let ladoR = 'esq', aR = acha('esq', 0.62, 2.28, 3.02, [...faixaCentros(D - 1.2, 3.2, -0.1), ...faixaCentros(1.0, 3.2)]);
      if (aR == null) { ladoR = 'dir'; aR = acha('dir', 0.62, 2.28, 3.02, faixaCentros(W - 1.2, 0.8, -0.1)); }
      if (aR != null) {
        ocupa(ladoR, aR - 0.27, aR + 0.27, 2.28, 2.82);
        const ponteiros = [];
        const gRel = montar(ladoR, aR, gq => {
          const aro = cilindro(gq, 0, 0, 0, 0.23, 0.05, '#2f3238', { rough: 0.4, metal: 0.3 }); aro.rotation.x = Math.PI / 2; aro.position.set(0, 2.55, 0.03);
          const fundo = cilindro(gq, 0, 0, 0, 0.205, 0.01, '#fbf8f1', { rough: 0.6, sombra: false }); fundo.rotation.x = Math.PI / 2; fundo.position.set(0, 2.55, 0.056);
          for (let k = 0; k < 12; k++) {
            const a = k / 12 * Math.PI * 2, r = 0.17, tq = new T3.Mesh(GEO.box, material('#3a3d44', { rough: 0.5 }));
            tq.scale.set(0.012, k % 3 ? 0.025 : 0.045, 0.004); tq.position.set(Math.sin(a) * r, 2.55 + Math.cos(a) * r, 0.064); tq.rotation.z = -a; gq.add(tq);
          }
          [[0.1, 0.018, '#2b2d33'], [0.155, 0.011, '#2b2d33'], [0.165, 0.005, '#e84a5f']].forEach(([comp, larg, cor], i) => {
            const piv = new T3.Group(); piv.position.set(0, 2.55, 0.068 + i * 0.004); gq.add(piv);
            const ptr = new T3.Mesh(GEO.box, material(cor, { rough: 0.5 })); ptr.scale.set(larg, comp, 0.004); ptr.position.y = comp / 2 - 0.02; piv.add(ptr);
            ponteiros.push(piv);
          });
          const miolo = cilindro(gq, 0, 0, 0, 0.014, 0.01, '#2b2d33'); miolo.rotation.x = Math.PI / 2; miolo.position.set(0, 2.55, 0.08);
        }, true);
        gRel.userData.id = 'relogio'; pickaveis.push(gRel);   // v2.51
        salaViva.push(ciclo => {
          if (st.hora98) { ponteiros.forEach((p, i) => { p.rotation.z = t * (i + 1) * 2.6; }); return; }   // v2.51: os ponteiros andam para trás
          const horas = 8 + ciclo.h * 10, min = horas * 60;
          ponteiros[0].rotation.z = -(horas % 12) / 12 * Math.PI * 2;
          ponteiros[1].rotation.z = -(min % 60) / 60 * Math.PI * 2;
          ponteiros[2].rotation.z = -((min * 60) % 60) / 60 * Math.PI * 2;
        });
      }
      if (rep('paredes')) {   // v2.51
        // procura um trecho livre: tamanho normal na altura dos olhos, depois mais baixo, depois menor
        let ladoN = 'dir', aN = null, L98 = 1.3, z98 = 1.12;
        for ([L98, z98] of [[1.3, 1.12], [1.3, 0.35], [0.95, 1.2], [0.95, 0.35], [0.7, 0.35]]) {
          for (const [l, centros] of [['dir', faixaCentros(5.2, W - 0.8)], ['dir', faixaCentros(0.8, 5.2)], ['esq', faixaCentros(0.8, D - 0.8)]]) {
            aN = acha(l, L98, z98, z98 + L98 * 0.66, centros); if (aN != null) { ladoN = l; break; }
          }
          if (aN != null) break;
        }
        if (aN != null) {
          const m98 = L98 / 2, t98 = z98 + L98 * 0.66;
          ocupa(ladoN, aN - m98, aN + m98, z98, t98);
          const fresco = !rep('pintura'), mat = new T3.MeshBasicMaterial({ map: texRecado98(), transparent: true, opacity: fresco ? 0.9 : 0, depthWrite: false });
          const pn = planoParede(ladoN === 'dir' ? gD : gE, ladoN, aN - m98, aN + m98, z98, t98, mat, 0.008);
          pn.receiveShadow = false; pn.userData.id = 'recado98'; pickaveis.push(pn); pn.visible = fresco;
          const gp = ladoN === 'dir' ? gD : gE;
          salaViva.push(ciclo => { const o = fresco ? 0.9 : Math.max(0, ciclo.noite - 0.45) * 1.1; mat.opacity = o; pn.visible = o > 0.04 && gp.visible; });
        }
      }
      // tomadas perto do chão e interruptor ao lado da porta
      const tomada = (lado, a) => montar(lado, a, gq => {
        caixa(gq, -0.05, 0, 0.26, 0.1, 0.012, 0.13, branco, { rough: 0.4, arred: false });
        [-0.02, 0.02].forEach(dx => esfera(gq, dx, 0.013, 0.325, 0.009, '#5b5f66', { sombra: false }));
      });
      [1.0, 4.4, 8.0, 12.2, W - 1.2].filter((a, i, l) => a < W - 0.5 && l.indexOf(a) === i).forEach(a => { if (livre('dir', a - 0.08, a + 0.08, 0.2, 0.45)) tomada('dir', a); });
      [1.6, D - 1.4].forEach(a => { if (livre('esq', a - 0.08, a + 0.08, 0.2, 0.45)) tomada('esq', a); });
      const aInt = p0 - 0.25 >= 0.35 ? p0 - 0.25 : p1 + 0.25;
      montar('esq', aInt, gq => {
        caixa(gq, -0.05, 0, 1.05, 0.1, 0.012, 0.15, branco, { rough: 0.4, arred: false });
        caixa(gq, -0.02, 0.012, 1.09, 0.04, 0.012, 0.07, '#e4e4df', { rough: 0.4, arred: false });
        caixa(gq, -0.045, 0, 1.3, 0.09, 0.014, 0.12, '#f7f7f4', { rough: 0.4, arred: false });         // controle do ar
        caixa(gq, -0.03, 0.014, 1.34, 0.06, 0.004, 0.05, '#7fd3ff', { emis: 0x4fb8e8, emisI: 0.7, sombra: false });
      });
    }

    if (!rep('faxina')) {   // teias de aranha nos cantos de cima
      const mt = new T3.MeshBasicMaterial({ map: texTeia(), transparent: true, depthWrite: false, opacity: 0.8 });
      planoParede(gD, 'dir', 0, 1.2, H - 1.2, H, mt, 0.01);
      const teiaEsq = planoParede(gE, 'esq', 0, 1.2, H - 1.2, H, mt.clone(), 0.01);
      teiaEsq.scale.x = -1;   // na parede esquerda o canto fica à direita de quem olha
      const teiaFundo = planoParede(gD, 'dir', W - 1, W, H - 1, H, mt.clone(), 0.01);
      teiaFundo.scale.x = -1;
    }
    // poeira dançando na luz
    const n = rep('faxina') ? 18 : 40, pos = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) base.push([5.3 + rnd(i) * 2.4, 0.2 + rnd(i + 50) * 2.2, rnd(i + 90) * 2.4]);
    const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    const pts = new T3.Points(geo, new T3.PointsMaterial({ color: 0xfff6dc, size: 0.035, transparent: true, opacity: rep('faxina') ? 0.35 : 0.7, depthWrite: false }));
    g.add(pts);
    animar.push(() => {
      base.forEach(([x, y, z], i) => {
        pos[i * 3] = x + Math.sin(t * 0.6 + i) * 0.12;
        pos[i * 3 + 1] = 0.1 + ((z + t * 0.07) % 2.4);
        pos[i * 3 + 2] = y;
      });
      geo.attributes.position.needsUpdate = true;
    });
    // poça d'água (evento do cano)
    if (st.poca) [[1.2, 2.2, 0.55], [2.3, 1.4, 0.4], [1.0, 3.6, 0.35]].forEach(([x, y, r], i) => {
      const p = cilindro(g, x, y, 0.004, r, 0.01, '#5aaae6', { opac: 0.55, rough: 0.05, metal: 0.2, sombra: false });
      animar.push(() => { const s = r * (1 + Math.sin(t * 1.5 + i) * 0.04); p.scale.set(s, 0.01, s * 0.7); });
    });

    if (lotesR.length) { construirTerreno(g, cp, corRodape, semSombra); fundir(gD); fundir(gE); return; }
    // ---------- paredes da frente: só aparecem quando a câmera gira para o outro lado ----------
    const gF = new T3.Group(), gL = new T3.Group(); g.add(gF, gL);
    paredesVis.frente.push(gF); paredesVis.lado.push(gL);
    caixa(gF, -ESP, D, 0, W + 2 * ESP, ESP, H, CLARO ? '#e0d0b2' : '#7d8b80', semSombra);
    caixa(gF, -ESP, D, H, W + 2 * ESP, ESP, 0.02, '#efe6d3', semSombra);
    caixa(gL, W, -ESP, 0, ESP, D + ESP, H, CLARO ? '#d2c1a1' : '#6a7a6f', semSombra);
    caixa(gL, W, -ESP, H, ESP, D + ESP, 0.02, '#e4dac4', semSombra);
    const pf = new T3.Mesh(new T3.PlaneGeometry(W, H), paredeMat(texParede(W, cp.dir, 'frente')));
    pf.rotation.y = Math.PI; pf.position.set(W / 2, H / 2, D - 0.006); pf.receiveShadow = true; gF.add(pf);
    const pl = new T3.Mesh(new T3.PlaneGeometry(D, H), paredeMat(texParede(D, cp.esq, 'lado')));
    pl.rotation.y = -Math.PI / 2; pl.position.set(W - 0.006, H / 2, D / 2); pl.receiveShadow = true; gL.add(pl);
    caixa(gF, 0, D - 0.035, 0, W, 0.035, 0.18, corRodape, semSombra);
    caixa(gF, 0, D - 0.045, H - 0.1, W, 0.045, 0.1, '#f6f1e6', semSombra);
    caixa(gL, W - 0.035, 0, 0, 0.035, D, 0.18, corRodape, semSombra);
    caixa(gL, W - 0.045, 0, H - 0.1, 0.045, D, 0.1, '#f6f1e6', semSombra);
    faixa(W / 2, D - 0.35, 0.004, W, 0.7, -Math.PI / 2, 0, Math.PI, 0.32, gF);
    faixa(W - 0.35, D / 2, 0.004, D, 0.7, -Math.PI / 2, 0, -Math.PI / 2, 0.32, gL);
    // janelas das paredes da frente (eixo 'x' = parede da frente, 'y' = parede do lado)
    const janelaFrente = (pai, eixo, a0, a1) => {
      const limpa = rep('janelas'), peca = (a, b, z0, z1, cor, q0, q1, o) => eixo === 'x'
        ? caixa(pai, a, D - q1, z0, b - a, q1 - q0, z1 - z0, cor, o) : caixa(pai, W - q1, a, z0, q1 - q0, b - a, z1 - z0, cor, o);
      janelaPronta(peca, a0, a1, 1.3, 2.75, limpa); if (limpa) cortinas(peca, a0, a1, 1.3, 2.75);   // v2.58: igual às outras paredes (faltava a cortina)
    };
    for (let a = 1.5; a + 1.8 <= W - 1; a += 3.6) janelaFrente(gF, 'x', a, a + 1.8);
    if (D >= 7) janelaFrente(gL, 'y', D / 2 - 0.9, D / 2 + 0.9);

    // "tocos": quando uma parede some, fica a base dela, como numa maquete
    const toco = (lado, partes) => {
      const gt = new T3.Group(); g.add(gt); paredesVis.tocos[lado] = gt;
      partes.forEach(([x, y, w, d]) => { caixa(gt, x, y, 0, w, d, 0.16, CLARO ? '#b8a585' : '#6f7d72', semSombra); caixa(gt, x, y, 0.16, w, d, 0.02, '#f1e9d8', semSombra); });
      fundir(gt);
    };
    toco('dir', [[-ESP, -ESP, W + ESP, ESP]]);
    toco('esq', [[-ESP, 0, ESP, 4.5], ...(D > 5.9 ? [[-ESP, 5.9, ESP, D - 5.9]] : [])]);
    toco('frente', [[-ESP, D, W + 2 * ESP, ESP]]);
    toco('lado', [[W, -ESP, ESP, D + ESP]]);
    [gD, gE, gF, gL].forEach(p => fundir(p));
  }

  // mostra só as paredes que não ficam entre a câmera e a sala (as outras viram "toco")
  let paredesVis = null, paredeClara = [];
  function atualizarParedes() {
    if (!paredesVis) return;
    const dx = dirCamera.x, dy = dirCamera.z;   // direção da sala para a câmera (x e y do jogo)
    const ver = { dir: dy >= 0, esq: dx >= 0, frente: dy < 0, lado: dx < 0 };
    for (const lado in ver) {
      paredesVis[lado].forEach(o => { o.visible = ver[lado]; });
      if (paredesVis.tocos[lado]) paredesVis.tocos[lado].visible = !ver[lado];
      (paredesVis.tocosExtra && paredesVis.tocosExtra[lado] || []).forEach(o => { o.visible = !ver[lado]; });
    }
  }

  function construirMapa(g, n) {
    naEsq(g, 1.0, 2.9, 1.25, 2.45, '#8b5e34', 0.05);
    naEsq(g, 1.1, 2.8, 1.35, 2.35, '#e8f1e4', 0.055);
    naEsq(g, 1.1, 2.8, 1.82, 1.88, '#9fb2c4', 0.058);
    naEsq(g, 1.92, 1.98, 1.35, 2.35, '#9fb2c4', 0.058);
    esfera(g, 0.08, 2.0, 1.85, 0.055, '#ff9f1c');
    const pinos = [[1.45, 2.05], [2.4, 2.15], [1.6, 1.55], [2.5, 1.6]], cores = ['#e84a5f', '#2ea8e6', '#2fb36d', '#7b61ff'];
    pinos.slice(0, n).forEach(([y, z], i) => esfera(g, 0.08, y, z, 0.045, cores[i]));
  }

  // ---------- objetos originais da sala (clicáveis) ----------
  const OBJETOS = [
    { id: 'caixas', tralha: true, base: [1.5, 0.75, 2.2, 1.3, 0.5], d(g) {
      caixa(g, 0.9, 0.3, 0, 1.0, 0.9, 0.75, '#c79a5b', { flat: true });
      caixa(g, 1.35, 0.3, 0.75, 0.12, 0.9, 0.005, '#ead7aa');
      const c2 = caixa(g, 1.0, 0.4, 0.75, 0.8, 0.7, 0.55, '#b8894f'); c2.rotation.y = 0.15;
      caixa(g, 2.0, 0.35, 0, 0.75, 0.75, 0.5, '#cfa569');
      caixa(g, 2.0, 0.7, 0.5, 0.75, 0.08, 0.005, '#ead7aa');
      const ouro = { rough: 0.35 };   // v2.51: o troféu de boliche de 1998
      caixa(g, 2.27, 0.42, 0.5, 0.2, 0.2, 0.09, '#5a3a26'); cilindro(g, 2.37, 0.52, 0.59, 0.05, 0.05, '#d9a62e', ouro);
      esfera(g, 2.37, 0.52, 0.71, 0.075, '#f0c04a', { ...ouro, sz: 1.25 }); cilindro(g, 2.37, 0.52, 0.78, 0.03, 0.08, '#f0c04a', ouro); esfera(g, 2.37, 0.52, 0.88, 0.042, '#f0c04a', ouro);
    } },
    // notebook e celular ficam em cima da mesa do tio (desenhados na posição original, x 3–6 · y 2–4)
    { id: 'notebook', naMesa: true, d(g) {
      caixa(g, 3.9, 2.82, 1.02, 0.75, 0.48, 0.035, '#c8ced8', { metal: 0.5, rough: 0.35 });
      caixa(g, 3.97, 2.9, 1.056, 0.6, 0.2, 0.004, '#98a1ad');
      const tampa = new T3.Group(); tampa.position.copy(V(4.275, 2.84, 1.05)); tampa.rotation.x = -0.18; g.add(tampa);
      caixa(tampa, -0.375, -0.03, 0, 0.75, 0.04, 0.5, '#3b414c', { metal: 0.4, rough: 0.4 });
      const tela = caixa(tampa, -0.34, 0.012, 0.03, 0.68, 0.005, 0.44, '#7ccfff', { emis: 0x4fb4f0, emisI: 0.9, sombra: false });
      telaViva(tela, 'grafico');   // v1.93: notebook do tio com gráfico de vendas subindo
    } },
    { id: 'celular', naMesa: true, d(g) {
      caixa(g, 4.85, 3.0, 1.02, 0.2, 0.34, 0.03, '#1f2228', { rough: 0.3 });
      const tela = caixa(g, 4.87, 3.02, 1.051, 0.16, 0.3, 0.004, '#2c3440', { emis: 0x000000, sombra: false });
      animar.push(() => {
        const on = st.notificacao && Math.sin(t * 8) > 0;
        tela.material.color.set(st.notificacao ? (on ? '#7ef0b0' : '#3fa673') : '#2c3440');
        tela.material.emissive.set(on ? 0x3fd08a : 0x000000);
      });
    } },
    { id: 'cadeira', tralha: true, base: [4.2, 4.0, 1.0, 1.0, 0.4], d(g) {
      const p = '#4a3b30', c = '#6b5646';
      caixa(g, 3.92, 3.72, 0, 0.07, 0.07, 0.5, p); caixa(g, 4.43, 3.72, 0, 0.07, 0.07, 0.5, p); caixa(g, 3.92, 4.22, 0, 0.07, 0.07, 0.5, p);
      const assento = caixa(g, 3.88, 3.68, 0.5, 0.64, 0.62, 0.07, c, { map: texMadeira() }); assento.rotation.z = 0.06;
      caixa(g, 3.9, 4.22, 0.57, 0.6, 0.08, 0.75, c, { map: texMadeira() });
      const perna = caixa(g, 4.7, 4.65, 0, 0.5, 0.07, 0.07, p); perna.rotation.y = 0.5;   // perna quebrada no chão
    } },
    { id: 'planta', tralha: true, base: [8.25, 0.6, 0.8, 0.8, 0.45], d(g) {
      cilindro(g, 8.25, 0.6, 0, 0.25, 0.45, '#b5653a', { geo: GEO.cone });
      cilindro(g, 8.25, 0.6, 0.44, 0.2, 0.02, '#4b3826');
      [[-0.2, -0.1, 0.55, 0.5], [0.2, 0.1, 0.6, -0.4], [0.15, -0.15, 0.35, 0.8]].forEach(([dx, dy, h, a]) => {
        const galho = cilindro(g, 8.25 + dx / 2, 0.6 + dy / 2, 0.45, 0.015, h, '#7d6b3c');
        galho.rotation.z = a; galho.rotation.x = a * 0.5;
        esfera(g, 8.25 + dx * 1.3, 0.6 + dy * 1.3, 0.45 + h * 0.9, 0.06, '#8b7340', { geo: GEO.esferaLow, flat: true });
      });
    } },
    { id: 'voce', d(g) {
      delete MINI.cache.bustoFundador;   // v2.28: o busto tem o rosto do jogador
      voce = criarPessoa({ ...JOGADOR_PADRAO, ...(st.jogador || {}), corpo: 1.05, jaqueta: true });
      voce.g.position.set(vocePos.x, 0, vocePos.y); voce.g.rotation.y = vocePos.rot;
      voce.humor('feliz');
      g.add(voce.g);

    } },
    { id: 'lixeira', tralha: true, base: [7.5, 4.6, 0.8, 0.8, 0.45], d(g) {
      cilindro(g, 7.5, 4.6, 0, 0.26, 0.45, '#5d6b73', { metal: 0.5, rough: 0.45 });
      cilindro(g, 7.5, 4.6, 0.43, 0.2, 0.03, '#2d3236');
      [[7.45, 4.55, 0.48], [7.6, 4.68, 0.5], [8.05, 4.55, 0.08], [7.95, 4.85, 0.05]].forEach(([x, y, z], i) =>
        esfera(g, x, y, z, 0.08, '#f4efe4', { geo: GEO.esferaLow, flat: true, sx: 1 + rnd(i) * 0.3 }));
    } },
  ];

  // ---------- móveis comprados (coordenadas locais u, v, z; fundo em v = 0) ----------
  // v1.31: trecho de parede interna em cima da borda de trás do quadrado (linha v = 0), de u0 a u1.
  // Fica centrada na linha e passa um pouco das pontas (ESP_DIV), para duas paredes emendarem no canto.
  const ESP_DIV = 0.08;
  function paredeInterna(B, u0, u1, ponta0 = true, ponta1 = true) {
    const cor = (st.corParede || { dir: '#b9c7b9' }).dir, rodape = rep('pintura') ? '#f3efe6' : '#6e5a44', e = ESP_DIV;
    const a = u0 - (ponta0 ? e : 0), b = u1 + (ponta1 ? e : 0);
    B(a, -e, 0, b - a, 2 * e, 2.4, cor, { rough: 0.9 });
    B(a - 0.005, -e - 0.02, 2.4, b - a + 0.01, 2 * e + 0.04, 0.04, '#efe6d3');
    B(a - (ponta0 ? 0.014 : 0), -e - 0.02, 0, b - a + (ponta0 ? 0.014 : 0) + (ponta1 ? 0.014 : 0), 2 * e + 0.04, 0.14, rodape);
  }
  // o mesmo trecho na borda da esquerda (linha u = 0), de v0 a v1: o outro lado das peças em L
  function paredeInternaLado(B, v0, v1) {
    const cor = (st.corParede || { dir: '#b9c7b9' }).dir, rodape = rep('pintura') ? '#f3efe6' : '#6e5a44', e = ESP_DIV;
    B(-e, v0, 0, 2 * e, v1 - v0 + e, 2.4, cor, { rough: 0.9 });
    B(-e - 0.02, v0, 2.4, 2 * e + 0.04, v1 - v0 + e + 0.005, 0.04, '#efe6d3');
    B(-e - 0.02, v0, 0, 2 * e + 0.04, v1 - v0 + e + 0.014, 0.14, rodape);
  }
  // v2.60: molduras da divisória nas duas faces: friso à meia altura, painéis emoldurados, rodapé e sanca em degraus
  function moldurasInternas(B, a0, a1, lado = false, faces = [1, -1]) {
    const base = (st.corParede || { dir: '#b9c7b9' }).dir, claro = corDeTom(base, 1.1), fundo = corDeTom(base, 0.93), rod = rep('pintura') ? '#f3efe6' : '#6e5a44', e = ESP_DIV, op = { rough: 0.7, sombra: false, arred: false };
    faces.forEach(s => {
      const P = (a, z, la, h, esp, cor) => { const v = s > 0 ? e : -e - esp; lado ? B(v, a, z, esp, la, h, cor, op) : B(a, v, z, la, esp, h, cor, op); };
      P(a0, 0.14, a1 - a0, 0.025, 0.012, rod); P(a0, 2.34, a1 - a0, 0.06, 0.028, '#efe6d3'); P(a0, 2.3, a1 - a0, 0.04, 0.014, '#e4dac5');
      P(a0, 0.9, a1 - a0, 0.045, 0.022, claro); P(a0, 0.885, a1 - a0, 0.015, 0.012, claro);
      const n = Math.max(1, Math.round((a1 - a0) / 0.95)), q = (a1 - a0) / n;
      for (let i = 0; i < n; i++) { const x = a0 + i * q + 0.1, w = q - 0.2; if (w < 0.3) continue;
        [[0.25, 0.54], [1.05, 1.14]].forEach(([z, h]) => { P(x, z, w, h, 0.002, fundo); P(x, z, w, 0.028, 0.012, claro); P(x, z + h - 0.028, w, 0.028, 0.012, claro); P(x, z + 0.028, 0.028, h - 0.056, 0.012, claro); P(x + w - 0.028, z + 0.028, 0.028, h - 0.056, 0.012, claro); }); }
    });
  }
  // v1.35: ripado de madeira (ripas verticais sobre um miolo escuro), na borda de trás
  function ripadoInterno(B, L) {
    const e = ESP_DIV, m = { map: texMadeira(), rough: 0.6 };
    B(-e, -0.035, 0, L + 2 * e, 0.07, 2.4, '#4a3828', m);                                      // miolo
    for (let u = -e + 0.015; u < L + e - 0.06; u += 0.105) B(u, -e, 0, 0.065, 2 * e, 2.4, '#b98a5a', m);   // ripas
    B(-e - 0.005, -e - 0.01, 2.4, L + 2 * e + 0.01, 2 * e + 0.02, 0.04, '#4a3828', m);
  }
  // vidro com perfil de alumínio na borda de trás (ao longo de u) ou, com lado, na da esquerda (ao longo de v)
  function vidroInterno(B, L, lado) {
    const alu = { metal: 0.7, rough: 0.3 }, e = ESP_DIV;
    const P = (u, v, z, lu, lv, h, c, o) => lado ? B(v, u, z, lv, lu, h, c, o) : B(u, v, z, lu, lv, h, c, o);
    const ini = lado ? e : -e;   // no lado da peça em L o canto já tem o perfil da outra parte
    P(ini, -0.07, 0, L + e - ini, 0.14, 0.1, '#3d4047', alu);                     // trilho de baixo
    P(ini, -0.05, 2.3, L + e - ini, 0.1, 0.06, '#3d4047', alu);                   // trilho de cima
    for (let u = lado ? 1 : 0; u <= L; u += 1) P(u - 0.025, -0.06, 0.1, 0.05, 0.12, 2.2, '#3d4047', alu);
    P(ini + 0.03, -0.01, 0.1, L - ini - 0.06, 0.02, 2.2, '#cfe8f0', { opac: 0.22, rough: 0.05, metal: 0.1, depthWrite: false, sombra: false });
    P(ini + 0.03, -0.015, 1.05, L - ini - 0.06, 0.03, 0.22, '#f3f7f8', { opac: 0.6, rough: 0.6, sombra: false });   // faixa jateada
  }
  // ---------- v1.93: itens vivos ----------
  // Telas: um canvas pequeno por tipo de conteúdo (gráfico, código, planilha), compartilhado por todas as telas
  // daquele tipo e redesenhado 5 vezes por segundo. Custa o mesmo com 1 ou 30 computadores na sala.
  const TELAS = {}, TIPOS_TELA = ['grafico', 'codigo', 'planilha'];
  let telasT = -1;
  function desenharTela(tipo, tt) {
    const { c } = TELAS[tipo], x = c.getContext('2d'), W = c.width, H = c.height;
    if (tipo === 'grafico') {
      x.fillStyle = '#10243d'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#1d3b5e'; x.fillRect(0, 0, W, 12);
      ['#ff6b6b', '#ffd166', '#2fd37a'].forEach((c2, i) => { x.fillStyle = c2; x.fillRect(5 + i * 8, 4, 5, 5); });
      x.strokeStyle = '#26476e'; x.lineWidth = 1;
      for (let y = 26; y < H; y += 14) { x.beginPath(); x.moveTo(6, y); x.lineTo(W - 6, y); x.stroke(); }
      // barras crescendo e linha de vendas subindo, andando para a esquerda
      const desl = (tt * 6) % 12;
      for (let i = 0; i < 11; i++) {
        const bx = 8 + i * 12 - desl, h = 10 + ((i + Math.floor(tt * 0.5)) * 7 % 13) * 2 + i * 1.6;
        if (bx < 4 || bx > W - 12) continue;
        x.fillStyle = i % 3 ? '#2ea8e6' : '#7ccfff'; x.fillRect(bx, H - 6 - h, 8, h);
      }
      x.strokeStyle = '#2fd37a'; x.lineWidth = 3; x.beginPath();
      for (let px = 6; px <= W - 6; px += 4) { const py = H - 14 - (px / W) * 40 - Math.sin(px * 0.12 + tt * 1.5) * 5; px === 6 ? x.moveTo(px, py) : x.lineTo(px, py); }
      x.stroke();
      x.fillStyle = '#2fd37a'; x.beginPath(); x.arc(W - 8, H - 14 - 38 - Math.sin((W - 6) * 0.12 + tt * 1.5) * 5, 4, 0, 7); x.fill();
    } else if (tipo === 'codigo') {
      x.fillStyle = '#1b1f27'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#262b36'; x.fillRect(0, 0, 14, H);
      const CORES = ['#c792ea', '#82aaff', '#c3e88d', '#ffcb6b', '#f78c6c', '#89ddff'];
      const linha = Math.floor(tt * 2.5);
      for (let r = 0; r < 9; r++) {
        const n = linha + r, y = 4 + r * 8.5, ind = (n * 5 % 4) * 6;
        x.fillStyle = '#4a5263'; x.fillRect(3, y + 1, 7, 3);
        let px = 18 + ind;
        for (let k = 0; k < 1 + (n * 7 % 4); k++) {
          const w = 8 + (n * 13 + k * 17) % 26; if (px + w > W - 4) break;
          x.fillStyle = CORES[(n + k * 2) % CORES.length]; x.fillRect(px, y, w, 4); px += w + 4;
        }
      }
      if (Math.floor(tt * 3) % 2) { x.fillStyle = '#ffffff'; x.fillRect(20, 4 + 8 * 8.5, 3, 6); }   // cursor piscando
    } else {   // planilha
      x.fillStyle = '#f4f7f2'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#1f8f4e'; x.fillRect(0, 0, W, 11);
      x.fillStyle = '#dfe9dc'; x.fillRect(0, 11, W, 8);
      const sel = Math.floor(tt * 1.2) % 6;
      for (let r = 0; r < 7; r++) {
        const y = 21 + r * 8.5;
        if (r === sel) { x.fillStyle = '#ffe9a8'; x.fillRect(0, y - 1, W, 8); }
        for (let col = 0; col < 4; col++) {
          const w = 10 + ((r * 5 + col * 3) % 4) * 4;
          x.fillStyle = col === 3 ? (r % 3 ? '#1f8f4e' : '#d9534f') : '#6b7480'; x.fillRect(4 + col * 31, y + 1, w, 4);
        }
      }
      x.strokeStyle = '#c9d4c6'; x.lineWidth = 1;
      for (let col = 1; col < 4; col++) { x.beginPath(); x.moveTo(col * 31 + 1, 11); x.lineTo(col * 31 + 1, H); x.stroke(); }
    }
  }
  function atualizarTelas() {
    if (t - telasT < 0.2 && telasT >= 0) return;
    telasT = t;
    for (const k in TELAS) { desenharTela(k, t); TELAS[k].tex.needsUpdate = true; }
  }
  function telaViva(tela, tipo) {
    if (!TELAS[tipo]) {
      const c = novaTela(128, 80), tex = compartilhar(new T3.CanvasTexture(c));
      tex.encoding = T3.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T3.LinearFilter;
      TELAS[tipo] = { c, tex }; desenharTela(tipo, t);
    }
    const m = tela.material, tex = TELAS[tipo].tex;
    m.map = tex; m.emissiveMap = tex; m.color.set('#ffffff'); m.emissive.set(0xffffff); m.emissiveIntensity = 0.8; m.needsUpdate = true;
    animar.push(() => atualizarTelas());   // v1.96: uma função por tela (tirar um móvel não pode parar as telas dos outros)
    return tela;
  }
  const tipoTelaDe = mv => TIPOS_TELA[Math.abs(Math.round((mv && mv.x || 0) * 7 + (mv && mv.y || 0) * 3)) % 3];
  // Vapor saindo de uma xícara: duas bolinhas que sobem, crescem e somem, em ciclo
  function vaporXicara(S, u, v, z) {
    const vapor = [0, 1].map(() => S(u, v, z, 0.05, '#ffffff', { opac: 0, rough: 1, sombra: false, depthWrite: false }));
    const base = vapor.map(p => p.position.clone()), fase = Math.random();
    animar.push(() => vapor.forEach((p, i) => {
      const k = (t * 0.4 + fase + i / 2) % 1;
      p.position.set(base[i].x + Math.sin(k * 6 + i * 2) * 0.03, base[i].y + k * 0.32, base[i].z);
      p.scale.setScalar(0.035 + k * 0.06);
      p.material.opacity = Math.sin(k * Math.PI) * 0.5;
    }));
  }
  // v2.21: formas para os móveis refeitos (folha leve, xícara, funil, nó, puff em gomos)
  Object.assign(GEO, {
    folha: compartilhar(new T3.SphereGeometry(1, 6, 4)),
    esferaMed: compartilhar(new T3.SphereGeometry(1, 14, 10)),
    xicara: compartilhar(new T3.CylinderGeometry(1, 0.7, 1, 14)),
    funil: compartilhar(new T3.CylinderGeometry(1, 0.45, 1, 20)),
    estrela: (() => {   // v2.23: estrela de cinco pontas, de frente
      const f = new T3.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.44 : 1; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      return compartilhar(new T3.ExtrudeGeometry(f, { depth: 0.25, bevelEnabled: false }));
    })(),
    noEscultura: compartilhar(new T3.TorusKnotGeometry(0.21, 0.052, 110, 10, 2, 3)),
    cil12: compartilhar(new T3.CylinderGeometry(1, 1, 1, 12)),   // v2.58: potes e garrafas pequenos (metade do peso)
    puffGomos: (() => {   // almofada redonda com 10 gomos e o meio afundado pelo botão
      const g = new T3.LatheGeometry([[0, 0], [0.27, 0], [0.31, 0.04], [0.33, 0.13], [0.32, 0.23], [0.27, 0.3], [0.17, 0.335], [0.07, 0.335], [0, 0.318]].map(([r, y]) => new T3.Vector2(r, y)), 60);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.01) continue; const k = 1 - 0.055 * Math.pow(1 - Math.abs(Math.sin(Math.atan2(z, x) * 5)), 2.2); p.setX(i, x * k); p.setZ(i, z * k); if (p.getY(i) > 0.25) p.setY(i, p.getY(i) * (0.5 + k * 0.5)); }
      g.computeVertexNormals(); return compartilhar(g);
    })(),
  });
  // Tubo que passa pelos pontos [u, v, altura], podendo afinar até r1 (galho, cabo, perna, haste)
  function tubo(S, pts, r, cor, op = {}, r1 = r, n = 5 * (pts.length - 1)) {
    const curva = new T3.CatmullRomCurve3(pts.map(([u, v, z]) => new T3.Vector3(u, z, v))), lados = 7, geo = new T3.TubeGeometry(curva, n, r, lados, false);
    const p = geo.attributes.position, c = new T3.Vector3(), q = new T3.Vector3();
    if (r1 !== r) for (let i = 0; i <= n; i++) { curva.getPointAt(i / n, c); const k = 1 + (r1 / r - 1) * i / n; for (let j = 0; j <= lados; j++) { const a = i * (lados + 1) + j; q.fromBufferAttribute(p, a).sub(c).multiplyScalar(k).add(c); p.setXYZ(a, q.x, q.y, q.z); } }
    geo.computeBoundingBox(); geo.boundingBox.getCenter(c); geo.translate(-c.x, -c.y, -c.z);
    return S(c.x, c.z, c.y, 1, cor, { ...op, geo });   // centrado na própria peça, para copaBalanca saber a altura
  }
  // Vaso ou corpo torneado: perfil [raio, altura] girado no centro do quadrado
  // v2.24: figura desenhada em tela (letreiro, monitor, quadro), feita uma vez e reaproveitada: quadroVivo(...)(peça)
  function quadroVivo(nome, w, h, pinta) {
    return m => {
      if (!TX[nome]) { const c = novaTela(w, h); pinta(c.getContext('2d')); TX[nome] = compartilhar(new T3.CanvasTexture(c)); TX[nome].encoding = T3.sRGBEncoding; TX[nome].anisotropy = 4; }
      m.material.map = TX[nome]; if (m.material.emissive.getHex()) m.material.emissiveMap = TX[nome]; m.material.needsUpdate = true; return m;
    };
  }
  // várias hastes retas [u0, z0, u1, z1, v] numa geometria só
  function hastesGeo(linhas, r) {
    const pos = [], nor = [], lados = 6;
    linhas.forEach(([u0, z0, u1, z1, v]) => {
      const c = Math.hypot(u1 - u0, z1 - z0), dx = (u1 - u0) / c, dy = (z1 - z0) / c, e = r * 0.7;   // e: emenda nas quinas
      const pt = (f, i) => { const a = i / lados * Math.PI * 2, n = [-dy * Math.cos(a), dx * Math.cos(a), Math.sin(a)], b = f ? [u1 + dx * e, z1 + dy * e] : [u0 - dx * e, z0 - dy * e]; return [[b[0] + n[0] * r, b[1] + n[1] * r, v + n[2] * r], n]; };
      for (let i = 0; i < lados; i++) [pt(0, i), pt(1, i), pt(0, i + 1), pt(1, i), pt(1, i + 1), pt(0, i + 1)].reverse().forEach(([p, n]) => { pos.push(...p); nor.push(...n); });
    });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
  }
  // v2.49: caixa de papelão de quina viva, com fita, emenda das abas e etiqueta
  function papelao(B, u, v, z, w, d, h, tom = 0, etiqueta = false) {
    B(u, v, z, w, d, h, ['#c99a62', '#c08f57', '#d1a46e'][tom % 3], { rough: 0.9, quina: 0.006 });
    B(u + 0.004, v + d / 2 - 0.003, z + h, w - 0.008, 0.006, 0.0015, '#9a713f', { sombra: false });
    B(u - 0.001, v + d / 2 - 0.022, z + h - 0.06, w + 0.002, 0.044, 0.063, '#e6cfa0', { rough: 0.4, sombra: false });
    if (etiqueta) { const e = Math.min(0.13, w * 0.42); B(u + w - e - 0.03, v + d, z + h * 0.42, e, 0.003, e * 0.7, '#fbf8f1', { sombra: false }); [0.16, 0.36].forEach(k => B(u + w - e - 0.018, v + d + 0.003, z + h * 0.42 + e * k, e * 0.72, 0.001, 0.008, '#4a4f57', { sombra: false })); }
  }
  // v2.49: roupa pendurada pelo alto (y = 0), de frente para +z
  const MOLDE_ROUPA = {
    camiseta: [[0, -0.05], [0.13, 0], [0.27, -0.05], [0.5, -0.2], [0.4, -0.36], [0.29, -0.28], [0.3, -1]],
    camisa: [[0, -0.05], [0.12, 0], [0.32, -0.08], [0.46, -0.62], [0.36, -0.65], [0.29, -0.3], [0.31, -1]],
    casaco: [[0, -0.09], [0.13, 0], [0.36, -0.08], [0.5, -0.64], [0.38, -0.67], [0.32, -0.32], [0.36, -1]],
    vestido: [[0, -0.09], [0.11, 0], [0.2, -0.02], [0.24, -0.16], [0.18, -0.4], [0.44, -0.97], [0.22, -1]],
    calca: [[0.36, 0], [0.4, -0.2], [0.36, -1], [0.1, -1], [0, -0.32]],
    toalha: [[0.5, 0], [0.5, -1]],
  };
  function roupaGeo(tipo, w, h, esp = 0.022) {
    const m = MOLDE_ROUPA[tipo], f = new T3.Shape(), pts = [...m, ...m.slice().reverse().filter(([x]) => x).map(([x, y]) => [-x, y])];
    pts.forEach(([x, y], i) => i ? f.lineTo(x * w, y * h) : f.moveTo(x * w, y * h)); f.closePath();
    const g = new T3.ExtrudeGeometry(f, { depth: esp * 0.5, bevelEnabled: true, bevelSize: 0.006, bevelThickness: esp * 0.25, bevelSegments: 2 }); g.translate(0, 0, -esp * 0.25); return g;
  }
  const aroDeitado = (r, g, lados = 8, n = 40) => { const a = new T3.TorusGeometry(r, g, lados, n); a.rotateX(Math.PI / 2); return a; };
  // v2.26: camada de galhos do pinheiro: raio(f, ângulo) e altura(f, ângulo), da borda (f = 0) ao topo (f = 1), fechada por baixo
  function saiaPinheiro(raio, alt, n) {
    const fs = [0, 0.25, 0.55, 1], pos = [], idx = [];
    const ponto = (r, a, y) => pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    fs.forEach(f => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ponto(raio(f, a), a, alt(f, a)); } });
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ponto(raio(0, a), a, alt(0, a)); }   // borda repetida, para a quina de baixo ficar marcada
    ponto(0, 0, 0.1);
    for (let k = 0; k < fs.length - 1; k++) for (let i = 0; i < n; i++) { const p = k * n + i, q = k * n + (i + 1) % n; idx.push(p, p + n, q, q, p + n, q + n); }
    for (let i = 0; i < n; i++) idx.push(4 * n + i, 4 * n + (i + 1) % n, 5 * n);
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // v2.27: toalha de mesa redonda que cai até perto do chão, com pregas
  function toalhaGeo() {
    const g = new T3.LatheGeometry([[0.385, 0.04], [0.36, 0.4], [0.345, 0.7], [0.34, 0.73], [0.32, 0.74], [0, 0.74]].map(([r, y]) => new T3.Vector2(r, y)), 60), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.055 * Math.cos(Math.atan2(z, x) * 12) * Math.max(0, (0.7 - p.getY(i)) / 0.7); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals(); return g;
  }
  // almofada quadrada estufada: esfera "puxada" para os cantos
  // v2.28: contorno dos continentes (longitude, latitude), usado pelos dois globos
  const CONTINENTES = [['#6fae4f', [-165, 65, -130, 70, -95, 72, -80, 63, -60, 52, -70, 43, -81, 30, -90, 29, -97, 20, -84, 10, -95, 15, -110, 25, -123, 40, -135, 58]], ['#58a04a', [-78, 8, -60, 9, -50, 0, -35, -7, -40, -22, -55, -35, -66, -53, -74, -48, -71, -20, -81, -5]],
          ['#d8b45c', [-17, 15, -8, 34, 10, 37, 32, 31, 43, 12, 51, 11, 40, -5, 35, -22, 20, -35, 13, -18, 9, 3, -8, 5]], ['#7bb556', [-9, 38, 0, 49, 8, 57, 12, 66, 28, 71, 60, 69, 105, 76, 170, 68, 160, 58, 135, 45, 121, 31, 108, 18, 100, 6, 90, 22, 78, 8, 68, 24, 55, 25, 44, 13, 35, 32, 26, 38, 15, 42, 3, 43]],
          ['#d39a52', [114, -22, 130, -12, 143, -11, 153, -27, 146, -39, 130, -32, 116, -34]], ['#eef4f7', [-55, 60, -22, 70, -20, 81, -50, 82, -65, 76]], ['#6fae4f', [96, 4, 118, 5, 140, -4, 120, -9, 104, -6]], ['#d8b45c', [44, -14, 50, -16, 46, -25]]];
  function almofadaGeo() {
    const g = new T3.SphereGeometry(1, 28, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(z)), k = m > 0.001 ? 0.35 + 0.65 * Math.hypot(x, z) / m : 1; p.setX(i, x * k * 0.98); p.setZ(i, z * k * 0.98); }
    g.computeVertexNormals(); return g;
  }
  // folha da costela-de-adão: coração com cortes que entram até perto do meio; nasce na haste e aponta para a frente (+z)
  function folhaMonstera() {
    const f = new T3.Shape(), n = 150, cortes = [0.62, 1.02, 1.42, 1.84, 2.28];
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI + i / n * Math.PI * 2, c = Math.abs(a), corte = cortes.reduce((m, q) => Math.max(m, Math.max(0, 1 - Math.abs(c - q) / 0.085)), 0);
      const r = (0.5 + 0.12 * Math.cos(c) - 0.22 * Math.pow(c / Math.PI, 7)) * (1 - 0.62 * Math.pow(corte, 0.6)), x = Math.sin(a) * r * 0.95, y = 0.34 + Math.cos(a) * r;
      if (i) f.lineTo(x, y); else f.moveTo(x, y);
    }
    const g = new T3.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: false, curveSegments: 1 }), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.45 * y * y - 0.35 * Math.abs(x)); }   // dobra na nervura e ponta caída
    g.rotateX(Math.PI / 2); g.computeVertexNormals(); return compartilhar(g);
  }
  // v2.25: vidro de espelho: céu claro em degradê com faixas de reflexo
  const vidroEspelho = quadroVivo('vidroEspelho', 128, 256, g => {
    const d = g.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#d6ecf8'); d.addColorStop(0.55, '#b4d3e6'); d.addColorStop(0.72, '#9dbdd2'); d.addColorStop(1, '#c9b79c'); g.fillStyle = d; g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(255,255,255,.5)'; [[20, 34], [66, 12]].forEach(([x, w]) => { g.beginPath(); g.moveTo(x + 50, 0); g.lineTo(x + 50 + w, 0); g.lineTo(x - 60 + w, 256); g.lineTo(x - 60, 256); g.fill(); });
  });
  // caneluras em volta de um cilindro: n varetas em pé numa geometria só
  function hastesEmPe(r, z0, z1, n) { const g = hastesGeo([[0, z0, 0, z1, 0]], 0.012), p0 = g.attributes.position.array, n0 = g.attributes.normal.array, pos = [], nor = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; for (let i = 0; i < p0.length; i += 3) pos.push(p0[i] + x, p0[i + 1], p0[i + 2] + z); nor.push(...n0); } const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return q; }
  // v2.31: junta peças já criadas num pivô (coordenadas locais) e gira; usado em encostos, luzes e portas
  function pivo(pecas, u, z, v, rx = 0, ry = 0) {
    const g = new T3.Group(); pecas[0].parent.add(g); pecas.forEach(m => g.add(m)); g.position.set(u, z, v); g.rotation.order = 'YXZ'; g.rotation.x = rx; g.rotation.y = ry; return g;
  }
  // v2.49: pivô que não se mexe: devolve as peças já giradas ao móvel, para entrarem na fusão (menos desenhos por quadro)
  function fixo(g) { const pai = g.parent; g.updateMatrix(); [...g.children].forEach(m => { m.updateMatrix(); m.applyMatrix4(g.matrix); pai.add(m); }); pai.remove(g); }
  // v2.31: perfil (v, z) extrudado ao longo de u, de u0 até u0 + largura
  function perfilU(S, pts, u0, largura, cor, op = {}, bisel = 0.02) {
    const f = new T3.Shape(); pts.forEach(([v, z], i) => i ? f.lineTo(-v, z) : f.moveTo(-v, z)); f.closePath();
    const g = new T3.ExtrudeGeometry(f, { depth: largura - bisel * 2, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, curveSegments: 6 }); g.rotateY(Math.PI / 2);
    return S(u0 + bisel, 0, 0, 1, cor, { ...op, geo: g });
  }
  function vasoTorno(S, perfilV, cor, op = {}, fundo = 1) {
    const m = S(0.5, 0.5, 0, 1, cor, { ...op, geo: new T3.LatheGeometry(perfilV.map(([r, y]) => new T3.Vector2(r, y)), 26) }); m.scale.z = fundo; return m;
  }
  // Copa feita de folhas (ou flores) soltas em volta de um miolo; sorteio fixo, para a planta ser sempre a mesma
  function copaFolhas(S, nuvens, { miolo, cores, n, comp, larg, achata = 0.2, seed }) {
    const acaso = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) acaso();
    nuvens.forEach(([u, v, z, r]) => {
      S(u, v, z, r * 0.86, miolo, { geo: GEO.esferaLow, sz: 0.8, rough: 0.9 });
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + acaso() * 0.6, h = Math.sqrt(1 - y * y), k = r * (0.86 + acaso() * 0.16);
        const f = S(u + Math.sin(a) * h * k, v + Math.cos(a) * h * k, z + y * k * 0.82, 1, cores[Math.floor(acaso() * cores.length)], { geo: GEO.folha, rough: 0.7 });
        const e = 0.8 + acaso() * 0.45; f.scale.set(larg * e, comp * e, larg * achata * e + 0.004);
        f.rotation.order = 'YXZ'; f.rotation.set(achata > 0.5 ? acaso() * 3 : Math.acos(y) * 0.75 + 0.35, a + (acaso() - 0.5), 0);
      }
    });
  }
  // Junta peças numa malha só e faz brilhar (peças que brilham não entram na fusão normal do móvel)
  function acender(lista, cor, forca) {
    const g = new T3.Group(); lista[0].parent.add(g); lista.forEach(m => g.add(m)); fundir(g);
    g.children.forEach(m => { m.material.emissive.setHex(cor); m.material.emissiveIntensity = forca; });
  }
  // Folhagem que balança: tudo acima de zCorte vai para um grupo com pivô no vaso e vira uma malha só
  function copaBalanca(algumaPeca, zCorte, piv, amp = 0.03) {
    const pai = algumaPeca.parent, copa = new T3.Group(), centro = new T3.Vector3(0.5, piv, 0.5);
    const pecas = pai.children.filter(o => o.isMesh && o.position.y > zCorte);
    if (!pecas.length) return;
    copa.position.copy(centro); pai.add(copa);
    pecas.forEach(o => { pai.remove(o); o.position.sub(centro); copa.add(o); });
    fundir(copa);
    const seed = Math.random() * 6;
    animar.push(() => { copa.rotation.z = Math.sin(t * 1.1 + seed) * amp; copa.rotation.x = Math.sin(t * 0.8 + seed * 1.7) * amp; });
  }
  // v1.95: contorno de luz (rim light) — borda clara onde a superfície vira de lado para a câmera.
  // Separa pessoas e móveis do chão. Um uniforme compartilhado (cor × força) acompanha o dia e a noite.
  const RIM = { cor: { value: new T3.Color(0xfff1d6) }, forca: { value: 1 } };
  function comContorno(mat, forca, expo) {
    if (!mat || !mat.isMeshStandardMaterial || mat.transparent || mat.userData.rim) return;
    mat.userData.rim = true;
    mat.onBeforeCompile = sh => {
      sh.uniforms.uRimCor = RIM.cor; sh.uniforms.uRimForca = RIM.forca;
      sh.fragmentShader = 'uniform vec3 uRimCor;\nuniform float uRimForca;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimK = 1.0 - clamp(dot(normalize(normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
        // v2.65: superfície escura recebe menos contorno (cabelo preto e calça escura pareciam congelados)
        float rimL = 0.22 + 0.78 * clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 1.6, 0.0, 1.0);
        totalEmissiveRadiance += uRimCor * (rimL * uRimForca * ${forca.toFixed(3)} * pow(rimK, ${expo.toFixed(1)}));`);
    };
    mat.customProgramCacheKey = () => 'rim' + forca + expo;
  }
  // v2.22: joelho e cotovelo. O membro continua uma malha só e dobra no desenho (vértices abaixo da junta giram em
  // torno dela), sem peças a mais. A junta fica na altura y0 do membro e a dobra se espalha por 'meia' para cada lado.
  function dobrarMembro(piv, y0, meia) {
    const dobra = { value: new T3.Vector3(0, y0, meia) };
    piv.traverse(o => {
      if (!o.isMesh || o.userData.casca) return;
      o.updateMatrix();
      const geo = o.geometry.clone(); geo.userData = {}; geo.applyMatrix4(o.matrix);   // peças soltas passam para as medidas do membro
      if (!o.geometry.userData.compartilhada) o.geometry.dispose();
      geo.computeBoundingSphere(); geo.boundingSphere.radius += 0.3;
      o.geometry = geo; o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
      const mat = o.material = o.material.clone();
      comContorno(mat, 0.55, 3);
      const antes = mat.userData.rim ? mat.onBeforeCompile : null, chave = mat.userData.rim ? mat.customProgramCacheKey() : 'liso';
      mat.onBeforeCompile = sh => {
        if (antes) antes(sh);
        sh.uniforms.uDobra = dobra;
        sh.vertexShader = 'uniform vec3 uDobra;\n' + sh.vertexShader
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            float dbA = uDobra.x * (1.0 - smoothstep(uDobra.y - uDobra.z, uDobra.y + uDobra.z, position.y)), dbC = cos(dbA), dbS = sin(dbA);
            objectNormal = vec3(objectNormal.x, dbC * objectNormal.y - dbS * objectNormal.z, dbS * objectNormal.y + dbC * objectNormal.z);`)
          .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x, uDobra.y + dbC * (position.y - uDobra.y) - dbS * position.z, dbS * (position.y - uDobra.y) + dbC * position.z);`);
      };
      mat.customProgramCacheKey = () => 'dobra' + chave;
    });
    return dobra.value;   // .x é o ângulo da junta
  }
  const contornarLuz = (obj, forca, expo) => obj.traverse(o => { if (o.isMesh) comContorno(o.material, forca, expo); });
  const MADEIRA = '#d9b382';
  const DESENHOS = {
    // a estante velha do tio (já vem na sala; dá para mover, não para vender)
    estanteVelha({ B }) {
      const c = '#7b5a3c', m = { map: texMadeira() };
      B(0.4, 0.05, 0, 0.08, 0.55, 2.0, c, m); B(1.52, 0.05, 0, 0.08, 0.55, 2.0, c, m);       // laterais
      [0, 0.65, 1.3, 1.94].forEach(z => B(0.48, 0.05, z, 1.04, 0.55, 0.06, '#8d6a48', m));   // prateleiras
      B(1.28, 0.12, 0.71, 0.12, 0.32, 0.36, '#a23b3b');
      B(1.14, 0.12, 0.71, 0.1, 0.32, 0.3, '#3b6aa2');
      if (!rep('tralhas')) B(0.8, 0.15, 0.06, 0.3, 0.3, 0.32, '#8c9aa6', { metal: 0.4, rough: 0.4 });   // lata de tinta seca
      // v1.84: acabamento
      B(0.44, 0.05, 0, 1.12, 0.03, 2.0, '#6a4c31', m);                                   // fundo
      B(0.36, 0.02, 2.0, 1.28, 0.62, 0.07, '#6a4c31', m);                                 // coroa
      [['#d9a13b', 0.5, 0.36], ['#2f8f43', 0.62, 0.3], ['#7b61ff', 0.72, 0.4]].forEach(([c, u, h]) => B(u, 0.12, 1.36, 0.09, 0.32, h, c, { rough: 0.7 }));
      B(1.1, 0.1, 1.36, 0.36, 0.4, 0.22, '#c9a36b', { rough: 0.9, quina: 0.008 });                     // caixa de papelão
      B(1.1, 0.49, 1.4, 0.36, 0.012, 0.04, '#a8844f', { sombra: false });
    },
    // a mesa velha do tio (já vem na sala; dá para mover, não para vender)
    mesaTio({ B, C, mv }) {
      if (mv.estilo === 'executiva') {   // v1.33: trocada por uma mesa nova (o tampo fica na mesma altura do antigo)
        const nogueira = '#4a3122', mad = { map: texMadeira(), rough: 0.35 }, metal = { metal: 0.75, rough: 0.28 };
        B(0.25, 0.25, 0.94, 2.3, 1.3, 0.08, nogueira, mad);                          // tampo, topo em 1,02
        B(0.24, 0.24, 0.915, 2.32, 1.32, 0.03, '#c9a24a', metal);                    // filete dourado
        B(0.34, 0.36, 0, 0.07, 1.08, 0.915, '#2b2d31', metal);                       // painel lateral esquerdo
        B(0.41, 0.36, 0.2, 1.3, 0.05, 0.7, nogueira, mad);                           // painel de fundo
        B(1.72, 0.36, 0, 0.72, 1.12, 0.915, '#5a3c29', mad);                          // gaveteiro
        [0.12, 0.42, 0.7].forEach(z => {
          B(1.75, 1.47, z, 0.66, 0.02, 0.24, '#6b4a33', mad);                        // frentes das gavetas
          B(1.98, 1.49, z + 0.1, 0.2, 0.025, 0.03, '#c9a24a', metal);                // puxadores
        });
        B(0.5, 0.45, 1.02, 0.5, 0.35, 0.012, '#2a2c33', { rough: 0.8 });             // descanso de couro
        C(2.25, 0.5, 1.02, 0.07, 0.24, '#2b2d31', metal);                             // luminária de mesa: base
        C(2.25, 0.5, 1.26, 0.11, 0.1, '#c9a24a', { geo: GEO.cone, ...metal });
        return;
      }
      const c = '#8a6440', m = { map: texMadeira() };
      [[0.45, 0.45], [2.25, 0.45], [0.45, 1.25], [2.25, 1.25]].forEach(([u, v]) => B(u, v, 0, 0.1, 0.1, 0.92, c, m));
      B(0.45, 0.5, 0.35, 1.9, 0.05, 0.57, '#76532f', m);
      B(0.35, 0.35, 0.92, 2.1, 1.1, 0.1, '#9b7148', m);
      // v1.84: acabamento
      B(0.33, 0.33, 0.9, 2.14, 1.14, 0.03, '#6b4a2c', m);                                 // friso escuro sob o tampo
      B(0.55, 1.24, 0.7, 0.9, 0.06, 0.2, '#87603b', m);                                   // gaveta
      B(0.6, 1.3, 0.74, 0.8, 0.012, 0.12, '#9b7148', m);
      C(1.0, 1.32, 0.8, 0.025, 0.03, '#c9a24a', { metal: 0.6, rough: 0.35, deitadoV: true });   // puxador de latão
      [[0.55, 0.75], [0.58, 0.72]].forEach(([u, v], i) => { const p = B(u, v, 1.02 + i * 0.012, 0.42, 0.3, 0.012, i ? '#fffaf0' : '#efe3c8', { rough: 0.9 }); p.rotation.y = i * 0.12; });   // papelada
      C(1.75, 0.62, 1.02, 0.06, 0.13, '#3b6aa2', { rough: 0.5 });                         // caneca com lápis
      [['#f2c14e', -0.02], ['#e84a5f', 0.02]].forEach(([c, d]) => B(1.74 + d, 0.6, 1.12, 0.015, 0.015, 0.1, c));
      C(2.15, 0.6, 1.02, 0.09, 0.03, '#3a3d44', { metal: 0.5, rough: 0.4 });              // luminária antiga: base, haste e cúpula
      const haste = C(2.15, 0.6, 1.05, 0.015, 0.32, '#3a3d44', { metal: 0.5, rough: 0.4 }); haste.rotation.z = 0.25;
      C(2.07, 0.6, 1.32, 0.12, 0.12, '#2f6b4f', { geo: GEO.cone, rough: 0.5 });
    },
    mesa({ B, C, S, L }) {
      const MC = '#3d4047', metal = { metal: 0.6, rough: 0.35 };
      // pés em "U" de metal nas duas pontas, com travessa
      [0.1, L - 0.16].forEach(u => {
        B(u, 0.12, 0, 0.06, 0.06, 0.73, MC, metal); B(u, 0.82, 0, 0.06, 0.06, 0.73, MC, metal);
        B(u, 0.12, 0, 0.06, 0.76, 0.035, MC, metal);
      });
      B(0.16, 0.14, 0.5, L - 0.32, 0.035, 0.18, MC, metal);
      // tampo de madeira com borda
      B(0.03, 0.07, 0.73, L - 0.06, 0.86, 0.055, MADEIRA, { map: texMadeira() });
      // gaveteiro suspenso com puxadores
      B(L - 0.62, 0.2, 0.3, 0.42, 0.58, 0.43, '#ece7dd', { rough: 0.5 });
      [0.34, 0.53].forEach(z => {
        B(L - 0.6, 0.77, z, 0.38, 0.02, 0.17, '#f6f2ea', { rough: 0.45 });
        B(L - 0.46, 0.785, z + 0.11, 0.1, 0.02, 0.022, '#8a8f98', metal);
      });
      // em cima: caderno aberto, caneca, porta-lápis
      B(0.3, 0.3, 0.785, 0.34, 0.25, 0.018, '#ffffff', { rough: 0.8 });
      B(0.46, 0.3, 0.80, 0.012, 0.25, 0.004, '#c9ced6');
      C(L - 0.42, 0.3, 0.785, 0.045, 0.1, '#e84a5f', { rough: 0.35 }); S(L - 0.37, 0.3, 0.835, 0.022, '#e84a5f');
      C(0.8, 0.22, 0.785, 0.035, 0.11, '#3b7dd8', { rough: 0.4 });
      [['#f2c14e', -0.01], ['#2fb36d', 0.012]].forEach(([c, d]) => B(0.795 + d, 0.215, 0.89, 0.012, 0.012, 0.07, c));
      // v1.84: tábuas do tampo e borda escura
      for (let k = 1; k < 4; k++) B(0.03, 0.07 + k * 0.215, 0.784, L - 0.06, 0.006, 0.002, '#b88d5c', { sombra: false });
      B(0.02, 0.06, 0.72, L - 0.04, 0.88, 0.016, '#a87d4f', { map: texMadeira() });
      C(0.2, 0.75, 0.785, 0.05, 0.07, '#f2e6d0', { rough: 0.6 }); S(0.2, 0.75, 0.87, 0.045, '#4bb459', { rough: 0.6 });   // suculenta
    },
    cadeira({ B, C, S }) {   // v2.58: cadeira de escritório com assento de borda curva, encosto que acompanha as costas, braços acolchoados e rodízios duplos
      const preto = { metal: 0.4, rough: 0.4 }, plast = { rough: 0.55 }, cor = CLARO ? '#33508a' : '#2e6fd8', est = { map: texTecido(), rough: 0.9 };
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 + 0.3, cx = Math.cos(a), cz = Math.sin(a);
        tubo(S, [[0.5 + cx * 0.03, 0.5 + cz * 0.03, 0.115], [0.5 + cx * 0.16, 0.5 + cz * 0.16, 0.095], [0.5 + cx * 0.285, 0.5 + cz * 0.285, 0.072]], 0.026, '#2b2d31', preto, 0.017, 4);
        [-0.02, 0.02].forEach(d => { const r = C(0.5 + cx * 0.285 - cz * d, 0.5 + cz * 0.285 + cx * d, 0.034, 0.034, 0.022, '#17191d', plast); r.position.y = 0.034; r.rotation.set(Math.PI / 2, 0, a, 'XYZ'); });
      }
      C(0.5, 0.5, 0.07, 0.052, 0.07, '#2b2d31', preto); C(0.5, 0.5, 0.13, 0.034, 0.13, '#25272c', plast); C(0.5, 0.5, 0.24, 0.02, 0.14, '#b7bdc7', { metal: 0.7, rough: 0.25 });
      B(0.36, 0.34, 0.37, 0.28, 0.34, 0.045, '#25272c', plast);                                                          // mecanismo
      tubo(S, [[0.64, 0.48, 0.39], [0.76, 0.46, 0.385], [0.79, 0.46, 0.37]], 0.009, '#2b2d31', preto, 0.012, 5);          // alavanca
      perfilU(S, [[0.21, 0.435], [0.74, 0.415], [0.755, 0.43], [0.2, 0.45]], 0.215, 0.57, '#25272c', plast, 0.012);       // casco do assento
      perfilU(S, [[0.215, 0.445], [0.72, 0.44], [0.745, 0.475], [0.72, 0.505], [0.55, 0.498], [0.3, 0.505], [0.21, 0.488], [0.185, 0.462]], 0.215, 0.57, cor, est, 0.028);
      tubo(S, [[0.5, 0.6, 0.39], [0.5, 0.79, 0.4], [0.5, 0.845, 0.52], [0.5, 0.84, 0.78]], 0.03, '#25272c', plast, 0.022, 10);   // haste do encosto
      perfilU(S, [[0.745, 0.6], [0.715, 0.7], [0.72, 0.8], [0.755, 0.97], [0.79, 1.12], [0.82, 1.135], [0.825, 1.1], [0.79, 0.95], [0.765, 0.8], [0.765, 0.68], [0.785, 0.6]], 0.245, 0.51, cor, est, 0.026);
      perfilU(S, [[0.79, 0.62], [0.775, 0.72], [0.785, 0.85], [0.83, 1.08], [0.848, 1.07], [0.808, 0.85], [0.8, 0.72], [0.812, 0.62]], 0.275, 0.45, '#25272c', plast, 0.01);   // casca de trás
      [0.185, 0.815].forEach(u => {
        const d = u < 0.5 ? 1 : -1; tubo(S, [[u + d * 0.09, 0.52, 0.4], [u + d * 0.01, 0.53, 0.42], [u, 0.54, 0.52], [u, 0.53, 0.63]], 0.019, '#25272c', plast, 0.019, 8);
        B(u - 0.038, 0.35, 0.63, 0.076, 0.3, 0.036, '#2f3238', { rough: 0.8, quina: 0.017 });
      });
    },
    estacao(f) {
      const { B, C, L } = f;
      DESENHOS.mesa(f);
      // monitor de borda fina, com pé e base
      B(L / 2 - 0.12, 0.18, 0.785, 0.24, 0.16, 0.02, '#2a2c31', { metal: 0.5, rough: 0.3 });
      B(L / 2 - 0.04, 0.2, 0.8, 0.08, 0.05, 0.28, '#3a3d44', { metal: 0.6, rough: 0.3 });
      B(L / 2 - 0.44, 0.22, 0.98, 0.88, 0.045, 0.52, '#1d1f24', { rough: 0.25 });
      const tela = B(L / 2 - 0.41, 0.267, 1.0, 0.82, 0.004, 0.47, '#7ccfff', { emis: 0x3a9de0, emisI: 0.9, sombra: false });
      telaViva(tela, tipoTelaDe(f.mv));   // v1.93: gráfico, código ou planilha passando na tela
      // teclado, mouse e mousepad
      B(L / 2 - 0.3, 0.48, 0.785, 0.6, 0.18, 0.025, '#2a2c31', { rough: 0.4 });
      B(L / 2 - 0.28, 0.495, 0.81, 0.56, 0.15, 0.006, '#d8dde5', { rough: 0.6 });
      B(L / 2 + 0.36, 0.45, 0.785, 0.24, 0.24, 0.006, '#2e6fd8', { rough: 0.9 });
      B(L / 2 + 0.44, 0.53, 0.791, 0.06, 0.1, 0.03, '#e9ecf1', { rough: 0.3 });
      // caixinhas de som
      [L / 2 - 0.62, L / 2 + 0.52].forEach(u => { B(u, 0.22, 0.785, 0.1, 0.1, 0.18, '#2a2c31'); C(u + 0.05, 0.325, 0.86, 0.03, 0.004, '#555', { deitadoV: true }); });
    },
    reuniao({ B, C, S, L, D: P }) {
      // mesa redonda com pedestal
      C(L / 2, P / 2, 0, 0.38, 0.05, '#3a3d44', { metal: 0.6, rough: 0.3 });
      C(L / 2, P / 2, 0.05, 0.09, 0.66, '#4a4e57', { metal: 0.6, rough: 0.3 });
      C(L / 2, P / 2, 0.71, 0.82, 0.05, '#2f2a26', {});
      C(L / 2, P / 2, 0.715, 0.8, 0.05, '#e9dcc6', { rough: 0.4, map: texMadeira() });
      // notebooks, copos e um arranjo no centro
      // notebooks abertos, um de frente para o outro
      const cinza = { metal: 0.6, rough: 0.3 };
      B(0.42, 0.66, 0.765, 0.34, 0.24, 0.018, '#c8ced8', cinza); B(0.42, 0.64, 0.783, 0.34, 0.02, 0.22, '#c8ced8', cinza);
      telaViva(B(0.44, 0.662, 0.8, 0.3, 0.003, 0.18, '#7ccfff', { emis: 0x3a9de0, emisI: 0.7, sombra: false }), 'planilha');
      B(1.24, 1.1, 0.765, 0.34, 0.24, 0.018, '#c8ced8', cinza); B(1.24, 1.34, 0.783, 0.34, 0.02, 0.22, '#c8ced8', cinza);
      telaViva(B(1.26, 1.337, 0.8, 0.3, 0.003, 0.18, '#ffd166', { emis: 0xffb020, emisI: 0.5, sombra: false }), 'codigo');
      [[1.3, 0.55], [0.7, 1.45], [1.5, 0.95]].forEach(([u, v]) => C(u, v, 0.765, 0.04, 0.11, '#dff1fb', { opac: 0.7, rough: 0.05 }));
      C(L / 2, P / 2, 0.765, 0.09, 0.12, '#ffffff', { rough: 0.3 });
      [0, 1, 2, 3, 4].forEach(i => { const a = i * 1.26; S(L / 2 + Math.cos(a) * 0.06, P / 2 + Math.sin(a) * 0.06, 0.92, 0.065, i % 2 ? '#57c065' : '#3fa34d', { rough: 0.6 }); });
      S(L / 2, P / 2, 0.98, 0.04, '#ff9f1c', { rough: 0.5 });
    },
    sofa({ B, S, L }) {
      const c = '#d9534f', escuro = '#c4403c', tx = texTecido(), m = texMadeira();
      // pés de madeira torneados
      [[0.12, 0.18], [L - 0.18, 0.18], [0.12, 0.8], [L - 0.18, 0.8]].forEach(([u, v]) => B(u, v, 0, 0.06, 0.06, 0.1, '#6b4a2f', { map: m }));
      B(0.05, 0.12, 0.08, L - 0.1, 0.8, 0.2, escuro, { map: tx });                                // estrutura
      const n = Math.round(L), larg = (L - 0.5) / n;
      for (let i = 0; i < n; i++) {
        B(0.25 + i * larg + 0.01, 0.34, 0.28, larg - 0.02, 0.56, 0.16, '#e26763', { map: tx });    // almofada do assento
        const enc = B(0.25 + i * larg + 0.01, 0.14, 0.4, larg - 0.02, 0.2, 0.46, c, { map: tx });   // almofada do encosto
        enc.rotation.x = -0.12;
      }
      B(0.05, 0.1, 0.28, L - 0.1, 0.12, 0.6, escuro, { map: tx });                                // costas
      [0.05, L - 0.25].forEach(u => { B(u, 0.1, 0.28, 0.2, 0.82, 0.3, c, { map: tx }); B(u, 0.1, 0.56, 0.2, 0.82, 0.06, '#e26763', { map: tx }); });
      // almofadinhas decorativas
      const a1 = B(0.32, 0.3, 0.44, 0.28, 0.1, 0.26, '#f2c14e', { map: tx }); a1.rotation.z = 0.2;
      const a2 = B(L - 0.6, 0.3, 0.44, 0.28, 0.1, 0.26, '#f2e6d0', { map: tx }); a2.rotation.z = -0.2;
      // v1.84: capitonê, debrum nos braços e manta
      for (let i = 0; i < n; i++) [0.55, 0.72].forEach(z => [0.3, 0.7].forEach(k => S(0.25 + (i + k) * larg, 0.338, z, 0.018, '#a8322f', { sombra: false })));
      [0.05, L - 0.25].forEach(u => B(u - 0.005, 0.09, 0.62, 0.21, 0.84, 0.025, '#b83a36', { map: tx }));
      B(L - 0.5, 0.36, 0.44, 0.22, 0.5, 0.05, '#3a6fd8', { map: tx }); B(L - 0.5, 0.36, 0.49, 0.22, 0.5, 0.02, '#f2e6d0', { map: tx });
    },
    estante({ B, C, S }) {
      const m = texMadeira(), cor = '#c8a27a', prat = '#b8926a';
      B(0.1, 0.1, 0, 0.8, 0.04, 1.85, '#a9845e', { map: m });                         // fundo
      B(0.1, 0.1, 0, 0.05, 0.42, 1.85, cor, { map: m }); B(0.85, 0.1, 0, 0.05, 0.42, 1.85, cor, { map: m });
      B(0.1, 0.1, 1.82, 0.8, 0.42, 0.05, cor, { map: m });
      B(0.15, 0.48, 0, 0.7, 0.03, 0.06, '#8c6a48', { map: m });                        // rodapé
      const cores = ['#d94f4f', '#3b7dd8', '#2fb36d', '#ff9f1c', '#7b61ff', '#f2e6d0', '#2a9d8f'];
      [0.06, 0.62, 1.22].forEach((z, j) => {
        B(0.15, 0.14, z, 0.7, 0.36, 0.035, prat, { map: m });
        let u = 0.17;
        const fim = j === 1 ? 0.55 : 0.8;
        for (let i = 0; u < fim; i++) {
          const w = 0.045 + rnd(i + j * 9) * 0.05, h = 0.28 + rnd(i * 3 + j) * 0.16;
          B(u, 0.18, z + 0.035, w, 0.26, h, cores[(i + j * 2) % cores.length], { rough: 0.7 });
          B(u, 0.437, z + 0.035 + h * 0.75, w, 0.004, 0.02, '#f6e7b5', { sombra: false });   // faixa na lombada
          u += w + 0.008;
        }
        if (j === 1) {   // livro deitado + vasinho
          B(0.6, 0.2, z + 0.035, 0.22, 0.24, 0.05, '#7b61ff'); B(0.61, 0.21, z + 0.085, 0.2, 0.22, 0.04, '#ff9f1c');
          C(0.72, 0.32, z + 0.125, 0.05, 0.08, '#e07a5f', { geo: GEO.cone }); S(0.72, 0.32, z + 0.25, 0.07, '#4bb459', { rough: 0.6 });
        }
      });
      // v1.84: coroa, base e porta-retrato
      B(0.06, 0.06, 1.87, 0.88, 0.5, 0.06, '#8c6a48', { map: m });
      B(0.06, 0.06, 0, 0.88, 0.5, 0.06, '#8c6a48', { map: m });
      B(0.2, 0.22, 1.93, 0.2, 0.03, 0.16, '#2b2d31'); B(0.22, 0.25, 1.95, 0.16, 0.004, 0.12, '#9fd1f0', { sombra: false });
      B(0.15, 0.14, 1.78, 0.7, 0.36, 0.035, prat, { map: m });
    },
    balcao({ B, C, S, L }) {
      const m = texMadeira();
      // corpo com frente em ripas de madeira, rodapé recuado e faixa de luz
      B(0.02, 0.2, 0.08, L - 0.04, 0.66, 0.88, '#efe8db', { rough: 0.6 });
      B(0.06, 0.24, 0, L - 0.12, 0.58, 0.08, '#3a3530', { rough: 0.6 });
      const nRipas = Math.round(L * 9);
      for (let i = 0; i < nRipas; i++) B(0.04 + i * (L - 0.08) / nRipas, 0.865, 0.12, (L - 0.08) / nRipas - 0.015, 0.03, 0.74, '#b98a5c', { map: m });
      B(0.02, 0.875, 0.86, L - 0.04, 0.02, 0.035, '#ff9f1c', { emis: 0xff9f1c, emisI: 0.6 });
      // tampo de pedra clara, com aba para o cliente
      B(-0.03, 0.14, 0.95, L + 0.06, 0.82, 0.06, '#f4f1ec', { rough: 0.25 });
      B(-0.03, 0.14, 0.95, L + 0.06, 0.82, 0.008, '#d6d0c6', { rough: 0.25 });
      // caixa registradora com tela inclinada
      B(L - 0.58, 0.28, 1.01, 0.36, 0.3, 0.1, '#2b2d31', { rough: 0.4 });
      B(L - 0.55, 0.3, 1.11, 0.3, 0.05, 0.03, '#3a3d44');
      const tela = B(L - 0.55, 0.3, 1.14, 0.3, 0.03, 0.2, '#2b2d31', { rough: 0.3 }); tela.rotation.x = -0.35;
      const brilhoTela = B(L - 0.53, 0.33, 1.16, 0.26, 0.004, 0.16, '#4fd18b', { emis: 0x2a9d60, emisI: 0.7, sombra: false }); brilhoTela.rotation.x = -0.35;
      B(L - 0.2, 0.62, 1.01, 0.08, 0.13, 0.03, '#222'); B(L - 0.19, 0.64, 1.04, 0.06, 0.05, 0.004, '#7ccfff', { emis: 0x3a9de0, emisI: 0.6, sombra: false });   // maquininha
      // campainha de atendimento
      C(0.62, 0.7, 1.01, 0.06, 0.012, '#3a3530');
      const camp = S(0.62, 0.7, 1.022, 0.05, '#d4af37', { metal: 0.9, rough: 0.2, sz: 0.7 }); camp.scale.y = 0.035;
      S(0.62, 0.7, 1.06, 0.012, '#d4af37', { metal: 0.9, rough: 0.2 });
      // vitrine de doces com cúpula de vidro
      C(0.3, 0.42, 1.01, 0.16, 0.02, '#ffffff', { rough: 0.3 });
      S(0.26, 0.4, 1.06, 0.045, '#f2c36b'); S(0.34, 0.45, 1.06, 0.045, '#c97b4a'); S(0.3, 0.36, 1.06, 0.04, '#f6e7b5');
      const cupula = S(0.3, 0.42, 1.03, 0.15, '#dff1fb', { opac: 0.3, rough: 0.05, depthWrite: false, sombra: false }); cupula.scale.y = 0.14;
      S(0.3, 0.42, 1.18, 0.018, '#c8ced8', { metal: 0.8 });
    },
    gondola({ B, C, S, L }) {   // v2.58: gôndola com painel perfurado, testeira impressa e produtos de verdade (potes, garrafas, caixas e latas com rótulo)
      const Cb = (u, v, z, r, h, c, op = {}) => S(u, v, z + h / 2, r, c, { ...op, geo: GEO.cil12, sz: h / r });
      const aco = { rough: 0.5 }, sem = { sombra: false }, liso = { arred: false, rough: 0.55 };
      B(0.05, 0.24, 0, L - 0.1, 0.54, 0.09, '#5b626d', aco); B(0.07, 0.22, 0.09, L - 0.14, 0.04, 1.36, '#d5d9de', aco);
      [0.04, L - 0.09].forEach(u => { B(u, 0.22, 0, 0.05, 0.56, 1.42, '#aeb5bf', aco); });
      B(0.03, 0.2, 1.42, L - 0.06, 0.6, 0.045, '#f0a431', aco);
      quadroVivo('gondolaTopo', 640, 72, c => { c.fillStyle = '#f0a431'; c.fillRect(0, 0, 640, 72); c.fillStyle = '#fff6e2'; c.font = '700 46px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Leve 3, pague 2', 320, 39); })(B(0.04, 0.8, 1.33, L - 0.08, 0.02, 0.2, '#ffffff', { arred: false }));
      const cores = ['#e84a5f', '#2ea8e6', '#2fb36d', '#ff9f1c', '#7b61ff', '#f2e6d0'];
      [0.1, 0.5, 0.92].forEach((z, j) => {
        B(0.09, 0.26, z + 0.045, L - 0.18, 0.5, 0.03, '#e9ecef', aco); B(0.09, 0.76, z + 0.03, L - 0.18, 0.012, 0.055, '#fdfdfb', { ...liso, ...sem });
        for (let i = 0; i < 6; i++) {
          const u = 0.14 + i * (L - 0.28) / 6, cor = cores[(i + j * 2) % 6], cor2 = cores[(i + j * 2 + 3) % 6], tipo = (i + j * 2) % 4, b = z + 0.075;
          if (tipo === 0) [0, 1, 2].forEach(k => { const a = u + 0.045 + k * 0.083, v = 0.6 - (k % 2) * 0.02; Cb(a, v, b, 0.034, 0.17, cor, { rough: 0.35 }); Cb(a, v, b + 0.05, 0.0352, 0.07, '#fffaf0', sem); Cb(a, v, b + 0.17, 0.014, 0.05, cor, sem); Cb(a, v, b + 0.215, 0.018, 0.022, '#3a3f48', sem); });   // garrafas
          else if (tipo === 1) [0, 1].forEach(k => { const a = u + 0.005 + k * 0.125; B(a, 0.46, b, 0.112, 0.2, 0.25 - k * 0.03, k ? cor2 : cor, { rough: 0.6, quina: 0.006 }); B(a + 0.012, 0.6605, b + 0.09, 0.088, 0.002, 0.075, '#fffaf0', { ...liso, ...sem }); B(a + 0.012, 0.6605, b + 0.045, 0.088, 0.002, 0.018, '#ffd166', { ...liso, ...sem }); });   // caixas
          else if (tipo === 2) [0, 1].forEach(k => { const a = u + 0.06 + k * 0.125; [0, 1].forEach(q => { Cb(a, 0.6, b + q * 0.112, 0.052, 0.108, '#c3c9d1', { metal: 0.5, rough: 0.35 }); Cb(a, 0.6, b + q * 0.112 + 0.014, 0.0532, 0.078, q ? cor2 : cor, { rough: 0.5, ...sem }); }); });   // latas empilhadas
          else [0, 1].forEach(k => { const a = u + 0.06 + k * 0.125; Cb(a, 0.59, b, 0.054, 0.13, '#f7f1e4', { rough: 0.45 }); Cb(a, 0.59, b + 0.03, 0.0552, 0.066, cor, sem); Cb(a, 0.59, b + 0.13, 0.057, 0.034, cor2, { rough: 0.4 }); });   // potes
          B(u + 0.06, 0.773, z + 0.035, 0.1, 0.003, 0.044, i % 3 ? '#fff3c4' : '#ffd84d', { ...liso, ...sem }); B(u + 0.075, 0.7765, z + 0.048, 0.055, 0.001, 0.016, '#c23b3b', { ...liso, ...sem });
        }
      });
    },
    mesinha({ B, C, S }) {
      // pé central com base em cruz
      B(0.25, 0.47, 0, 0.5, 0.06, 0.04, '#2b2d31', { metal: 0.6 }); B(0.47, 0.25, 0, 0.06, 0.5, 0.04, '#2b2d31', { metal: 0.6 });
      C(0.5, 0.5, 0.04, 0.03, 0.66, '#2b2d31', { metal: 0.6, rough: 0.3 });
      C(0.5, 0.5, 0.68, 0.36, 0.025, '#3a2a1e');
      C(0.5, 0.5, 0.7, 0.35, 0.03, '#f2e6d0', { map: texMadeira() });
      // xícara com pires, doce e vasinho de flor
      C(0.42, 0.45, 0.73, 0.08, 0.008, '#ffffff', { rough: 0.3 });
      C(0.42, 0.45, 0.738, 0.045, 0.06, '#ffffff', { rough: 0.3 });
      C(0.42, 0.45, 0.79, 0.038, 0.004, '#5b3a29', { rough: 0.2 });
      S(0.475, 0.45, 0.77, 0.018, '#ffffff', { rough: 0.3 });
      C(0.6, 0.55, 0.73, 0.07, 0.008, '#ffffff', { rough: 0.3 });
      B(0.56, 0.52, 0.738, 0.09, 0.07, 0.05, '#e8b07a'); B(0.56, 0.52, 0.788, 0.09, 0.07, 0.012, '#fbeee0');
      C(0.58, 0.32, 0.73, 0.025, 0.09, '#dff1fb', { opac: 0.6, rough: 0.05 });
      S(0.58, 0.32, 0.85, 0.03, '#ff6b9d', { rough: 0.6 }); B(0.578, 0.318, 0.8, 0.004, 0.004, 0.05, '#3fa34d');
    },
    cafeteira({ B, C, S }) {
      const cromo = { metal: 0.85, rough: 0.2 }, m = texMadeira();
      // armário de madeira com portas
      B(0.08, 0.12, 0, 0.84, 0.76, 0.88, '#7a5a43', { map: m });
      [0.12, 0.51].forEach(u => { B(u, 0.875, 0.06, 0.37, 0.015, 0.74, '#8a6a50', { map: m }); B(u + 0.16, 0.885, 0.6, 0.05, 0.02, 0.02, '#c8ced8', cromo); });
      B(0.06, 0.1, 0.88, 0.88, 0.8, 0.04, '#2b2622', { rough: 0.4 });
      // máquina de espresso
      B(0.16, 0.22, 0.92, 0.68, 0.5, 0.5, '#c0c4cc', cromo);
      B(0.16, 0.71, 1.1, 0.68, 0.02, 0.3, '#2b2d31', { rough: 0.3 });
      B(0.2, 0.22, 1.42, 0.6, 0.46, 0.05, '#9aa1ad', cromo);
      [0.32, 0.62].forEach(u => {
        C(u, 0.72, 1.12, 0.05, 0.06, '#9aa1ad', cromo);                                        // grupo
        B(u - 0.015, 0.74, 1.12, 0.03, 0.16, 0.025, '#2b2d31');                                  // cabo do porta-filtro
        C(u, 0.66, 0.96, 0.035, 0.06, '#ffffff', { rough: 0.3 });                               // xícara
      });
      B(0.2, 0.55, 0.92, 0.6, 0.18, 0.02, '#7d838c', cromo);                                    // grade da bandeja
      B(0.66, 0.725, 1.32, 0.06, 0.01, 0.04, '#e84a5f', { emis: 0xe84a5f, emisI: 0.8 });
      // xícaras empilhadas em cima e moedor com grãos
      [0.3, 0.42].forEach(u => { C(u, 0.4, 1.47, 0.04, 0.05, '#ffffff', { rough: 0.3 }); C(u, 0.4, 1.52, 0.04, 0.05, '#f2e6d0', { rough: 0.3 }); });
      C(0.68, 0.35, 1.47, 0.06, 0.12, '#2b2d31');
      C(0.68, 0.35, 1.59, 0.07, 0.16, '#dff1fb', { geo: GEO.cone, opac: 0.5, rough: 0.05 });
      C(0.68, 0.35, 1.6, 0.055, 0.08, '#4b2e1e', { rough: 0.8 });
      // vapor subindo e sumindo, em ciclo
      const vapor = [0, 1, 2].map(() => S(0.32, 0.68, 1.05, 0.07, '#ffffff', { opac: 0, rough: 1, sombra: false, depthWrite: false }));
      const baseV = vapor.map(p => p.position.clone()), faseV = Math.random();
      animar.push(() => vapor.forEach((p, i) => {
        const k = (t * 0.45 + faseV + i / 3) % 1;
        p.position.set(baseV[i].x + Math.sin(k * 6 + i) * 0.04, baseV[i].y + k * 0.45, baseV[i].z);
        p.scale.setScalar(0.04 + k * 0.07);
        p.material.opacity = Math.sin(k * Math.PI) * 0.35;
      }));
    },
    geladeira({ B, C, S }) {   // v2.59: geladeira com portas almofadadas, borracha escura, puxadores curvos, dispensador de água e recados com ímãs
      const inox = { rough: 0.32, metal: 0.25 }, cr = { metal: 0.6, rough: 0.25 }, sem = { sombra: false };
      B(0.12, 0.12, 0, 0.76, 0.68, 0.06, '#30343b'); for (let i = 0; i < 9; i++) B(0.17 + i * 0.075, 0.801, 0.015, 0.045, 0.004, 0.03, '#15171b', sem); B(0.1, 0.1, 0.05, 0.8, 0.66, 1.85, '#cfd5dc', inox); B(0.115, 0.755, 0.07, 0.77, 0.03, 1.81, '#3a3f48', { rough: 0.9, ...sem });
      B(0.1, 0.778, 0.065, 0.8, 0.075, 1.2, '#e9edf1', { ...inox, quina: 0.03 }); B(0.1, 0.778, 1.285, 0.8, 0.075, 0.605, '#e9edf1', { ...inox, quina: 0.03 }); [1.265, 1.885].forEach(z => B(0.8, 0.74, z, 0.08, 0.07, 0.02, '#7d8590', cr));
      [[1.36, 1.72], [0.62, 1.18]].forEach(([a, b]) => tubo(S, [[0.19, 0.848, a], [0.19, 0.898, a + 0.035], [0.19, 0.905, (a + b) / 2], [0.19, 0.898, b - 0.035], [0.19, 0.848, b]], 0.016, '#aab2bd', cr, 0.016, 16));
      B(0.42, 0.8485, 0.78, 0.3, 0.01, 0.38, '#2b2f37', { rough: 0.3 }); B(0.445, 0.8525, 0.8, 0.25, 0.008, 0.22, '#12151a', { rough: 0.2, ...sem }); B(0.45, 0.858, 0.798, 0.24, 0.045, 0.014, '#8d95a1', cr); C(0.57, 0.875, 0.965, 0.018, 0.04, '#8d95a1', { ...cr, ...sem }); B(0.45, 0.8585, 1.06, 0.24, 0.002, 0.075, '#0d2233', { emis: 0x2a86c8, emisI: 0.35, ...sem }); [0, 1, 2].forEach(i => C(0.49 + i * 0.08, 0.862, 1.097, 0.018, 0.004, ['#7ccfff', '#ffd166', '#f4f6f8'][i], { deitadoV: true, emis: [0x3a9de0, 0xc88a20, 0x9aa0a8][i], emisI: 0.8, ...sem }));
      const arte = quadroVivo('geladeiraDesenho', 128, 112, c => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 128, 112); c.fillStyle = '#a9def5'; c.fillRect(6, 6, 116, 62); c.fillStyle = '#7ec26a'; c.fillRect(6, 66, 116, 40); c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(100, 26, 12, 0, 7); c.fill(); c.fillStyle = '#e2574c'; c.beginPath(); c.moveTo(24, 52); c.lineTo(48, 30); c.lineTo(72, 52); c.fill(); c.fillStyle = '#f4e3c0'; c.fillRect(30, 52, 36, 30); c.fillStyle = '#7a4c2a'; c.fillRect(42, 62, 12, 20); });
      const f = (peca, im, u, z, r) => { const g = pivo([peca, im], u, z, 0.855); g.rotation.z = r; fixo(g); }; f(arte(B(-0.105, 0, -0.17, 0.21, 0.002, 0.18, '#ffffff', { arred: false, ...sem })), S(0, 0.006, -0.012, 0.016, '#e84a5f', { geo: GEO.esferaMed, sy: 0.5, ...sem }), 0.44, 1.75, 0.05); [['#ffe37a', 0.66, 1.77, -0.07, '#2ea8e6'], ['#bdeab0', 0.7, 1.57, 0.06, '#ff9f1c']].forEach(([k, u, z, r, i]) => f(B(-0.055, 0, -0.1, 0.11, 0.002, 0.11, k, sem), S(0, 0.006, -0.01, 0.013, i, { geo: GEO.esferaMed, sy: 0.5, ...sem }), u, z, r)); B(0.72, 0.8545, 1.34, 0.11, 0.003, 0.02, '#8d95a1', { ...cr, ...sem });
    },
    treino({ B, C, S, L }) {   // v2.57: estação de musculação: torre de pesos, puxador alto, assento, rolos para as pernas e apoio de braço
      const preto = '#2b2d33', aco = { metal: 0.65, rough: 0.32 }, cromo = { metal: 0.85, rough: 0.2 }, verm = '#d62d2d', couro = { map: texTecido(), rough: 0.6 };
      [0.2, 0.72].forEach(v => { B(0.12, v, 0.02, L - 0.3, 0.08, 0.06, preto, aco); [0.12, L - 0.27].forEach(u => B(u, v - 0.01, 0, 0.09, 0.1, 0.03, '#1b1c20', { rough: 0.9 })); }); [0.18, L - 0.3].forEach(u => B(u, 0.24, 0.03, 0.08, 0.52, 0.05, preto, aco));
      [0.24, 0.68].forEach(v => B(0.18, v, 0.08, 0.08, 0.08, 1.92, preto, aco)); B(0.18, 0.24, 1.95, 0.08, 0.52, 0.08, preto, aco); B(0.2, 0.46, 1.95, 1.0, 0.08, 0.08, verm, aco); tubo(S, [[0.24, 0.5, 1.62], [0.6, 0.5, 1.96]], 0.022, preto, aco);
      [0.36, 0.64].forEach(v => C(0.22, v, 0.08, 0.012, 1.88, '#c0c4cc', cromo));
      for (let i = 0; i < 10; i++) { B(0.15, 0.335, 0.12 + i * 0.058, 0.14, 0.33, 0.05, i === 9 ? '#c9ced6' : '#3a3d44', { metal: 0.4, rough: 0.45 }); if (i < 9) B(0.2905, 0.46, 0.136 + i * 0.058, 0.002, 0.08, 0.018, '#f7f4ee', { sombra: false }); }
      B(0.29, 0.49, 0.42, 0.05, 0.02, 0.02, '#ffd166', { sombra: false }); C(0.22, 0.5, 0.7, 0.008, 1.24, '#15161a', { sombra: false });   // pino de carga e cabo
      [[0.3, 1.9], [1.12, 1.9]].forEach(([u, z]) => C(u, 0.5, z, 0.05, 0.03, '#c0c4cc', { ...cromo, deitadoV: true })); C(1.12, 0.5, 1.5, 0.006, 0.37, '#15161a', { sombra: false });
      tubo(S, [[1.02, 0.06, 1.42], [1.1, 0.2, 1.5], [1.12, 0.5, 1.51], [1.1, 0.8, 1.5], [1.02, 0.94, 1.42]], 0.016, '#c0c4cc', cromo, 0.016, 18); [[0.06, 0.18], [0.94, 0.82]].forEach(([a, b]) => tubo(S, [[1.02, a, 1.42], [1.09, b, 1.49]], 0.024, '#1b1c20', { rough: 0.9 }));
      B(0.66, 0.46, 0.08, 0.08, 0.08, 0.38, preto, aco); B(1.18, 0.46, 0.08, 0.08, 0.08, 0.34, preto, aco); B(0.62, 0.38, 0.4, 0.66, 0.24, 0.03, preto, aco);
      B(0.74, 0.3, 0.42, 0.54, 0.4, 0.1, verm, { ...couro, quina: 0.03 }); const enc = B(-0.045, -0.2, 0, 0.09, 0.4, 0.66, verm, { ...couro, quina: 0.03 }); fixo(pivo([enc], 0.66, 0.54, 0.5, 0, 0));
      B(0.52, 0.46, 0.6, 0.12, 0.08, 0.07, preto, aco); B(0.24, 0.46, 0.76, 0.38, 0.08, 0.06, preto, aco);
      B(1.27, 0.46, 0.36, 0.1, 0.08, 0.06, preto, aco); tubo(S, [[1.36, 0.5, 0.42], [1.42, 0.5, 0.24]], 0.02, preto, aco); [[1.34, 0.46], [1.43, 0.2]].forEach(([u, z]) => [0.33, 0.67].forEach(v => C(u, v, z, 0.045, 0.2, '#1b1c20', { deitadoV: true, rough: 0.7 })));
      [['#2ea8e6', 0.27], ['#ffd166', 0.5], ['#2fb36d', 0.73]].forEach(([c, v]) => { C(1.74, v, 0.135, 0.016, 0.2, '#c0c4cc', { ...cromo, deitadoU: true }); [-1, 1].forEach(s => C(1.74 + s * 0.075, v, 0.135, 0.055, 0.07, c, { deitadoU: true, rough: 0.55 })); });
    },
    cadeira_salao({ B, C, S }) {   // v2.57: cadeira de barbeiro: base cromada com pistão, assento e encosto em gomos com botões, braços curvos e apoio de pés vazado
      const cromo = { metal: 0.8, rough: 0.2 }, couro = { rough: 0.38 }, pr = '#2b2b2f', est = '#8f2f3a';
      S(0.5, 0.5, 0, 1, '#c0c4cc', { ...cromo, geo: new T3.LatheGeometry([[0, 0], [0.285, 0], [0.29, 0.015], [0.25, 0.035], [0.12, 0.055], [0.078, 0.08], [0.074, 0.2], [0.056, 0.205], [0.054, 0.3], [0.13, 0.33], [0.13, 0.345], [0, 0.345]].map(([r, y]) => new T3.Vector2(r, y)), 32) });
      tubo(S, [[0.56, 0.5, 0.13], [0.74, 0.56, 0.15], [0.83, 0.6, 0.13]], 0.014, '#c0c4cc', cromo); B(0.8, 0.56, 0.115, 0.08, 0.08, 0.024, pr, couro);   // pedal
      B(0.2, 0.2, 0.345, 0.6, 0.6, 0.05, '#1d1f24', couro); [0, 1, 2, 3].forEach(i => B(0.215 + i * 0.1435, 0.22, 0.395, 0.14, 0.6, 0.105, est, { ...couro, quina: 0.035 })); B(0.21, 0.205, 0.39, 0.58, 0.62, 0.02, pr, { ...couro, sombra: false });
      const enc = [B(-0.31, -0.05, 0, 0.62, 0.06, 0.76, '#1d1f24', { ...couro, quina: 0.03 })]; [0, 1, 2, 3].forEach(i => enc.push(B(-0.287 + i * 0.1435, 0, 0.04, 0.14, 0.085, 0.68, est, { ...couro, quina: 0.035 }))); [0.24, 0.48].forEach(z => [-0.143, 0, 0.143].forEach(u => enc.push(S(u, 0.08, z, 0.014, '#c9a24a', { geo: GEO.tacha, metal: 0.5, rough: 0.35 }))));
      [-0.11, 0.11].forEach(u => enc.push(C(u, -0.02, 0.74, 0.012, 0.1, '#c0c4cc', cromo))); enc.push(B(-0.18, -0.06, 0.82, 0.36, 0.11, 0.16, est, { ...couro, quina: 0.045 }), B(-0.12, -0.075, 0.16, 0.24, 0.014, 0.36, '#c0c4cc', { ...cromo, quina: 0.02 })); fixo(pivo(enc, 0.5, 0.44, 0.24, -0.14));
      [0.15, 0.85].forEach(u => { tubo(S, [[u, 0.3, 0.38], [u, 0.28, 0.58], [u, 0.36, 0.65], [u, 0.7, 0.65], [u, 0.78, 0.56], [u, 0.74, 0.38]], 0.017, '#c0c4cc', cromo, 0.017, 30); B(u - 0.045, 0.31, 0.655, 0.09, 0.42, 0.05, pr, { ...couro, quina: 0.022 }); });
      [0.36, 0.64].forEach(u => tubo(S, [[u, 0.76, 0.36], [u, 0.88, 0.25], [u, 0.93, 0.12]], 0.014, '#c0c4cc', cromo)); [0.86, 0.905, 0.95].forEach((v, i) => tubo(S, [[0.3, v, 0.125 - i * 0.005], [0.7, v, 0.125 - i * 0.005]], 0.013, '#c0c4cc', cromo)); [0.3, 0.7].forEach(u => tubo(S, [[u, 0.85, 0.125], [u, 0.96, 0.115]], 0.013, '#c0c4cc', cromo));
      B(0.29, 0.61, 0.5, 0.17, 0.2, 0.01, '#f7f4ee', { rough: 0.95 }); B(0.29, 0.812, 0.41, 0.17, 0.01, 0.1, '#f7f4ee', { rough: 0.95 }); B(0.29, 0.8215, 0.43, 0.17, 0.002, 0.014, '#2ea8e6', { sombra: false });   // toalha dobrada
    },
    lavadora({ B, C, S }) {   // v2.49: lavadora industrial: gaveta de sabão, visor, seletor, porta de vidro com água e roupas girando
      const cromo = { metal: 0.8, rough: 0.25 }, branco = '#f4f6f8';
      B(0.1, 0.12, 0.04, 0.8, 0.74, 0.95, branco, { rough: 0.3, quina: 0.025 }); B(0.14, 0.16, 0, 0.72, 0.68, 0.05, '#2b2f36', { rough: 0.6 });
      B(0.12, 0.862, 0.8, 0.76, 0.012, 0.16, '#2f6f9f', { rough: 0.35, sombra: false });                                  // painel azul
      B(0.15, 0.872, 0.825, 0.2, 0.014, 0.11, '#e8edf2', { rough: 0.35, sombra: false }); B(0.2, 0.886, 0.84, 0.1, 0.01, 0.018, '#9aa1ad', { ...cromo, sombra: false });   // gaveta de sabão
      const vis = B(0.41, 0.873, 0.845, 0.2, 0.004, 0.07, '#ffffff', { emis: 0xffffff, emisI: 0.85, sombra: false });
      quadroVivo('visorLavadora', 96, 34, c => { c.fillStyle = '#071a26'; c.fillRect(0, 0, 96, 34); c.fillStyle = '#6fe3ff'; c.font = '800 21px Nunito, sans-serif'; c.fillText('28 min', 8, 24); })(vis);
      C(0.76, 0.88, 0.88, 0.05, 0.03, '#e8edf2', { deitadoV: true, ...cromo }); B(0.755, 0.896, 0.885, 0.01, 0.004, 0.035, '#2b2d31', { sombra: false });
      B(0.62, 0.862, 0.07, 0.2, 0.008, 0.1, '#dfe4ea', { rough: 0.4, sombra: false });                                     // tampa do filtro
      C(0.46, 0.858, 0.45, 0.25, 0.006, '#28465c', { deitadoV: true, sombra: false });
      C(0.46, 0.868, 0.38, 0.15, 0.006, '#5fb4dc', { deitadoV: true, rough: 0.1, sombra: false });
      const roupas = [['#e84a5f', 0.09, 0.02, 0.075], ['#ffd166', -0.07, -0.06, 0.08], ['#ffffff', -0.03, 0.09, 0.065], ['#7b61ff', 0.05, -0.1, 0.06]].map(([k, x, y, r]) => { const m = S(0, 0, 0, r, k, { rough: 0.9, sz: 0.85, sy: 0.4, geo: GEO.esferaLow, flat: true }); m.position.set(x, y, 0); return m; });
      const tambor = pivo(roupas, 0.46, 0.45, 0.9, 0, 0); fundir(tambor); animar.push(() => { tambor.rotation.z = Math.sin(t * 0.9) * 2.6; });
      C(0.46, 0.93, 0.45, 0.215, 0.01, '#a9d8f2', { deitadoV: true, opac: 0.32, rough: 0.05, depthWrite: false });
      S(0.46, 0.93, 0.45, 1, '#d7dbe0', { ...cromo, geo: new T3.TorusGeometry(0.238, 0.032, 10, 40) });
      B(0.69, 0.93, 0.38, 0.035, 0.04, 0.14, '#9aa1ad', cromo);
      C(0.24, 0.36, 0.99, 0.055, 0.15, '#2ea8e6', { rough: 0.35 }); C(0.24, 0.36, 1.14, 0.032, 0.04, '#ffffff'); B(0.2, 0.41, 1.03, 0.08, 0.008, 0.07, '#ffffff', { sombra: false });   // sabão líquido
      B(0.44, 0.24, 0.99, 0.34, 0.3, 0.05, '#ffd166', { map: texTecido(), rough: 0.95 }); B(0.45, 0.25, 1.04, 0.32, 0.28, 0.05, '#f7f4ee', { map: texTecido(), rough: 0.95 }); B(0.46, 0.26, 1.09, 0.3, 0.26, 0.045, '#7fc8e8', { map: texTecido(), rough: 0.95 });   // toalhas dobradas
    },
    banheira({ B, C, S, L }) {
      const inox = { metal: 0.7, rough: 0.25 };
      [[0.15, 0.15], [L - 0.23, 0.15], [0.15, 0.77], [L - 0.23, 0.77]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.52, '#8a8f98', inox));
      B(0.18, 0.18, 0.12, L - 0.36, 0.64, 0.03, '#8a8f98', inox);                       // prateleira de baixo
      B(0.3, 0.3, 0.15, 0.3, 0.2, 0.12, '#2fb36d'); B(0.68, 0.32, 0.15, 0.14, 0.14, 0.2, '#ff9f1c');   // xampus
      // cuba de inox com borda arredondada
      B(0.1, 0.1, 0.52, L - 0.2, 0.8, 0.36, '#d9dee4', inox);
      B(0.16, 0.16, 0.88, L - 0.32, 0.68, 0.03, '#9ed8f2', { rough: 0.05, opac: 0.85 });
      [[0.08, 0.08, L - 0.16, 0.1], [0.08, 0.82, L - 0.16, 0.1], [0.08, 0.08, 0.1, 0.84], [L - 0.18, 0.08, 0.1, 0.84]].forEach(([u, v, lu, lv]) => B(u, v, 0.86, lu, lv, 0.1, '#eef1f5', inox));
      // espuma e um patinho
      [[0.6, 0.4], [0.75, 0.55], [L - 0.6, 0.45], [L - 0.75, 0.6]].forEach(([u, v], i) => S(u, v, 0.92, 0.06 + (i % 2) * 0.02, '#ffffff', { rough: 0.9 }));
      S(L / 2, 0.5, 0.96, 0.05, '#ffd23f', { rough: 0.4 }); S(L / 2 + 0.04, 0.5, 1.02, 0.03, '#ffd23f', { rough: 0.4 }); B(L / 2 + 0.06, 0.49, 1.01, 0.03, 0.02, 0.012, '#ff8c42');
      // torneira com chuveirinho
      B(L / 2 - 0.03, 0.05, 0.96, 0.06, 0.06, 0.35, '#c0c4cc', { metal: 0.9, rough: 0.2 });
      B(L / 2 - 0.03, 0.05, 1.27, 0.06, 0.22, 0.05, '#c0c4cc', { metal: 0.9, rough: 0.2 });
      C(L / 2, 0.27, 1.22, 0.035, 0.06, '#c0c4cc', { metal: 0.9, rough: 0.2 });
      // toalha pendurada na lateral
      B(L - 0.12, 0.3, 0.6, 0.03, 0.34, 0.34, '#ff9fb2', { map: texTecido() });
    },
    bancada({ B, C, L }) {
      const aco = { metal: 0.5, rough: 0.4 };
      [[0.1, 0.15], [L - 0.18, 0.15], [0.1, 0.77], [L - 0.18, 0.77]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.78, '#3d4148', aco));
      B(0.12, 0.17, 0.2, L - 0.24, 0.64, 0.03, '#3d4148', aco);
      B(0.05, 0.1, 0.78, L - 0.1, 0.8, 0.06, '#8a6a50', { map: texMadeira() });
      // painel perfurado com ferramentas
      B(0.08, 0.08, 0.84, L - 0.16, 0.04, 0.7, '#5b6470', { rough: 0.6 });
      [[0.25, '#e84a5f', 0.22], [0.42, '#f1c40f', 0.28], [0.6, '#2ea8e6', 0.2], [1.3, '#2fb36d', 0.26], [1.5, '#ff9f1c', 0.2]].forEach(([u, c, h]) => {
        B(u, 0.125, 1.3 - h, 0.035, 0.02, h, '#c0c4cc', { metal: 0.85, rough: 0.25 });
        B(u - 0.01, 0.12, 1.3 - h - 0.08, 0.055, 0.03, 0.09, c);
      });
      // caixa de ferramentas, multímetro e luminária articulada
      B(0.3, 0.3, 0.84, 0.4, 0.25, 0.18, '#e74c3c'); B(0.32, 0.32, 1.02, 0.36, 0.21, 0.03, '#c0392b'); B(0.44, 0.4, 1.05, 0.12, 0.04, 0.04, '#333');
      B(0.9, 0.5, 0.84, 0.16, 0.22, 0.04, '#f1c40f'); B(0.93, 0.54, 0.88, 0.1, 0.07, 0.004, '#1d1f24');
      C(0.98, 0.67, 0.88, 0.03, 0.01, '#333');
      B(L - 0.4, 0.3, 0.84, 0.3, 0.3, 0.02, '#2fb36d', { rough: 0.8 });   // tapete de corte
      B(L - 0.32, 0.36, 0.86, 0.16, 0.12, 0.03, '#2b2d31');               // placa sendo consertada
      C(L - 0.18, 0.2, 0.84, 0.06, 0.02, '#333');
      const braco = B(L - 0.2, 0.18, 0.86, 0.03, 0.03, 0.45, '#333'); braco.rotation.x = 0.25;
      C(L - 0.18, 0.4, 1.22, 0.09, 0.1, '#f6e7b5', { geo: GEO.cone, emis: 0xffe2a0, emisI: 0.8 });
    },
    podcast({ B, C, S }) {
      C(0.5, 0.5, 0, 0.22, 0.03, '#2b2d31', { metal: 0.6 });
      C(0.5, 0.5, 0.03, 0.04, 0.69, '#2b2d31', { metal: 0.6 });
      C(0.5, 0.5, 0.72, 0.42, 0.05, '#2d2a3e', { rough: 0.5 });
      [[0.3, 0.35], [0.7, 0.65]].forEach(([u, v], i) => {
        C(u, v, 0.77, 0.06, 0.015, '#222', { metal: 0.6 });
        C(u, v, 0.785, 0.012, 0.32, '#3a3d44', { metal: 0.7, rough: 0.3 });
        C(u, v, 1.1, 0.055, 0.15, '#555', { metal: 0.6, rough: 0.35 });
        S(u, v, 1.26, 0.055, '#6b6f78', { metal: 0.5, rough: 0.5 });               // grade do microfone
        C(u, v, 1.1, 0.075, 0.012, '#111', { deitadoV: !!i });                        // anti-pop
      });
      // fones, mesa de som e caneca
      B(0.38, 0.55, 0.77, 0.24, 0.16, 0.03, '#111'); B(0.41, 0.57, 0.8, 0.18, 0.12, 0.004, '#e84a5f', { emis: 0xe84a5f, emisI: 0.5, sombra: false });
      [0.43, 0.47, 0.51, 0.55].forEach(u => B(u, 0.6, 0.8, 0.02, 0.06, 0.02, '#c0c4cc', { metal: 0.8 }));
      S(0.62, 0.32, 0.8, 0.045, '#222'); S(0.74, 0.32, 0.8, 0.045, '#222');
      B(0.42, 0.42, 0.77, 0.16, 0.16, 0.04, '#111');
      B(0.47, 0.43, 0.81, 0.06, 0.02, 0.02, '#e84a5f', { emis: 0xe84a5f, emisI: 1 });   // luz "no ar"
      C(0.25, 0.65, 0.77, 0.04, 0.09, '#ff9f1c', { rough: 0.35 });
    },
    planta({ C, S }) {   // v2.65: espada-de-são-jorge em vaso de barro com faixa: folhas em lança com borda clara e listras
      vasoTorno(S, [[0, 0], [0.15, 0], [0.165, 0.03], [0.2, 0.32], [0.205, 0.34], [0.225, 0.345], [0.228, 0.41], [0.205, 0.415], [0.19, 0.37]], '#d9714f', { rough: 0.85 });
      S(0.5, 0.5, 0, 1, '#f2e6d0', { rough: 0.85, geo: new T3.LatheGeometry([[0.1815, 0.15], [0.186, 0.152], [0.1925, 0.208], [0.189, 0.21]].map(([r, y]) => new T3.Vector2(r, y)), 26) });
      C(0.5, 0.5, 0.36, 0.195, 0.02, '#4b3826'); [[0.4, 0.62], [0.62, 0.62], [0.52, 0.66], [0.36, 0.48], [0.65, 0.46]].forEach(([u, v], i) => S(u, v, 0.385, 0.02, i % 2 ? '#d8d2c4' : '#b9b1a1', { sombra: false, geo: GEO.esferaLow }));
      const lanca = (larg, k) => forma('lanca' + k, () => { const g = new T3.PlaneGeometry(2, 1, 4, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, w = larg * (0.62 + 0.9 * y - 0.6 * y * y) * Math.pow(Math.max(0, 1 - Math.pow(y, 3.2)), 0.6), x = p.getX(i), gi = y * 0.7; p.setXYZ(i, x * w * Math.cos(gi), y, x * w * Math.sin(gi) + x * x * w * 0.35); } const n = g.index.array.length, v2 = new Uint16Array(n * 2); v2.set(g.index.array); for (let i = 0; i < n; i += 3) { v2[n + i] = g.index.array[i]; v2[n + i + 1] = g.index.array[i + 2]; v2[n + i + 2] = g.index.array[i + 1]; } g.setIndex(new T3.BufferAttribute(v2, 1)); g.computeVertexNormals(); const q = g.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, p.getX(i) * 3, 0.55, 0.8); return compartilhar(g); });
      const folha = quadroVivo('folhaEspada', 64, 256, c => { c.fillStyle = '#ffe98f'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#57a860'; c.fillRect(8, 0, 48, 256); for (let y = 0; y < 256; y += 9) { c.strokeStyle = y % 2 ? '#2f7d42' : '#83c67e'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(8, y); c.quadraticCurveTo(20, y - 7, 32, y); c.quadraticCurveTo(44, y + 7, 56, y - 2); c.stroke(); } });
      [[0, 0, 0.86, 0.02], [0.7, 0.07, 0.7, 0.16], [2, 0.08, 0.78, 0.15], [3.2, 0.08, 0.62, 0.2], [4.3, 0.075, 0.74, 0.17], [5.4, 0.085, 0.56, 0.24], [1.3, 0.12, 0.46, 0.34], [2.7, 0.12, 0.42, 0.36], [4.9, 0.12, 0.4, 0.38], [3.8, 0.11, 0.5, 0.3]].forEach(([a, r, h, inc], i) => {
        const f = folha(S(0.5 + Math.sin(a) * r, 0.5 + Math.cos(a) * r, 0.38, 1, '#ffffff', { rough: 0.5, geo: lanca(0.066, 0) })); f.scale.set(1, h, 1); f.rotation.order = 'YXZ'; f.rotation.set(inc, a, 0);
      });
    },
    luminaria({ C, S }) {   // v2.57: base em dois níveis, haste com anéis, cúpula de tecido plissado com vivos dourados, interruptor de corrente e fio
      const ouro = { metal: 0.8, rough: 0.25 };
      C(0.5, 0.5, 0, 0.17, 0.025, '#2b2d31', { metal: 0.6, rough: 0.35 }); C(0.5, 0.5, 0.025, 0.12, 0.022, '#c9a24a', ouro); S(0.5, 0.5, 0.045, 1, '#c9a24a', { ...ouro, geo: new T3.LatheGeometry([[0, 0], [0.06, 0], [0.03, 0.03], [0.016, 0.07], [0.016, 0.5], [0.028, 0.52], [0.028, 0.55], [0.016, 0.57], [0.014, 1.1], [0.026, 1.12], [0.03, 1.15], [0.012, 1.18], [0.012, 1.4], [0, 1.4]].map(([r, y]) => new T3.Vector2(r, y)), 18) });
      const n = 40, pl = new T3.CylinderGeometry(0.15, 0.235, 0.32, n * 2, 1, true), p = pl.attributes.position; for (let i = 0; i < p.count; i++) { const k = i % 2 ? 1.018 : 0.985; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } pl.computeVertexNormals();
      const cu = S(0.5, 0.5, 1.52, 1, '#f6e7b5', { geo: pl, emis: 0xffd98a, emisI: 0.75, rough: 0.9 }); cu.material.side = T3.DoubleSide;
      [[1.36, 0.236], [1.68, 0.151]].forEach(([z, r]) => S(0.5, 0.5, z, 1, '#c9a24a', { ...ouro, sombra: false, geo: aroDeitado(r, 0.008, 6, 40) })); [0, 2.09, 4.19].forEach(a => tubo(S, [[0.5, 0.5, 1.66], [0.5 + Math.cos(a) * 0.15, 0.5 + Math.sin(a) * 0.15, 1.675]], 0.005, '#c9a24a', ouro)); S(0.5, 0.5, 1.7, 0.022, '#c9a24a', ouro);
      S(0.5, 0.5, 1.47, 0.045, '#fff6d8', { emis: 0xffe8a0, emisI: 1, sombra: false }); C(0.57, 0.53, 1.24, 0.003, 0.17, '#c9a24a', { ...ouro, sombra: false }); S(0.57, 0.53, 1.235, 0.012, '#c9a24a', { ...ouro, geo: GEO.esferaLow }); tubo(S, [[0.5, 0.35, 0.012], [0.44, 0.22, 0.01], [0.54, 0.1, 0.01]], 0.008, '#2b2d31', { sombra: false, rough: 0.8 }, 0.008, 12);
    },
    bebedouro({ B, C, S }) {   // v2.58: bebedouro com nicho, torneiras de alavanca, pingadeira, garrafão com gomos e porta-copos
      const Cb = (u, v, z, r, h, c, op = {}) => S(u, v, z + h / 2, r, c, { ...op, geo: GEO.cil12, sz: h / r });
      const br = { rough: 0.4 }, sem = { sombra: false }, agua = { opac: 0.5, rough: 0.05, depthWrite: false };
      B(0.26, 0.26, 0, 0.48, 0.48, 0.04, '#59616d', br); B(0.25, 0.25, 0.04, 0.5, 0.5, 0.52, '#eef1f5', br); B(0.25, 0.25, 0.86, 0.5, 0.5, 0.1, '#eef1f5', br);
      B(0.25, 0.25, 0.54, 0.5, 0.33, 0.34, '#e3e8ee', br); [0.25, 0.71].forEach(u => B(u, 0.55, 0.54, 0.04, 0.2, 0.34, '#eef1f5', br)); B(0.29, 0.581, 0.56, 0.42, 0.003, 0.3, '#48505d', sem);   // nicho
      B(0.29, 0.58, 0.548, 0.42, 0.16, 0.018, '#aab2be', { metal: 0.4, rough: 0.4 }); for (let i = 0; i < 6; i++) B(0.32 + i * 0.063, 0.6, 0.5665, 0.03, 0.12, 0.002, '#3a414c', sem);
      [[0.4, '#e84a5f'], [0.6, '#2ea8e6']].forEach(([u, c]) => { B(u - 0.03, 0.58, 0.775, 0.06, 0.07, 0.05, '#f7f9fb', br); C(u, 0.63, 0.735, 0.013, 0.045, '#dfe4ea', br); const al = B(-0.02, 0, 0, 0.04, 0.075, 0.018, c, { rough: 0.35 }); fixo(pivo([al], u, 0.82, 0.635, 0.35)); S(u, 0.7515, 0.905, 0.013, c, { emis: c === '#e84a5f' ? 0xe84a5f : 0x2ea8e6, emisI: 0.5, ...sem }); });
      B(0.29, 0.7505, 0.09, 0.42, 0.004, 0.41, '#dbe1e8', { ...br, ...sem }); B(0.62, 0.754, 0.27, 0.025, 0.012, 0.1, '#9aa3b0', sem);                             // porta de baixo
      C(0.5, 0.5, 0.955, 0.17, 0.03, '#cfd6de', br);
      S(0.5, 0.5, 0.975, 1, '#8fd3f4', { ...agua, geo: new T3.LatheGeometry([[0.05, 0], [0.06, 0.05], [0.15, 0.1], [0.195, 0.15], [0.2, 0.2], [0.188, 0.215], [0.2, 0.23], [0.2, 0.29], [0.188, 0.305], [0.2, 0.32], [0.2, 0.38], [0.188, 0.395], [0.2, 0.41], [0.198, 0.46], [0.16, 0.495], [0.001, 0.5]].map(p => new T3.Vector2(...p)), 26) });
      C(0.5, 0.5, 1.1, 0.176, 0.22, '#5fbdf0', { opac: 0.45, rough: 0.05, depthWrite: false, ...sem }); [[0.44, 1.2], [0.55, 1.26], [0.5, 1.16]].forEach(([u, z]) => S(u, 0.56, z, 0.014, '#ffffff', { opac: 0.7, depthWrite: false, ...sem }));   // água e bolhas
      C(0.79, 0.5, 0.5, 0.045, 0.36, '#dfe8ef', { opac: 0.55, rough: 0.1 }); [0, 1, 2, 3, 4].forEach(i => Cb(0.79, 0.5, 0.52 + i * 0.05, 0.036, 0.042, '#ffffff', { rough: 0.6, ...sem })); B(0.745, 0.47, 0.84, 0.09, 0.06, 0.03, '#c5ccd5', br);   // porta-copos
    },
    tapete({ B, L, D: P }) {   // v2.65: kilim de losangos em três cores, com barra de triângulos, cordão e franja
      B(0.1, 0.16, 0, L - 0.2, P - 0.32, 0.016, '#b4533a', { sombra: false, rough: 1 });
      quadroVivo('tapeteKilim', 512, 448, c => {
        const W = 512, H = 448, los = (x, y, a, b, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.lineTo(x - a, y); c.fill(); };
        c.fillStyle = '#f3e6cd'; c.fillRect(0, 0, W, H); c.fillStyle = '#c4593c'; c.fillRect(0, 0, W, 50); c.fillRect(0, H - 50, W, 50);
        for (let x = 0; x < W; x += 32) [[50, -1], [H - 50, 1]].forEach(([y, s]) => { c.fillStyle = '#f3e6cd'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y + s * 24); c.lineTo(x + 32, y); c.fill(); });
        c.fillStyle = '#e3a645'; c.fillRect(0, 8, W, 7); c.fillRect(0, H - 15, W, 7); c.fillStyle = '#2f6d6b'; c.fillRect(0, 58, W, 6); c.fillRect(0, H - 64, W, 6);
        for (let j = 0; j < 3; j++) for (let i = 0; i <= 4; i++) { const x = i * 128 + (j % 2 ? 64 : 0), y = 122 + j * 102; los(x, y, 62, 50, ['#2f6d6b', '#c4593c', '#2f6d6b'][j]); los(x, y, 46, 37, '#f3e6cd'); los(x, y, 33, 27, '#e3a645'); los(x, y, 17, 14, '#8e3a2a'); los(x + 64, y, 10, 8, '#c4593c'); }
        for (let y = 0; y < H; y += 3) { c.fillStyle = y % 2 ? 'rgba(60,30,10,.09)' : 'rgba(255,255,255,.09)'; c.fillRect(0, y, W, 1.3); } ruido(c, W, H, 6000, 'rgba(60,30,10,.06)', 1.5);
      })(B(0.115, 0.17, 0.004, L - 0.23, P - 0.34, 0.021, '#ffffff', { sombra: false, rough: 1 }));
      for (let u = 0.125, i = 0; u < L - 0.12; u += 0.05, i++) [0.075, P - 0.17].forEach(v => B(u, v, 0, 0.02, 0.095, 0.01, i % 2 ? '#f4ead6' : '#e9dabd', { sombra: false }));
    },
    // ---- bem-estar da equipe ----
    puff({ S }) {   // v2.65: pufe de tricô: gomos em pé trançados, vivo em cima e embaixo, tampo com pregas e botão
      const cor = '#5f8f8a', vivo = '#3f6763', perfil = [[0, 0.015], [0.26, 0.015], [0.3, 0.05], [0.322, 0.13], [0.33, 0.21], [0.322, 0.29], [0.3, 0.36], [0.255, 0.4], [0.17, 0.416], [0.08, 0.41], [0, 0.4]];
      const g = new T3.LatheGeometry(perfil.map(([r, y]) => new T3.Vector2(r, y)), 72), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), y = q.getY(i), a = Math.atan2(z, x), r = Math.hypot(x, z); if (r < 0.01) continue; const k = 1 + 0.028 * Math.cos(a * 18) * (y > 0.4 ? 0.35 : 1); q.setX(i, x * k); q.setZ(i, z * k); if (y > 0.395) q.setY(i, y + 0.006 * Math.cos(a * 18)); }
      g.computeVertexNormals(); S(0.5, 0.5, 0, 1, cor, { geo: g, map: texTecido(), rough: 0.95 });
      S(0.5, 0.5, 0.375, 1, vivo, { geo: aroDeitado(0.3, 0.013, 6, 44), rough: 0.9 }); S(0.5, 0.5, 0.045, 1, vivo, { geo: aroDeitado(0.3, 0.015, 6, 44), rough: 0.9 });
      S(0.5, 0.5, 0.408, 0.034, vivo, { geo: GEO.esferaMed, sz: 0.5, sombra: false });
      tubo(S, [[0.79, 0.6, 0.3], [0.845, 0.62, 0.27], [0.83, 0.63, 0.22]], 0.012, '#8a5a34', { rough: 0.6 }, 0.012, 8);   // alça de couro
    },
    frigobar({ B, C, S }) {   // v2.49: frigobar retrô: porta com puxador cromado, dobradiças, ímãs e bebidas em cima
      const cromo = { metal: 0.85, rough: 0.2 };
      [[0.26, 0.26], [0.74, 0.26], [0.26, 0.7], [0.74, 0.7]].forEach(([u, v]) => C(u, v, 0, 0.03, 0.07, '#3a3d44'));
      B(0.18, 0.18, 0.06, 0.64, 0.56, 0.8, '#e4e9ee', { rough: 0.3 }); B(0.19, 0.738, 0.08, 0.62, 0.012, 0.76, '#59606b', { rough: 0.7, sombra: false });
      B(0.18, 0.748, 0.07, 0.64, 0.06, 0.78, '#f6f8fa', { rough: 0.28 });
      [0.44, 0.62].forEach(z => C(0.73, 0.83, z, 0.012, 0.05, '#c3c8cf', { deitadoV: true, ...cromo })); C(0.73, 0.852, 0.41, 0.014, 0.24, '#c3c8cf', cromo);
      [0.16, 0.74].forEach(z => B(0.165, 0.735, z, 0.03, 0.05, 0.05, '#9aa1ad', cromo));
      B(0.4, 0.81, 0.73, 0.16, 0.006, 0.035, '#c3c8cf', { ...cromo, sombra: false });                                      // plaquinha
      B(0.27, 0.81, 0.44, 0.13, 0.004, 0.15, '#ffe9a8', { sombra: false }); C(0.335, 0.814, 0.57, 0.014, 0.01, '#e84a5f', { deitadoV: true, sombra: false }); [0.54, 0.51, 0.48].forEach(z => B(0.29, 0.815, z, 0.08, 0.002, 0.008, '#b89a4a', { sombra: false }));   // bilhete
      C(0.52, 0.812, 0.53, 0.022, 0.01, '#2ea8e6', { deitadoV: true, sombra: false }); C(0.58, 0.812, 0.34, 0.02, 0.01, '#2fb36d', { deitadoV: true, sombra: false });
      B(0.26, 0.3, 0.86, 0.4, 0.26, 0.02, '#c98f5a', { map: texMadeira() });                                               // bandeja com garrafas
      [[0.33, '#2fb36d'], [0.45, '#ff9f1c'], [0.57, '#2ea8e6']].forEach(([u, c]) => { C(u, 0.42, 0.88, 0.036, 0.12, c, { rough: 0.2 }); S(u, 0.42, 1.0, 0.036, c, { rough: 0.2, sz: 0.7, geo: GEO.esferaLow }); C(u, 0.42, 1.01, 0.014, 0.06, c, { rough: 0.2 }); C(u, 0.42, 1.07, 0.018, 0.015, '#f7f4ee'); C(u, 0.42, 0.91, 0.0375, 0.05, '#f7f4ee', { sombra: false }); });
      C(0.73, 0.5, 0.86, 0.04, 0.08, '#e84a5f', { rough: 0.35 }); S(0.73, 0.545, 0.9, 1, '#e84a5f', { rough: 0.35, geo: new T3.TorusGeometry(0.025, 0.008, 6, 14) }).rotation.y = Math.PI / 2;
    },
    armario({ B, C, S }) {   // v2.35: armário de três portas com respiros, fechaduras, plaquinhas, rodapé e mochila em cima
      const azul = '#4f6d8a', claro = '#5f7fa0', m = { metal: 0.35, rough: 0.5 };
      B(0.13, 0.15, 0, 0.74, 0.44, 0.08, '#2f3a46', m);                                         // rodapé recuado
      B(0.1, 0.12, 0.08, 0.8, 0.5, 1.78, azul, m);                                               // corpo
      B(0.09, 0.11, 1.86, 0.82, 0.52, 0.03, '#46617c', m);                                       // tampo
      [0.12, 0.38, 0.64].forEach((u, i) => {
        B(u, 0.62, 0.11, 0.24, 0.015, 1.72, ['#7fa6c9', '#f0b64a', '#7fa6c9'][i], { metal: 0.25, rough: 0.45 });   // v2.70: a porta do meio em outra cor
        for (let k = 0; k < 5; k++) B(u + 0.05, 0.634, 1.48 + k * 0.05, 0.14, 0.005, 0.018, '#2f4255', { sombra: false });
        for (let k = 0; k < 3; k++) B(u + 0.05, 0.634, 0.2 + k * 0.05, 0.14, 0.005, 0.018, '#2f4255', { sombra: false });
        C(u + 0.195, 0.64, 0.95, 0.022, 0.02, '#c9ced6', { metal: 0.8, rough: 0.25, deitadoV: true });   // fechadura
        S(u + 0.195, 0.652, 0.95, 0.006, '#2f3a46', { sombra: false });
        quadroVivo('armarioNome' + i, 128, 72, c => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 128, 72); c.fillStyle = ['#e84a5f', '#3a6ea5', '#2f9e6a'][i]; c.fillRect(0, 0, 128, 14); c.beginPath(); c.arc(28, 44, 15, 0, 7); c.fill(); c.fillStyle = '#3a4250'; c.fillRect(54, 32, 58, 9); c.fillRect(54, 48, 38, 7); })(B(u + 0.045, 0.636, 1.27, 0.15, 0.004, 0.09, '#ffffff', { arred: false, sombra: false }));   // plaquinha do nome
        [0.3, 1.5].forEach(z => B(u + 0.005, 0.635, z, 0.012, 0.01, 0.08, '#3a4a5c', { sombra: false }));   // dobradiças
      });
      // v2.70: adesivos numa porta, recado em outra e um cadeado
      C(0.2, 0.639, 0.72, 0.045, 0.004, '#ffd166', { deitadoV: true, sombra: false }); C(0.2, 0.642, 0.72, 0.028, 0.004, '#e84a5f', { deitadoV: true, sombra: false }); B(0.235, 0.637, 0.56, 0.07, 0.004, 0.07, '#7ed6a5', { sombra: false });
      B(0.71, 0.637, 0.6, 0.1, 0.004, 0.11, '#fff1a8', { sombra: false }); [0, 1, 2].forEach(k => B(0.722, 0.642, 0.68 - k * 0.025, 0.07 - k * 0.015, 0.002, 0.008, '#8a7a4a', { sombra: false }));
      B(0.555, 0.655, 0.875, 0.045, 0.02, 0.045, '#e8b23a', { metal: 0.6, rough: 0.3, sombra: false });
      // mochila de academia deitada em cima, com alça
      const tx = texTecido();
      C(0.42, 0.37, 1.99, 0.1, 0.42, '#e8572f', { map: tx, rough: 0.9, deitadoU: true });
      [0.21, 0.63].forEach(u => C(u, 0.37, 1.99, 0.095, 0.012, '#c2461f', { map: tx, rough: 0.9, deitadoU: true }));
      tubo(S, [[0.3, 0.37, 2.07], [0.42, 0.4, 2.18], [0.54, 0.37, 2.07]], 0.01, '#2b2f36', { rough: 0.7 });
      B(0.3, 0.465, 1.95, 0.24, 0.006, 0.02, '#2b2f36', { sombra: false });                     // zíper
    },
    videogame({ B, S }) {   // TV com console (v2.24: cena de jogo na tela, nichos e dois controles)
      const m = texMadeira();
      B(0.08, 0.15, 0.06, 0.84, 0.45, 0.39, '#6b4a2f', { map: m }); [0.12, 0.82].forEach(u => [0.2, 0.5].forEach(v => B(u, v, 0, 0.06, 0.06, 0.06, '#3a2a20')));   // rack
      B(0.12, 0.596, 0.12, 0.36, 0.008, 0.27, '#2a1c13'); B(0.52, 0.596, 0.12, 0.36, 0.01, 0.27, '#7d5838', { map: m }); S(0.56, 0.612, 0.26, 0.012, '#c9a24a');
      B(0.16, 0.44, 0.14, 0.28, 0.175, 0.07, '#f2f4f7', { rough: 0.3 });                    // console
      B(0.2, 0.616, 0.172, 0.1, 0.002, 0.008, '#4fd1ff', { emis: 0x4fd1ff, emisI: 1, sombra: false });
      B(0.36, 0.3, 0.45, 0.28, 0.14, 0.02, '#22252b'); B(0.47, 0.32, 0.45, 0.06, 0.05, 0.16, '#22252b');   // pé da TV
      B(0.06, 0.3, 0.58, 0.88, 0.05, 0.56, '#15161a', { rough: 0.25 });                     // TV
      const tela = B(0.085, 0.352, 0.605, 0.83, 0.005, 0.51, '#ffffff', { emis: 0xffffff, emisI: 0.8, sombra: false });
      quadroVivo('jogoTv', 256, 156, g => {   // cena de um jogo de plataforma inventado
        const gr = g.createLinearGradient(0, 0, 0, 156); gr.addColorStop(0, '#3a3f9e'); gr.addColorStop(1, '#f28f6b'); g.fillStyle = gr; g.fillRect(0, 0, 256, 156);
        g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(196, 58, 20, 0, 7); g.fill();
        g.fillStyle = '#5b4a9e'; [[20, 60], [90, 44], [170, 70], [236, 50]].forEach(([x, h]) => { g.beginPath(); g.moveTo(x - 46, 130); g.lineTo(x, 130 - h); g.lineTo(x + 46, 130); g.fill(); });
        g.fillStyle = '#2f9e6a'; g.fillRect(0, 126, 100, 30); g.fillRect(132, 126, 124, 30); g.fillStyle = '#7be0a0'; g.fillRect(0, 126, 100, 6); g.fillRect(132, 126, 124, 6);
        [[72, 86, 46], [150, 72, 56]].forEach(([x, y, w]) => { g.fillStyle = '#c9743f'; g.fillRect(x, y, w, 11); g.fillStyle = '#f0a868'; g.fillRect(x, y, w, 4); });
        g.fillStyle = '#ffd166'; [[84, 72], [102, 72], [164, 58], [182, 58]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
        g.fillStyle = '#22d3ff'; g.fillRect(40, 104, 16, 16); g.fillStyle = '#ffe0bd'; g.fillRect(41, 92, 14, 12); g.fillStyle = '#ff5c7a'; g.fillRect(39, 88, 18, 6); g.fillStyle = '#1b2340'; g.fillRect(41, 120, 5, 6); g.fillRect(50, 120, 5, 6); g.fillRect(50, 96, 3, 4);
        g.fillStyle = '#b14be0'; g.beginPath(); g.arc(212, 118, 10, Math.PI, 0); g.fill(); g.fillRect(202, 118, 20, 8); g.fillStyle = '#fff'; g.fillRect(206, 114, 4, 5); g.fillRect(214, 114, 4, 5);
        g.fillStyle = 'rgba(10,14,40,.55)'; g.fillRect(6, 6, 84, 18); ['#ff5c7a', '#ff5c7a', '#ff5c7a', '#6a6f9a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(12 + i * 12, 11, 8, 8); }); g.fillStyle = '#ffd166'; g.fillRect(64, 11, 20, 8);
      })(tela);
      [[0.2, '#2b2d31', 0.3], [0.68, '#e84a5f', -0.4]].forEach(([u, c, r]) => { B(u, 0.46, 0.45, 0.13, 0.07, 0.025, c).rotation.y = r; [-0.05, 0.05].forEach(d => S(u + 0.065 + d * Math.cos(r), 0.52 - d * Math.sin(r), 0.462, 0.024, c)); S(u + 0.05, 0.485, 0.478, 0.011, '#f2f4f7'); S(u + 0.085, 0.485, 0.478, 0.009, '#ffd166'); });   // controles
      animar.push(() => { tela.material.emissiveIntensity = 0.78 + Math.sin(t * 5.3) * 0.05 + Math.sin(t * 1.7) * 0.06; });
    },
    pingpong({ B, C, S, L }) {   // v2.57: mesa oficial: aba lateral, cavaletes com rodinhas, rede com tela e suportes, raquetes redondas e bolinhas
      const aco = { metal: 0.6, rough: 0.35 };
      [0.34, L - 0.34].forEach(u => { [0.2, 0.8].forEach(v => { tubo(S, [[u - 0.12, v, 0.06], [u + 0.05, v, 0.7]], 0.02, '#2b2d31', aco); tubo(S, [[u + 0.12, v, 0.06], [u - 0.05, v, 0.7]], 0.02, '#2b2d31', aco); [-0.12, 0.12].forEach(d => C(u + d, v, 0.045, 0.045, 0.03, '#17181b', { deitadoV: true, rough: 0.8 })); }); [-0.12, 0.12].forEach(d => tubo(S, [[u + d, 0.2, 0.09], [u + d, 0.8, 0.09]], 0.016, '#2b2d31', aco)); });
      B(0.08, 0.11, 0.67, L - 0.16, 0.78, 0.045, '#20242b', aco); [[0.05, L / 2 - 0.055], [L / 2 + 0.005, L / 2 - 0.055]].forEach(([u, w]) => B(u, 0.08, 0.715, w, 0.84, 0.04, '#1f6f5a', { rough: 0.55 }));
      const br = { sombra: false }; [0.08, 0.904].forEach(v => B(0.05, v, 0.7555, L - 0.1, 0.016, 0.002, '#ffffff', br)); [0.05, L - 0.066].forEach(u => B(u, 0.08, 0.7555, 0.016, 0.84, 0.002, '#ffffff', br)); B(0.05, 0.4965, 0.7555, L - 0.1, 0.007, 0.002, '#ffffff', br);
      quadroVivo('redePing', 256, 48, g => { g.clearRect(0, 0, 256, 48); g.strokeStyle = 'rgba(35,40,50,.85)'; g.lineWidth = 1.4; for (let x = 0; x <= 256; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 48); g.stroke(); } for (let y = 2; y < 48; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } })(B(L / 2 - 0.002, 0.04, 0.76, 0.004, 0.92, 0.125, '#ffffff', { transp: true, depthWrite: false, sombra: false }));
      B(L / 2 - 0.008, 0.03, 0.882, 0.016, 0.94, 0.018, '#ffffff', { rough: 0.8 }); [0.02, 0.95].forEach(v => { B(L / 2 - 0.018, v, 0.7, 0.036, 0.03, 0.2, '#2f6fd8', { rough: 0.4 }); B(L / 2 - 0.03, v < 0.5 ? 0.03 : 0.9, 0.7, 0.06, 0.07, 0.02, '#2f6fd8', { rough: 0.4 }); });
      [[0.52, 0.36, '#d93a3a', 0.7], [L - 0.48, 0.66, '#23262d', -2.3]].forEach(([u, v, c, a]) => { const p = [C(0, 0, 0, 0.082, 0.012, '#c99a62', { rough: 0.7 }), C(0, 0, 0.012, 0.08, 0.006, c, { rough: 0.8 }), B(-0.014, 0.07, -0.004, 0.028, 0.105, 0.024, '#b07a45', { map: texMadeira() }), B(-0.03, 0.062, 0.008, 0.06, 0.018, 0.012, '#c99a62', { rough: 0.7 })]; fixo(pivo(p, u, 0.76, v, 0, a)); });
      [[0.78, 0.6, '#ffffff'], [L - 0.76, 0.33, '#ff9f1c']].forEach(([u, v, c]) => S(u, v, 0.778, 0.02, c, { geo: GEO.esferaMed, rough: 0.4 }));
    },
    // ring light com celular no tripé: acende forte quando você está ao vivo
    kitLive({ B, C, S }) {   // v2.21: tripé firme, anel de luz grande, celular, microfone e painel de luz ao fundo
      const preto = '#2b2d31', metal = { metal: 0.4, rough: 0.4 };
      const tripe = (u, v, h, abre) => {
        [0.5, 2.6, 4.7].forEach(a => { const x = u + Math.sin(a) * abre, y = v + Math.cos(a) * abre; tubo(S, [[u, v, 0.42], [(u + x) / 2, (v + y) / 2, 0.22], [x, y, 0.02]], 0.017, preto, metal); S(x, y, 0.022, 0.028, '#55595f', { geo: GEO.esferaLow }); });
        C(u, v, 0.36, 0.034, 0.1, '#55595f', metal); C(u, v, 0.4, 0.02, h - 0.4, preto, metal); C(u, v, h * 0.62, 0.03, 0.05, '#e8890c');
      };
      tripe(0.56, 0.56, 1.24, 0.26); tripe(0.24, 0.24, 1.2, 0.17);
      S(0.56, 0.555, 1.52, 1.36, '#3a3d43', { geo: GEO.anelLuz });                                    // aro escuro atrás da luz
      const anel = S(0.56, 0.59, 1.52, 1.3, '#fff6e0', { geo: GEO.anelLuz, emis: 0xfff1d0, emisI: 0.3, rough: 0.4 });
      C(0.56, 0.56, 1.2, 0.014, 0.2, preto, metal);
      B(0.478, 0.57, 1.37, 0.164, 0.025, 0.3, '#15161a', { rough: 0.25 });                            // celular no meio do anel
      B(0.49, 0.594, 1.39, 0.14, 0.006, 0.26, '#7cc4ea', { rough: 0.2, sombra: false });              // tela com a prévia da live
      S(0.56, 0.602, 1.5, 0.045, '#e0ac69', { geo: GEO.esferaLow, sy: 0.12, sombra: false }); B(0.5, 0.598, 1.395, 0.12, 0.006, 0.065, '#e76f51', { sombra: false });
      const rec = S(0.61, 0.602, 1.63, 0.012, '#ff2d48', { emis: 0xff2d48, emisI: 0 });
      tubo(S, [[0.56, 0.56, 1.0], [0.72, 0.62, 1.05], [0.82, 0.72, 1.16]], 0.011, preto, metal);      // braço do microfone
      S(0.83, 0.73, 1.21, 0.045, '#4a4d54', { geo: GEO.esferaLow, sz: 1.35, rough: 0.9 }); C(0.825, 0.725, 1.12, 0.026, 0.06, '#e8890c');
      const caixaLuz = B(0.06, 0.2, 1.16, 0.36, 0.1, 0.4, preto); caixaLuz.rotation.y = 0.35;
      const tela = B(0.085, 0.29, 1.185, 0.31, 0.02, 0.35, '#fffaf0', { rough: 0.6, sombra: false }); tela.rotation.y = 0.35; tela.position.x += 0.02;
      animar.push(() => {
        const vivo = st.aoVivo;
        anel.material.color.set(vivo ? '#fff6e0' : '#a7a39a');   // v2.22: apagado de verdade fora da live
        anel.material.emissiveIntensity = vivo ? 1.3 + Math.sin(t * 3) * 0.15 : 0.04;
        rec.material.emissiveIntensity = vivo && Math.sin(t * 5) > 0 ? 1.5 : 0;
      });
    },
    // ---- v1.32 · Pack Estilo ----
    poltrona({ B, C, S }) {
      const tx = texTecido(), cor = '#d9a13b', claro = '#e8b85a', pe = { rough: 0.5 };
      [[0.24, 0.26], [0.76, 0.26], [0.24, 0.74], [0.76, 0.74]].forEach(([u, v]) => C(u, v, 0, 0.028, 0.13, '#5b3d26', pe));
      B(0.16, 0.18, 0.13, 0.68, 0.64, 0.2, cor, { map: tx, rough: 0.95 });               // assento
      B(0.26, 0.3, 0.33, 0.48, 0.5, 0.08, claro, { map: tx, rough: 0.95 });              // almofada
      B(0.16, 0.12, 0.33, 0.68, 0.16, 0.62, cor, { map: tx, rough: 0.95 });              // encosto
      B(0.22, 0.2, 0.62, 0.56, 0.06, 0.26, claro, { map: tx, rough: 0.95 });             // almofada das costas
      [0.1, 0.76].forEach(u => B(u, 0.18, 0.13, 0.14, 0.64, 0.4, cor, { map: tx, rough: 0.95 }));   // braços
      // v1.84: botões do encosto, braços com tampo de madeira e almofadinha
      [0.38, 0.62].forEach(u => [0.72, 0.84].forEach(z => S(u, 0.285, z, 0.016, '#a87420', { sombra: false })));
      [0.1, 0.76].forEach(u => B(u + 0.01, 0.2, 0.53, 0.12, 0.6, 0.03, '#7a5233', { map: texMadeira() }));
      const al = B(0.56, 0.3, 0.41, 0.18, 0.08, 0.18, '#3a6fd8', { map: tx }); al.rotation.z = -0.25;
      [[0.24, 0.26], [0.76, 0.26], [0.24, 0.74], [0.76, 0.74]].forEach(([u, v]) => C(u, v, 0, 0.034, 0.025, '#c9a24a', { metal: 0.6, rough: 0.35 }));
    },
    cabideiro({ B, C, S }) {   // v2.30: cabideiro torneado de três pés com sobretudo, cachecol, chapéu e bolsa
      const m = { rough: 0.45, map: texMadeira() }, lat = { metal: 0.8, rough: 0.3 };
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5; tubo(S, [[0.5, 0.5, 0.2], [0.5 + Math.cos(a) * 0.12, 0.5 + Math.sin(a) * 0.12, 0.07], [0.5 + Math.cos(a) * 0.19, 0.5 + Math.sin(a) * 0.19, 0.015]], 0.022, '#5a3c24', m, 0.016); }
      C(0.5, 0.5, 0.12, 0.04, 0.12, '#5a3c24', m); C(0.5, 0.5, 0.22, 0.024, 1.46, '#6b4a2e', m);
      [0.26, 0.9, 1.5].forEach(z => C(0.5, 0.5, z, 0.034, 0.025, '#5a3c24', m));
      C(0.5, 0.5, 1.68, 0.03, 0.04, '#5a3c24', m); S(0.5, 0.5, 1.75, 0.045, '#5a3c24', m); S(0.5, 0.5, 1.81, 0.02, '#c9a24a', lat);
      [[Math.PI, 1.62], [0, 1.62], [Math.PI / 2, 1.58], [-Math.PI / 2, 1.58]].forEach(([a, z]) => {
        const c = Math.cos(a), s = Math.sin(a);
        tubo(S, [[0.5, 0.5, z - 0.04], [0.5 + c * 0.08, 0.5 + s * 0.08, z - 0.02], [0.5 + c * 0.12, 0.5 + s * 0.12, z + 0.05]], 0.011, '#c9a24a', lat); S(0.5 + c * 0.12, 0.5 + s * 0.12, z + 0.055, 0.018, '#c9a24a', lat);
      });
      const casaco = C(0.32, 0.5, 0.78, 1, 0.66, '#2f5d8a', { geo: new T3.CylinderGeometry(0.085, 0.135, 1, 14), rough: 0.9, map: texTecido() }); casaco.scale.z = 0.45;
      S(0.32, 0.5, 1.44, 0.09, '#2f5d8a', { sx: 1.15, sz: 0.5, sy: 0.5, rough: 0.9 });
      tubo(S, [[0.27, 0.53, 1.45], [0.31, 0.545, 1.3], [0.32, 0.55, 1.16]], 0.016, '#284f75', { rough: 0.9 }); tubo(S, [[0.37, 0.53, 1.45], [0.33, 0.545, 1.3], [0.32, 0.55, 1.16]], 0.016, '#284f75', { rough: 0.9 });   // lapelas
      [1.1, 1.0, 0.9].forEach(z => S(0.32, 0.562, z, 0.011, '#c9a24a', lat));
      [0.24, 0.4].forEach(u => B(u - 0.035, 0.552, 0.88, 0.07, 0.008, 0.012, '#284f75', { sombra: false }));
      const listra = (pts) => tubo(S, pts, 0.026, '#d94f4f', { rough: 0.9, map: texTecido() });
      listra([[0.62, 0.5, 1.65], [0.66, 0.52, 1.45], [0.65, 0.55, 1.22], [0.66, 0.56, 1.08]]); listra([[0.62, 0.5, 1.65], [0.6, 0.48, 1.4], [0.61, 0.45, 1.18]]);
      [[0.66, 0.56, 1.06], [0.61, 0.45, 1.16]].forEach(([u, v, z]) => B(u - 0.03, v - 0.012, z - 0.05, 0.06, 0.024, 0.05, '#f2e6d0', { rough: 0.9 }));
      C(0.5, 0.64, 1.5, 0.11, 0.012, '#3d3d46', { rough: 0.8 }); C(0.5, 0.64, 1.512, 0.07, 0.09, '#3d3d46', { rough: 0.8 }); C(0.5, 0.64, 1.515, 0.072, 0.022, '#8a5a2b', { rough: 0.6 });
      B(0.42, 0.3, 1.08, 0.16, 0.06, 0.2, '#b98a55', { rough: 0.6 }); tubo(S, [[0.44, 0.33, 1.27], [0.47, 0.35, 1.5], [0.5, 0.38, 1.56], [0.53, 0.35, 1.5], [0.56, 0.33, 1.27]], 0.008, '#8a5a2b', { rough: 0.6 });
    },
    costela({ C, S }) {   // palmeira de vaso, bem alta (v2.21: folhas mais compridas e bem mais leves)
      const vaso = C(0.5, 0.5, 0, 0.22, 0.42, '#d9c7a3', { rough: 0.95 });            // cachepô de palha
      for (let z = 0.06; z < 0.42; z += 0.09) C(0.5, 0.5, z, 0.225, 0.015, '#b89a6a', { rough: 1 });
      C(0.5, 0.5, 0.41, 0.2, 0.02, '#4b3826');
      const VERDES = ['#2c7d3b', '#358f45', '#419c4e', '#2f8a4a'], pt = (a, d, z) => [0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, z];
      for (let i = 0; i < 9; i++) {   // cada fronde é um arco com folhinhas dos dois lados
        const a = i * 2.4, alt = 1.2 + (i % 3) * 0.2, abre = 0.26 + (i % 2) * 0.09, P = [[0.02, 0.43], [abre * 0.3, alt * 0.72], [abre * 0.7, alt], [abre * 1.15, alt - 0.1]];
        tubo(S, P.map(([d, z]) => pt(a, d, z)), 0.012, '#6d8f3a', {}, 0.005);
        for (let k = 0; k < 7; k++) {
          const f = k / 6, d = abre * (0.35 + f * 0.8), z = alt * (0.78 + Math.sin(f * 2.3) * 0.22) - (f > 0.8 ? 0.06 : 0), comp = 0.12 - Math.abs(f - 0.4) * 0.07;
          [-1, 1].forEach(s => {
            const dir = a + s * 1.05, m = S(0.5 + Math.cos(a) * d + Math.cos(dir) * comp * 0.8, 0.5 + Math.sin(a) * d + Math.sin(dir) * comp * 0.8, z - 0.03, 1, VERDES[(i + k) % 4], { geo: GEO.folha, rough: 0.5 });
            m.scale.set(0.02, comp, 0.008); m.rotation.order = 'YXZ'; m.rotation.set(1.95, Math.PI / 2 - dir, 0);
          });
        }
      }
      copaBalanca(vaso, 0.415, 0.42, 0.022);   // v1.93: palmeira balançando
    },
    arco({ B, C, S }) {   // v2.59: luminária de arco com base de mármore veiado, haste que afina, cúpula redonda de latão por dentro e fio
      const ouro = { metal: 0.5, rough: 0.3 }, sem = { sombra: false }, L2 = (p, n = 26) => new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), n);
      S(0.24, 0.5, 0, 1, '#f1eee8', { rough: 0.2, geo: L2([[0.001, 0], [0.168, 0], [0.18, 0.012], [0.18, 0.075], [0.165, 0.09], [0.001, 0.09]].map(p => p), 30) }); [[0.12, 0.45, 0.3], [0.2, 0.4, 0.9]].forEach(([u, v, r]) => { const g = B(0, 0, 0, 0.13, 0.005, 0.001, '#a9a49c', sem); fixo(pivo([g], u, 0.0901, v, 0, r)); });
      C(0.24, 0.5, 0.09, 0.05, 0.02, '#c9a24a', ouro); C(0.24, 0.5, 0.11, 0.032, 0.1, '#b08a36', ouro); S(0.276, 0.5, 0.17, 0.014, '#e0bd68', { ...ouro, geo: GEO.esferaMed, ...sem });
      const pts = [[0.24, 0.5, 0.12], [0.225, 0.5, 0.7], [0.25, 0.5, 1.25], [0.36, 0.5, 1.66], [0.54, 0.5, 1.84], [0.72, 0.5, 1.8], [0.83, 0.5, 1.62]]; tubo(S, pts, 0.021, '#d1aa50', ouro, 0.013, 40); [[0.224, 0.5, 0.72], [0.365, 0.5, 1.67]].forEach(p => S(...p, 0.026, '#e0bd68', { ...ouro, geo: GEO.esferaMed }));
      tubo(S, [[0.83, 0.5, 1.62], [0.835, 0.5, 1.55], [0.835, 0.5, 1.5]], 0.006, '#23252a', sem, 0.006, 3); C(0.835, 0.5, 1.475, 0.03, 0.045, '#c9a24a', ouro);
      S(0.835, 0.5, 1.29, 1, '#30333a', { rough: 0.4, geo: L2([[0.19, 0], [0.186, 0.05], [0.16, 0.115], [0.11, 0.165], [0.03, 0.19], [0.001, 0.19]]) }); S(0.835, 0.5, 1.29, 1, '#f0c766', { ...sem, emis: 0xffd27a, emisI: 0.5, geo: L2([[0.001, 0.178], [0.1, 0.155], [0.15, 0.108], [0.176, 0.048], [0.18, 0.002]]) }); S(0.835, 0.5, 1.29, 1, '#d1aa50', { ...ouro, ...sem, geo: aroDeitado(0.187, 0.006, 5, 28) }); S(0.835, 0.5, 1.33, 0.058, '#fff6d8', { emis: 0xffe8a0, emisI: 1.1, geo: GEO.esferaMed, ...sem });
      tubo(S, [[0.07, 0.5, 0.02], [0.03, 0.48, 0.008], [0.02, 0.36, 0.008], [0.06, 0.24, 0.008]], 0.007, '#23252a', sem, 0.007, 8);
    },
    snacks({ B, C }) {   // máquina de lanches (v2.24: os produtos estavam escondidos atrás do fundo da vitrine)
      const verm = { rough: 0.4 }, vr = '#d8343f', cz = '#9aa1ad';
      B(0.12, 0.14, 0.05, 0.76, 0.56, 1.79, vr, verm); [0.16, 0.74].forEach(u => [0.2, 0.7].forEach(v => B(u, v, 0, 0.1, 0.08, 0.05, '#2b2d31')));
      const reto = { ...verm, arred: false }; B(0.12, 0.69, 0.05, 0.76, 0.15, 0.47, vr, reto); B(0.12, 0.69, 1.7, 0.76, 0.15, 0.14, vr, reto); B(0.12, 0.69, 0.52, 0.05, 0.15, 1.18, vr, reto); B(0.66, 0.69, 0.52, 0.22, 0.15, 1.18, vr, reto);   // moldura
      B(0.17, 0.7, 0.52, 0.49, 0.008, 1.18, '#fff6e0', { emis: 0xfff0c8, emisI: 0.35, sombra: false });   // fundo iluminado
      const cores = ['#f2c14e', '#2ea8e6', '#2fb36d', '#e84a5f', '#7b61ff', '#ff9f1c'];
      for (let r = 0; r < 4; r++) {
        const z = 0.55 + r * 0.285; B(0.17, 0.71, z, 0.49, 0.12, 0.012, cz, { metal: 0.6, sombra: false });
        for (let i = 0; i < 4; i++) { const u = 0.19 + i * 0.117, c = cores[(r * 4 + i * (r % 2 ? 5 : 1)) % 6];
          if (r === 0) { C(u + 0.045, 0.77, z + 0.012, 0.036, 0.13, c, { rough: 0.3, sombra: false }); C(u + 0.045, 0.77, z + 0.142, 0.03, 0.008, '#d5dbe2', { metal: 0.6, sombra: false }); }   // latinhas
          else { B(u, 0.755, z + 0.012, 0.092, 0.05, 0.16, c, { rough: 0.35, sombra: false }); B(u + 0.012, 0.806, z + 0.055, 0.068, 0.003, 0.06, '#fff6dc', { sombra: false }); B(u + 0.028, 0.809, z + 0.07, 0.036, 0.002, 0.03, cores[(r + i * 2 + 3) % 6], { sombra: false }); B(u, 0.76, z + 0.172, 0.092, 0.03, 0.012, c, { sombra: false }); } }   // pacotes
      }
      B(0.165, 0.836, 0.515, 0.5, 0.006, 1.19, '#dff2f8', { opac: 0.14, rough: 0.05, depthWrite: false, sombra: false });   // vidro
      B(0.7, 0.84, 1.36, 0.14, 0.008, 0.1, '#0f2a22', { emis: 0x2fd37a, emisI: 0.35, sombra: false });       // visor
      for (let i = 0; i < 9; i++) B(0.705 + (i % 3) * 0.048, 0.84, 1.27 - Math.floor(i / 3) * 0.052, 0.036, 0.01, 0.038, '#eef1f5', { sombra: false });
      B(0.72, 0.84, 1.03, 0.1, 0.01, 0.05, '#2b2d31'); B(0.735, 0.85, 1.05, 0.07, 0.003, 0.008, '#ffd166', { sombra: false }); C(0.77, 0.845, 0.92, 0.03, 0.02, '#c3cad1', { metal: 0.7, deitadoV: true });   // cartão e moedas
      B(0.19, 0.838, 0.16, 0.46, 0.01, 0.24, '#15171b'); B(0.21, 0.846, 0.27, 0.42, 0.008, 0.11, '#4b4f57', { rough: 0.3 });   // retirada
      quadroVivo('lanches', 320, 52, g => { g.fillStyle = '#fff3c4'; g.fillRect(0, 0, 320, 52); g.fillStyle = '#c4232f'; g.font = '800 38px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LANCHES', 160, 28); })(B(0.16, 0.838, 1.715, 0.68, 0.008, 0.11, '#ffffff', { emis: 0xffffff, emisI: 0.8, sombra: false }));
    },
    relogio({ B, C, S }) {   // relógio de pé
      const m = { map: texMadeira(), rough: 0.5 }, cor = '#6b3f22';
      B(0.27, 0.28, 0, 0.46, 0.4, 0.12, cor, m);                                       // pé
      B(0.31, 0.31, 0.12, 0.38, 0.32, 1.32, cor, m);                                   // corpo
      B(0.28, 0.29, 1.44, 0.44, 0.36, 0.42, cor, m);                                   // cabeça
      B(0.26, 0.27, 1.86, 0.48, 0.4, 0.06, '#5a3219', m);                              // coroa
      C(0.5, 0.66, 1.65, 0.15, 0.015, '#f6eedb', { deitadoV: true, rough: 0.6 });      // mostrador
      C(0.5, 0.665, 1.65, 0.165, 0.008, '#c9a24a', { deitadoV: true, metal: 0.8, rough: 0.3 });
      B(0.49, 0.68, 1.65, 0.02, 0.005, 0.1, '#2b2d31', { sombra: false }); B(0.5, 0.68, 1.64, 0.08, 0.005, 0.02, '#2b2d31', { sombra: false });
      B(0.38, 0.63, 0.4, 0.24, 0.01, 0.8, '#cfe8f0', { opac: 0.3, rough: 0.05, depthWrite: false, sombra: false });   // vidro do pêndulo
      C(0.5, 0.6, 0.85, 0.006, 0.35, '#c9a24a', { metal: 0.8 });
      C(0.5, 0.61, 0.62, 0.07, 0.02, '#e8b730', { deitadoV: true, metal: 0.9, rough: 0.2 });
    },
    lousa({ B, C, S }) {   // v2.58: quadro de recados com moldura de madeira, tripé, avisos escritos à mão, tachinhas e apagador
      const mad = { map: texMadeira(), rough: 0.55 }, sem = { sombra: false };
      [[0.2, 0.14], [0.8, 0.86]].forEach(([u, b]) => tubo(S, [[u, 0.355, 1.6], [(u + b) / 2, 0.44, 0.8], [b, 0.525, 0.015]], 0.022, '#b0793f', mad, 0.019, 4)); tubo(S, [[0.5, 0.35, 1.57], [0.5, 0.22, 0.8], [0.5, 0.09, 0.015]], 0.02, '#9a6833', mad, 0.018, 4);
      const g = [B(-0.4, -0.02, 0, 0.8, 0.04, 0.92, '#c08a4c', mad)], q = B(-0.36, 0.021, 0.04, 0.72, 0.006, 0.84, '#ffffff', { rough: 0.3, arred: false, ...sem });
      quadroVivo('quadroRecados', 432, 504, c => {
        c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 432, 504); c.fillStyle = '#2b5fa8'; c.font = '700 44px Nunito, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Recados', 28, 44); c.fillStyle = '#e84a5f'; c.fillRect(28, 72, 172, 6);
        const nota = (x, y, r, cor, ls) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(-54, -50, 116, 116); c.fillStyle = cor; c.fillRect(-58, -56, 116, 116); c.fillStyle = 'rgba(40,40,60,.72)'; ls.forEach((w, i) => c.fillRect(-42, -26 + i * 21, w, 6)); c.restore(); };
        nota(96, 156, -0.06, '#ffe37a', [80, 64, 74]); nota(226, 150, 0.05, '#ffb3cf', [70, 82, 40]); nota(354, 160, -0.03, '#a9def5', [82, 60, 70]); nota(110, 298, 0.05, '#bdeab0', [60, 80, 52]); nota(350, 306, 0.07, '#ffe37a', [74, 48, 80]);
        c.strokeStyle = '#2f9e5f'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(196, 340); c.lineTo(222, 304); c.lineTo(244, 322); c.lineTo(276, 262); c.stroke();
        c.fillStyle = '#3a4152'; [[60, 400, 200], [60, 432, 250], [60, 464, 150]].forEach(([x, y, w], i) => { c.strokeStyle = '#3a4152'; c.lineWidth = 4; c.strokeRect(28, y - 10, 20, 20); if (i < 2) { c.strokeStyle = '#2f9e5f'; c.beginPath(); c.moveTo(31, y); c.lineTo(38, y + 7); c.lineTo(52, y - 12); c.stroke(); } c.fillRect(x, y - 4, w, 7); });
      })(q);
      const t1 = [[-0.2, 0.7, '#e84a5f'], [0.017, 0.71, '#2ea8e6'], [0.23, 0.693, '#2fb36d'], [-0.176, 0.463, '#ff9f1c'], [0.223, 0.45, '#7b61ff']].map(([u, z, k]) => S(u, 0.034, z, 0.013, k, { geo: GEO.esferaLow, ...sem }));
      const b1 = B(-0.3, 0.02, -0.005, 0.6, 0.06, 0.02, '#a8743a', mad), ap = B(0.12, 0.028, 0.015, 0.11, 0.04, 0.032, '#3a4152', { rough: 0.8 }), cn = [['#e84a5f', -0.22], ['#2b5fa8', -0.08]].map(([k, u]) => { const x = C(u, 0.05, 0.024, 0.009, 0.1, k, { deitadoU: true, ...sem }); return x; });
      fixo(pivo([...g, q, ...t1, b1, ap, ...cn], 0.5, 0.7, 0.5, -0.09));
    },
    nichos({ B, C, S, L }) {   // estante de nichos com livros, plantinhas e cestos
      const m = { map: texMadeira(), rough: 0.55 }, cor = '#e8dcc6';
      B(0.1, 0.08, 0, L - 0.2, 0.03, 1.62, cor, m);                                    // fundo
      [0.1, L - 0.14].forEach(u => B(u, 0.08, 0, 0.04, 0.4, 1.62, cor, m));
      [0, 0.53, 1.06, 1.58].forEach(z => B(0.1, 0.08, z, L - 0.2, 0.4, 0.04, cor, m));
      const larg = (L - 0.28) / 4;
      for (let c = 1; c < 4; c++) B(0.14 + c * larg - 0.015, 0.08, 0.04, 0.03, 0.4, 1.54, cor, m);
      const cores = ['#d94f4f', '#3b7dd8', '#2fb36d', '#ff9f1c', '#7b61ff', '#2a9d8f'];
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) {
        const u0 = 0.14 + c * larg + 0.05, z0 = 0.04 + r * 0.53, tipo = (c + r * 2) % 3;
        if (tipo === 0) for (let i = 0; i < 5; i++) B(u0 + i * 0.065, 0.16, z0, 0.05, 0.26, 0.28 + rnd(c * 7 + r * 3 + i) * 0.12, cores[(c + r + i) % cores.length], { rough: 0.7 });
        else if (tipo === 1) { C(u0 + larg / 2 - 0.05, 0.3, z0, 0.08, 0.14, '#f2efe8', { rough: 0.6 }); S(u0 + larg / 2 - 0.05, 0.3, z0 + 0.22, 0.11, '#3fa34d', { geo: GEO.esferaLow, flat: true }); }
        else { B(u0, 0.14, z0, larg - 0.1, 0.32, 0.2, '#c9a46a', { rough: 1, map: texTecido(), quina: 0.015 }); B(u0 - 0.006, 0.134, z0 + 0.19, larg - 0.088, 0.332, 0.025, '#a8814a', { rough: 1, quina: 0.008 }); B(u0 + larg / 2 - 0.1, 0.461, z0 + 0.12, 0.1, 0.004, 0.035, '#6b4a2e', { sombra: false }); }
      }
    },
    // ---- v1.33: copa, verde e escritório ----
    mesaAlmoco({ B, C, S }) {   // v2.35: mesa de refeitório com cavaletes, tampo com borda, bancos, bandejas, porta-guardanapo e jarra
      const mad = { map: texMadeira() }, metal = { metal: 0.6, rough: 0.35 }, ferro = '#3d4047';
      [0.45, 2.55].forEach(u => {
        tubo(S, [[u, 0.64, 0.02], [u, 0.95, 0.7]], 0.03, ferro, metal); tubo(S, [[u, 1.36, 0.02], [u, 1.05, 0.7]], 0.03, ferro, metal);   // cavalete em A
        B(u - 0.03, 0.7, 0.67, 0.06, 0.6, 0.05, ferro, metal);
        B(u - 0.03, 0.2, 0.2, 0.06, 1.64, 0.05, ferro, metal);                                 // travessa baixa que segura os bancos
        [0.2, 1.78].forEach(v => B(u - 0.03, v, 0, 0.06, 0.06, 0.42, ferro, metal));
      });
      B(0.45, 0.97, 0.3, 2.1, 0.06, 0.05, ferro, metal);                                         // travessa do meio
      B(0.24, 0.54, 0.69, 2.52, 0.92, 0.035, '#b8935f', mad);                                    // borda
      B(0.25, 0.55, 0.72, 2.5, 0.9, 0.05, '#e8cfa6', mad);                                       // tampo
      [0.2, 1.6].forEach(v => B(0.18, v, 0.42, 2.64, 0.24, 0.06, '#c99c64', mad));              // bancos
      [[0.75, 0.78, '#e8902f'], [1.75, 0.78, '#2e9ba8'], [1.2, 1.22, '#2e9ba8'], [2.25, 1.22, '#e8902f']].forEach(([u, v, cor], k) => {
        B(u - 0.2, v - 0.14, 0.77, 0.4, 0.28, 0.02, cor, { rough: 0.5 });                       // bandeja
        C(u - 0.05, v, 0.79, 0.1, 0.012, '#f6f3ee', { rough: 0.3 });                             // prato
        S(u - 0.05, v, 0.81, 0.055, ['#e8a23a', '#7cb85a', '#d9573b'][k % 3], { rough: 0.6, sz: 0.4 });
        C(u + 0.12, v - 0.06, 0.79, 0.035, 0.08, '#f7f4ee', { rough: 0.4 });                    // copo
        B(u + 0.08, v + 0.05, 0.79, 0.08, 0.06, 0.012, '#c9ced6', { metal: 0.7, rough: 0.3 });   // talher
      });
      B(1.45, 0.95, 0.77, 0.12, 0.07, 0.11, '#c9ced6', metal);                                   // porta-guardanapo
      B(1.47, 0.96, 0.86, 0.08, 0.05, 0.05, '#ffffff', { rough: 0.8 });
      C(1.66, 0.99, 0.77, 0.02, 0.07, '#f7f4ee'); C(1.72, 0.99, 0.77, 0.02, 0.07, '#3a3f47');   // sal e pimenta
      C(0.95, 1.0, 0.77, 0.055, 0.12, '#f2a33a', { rough: 0.3 });                                // suco
      C(0.95, 1.0, 0.77, 0.06, 0.2, '#bfe3f2', { opac: 0.45, rough: 0.05, depthWrite: false });  // jarra
      tubo(S, [[1.01, 1.0, 0.93], [1.06, 1.0, 0.89], [1.01, 1.0, 0.82]], 0.01, '#bfe3f2', { opac: 0.6, rough: 0.05 });
    },
    microondas({ B, C, S, L }) {   // v2.58: bancada da copa com portas emolduradas, gavetas, rodapé, micro-ondas com visor, chaleira e canecas com asa
      const sem = { sombra: false }, inox = { metal: 0.65, rough: 0.28 }, br = '#f1ede4', cl = { rough: 0.5 };
      B(0.1, 0.16, 0, L - 0.2, 0.66, 0.09, '#3f444d', { rough: 0.7 }); B(0.06, 0.1, 0.09, L - 0.12, 0.76, 0.79, br, cl);
      const tampa = (u, z, w, h) => { B(u, 0.86, z, w, 0.02, h, '#f7f4ec', cl); const e = 0.045; B(u + e, 0.8805, z + e, w - 2 * e, 0.003, h - 2 * e, '#e3dccd', { ...cl, ...sem }); };
      const pux = (u, z, w) => { tubo(S, [[u, 0.88, z], [u + 0.01, 0.91, z], [u + w - 0.01, 0.91, z], [u + w, 0.88, z]], 0.008, '#a8874e', { ...inox, ...sem }, 0.008, 8); };
      tampa(0.09, 0.12, 0.59, 0.72); tampa(0.7, 0.12, 0.59, 0.72); pux(0.52, 0.74, 0.11); pux(0.75, 0.74, 0.11);
      [0.12, 0.365, 0.61].forEach(z => { tampa(1.31, z, 0.6, 0.23); pux(1.54, z + 0.115, 0.14); });
      B(0.03, 0.06, 0.88, L - 0.06, 0.88, 0.05, '#4b4f57', { rough: 0.35 }); B(0.03, 0.06, 0.93, L - 0.06, 0.025, 0.1, '#565b64', { rough: 0.35 });   // tampo e frontão
      for (let i = 0; i < 26; i++) B(0.08 + rnd(i * 3) * (L - 0.2), 0.12 + rnd(i * 3 + 1) * 0.74, 0.9302, 0.014, 0.01, 0.0012, i % 2 ? '#6d727b' : '#363a41', sem);   // grãos do granito
      B(0.18, 0.2, 0.945, 0.78, 0.48, 0.42, '#e6e9ec', { rough: 0.35, quina: 0.02 }); [0.23, 0.87].forEach(u => [0.25, 0.62].forEach(v => C(u, v, 0.93, 0.022, 0.018, '#2b2d31', sem)));
      B(0.2, 0.68, 0.965, 0.56, 0.022, 0.38, '#24272d', { rough: 0.3 }); B(0.245, 0.7025, 1.01, 0.44, 0.002, 0.285, '#0f1216', { rough: 0.08, ...sem }); B(0.275, 0.705, 1.03, 0.38, 0.001, 0.245, '#4a3d2c', { emis: 0xffb75a, emisI: 0.25, ...sem });
      tubo(S, [[0.725, 0.7, 1.0], [0.725, 0.735, 1.015], [0.725, 0.735, 1.295], [0.725, 0.7, 1.31]], 0.011, '#d3d8df', { ...inox, ...sem }, 0.011, 10);
      B(0.775, 0.68, 0.965, 0.17, 0.02, 0.38, '#30343b', { rough: 0.4 }); B(0.79, 0.701, 1.27, 0.14, 0.002, 0.052, '#0d1512', { emis: 0x46e08a, emisI: 0.5, ...sem });
      for (let i = 0; i < 9; i++) B(0.793 + (i % 3) * 0.046, 0.701, 1.1 + Math.floor(i / 3) * 0.048, 0.036, 0.004, 0.034, '#8d949f', sem); B(0.793, 0.701, 1.0, 0.128, 0.004, 0.06, '#c9ced6', sem);
      for (let i = 0; i < 6; i++) B(0.9605, 0.28 + i * 0.045, 1.2, 0.002, 0.026, 0.09, '#9aa1ab', sem);                                                       // respiros do lado
      { const g = [[0.001, 0], [0.115, 0], [0.12, 0.02], [0.108, 0.12], [0.075, 0.19], [0.045, 0.205], [0.02, 0.212], [0.018, 0.232], [0.001, 0.24]]; S(1.3, 0.42, 0.945, 1, '#d9573b', { rough: 0.3, geo: new T3.LatheGeometry(g.map(p => new T3.Vector2(...p)), 22) }); C(1.3, 0.42, 0.93, 0.125, 0.02, '#2b2d31');
        tubo(S, [[1.4, 0.44, 1.03], [1.46, 0.455, 1.08], [1.49, 0.462, 1.13]], 0.022, '#d9573b', { rough: 0.3 }, 0.012, 6); tubo(S, [[1.245, 0.41, 1.14], [1.2, 0.4, 1.22], [1.3, 0.42, 1.26], [1.375, 0.435, 1.19]], 0.012, '#2b2d31', {}, 0.012, 10); }   // chaleira
      [[1.62, 0.5, '#ffffff'], [1.75, 0.38, '#2ea8e6'], [1.8, 0.62, '#f2c14e']].forEach(([u, v, c]) => { S(u, v, 0.93, 1, c, { rough: 0.35, geo: new T3.LatheGeometry([[0.001, 0], [0.036, 0], [0.043, 0.02], [0.045, 0.1], [0.039, 0.1], [0.037, 0.03], [0.001, 0.026]].map(p => new T3.Vector2(...p)), 16) }); tubo(S, [[u + 0.042, v, 1.01], [u + 0.075, v, 1.0], [u + 0.072, v, 0.965], [u + 0.042, v, 0.955]], 0.007, c, { rough: 0.35, sombra: false }, 0.007, 8); });
    },
    bistro({ B, C, S }) {   // v2.57: mesa de mármore com aro dourado e pé de ferro torneado, banquetas com estofado e apoio, café, croissant e flor
      const ferro = { metal: 0.55, rough: 0.4 }, ouro = { metal: 0.75, rough: 0.28 }, torno = (u, v, z, pts, cor, op, n = 20) => S(u, v, z, 1, cor, { ...op, geo: new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), n) });
      torno(0.5, 0.5, 0, [[0, 0], [0.2, 0], [0.205, 0.02], [0.12, 0.045], [0.05, 0.08], [0.032, 0.14], [0.045, 0.3], [0.028, 0.36], [0.026, 0.8], [0.05, 0.86], [0.14, 0.96], [0.14, 0.975], [0, 0.975]], '#2b2d31', ferro);
      [0.3, 0.86].forEach(z => C(0.5, 0.5, z, 0.05, 0.018, '#c9a24a', ouro)); C(0.5, 0.5, 0.975, 0.305, 0.04, '#f1ece3', { rough: 0.25 }); S(0.5, 0.5, 0.995, 1, '#c9a24a', { ...ouro, geo: aroDeitado(0.303, 0.014, 6, 36) });
      [[0.38, 0.62, 0.5, 0.52], [0.5, 0.36, 0.64, 0.44], [0.56, 0.66, 0.7, 0.55]].forEach(([a, b, c, d]) => tubo(S, [[a, b, 1.0145], [(a + c) / 2 + 0.02, (b + d) / 2, 1.0145], [c, d, 1.0145]], 0.0035, '#c4bcae', { sombra: false }));   // veios
      C(0.42, 0.42, 1.015, 0.075, 0.01, '#ffffff', { rough: 0.3 }); C(0.42, 0.42, 1.025, 0.042, 0.06, '#ffffff', { geo: GEO.xicara, rough: 0.3 }); C(0.42, 0.42, 1.079, 0.037, 0.008, '#6b4226', { sombra: false }); S(0.47, 0.42, 1.055, 1, '#ffffff', { rough: 0.3, geo: new T3.TorusGeometry(0.018, 0.006, 5, 10) });
      vaporXicara(S, 0.42, 0.42, 1.12);
      C(0.62, 0.6, 1.015, 0.085, 0.01, '#e9f2f1', { rough: 0.3 }); for (let i = 0; i < 5; i++) { const a = -1.0 + i * 0.5, g = S(0.62 + Math.sin(a) * 0.045, 0.625 - Math.cos(a) * 0.045, 1.045, 0.034 - Math.abs(i - 2) * 0.006, i % 2 ? '#c9853c' : '#dda050', { geo: GEO.esferaMed, rough: 0.7, sz: 0.85, sx: 0.75, sy: 1.1 }); g.rotation.y = -a; }
      C(0.6, 0.38, 1.015, 0.026, 0.1, '#bfe3ec', { opac: 0.55, rough: 0.1, depthWrite: false }); tubo(S, [[0.6, 0.38, 1.03], [0.6, 0.38, 1.18]], 0.004, '#3f9a4b'); [0, 1, 2, 3, 4].forEach(i => { const a = i * 1.257; S(0.6 + Math.cos(a) * 0.024, 0.38, 1.195 + Math.sin(a) * 0.024, 0.018, '#f472b6', { geo: GEO.tacha, sy: 0.6 }); }); S(0.6, 0.39, 1.195, 0.014, '#ffd166', { geo: GEO.esferaLow });
      [[0.12, 0.85], [0.88, 0.15]].forEach(([u, v]) => {
        torno(u, v, 0, [[0, 0], [0.112, 0], [0.115, 0.015], [0.04, 0.035], [0.02, 0.06], [0.018, 0.6], [0.05, 0.635], [0, 0.635]], '#2b2d31', ferro, 20); S(u, v, 0.27, 1, '#c9a24a', { ...ouro, geo: aroDeitado(0.085, 0.009, 6, 26) }); [0, 1.57].forEach(a => { const h = C(u, v, 0.27, 0.007, 0.17, '#c9a24a', { ...ouro, deitadoU: true }); h.rotation.y = a; });
        torno(u, v, 0.625, [[0, 0], [0.12, 0], [0.142, 0.012], [0.145, 0.035], [0.13, 0.058], [0.07, 0.066], [0, 0.064]], '#c9a24a', { map: texTecido(), rough: 0.8 }); S(u, v, 0.637, 1, '#8a6a24', { rough: 0.7, geo: aroDeitado(0.143, 0.006, 6, 30) }); S(u, v, 0.689, 0.012, '#8a6a24', { geo: GEO.tacha });
      });
    },
    jardim({ B, C, S, L }) {   // jardim vertical (v2.24: folhas de verdade, floreiras à vista e regador no pé)
      const mad = { map: texMadeira(), rough: 0.6 };
      B(0.06, 0.04, 0, L - 0.12, 0.08, 2.24, '#5b4532', mad);
      [0.06, L - 0.12].forEach(u => B(u, 0.04, 0, 0.06, 0.16, 2.24, '#7a5a3c', mad)); [0, 2.18].forEach(z => B(0.06, 0.04, z, L - 0.12, 0.16, 0.06, '#7a5a3c', mad));
      let sm = 7; const ac = () => (sm = (sm * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) ac();
      const tons = [['#2f8f43', '#3fa34d', '#57c065'], ['#7cc46a', '#9ad67a', '#5fae55'], ['#2d7a3e', '#1f6b3a', '#3a8f4c']];
      for (let k = 0; k < 4; k++) {   // quatro fileiras de floreiras com folhagem caindo
        const z = 0.24 + k * 0.5; B(0.14, 0.12, z, L - 0.28, 0.14, 0.1, '#8a6a48', mad);
        for (let i = 0, n = Math.round((L - 0.3) / 0.027); i < n; i++) {
          const u = 0.17 + ac() * (L - 0.34), cai = ac(), cs = tons[(Math.floor(u * 1.7) + k) % 3], comp = 0.085 + ac() * 0.065;
          const f = S(u, 0.2 + ac() * 0.1, z + 0.17 + (0.5 - cai) * 0.28, 1, cs[Math.floor(ac() * 3)], { geo: GEO.folha, rough: 0.7 });
          f.scale.set(comp * 0.42, comp, 0.014); f.rotation.order = 'YXZ'; f.rotation.set(0.35 + cai * 2.2, (ac() - 0.5) * 1.5, (ac() - 0.5) * 0.8);
        }
        for (let i = 0; i < 4; i++) { const u = 0.3 + ac() * (L - 0.6), c = ['#e84a5f', '#f2c14e', '#f7a8c4', '#ffffff'][(i + k) % 4], zf = z + 0.2 + ac() * 0.08; for (let p = 0; p < 5; p++) S(u + Math.sin(p * 1.257) * 0.026, 0.335, zf + Math.cos(p * 1.257) * 0.026, 0.02, c, { sz: 0.45, geo: GEO.folha, sombra: false }); S(u, 0.345, zf, 0.014, '#ff9f1c', { geo: GEO.folha, sombra: false }); }
      }
      const az = '#2ea8e6', ur = L - 0.36, vr = 0.55; C(ur, vr, 0, 0.09, 0.16, az, { rough: 0.35 }); C(ur, vr, 0.155, 0.075, 0.012, '#1f7fb3');   // regador
      tubo(S, [[ur - 0.08, vr, 0.05], [ur - 0.16, vr, 0.12], [ur - 0.21, vr, 0.2]], 0.018, az, { rough: 0.35 }, 0.012); S(ur - 0.22, vr, 0.21, 0.03, '#1f7fb3', { sy: 0.7 });
      tubo(S, [[ur + 0.085, vr, 0.04], [ur + 0.15, vr, 0.1], [ur + 0.1, vr, 0.2], [ur, vr, 0.23], [ur - 0.05, vr, 0.165]], 0.012, az, { rough: 0.35 });
    },
    impressora({ B, C, S }) {   // v2.58: multifuncional com alimentador de folhas, painel inclinado, saída rebaixada, três bandejas e rodízios
      const br = { rough: 0.42 }, esc = { rough: 0.5 }, sem = { sombra: false };
      [0.18, 0.82].forEach(u => [0.22, 0.78].forEach(v => { C(u, v, 0.03, 0.03, 0.03, '#1b1d21', { deitadoU: true }); }));
      B(0.12, 0.15, 0.06, 0.76, 0.7, 0.5, '#4a515d', esc);
      [0.09, 0.245, 0.4].forEach((z, i) => { B(0.135, 0.845, z, 0.73, 0.022, 0.14, '#5a6270', esc); B(0.4, 0.8675, z + 0.045, 0.2, 0.002, 0.038, '#23272e', sem); B(0.4, 0.865, z + 0.08, 0.2, 0.018, 0.01, '#8b94a2', sem); B(0.17, 0.8675, z + 0.05, 0.05, 0.002, 0.04, '#f3f1ea', sem); B(0.8, 0.8675, z + 0.055, 0.02, 0.002, 0.028, i ? '#f3f1ea' : '#ffb347', sem); });
      B(0.1, 0.12, 0.56, 0.8, 0.76, 0.17, '#eceff3', br); B(0.1, 0.12, 0.73, 0.8, 0.3, 0.17, '#eceff3', br); B(0.1, 0.42, 0.73, 0.1, 0.46, 0.17, '#eceff3', br); B(0.8, 0.42, 0.73, 0.1, 0.46, 0.17, '#eceff3', br);
      B(0.2, 0.42, 0.7302, 0.6, 0.44, 0.003, '#3a404a', sem); { const a = B(-0.25, 0, 0, 0.5, 0.36, 0.02, '#c9cfd7', br); fixo(pivo([a], 0.5, 0.735, 0.44, -0.12)); [0, 1, 2].forEach(k => { const f = B(-0.2 + k * 0.006, 0, 0.022 + k * 0.004, 0.4, 0.3, 0.003, k === 2 ? '#ffffff' : '#f1efe8', sem), l = k === 2 ? [0, 1, 2, 3].map(q => B(-0.15, 0.05 + q * 0.05, 0.0335, q === 0 ? 0.16 : 0.3, 0.014, 0.001, q ? '#aab4c4' : '#3a86ff', sem)) : []; fixo(pivo([f, ...l], 0.5, 0.735, 0.46, -0.12)); }); }   // folhas prontas
      B(0.1, 0.12, 0.9, 0.8, 0.74, 0.07, '#f6f8fa', br); B(0.115, 0.13, 0.968, 0.77, 0.72, 0.008, '#59616d', sem);                                                        // vidro do scanner
      B(0.13, 0.14, 0.976, 0.74, 0.62, 0.05, '#e2e6eb', br); B(0.13, 0.14, 1.026, 0.26, 0.6, 0.09, '#d5dae1', br); { const f = B(0, 0, 0, 0.36, 0.44, 0.014, '#c5ccd5', br), p = B(0.02, 0.02, 0.015, 0.31, 0.4, 0.01, '#ffffff', sem); f.parent; const g = pivo([f, p], 0.38, 1.05, 0.22); g.rotation.z = 0.2; fixo(g); }   // alimentador com folhas
      { const p = B(-0.15, 0, 0, 0.3, 0.13, 0.022, '#2a2e35', { rough: 0.4 }), t1 = quadroVivo('impressoraTela', 256, 112, c => { c.fillStyle = '#12304f'; c.fillRect(0, 0, 256, 112); [['#3a86ff', 12], ['#2fb36d', 72], ['#ff9f1c', 132]].forEach(([k, x]) => { c.fillStyle = k; c.fillRect(x, 16, 50, 50); c.fillStyle = '#fff'; c.fillRect(x + 14, 30, 22, 6); c.fillRect(x + 14, 42, 22, 6); }); c.fillStyle = '#9fd3ec'; c.fillRect(12, 80, 170, 10); c.fillStyle = '#2fd07a'; c.beginPath(); c.arc(222, 42, 18, 0, 7); c.fill(); }); const v = new T3.Mesh(GEO.plano, material('#ffffff', { rough: 0.3 })); v.rotation.x = -Math.PI / 2; v.scale.set(0.27, 0.1, 1); v.position.set(0, 0.0235, 0.065); p.parent.add(v); t1(v); fixo(pivo([p, v], 0.62, 0.925, 0.855, 0.6)); }
      C(0.85, 0.884, 0.65, 0.012, 0.008, '#2fd07a', { emis: 0x2fd07a, emisI: 1, deitadoV: true, ...sem }); for (let i = 0; i < 5; i++) B(0.9005, 0.3 + i * 0.05, 0.62, 0.002, 0.028, 0.08, '#aeb5bf', sem);
    },
    reciclagem({ B, C, S }) {   // v2.57: três coletores nas cores certas (papel, plástico, metal), com abertura própria, nome, símbolo e pedal
      B(0.05, 0.22, 0.02, 0.9, 0.56, 0.04, '#3a3f47', { metal: 0.4, rough: 0.5 }); [[0.1, 0.27], [0.86, 0.27], [0.1, 0.72], [0.86, 0.72]].forEach(([u, v]) => C(u + 0.02, v, 0, 0.026, 0.03, '#17181b'));
      [['#2f7fd1', '#235f9f', 'PAPEL'], ['#dc3d3d', '#ab2a2a', 'PLÁSTICO'], ['#f0b92e', '#c08f14', 'METAL']].forEach(([cor, esc, nome], k) => {
        const u = 0.065 + k * 0.294, m = u + 0.141; B(u, 0.25, 0.06, 0.282, 0.5, 0.6, cor, { rough: 0.45, quina: 0.03 }); B(u + 0.006, 0.244, 0.62, 0.27, 0.512, 0.03, esc, { rough: 0.5 });
        perfilU(S, [[0.24, 0.65], [0.24, 0.73], [0.36, 0.84], [0.6, 0.84], [0.76, 0.73], [0.76, 0.65]], u, 0.282, cor, { rough: 0.42 }, 0.015);   // tampa com frente inclinada
        const boca = k === 0 ? B(-0.095, -0.012, 0, 0.19, 0.024, 0.006, '#17181b', { sombra: false }) : C(0, 0, 0, k === 1 ? 0.062 : 0.042, 0.006, '#17181b', { sombra: false }), aro = k === 0 ? B(-0.108, -0.026, -0.003, 0.216, 0.052, 0.006, esc, { sombra: false }) : C(0, 0, -0.003, k === 1 ? 0.076 : 0.056, 0.006, esc, { sombra: false }); fixo(pivo([aro, boca], m, 0.803, 0.686, 0.602));
        quadroVivo('recicla' + k, 160, 200, g => { g.fillStyle = cor; g.fillRect(0, 0, 160, 200); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(4, 4, 152, 192, 16); g.fill(); g.fillStyle = esc; g.font = '800 ' + (k === 1 ? 27 : 33) + 'px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText(nome, 80, 178); g.strokeStyle = cor; g.lineWidth = 17; g.lineJoin = 'round';
          for (let i = 0; i < 3; i++) { g.save(); g.translate(80, 84); g.rotate(i * Math.PI * 2 / 3); g.beginPath(); g.moveTo(-25, -38); g.lineTo(16, -38); g.stroke(); g.fillStyle = cor; g.beginPath(); g.moveTo(14, -60); g.lineTo(44, -34); g.lineTo(8, -17); g.fill(); g.restore(); } })(S(m, 0.7525, 0.38, 1, '#ffffff', { rough: 0.5, sombra: false, geo: new T3.PlaneGeometry(0.2, 0.25) }));
        B(m - 0.05, 0.75, 0.085, 0.1, 0.06, 0.018, '#2b2d31', { rough: 0.5 });
      });
    },
    // ---- v1.34 · Pack Escritório Completo ----
    quadroBranco({ B, C, S, L }) {   // v2.59: quadro branco com moldura fina, quinas pretas, metas escritas à mão, folhas com ímãs, canaleta e rodízios
      const alu = { metal: 0.45, rough: 0.4 }, sem = { sombra: false };
      [0.16, L - 0.16].forEach(u => {
        tubo(S, [[u, 0.16, 0.085], [u, 0.3, 0.1], [u, 0.5, 0.12], [u, 0.7, 0.1], [u, 0.84, 0.085]], 0.02, '#8b93a0', alu, 0.02, 10); [0.17, 0.83].forEach(v => { [-0.017, 0.017].forEach(d => C(u + d, v, 0.036, 0.036, 0.018, '#1d1f24', { deitadoU: true })); C(u, v, 0.05, 0.013, 0.04, '#8b93a0', alu); });
        B(u - 0.02, 0.475, 0.11, 0.04, 0.045, 1.68, '#a7aeb9', alu); B(u - 0.022, 0.472, 1.78, 0.044, 0.05, 0.02, '#23262c'); C(u, 0.53, 1.22, 0.028, 0.02, '#23262c', { deitadoV: true });
      });
      B(0.18, 0.485, 0.34, L - 0.36, 0.025, 0.03, '#8b93a0', alu); B(0.1, 0.5, 0.74, L - 0.2, 0.035, 0.98, '#b9c0ca', alu);
      quadroVivo('quadroBrancoArte', 720, 380, c => {
        c.fillStyle = '#fcfcfa'; c.fillRect(0, 0, 720, 380); c.lineCap = c.lineJoin = 'round'; c.textBaseline = 'middle'; c.fillStyle = '#2b5fa8'; c.font = '700 40px Nunito, sans-serif'; c.fillText('Metas do mês', 30, 40); c.strokeStyle = '#e84a5f'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 68); c.quadraticCurveTo(150, 60, 268, 70); c.stroke();
        c.strokeStyle = '#3a4152'; c.lineWidth = 4; c.beginPath(); c.moveTo(42, 110); c.lineTo(40, 330); c.lineTo(330, 332); c.stroke(); [[60, 70, '#2b5fa8'], [124, 110, '#2fb36d'], [188, 146, '#f2a93b'], [252, 190, '#e84a5f']].forEach(([x, h, k]) => { c.fillStyle = k; c.globalAlpha = 0.85; c.fillRect(x, 328 - h, 44, h); c.globalAlpha = 1; });
        c.strokeStyle = '#2f9e5f'; c.lineWidth = 6; c.beginPath(); c.moveTo(66, 236); c.lineTo(146, 196); c.lineTo(206, 160); c.lineTo(290, 104); c.moveTo(262, 104); c.lineTo(290, 104); c.lineTo(286, 132); c.stroke();
        ['Mais clientes', 'Nova equipe', 'Abrir filial'].forEach((s, i) => { const y = 120 + i * 48; c.strokeStyle = '#3a4152'; c.lineWidth = 3.5; c.strokeRect(372, y - 13, 26, 26); if (i < 2) { c.strokeStyle = '#2f9e5f'; c.lineWidth = 6; c.beginPath(); c.moveTo(376, y); c.lineTo(384, y + 9); c.lineTo(404, y - 16); c.stroke(); } c.fillStyle = '#3a4152'; c.font = '600 27px Nunito, sans-serif'; c.fillText(s, 412, y + 1); });
        c.strokeStyle = '#e84a5f'; c.lineWidth = 4; c.beginPath(); c.ellipse(488, 217, 92, 24, -0.03, 0, 7); c.stroke(); c.fillStyle = '#2b5fa8'; c.fillRect(372, 300, 150, 5); c.fillRect(372, 322, 104, 5);
      })(B(0.13, 0.5355, 0.77, L - 0.26, 0.004, 0.92, '#ffffff', { rough: 0.22, arred: false, ...sem }));
      [[0.1, 0.74], [L - 0.155, 0.74], [0.1, 1.665], [L - 0.155, 1.665]].forEach(([u, z]) => B(u - 0.004, 0.496, z - 0.004, 0.063, 0.045, 0.063, '#23262c'));
      [['#fff3c4', L - 0.42, 1.2, -0.06], ['#dff0fb', L - 0.44, 0.9, 0.05]].forEach(([k, u, z, r], i) => { const f = B(0, 0, 0, 0.2, 0.002, 0.24, k, sem); f.rotation.y = 0; const ls = [0, 1, 2, 3].map(q => B(0.03, 0.002, 0.18 - q * 0.04, 0.14 - (q % 2) * 0.05, 0.001, 0.01, '#7c869a', sem)), im = S(0.1, 0.008, 0.215, 0.015, i ? '#e84a5f' : '#2b5fa8', { geo: GEO.esferaMed, sy: 0.5, ...sem }), g = pivo([f, ...ls, im], u, z, 0.541); g.rotation.z = r; fixo(g); });   // folhas presas com ímã
      B(0.2, 0.535, 0.715, L - 0.4, 0.075, 0.016, '#a7aeb9', alu); B(0.2, 0.604, 0.715, L - 0.4, 0.007, 0.032, '#a7aeb9', alu); [['#2b5fa8', 0.42], ['#e84a5f', 0.57], ['#2f9e5f', 0.72]].forEach(([k, u]) => { C(u, 0.575, 0.745, 0.012, 0.075, '#f7f7f5', { deitadoU: true, ...sem }); C(u + 0.055, 0.575, 0.745, 0.0135, 0.04, k, { deitadoU: true, ...sem }); }); B(L - 0.75, 0.55, 0.731, 0.16, 0.05, 0.035, '#3a4152', { rough: 0.8 });
    },
    arquivo({ B, C, S }) {   // v2.58: arquivo de aço com quatro gavetas em relevo, porta-etiquetas, fechadura e uma gaveta entreaberta com pastas
      const aco = { rough: 0.5 }, cromo = { metal: 0.7, rough: 0.28, sombra: false }, sem = { sombra: false };
      B(0.21, 0.14, 0, 0.58, 0.66, 0.05, '#474e5a', aco); B(0.2, 0.12, 0.05, 0.6, 0.7, 1.27, '#7b8696', aco); B(0.19, 0.11, 1.31, 0.62, 0.725, 0.022, '#8d98a8', aco);
      for (let i = 0; i < 4; i++) {
        const z = 0.075 + i * 0.307, a = i === 2 ? 0.13 : 0;
        if (a) {
          B(0.24, 0.62, z + 0.03, 0.52, 0.34, 0.15, '#58616e', aco);
          for (let k = 0; k < 5; k++) { const c = ['#e8c67e', '#7fb6d9', '#e8c67e', '#e59a86', '#e8c67e'][k]; B(0.27, 0.835 + k * 0.023, z + 0.06, 0.46, 0.012, 0.185 + (k % 2) * 0.012, c, { rough: 0.9, sombra: false }); B(0.3 + k * 0.075, 0.835 + k * 0.023, z + 0.24, 0.09, 0.013, 0.03, c, { rough: 0.9, sombra: false }); }
        }
        B(0.222, 0.815 + a, z, 0.556, 0.028, 0.292, '#929daf', aco); B(0.248, 0.843 + a, z + 0.024, 0.504, 0.005, 0.244, '#a5b0c1', { ...aco, ...sem });
        B(0.4, 0.8485 + a, z + 0.168, 0.2, 0.003, 0.05, '#333943', sem); tubo(S, [[0.4, 0.85 + a, z + 0.213], [0.42, 0.875 + a, z + 0.216], [0.58, 0.875 + a, z + 0.216], [0.6, 0.85 + a, z + 0.213]], 0.0085, '#dfe3e9', cromo, 0.0085, 8);
        B(0.425, 0.848 + a, z + 0.065, 0.15, 0.007, 0.07, '#d3d8df', cromo); B(0.434, 0.8555 + a, z + 0.073, 0.132, 0.002, 0.054, '#fbf9f2', sem); [0.105, 0.088].forEach((h, k) => B(0.447, 0.858 + a, z + h, 0.1 - k * 0.035, 0.001, 0.007, '#4a5a78', sem));
      }
      C(0.735, 0.846, 1.29, 0.013, 0.012, '#e3e6eb', { ...cromo, deitadoV: true });
      B(0.27, 0.22, 1.332, 0.32, 0.25, 0.14, '#c7a06a', { rough: 1, quina: 0.008 }); B(0.262, 0.212, 1.452, 0.336, 0.266, 0.035, '#d6b07a', { rough: 1, quina: 0.008 }); B(0.37, 0.4705, 1.375, 0.12, 0.002, 0.05, '#fbf9f2', sem);   // caixa-arquivo
      C(0.69, 0.33, 1.332, 0.052, 0.075, '#f4efe4', { rough: 0.6 }); [0, 1, 2, 3, 4, 5, 6].forEach(k => tubo(S, [[0.69, 0.33, 1.39], [0.69 + Math.cos(k * 0.9) * 0.04, 0.33 + Math.sin(k * 0.9) * 0.04, 1.48], [0.69 + Math.cos(k * 0.9) * 0.085, 0.33 + Math.sin(k * 0.9) * 0.085, 1.5 + (k % 3) * 0.03]], 0.015, k % 2 ? '#4f9a55' : '#6cb56a', { rough: 0.7, sombra: false }, 0.003, 5));
    },
    cabineFoco({ B, C }) {   // v2.35: cabine acústica com moldura de madeira, feltro canelado, luz de ocupado e porta de vidro
      const fel = { map: texTecido(), rough: 0.95 }, mad = { map: texMadeira(), rough: 0.55 }, verde = '#3a7d6b', verde2 = '#326c5d', ma = '#c99c64', esc = '#2b2d31';
      [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]].forEach(([u, v]) => C(u, v, 0, 0.03, 0.05, esc));   // pés niveladores
      B(0.03, 0.03, 0.05, 0.94, 0.94, 0.07, esc);                                                 // base
      B(0.04, 0.04, 0.12, 0.92, 0.06, 2.02, verde, fel);                                         // fundo
      [0.04, 0.9].forEach(u => B(u, 0.1, 0.12, 0.06, 0.8, 2.02, verde, fel));                   // laterais
      for (let k = 0; k < 7; k++) {                                                               // caneluras de feltro por fora
        const p = 0.13 + k * 0.105, c = k % 2 ? verde : verde2;
        B(0.025, p, 0.22, 0.025, 0.07, 1.82, c, fel); B(0.95, p, 0.22, 0.025, 0.07, 1.82, c, fel); B(p, 0.025, 0.22, 0.07, 0.025, 1.82, c, fel);
      }
      [[0.02, 0.02], [0.92, 0.02], [0.02, 0.92], [0.92, 0.92]].forEach(([u, v]) => B(u, v, 0.12, 0.06, 0.06, 2.04, ma, mad));   // montantes
      B(0.0, 0.0, 2.14, 1.0, 1.0, 0.1, ma, mad);                                                  // aro do teto
      B(0.05, 0.05, 2.24, 0.9, 0.9, 0.035, esc);                                                  // teto
      for (let k = 0; k < 4; k++) B(0.3, 0.012, 1.9 + k * 0.05, 0.4, 0.015, 0.02, '#1d1f22', { sombra: false });   // respiro atrás
      B(0.38, 0.995, 2.16, 0.24, 0.012, 0.06, '#1d1f22', { sombra: false });                     // luz de ocupado
      B(0.44, 1.0, 2.175, 0.12, 0.006, 0.03, '#ff5a4a', { emis: 0xff4030, emisI: 1.1, sombra: false });
      B(0.12, 0.1, 0.95, 0.76, 0.32, 0.04, ma, mad);                                              // bancada
      B(0.3, 0.14, 0.99, 0.36, 0.24, 0.02, '#9aa1ad', { metal: 0.6 });                           // notebook
      B(0.3, 0.13, 1.01, 0.36, 0.02, 0.24, '#1d2127');
      B(0.32, 0.155, 1.03, 0.32, 0.005, 0.2, '#3a6ea8', { emis: 0x3a6ea8, emisI: 0.5, sombra: false });
      C(0.5, 0.58, 0.5, 0.14, 0.08, '#e8b85a', fel);                                              // banqueta
      C(0.5, 0.58, 0.12, 0.025, 0.38, '#9aa1ad', { metal: 0.7 }); C(0.5, 0.58, 0.12, 0.12, 0.02, '#9aa1ad', { metal: 0.7 });
      B(0.1, 0.12, 1.98, 0.8, 0.02, 0.1, '#fff6d8', { emis: 0xffe8a0, emisI: 0.9, sombra: false });   // luz
      B(0.1, 0.93, 0.12, 0.8, 0.02, 2.02, '#cfe8f0', { opac: 0.22, rough: 0.05, depthWrite: false, sombra: false });   // porta de vidro
      B(0.08, 0.925, 0.12, 0.84, 0.03, 0.05, esc); B(0.08, 0.925, 2.09, 0.84, 0.03, 0.05, esc);
      B(0.8, 0.955, 0.75, 0.03, 0.04, 0.6, '#c9ced6', { metal: 0.8, rough: 0.25 });               // puxador
    },
    mesaEmPe({ B, C, S, L }) {   // v2.30: mesa em pé com painel de altura, monitor com painel, planta, caneca e tapete antifadiga
      const metal = { metal: 0.6, rough: 0.35 };
      B(0.4, 0.56, 0, L - 0.8, 0.42, 0.018, '#3b414c', { rough: 1 }); B(0.44, 0.6, 0.018, L - 0.88, 0.34, 0.004, '#4a515e', { rough: 1, sombra: false });
      [0.18, L - 0.26].forEach(u => {
        B(u - 0.06, 0.12, 0, 0.2, 0.72, 0.035, '#2b2d31', metal);
        B(u, 0.42, 0.035, 0.08, 0.1, 0.56, '#3d4047', metal); B(u + 0.01, 0.43, 0.59, 0.06, 0.08, 0.45, '#5b6069', metal);   // coluna telescópica em dois estágios
      });
      B(0.24, 0.45, 0.9, L - 0.48, 0.04, 0.06, '#3d4047', metal);                                                         // travessa
      tubo(S, [[1.4, 0.4, 1.04], [1.38, 0.36, 0.7], [1.42, 0.38, 0.3], [1.5, 0.4, 0.03]], 0.012, '#2b2d31', { rough: 0.6 });   // cabo
      B(0.05, 0.08, 1.04, L - 0.1, 0.8, 0.04, '#e3c79c', { map: texMadeira() });
      B(0.12, 0.84, 1.0, 0.14, 0.06, 0.04, '#2b2d31'); B(0.14, 0.9, 1.012, 0.06, 0.003, 0.018, '#3ee07a', { emis: 0x3ee07a, emisI: 0.9, sombra: false });   // painel de altura
      [0.22, 0.25].forEach(u => S(u, 0.9, 1.02, 0.008, '#888'));
      C(L / 2, 0.16, 1.08, 0.08, 0.01, '#2b2d31', metal); B(L / 2 - 0.02, 0.12, 1.08, 0.04, 0.04, 0.3, '#2b2d31', metal);
      B(L / 2 - 0.42, 0.16, 1.28, 0.84, 0.035, 0.48, '#1d2127');
      const tela = B(L / 2 - 0.4, 0.196, 1.3, 0.8, 0.004, 0.44, '#ffffff', { emis: 0xffffff, emisI: 0.75, sombra: false });
      quadroVivo('mesaEmPeTela', 200, 110, c => { c.fillStyle = '#f4f6fa'; c.fillRect(0, 0, 200, 110); c.fillStyle = '#2b3a55'; c.fillRect(0, 0, 200, 14); c.fillStyle = '#e1e6ef'; c.fillRect(0, 14, 36, 96);
        [[48, 22, '#ff9f1c'], [100, 22, '#3a86ff'], [152, 22, '#3ee07a']].forEach(([x, y, k]) => { c.fillStyle = '#fff'; c.fillRect(x - 6, y, 46, 30); c.fillStyle = k; c.fillRect(x, y + 18, 30, 6); });
        c.strokeStyle = '#3a86ff'; c.lineWidth = 3; c.beginPath(); [[44, 96], [70, 84], [96, 88], [122, 70], [148, 74], [190, 60]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); })(tela);
      B(L / 2 - 0.26, 0.52, 1.08, 0.52, 0.16, 0.02, '#2b2d31'); S(L / 2 + 0.38, 0.6, 1.09, 0.028, '#2b2d31', { sz: 0.5, sy: 1.4 });
      C(0.3, 0.6, 1.08, 0.045, 0.16, '#2ea8e6', { rough: 0.3 }); C(0.3, 0.6, 1.24, 0.03, 0.03, '#1d2127');                // garrafinha
      C(L - 0.3, 0.6, 1.08, 0.04, 0.09, '#ffffff', { rough: 0.3 }); S(L - 0.25, 0.6, 1.125, 1, '#ffffff', { geo: new T3.TorusGeometry(0.022, 0.007, 6, 12), rough: 0.3 });   // caneca
      vasoTorno(S, [[0, 0], [0.05, 0], [0.065, 0.1], [0, 0.1]], '#f2ead8', { rough: 0.5 }).position.set(L - 0.25, 1.08, 0.25);
      copaFolhas(S, [[L - 0.25, 0.25, 1.24, 0.07]], { miolo: '#3f7a3a', cores: ['#4f9d55', '#5fae5f', '#3f8a46'], n: 16, comp: 0.05, larg: 0.02, seed: 5 });
    },
    rack({ B, C, S }) {   // v2.35: rack com porta de vidro emoldurada, laterais ventiladas, rodízios e cabos coloridos atrás
      const aco = { metal: 0.45, rough: 0.4 }, esc = '#11141a', leds = [];
      [[0.2, 0.18], [0.8, 0.18], [0.2, 0.8], [0.8, 0.8]].forEach(([u, v]) => { C(u, v, 0.03, 0.03, 0.03, '#3a3f47', aco); S(u, v, 0.03, 0.03, '#15171b', { sz: 0.9 }); });   // rodízios
      B(0.14, 0.1, 0.06, 0.72, 0.76, 1.88, '#1d2127', { rough: 0.5 });
      B(0.12, 0.08, 1.92, 0.76, 0.82, 0.05, '#2b2f37', aco);                                     // tampo
      for (let k = 0; k < 5; k++) B(0.27 + k * 0.1, 0.24, 1.97, 0.05, 0.5, 0.006, esc, { sombra: false });   // ventilação do tampo
      [0.134, 0.86].forEach(u => { for (let g = 0; g < 2; g++) for (let k = 0; k < 6; k++) B(u, 0.24 + k * 0.08, 0.45 + g * 0.8, 0.006, 0.04, 0.42, esc, { sombra: false }); });   // laterais ventiladas
      for (let i = 0; i < 9; i++) {
        const z = 0.16 + i * 0.19;
        B(0.18, 0.86, z, 0.64, 0.02, 0.15, '#2b2f37', { metal: 0.4 });
        B(0.5, 0.875, z + 0.04, 0.28, 0.008, 0.07, esc, { sombra: false });                     // baias
        for (let k = 0; k < 3; k++) {
          const azul = k === 2, cor = azul ? 0x2ea8e6 : 0x2fb36d;
          leds.push(B(0.24 + k * 0.06, 0.875, z + 0.06, 0.03, 0.01, 0.03, azul ? '#2ea8e6' : '#2fb36d', { emis: cor, emisI: 1, sombra: false }));
        }
      }
      // porta: moldura, vidro, puxador e faixa de luz da marca
      [0.14, 0.82].forEach(u => B(u, 0.88, 0.06, 0.04, 0.025, 1.86, '#2b2f37', aco));
      [0.06, 1.88].forEach(z => B(0.14, 0.88, z, 0.72, 0.025, 0.04, '#2b2f37', aco));
      B(0.18, 0.885, 0.1, 0.64, 0.01, 1.78, '#9fc4d8', { opac: 0.16, rough: 0.05, depthWrite: false, sombra: false });
      B(0.79, 0.905, 0.8, 0.025, 0.03, 0.34, '#c9ced6', { metal: 0.8, rough: 0.25 });
      B(0.32, 0.906, 1.895, 0.36, 0.004, 0.022, '#2ea8e6', { emis: 0x2ea8e6, emisI: 0.8, sombra: false });
      // costas: porta traseira com respiros e feixe de cabos descendo até o chão
      B(0.18, 0.09, 0.12, 0.64, 0.012, 1.76, '#262a31', { rough: 0.45 });
      for (let k = 0; k < 8; k++) B(0.24, 0.084, 1.3 + k * 0.06, 0.52, 0.006, 0.02, esc, { sombra: false });
      [['#2e6fd8', 0.3], ['#ffd166', 0.34], ['#e84a5f', 0.38], ['#2fb36d', 0.42]].forEach(([c, u], i) =>
        tubo(S, [[u, 0.085, 1.6 - i * 0.1], [u - 0.02, 0.06, 1.0], [u + 0.01, 0.06, 0.35], [u + 0.06 + i * 0.03, 0.03, 0.02]], 0.014, c, { rough: 0.6 }));
      const seed = Math.random() * 10;
      animar.push(() => leds.forEach((m, i) => { m.material.emissiveIntensity = Math.sin(t * (2 + (i % 5)) + i * 1.7 + seed) > 0.1 ? 1.2 : 0.12; }));
    },
    telao({ B, C, S, L }) {   // v2.59: TV fina num rack suspenso de nogueira com portas ripadas, nicho com aparelhos, barra de som, planta e livros
      const mad = { map: texMadeira(), rough: 0.5 }, sem = { sombra: false }, m = L / 2;
      [0.2, L - 0.26].forEach(u => [0.26, 0.64].forEach(v => B(u, v, 0, 0.06, 0.05, 0.1, '#23252a', { metal: 0.4 })));
      B(0.08, 0.2, 0.1, L - 0.16, 0.55, 0.03, '#5b3c28', mad); B(0.08, 0.2, 0.43, L - 0.16, 0.56, 0.035, '#6b4730', mad); B(0.08, 0.2, 0.13, L - 0.16, 0.03, 0.3, '#3b271a', mad); [0.08, m - 0.3, m + 0.27, L - 0.11].forEach(u => B(u, 0.2, 0.13, 0.03, 0.55, 0.3, '#5b3c28', mad));
      [[0.11, m - 0.41], [m + 0.3, m - 0.41]].forEach(([a, w]) => { B(a, 0.7, 0.135, w, 0.02, 0.29, '#4a3020', mad); const n = Math.round(w / 0.055); for (let i = 0; i < n; i++) B(a + 0.006 + i * w / n, 0.72, 0.14, w / n * 0.66, 0.018, 0.28, '#75502f', { map: texMadeiraEmPe(), rough: 0.5, arred: false }); });
      B(m - 0.25, 0.36, 0.13, 0.28, 0.34, 0.07, '#1d1f24', { rough: 0.35 }); B(m - 0.23, 0.7, 0.155, 0.05, 0.003, 0.012, '#2fd37a', { emis: 0x2fd37a, emisI: 1, ...sem }); B(m + 0.08, 0.4, 0.13, 0.15, 0.3, 0.17, '#f1f2f4', { rough: 0.35 }); B(m + 0.13, 0.7, 0.15, 0.008, 0.003, 0.13, '#5ad1ff', { emis: 0x5ad1ff, emisI: 0.8, ...sem });
      B(m - 0.42, 0.57, 0.465, 0.84, 0.1, 0.07, '#2b2d33', { rough: 0.8 }); B(m - 0.4, 0.6705, 0.475, 0.8, 0.002, 0.05, '#41454e', { map: texTecido(), rough: 1, ...sem }); C(m + 0.36, 0.673, 0.5, 0.006, 0.003, '#2fd37a', { deitadoV: true, emis: 0x2fd37a, emisI: 1, ...sem });
      B(m - 0.24, 0.24, 0.465, 0.48, 0.26, 0.014, '#1d1f24', { rough: 0.3 }); B(m - 0.05, 0.28, 0.475, 0.1, 0.045, 0.42, '#2b2d31', { rough: 0.3 });
      B(0.1, 0.27, 0.87, L - 0.2, 0.035, 1.0, '#101216', { rough: 0.25, quina: 0.012 }); B(0.3, 0.225, 0.95, L - 0.6, 0.05, 0.6, '#23262c', { rough: 0.6 }); [0, 1, 2, 3, 4].forEach(i => B(0.5, 0.2225, 1.32 + i * 0.035, L - 1, 0.003, 0.014, '#0c0d10', sem)); B(m - 0.04, 0.3055, 0.878, 0.08, 0.001, 0.008, '#8a909c', sem);
      telaPainel(B(0.115, 0.3055, 0.895, L - 0.23, 0.003, 0.96, '#1f4f7a', { emis: 0x1f4f7a, emisI: 0.55, arred: false, ...sem }));
      [['#e84a5f', 0.03], ['#f2c14e', 0.026], ['#3b7dd8', 0.034]].reduce((z, [k, h], i) => { B(L - 0.36 + i * 0.012, 0.36 + i * 0.01, z, 0.2 - i * 0.02, 0.27 - i * 0.02, h, k, { rough: 0.7, quina: 0.004 }); return z + h; }, 0.465);
      S(0.24, 0.55, 0.465, 1, '#f2ece0', { rough: 0.4, geo: new T3.LatheGeometry([[0.001, 0], [0.05, 0], [0.072, 0.04], [0.068, 0.1], [0.058, 0.1], [0.05, 0.08], [0.001, 0.08]].map(p => new T3.Vector2(...p)), 18) }); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.05 + (k % 3) * 0.03; tubo(S, [[0.24, 0.55, 0.54], [0.24 + Math.cos(a) * r * 0.6, 0.55 + Math.sin(a) * r * 0.6, 0.64 + (k % 3) * 0.03], [0.24 + Math.cos(a) * r * 1.3, 0.55 + Math.sin(a) * r * 1.3, 0.66 + (k % 4) * 0.035]], 0.014, k % 2 ? '#4f9a55' : '#6cb56a', { rough: 0.7, ...sem }, 0.003, 5); }
    },
    pia({ B, C, S, L }) {   // v2.59: pia da copa com cuba funda de verdade, torneira de pescoço, azulejos, portas emolduradas, escorredor de arame e pano pendurado
      const inox = { metal: 0.55, rough: 0.28 }, sem = { sombra: false }, cor = '#dfe5e2', cl = { rough: 0.5 }, li = { rough: 0.5, arred: false }, w = L - 0.12, a0 = 0.32, a1 = 0.98, b0 = 0.28, b1 = 0.72;
      B(0.1, 0.16, 0, L - 0.2, 0.66, 0.09, '#3f444d', { rough: 0.7 }); B(0.06, 0.1, 0.09, w, 0.76, 0.6, cor, li); B(0.06, 0.8, 0.69, w, 0.06, 0.19, cor, li); B(0.06, 0.1, 0.69, w, 0.06, 0.19, cor, li); B(0.06, 0.16, 0.69, 0.06, 0.64, 0.19, cor, li); B(1.1, 0.16, 0.69, w - 1.04, 0.64, 0.19, cor, li);
      const q = (w - 0.03) / 4; for (let i = 0; i < 4; i++) { const u = 0.075 + i * q; B(u + 0.006, 0.86, 0.12, q - 0.012, 0.02, 0.73, '#eef2ef', cl); B(u + 0.05, 0.8805, 0.165, q - 0.1, 0.003, 0.64, '#d3dbd7', { ...cl, ...sem }); const p = i % 2 ? u + 0.045 : u + q - 0.045; tubo(S, [[p, 0.88, 0.66], [p, 0.908, 0.67], [p, 0.908, 0.79], [p, 0.88, 0.8]], 0.008, '#a8874e', { ...inox, ...sem }, 0.008, 8); }
      const tp = { rough: 0.3 }, T = (u, v, l, d) => B(u, v, 0.88, l, d, 0.05, '#ebe6dc', { ...tp, arred: false }); T(0.03, 0.06, L - 0.06, b0 - 0.06); T(0.03, b1, L - 0.06, 0.94 - b1); T(0.03, b0, a0 - 0.03, b1 - b0); T(a1, b0, L - 0.03 - a1, b1 - b0);
      const cx = { ...inox, arred: false }; B(a0, b0, 0.7, a1 - a0, b1 - b0, 0.012, '#aeb6c0', cx); B(a0, b0, 0.7, a1 - a0, 0.012, 0.232, '#bcc4cd', cx); B(a0, b1 - 0.012, 0.7, a1 - a0, 0.012, 0.232, '#bcc4cd', cx); B(a0, b0, 0.7, 0.012, b1 - b0, 0.232, '#c9d0d8', cx); B(a1 - 0.012, b0, 0.7, 0.012, b1 - b0, 0.232, '#c9d0d8', cx);
      [[a0 - 0.02, b0 - 0.02, a1 - a0 + 0.04, 0.022], [a0 - 0.02, b1 - 0.002, a1 - a0 + 0.04, 0.022], [a0 - 0.02, b0, 0.022, b1 - b0], [a1 - 0.002, b0, 0.022, b1 - b0]].forEach(r => B(r[0], r[1], 0.928, r[2], r[3], 0.006, '#d5dbe2', cx)); C(0.65, 0.5, 0.712, 0.045, 0.004, '#7d8590', { ...inox, ...sem }); C(0.65, 0.5, 0.716, 0.022, 0.003, '#2b2f36', sem);
      const az = B(0.03, 0.035, 0.93, L - 0.06, 0.025, 0.46, '#ffffff', { rough: 0.25, arred: false }); quadroVivo('piaAzulejo', 768, 184, c => { c.fillStyle = '#c3ccc8'; c.fillRect(0, 0, 768, 184); for (let r = 0; r < 4; r++) for (let k = -1; k < 9; k++) { const x = k * 92 + (r % 2) * 46, v = rnd(r * 31 + k * 7 + 40); c.fillStyle = v < 0.16 ? '#8fc1b8' : v < 0.5 ? '#f4f7f5' : '#eaf0ed'; c.fillRect(x + 2, r * 46 + 2, 88, 42); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 5, r * 46 + 4, 82, 3); } })(az); B(0.03, 0.03, 1.39, L - 0.06, 0.035, 0.02, '#ebe6dc', tp);
      C(0.65, 0.17, 0.93, 0.036, 0.022, '#c9d0d8', inox); tubo(S, [[0.65, 0.17, 0.94], [0.65, 0.17, 1.2], [0.65, 0.2, 1.31], [0.65, 0.31, 1.34], [0.65, 0.4, 1.27], [0.65, 0.41, 1.19]], 0.017, '#d3d9e0', inox, 0.015, 18); C(0.65, 0.41, 1.165, 0.021, 0.03, '#b3bbc5', inox); tubo(S, [[0.67, 0.17, 1.0], [0.72, 0.17, 1.02], [0.77, 0.18, 1.06]], 0.01, '#d3d9e0', inox, 0.008, 4);
      const ar = { metal: 0.5, rough: 0.35, sombra: false }, e0 = 1.18, e1 = 1.8; B(e0 - 0.02, 0.28, 0.93, e1 - e0 + 0.04, 0.46, 0.014, '#8f98a5', { rough: 0.6 }); [0.98, 1.08].forEach(z => { [0.31, 0.71].forEach(v => tubo(S, [[e0, v, z], [(e0 + e1) / 2, v, z], [e1, v, z]], 0.006, '#e3e7ec', ar, 0.006, 2)); [e0, e1].forEach(u => tubo(S, [[u, 0.31, z], [u, 0.51, z], [u, 0.71, z]], 0.006, '#e3e7ec', ar, 0.006, 2)); }); for (let i = 0; i < 8; i++) tubo(S, [[e0 + 0.04 + i * 0.077, 0.31, 1.08], [e0 + 0.04 + i * 0.077, 0.31, 0.965], [e0 + 0.04 + i * 0.077, 0.71, 0.965], [e0 + 0.04 + i * 0.077, 0.71, 1.08]], 0.0045, '#e3e7ec', ar, 0.0045, 6);
      const prato = new T3.LatheGeometry([[0.001, 0], [0.07, 0], [0.125, 0.016], [0.127, 0.021], [0.07, 0.007], [0.001, 0.007]].map(p => new T3.Vector2(...p)), 24); prato.rotateZ(Math.PI / 2 - 0.12); [0, 1, 2, 3].forEach(i => S(1.29 + i * 0.077, 0.51, 1.1, 1, i % 2 ? '#f7f4ec' : '#bfe0ea', { rough: 0.3, geo: i ? prato.clone() : prato })); [['#e2574c', 0.44], ['#f2c14e', 0.6]].forEach(([k, v]) => S(1.68, v, 0.975, 1, k, { rough: 0.35, geo: new T3.LatheGeometry([[0.045, 0], [0.043, 0.085], [0.034, 0.1], [0.001, 0.102]].map(p => new T3.Vector2(...p)), 16) }));
      S(1.08, 0.2, 0.93, 1, '#5fb56a', { rough: 0.3, geo: new T3.LatheGeometry([[0.001, 0], [0.034, 0], [0.038, 0.02], [0.036, 0.11], [0.014, 0.14], [0.014, 0.16], [0.001, 0.16]].map(p => new T3.Vector2(...p)), 16) }); tubo(S, [[1.08, 0.2, 1.08], [1.08, 0.2, 1.12], [1.08, 0.24, 1.125]], 0.007, '#f7f7f5', sem, 0.007, 5); C(1.08, 0.2, 0.96, 0.0385, 0.055, '#fff8e8', sem); B(1.0, 0.77, 0.93, 0.13, 0.08, 0.03, '#f2c84b', { rough: 0.9 }); B(1.0, 0.77, 0.96, 0.13, 0.08, 0.01, '#4f9a55', { rough: 1, ...sem });
      quadroVivo('piaPano', 96, 160, c => { c.fillStyle = '#fbf7ee'; c.fillRect(0, 0, 96, 160); c.fillStyle = 'rgba(214,80,70,.55)'; for (let i = 0; i < 4; i++) c.fillRect(i * 26 + 6, 0, 8, 160); for (let i = 0; i < 7; i++) c.fillRect(0, i * 26 + 6, 96, 8); })(B(1.46, 0.915, 0.4, 0.2, 0.012, 0.4, '#ffffff', { rough: 1, arred: false }));
    },
    // ---------- v1.55 · exclusivos de software, e-commerce e educação ----------
    estacaoDev({ B, C, S }) {   // estação de programação com três monitores e teclado mecânico
      [0.1, 0.84].forEach(u => B(u, 0.2, 0, 0.06, 0.6, 0.74, '#26282c'));
      B(0.04, 0.16, 0.74, 0.92, 0.68, 0.05, '#3a2a20', { map: texMadeira() });
      const cod = k => quadroVivo('codigo' + k, 160, 104, g => {   // editor de código com linhas coloridas
        g.fillStyle = '#101b2e'; g.fillRect(0, 0, 160, 104); g.fillStyle = '#1c2b45'; g.fillRect(0, 0, 160, 12); ['#ff6b5e', '#ffd166', '#2fd37a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(8 + i * 9, 6, 2.6, 0, 7); g.fill(); });
        if (k === 2) { [30, 52, 38, 70, 60, 80].forEach((h, i) => { g.fillStyle = i === 5 ? '#ffd166' : '#2ea8e6'; g.fillRect(16 + i * 22, 98 - h, 14, h); }); return; }
        for (let i = 0; i < 9; i++) { let x = 10 + [0, 1, 2, 2, 1, 1, 2, 1, 0][(i + k * 2) % 9] * 9; g.fillStyle = '#41557a'; g.fillRect(3, 19 + i * 9, 4, 4); for (let j = 0; j < 3; j++) { const l = 12 + (i * 13 + j * 29 + k * 7) % 30; if (x + l > 154) break; g.fillStyle = ['#f472b6', '#7dd3fc', '#2fd37a', '#ffd166'][(i + j * 2 + k) % 4]; g.fillRect(x, 19 + i * 9, l, 4); x += l + 5; } }
      });
      [[0.18, 0.36, 0.5], [0.5, 0.28, 0], [0.82, 0.36, -0.5]].forEach(([u, v, r], k) => {   // os dois de fora virados para quem senta
        B(u - 0.16, v - 0.015, 0.97, 0.32, 0.03, 0.23, '#1d1f24').rotation.y = r;
        const tl = B(u + Math.sin(r) * 0.018 - 0.148, v + Math.cos(r) * 0.018 - 0.002, 0.983, 0.296, 0.004, 0.204, '#ffffff', { emis: 0xffffff, emisI: 0.75, sombra: false }); tl.rotation.y = r; cod(k)(tl);
        C(u - Math.sin(r) * 0.02, v - 0.02, 0.8, 0.014, 0.2, '#2b2f36'); C(u, v - 0.01, 0.79, 0.07, 0.012, '#2b2f36');
      });
      B(0.28, 0.54, 0.79, 0.44, 0.15, 0.03, '#2b2f36');                                        // teclado
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) B(0.297 + i * 0.046, 0.553 + j * 0.043, 0.818, 0.036, 0.033, 0.012, j === 0 && i === 0 ? '#e84a5f' : (i + j) % 5 === 4 ? '#8fd3ff' : '#f7f4ee', { sombra: false });
      S(0.8, 0.62, 0.8, 0.035, '#2b2f36', { sy: 0.5 });                                       // mouse
      C(0.14, 0.62, 0.79, 0.04, 0.1, '#ff9f1c'); tubo(S, [[0.1, 0.62, 0.87], [0.065, 0.62, 0.84], [0.1, 0.62, 0.81]], 0.009, '#ff9f1c');   // caneca com alça
      S(0.9, 0.5, 0.82, 0.036, '#ffd166'); S(0.9, 0.52, 0.866, 0.024, '#ffd166'); S(0.9, 0.545, 0.863, 0.01, '#ff9f1c');   // patinho de borracha
    },
    servidorRack({ B, C, S }) {   // v2.35: rack pro grafite, porta de vidro fumê com filetes de luz, plaquinha nas laterais e ventoinhas atrás
      const gr = '#26282c', aco = { metal: 0.5, rough: 0.35 }, azul = '#2ea8e6';
      B(0.14, 0.16, 0, 0.72, 0.68, 0.07, '#15171b');                                             // rodapé
      B(0.16, 0.18, 0.07, 0.68, 0.64, 1.8, gr, { rough: 0.4 });
      B(0.14, 0.16, 1.87, 0.72, 0.68, 0.06, '#1a1c20', aco);                                   // tampo
      for (let i = 0; i < 9; i++) {
        const z = 0.16 + i * 0.18;
        B(0.2, 0.81, z, 0.6, 0.01, 0.14, '#3a3f47', { rough: 0.35 });
        for (let k = 0; k < 4; k++) S(0.26 + k * 0.05, 0.822, z + 0.07, 0.012, ['#2fd37a', '#2fd37a', '#ffd166', azul][(i + k) % 4], { geo: GEO.tacha, sombra: false, emis: [0x2fd37a, 0x2fd37a, 0xffb000, 0x2ea8e6][(i + k) % 4], emisI: 1.2 });
        B(0.56, 0.82, z + 0.04, 0.2, 0.005, 0.06, '#1d1f24', { sombra: false });
      }
      // porta: moldura, vidro fumê, filetes de luz nas bordas e puxador
      [0.16, 0.8].forEach(u => B(u, 0.83, 0.07, 0.04, 0.02, 1.8, gr, aco));
      [0.07, 1.83].forEach(z => B(0.16, 0.83, z, 0.68, 0.02, 0.04, gr, aco));
      B(0.2, 0.835, 0.11, 0.6, 0.008, 1.72, '#3b5f80', { opac: 0.28, rough: 0.05, depthWrite: false, sombra: false });
      [0.168, 0.82].forEach(u => B(u, 0.851, 0.12, 0.012, 0.004, 1.7, azul, { emis: 0x2ea8e6, emisI: 0.8, sombra: false }));
      B(0.77, 0.85, 0.82, 0.02, 0.03, 0.3, '#c9ced6', { metal: 0.8, rough: 0.25 });
      B(0.4, 0.851, 1.85, 0.2, 0.004, 0.03, '#c9ced6', { metal: 0.7, rough: 0.3, sombra: false });   // marca
      [0.154, 0.84].forEach(u => B(u, 0.3, 1.5, 0.006, 0.4, 0.05, azul, { emis: 0x2ea8e6, emisI: 0.45, sombra: false }));   // faixas nas laterais
      // costas: três ventoinhas e cabos
      [0.55, 1.0, 1.45].forEach(z => {
        B(0.38, 0.165, z - 0.12, 0.24, 0.015, 0.24, '#1a1c20');
        C(0.5, 0.16, z, 0.1, 0.01, '#3a3f47', { deitadoV: true }); S(0.5, 0.152, z, 0.03, '#5a6070', { sy: 0.4 });
      });
      [['#2e6fd8', 0.26], ['#e8890c', 0.3], ['#2fb36d', 0.72]].forEach(([c, u], i) =>
        tubo(S, [[u, 0.17, 1.7 - i * 0.15], [u + 0.01, 0.14, 1.0], [u, 0.14, 0.3], [u + (u > 0.5 ? 0.06 : -0.06), 0.1, 0.02]], 0.013, c, { rough: 0.6 }));
    },
    quadroKanban({ B, C, S, L }) {   // v2.31: quadro branco com moldura de alumínio, colunas, post-its, bandeja de canetas e pés com rodinhas
      const alu = { metal: 0.6, rough: 0.3 };
      [0.06, L - 0.12].forEach(u => { B(u, 0.3, 0, 0.06, 0.06, 1.8, '#c9ced6', alu); B(u - 0.08, 0.14, 0.05, 0.22, 0.38, 0.04, '#c9ced6', alu); [0.16, 0.5].forEach(v => S(u - 0.05 + 0.08, v, 0.03, 0.03, '#2b2d31')); });
      B(0.1, 0.33, 0.6, L - 0.2, 0.04, 1.15, '#f7f4ee', { rough: 0.25 });
      [[0.1, 0.6, L - 0.2, 0.03], [0.1, 1.72, L - 0.2, 0.03]].forEach(([u, z, w, h]) => B(u, 0.32, z, w, 0.06, h, '#c9ced6', alu)); [0.1, L - 0.13].forEach(u => B(u, 0.32, 0.6, 0.03, 0.06, 1.15, '#c9ced6', alu));
      const q = B(0.14, 0.372, 0.64, L - 0.28, 0.004, 1.07, '#ffffff', { sombra: false, rough: 0.3 });
      quadroVivo('kanbanTex', 512, 320, c => {
        c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, 512, 320); const col = 512 / 3, cab = [['A fazer', '#e84a5f'], ['Fazendo', '#e0a526'], ['Feito', '#2f9e6a']];
        cab.forEach(([t, k], i) => { c.fillStyle = k; c.fillRect(i * col + 29, 10, col - 58, 30); [i * col + 29, i * col + col - 29].forEach(x => { c.beginPath(); c.arc(x, 25, 15, 0, 7); c.fill(); }); c.fillStyle = '#fff'; c.font = '800 19px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(t, i * col + col / 2, 32); if (i) { c.fillStyle = '#d5d9df'; c.fillRect(i * col - 1, 10, 2, 300); } });
        cab.forEach(([, k], i) => { c.globalAlpha = 0.1; c.fillStyle = k; c.fillRect(i * col + 8, 46, col - 16, 264); c.globalAlpha = 1; });   // v2.70: raia de cada coluna
        const notas = [[0, 0, '#ffe066'], [0, 1, '#8fd0ff'], [0, 2, '#ffa8cf'], [0, 3, '#ffe066'], [0, 4, '#a8e6a1'], [0, 5, '#ffbe76'], [0, 6, '#8fd0ff'], [1, 0, '#8fd0ff'], [1, 1, '#ffe066'], [1, 2, '#ffbe76'], [1, 3, '#ffa8cf'], [2, 0, '#a8e6a1'], [2, 1, '#ffa8cf'], [2, 2, '#ffe066'], [2, 3, '#a8e6a1'], [2, 4, '#8fd0ff'], [2, 5, '#a8e6a1']];
        notas.forEach(([cc, r, k], i) => { const x = cc * col + 22 + (r % 2) * 62, y = 54 + Math.floor(r / 2) * 66 + (r % 2) * 8; c.save(); c.translate(x + 28, y + 28); c.rotate(((i * 37) % 9 - 4) * 0.012); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(-26, -24, 56, 56); c.fillStyle = k; c.fillRect(-28, -28, 56, 56);
          c.fillStyle = '#5b6472'; [0, 1, 2].forEach(j => c.fillRect(-20, -16 + j * 11, 36 - ((i + j) % 3) * 8, 3)); c.fillStyle = ['#3a86ff', '#ff9f1c', '#7b61ff'][i % 3]; c.beginPath(); c.arc(16, 16, 6, 0, 7); c.fill();
          if (cc === 2) { c.strokeStyle = '#2f9e6a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-18, 14); c.lineTo(-11, 21); c.lineTo(2, 6); c.stroke(); } c.restore(); });
        c.strokeStyle = '#3a86ff'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(col + 30, 286); c.lineTo(col + 62, 262); c.lineTo(col + 88, 272); c.lineTo(col + 138, 226); c.moveTo(col + 122, 226); c.lineTo(col + 138, 226); c.lineTo(col + 138, 242); c.stroke();
      })(q);
      B(0.3, 0.37, 0.6, L - 0.6, 0.08, 0.02, '#c9ced6', alu);                                                             // bandeja
      [[0.5, '#e84a5f'], [0.62, '#3a86ff'], [0.74, '#2b2d31']].forEach(([u, k]) => { tubo(S, [[u, 0.41, 0.63], [u + 0.12, 0.41, 0.63]], 0.01, k, { rough: 0.4 }, 0.01, 2); });
    },
    estanteEstoque({ B, S, L }) {   // v2.49: estante metálica com caixas de papelão de quina viva, fita, etiqueta e travessas
      const azul = { metal: 0.4, rough: 0.4 };
      [0.06, L - 0.11].forEach(u => { [0.2, 0.75].forEach(v => B(u, v, 0, 0.05, 0.05, 1.8, '#2e6fd8', azul)); [0.32, 1.0].forEach(z => tubo(S, [[u + 0.025, 0.23, z], [u + 0.025, 0.77, z + 0.5]], 0.012, '#2e6fd8', azul, 0.012, 1)); });
      [0.06, 0.62, 1.18, 1.74].forEach(z => { B(0.08, 0.21, z, L - 0.16, 0.58, 0.02, '#c9ced6', { metal: 0.4, rough: 0.45, sombra: false }); [0.2, 0.775].forEach(v => B(0.06, v, z - 0.03, L - 0.12, 0.025, 0.06, '#ff9f1c', { metal: 0.3, rough: 0.45, sombra: false })); });
      [0.08, 0.64, 1.2].forEach((z, l) => {
        for (let i = 0; i < 4; i++) {
          const w = 0.32 + ((i + l) % 2) * 0.06, h = 0.26 + ((i * 3 + l) % 3) * 0.06, u = 0.14 + i * (L - 0.3) / 4;
          papelao(B, u, 0.29 + ((i + l) % 3) * 0.02, z, w, 0.42, h, i + l, true);
        }
      });
      papelao(B, 0.24, 0.3, 1.76, 0.44, 0.4, 0.22, 1, true);
    },
    mesaEmbalagem({ B, C, S }) {   // v2.49: mesa de embalagem: caixa aberta com abas e papel de seda, rolo kraft, fita com suporte e etiquetadora
      [0.1, 0.84].forEach(u => B(u, 0.2, 0, 0.06, 0.6, 0.78, '#f7f4ee')); B(0.16, 0.24, 0.24, 0.68, 0.52, 0.03, '#e8e2d4', { rough: 0.6 });
      B(0.06, 0.16, 0.78, 0.88, 0.68, 0.05, '#e2b77a', { map: texMadeira() });
      papelao(B, 0.2, 0.3, 0.27, 0.28, 0.36, 0.2, 0, true); papelao(B, 0.52, 0.32, 0.27, 0.26, 0.34, 0.26, 1, true);      // caixas prontas embaixo
      C(0.5, 0.21, 1.08, 0.025, 0.86, '#c9ced6', { deitadoU: true, metal: 0.5 }); C(0.5, 0.21, 1.08, 0.08, 0.72, '#c99a62', { deitadoU: true, rough: 0.9 });
      B(0.16, 0.285, 0.84, 0.68, 0.005, 0.24, '#d8ab74', { rough: 0.9, sombra: false });                                    // ponta do papel
      [0.08, 0.89].forEach(u => B(u, 0.18, 0.83, 0.03, 0.06, 0.29, '#2b2f36'));
      const pap = { rough: 0.9, quina: 0.004 }, kraft = '#c99a62';                                                        // caixa aberta
      B(0.16, 0.4, 0.83, 0.36, 0.3, 0.02, kraft, pap); [[0.16, 0.4, 0.36, 0.015], [0.16, 0.685, 0.36, 0.015], [0.16, 0.4, 0.015, 0.3], [0.505, 0.4, 0.015, 0.3]].forEach(([u, v, w, d]) => B(u, v, 0.83, w, d, 0.2, kraft, { ...pap, sombra: false }));
      [[0.34, 0.4, 0.36, 0, 1], [0.34, 0.7, 0.36, 0, -1], [0.16, 0.55, 0.3, 1, 1], [0.52, 0.55, 0.3, 1, -1]].forEach(([u, v, w, lado, s]) => {
        const aba = lado ? B(-0.004, -w / 2, 0, 0.008, w, 0.13, '#d8ab74', { ...pap, sombra: false }) : B(-w / 2, -0.004, 0, w, 0.008, 0.13, '#d8ab74', { ...pap, sombra: false });
        const p = pivo([aba], u, 1.03, v, lado ? 0 : -s * 1.0); if (lado) p.rotation.z = s * 1.0; fixo(p); });
      [[0.26, 0.5, 0.075], [0.4, 0.52, 0.08], [0.32, 0.6, 0.07], [0.44, 0.61, 0.06]].forEach(([u, v, r], i) => S(u, v, 0.98, r, i % 2 ? '#fbe3ea' : '#ffffff', { geo: GEO.esferaLow, flat: true, rough: 0.95 }));   // papel de seda
      B(0.6, 0.66, 0.83, 0.18, 0.08, 0.03, '#2b2f36'); const fita = S(0.68, 0.7, 0.9, 1, '#d9a441', { rough: 0.3, geo: new T3.TorusGeometry(0.045, 0.02, 8, 22) }); fita.scale.z = 1.4;   // fita no suporte
      B(0.6, 0.42, 0.83, 0.24, 0.16, 0.11, '#3b4250', { rough: 0.4 }); B(0.65, 0.582, 0.85, 0.14, 0.05, 0.004, '#ffffff', { sombra: false }); B(0.63, 0.5, 0.942, 0.08, 0.05, 0.004, '#4fd18b', { emis: 0x2fb36d, emisI: 0.7, sombra: false });
    },
    pilhaPedidos({ B, C }) {   // v2.49: carrinho de carga com caixas de papelão de quina viva, fita e etiqueta
      const azul = { metal: 0.4, rough: 0.4 };
      B(0.12, 0.14, 0.12, 0.76, 0.72, 0.045, '#2e6fd8', azul); B(0.15, 0.17, 0.166, 0.7, 0.66, 0.006, '#3b4250', { rough: 0.9, sombra: false });
      [[0.2, 0.22], [0.8, 0.22], [0.2, 0.78], [0.8, 0.78]].forEach(([u, v]) => { C(u, v, 0.055, 0.055, 0.045, '#26282c', { deitadoU: true }); C(u, v, 0.055, 0.025, 0.05, '#c9ced6', { deitadoU: true, metal: 0.6 }); });
      [0.16, 0.84].forEach(u => C(u, 0.16, 0.14, 0.02, 0.9, '#2e6fd8', azul)); C(0.5, 0.16, 1.04, 0.02, 0.72, '#2e6fd8', { deitadoU: true, ...azul }); C(0.5, 0.16, 1.04, 0.028, 0.34, '#26282c', { deitadoU: true, rough: 0.8 }); C(0.5, 0.16, 0.6, 0.012, 0.68, '#2e6fd8', { deitadoU: true, ...azul });
      [[0.18, 0.22, 0.172, 0.34, 0.3, 0.26], [0.54, 0.22, 0.172, 0.28, 0.3, 0.22], [0.18, 0.54, 0.172, 0.3, 0.28, 0.3], [0.5, 0.54, 0.172, 0.32, 0.28, 0.24],
        [0.24, 0.24, 0.472, 0.3, 0.42, 0.22], [0.56, 0.44, 0.412, 0.26, 0.34, 0.2], [0.3, 0.3, 0.692, 0.26, 0.26, 0.17]].forEach(([u, v, z, w, d, h], i) => papelao(B, u, v, z, w, d, h, i, i % 2 === 0));
      B(0.54, 0.22, 0.394, 0.28, 0.2, 0.05, '#7b61ff', { rough: 0.6, quina: 0.01 });                                       // envelope
    },
    lousaDigital({ B, C, S, L }) {   // v2.35: tela de aula em pedestal com rodinhas, moldura com bandeja de canetas, púlpito com notebook, câmera e microfone
      const esc = '#2b2f36', met = { metal: 0.6, rough: 0.35 };
      [0.35, L - 0.35].forEach(u => {
        B(u - 0.03, 0.05, 0.04, 0.06, 0.48, 0.04, esc, met);
        [0.08, 0.5].forEach(v => C(u, v, 0, 0.03, 0.04, '#15171b'));
        B(u - 0.025, 0.2, 0.08, 0.05, 0.05, 0.9, esc, met);
      });
      B(0.35, 0.2, 0.5, L - 0.7, 0.05, 0.05, esc, met);                                          // travessa
      B(0.08, 0.16, 0.95, L - 0.16, 0.06, 0.86, '#c9ced6', met);                                 // moldura prateada
      B(0.12, 0.215, 0.99, L - 0.24, 0.01, 0.78, '#1d1f24');
      quadroVivo('aulaLousa', 512, 256, g => {
        g.fillStyle = '#f7fbff'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#2e6fd8'; g.fillRect(0, 0, 512, 40);
        g.fillStyle = '#ffffff'; g.font = '800 26px Nunito, sans-serif'; g.textBaseline = 'middle'; g.fillText('Aula 1', 18, 21);
        g.fillStyle = '#3a3f47'; [70, 104, 138, 172].forEach((y, i) => { g.beginPath(); g.arc(28, y, 5, 0, 7); g.fill(); g.fillRect(44, y - 5, [180, 140, 200, 120][i], 10); });
        [['#2fb36d', 90], ['#ffd166', 130], ['#e84a5f', 60], ['#2ea8e6', 160]].forEach(([c, h], i) => { g.fillStyle = c; g.fillRect(320 + i * 42, 220 - h, 30, h); });
        g.fillStyle = '#c9ced6'; g.fillRect(308, 220, 180, 3);
      })(B(0.14, 0.224, 1.01, L - 0.28, 0.004, 0.74, '#ffffff', { emis: 0xffffff, emisI: 0.3, sombra: false }));
      B(0.3, 0.21, 0.92, L - 0.6, 0.1, 0.03, '#c9ced6', met);                                    // bandeja de canetas
      ['#e84a5f', '#2e6fd8', '#2fb36d'].forEach((c, i) => C(0.55 + i * 0.12, 0.27, 0.96, 0.012, 0.1, c, { deitadoU: true }));
      B(0.5, 0.13, 1.1, L - 1.0, 0.03, 0.55, '#3a3f47');                                         // costas da tela
      for (let k = 0; k < 5; k++) B(0.6, 0.125, 1.2 + k * 0.08, L - 1.2, 0.006, 0.02, '#1d1f24', { sombra: false });
      B(L / 2 - 0.08, 0.17, 1.81, 0.16, 0.06, 0.05, '#26282c'); S(L / 2, 0.235, 1.835, 0.02, '#3a6ea5', { sy: 0.5 });   // câmera
      B(0.32, 0.5, 0, 0.44, 0.34, 0.08, esc);                                                     // púlpito
      B(0.36, 0.54, 0.08, 0.36, 0.26, 0.86, '#c99c64', { map: texMadeira() });
      B(0.4, 0.8, 0.6, 0.28, 0.006, 0.06, '#2e6fd8', { sombra: false });
      B(0.32, 0.5, 0.94, 0.44, 0.34, 0.03, '#f7f4ee');
      B(0.4, 0.56, 0.97, 0.28, 0.2, 0.012, '#c9ced6', met);                                      // notebook
      B(0.4, 0.75, 0.97, 0.28, 0.012, 0.18, '#2b2f36');
      B(0.42, 0.744, 0.99, 0.24, 0.004, 0.14, '#3a6ea8', { emis: 0x3a6ea8, emisI: 0.5, sombra: false });
      C(L - 0.4, 0.6, 0, 0.1, 0.03, esc); C(L - 0.4, 0.6, 0.03, 0.012, 1.1, esc); C(L - 0.4, 0.6, 1.13, 0.04, 0.12, '#8a8f99', { metal: 0.6 });   // microfone
    },
    lousaVerde({ B, C, S, L }) {   // v2.57: aula de verdade no quadro (conta, gráfico e planta), apagador, gizes e pés com travessa
      const mad = { map: texMadeira(), rough: 0.6 };
      [0.12, L - 0.19].forEach(u => { B(u, 0.05, 0.04, 0.07, 0.07, 1.66, '#a06f40', mad); B(u - 0.01, 0.0, 0, 0.09, 0.44, 0.05, '#8a5c33', mad); tubo(S, [[u + 0.035, 0.1, 0.38], [u + 0.035, 0.38, 0.05]], 0.02, '#8a5c33', mad); }); B(0.19, 0.06, 0.26, L - 0.38, 0.05, 0.06, '#a06f40', mad);
      B(0.04, 0.11, 0.6, L - 0.08, 0.05, 1.14, '#b5814f', mad); [[0.04, 0.6, L - 0.08, 0.06], [0.04, 1.68, L - 0.08, 0.06], [0.04, 0.6, 0.06, 1.14], [L - 0.1, 0.6, 0.06, 1.14]].forEach(([u, z, w, h]) => B(u, 0.16, z, w, 0.02, h, '#a06f40', mad)); [[0.04, 0.6], [L - 0.12, 0.6], [0.04, 1.66], [L - 0.12, 1.66]].forEach(([u, z]) => B(u, 0.179, z, 0.08, 0.006, 0.08, '#c9a24a', { metal: 0.6, rough: 0.35, sombra: false }));
      quadroVivo('aulaGiz', 512, 290, g => {
        g.fillStyle = '#2c5140'; g.fillRect(0, 0, 512, 290); g.fillStyle = 'rgba(255,255,255,.05)'; [[60, 210, 190, 40], [300, 60, 170, 46], [180, 120, 210, 34]].forEach(([x, y, w, h]) => { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, -0.2, 0, 7); g.fill(); });
        g.strokeStyle = g.fillStyle = '#f2f4ec'; g.lineWidth = 3.5; g.lineCap = 'round'; g.font = '800 34px Nunito, sans-serif'; g.fillText('Lucro = Receita − Custo', 28, 48); g.beginPath(); g.moveTo(28, 60); g.quadraticCurveTo(210, 66, 398, 58); g.stroke();
        g.font = '700 28px Nunito, sans-serif'; g.fillText('500 − 320 =', 30, 106); g.fillStyle = '#ffd97a'; g.fillText('180', 196, 106); g.strokeStyle = '#ffd97a'; g.beginPath(); g.ellipse(221, 97, 36, 21, 0, 0, 7); g.stroke();
        g.strokeStyle = '#f2f4ec'; g.beginPath(); g.moveTo(44, 140); g.lineTo(44, 256); g.lineTo(226, 256); g.stroke(); ['#a9d8f0', '#f9b6c8', '#ffd97a', '#b6e6b0'].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = 0.85; g.fillRect(62 + i * 40, 256 - 28 - i * 22, 25, 26 + i * 22); }); g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(66, 214); g.lineTo(214, 138); g.moveTo(196, 138); g.lineTo(215, 137); g.lineTo(206, 154); g.stroke();
        g.strokeStyle = '#f2f4ec'; g.beginPath(); g.moveTo(388, 256); g.quadraticCurveTo(384, 206, 390, 170); g.stroke(); g.strokeStyle = '#b6e6b0'; [[390, 214, 1], [387, 230, -1], [390, 188, -1]].forEach(([x, y, s]) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 18, y - 28, x + s * 44, y - 20); g.quadraticCurveTo(x + s * 28, y + 6, x, y); g.stroke(); }); g.strokeStyle = '#ffd97a'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.ellipse(390 + Math.cos(a) * 22, 146 + Math.sin(a) * 22, 11, 6, a, 0, 7); g.stroke(); } g.beginPath(); g.arc(390, 146, 10, 0, 7); g.stroke(); g.strokeStyle = '#f2f4ec'; g.beginPath(); g.moveTo(330, 258); g.lineTo(452, 258); g.stroke();
        g.font = '700 20px Nunito, sans-serif'; g.fillStyle = '#f2f4ec'; g.fillText('luz', 456, 122); g.fillText('raiz', 440, 282);
      })(S(L / 2, 0.1615, 1.17, 1, '#ffffff', { rough: 0.95, sombra: false, geo: new T3.PlaneGeometry(L - 0.2, 1.02) }));
      B(0.12, 0.16, 0.585, L - 0.24, 0.13, 0.025, '#a06f40', mad); B(0.12, 0.28, 0.6, L - 0.24, 0.014, 0.03, '#a06f40', mad); B(L - 0.62, 0.19, 0.61, 0.17, 0.07, 0.03, '#3a3f47', { rough: 0.95 }); B(L - 0.62, 0.19, 0.64, 0.17, 0.07, 0.028, '#c99c64', mad); [['#f7f4ee', 0.3], ['#ffd166', 0.41], ['#f9a8bf', 0.5], ['#f7f4ee', 0.62]].forEach(([c, u], i) => { const m = C(u, 0.22 + (i % 2) * 0.02, 0.622, 0.011, 0.075, c, { deitadoU: true, rough: 0.95 }); m.rotation.y = i * 0.2; });
    },
    cantinhoLeitura({ B, C, S, L }) {   // v2.31: estante com livros de verdade, tapete redondo, puff de gomos, pufe-saco, abajur de arco e livro aberto
      const mad = { map: texMadeira(), rough: 0.55 }, tec = { map: texTecido(), rough: 0.9 };
      B(0.08, 0.08, 0, L - 0.16, 0.03, 0.66, '#c9955a', mad);
      [0.08, L / 2 - 0.02, L - 0.12].forEach(u => B(u, 0.08, 0, 0.04, 0.34, 0.66, '#d9a86c', mad));
      [0, 0.31, 0.62].forEach(z => B(0.08, 0.08, z, L - 0.16, 0.34, 0.04, '#d9a86c', mad));
      const cores = ['#c0392b', '#2e6f9e', '#e0a526', '#2f8a5b', '#6b4fa0', '#d8642b', '#f2ead8', '#1f3a5f'];
      let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
      [[0.04, 0.13, L / 2 - 0.04], [0.04, L / 2 + 0.03, L - 0.13], [0.35, 0.13, L / 2 - 0.04], [0.35, L / 2 + 0.03, L - 0.13]].forEach(([z, u0, u1], p) => {
        let u = u0; const fim = u1 - (p === 1 ? 0.22 : p === 2 ? 0.16 : 0);
        while (u < fim - 0.03) { const w = 0.03 + rnd() * 0.03, h = 0.17 + rnd() * 0.08, k = cores[Math.floor(rnd() * cores.length)];
          const d = 0.22 + rnd() * 0.04; B(u, 0.13, z, w, d, h, k, { rough: 0.6, arred: false }); B(u + 0.006, 0.131 + d, z + h * 0.7, w - 0.012, 0.003, 0.018, '#e6c36a', { sombra: false }); u += w + 0.004; }
        if (p === 1) { const l = B(-0.03, -0.11, 0, 0.035, 0.22, 0.22, '#c0392b', { rough: 0.6 }); pivo([l], fim + 0.05, z, 0.24, 0, 0).rotation.z = -0.35; [0, 0.035, 0.07].forEach((d, i) => B(fim + 0.09, 0.14, z + d, 0.12, 0.2, 0.034, cores[i + 2], { rough: 0.6, arred: false })); }
        if (p === 2) { S(fim + 0.08, 0.25, z + 0.07, 0.07, '#4a6fa5', { geo: GEO.esferaMed, rough: 0.4 }); C(fim + 0.08, 0.25, z, 0.04, 0.02, '#c9a24a', { metal: 0.7 }); }
      });
      vasoTorno(S, [[0, 0], [0.06, 0], [0.07, 0.1], [0, 0.1]], '#e8e1d4', { rough: 0.5 }).position.set(0.35, 0.66, 0.25);
      copaFolhas(S, [[0.35, 0.25, 0.8, 0.08], [0.25, 0.3, 0.72, 0.06], [0.45, 0.3, 0.71, 0.05]], { miolo: '#3f7a3a', cores: ['#4f9d55', '#5fae5f', '#3f8a46'], n: 18, comp: 0.05, larg: 0.022, seed: 31 });
      const tap = C(L / 2, 0.69, 0, 0.42, 0.012, '#ffffff', { rough: 1, sombra: false }); tap.scale.z = 0.72;
      quadroVivo('tapeteLeitura', 128, 128, c => { [['#e8b4a0', 64], ['#f4e3d0', 54], ['#d98c6e', 46], ['#f4e3d0', 42], ['#7fb3a8', 24], ['#f4e3d0', 18]].forEach(([k, r]) => { c.fillStyle = k; c.beginPath(); c.arc(64, 64, r, 0, 7); c.fill(); }); })(tap);
      S(0.5, 0.74, 0.17, 0.22, '#2fb3a6', { ...tec, geo: GEO.esferaMed, sz: 0.75, sy: 0.95 }); S(0.48, 0.58, 0.32, 0.16, '#2a9f93', { ...tec, geo: GEO.esferaMed, sz: 1.1, sy: 0.7 });   // pufe-saco
      S(L - 0.52, 0.7, 0, 0.72, '#ffd166', { ...tec, geo: GEO.puffGomos });                                              // puff de gomos
      B(L / 2 - 0.12, 0.66, 0.012, 0.24, 0.17, 0.012, '#8e2f2a', { rough: 0.6 });
      [-1, 1].forEach(s => { const p = B(-0.055, -0.075, 0, 0.11, 0.15, 0.012, '#fbf6ea', { rough: 0.8 }); pivo([p], L / 2 + s * 0.058, 0.026, 0.745, 0, 0).rotation.z = s * 0.12; });
      [[0.2, 0.92, '#2e6f9e'], [0.2, 0.92, '#e0a526'], [0.2, 0.92, '#c0392b']].forEach(([u, v, k], i) => B(u - 0.07 + i * 0.01, v - 0.05, i * 0.035, 0.14, 0.1, 0.034, k, { rough: 0.6 }));
      C(L - 0.14, 0.9, 0, 0.08, 0.025, '#2b2d31', { metal: 0.6, rough: 0.35 });
      tubo(S, [[L - 0.14, 0.9, 0.02], [L - 0.15, 0.88, 0.9], [L - 0.25, 0.8, 1.25], [L - 0.42, 0.72, 1.24], [L - 0.5, 0.7, 1.16]], 0.012, '#c9a24a', { metal: 0.8, rough: 0.3 });
      S(L - 0.5, 0.7, 1.04, 1, '#2f3540', { geo: new T3.CylinderGeometry(0.03, 0.1, 0.12, 18, 1, true), rough: 0.5 }).material.side = T3.DoubleSide;
      S(L - 0.5, 0.7, 1.0, 0.03, '#fff3c4', { emis: 0xfff0c0, emisI: 1, sombra: false });
    },
    // ---------- v1.54 · exclusivos de consultoria, energia solar e marketing ----------
    reuniaoExecutiva({ B, C, L }) {   // mesa de reunião escura com cadeiras de couro (v2.23: assento, encosto e pé de verdade)
      C(L / 2, 0.5, 0, 0.12, 0.7, '#2b2f36'); C(L / 2, 0.5, 0, 0.24, 0.04, '#2b2f36');
      B(0.12, 0.22, 0.7, L - 0.24, 0.56, 0.05, '#3a2a20', { map: texMadeira() });
      const couro = { rough: 0.5 }, cromo = { metal: 0.7, rough: 0.3 };
      [0.4, L / 2, L - 0.4].forEach(u => [0, 1].forEach(frente => {
        const v = frente ? 0.86 : 0.14;
        C(u, v, 0, 0.11, 0.025, '#aab2bd', cromo); C(u, v, 0.025, 0.02, 0.36, '#aab2bd', cromo);
        B(u - 0.14, v - 0.12, 0.38, 0.28, 0.24, 0.08, '#2a2c33', couro);
        B(u - 0.14, frente ? 0.94 : 0.0, 0.42, 0.28, 0.06, 0.44, '#2a2c33', couro);
        [-0.16, 0.13].forEach(d => B(u + d, v - 0.08, 0.53, 0.035, 0.16, 0.035, '#aab2bd', cromo));
      }));
      B(L / 2 - 0.2, 0.4, 0.75, 0.4, 0.2, 0.012, '#f7f4ee', { sombra: false });              // papéis
      C(0.4, 0.4, 0.75, 0.035, 0.1, '#f7f4ee'); C(L - 0.4, 0.6, 0.75, 0.035, 0.1, '#f7f4ee');   // xícaras
      B(L / 2 - 0.08, 0.5, 0.75, 0.16, 0.1, 0.02, '#26282c');                                // viva-voz
    },
    quadroEstrategia({ B, L }) {   // quadro de estratégia com post-its, setas e gráfico
      [0.06, L - 0.12].forEach(u => { B(u, 0.3, 0, 0.06, 0.06, 1.75, '#c9ced6', { metal: 0.6, rough: 0.3 }); B(u - 0.08, 0.16, 0, 0.22, 0.34, 0.04, '#c9ced6', { metal: 0.6 }); });
      B(0.1, 0.33, 0.6, L - 0.2, 0.04, 1.1, '#f7f4ee', { rough: 0.25 });
      const cores = ['#ffd166', '#f472b6', '#2ea8e6', '#2fb36d'];
      for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) B(0.22 + c * 0.32, 0.372, 0.75 + l * 0.27, 0.2, 0.005, 0.2, cores[(c + l) % 4], { sombra: false });
      B(0.22, 0.372, 1.58, 0.84, 0.005, 0.03, '#2b2f36', { sombra: false });                // título
      [0.3, 0.45, 0.62, 0.78].forEach((h, i) => B(L - 0.75 + i * 0.13, 0.372, 0.75, 0.09, 0.005, h, ['#2ea8e6', '#2fb36d', '#ff9f1c', '#e84a5f'][i], { sombra: false }));   // gráfico
    },
    loungeEspera({ B, C, S, L }) {   // duas poltronas de couro com mesinha e revistas
      [0.08, L - 0.68].forEach(u => {
        B(u, 0.2, 0.08, 0.6, 0.62, 0.3, '#8a4a2a', { rough: 0.45 });                       // assento
        B(u, 0.14, 0.08, 0.6, 0.12, 0.72, '#8a4a2a', { rough: 0.45 });                     // encosto
        [u, u + 0.5].forEach(x => B(x, 0.2, 0.08, 0.1, 0.62, 0.48, '#7a3f22', { rough: 0.45 }));   // braços
        [[u + 0.04, 0.24], [u + 0.52, 0.24], [u + 0.04, 0.76], [u + 0.52, 0.76]].forEach(([x, v]) => B(x, v, 0, 0.04, 0.04, 0.08, '#2b2f36'));
      });
      C(L / 2, 0.5, 0, 0.18, 0.42, '#2b2f36');
      C(L / 2, 0.5, 0.42, 0.2, 0.03, '#e2b77a', { map: texMadeira() });
      B(L / 2 - 0.1, 0.42, 0.45, 0.16, 0.2, 0.015, '#2ea8e6'); B(L / 2 - 0.06, 0.46, 0.465, 0.16, 0.2, 0.015, '#e84a5f');
      S(L / 2 + 0.1, 0.6, 0.5, 0.05, '#4cbf5a');
    },
    painelSolarDemo({ B, L }) {   // painel solar de exposição num cavalete (v2.23: placas coladas na moldura inclinada)
      const ang = 0.55, c = Math.cos(ang), s = Math.sin(ang), cy = 0.76, cz = 0.44, metal = { metal: 0.7, rough: 0.3 };
      const noPainel = (m, frente, fora) => { m.rotation.x = ang; m.position.y = cy - frente * s + fora * c; m.position.z = cz + frente * c + fora * s; };
      [0.2, L - 0.26].forEach(u => { B(u, 0.65, 0, 0.06, 0.06, 0.6, '#c9ced6', metal); B(u, 0.17, 0, 0.06, 0.06, 0.88, '#c9ced6', metal); B(u, 0.2, 0.18, 0.05, 0.48, 0.04, '#aab2bd', metal); });
      noPainel(B(0.06, 0, 0, L - 0.12, 0.74, 0.05, '#dfe4ea', { metal: 0.5, rough: 0.35 }), 0, 0);
      const lc = (L - 0.24) / 6;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) noPainel(B(0.12 + i * lc + 0.008, 0, 0, lc - 0.016, 0.21, 0.012, '#1f3f7a', { metal: 0.4, rough: 0.15, sombra: false }), (j - 1) * 0.225, 0.03);
      B(L / 2 - 0.03, 0.86, 0, 0.06, 0.06, 0.16, '#aab2bd', metal); B(L / 2 - 0.15, 0.82, 0, 0.3, 0.14, 0.03, '#aab2bd', metal);   // pé do visor
      B(L / 2 - 0.25, 0.85, 0.14, 0.5, 0.08, 0.32, '#ffd166', { rough: 0.5 });               // visor de economia
      B(L / 2 - 0.19, 0.931, 0.2, 0.38, 0.006, 0.2, '#23342b', { sombra: false });
      [0.05, 0.09, 0.07, 0.13].forEach((h, i) => B(L / 2 - 0.14 + i * 0.075, 0.937, 0.225, 0.045, 0.006, h, '#7ee2a0', { emis: 0x7ee2a0, emisI: 0.5, sombra: false }));
    },
    bancadaInversor({ B, C, S }) {   // v2.31: bancada de técnico: painel perfurado com ferramentas, inversor com visor, bateria em rack, multímetro e caixa de ferramentas
      const aco = { metal: 0.6, rough: 0.35 };
      [[0.08, 0.16], [0.86, 0.16], [0.08, 0.8], [0.86, 0.8]].forEach(([u, v]) => B(u, v, 0, 0.05, 0.05, 0.76, '#3a3f47', aco));
      B(0.08, 0.16, 0.12, 0.83, 0.69, 0.03, '#3a3f47', aco);                                                              // prateleira de baixo
      B(0.05, 0.14, 0.76, 0.9, 0.72, 0.05, '#c49a63', { map: texMadeira(), rough: 0.5 });
      const pp = B(0.06, 0.1, 0.81, 0.88, 0.035, 0.86, '#ffffff', { rough: 0.7 });
      quadroVivo('painelPerfurado', 176, 172, c => { c.fillStyle = '#d8c39b'; c.fillRect(0, 0, 176, 172); c.fillStyle = '#8a7350'; for (let x = 6; x < 176; x += 12) for (let y = 6; y < 172; y += 12) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); } })(pp);
      B(0.12, 0.135, 1.08, 0.34, 0.12, 0.46, '#f4f2ee', { rough: 0.3 }); B(0.12, 0.255, 1.08, 0.34, 0.004, 0.06, '#ff9f1c', { sombra: false });   // inversor
      const vis = B(0.17, 0.257, 1.36, 0.24, 0.004, 0.12, '#ffffff', { emis: 0xffffff, emisI: 0.8, sombra: false });
      quadroVivo('visorInversor', 96, 48, c => { c.fillStyle = '#0f2b1f'; c.fillRect(0, 0, 96, 48); c.fillStyle = '#5dffa0'; c.font = '800 20px Nunito, sans-serif'; c.fillText('5,2 kW', 8, 28); c.fillRect(8, 36, 60, 4); c.fillStyle = '#2e6b4a'; c.fillRect(68, 36, 20, 4); })(vis);
      [0.2, 0.26, 0.32].forEach((u, i) => S(u, 0.258, 1.22, 0.012, ['#2fd37a', '#2fd37a', '#ffb000'][i], { emis: [0x2fd37a, 0x2fd37a, 0xffb000][i], emisI: 0.9, sombra: false }));
      tubo(S, [[0.2, 0.2, 1.08], [0.21, 0.24, 0.95], [0.3, 0.3, 0.83]], 0.012, '#e84a5f', { rough: 0.5 }); tubo(S, [[0.36, 0.2, 1.08], [0.37, 0.24, 0.96], [0.5, 0.32, 0.83]], 0.012, '#2b2d31', { rough: 0.5 });
      [[0.56, 0.86], [0.62, 0.96]].forEach(([u, z], i) => B(u, 0.135, z + 0.14, 0.012, 0.02, 0.18, i ? '#c0392b' : '#e0a526', { rough: 0.4 }));   // chaves no painel
      tubo(S, [[0.72, 0.15, 1.42], [0.75, 0.15, 1.3], [0.8, 0.15, 1.22]], 0.012, '#9aa1ad', aco); B(0.69, 0.135, 1.42, 0.06, 0.02, 0.06, '#c0392b', { rough: 0.4 });   // alicate
      B(0.52, 0.3, 0.81, 0.36, 0.28, 0.3, '#2f3540', { rough: 0.4 }); B(0.52, 0.3, 1.1, 0.36, 0.28, 0.02, '#4a5260', { rough: 0.4 });   // bateria em rack
      for (let i = 0; i < 4; i++) B(0.56 + i * 0.07, 0.582, 0.98, 0.05, 0.004, 0.016, i < 3 ? '#2fd37a' : '#4a5260', { emis: i < 3 ? 0x2fd37a : 0, emisI: 0.8, sombra: false });
      [0.6, 0.8].forEach((u, i) => C(u, 0.42, 1.12, 0.022, 0.04, i ? '#e84a5f' : '#2b2d31'));
      B(0.2, 0.6, 0.81, 0.12, 0.2, 0.035, '#f2c11d', { rough: 0.4 }); B(0.215, 0.62, 0.845, 0.09, 0.07, 0.004, '#2b3a2f', { sombra: false }); C(0.26, 0.73, 0.845, 0.025, 0.008, '#2b2d31');   // multímetro
      const rolo = S(0.42, 0.72, 0.82, 1, '#e84a5f', { geo: new T3.TorusGeometry(0.06, 0.012, 6, 20), rough: 0.5 }); rolo.rotation.x = Math.PI / 2;
      B(0.2, 0.26, 0.15, 0.56, 0.42, 0.26, '#c0392b', { rough: 0.4 }); [0.2, 0.3].forEach(z => B(0.22, 0.681, z, 0.52, 0.004, 0.004, '#7a1f17', { sombra: false })); [0.17, 0.27, 0.36].forEach(z => B(0.44, 0.683, z, 0.08, 0.012, 0.012, '#c9ced6', { ...aco, sombra: false }));   // caixa de ferramentas
    },
    maqueteSolar({ B, C, S }) {   // v2.30: maquete de casa com telhado solar, árvore, bateria e poste de sol, num pedestal com plaquinha
      const ouro = { metal: 0.8, rough: 0.3 };
      B(0.16, 0.16, 0, 0.68, 0.68, 0.06, '#2b2f36', { rough: 0.5 }); B(0.2, 0.2, 0.06, 0.6, 0.6, 0.34, '#f4efe6', { rough: 0.45 }); const base = B(0.17, 0.17, 0.4, 0.66, 0.66, 0.04, '#2b2f36', { rough: 0.5 });
      B(0.38, 0.8, 0.2, 0.24, 0.006, 0.08, '#e6c36a', { ...ouro, sombra: false });                                       // plaquinha
      const grupo = base.parent, n0 = grupo.children.length;   // tudo de cima do pedestal desce 0,12
      B(0.2, 0.2, 0.56, 0.6, 0.6, 0.03, '#6cc067', { rough: 0.9 });                                                       // gramado
      B(0.37, 0.64, 0.59, 0.07, 0.15, 0.005, '#ddd2bd', { sombra: false });                                               // caminho
      B(0.3, 0.38, 0.59, 0.4, 0.26, 0.2, '#f6e3b4', { rough: 0.6 });                                                      // casa
      B(0.37, 0.64, 0.59, 0.07, 0.006, 0.13, '#8a5a2b', { sombra: false });
      [0.49, 0.6].forEach(u => B(u, 0.64, 0.66, 0.07, 0.006, 0.07, '#a9d8ff', { emis: 0x6fb6ff, emisI: 0.25, sombra: false }));
      B(0.7, 0.47, 0.66, 0.006, 0.08, 0.07, '#a9d8ff', { emis: 0x6fb6ff, emisI: 0.25, sombra: false });
      const f = new T3.Shape(); f.moveTo(-0.35, 0.79); f.lineTo(-0.67, 0.79); f.lineTo(-0.51, 0.93); f.closePath();       // telhado de duas águas
      const tel = new T3.ExtrudeGeometry(f, { depth: 0.46, bevelEnabled: false }); tel.rotateY(Math.PI / 2);
      S(0.27, 0, 0, 1, '#b5523b', { rough: 0.7, geo: tel });
      B(0.62, 0.42, 0.84, 0.05, 0.05, 0.13, '#b5523b', { rough: 0.7 });                                                   // chaminé
      const piv = new T3.Group(), p1 = B(-0.2, -0.075, 0.006, 0.19, 0.15, 0.012, '#ffffff', { metal: 0.4, rough: 0.25, sombra: false });
      p1.parent.add(piv); const p2 = B(0.01, -0.075, 0.006, 0.19, 0.15, 0.012, '#ffffff', { metal: 0.4, rough: 0.25, sombra: false });
      const pinta = quadroVivo('painelSolarTex', 96, 72, c => { c.fillStyle = '#1c3366'; c.fillRect(0, 0, 96, 72); c.strokeStyle = '#8fb3e8'; c.lineWidth = 2; for (let x = 0; x <= 96; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 72); c.stroke(); } for (let y = 0; y <= 72; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(96, y); c.stroke(); } c.strokeStyle = '#d7dde6'; c.lineWidth = 5; c.strokeRect(0, 0, 96, 72); });
      [p1, p2].forEach(m => { pinta(m); piv.add(m); }); piv.position.set(0.5, 0.86, 0.59); piv.rotation.x = Math.atan2(0.14, 0.16);
      C(0.25, 0.27, 0.59, 0.014, 0.09, '#6b4a2e'); S(0.25, 0.27, 0.72, 0.065, '#4c9a4a', { geo: GEO.esferaLow, flat: true, rough: 0.8 }); S(0.27, 0.29, 0.79, 0.045, '#5cae55', { geo: GEO.esferaLow, flat: true, rough: 0.8 });
      B(0.72, 0.6, 0.59, 0.06, 0.05, 0.08, '#e8eaee', { rough: 0.4 }); B(0.735, 0.651, 0.64, 0.03, 0.003, 0.012, '#38d36a', { emis: 0x38d36a, emisI: 0.9, sombra: false });   // bateria
      C(0.74, 0.25, 0.59, 0.007, 0.33, '#2b2f36'); S(0.74, 0.25, 0.95, 0.045, '#ffd166', { emis: 0xffb000, emisI: 0.8 });
      const aro = S(0.74, 0.25, 0.95, 1, '#ffe08a', { geo: new T3.TorusGeometry(0.068, 0.006, 6, 24), emis: 0xffc23a, emisI: 0.6, sombra: false }); animar.push(() => { aro.rotation.z = t * 0.6; });
      grupo.children.slice(n0).forEach(o => { o.position.y -= 0.12; });
    },
    telaoMetricas({ B, C, S, L }) {   // v2.57: painel de números legível (vendas, gráfico, metas), moldura fina, câmera, barra de som e pés com rodinhas
      const aco = { metal: 0.45, rough: 0.4 };
      [0.32, L - 0.38].forEach(u => { B(u, 0.36, 0.06, 0.06, 0.06, 1.4, '#2b2f36', aco); B(u - 0.02, 0.12, 0.05, 0.1, 0.6, 0.05, '#2b2f36', aco); [0.15, 0.65].forEach(v => C(u + 0.03, v, 0.035, 0.035, 0.05, '#17181b', { deitadoU: true })); }); [0.32, 0.62].forEach(z => B(0.38, 0.37, z, L - 0.76, 0.04, 0.05, '#2b2f36', aco)); B(0.55, 0.3, 0.6, L - 1.1, 0.26, 0.025, '#3a3f47', aco); B(0.72, 0.36, 0.625, 0.3, 0.16, 0.05, '#1d1f24', { rough: 0.4 }); B(0.95, 0.521, 0.645, 0.03, 0.002, 0.01, '#2fd37a', { emis: 0x2fd37a, emisI: 0.9, sombra: false });
      B(0.05, 0.42, 0.82, L - 0.1, 0.05, 1.0, '#17191e', { rough: 0.35, quina: 0.012 }); B(0.2, 0.37, 1.0, L - 0.4, 0.06, 0.6, '#2b2f36', { rough: 0.6 }); B(L / 2 - 0.3, 0.42, 0.765, 0.6, 0.06, 0.05, '#23262d', { rough: 0.5 }); B(L / 2 - 0.07, 0.42, 1.82, 0.14, 0.055, 0.045, '#23262d', { rough: 0.4 }); C(L / 2, 0.478, 1.842, 0.015, 0.01, '#5fc8f5', { deitadoV: true, emis: 0x2a6f9a, emisI: 0.6 });
      quadroVivo('painelMetricas', 640, 330, g => {
        g.fillStyle = '#101a30'; g.fillRect(0, 0, 640, 330); g.fillStyle = '#fff'; g.font = '800 26px Nunito, sans-serif'; g.fillText('Resultado do mês', 24, 38); g.fillStyle = '#6dffa8'; g.beginPath(); g.arc(604, 30, 7, 0, 7); g.fill(); const card = (x, y, w, h) => { g.fillStyle = '#1b2947'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); };
        [['Vendas', '1.284', '#6fd3ff'], ['Clientes', '342', '#ffd166'], ['Nota', '4,8 ★', '#ff9fc0']].forEach(([a, b, c], i) => { card(24 + i * 134, 58, 122, 76); g.fillStyle = '#a9b7d6'; g.font = '700 16px Nunito, sans-serif'; g.fillText(a, 38 + i * 134, 82); g.fillStyle = c; g.font = '800 32px Nunito, sans-serif'; g.fillText(b, 38 + i * 134, 118); });
        card(24, 148, 390, 160); [44, 62, 54, 84, 76, 104, 126].forEach((h, i) => { g.fillStyle = i === 6 ? '#ff9f1c' : '#3f8fe0'; g.beginPath(); g.roundRect(48 + i * 51, 294 - h, 32, h, 6); g.fill(); }); g.strokeStyle = '#ffd166'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); [60, 74, 72, 98, 94, 118, 136].forEach((h, i) => g[i ? 'lineTo' : 'moveTo'](64 + i * 51, 294 - h)); g.stroke();
        card(428, 58, 188, 134); g.lineWidth = 20; [[0, 0.72, '#2fd37a'], [0.72, 1, '#33466f']].forEach(([a, b, c]) => { g.strokeStyle = c; g.beginPath(); g.arc(522, 125, 44, a * 6.283 - 1.571, b * 6.283 - 1.571); g.stroke(); }); g.fillStyle = '#fff'; g.font = '800 24px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('72%', 522, 134);
        card(428, 206, 188, 102); g.textAlign = 'left'; [['#ff9f1c', 0.86], ['#6fd3ff', 0.62], ['#ff9fc0', 0.4]].forEach(([c, k], i) => { g.fillStyle = '#33466f'; g.beginPath(); g.roundRect(444, 226 + i * 26, 156, 12, 6); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(444, 226 + i * 26, 156 * k, 12, 6); g.fill(); });
      })(S(L / 2, 0.4715, 1.32, 1, '#ffffff', { emis: 0xffffff, emisI: 0.75, sombra: false, geo: new T3.PlaneGeometry(L - 0.15, 0.94) }));
    },
    mesaCriacao({ B, C, S }) {   // v2.35: mesa com gaveteiro, monitor no pé com tela desenhada, mesa digitalizadora, luminária, caneca e pote de lápis
      const branco = '#f7f4ee', mad = { map: texMadeira(), rough: 0.5 }, met = { metal: 0.6, rough: 0.3 };
      B(0.08, 0.2, 0, 0.3, 0.6, 0.72, branco);                                                    // gaveteiro
      [0.14, 0.36, 0.58].forEach(z => { B(0.1, 0.795, z - 0.09, 0.26, 0.012, 0.18, '#ece7dd'); B(0.19, 0.81, z + 0.02, 0.08, 0.015, 0.02, '#8a8f99', met); });
      B(0.86, 0.2, 0, 0.05, 0.6, 0.72, branco);                                                   // perna
      B(0.06, 0.16, 0.72, 0.88, 0.68, 0.04, '#d8b48a', mad);                                      // tampo de madeira
      B(0.42, 0.22, 0.76, 0.16, 0.12, 0.015, '#c9ced6', met); B(0.48, 0.24, 0.76, 0.04, 0.04, 0.28, '#c9ced6', met);   // pé do monitor
      B(0.16, 0.27, 0.98, 0.68, 0.035, 0.42, '#1d1f24');                                          // monitor
      B(0.3, 0.245, 1.04, 0.4, 0.03, 0.3, '#e6e8ec');                                             // costas do monitor
      quadroVivo('telaCriacao', 256, 160, g => {
        g.fillStyle = '#1f2330'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#2b3042'; g.fillRect(0, 0, 22, 160); g.fillRect(0, 0, 256, 14);
        ['#f472b6', '#ffd166', '#2ea8e6', '#2fb36d', '#7b61ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(6, 22 + i * 18, 10, 10); });
        g.fillStyle = '#f7f4ee'; g.fillRect(34, 24, 150, 122);
        g.fillStyle = '#ffd166'; g.beginPath(); g.arc(90, 70, 26, 0, 7); g.fill(); g.fillStyle = '#f472b6'; g.fillRect(104, 76, 60, 44); g.fillStyle = '#2ea8e6'; g.beginPath(); g.moveTo(48, 136); g.lineTo(84, 96); g.lineTo(120, 136); g.fill();
        g.fillStyle = '#3a4058'; [24, 46, 68, 90].forEach(y => g.fillRect(194, y, 52, 14));
      })(B(0.19, 0.306, 1.01, 0.62, 0.004, 0.36, '#ffffff', { emis: 0xffffff, emisI: 0.35, sombra: false }));
      B(0.76, 0.307, 1.3, 0.06, 0.004, 0.06, '#ffd166', { sombra: false }); B(0.2, 0.307, 1.06, 0.05, 0.004, 0.05, '#f472b6', { sombra: false });   // post-its
      B(0.16, 0.46, 0.76, 0.4, 0.27, 0.015, '#26282c', { rough: 0.3 });                           // mesa digitalizadora
      B(0.19, 0.49, 0.775, 0.32, 0.21, 0.003, '#3a3f47', { sombra: false });
      C(0.6, 0.62, 0.785, 0.008, 0.18, '#f7f4ee', { deitadoU: true });                             // caneta
      C(0.74, 0.42, 0.76, 0.035, 0.1, '#e84a5f');                                                  // pote de lápis
      [['#ffd166', -0.012, 0.01], ['#2ea8e6', 0.012, -0.008], ['#2fb36d', 0, 0.012]].forEach(([c, du, dv]) => C(0.74 + du, 0.42 + dv, 0.86, 0.006, 0.09, c));
      C(0.8, 0.66, 0.76, 0.04, 0.08, '#2ea8e6', { rough: 0.35 });                                  // caneca
      S(0.845, 0.66, 0.8, 0.6, '#2ea8e6', { geo: GEO.aro, rough: 0.35 });
      C(0.9, 0.3, 0.76, 0.05, 0.02, '#2b2f36');                                                    // luminária
      tubo(S, [[0.9, 0.3, 0.78], [0.92, 0.36, 1.05], [0.82, 0.5, 1.13]], 0.01, '#2b2f36', met);
      S(0.8, 0.52, 1.1, 0.055, '#2b2f36', { sz: 0.6, geo: GEO.esferaMed });
      S(0.8, 0.52, 1.075, 0.025, '#fff3c4', { emis: 0xffe8a0, emisI: 0.9 });
    },
    cantinhoFoto({ B, C, S, L }) {   // v2.31: estúdio de fotos: fundo infinito, neon de coração, arco de balões, ring light, softbox e banqueta
      const preto = '#2b2f36', metal = { metal: 0.6, rough: 0.35 };
      [0.08, L - 0.14].forEach(u => { B(u, 0.08, 0, 0.06, 0.06, 1.9, preto, metal); B(u - 0.06, 0.02, 0, 0.18, 0.18, 0.03, preto, metal); });
      C(0.08, 0.11, 1.86, 1, 1, preto, { ...metal, geo: new T3.CylinderGeometry(0.025, 0.025, L - 0.16, 10).rotateZ(Math.PI / 2).translate((L - 0.16) / 2, 0, 0) });
      C(0.08, 0.11, 1.86, 1, 1, '#f3b7c8', { rough: 0.9, geo: new T3.CylinderGeometry(0.06, 0.06, L - 0.3, 18).rotateZ(Math.PI / 2).translate((L - 0.16) / 2, 0, 0) });   // rolo de papel
      const arco = (r, ida) => { const p = []; for (let i = 1; i <= 7; i++) { const a = (ida ? i : 8 - i) / 8 * Math.PI / 2; p.push([0.4 - Math.cos(a) * r, 0.295 - Math.sin(a) * r]); } return p; };
      perfilU(S, [[0.12, 1.84], [0.12, 0.295], ...arco(0.28, true), [0.4, 0.015], [0.75, 0.015], [0.75, 0], [0.4, 0], ...arco(0.295, false), [0.105, 0.295], [0.105, 1.84]], 0.15, L - 0.3, '#f7c8d6', { rough: 0.95 }, 0);   // fundo infinito
      const cor = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, x = Math.pow(Math.sin(a), 3), y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; cor.push([L / 2 + x * 0.17, 0.15, 1.3 + y * 0.17]); }
      tubo(S, cor, 0.02, '#ff2e88', { emis: 0xff2e88, emisI: 1.6, sombra: false }, 0.02, 72);                         // neon de coração
      const bal = ['#ffd166', '#f472b6', '#ffffff', '#7fd1c7', '#f9a8c9'];
      for (let i = 0; i < 22; i++) { const k = i / 21, a = Math.PI * 0.08 + k * Math.PI * 0.84, r = 0.1 + (i % 3) * 0.012;
        S(L / 2 - Math.cos(a) * (L / 2 - 0.22), 0.22 + (i % 2) * 0.05, 0.25 + Math.sin(a) * 1.48, r * (i % 2 ? 0.85 : 1), bal[i % 5], { geo: GEO.esferaMed, rough: 0.25 }); }
      const bq = L / 2, bv = 0.55;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; tubo(S, [[bq + Math.cos(a) * 0.08, bv + Math.sin(a) * 0.08, 0.6], [bq + Math.cos(a) * 0.15, bv + Math.sin(a) * 0.15, 0]], 0.016, '#c49a63', { map: texMadeira(), rough: 0.5 }); }
      const aro = S(bq, bv, 0.24, 1, '#c49a63', { geo: new T3.TorusGeometry(0.115, 0.012, 6, 24), rough: 0.5 }); aro.rotation.x = Math.PI / 2;
      C(bq, bv, 0.6, 0.14, 0.045, '#e8cfa6', { map: texMadeira(), rough: 0.5 });
      const tripe = (u, v, h) => { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; tubo(S, [[u, v, 0.32], [u + Math.cos(a) * 0.16, v + Math.sin(a) * 0.16, 0]], 0.01, preto, metal); } C(u, v, 0.3, 0.012, h - 0.3, preto, metal); };
      tripe(L - 0.32, 0.8, 1.2); tripe(0.32, 0.8, 1.25);
      const ring = S(0, 0, 0, 1, '#fff7e8', { geo: new T3.TorusGeometry(0.15, 0.022, 8, 32), emis: 0xfff0d0, emisI: 1, sombra: false });
      pivo([ring, B(-0.035, -0.006, -0.07, 0.07, 0.012, 0.14, '#1d1f24'), B(-0.006, -0.004, -0.15, 0.012, 0.008, 0.08, preto, metal)], L - 0.32, 1.32, 0.8, 0, -1.94);
      pivo([B(-0.17, -0.2, -0.13, 0.34, 0.2, 0.26, '#1d1f24', { rough: 0.6 }), B(-0.16, 0.002, -0.12, 0.32, 0.004, 0.24, '#ffffff', { emis: 0xfff6e8, emisI: 0.9, sombra: false })], 0.32, 1.38, 0.8, 0.15, 1.94);   // softbox
    },
    // ---------- v1.53 · exclusivos de marmitas, estúdio e coworking ----------
    seladora({ B, C, S }) {   // v2.57: bancada inox com seladora de bandeja (rolo de filme e prensa), marmitas com comida de verdade e talheres
      const inox = { metal: 0.7, rough: 0.3 }, branco = { rough: 0.35 };
      [[0.1, 0.2], [0.85, 0.2], [0.1, 0.76], [0.85, 0.76]].forEach(([u, v]) => { C(u + 0.025, v + 0.025, 0.04, 0.026, 0.74, '#c9ced6', inox); C(u + 0.025, v + 0.025, 0, 0.034, 0.05, '#2b2d31', { rough: 0.7 }); });
      B(0.05, 0.15, 0.78, 0.9, 0.7, 0.045, '#c9ced6', { ...inox, quina: 0.018 }); B(0.05, 0.15, 0.825, 0.9, 0.02, 0.1, '#c9ced6', inox); B(0.11, 0.2, 0.25, 0.78, 0.6, 0.03, '#b9c0c9', inox);
      B(0.12, 0.24, 0.825, 0.38, 0.5, 0.09, '#f7f4ee', { ...branco, quina: 0.03 }); B(0.15, 0.3, 0.915, 0.32, 0.36, 0.012, '#5b6370', inox); [0.1, 0.49].forEach(u => B(u, 0.27, 0.86, 0.03, 0.1, 0.32, '#c9ced6', inox));
      C(0.31, 0.31, 1.15, 0.062, 0.34, '#e6f4fa', { deitadoU: true, rough: 0.15 }); [-1, 1].forEach(s => C(0.31 + s * 0.175, 0.31, 1.15, 0.075, 0.014, '#e84a5f', { deitadoU: true, rough: 0.5 })); const filme = B(-0.15, 0, 0, 0.3, 0.3, 0.004, '#e6f6fb', { opac: 0.4, depthWrite: false, sombra: false }); pivo([filme], 0.31, 1.1, 0.34, 0.45);
      const tampa = [B(-0.17, 0, 0, 0.34, 0.36, 0.05, '#e84a5f', { rough: 0.4, quina: 0.02 }), C(0, 0.34, 0.075, 0.016, 0.26, '#2b2d31', { deitadoU: true }), ...[-0.11, 0.11].map(u => B(u - 0.01, 0.31, 0.04, 0.02, 0.045, 0.045, '#2b2d31'))]; fixo(pivo(tampa, 0.31, 0.98, 0.3, -0.42));
      quadroVivo('visorSeladora', 128, 40, g => { g.fillStyle = '#10211a'; g.fillRect(0, 0, 128, 40); g.fillStyle = '#6dff9e'; g.font = '800 26px Nunito, sans-serif'; g.fillText('180°C', 10, 29); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(108, 20, 8, 0, 7); g.fill(); })(B(0.17, 0.741, 0.852, 0.16, 0.003, 0.045, '#ffffff', { emis: 0xffffff, emisI: 0.6, sombra: false })); [0.37, 0.43].forEach((u, i) => C(u, 0.744, 0.874, 0.016, 0.012, i ? '#e84a5f' : '#2fb36d', { deitadoV: true }));
      const marm = (u, v, z, k, tampada = true) => { B(u, v, z, 0.21, 0.16, 0.05, '#2f3239', { rough: 0.5, quina: 0.012 }); [['#fbf7ea', 0.012, 0.012, 0.088, 0.136], [['#8a4a2a', '#c96a2a', '#a8402f'][k % 3], 0.108, 0.012, 0.09, 0.075], [['#3f9a4b', '#ff9f1c', '#5fae4a'][k % 3], 0.108, 0.092, 0.09, 0.056]].forEach(([c, a, b, w, d]) => B(u + a, v + b, z + 0.038, w, d, 0.018, c, { rough: 0.9, sombra: false })); if (tampada) B(u - 0.003, v - 0.003, z + 0.057, 0.216, 0.166, 0.008, '#e6f4fa', { opac: 0.35, rough: 0.1, depthWrite: false, sombra: false }); };
      marm(0.205, 0.42, 0.927, 0, false); [0, 1, 2].forEach(i => { marm(0.6, 0.24, 0.825 + i * 0.058, i, i === 2); marm(0.6 + (i % 2) * 0.012, 0.5, 0.825 + i * 0.058, i + 1, i === 2); }); [0, 1].forEach(i => marm(0.16, 0.36, 0.28 + i * 0.058, i + 2, false));
      B(0.5, 0.32, 0.28, 0.32, 0.34, 0.2, '#c99a62', { rough: 0.9, quina: 0.008 }); B(0.53, 0.661, 0.34, 0.15, 0.003, 0.08, '#fbf8f1', { sombra: false }); C(0.88, 0.72, 0.825, 0.04, 0.1, '#ffd166', { rough: 0.5 }); [[-0.014, 0, 0.1], [0.012, 0.008, 0.12], [0.002, -0.014, 0.09]].forEach(([a, b, h]) => C(0.88 + a, 0.72 + b, 0.86, 0.006, h + 0.03, '#f7f4ee', { sombra: false }));
    },
    panelao({ B, C, S }) {   // v2.58: fogareiro de estrutura aberta com botijão embaixo, chama azul, panelões com alças e tampa, concha e vapor
      const ferro = { metal: 0.35, rough: 0.5 }, inox = { metal: 0.6, rough: 0.28 }, sem = { sombra: false };
      [[0.08, 0.14], [0.87, 0.14], [0.08, 0.81], [0.87, 0.81]].forEach(([u, v]) => { B(u, v, 0, 0.05, 0.05, 0.5, '#2f343c', ferro); B(u - 0.01, v - 0.01, 0, 0.07, 0.07, 0.02, '#1b1d21', ferro); });
      B(0.1, 0.16, 0.1, 0.8, 0.68, 0.025, '#4a505b', ferro); B(0.06, 0.12, 0.46, 0.88, 0.76, 0.05, '#3a3f47', ferro); B(0.08, 0.86, 0.36, 0.84, 0.03, 0.11, '#454b55', ferro);
      { S(0.36, 0.48, 0.125, 1, '#4a6f8f', { rough: 0.55, geo: new T3.LatheGeometry([[0.001, 0], [0.12, 0], [0.13, 0.02], [0.145, 0.05], [0.145, 0.17], [0.11, 0.23], [0.04, 0.25], [0.001, 0.25]].map(p => new T3.Vector2(...p)), 22) }); C(0.36, 0.48, 0.37, 0.022, 0.035, '#c9a24c', inox); tubo(S, [[0.38, 0.48, 0.39], [0.5, 0.5, 0.41], [0.6, 0.6, 0.36], [0.62, 0.8, 0.42]], 0.011, '#e0762f', {}, 0.011, 12); }   // botijão e mangueira
      [0.64, 0.74].forEach((u, i) => B(u, 0.3, 0.125, 0.09, 0.32, 0.16 + i * 0.03, i ? '#e2cf9f' : '#cfae74', { rough: 0.95, quina: 0.02 }));                                                 // sacos de mantimento
      [0.24, 0.5, 0.76].forEach(u => { C(u, 0.9, 0.415, 0.03, 0.025, '#1b1d21', { deitadoV: true }); B(u - 0.004, 0.912, 0.42, 0.008, 0.003, 0.022, '#ffb347', sem); });
      [[0.29, 0.44, 0.185, 0.33], [0.71, 0.5, 0.16, 0.25]].forEach(([u, v, r, h], i) => {
        for (let k = 0; k < 4; k++) { const b = B(u - r * 1.05, v - 0.009, 0.535, r * 2.1, 0.018, 0.022, '#17191d', ferro); b.rotation.y = k * Math.PI / 4; }
        C(u, v, 0.512, r * 0.62, 0.014, '#2e7bff', { emis: 0x2e7bff, emisI: 0.9, ...sem });
        S(u, v, 0.557, 1, '#c9ced6', { ...inox, geo: new T3.LatheGeometry([[0.001, 0], [r * 0.94, 0], [r, 0.02], [r, h - 0.012], [r + 0.012, h], [r - 0.006, h + 0.004], [r - 0.012, h - 0.03], [0.001, h - 0.032]].map(p => new T3.Vector2(...p)), 28) });
        [0.3, 0.75].forEach(k => S(u, v, 0.557 + h * k, 1, '#aab1bc', { ...inox, ...sem, geo: aroDeitado(r + 0.001, 0.004, 5, 28) }));
        [-1, 1].forEach(s => tubo(S, [[u + s * (r - 0.005), v - 0.05, 0.557 + h * 0.78], [u + s * (r + 0.05), v - 0.035, 0.557 + h * 0.8], [u + s * (r + 0.05), v + 0.035, 0.557 + h * 0.8], [u + s * (r - 0.005), v + 0.05, 0.557 + h * 0.78]], 0.011, '#8d949f', inox, 0.011, 10));
        C(u, v, 0.557 + h - 0.026, r - 0.014, 0.008, i ? '#e8b04a' : '#a4562f', { rough: 0.35, ...sem }); for (let k = 0; k < 9; k++) S(u + Math.cos(k * 2.4) * r * 0.6 * ((k % 3 + 1) / 3), v + Math.sin(k * 2.4) * r * 0.6 * ((k % 3 + 1) / 3), 0.557 + h - 0.016, 0.02, i ? ['#f7e3a4', '#e07b3a', '#5fae57'][k % 3] : ['#5b2c1a', '#7a3b22', '#d98a5a'][k % 3], { geo: GEO.esferaLow, sz: 0.6, ...sem });
        vaporXicara(S, u, v, 0.6 + h);
      });
      tubo(S, [[0.33, 0.46, 0.84], [0.4, 0.44, 1.0], [0.43, 0.43, 1.14]], 0.011, '#c98a4f', {}, 0.014, 6);
    },
    motoEntrega({ B, C, S, L }) {   // moto de entrega com baú térmico (v2.23: coluna de direção inteira, guidão preso e para-lamas)
      const verm = { rough: 0.4 }, pr = L - 0.35;
      [0.35, pr].forEach(u => { C(u, 0.5, 0.2, 0.2, 0.1, '#26282c', { deitadoV: true, rough: 0.7 }); C(u, 0.5, 0.2, 0.1, 0.12, '#c9ced6', { deitadoV: true, metal: 0.7 }); });
      B(0.45, 0.38, 0.22, L - 1.0, 0.24, 0.12, '#2b2f36');                                  // assoalho
      tubo(S, [[pr, 0.5, 0.2], [pr - 0.12, 0.5, 0.6], [pr - 0.23, 0.5, 1.02]], 0.03, '#c9ced6', { metal: 0.7, rough: 0.3 });   // coluna de direção
      const fr = B(pr - 0.23, 0.36, 0.3, 0.13, 0.28, 0.56, '#e84a5f', verm); fr.rotation.z = 0.27;   // carenagem da frente
      const pl = B(pr - 0.2, 0.41, 0.38, 0.38, 0.18, 0.07, '#e84a5f', verm); pl.rotation.z = -0.12;   // para-lama
      B(pr - 0.32, 0.4, 0.9, 0.17, 0.2, 0.13, '#e84a5f', verm);                              // painel
      S(pr - 0.14, 0.5, 0.96, 0.065, '#fff7d6', { emis: 0xfff0b0, emisI: 0.6 });             // farol
      C(pr - 0.25, 0.5, 1.05, 0.016, 0.56, '#2b2f36', { deitadoV: true });                   // guidão
      [0.25, 0.75].forEach(v => { C(pr - 0.25, v, 1.05, 0.028, 0.12, '#17181b', { deitadoV: true }); });
      [0.32, 0.68].forEach(v => { C(pr - 0.24, v, 1.05, 0.008, 0.14, '#2b2f36'); S(pr - 0.24, v, 1.21, 0.05, '#2b2f36', { sx: 0.35 }); });   // retrovisores
      B(0.25, 0.36, 0.34, 0.7, 0.28, 0.22, '#e84a5f', verm);                                 // traseira
      B(0.5, 0.37, 0.55, 0.45, 0.26, 0.07, '#2b2f36', { rough: 0.6 });                       // banco
      B(0.06, 0.45, 0.42, 0.2, 0.1, 0.05, '#e63946', { emis: 0xe63946, emisI: 0.3 });        // lanterna
      B(0.04, 0.26, 0.56, 0.48, 0.48, 0.44, '#ff9f1c', { rough: 0.5 });                      // baú térmico
      B(0.1, 0.739, 0.68, 0.36, 0.005, 0.2, '#f7f4ee', { sombra: false });
      S(0.28, 0.742, 0.78, 0.05, '#e84a5f', { sy: 0.2, sombra: false });
    },
    mesaSom({ B, C, S, L }) {   // v2.59: mesa de som com painel inclinado cheio de controles, monitores com cones, fone apoiado e microfone em braço articulado
      const mad = { map: texMadeira(), rough: 0.5 }, sem = { sombra: false }, pr = { rough: 0.45 }, aco = { metal: 0.45, rough: 0.4 };
      [0.08, L - 0.14].forEach(u => { B(u, 0.2, 0, 0.06, 0.6, 0.74, '#3a2a20', mad); B(u - 0.01, 0.17, 0, 0.08, 0.66, 0.03, '#23262c', aco); }); B(0.14, 0.22, 0.36, L - 0.28, 0.03, 0.36, '#2f2219', mad); B(0.04, 0.13, 0.74, L - 0.08, 0.74, 0.05, '#5a3f2c', mad); B(0.04, 0.862, 0.745, L - 0.08, 0.012, 0.04, '#c9a24a', { metal: 0.5, rough: 0.35, ...sem });
      const w = L - 1.0, G = [B(-w / 2, -0.4, -0.05, w, 0.4, 0.055, '#23262c', pr), B(-w / 2 - 0.02, -0.405, -0.055, 0.025, 0.41, 0.075, '#8a5a34', mad), B(w / 2 - 0.005, -0.405, -0.055, 0.025, 0.41, 0.075, '#8a5a34', mad)];
      const pl = new T3.Mesh(GEO.plano, material('#ffffff', { rough: 0.5 })); pl.rotation.x = -Math.PI / 2; pl.scale.set(w - 0.02, 0.385, 1); pl.position.set(0, 0.0065, -0.2); G[0].parent.add(pl); G.push(pl);
      quadroVivo('mesaSomPainel', 512, 200, c => { c.fillStyle = '#2b2f37'; c.fillRect(0, 0, 512, 200); for (let i = 0; i < 12; i++) { const x = 8 + i * 41.5; c.fillStyle = i % 2 ? '#31363f' : '#383e48'; c.fillRect(x, 4, 38, 192); for (let k = 0; k < 3; k++) { c.fillStyle = '#15171b'; c.beginPath(); c.arc(x + 19, 20 + k * 24, 9.5, 0, 7); c.fill(); c.fillStyle = ['#e84a5f', '#2ea8e6', '#ffd166'][k]; c.beginPath(); c.arc(x + 19, 20 + k * 24, 6.5, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; const a = rnd(i * 5 + k) * 4 + 2; c.beginPath(); c.moveTo(x + 19, 20 + k * 24); c.lineTo(x + 19 + Math.cos(a) * 6, 20 + k * 24 + Math.sin(a) * 6); c.stroke(); } c.fillStyle = '#0d0f12'; c.fillRect(x + 11, 92, 5, 96); for (let k = 0; k < 10; k++) { c.fillStyle = k < 2 ? '#e84a5f' : k < 4 ? '#ffd166' : '#2fd37a'; c.globalAlpha = k < 9 - rnd(i + 50) * 7 ? 0.25 : 1; c.fillRect(x + 25, 94 + k * 9.5, 7, 7); } c.globalAlpha = 1; } })(pl);
      for (let i = 0; i < 12; i++) G.push(B(-w / 2 + 0.01 + (w - 0.02) * (8 + i * 41.5 + 13.5) / 512 - 0.014, -0.17 + rnd(i * 7 + 3) * 0.11, 0.007, 0.028, 0.034, 0.02, i % 4 === 3 ? '#e84a5f' : '#f4f1ea', sem)); fixo(pivo(G, L / 2, 0.845, 0.82, 0.16));
      const cone = (r, f = 1) => { const g = new T3.LatheGeometry([[r * 1.18, -0.018], [r * 1.18, 0.014], [r, 0.016], [r * 0.85, 0.004], [r * 0.4, -0.012 * f], [r * 0.32, 0.004], [0.001, 0.01]].reverse().map(p => new T3.Vector2(...p)), 22); g.rotateX(Math.PI / 2); return g; };
      [0.12, L - 0.4].forEach(u => { B(u + 0.02, 0.24, 0.79, 0.24, 0.2, 0.025, '#4a4f5a', { rough: 0.9 }); B(u, 0.21, 0.815, 0.28, 0.25, 0.42, '#2b2e35', pr); B(u + 0.012, 0.46, 0.827, 0.256, 0.006, 0.396, '#353941', { ...pr, ...sem }); S(u + 0.14, 0.481, 0.945, 1, '#e8b23a', { ...pr, ...sem, geo: cone(0.075) }); S(u + 0.14, 0.481, 1.125, 1, '#5a606c', { ...pr, ...sem, geo: cone(0.04) }); B(u + 0.02, 0.4665, 0.835, 0.016, 0.002, 0.008, '#5ad1ff', { emis: 0x5ad1ff, emisI: 1, ...sem }); });
      { const m = L / 2 + 0.02, br = [[m - 0.42, 0.2, 0.79], [m - 0.42, 0.2, 1.02]]; C(m - 0.42, 0.2, 0.79, 0.045, 0.03, '#23262c', aco); tubo(S, [br[0], [m - 0.42, 0.2, 0.9], br[1]], 0.013, '#23262c', aco, 0.013, 2); tubo(S, [br[1], [m - 0.28, 0.21, 1.2], [m - 0.14, 0.22, 1.38]], 0.011, '#3a3f47', aco, 0.011, 3); tubo(S, [[m - 0.14, 0.22, 1.38], [m - 0.06, 0.29, 1.35], [m, 0.36, 1.31]], 0.011, '#3a3f47', aco, 0.011, 4); [br[1], [m - 0.14, 0.22, 1.38]].forEach(p => S(...p, 0.02, '#c9a24a', { ...aco, geo: GEO.esferaMed, ...sem }));
        S(m, 0.37, 1.16, 1, '#4a4f5a', { ...aco, geo: new T3.LatheGeometry([[0.001, 0], [0.03, 0], [0.036, 0.02], [0.036, 0.15], [0.028, 0.16], [0.001, 0.16]].map(p => new T3.Vector2(...p)), 18) }); C(m, 0.37, 1.18, 0.0375, 0.075, '#b9c0ca', { ...aco, ...sem }); { const g = new T3.TorusGeometry(0.06, 0.005, 5, 20); S(m, 0.45, 1.22, 1, '#17191d', { geo: g, ...sem }); C(m, 0.45, 1.22, 0.057, 0.003, '#2b2d31', { deitadoV: true, opac: 0.6, ...sem }); } }
      { const u = L - 0.55, v = 0.68; [-0.075, 0.075].forEach(d => { S(u + d, v, 0.83, 0.042, '#23262c', { geo: GEO.esferaMed, sx: 0.55, rough: 0.8 }); }); tubo(S, [[u - 0.08, v, 0.84], [u - 0.07, v - 0.07, 0.9], [u, v - 0.1, 0.92], [u + 0.07, v - 0.07, 0.9], [u + 0.08, v, 0.84]], 0.012, '#e8b23a', { rough: 0.5 }, 0.012, 12); }   // fone
    },
    cameraTripe({ B, C, S }) {   // v2.59: câmera de vídeo com para-sol, visor virado, microfone e alça, tripé com braço, e softbox em pirâmide
      const pr = { rough: 0.45 }, sem = { sombra: false }, aco = { metal: 0.4, rough: 0.4 }, L2 = (p, n = 22) => { const g = new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), n); g.rotateX(Math.PI / 2); return g; }, u0 = 0.33, v0 = 0.42;
      [0.5, 2.6, 4.7].forEach(a => { const p = (r, z) => [u0 + Math.cos(a) * r, v0 + Math.sin(a) * r, z]; tubo(S, [p(0.035, 0.98), p(0.1, 0.72), p(0.16, 0.46)], 0.019, '#2b2f36', aco, 0.019, 3); tubo(S, [p(0.15, 0.5), p(0.2, 0.28), p(0.255, 0.03)], 0.013, '#8b93a0', aco, 0.012, 3); S(...p(0.158, 0.47), 0.024, '#e8602a', { geo: GEO.esferaMed, rough: 0.5 }); S(...p(0.258, 0.018), 0.02, '#17191d', { geo: GEO.esferaMed }); tubo(S, [p(0.01, 0.4), p(0.08, 0.41), p(0.165, 0.43)], 0.007, '#2b2f36', aco, 0.007, 2); });
      C(u0, v0, 0.36, 0.014, 0.62, '#3a3f49', aco); C(u0, v0, 0.96, 0.05, 0.05, '#2b2f36', aco); S(u0, v0, 1.03, 0.045, '#3a3f49', { ...aco, geo: GEO.esferaMed }); B(u0 - 0.05, v0 - 0.09, 1.06, 0.1, 0.2, 0.02, '#23262c', pr); tubo(S, [[u0 - 0.03, v0 - 0.03, 1.04], [u0 - 0.1, v0 - 0.17, 0.98], [u0 - 0.17, v0 - 0.3, 0.9]], 0.01, '#3a3f49', aco, 0.016, 5);
      B(u0 - 0.075, v0 - 0.17, 1.08, 0.15, 0.3, 0.17, '#2b2e35', { ...pr, quina: 0.02 }); B(u0 + 0.075, v0 - 0.12, 1.1, 0.006, 0.2, 0.09, '#3d424d', { ...pr, ...sem }); [0, 1, 2].forEach(i => C(u0 + 0.083, v0 - 0.08 + i * 0.055, 1.13, 0.012, 0.006, ['#e84a5f', '#c9ced6', '#c9ced6'][i], { deitadoU: true, ...sem })); B(u0 - 0.05, v0 - 0.225, 1.1, 0.1, 0.06, 0.12, '#1d1f24', pr);
      S(u0, v0 + 0.13, 1.165, 1, '#1d1f24', { ...pr, geo: L2([[0.001, 0], [0.06, 0], [0.06, 0.05], [0.066, 0.052], [0.066, 0.08], [0.058, 0.082], [0.058, 0.13], [0.07, 0.15], [0.07, 0.165], [0.055, 0.165], [0.05, 0.14], [0.001, 0.138]]) }); S(u0, v0 + 0.235, 1.165, 1, '#e8602a', { ...sem, geo: L2([[0.059, 0], [0.062, 0.002], [0.062, 0.008], [0.059, 0.01]]) }); C(u0, v0 + 0.272, 1.165, 0.049, 0.004, '#3a6ea5', { deitadoV: true, rough: 0.08, ...sem }); S(u0 - 0.017, v0 + 0.275, 1.182, 0.011, '#dff1fb', { geo: GEO.tacha, sy: 0.2, ...sem });
      [[-0.1, 1.245, 0.2, 0.01], [-0.1, 1.075, 0.2, 0.01]].forEach(([a, z, w, h]) => B(u0 + a, v0 + 0.27, z, w, 0.1, h, '#17191d', pr)); [-0.1, 0.09].forEach(a => B(u0 + a, v0 + 0.27, 1.075, 0.01, 0.1, 0.18, '#17191d', pr));
      tubo(S, [[u0, v0 - 0.12, 1.24], [u0, v0 - 0.11, 1.32], [u0, v0 + 0.06, 1.325], [u0, v0 + 0.08, 1.24]], 0.014, '#23262c', pr, 0.014, 12); C(u0 + 0.045, v0 + 0.06, 1.3, 0.018, 0.2, '#4a4f5a', { deitadoV: true, rough: 0.95 });
      quadroVivo('cameraVisor', 128, 84, c => { c.fillStyle = '#6fb4d8'; c.fillRect(0, 0, 128, 84); c.fillStyle = '#e8b98a'; c.beginPath(); c.arc(64, 36, 15, 0, 7); c.fill(); c.fillStyle = '#2f4f86'; c.fillRect(38, 54, 52, 30); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(10, 8, 108, 68); c.fillStyle = '#e8313f'; c.beginPath(); c.arc(20, 18, 5, 0, 7); c.fill(); })((() => { B(u0 - 0.215, v0 - 0.02, 1.12, 0.14, 0.014, 0.1, '#17191d', pr); return B(u0 - 0.209, v0 - 0.005, 1.126, 0.128, 0.002, 0.088, '#ffffff', { emis: 0xffffff, emisI: 0.5, arred: false, ...sem }); })()); S(u0 + 0.06, v0 + 0.133, 1.225, 0.01, '#e84a5f', { geo: GEO.tacha, emis: 0xe84a5f, emisI: 1.2, ...sem });
      const u1 = 0.76, v1 = 0.3; [0.2, 2.3, 4.4].forEach(a => { tubo(S, [[u1, v1, 0.26], [u1 + Math.cos(a) * 0.09, v1 + Math.sin(a) * 0.09, 0.12], [u1 + Math.cos(a) * 0.17, v1 + Math.sin(a) * 0.17, 0.015]], 0.011, '#2b2f36', aco, 0.011, 3); }); C(u1, v1, 0.1, 0.016, 0.75, '#2b2f36', aco); C(u1, v1, 0.8, 0.022, 0.05, '#e8602a', pr); C(u1, v1, 0.85, 0.011, 0.55, '#8b93a0', aco); B(u1 - 0.035, v1 - 0.09, 1.36, 0.07, 0.12, 0.08, '#2b2e35', pr);
      { const g = new T3.CylinderGeometry(0.283, 0.06, 0.18, 4, 1, true); g.rotateY(Math.PI / 4); g.rotateX(Math.PI / 2); const s = S(0, 0.1, 0, 1, '#23262c', { geo: g, rough: 0.7, flat: true }); s.material.side = T3.DoubleSide; const d = B(-0.19, 0.182, -0.19, 0.38, 0.01, 0.38, '#fff7e8', { emis: 0xfff0d0, emisI: 0.75, ...sem }), bs = [[-0.2, -0.2, 0.4, 0.014], [-0.2, 0.186, 0.4, 0.014], [-0.2, -0.2, 0.014, 0.4], [0.186, -0.2, 0.014, 0.4]].map(([a, z, w, h]) => B(a, 0.18, z, w, 0.03, h, '#17191d', pr)); fixo(pivo([s, d, ...bs], u1, 1.4, v1 + 0.02, 0.15)); }
    },
    paredeAcustica({ B, L }) {   // painel acústico com letreiro ON AIR (v2.24: com o texto e gomos de espuma)
      B(0.04, 0.04, 0, L - 0.08, 0.06, 1.98, '#3a3f47', { rough: 0.9 });
      const n = Math.round((L - 0.2) / 0.3), lg = (L - 0.2) / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const u = 0.1 + i * lg + 0.015, z = 0.08 + j * 0.4, w = lg - 0.03, h = 0.37, c = (i + j) % 2 ? '#7b61ff' : '#3d2f7a';
        B(u, 0.1, z, w, 0.02, h, c, { rough: 0.95 });
        for (let k = 0; k < 4; k++) if ((i + j) % 2) B(u + (k + 0.18) * w / 4, 0.115, z + 0.015, w / 4 * 0.64, 0.035, h - 0.03, c, { rough: 0.95, sombra: false }); else B(u + 0.015, 0.115, z + (k + 0.18) * h / 4, w - 0.03, 0.035, h / 4 * 0.64, c, { rough: 0.95, sombra: false });   // gomos
      }
      B(L / 2 - 0.42, 0.1, 1.7, 0.84, 0.1, 0.26, '#1c1e22');
      const luz = B(L / 2 - 0.39, 0.202, 1.725, 0.78, 0.008, 0.21, '#ffffff', { emis: 0xffffff, emisI: 0.9, sombra: false });
      quadroVivo('onAir', 256, 70, g => { g.fillStyle = '#7d0d18'; g.fillRect(0, 0, 256, 70); g.fillStyle = '#e01f33'; g.fillRect(5, 5, 246, 60); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(36, 35, 11, 0, 7); g.fill(); g.font = '800 46px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ON AIR', 146, 38, 180); })(luz);
    },
    mesaCompartilhada({ B, C, S, L }) {   // v2.49: mesa de coworking: floreira com folhagem, notebooks com tela e teclado, cadernos, xícara e tomadas
      [0.14, L - 0.2].forEach(u => { B(u, 0.14, 0.68, 0.06, 0.72, 0.06, '#2b2f36'); [0.16, 0.8].forEach(v => B(u, v, 0, 0.06, 0.05, 0.7, '#2b2f36')); B(u, 0.14, 0, 0.06, 0.72, 0.035, '#2b2f36'); }); B(0.2, 0.47, 0.6, L - 0.4, 0.06, 0.06, '#2b2f36');
      B(0.04, 0.08, 0.74, L - 0.08, 0.84, 0.05, '#e2b77a', { map: texMadeira() });
      B(0.34, 0.44, 0.79, L - 0.68, 0.12, 0.1, '#fbf6ec', { rough: 0.4 }); B(0.36, 0.455, 0.885, L - 0.72, 0.09, 0.008, '#5b4030', { rough: 1, sombra: false });
      const n = Math.round((L - 0.7) / 0.13); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = k * 1.57 + i * 0.7, f = S(0.41 + i * (L - 0.82) / (n - 1) + Math.sin(a) * 0.03, 0.5 + Math.cos(a) * 0.025, 0.92, 1, ['#4cae5c', '#67c274', '#3d9450'][(i + k) % 3], { geo: GEO.folha, rough: 0.7 }); f.scale.set(0.03, 0.075 + rnd(i * 5 + k) * 0.035, 0.02); f.rotation.order = 'YXZ'; f.rotation.set(0.45, a, 0); }
      const telas = [];
      [[0.36, 0.13, 1], [L - 0.72, 0.13, 1], [L / 2 - 0.18, 0.63, 0]].forEach(([u, v, frente], i) => {   // quem senta de um lado ou do outro
        B(u, v, 0.79, 0.36, 0.23, 0.014, '#c9ced6', { metal: 0.5, rough: 0.3, sombra: false }); B(u + 0.03, frente ? v + 0.03 + 0.05 : v + 0.05, 0.804, 0.3, 0.1, 0.002, '#3b4250', { sombra: false });
        const vv = frente ? v + 0.23 : v, s = frente ? 1 : -1;
        fixo(pivo([B(-0.18, -0.006, 0, 0.36, 0.012, 0.24, '#b9bfc9', { metal: 0.5, rough: 0.3 }), (telas[i] = B(-0.165, s > 0 ? -0.0085 : 0.0065, 0.015, 0.33, 0.002, 0.21, '#bfe3ff', { emis: 0x6fb6ff, emisI: 0.45, sombra: false }))], u + 0.18, 0.8, vv, s * 0.25));
      });
      C(L - 0.42, 0.74, 0.79, 0.075, 0.008, '#ffffff', { rough: 0.3 }); C(L - 0.42, 0.74, 0.798, 0.038, 0.065, '#ffffff', { rough: 0.3 }); C(L - 0.42, 0.74, 0.86, 0.032, 0.004, '#5b3a22', { sombra: false });
      B(0.4, 0.68, 0.79, 0.17, 0.2, 0.02, '#e84a5f', { rough: 0.6, quina: 0.004 }); B(0.42, 0.67, 0.81, 0.17, 0.2, 0.015, '#ffd166', { rough: 0.6, quina: 0.004, sombra: false }); tubo(S, [[0.62, 0.7, 0.797], [0.66, 0.84, 0.797]], 0.007, '#2ea8e6', {}, 0.007, 1);
    },
    lockers({ B, C, S }) {   // v2.31: armários de aço com portas coloridas, fechadura digital, numeração, mochila no topo e banco em frente
      const aco = { metal: 0.5, rough: 0.4 }, cores = ['#3a86c8', '#e0a526', '#2f9e6a', '#d9607f'];
      B(0.08, 0.28, 0, 0.84, 0.52, 0.06, '#2b2d31', { rough: 0.5 }); B(0.08, 0.28, 0.06, 0.84, 0.52, 1.6, '#9aa1ab', aco); B(0.06, 0.26, 1.66, 0.88, 0.56, 0.04, '#7d848f', aco);
      for (let c = 0; c < 2; c++) for (let l = 0; l < 3; l++) {
        const u = 0.11 + c * 0.405, z = 0.09 + l * 0.53, k = cores[(c + l * 2) % 4];
        B(u, 0.8, z, 0.375, 0.014, 0.5, k, { rough: 0.45 });
        for (let r = 0; r < 4; r++) B(u + 0.1, 0.815, z + 0.36 + r * 0.03, 0.18, 0.004, 0.01, '#1d1f24', { sombra: false });
        B(u + 0.03, 0.815, z + 0.4, 0.05, 0.004, 0.035, '#f4f2ee', { sombra: false });
        B(u + 0.3, 0.815, z + 0.18, 0.045, 0.012, 0.075, '#1d1f24', { sombra: false }); S(u + 0.322, 0.828, z + 0.24, 0.006, '#3ee07a', { emis: 0x3ee07a, emisI: 1, sombra: false });
        B(u + 0.31, 0.815, z + 0.1, 0.025, 0.02, 0.06, '#d0d4dc', { metal: 0.8, rough: 0.25 });
      }
      B(0.2, 0.36, 1.7, 0.3, 0.2, 0.26, '#3d5a80', { map: texTecido(), rough: 0.9 }); B(0.23, 0.555, 1.72, 0.24, 0.03, 0.14, '#33506f', { rough: 0.9 });   // mochila
      tubo(S, [[0.27, 0.36, 1.96], [0.35, 0.36, 2.02], [0.43, 0.36, 1.96]], 0.01, '#2b2d31', { rough: 0.6 });
      vasoTorno(S, [[0, 0], [0.06, 0], [0.07, 0.1], [0, 0.1]], '#f4f2ee', { rough: 0.5 }).position.set(0.74, 1.7, 0.5);
      copaFolhas(S, [[0.74, 0.5, 1.88, 0.09]], { miolo: '#3f7a3a', cores: ['#4f9d55', '#5fae5f', '#3f8a46'], n: 18, comp: 0.06, larg: 0.02, seed: 13 });
      B(0.12, 0.85, 0.3, 0.76, 0.13, 0.04, '#c49a63', { map: texMadeira(), rough: 0.5 }); [0.16, 0.8].forEach(u => B(u, 0.87, 0, 0.04, 0.09, 0.3, '#2b2d31', aco));   // banco
    },
    muralComunidade({ B, C, S, L }) {   // v2.57: mural de cortiça com faixa, fotos, agenda, bilhetes com tarraxas e linha vermelha; pés em cavalete
      const mad = { map: texMadeira(), rough: 0.6 };
      [0.1, L - 0.18].forEach(u => { B(u, 0.07, 0.04, 0.08, 0.06, 1.72, '#b5814f', mad); B(u - 0.01, 0.0, 0, 0.1, 0.46, 0.05, '#a06f40', mad); tubo(S, [[u + 0.04, 0.12, 0.4], [u + 0.04, 0.4, 0.05]], 0.02, '#a06f40', mad); }); B(0.18, 0.08, 0.3, L - 0.36, 0.04, 0.06, '#b5814f', mad);
      B(0.04, 0.115, 0.56, L - 0.08, 0.05, 1.22, '#c98a4f', mad); [[0.04, 0.56, L - 0.08, 0.06], [0.04, 1.72, L - 0.08, 0.06], [0.04, 0.56, 0.06, 1.22], [L - 0.1, 0.56, 0.06, 1.22]].forEach(([u, z, w, h]) => B(u, 0.165, z, w, 0.022, h, '#a86f3a', mad));
      quadroVivo('muralCorti', 512, 300, g => {
        g.fillStyle = '#d3a56c'; g.fillRect(0, 0, 512, 300); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { g.fillStyle = ['#b98a52', '#e2bd88', '#a87840'][i % 3]; g.fillRect(r() * 512, r() * 300, 2 + r() * 2, 2); }
        const papel = (x, y, w, h, c, a, f) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(a); g.fillStyle = 'rgba(70,45,20,.28)'; g.fillRect(-w / 2 + 4, -h / 2 + 5, w, h); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); f && f(w, h); g.restore(); }, linhas = (n, c = '#7a7f8a') => (w, h) => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(-w / 2 + 9, -h / 2 + 15 + i * 11, (w - 18) * (i === n - 1 ? 0.55 : 1), 4); }, foto = (ceu, chao, extra) => (w, h) => { g.fillStyle = ceu; g.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 26); g.fillStyle = chao; g.fillRect(-w / 2 + 6, h / 2 - 42, w - 12, 22); extra(); };
        g.fillStyle = '#2b3a67'; g.beginPath(); g.moveTo(108, 12); g.lineTo(404, 12); g.lineTo(390, 31); g.lineTo(404, 50); g.lineTo(108, 50); g.lineTo(122, 31); g.fill(); g.fillStyle = '#fff'; g.font = '800 27px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('COMUNIDADE', 256, 41);
        papel(26, 66, 92, 88, '#fffdf6', -0.07, foto('#a9d8f0', '#7bb35a', () => { [['#e84a5f', -16], ['#2ea8e6', 6], ['#ffd166', 24]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(x - 8, -6, 16, 20); g.fillStyle = '#e0ac69'; g.beginPath(); g.arc(x, -13, 7, 0, 7); g.fill(); }); }));
        papel(30, 186, 86, 82, '#ffe08a', 0.06, linhas(5, '#8a6a24')); papel(148, 74, 100, 116, '#ffffff', 0.03, (w, h) => { g.fillStyle = '#e84a5f'; g.fillRect(-w / 2, -h / 2, w, 24); g.fillStyle = '#fff'; g.font = '800 16px Nunito, sans-serif'; g.fillText('AGENDA', 0, -h / 2 + 18); for (let i = 0; i < 20; i++) { g.fillStyle = [7, 12].includes(i) ? '#ff9f1c' : '#dfe3ea'; g.fillRect(-w / 2 + 10 + (i % 5) * 17, -h / 2 + 34 + Math.floor(i / 5) * 19, 12, 13); } });
        papel(150, 208, 96, 70, '#bfe8d2', -0.05, linhas(4, '#2f7f5a')); papel(278, 66, 84, 80, '#f9c6d8', 0.08, linhas(5, '#a84a6a')); papel(272, 170, 104, 98, '#fffdf6', -0.04, foto('#ffd9a0', '#c98a4f', () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -10, 17, 0, 7); g.fill(); g.fillStyle = '#6b4226'; g.beginPath(); g.arc(0, -10, 12, 0, 7); g.fill(); }));
        papel(396, 70, 90, 104, '#cfe6fb', -0.03, (w, h) => { g.fillStyle = '#2f6fd8'; g.font = '800 17px Nunito, sans-serif'; g.fillText('YOGA', 0, -h / 2 + 24); linhas(4, '#6f8fb8')(w, h - 40); }); papel(402, 200, 82, 74, '#ffd9b0', 0.07, linhas(4, '#a8602a'));
        g.strokeStyle = '#d62d2d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(72, 72); g.lineTo(198, 80); g.lineTo(324, 176); g.lineTo(441, 76); g.stroke();
      })(S(L / 2, 0.1665, 1.17, 1, '#ffffff', { rough: 0.95, sombra: false, geo: new T3.PlaneGeometry(L - 0.2, 1.1) }));
      const px = (x, y) => [0.1 + x / 512 * (L - 0.2), 0.182, 0.62 + (1 - y / 300) * 1.1]; [[72, 72, '#d62d2d'], [198, 80, '#2f6fd8'], [324, 176, '#2fb36d'], [441, 76, '#ffd166'], [73, 192, '#2f6fd8'], [198, 214, '#d62d2d'], [320, 72, '#ffd166'], [443, 206, '#2fb36d']].forEach(([x, y, c]) => { const [u, v, z] = px(x, y); S(u, v, z, 0.017, c, { geo: GEO.esferaMed, rough: 0.35 }); });
    },
    // ---------- v1.52 · exclusivos de estética, assistência e lavanderia ----------
    lavatorio({ B, C, S }) {   // v2.31: lavatório de salão: cuba funda com apoio de nuca, ducha, poltrona reclinada estofada e apoio de pés
      const cromo = { metal: 0.85, rough: 0.2 }, est = { map: texTecido(), rough: 0.8 }, branco = '#f4f1ec';
      B(0.16, 0.02, 0, 0.68, 0.26, 0.7, branco, { rough: 0.35 }); B(0.18, 0.279, 0.02, 0.64, 0.004, 0.05, '#c9ced6', { ...cromo, sombra: false });
      const cuba = vasoTorno(S, [[0, 0], [0.1, 0.004], [0.17, 0.04], [0.21, 0.1], [0.22, 0.135], [0.205, 0.14], [0.19, 0.105], [0.15, 0.055], [0, 0.045]], '#2b2f36', { rough: 0.15 });
      cuba.position.set(0.5, 0.68, 0.16); cuba.scale.set(1.2, 1, 0.78); cuba.rotation.x = 0.18;
      B(0.43, 0.285, 0.8, 0.14, 0.04, 0.025, '#3d3f46', { rough: 0.6 });                                               // apoio de nuca
      tubo(S, [[0.5, 0.05, 0.84], [0.5, 0.05, 1.02], [0.5, 0.1, 1.05], [0.5, 0.15, 0.97]], 0.014, '#d0d4dc', cromo);   // torneira
      C(0.62, 0.05, 0.84, 0.018, 0.06, '#d0d4dc', cromo); tubo(S, [[0.62, 0.05, 0.86], [0.68, 0.1, 0.8], [0.66, 0.16, 0.86]], 0.007, '#9aa1ad', { rough: 0.4 });   // ducha
      [[0.24, '#f28dba'], [0.76, '#7fd1c7']].forEach(([u, k]) => { C(u, 0.1, 0.7, 0.028, 0.12, k, { rough: 0.3 }); C(u, 0.1, 0.82, 0.012, 0.03, '#2b2f36'); });   // xampu
      C(0.5, 0.64, 0, 0.2, 0.035, '#c9ced6', cromo); C(0.5, 0.64, 0.035, 0.045, 0.24, '#d0d4dc', cromo);               // base da poltrona
      B(0.22, 0.44, 0.26, 0.56, 0.4, 0.08, branco, { rough: 0.35 }); B(0.2, 0.42, 0.33, 0.6, 0.44, 0.12, '#f28dba', est);   // assento
      pivo([B(-0.29, -0.06, 0, 0.58, 0.09, 0.5, branco, { rough: 0.35 }), B(-0.27, 0.025, 0.04, 0.54, 0.05, 0.44, '#f28dba', est)], 0.5, 0.44, 0.48, -0.55);   // encosto reclinado
      pivo([B(-0.25, -0.03, -0.34, 0.5, 0.11, 0.34, '#f28dba', est)], 0.5, 0.4, 0.86, -0.5);                           // apoio de pés
      [0.2, 0.8].forEach(u => { tubo(S, [[u, 0.42, 0.44], [u, 0.6, 0.55], [u, 0.8, 0.5]], 0.035, branco, { rough: 0.35 }); C(u, 0.75, 0.3, 0.016, 0.18, '#d0d4dc', cromo); });   // braços
      [[0.86, 0.03], [0.86, 0.1]].forEach(([u, z]) => S(u, 0.24, 0.72 + z, 0.035, z > 0.05 ? '#f9c6dc' : branco, { sx: 1.8, rough: 0.9 }));   // toalhas enroladas
    },
    manicure({ B, C, S }) {   // v2.49: mesa de manicure com gaveteiro, esmaltes em degrau, luminária articulada, toalha e banquinho estofado
      const cromo = { metal: 0.8, rough: 0.25 }, est = { map: texTecido(), rough: 0.8 };
      B(0.08, 0.18, 0.72, 0.84, 0.6, 0.05, '#fbd7e4', { rough: 0.3 });
      B(0.62, 0.22, 0, 0.26, 0.5, 0.72, '#f7f4ee', { rough: 0.35 }); [0.05, 0.27, 0.49].forEach(z => { B(0.64, 0.722, z, 0.22, 0.008, 0.2, '#fdeef3', { rough: 0.35, sombra: false }); C(0.75, 0.735, z + 0.1, 0.016, 0.02, '#e0b45a', { ...cromo, deitadoV: true, sombra: false }); });
      [[0.13, 0.24], [0.13, 0.7]].forEach(([u, v]) => C(u, v, 0, 0.022, 0.72, '#e0b45a', cromo)); B(0.12, 0.24, 0.1, 0.02, 0.46, 0.02, '#e0b45a', { ...cromo, sombra: false });
      B(0.28, 0.5, 0.77, 0.3, 0.2, 0.008, '#ffffff', { ...est, sombra: false }); B(0.32, 0.4, 0.77, 0.22, 0.12, 0.05, '#f2a5c0', est);   // toalha e apoio de mão
      const cores = ['#e84a5f', '#f472b6', '#7b61ff', '#2ea8e6', '#ffd166', '#2fb36d'];
      [0, 1].forEach(l => { B(0.13, 0.22 + l * 0.07, 0.77, 0.4, 0.07, l ? 0.02 : 0.07, '#ffffff', { rough: 0.3, sombra: false }); cores.forEach((c, i) => { const z = l ? 0.79 : 0.84, v = 0.255 + l * 0.07; C(0.165 + i * 0.066, v, z, 0.02, 0.045, cores[(i + l * 2) % 6], { rough: 0.2 }); C(0.165 + i * 0.066, v, z + 0.045, 0.009, 0.04, '#2b2f36'); }); });
      C(0.8, 0.3, 0.77, 0.055, 0.02, '#ffffff', { rough: 0.3 }); tubo(S, [[0.8, 0.3, 0.78], [0.84, 0.28, 1.0], [0.76, 0.36, 1.16]], 0.013, '#e0b45a', cromo); tubo(S, [[0.76, 0.36, 1.16], [0.62, 0.44, 1.14]], 0.013, '#e0b45a', cromo);
      const cab = S(0.55, 0.47, 1.12, 1, '#ffffff', { rough: 0.3, geo: aroDeitado(0.075, 0.02, 8, 26) }); cab.rotation.x = 0.2;
      acender([C(0.55, 0.47, 1.108, 0.06, 0.008, '#fff7d6', { sombra: false })], 0xfff0b0, 0.8);
      C(0.36, 0.88, 0, 0.12, 0.02, '#e0b45a', cromo); C(0.36, 0.88, 0.02, 0.022, 0.36, '#e0b45a', cromo); C(0.36, 0.88, 0.37, 0.115, 0.03, '#ffffff', { rough: 0.35 }); S(0.36, 0.88, 0.42, 0.13, '#f28dba', { ...est, sz: 0.42 }); S(0.36, 0.88, 0.473, 0.012, '#c95f8d', { geo: GEO.tacha, sombra: false });
    },
    espelhoCamarim({ B, C, S, L }) {   // v2.49: penteadeira de camarim: gavetas com puxador, espelho com reflexo, lâmpadas em volta e maquiagem
      const ouro = { metal: 0.8, rough: 0.28 }, est = { map: texTecido(), rough: 0.8 };
      [[0.14, 0.18], [L - 0.14, 0.18], [0.14, 0.56], [L - 0.14, 0.56]].forEach(([u, v]) => C(u, v, 0, 0.025, 0.12, '#e0b45a', ouro));
      B(0.08, 0.12, 0.12, L - 0.16, 0.48, 0.68, '#f3c6d4', { rough: 0.4 }); B(0.05, 0.09, 0.8, L - 0.1, 0.55, 0.045, '#fffdf9', { rough: 0.25 });
      const w = (L - 0.28) / 3; for (let c = 0; c < 3; c++) [0.16, 0.48].forEach(z => { B(0.12 + c * (w + 0.02), 0.602, z, w, 0.012, 0.28, '#f9dde6', { rough: 0.4, sombra: false }); C(0.12 + c * (w + 0.02) + w / 2, 0.622, z + 0.15, 0.02, 0.022, '#e0b45a', { ...ouro, deitadoV: true, sombra: false }); });
      B(0.16, 0.1, 0.845, L - 0.32, 0.055, 0.95, '#e0a6b8', { rough: 0.4 }); vidroEspelho(B(0.27, 0.157, 0.95, L - 0.54, 0.004, 0.74, '#ffffff', { metal: 0.2, rough: 0.08, sombra: false }));
      const luz = []; for (let i = 0; i < 6; i++) [0.9, 1.74].forEach(z => luz.push(S(0.215 + i * (L - 0.43) / 5, 0.172, z, 0.036, '#fff7d6', { sombra: false, geo: GEO.esferaLow })));
      [0.215, L - 0.215].forEach(u => [1.11, 1.32, 1.53].forEach(z => luz.push(S(u, 0.172, z, 0.036, '#fff7d6', { sombra: false, geo: GEO.esferaLow })))); acender(luz, 0xfff0b0, 0.9);
      ['#c2185b', '#e84a5f', '#8e3b6a'].forEach((c, i) => { C(0.42 + i * 0.075, 0.42, 0.845, 0.02, 0.05, '#2b2f36', { rough: 0.3 }); C(0.42 + i * 0.075, 0.42, 0.895, 0.014, 0.035, c, { rough: 0.35 }); });   // batons
      B(0.72, 0.36, 0.845, 0.26, 0.17, 0.02, '#2b2f36', { rough: 0.4 }); ['#f2b5a0', '#c77dff', '#7fc8e8', '#ffd166', '#e58fab', '#a8755a'].forEach((c, i) => C(0.765 + (i % 3) * 0.085, 0.405 + Math.floor(i / 3) * 0.08, 0.865, 0.03, 0.006, c, { sombra: false }));   // paleta
      C(L - 0.42, 0.4, 0.845, 0.045, 0.1, '#ffffff', { rough: 0.3 }); [[-0.02, 0.05, '#e58fab'], [0.02, -0.03, '#ffd166'], [0, 0.0, '#7fc8e8']].forEach(([a, b, c]) => { tubo(S, [[L - 0.42, 0.4, 0.9], [L - 0.42 + a, 0.4 + b * 0.5, 1.04]], 0.006, '#e0b45a', ouro, 0.006, 1); S(L - 0.42 + a, 0.4 + b * 0.5, 1.06, 0.02, c, { sz: 1.5, rough: 0.9, geo: GEO.esferaLow }); });   // pincéis
      C(L / 2, 0.84, 0, 0.13, 0.02, '#e0b45a', ouro); C(L / 2, 0.84, 0.02, 0.022, 0.38, '#e0b45a', ouro); S(L / 2, 0.84, 0.44, 0.16, '#e58fab', { ...est, sz: 0.4 });   // banquinho
    },
    estacaoSolda({ B, C, S }) {   // v2.57: bancada de eletrônica com gaveteiro de componentes, lupa articulada, estação de solda, placa presa e rolo de estanho
      const aco = { metal: 0.4, rough: 0.4 }, cromo = { metal: 0.8, rough: 0.25 };
      [0.1, 0.84].forEach(u => { [0.18, 0.76].forEach(v => B(u, v, 0.02, 0.06, 0.06, 0.72, '#3a3f47', aco)); B(u, 0.18, 0.12, 0.06, 0.64, 0.05, '#3a3f47', aco); [0.18, 0.76].forEach(v => C(u + 0.03, v + 0.03, 0, 0.035, 0.025, '#17181b')); });
      B(0.12, 0.2, 0.3, 0.76, 0.56, 0.03, '#5b6370', aco); B(0.56, 0.22, 0.42, 0.28, 0.56, 0.3, '#4a5362', aco); [0.44, 0.58].forEach(z => { B(0.575, 0.782, z, 0.25, 0.012, 0.12, '#5f6b7d', aco); B(0.66, 0.795, z + 0.05, 0.08, 0.015, 0.018, '#c9ced6', cromo); });
      B(0.17, 0.3, 0.33, 0.3, 0.3, 0.17, '#e84a5f', { rough: 0.5 }); B(0.16, 0.29, 0.5, 0.32, 0.32, 0.03, '#c0392b', { rough: 0.5 }); B(0.27, 0.42, 0.53, 0.1, 0.05, 0.03, '#2b2d31');   // maleta
      B(0.05, 0.14, 0.74, 0.9, 0.72, 0.045, '#c99c64', { map: texMadeira() }); B(0.12, 0.34, 0.785, 0.76, 0.5, 0.012, '#2fb3a6', { rough: 0.85 });
      B(0.08, 0.16, 0.785, 0.84, 0.15, 0.36, '#4a5362', aco); const cor = ['#e84a5f', '#ffd166', '#2ea8e6', '#2fb36d', '#ff9f1c']; for (let l = 0; l < 3; l++) for (let c = 0; c < 6; c++) { B(0.098 + c * 0.136, 0.305, 0.8 + l * 0.113, 0.122, 0.02, 0.1, cor[(c * 2 + l) % 5], { rough: 0.45 }); B(0.135 + c * 0.136, 0.326, 0.835 + l * 0.113, 0.048, 0.004, 0.02, '#fbf7ef', { sombra: false }); }
      B(0.36, 0.56, 0.815, 0.28, 0.2, 0.012, '#1f7a45', { rough: 0.5 }); [[0.38, 0.58], [0.6, 0.58], [0.38, 0.73], [0.6, 0.73]].forEach(([u, v]) => C(u + 0.01, v + 0.01, 0.797, 0.01, 0.018, '#c9ced6', cromo));   // placa no suporte
      B(0.45, 0.62, 0.827, 0.08, 0.08, 0.016, '#1b1d22', { rough: 0.4 }); [[0.385, 0.64, '#ffd166'], [0.385, 0.69, '#2ea8e6'], [0.57, 0.6, '#c9ced6'], [0.57, 0.66, '#e84a5f']].forEach(([u, v, c]) => C(u + 0.015, v, 0.827, 0.014, 0.03, c, { rough: 0.4 })); for (let i = 0; i < 5; i++) B(0.4 + i * 0.045, 0.735, 0.8275, 0.02, 0.006, 0.002, '#d9b45a', { sombra: false });
      B(0.7, 0.4, 0.797, 0.18, 0.16, 0.12, '#2f6fd8', { rough: 0.4, quina: 0.02 }); quadroVivo('visorSolda', 96, 48, g => { g.fillStyle = '#0c1c14'; g.fillRect(0, 0, 96, 48); g.fillStyle = '#6dff9e'; g.font = '800 34px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('350°', 50, 36); })(B(0.715, 0.561, 0.85, 0.09, 0.003, 0.045, '#ffffff', { emis: 0xffffff, emisI: 0.7, sombra: false })); C(0.85, 0.565, 0.87, 0.018, 0.02, '#f7f4ee', { deitadoV: true });
      S(0.8, 0.7, 0.8, 1, '#c9ced6', { ...cromo, geo: new T3.TorusGeometry(0.035, 0.007, 6, 16).rotateX(0.5).translate(0, 0.055, 0) }); C(0.8, 0.7, 0.797, 0.05, 0.02, '#2b2d31'); tubo(S, [[0.8, 0.78, 0.94], [0.8, 0.7, 0.855]], 0.016, '#ffb02e', { rough: 0.5 }); tubo(S, [[0.8, 0.7, 0.855], [0.8, 0.635, 0.815]], 0.007, '#c9ced6', cromo, 0.002); tubo(S, [[0.8, 0.78, 0.94], [0.88, 0.83, 0.9], [0.92, 0.7, 0.82], [0.87, 0.56, 0.84]], 0.007, '#1d1f24', { rough: 0.8 }, 0.007, 18);
      C(0.18, 0.72, 0.797, 0.045, 0.012, '#f7f4ee'); C(0.18, 0.72, 0.809, 0.032, 0.05, '#b9c0c9', cromo); C(0.18, 0.72, 0.859, 0.045, 0.012, '#f7f4ee');   // rolo de estanho
      C(0.14, 0.42, 0.797, 0.045, 0.02, '#2b2f36'); tubo(S, [[0.14, 0.42, 0.81], [0.1, 0.38, 1.12]], 0.012, '#f7f4ee', { rough: 0.4 }); S(0.1, 0.38, 1.125, 0.022, '#2b2f36'); tubo(S, [[0.1, 0.38, 1.125], [0.3, 0.54, 1.3]], 0.012, '#f7f4ee', { rough: 0.4 }); S(0.3, 0.54, 1.3, 0.02, '#2b2f36');
      const aro = S(0.42, 0.63, 1.24, 1, '#f7f4ee', { rough: 0.4, geo: aroDeitado(0.115, 0.022, 8, 30) }), luz = S(0.42, 0.63, 1.222, 1, '#fff6d6', { emis: 0xfff1c0, emisI: 0.9, sombra: false, geo: aroDeitado(0.108, 0.01, 6, 30) }), len = C(0.42, 0.63, 1.235, 0.1, 0.01, '#dcecf5', { opac: 0.45, rough: 0.05, depthWrite: false, sombra: false }); [aro, luz, len].forEach(m => { m.rotation.x = 0.18; });
      tubo(S, [[0.3, 0.54, 1.3], [0.35, 0.57, 1.26]], 0.012, '#2b2f36');
    },
    armarioPecas({ B, C, S }) {   // v2.35: estante de aço com caixinhas coloridas de bico, pecinhas, painel de ferramentas e maleta em cima
      const aco = '#5d6673', m = { metal: 0.45, rough: 0.45 }, cores = ['#2e6fd8', '#e84a5f', '#ffd166', '#2fb36d'], pecas = ['#c9ced6', '#d9b24a', '#8a8f99'];
      [0.12, 0.84].forEach(u => [0.3, 0.76].forEach(v => B(u, v, 0, 0.04, 0.04, 0.06, '#2b2f36')));   // pés
      [0.1, 0.86].forEach(u => B(u, 0.28, 0.06, 0.04, 0.52, 1.38, aco, m));                    // laterais
      B(0.1, 0.28, 0.06, 0.8, 0.04, 1.38, aco, m);                                               // fundo
      B(0.08, 0.26, 1.44, 0.84, 0.56, 0.04, '#4a525e', m);                                       // tampo
      for (let l = 0; l < 5; l++) {
        const z = 0.1 + l * 0.27;
        B(0.14, 0.32, z - 0.025, 0.72, 0.48, 0.025, aco, m);                                     // prateleira
        for (let c = 0; c < 4; c++) {
          const u = 0.15 + c * 0.18, cor = cores[(l + c) % 4];
          B(u, 0.34, z, 0.16, 0.4, 0.13, cor, { rough: 0.5 });                                   // caixinha
          B(u + 0.005, 0.73, z, 0.15, 0.06, 0.2, cor, { rough: 0.5 });                          // bico da frente, mais alto
          B(u + 0.035, 0.79, z + 0.12, 0.09, 0.005, 0.045, '#f7f4ee', { sombra: false });       // etiqueta
          for (let k = 0; k < 3; k++) S(u + 0.04 + k * 0.04, 0.6, z + 0.14, 0.02, pecas[(k + l + c) % 3], { metal: 0.7, rough: 0.3, geo: GEO.tacha });
        }
      }
      // painel perfurado na lateral direita com martelo e chave
      B(0.9, 0.32, 0.3, 0.012, 0.44, 0.92, '#c9a57a', { rough: 0.8 });
      for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) S(0.913, 0.36 + b * 0.11, 0.36 + a * 0.13, 0.008, '#6b5233', { geo: GEO.tacha, sombra: false });
      B(0.912, 0.42, 0.62, 0.016, 0.035, 0.3, '#7a5236'); B(0.91, 0.37, 0.9, 0.024, 0.13, 0.05, '#8a8f99', { metal: 0.7, rough: 0.3 });
      B(0.912, 0.6, 0.55, 0.014, 0.035, 0.3, '#c9ced6', { metal: 0.8, rough: 0.25 }); S(0.918, 0.6175, 0.87, 1, '#c9ced6', { metal: 0.8, rough: 0.25, geo: GEO.aro }).rotation.y = Math.PI / 2;
      // maleta vermelha em cima
      B(0.24, 0.36, 1.48, 0.52, 0.3, 0.18, '#e84a5f', { rough: 0.4 });
      B(0.235, 0.355, 1.6, 0.53, 0.31, 0.02, '#c23a4d', { rough: 0.4 });
      [0.36, 0.64].forEach(u => B(u - 0.015, 0.495, 1.66, 0.03, 0.03, 0.07, '#2b2f36'));
      C(0.5, 0.51, 1.74, 0.015, 0.32, '#2b2f36', { deitadoU: true });
      B(0.47, 0.66, 1.56, 0.06, 0.012, 0.05, '#c9ced6', { metal: 0.8, rough: 0.25 });
    },
    painelFerramentas({ B, C, S, L }) {   // v2.57: painel com martelo, serrote, chaves, alicate, trena, prateleira de potes e pés em cavalete
      const mad = { map: texMadeira(), rough: 0.6 }, aco = { metal: 0.75, rough: 0.28 }, V = 0.12;
      [0.1, L - 0.17].forEach(u => { B(u, 0.05, 0.04, 0.07, 0.06, 1.72, '#b5814f', mad); B(u - 0.01, 0, 0, 0.09, 0.46, 0.05, '#a06f40', mad); tubo(S, [[u + 0.035, 0.1, 0.42], [u + 0.035, 0.4, 0.05]], 0.02, '#a06f40', mad); }); B(0.17, 0.06, 0.28, L - 0.34, 0.05, 0.06, '#b5814f', mad);
      B(0.05, 0.09, 0.52, L - 0.1, 0.028, 1.22, '#d8b27a', { rough: 0.8 }); [[0.05, 0.52, L - 0.1, 0.045], [0.05, 1.7, L - 0.1, 0.045], [0.05, 0.52, 0.045, 1.22], [L - 0.095, 0.52, 0.045, 1.22]].forEach(([u, z, w, h]) => B(u, 0.085, z, w, 0.045, h, '#a06f40', mad));
      quadroVivo('furosPainel', 512, 320, g => { g.fillStyle = '#dcb883'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#8a6638'; for (let x = 16; x < 512; x += 24) for (let y = 16; y < 320; y += 24) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); } })(S(L / 2, 0.1187, 1.13, 1, '#ffffff', { rough: 0.85, sombra: false, geo: new T3.PlaneGeometry(L - 0.19, 1.13) }));
      B(0.235, V, 1.13, 0.035, 0.035, 0.36, '#b5702f', mad); B(0.175, V - 0.005, 1.47, 0.15, 0.05, 0.055, '#5b6068', aco); C(0.165, V + 0.02, 1.4975, 0.032, 0.03, '#5b6068', { ...aco, deitadoU: true });   // martelo
      const cha = (pts, d) => { const f = new T3.Shape(); pts.forEach(([a, b], i) => i ? f.lineTo(a, b) : f.moveTo(a, b)); f.closePath(); return new T3.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }); };
      S(0.42, V + 0.004, 1.56, 1, '#c9ced6', { ...aco, geo: cha([[0.1, 0.07], [0.1, -0.075], [0.52, -0.03], [0.52, 0.035]], 0.008) }); S(0.42, V - 0.002, 1.56, 1, '#e8792e', { rough: 0.5, geo: (() => { const f = new T3.Shape(); f.moveTo(-0.02, -0.08); f.lineTo(0.12, -0.085); f.lineTo(0.12, 0.08); f.lineTo(0.0, 0.075); f.closePath(); const h = new T3.Path(); h.absellipse(0.052, 0, 0.028, 0.045, 0, Math.PI * 2, true); f.holes.push(h); return new T3.ExtrudeGeometry(f, { depth: 0.024, bevelEnabled: false, curveSegments: 10 }); })() });   // serrote
      [['#e84a5f', 0.26], ['#2ea8e6', 0.22], ['#ffd166', 0.3], ['#2fb36d', 0.2]].forEach(([c, h], i) => { const u = 0.46 + i * 0.12; C(u, V + 0.025, 1.33, 0.021, 0.11, c, { rough: 0.45 }); C(u, V + 0.025, 1.325, 0.024, 0.02, '#23262d'); C(u, V + 0.025, 1.33 - h * 0.62, 0.007, h * 0.62, '#c9ced6', aco); });   // chaves de fenda
      B(0.42, V, 1.295, 0.48, 0.05, 0.016, '#5b6068', aco);
      [[1.12, 0.3], [1.24, 0.25], [1.35, 0.2]].forEach(([u, h]) => { B(u - 0.012, V, 1.56 - h, 0.024, 0.012, h, '#c9ced6', aco); [[1.56, 0.03], [1.56 - h, 0.026]].forEach(([z, r]) => S(u, V + 0.007, z, 1, '#c9ced6', { ...aco, geo: new T3.TorusGeometry(r * 0.8, r * 0.36, 6, 14, Math.PI * 1.6).rotateZ(z > 1.5 ? 0.62 + Math.PI * 1.1 : 0.62 + Math.PI * 0.1) })); });   // chaves de boca
      [-1, 1].forEach(s => { tubo(S, [[1.62 + s * 0.012, V + 0.018, 1.46], [1.62 + s * 0.05, V + 0.018, 1.36], [1.62 + s * 0.045, V + 0.018, 1.2]], 0.014, '#e84a5f', { rough: 0.5 }, 0.014, 12); tubo(S, [[1.62 - s * 0.012, V + 0.018, 1.46], [1.62 - s * 0.022, V + 0.018, 1.52], [1.62 - s * 0.004, V + 0.018, 1.58]], 0.015, '#8a8f98', aco, 0.008, 10); }); C(1.62, V + 0.025, 1.46, 0.02, 0.036, '#5b6068', { ...aco, deitadoV: true });   // alicate
      C(0.26, V + 0.03, 0.96, 0.075, 0.05, '#ffd166', { deitadoV: true, rough: 0.45 }); C(0.26, V + 0.057, 0.96, 0.05, 0.006, '#23262d', { deitadoV: true, sombra: false }); B(0.31, V + 0.02, 0.89, 0.05, 0.02, 0.018, '#f7f4ee');   // trena
      [0.46, 0.56].forEach((u, i) => { S(u, V + 0.03, 0.97 - i * 0.02, 1, i ? '#2b2d31' : '#7b8aa0', { rough: 0.6, geo: new T3.TorusGeometry(0.05, 0.021, 8, 22) }); });   // rolos de fita
      B(0.72, V, 0.86, 1.1, 0.19, 0.022, '#a06f40', mad); [0.8, 1.7].forEach(u => tubo(S, [[u, V, 0.76], [u, V + 0.15, 0.855]], 0.011, '#5b6068', aco)); ['#e84a5f', '#2ea8e6', '#ffd166', '#2fb36d', '#ff9f1c'].forEach((c, i) => { const u = 0.82 + i * 0.215; C(u, V + 0.1, 0.882, 0.062, 0.11, '#dcecf2', { rough: 0.3 }); C(u, V + 0.1, 0.89, 0.0625, 0.06, ['#9aa1ad', '#c9a24a', '#7b6a58', '#b9c0c9', '#8a8f98'][i], { metal: 0.4, rough: 0.6 }); C(u, V + 0.1, 0.992, 0.066, 0.025, c, { rough: 0.45 }); });
      B(0.15, V, 0.6, 0.42, 0.16, 0.13, '#2f6fd8', { rough: 0.45, quina: 0.02 }); B(0.6, V, 0.6, 0.42, 0.16, 0.13, '#e84a5f', { rough: 0.45, quina: 0.02 }); [0.29, 0.74].forEach(u => B(u, V + 0.161, 0.635, 0.14, 0.003, 0.05, '#fbf7ef', { sombra: false }));
    },
    secadora({ B, C, S }) {   // v2.31: secadora industrial inox: porta grande com vidro, roupas girando, visor digital, botões e grade de ventilação
      const inox = { metal: 0.7, rough: 0.28 };
      B(0.1, 0.12, 0, 0.8, 0.72, 0.97, '#e8eaee', { rough: 0.35 }); B(0.1, 0.835, 0.07, 0.8, 0.012, 0.9, '#c9ced6', inox);
      B(0.1, 0.83, 0, 0.8, 0.02, 0.07, '#2b2d31', { rough: 0.5 }); for (let i = 0; i < 6; i++) B(0.2 + i * 0.1, 0.851, 0.02, 0.06, 0.003, 0.012, '#1d1f24', { sombra: false });   // rodapé com ventilação
      B(0.13, 0.848, 0.82, 0.74, 0.012, 0.13, '#2b2d31', { rough: 0.35 });
      const vis = B(0.18, 0.861, 0.85, 0.24, 0.003, 0.07, '#ffffff', { emis: 0xffffff, emisI: 0.85, sombra: false });
      quadroVivo('visorSecadora', 96, 28, c => { c.fillStyle = '#06140c'; c.fillRect(0, 0, 96, 28); c.fillStyle = '#4dff9a'; c.font = '800 20px Nunito, sans-serif'; c.fillText('35 min', 6, 21); })(vis);
      [0.52, 0.62].forEach((u, i) => C(u, 0.86, 0.885, 0.03, 0.02, i ? '#ff9f1c' : '#d0d4dc', { deitadoV: true, ...(i ? { emis: 0xff7a00, emisI: 0.5 } : inox) }));
      C(0.75, 0.86, 0.885, 0.04, 0.025, '#d0d4dc', { ...inox, deitadoV: true }); B(0.745, 0.885, 0.88, 0.01, 0.004, 0.035, '#2b2d31', { sombra: false });   // seletor
      C(0.5, 0.846, 0.42, 0.24, 0.005, '#3d434b', { deitadoV: true, sombra: false });                                      // tambor ao fundo
      const roupas = [['#e84a5f', 0.08, 0.03, 0.07], ['#3a86c8', -0.06, -0.06, 0.075], ['#ffd166', -0.04, 0.08, 0.06], ['#f2ead8', 0.06, -0.08, 0.055]].map(([k, x, y, r]) => { const m = S(x, y, 0, r, k, { rough: 0.9, sz: 0.85, sy: 0.5, geo: GEO.esferaLow, flat: true }); m.position.set(x, y, 0); m.userData.anima = true; return m; });
      const tambor = pivo(roupas, 0.5, 0.42, 0.88, 0, 0); animar.push(() => { tambor.rotation.z = t * 1.4; });
      C(0.5, 0.91, 0.42, 0.215, 0.01, '#bcd6f2', { deitadoV: true, opac: 0.3, rough: 0.05, depthWrite: false });           // vidro
      S(0.5, 0.92, 0.42, 1, '#d7dbe0', { ...inox, geo: new T3.TorusGeometry(0.235, 0.03, 12, 44) });                      // aro da porta
      B(0.74, 0.92, 0.34, 0.03, 0.04, 0.16, '#d0d4dc', inox); B(0.22, 0.91, 0.36, 0.04, 0.03, 0.12, '#9aa1ad', inox);    // puxador e dobradiça
      for (let i = 0; i < 5; i++) B(0.2 + i * 0.13, 0.3, 0.972, 0.08, 0.4, 0.004, '#c9ced6', { ...inox, sombra: false });   // grade de cima
    },
    mesaPassar({ B, C, S }) {   // tábua de passar com ferro e pilha de roupas (v2.24: pés em X que chegam até a tábua)
      const met = { metal: 0.7, rough: 0.3 }, cz = '#c9ced6';
      const deitar = (forma2, h) => { const g = new T3.ExtrudeGeometry(forma2, { depth: h, bevelEnabled: false, curveSegments: 8 }); g.rotateX(Math.PI / 2); g.translate(0, h, 0); return g; };
      const p = new T3.Shape(); p.moveTo(0.06, 0.32); p.lineTo(0.66, 0.32); p.quadraticCurveTo(0.95, 0.36, 0.95, 0.48); p.quadraticCurveTo(0.95, 0.6, 0.66, 0.64); p.lineTo(0.06, 0.64); p.closePath();
      S(0, 0, 0.77, 1, cz, { ...met, geo: deitar(p, 0.02) }); S(0, 0, 0.79, 1, '#2ea8e6', { geo: deitar(p, 0.035), rough: 0.9 });
      [[0.38, 0.14, 0.72], [0.58, 0.86, 0.28]].forEach(([v, u0, u1]) => tubo(S, [[u0, v, 0.03], [u1, v, 0.775]], 0.016, cz, met, 0.016, 1));
      [0.14, 0.86].forEach(u => tubo(S, [[u, 0.28, 0.02], [u, 0.68, 0.02]], 0.02, '#2b2f36', {}, 0.02, 1)); [0.72, 0.28].forEach(u => tubo(S, [[u, 0.36, 0.765], [u, 0.6, 0.765]], 0.014, cz, met, 0.014, 1));
      tubo(S, [[0.5, 0.36, 0.4], [0.5, 0.6, 0.4]], 0.012, '#8a8f98', met, 0.012, 1);
      const fe = new T3.Shape(); fe.moveTo(0.63, 0.43); fe.lineTo(0.74, 0.43); fe.quadraticCurveTo(0.81, 0.45, 0.84, 0.48); fe.quadraticCurveTo(0.81, 0.51, 0.74, 0.53); fe.lineTo(0.63, 0.53); fe.closePath();
      S(0, 0, 0.825, 1, '#d5dbe2', { ...met, geo: deitar(fe, 0.015) }); S(0, 0, 0.84, 1, '#f7f4ee', { rough: 0.3, geo: deitar(fe, 0.04) });   // ferro
      tubo(S, [[0.65, 0.48, 0.88], [0.65, 0.48, 0.93], [0.72, 0.48, 0.94], [0.78, 0.48, 0.88]], 0.014, '#e84a5f');
      ['#e84a5f', '#ffd166', '#2fb36d', '#f7f4ee'].forEach((c, i) => B(0.1 + i * 0.004, 0.35, 0.825 + i * 0.045, 0.27, 0.26, 0.043, c, { rough: 0.85 }));   // roupas dobradas
      C(0.48, 0.4, 0.825, 0.032, 0.1, '#8fd3ff', { rough: 0.3 }); C(0.48, 0.4, 0.925, 0.014, 0.03, '#f7f4ee'); B(0.465, 0.385, 0.95, 0.06, 0.03, 0.025, '#f7f4ee');   // borrifador
    },
    varalRoupas({ B, C, S, L }) {   // v2.49: varal de chão com camiseta, calça, vestido e toalha pendurados por prendedores
      const aco = { metal: 0.6, rough: 0.3 }, tec = { map: texTecido(), rough: 0.95 };
      [0.12, L - 0.12].forEach(u => { tubo(S, [[u, 0.26, 0.02], [u, 0.74, 0.02]], 0.02, '#c9ced6', aco, 0.02, 1); [0.26, 0.74].forEach(v => S(u, v, 0.022, 0.03, '#3b4250', { geo: GEO.esferaLow })); C(u, 0.5, 0.02, 0.02, 1.56, '#c9ced6', aco); S(u, 0.5, 1.59, 0.028, '#3b4250', { geo: GEO.esferaLow }); C(u, 0.5, 1.54, 0.012, 0.36, '#c9ced6', { ...aco, deitadoV: true }); });
      [0.34, 0.66].forEach(v => C(L / 2, v, 1.54, 0.007, L - 0.24, '#eef1f4', { deitadoU: true, sombra: false }));
      const linha = [['camiseta', '#e84a5f', 0.5, 0.62, 0], ['calca', '#3f6fb5', 0.36, 0.92, 1], ['toalha', '#ffd166', 0.34, 0.66, 0], ['vestido', '#2fb36d', 0.46, 0.9, 1], ['camiseta', '#f7f4ee', 0.5, 0.62, 0], ['toalha', '#f472b6', 0.3, 0.56, 1]];
      linha.forEach(([tipo, c, w, h, tras], i) => {
        const u = 0.36 + i * (L - 0.72) / 5, v = tras ? 0.34 : 0.66;
        S(u, v, 1.545, 1, c, { ...tec, geo: roupaGeo(tipo, w, h) });
        [-1, 1].forEach(s => B(u + s * w * (tipo === 'toalha' ? 0.4 : tipo === 'calca' ? 0.36 : 0.2) - 0.009, v - 0.022, 1.51, 0.018, 0.044, 0.06, '#c98f5a', { sombra: false }));
      });
    },
    // ---------- v1.51 · exclusivos de pet shop, cafeteria e academia ----------
    mesaTosa({ B, C, S }) {   // v2.57: mesa com pé hidráulico, braço curvo com a guia presa no cachorrinho tosado, escova, tesoura e xampu
      const inox = { metal: 0.75, rough: 0.28 }, pelo = '#f2e6d0', mac = { geo: GEO.esferaMed, rough: 0.95 };
      [[0.5, 0.18, 0.5, 0.82], [0.16, 0.5, 0.84, 0.5]].forEach(([a, b, c, d]) => tubo(S, [[a, b, 0.05], [c, d, 0.05]], 0.035, '#5b6068', inox)); [[0.5, 0.16], [0.5, 0.84], [0.14, 0.5], [0.86, 0.5]].forEach(([u, v]) => C(u, v, 0, 0.05, 0.035, '#2b2d31', { rough: 0.8 }));
      C(0.5, 0.5, 0.05, 0.1, 0.32, '#c9ced6', inox); C(0.5, 0.5, 0.37, 0.065, 0.32, '#e6e9ee', inox); C(0.5, 0.5, 0.35, 0.115, 0.03, '#5b6068', inox); B(0.6, 0.47, 0.13, 0.2, 0.06, 0.02, '#e84a5f', { rough: 0.6 });   // pedal
      B(0.3, 0.3, 0.68, 0.4, 0.4, 0.04, '#9aa1ad', inox); B(0.08, 0.14, 0.72, 0.84, 0.72, 0.045, '#c9ced6', { ...inox, quina: 0.02 }); B(0.11, 0.17, 0.765, 0.78, 0.66, 0.02, '#2fb3a6', { rough: 0.9 }); for (let i = 0; i < 9; i++) B(0.15 + i * 0.085, 0.2, 0.785, 0.012, 0.6, 0.002, '#259387', { sombra: false });
      tubo(S, [[0.15, 0.22, 0.78], [0.15, 0.22, 1.35], [0.2, 0.24, 1.52], [0.36, 0.33, 1.56], [0.47, 0.4, 1.54]], 0.018, '#c9ced6', inox, 0.018, 24); C(0.15, 0.22, 0.785, 0.035, 0.05, '#2b2d31');
      tubo(S, [[0.47, 0.4, 1.53], [0.44, 0.44, 1.3], [0.45, 0.5, 1.14], [0.49, 0.53, 1.1]], 0.007, '#e84a5f', { sombra: false });
      const u = 0.5; S(u, 0.42, 0.98, 0.135, pelo, { ...mac, sy: 1.35, sz: 0.88 }); S(u, 0.6, 1.02, 0.105, pelo, mac);   // cachorrinho de frente
      S(u, 0.64, 1.19, 0.115, pelo, mac); S(u, 0.66, 1.29, 0.085, '#fbf3e2', mac); S(u, 0.745, 1.165, 0.055, '#fbf3e2', { ...mac, sz: 0.8 }); S(u, 0.798, 1.18, 0.02, '#2b2522', mac); S(u, 0.775, 1.135, 0.02, '#e8798a', { ...mac, sz: 0.6 });
      [-1, 1].forEach(s => { S(u + s * 0.115, 0.63, 1.17, 0.052, '#c98a4f', { ...mac, sx: 0.65, sz: 1.5 }); S(u + s * 0.045, 0.738, 1.215, 0.016, '#2b2522', mac); [[0.29, 0], [0.58, 1]].forEach(([v, f]) => { C(u + s * 0.075, v, 0.785, 0.028, 0.14, pelo, { rough: 0.95 }); S(u + s * 0.075, v + 0.012, 0.815, 0.044, '#fbf3e2', { ...mac, sz: 0.75 }); }); });
      tubo(S, [[u, 0.25, 1.03], [u, 0.18, 1.12]], 0.018, pelo, { rough: 0.95 }); S(u, 0.165, 1.15, 0.05, '#fbf3e2', mac); const col = S(u, 0.605, 1.1, 1, '#2f6fd8', { rough: 0.6, geo: aroDeitado(0.085, 0.014, 6, 20) }); col.rotation.x = 0.35; C(u, 0.7, 1.065, 0.018, 0.008, '#ffd166', { deitadoV: true, metal: 0.6, rough: 0.3 });
      C(0.82, 0.3, 0.785, 0.042, 0.12, '#ff9f1c', { rough: 0.4 }); C(0.82, 0.3, 0.905, 0.018, 0.035, '#f7f4ee'); C(0.82, 0.3, 0.825, 0.0428, 0.045, '#f7f4ee', { sombra: false });
      B(0.74, 0.62, 0.785, 0.05, 0.14, 0.02, '#7b61ff', { rough: 0.5 }); B(0.745, 0.62, 0.805, 0.04, 0.075, 0.018, '#c9ced6', { rough: 0.6 });   // rasqueadeira
      [-1, 1].forEach(s => { tubo(S, [[0.22 - s * 0.02, 0.76, 0.795], [0.22 + s * 0.018, 0.6, 0.795]], 0.007, '#c9ced6', inox); S(0.22 + s * 0.028, 0.785, 0.795, 1, '#e84a5f', { rough: 0.5, geo: aroDeitado(0.02, 0.006, 6, 14) }); });
    },
    casinhaPet({ B, C, S }) {   // casinha de cachorro com telhado vermelho e pote de ração
      B(0.14, 0.12, 0, 0.72, 0.62, 0.52, '#e8c38a', { map: texMadeira() });
      B(0.08, 0.06, 0.52, 0.84, 0.74, 0.04, '#c97b3d');
      // oitão (losango escondido dentro do corpo) e telhado em duas águas
      const oit = B(0.27, 0.15, 0.33, 0.46, 0.56, 0.46, '#e8c38a', { map: texMadeira() }); oit.rotation.z = Math.PI / 4; oit.position.set(0.5, 0.56, 0.43);
      [-1, 1].forEach(s => {
        const t = B(0, 0.04, 0, 0.56, 0.8, 0.05, '#e84a5f', { rough: 0.6 });
        t.position.set(0.5 + s * 0.23, 0.76, 0.44); t.rotation.z = -s * 0.63;
      });
      B(0.36, 0.735, 0.0, 0.28, 0.01, 0.34, '#3a2a20');                                   // porta
      C(0.5, 0.74, 0.34, 0.14, 0.012, '#3a2a20', { deitadoV: true, sombra: false });
      B(0.38, 0.745, 0.42, 0.24, 0.01, 0.07, '#fff7e0', { sombra: false });                // plaquinha
      C(0.78, 0.86, 0, 0.09, 0.06, '#2ea8e6', { rough: 0.4 });                             // pote
      for (let i = 0; i < 5; i++) S(0.75 + (i % 3) * 0.03, 0.84 + (i % 2) * 0.03, 0.065, 0.02, '#8a5a2b');
      S(0.22, 0.86, 0.03, 0.05, '#ffd166', { sy: 0.6 });                                    // bolinha
    },
    prateleiraPet({ B, C, S }) {   // v2.58: estante com letreiro de patinha, sacos de ração com rótulo, potes de petisco, ossos e bolinhas em cesto
      const m = { map: texMadeira() }, sem = { sombra: false }, liso = { arred: false, rough: 0.55 };
      [0.04, 0.9].forEach(u => B(u, 0.3, 0, 0.06, 0.6, 1.5, '#e2b77a', m)); [0.04, 0.52, 0.98, 1.44].forEach(z => B(0.07, 0.3, z, 0.86, 0.6, 0.045, '#e2b77a', m)); B(0.06, 0.28, 0, 0.88, 0.03, 1.5, '#cfa264', m);
      quadroVivo('petTopo', 384, 104, c => { c.fillStyle = '#2f9e8f'; c.fillRect(0, 0, 384, 104); c.fillStyle = '#fff8e8'; const pata = x => { c.beginPath(); c.ellipse(x, 66, 19, 15, 0, 0, 7); c.fill(); [[-23, 44], [-8, 32], [8, 32], [23, 44]].forEach(([dx, y]) => { c.beginPath(); c.ellipse(x + dx, y, 7, 9, 0, 0, 7); c.fill(); }); }; pata(48); pata(336); c.font = '700 44px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Pet feliz', 192, 56); })(B(0.06, 0.86, 1.4, 0.88, 0.05, 0.24, '#ffffff', { arred: false }));
      const paw = (u, v, z, c) => { S(u, v, z, 0.022, c, { geo: GEO.esferaLow, sy: 0.2, sz: 0.8, ...sem }); [-0.026, -0.009, 0.009, 0.026].forEach((d, i) => S(u + d, v, z + (i % 3 ? 0.031 : 0.022), 0.0085, c, { geo: GEO.tacha, sy: 0.4, ...sem })); };
      [['#2fb36d', '#1f7d4c'], ['#e84a5f', '#b03045'], ['#2ea8e6', '#1c78a8'], ['#ff9f1c', '#c87408']].forEach(([c, e], i) => {   // sacos de ração: corpo estufado, solda em cima e rótulo
        const u = 0.12 + i * 0.196, h = 0.33 + (i % 2) * 0.045; perfilU(S, [[0.48, 0.085], [0.79, 0.085], [0.82, 0.14], [0.81, h - 0.05], [0.7, h + 0.04], [0.68, h + 0.085], [0.63, h + 0.085], [0.61, h + 0.04], [0.5, h - 0.05], [0.47, 0.14]], u, 0.175, c, { rough: 0.45 }, 0.02);
        B(u + 0.012, 0.632, h + 0.07, 0.151, 0.046, 0.026, e, { rough: 0.5, ...sem }); B(u + 0.024, 0.838, 0.15, 0.127, 0.003, 0.13, '#fff8e8', { ...liso, ...sem }); paw(u + 0.0875, 0.842, 0.2, e); B(u + 0.024, 0.838, 0.115, 0.127, 0.003, 0.022, e, { ...liso, ...sem });
      });
      [['#ffd166', 0], ['#7b61ff', 1], ['#f472b6', 2], ['#5fae57', 3]].forEach(([c, i]) => { const u = 0.19 + i * 0.205; C(u, 0.66, 0.565, 0.082, 0.21, '#e8f3f6', { opac: 0.45, rough: 0.1 }); C(u, 0.66, 0.57, 0.074, 0.15, ['#b9763e', '#d99a55', '#a8623a', '#c98a4a'][i], { rough: 0.95, ...sem }); C(u, 0.66, 0.775, 0.087, 0.035, c, { rough: 0.45 }); S(u, 0.66, 0.822, 0.02, c, { geo: GEO.esferaLow, ...sem }); B(u - 0.05, 0.739, 0.62, 0.1, 0.006, 0.06, '#fff8e8', { ...liso, ...sem }); paw(u, 0.748, 0.638, c); });   // potes de petisco
      const osso = (u, v, z, g) => { const p = [C(0, 0, 0, 0.018, 0.12, '#f3e7cf', { rough: 0.7 })]; p[0].rotation.z = Math.PI / 2; p[0].position.set(0, 0, 0); [-1, 1].forEach(a => [-1, 1].forEach(b => p.push(S(a * 0.066, b * 0.018, 0, 0.026, '#f3e7cf', { geo: GEO.esferaMed, rough: 0.7 })))); fixo(pivo(p, u, z, v, 0, g)); };
      [[0.2, 0.62, 1.05, 0.2], [0.24, 0.72, 1.05, -0.3], [0.21, 0.67, 1.095, 0.9], [0.32, 0.6, 1.05, 1.2]].forEach(a => osso(...a));
      B(0.46, 0.5, 1.025, 0.4, 0.3, 0.13, '#b98a5a', { rough: 0.8, map: texMadeira() }); B(0.48, 0.52, 1.14, 0.36, 0.26, 0.016, '#6b4a2e', sem);                                               // cesto de bolinhas
      [['#e84a5f', 0.54, 0.6], ['#ffd166', 0.65, 0.68], ['#2fb36d', 0.77, 0.6], ['#2ea8e6', 0.66, 0.57], ['#ff9f1c', 0.78, 0.71]].forEach(([c, u, v]) => { S(u, v, 1.175, 0.052, c, { geo: GEO.esferaMed, rough: 0.6 }); S(u, v, 1.175, 1, '#fff8e8', { ...sem, geo: aroDeitado(0.0525, 0.004, 4, 18) }); });
    },
    torrador({ B, C, S }) {   // v2.21: tambor de frente com visor, funil de grãos, chaminé e bandeja de resfriar
      const cobre = { metal: 0.5, rough: 0.35 }, aco = { metal: 0.5, rough: 0.35 }, preto = '#2b2f36';
      [[0.2, 0.2], [0.62, 0.2], [0.2, 0.56], [0.62, 0.56]].forEach(([u, v]) => C(u, v, 0, 0.03, 0.12, '#55595f'));
      B(0.15, 0.14, 0.1, 0.52, 0.5, 0.46, preto, { rough: 0.5 });
      B(0.2, 0.635, 0.17, 0.26, 0.014, 0.2, '#3d434c', { sombra: false }); [0.24, 0.3, 0.36].forEach(u => B(u, 0.645, 0.22, 0.03, 0.008, 0.1, '#ff9f1c', { emis: 0xff7a00, emisI: 0.6, sombra: false }));   // queimador
      C(0.41, 0.38, 0.8, 0.25, 0.46, '#c97b3d', { ...cobre, deitadoV: true });                         // tambor
      [0.16, 0.61].forEach(v => C(0.41, v, 0.8, 0.268, 0.04, preto, { deitadoV: true, rough: 0.5 }));
      C(0.41, 0.64, 0.8, 0.2, 0.02, '#d08a4c', { ...cobre, deitadoV: true, sombra: false });
      C(0.41, 0.655, 0.86, 0.075, 0.02, '#e6e9ee', { ...aco, deitadoV: true, sombra: false }); C(0.41, 0.665, 0.86, 0.058, 0.012, '#5a3520', { deitadoV: true, sombra: false });   // visor com grãos
      B(0.33, 0.65, 0.63, 0.16, 0.02, 0.08, preto); tubo(S, [[0.41, 0.66, 0.68], [0.41, 0.72, 0.7], [0.41, 0.74, 0.76]], 0.012, '#8f6243');   // porta e alavanca
      C(0.41, 0.34, 1.02, 0.07, 0.12, preto); C(0.41, 0.34, 1.12, 0.17, 0.22, '#c97b3d', { ...cobre, geo: GEO.funil }); C(0.41, 0.34, 1.335, 0.155, 0.02, '#6b3f22', { rough: 0.8 });
      C(0.41, 0.34, 1.33, 0.178, 0.018, '#e0a05e', cobre);
      tubo(S, [[0.25, 0.2, 0.98], [0.2, 0.16, 1.14], [0.19, 0.15, 1.3], [0.19, 0.15, 1.7]], 0.045, '#b4bac3', aco); C(0.19, 0.15, 1.68, 0.07, 0.03, preto);   // chaminé
      const u = 0.75, v = 0.72;
      C(u, v, 0, 0.09, 0.03, preto); C(u, v, 0, 0.035, 0.45, preto); C(u, v, 0.43, 0.205, 0.1, '#c9ced6', aco); C(u, v, 0.525, 0.18, 0.012, '#6b3f22', { rough: 0.8 });
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.04 * Math.sqrt(i); S(u + Math.cos(a) * r, v + Math.sin(a) * r, 0.543, 0.02, i % 2 ? '#7d4a28' : '#54301b', { geo: GEO.folha, sz: 0.6, sombra: false }); }
      C(u, v, 0.53, 0.02, 0.06, '#e6e9ee', aco); const pa = B(u - 0.16, v - 0.012, 0.56, 0.32, 0.024, 0.02, '#e6e9ee', { ...aco, sombra: false }); pa.rotation.y = 0.6;
      const rampa = B(0.5, 0.62, 0.58, 0.18, 0.1, 0.025, '#b4bac3', aco); rampa.rotation.z = -0.3;
    },
    lousaCardapio({ B }) {   // cavalete de lousa com o cardápio (v2.23: as folhas se encontram no alto e o texto fica na lousa)
      const mad = { map: texMadeira() }, ang = 0.18, c = Math.cos(ang), s = Math.sin(ang), cy = 0.62, cz = 0.62;
      // peça presa à folha da frente: 'alto' ao longo da folha, 'fora' na direção de quem olha
      const naFolha = (m, alto, fora) => { m.rotation.x = -ang; m.position.y = cy + alto * c + fora * s; m.position.z = cz - alto * s + fora * c; };
      naFolha(B(0.2, 0, 0, 0.6, 0.05, 1.24, '#b5814f', mad), 0, 0);
      const t = B(0.2, 0, 0, 0.6, 0.05, 1.24, '#b5814f', mad); t.rotation.x = ang; t.position.y = cy; t.position.z = cz - 0.24;
      naFolha(B(0.25, 0, 0, 0.5, 0.02, 1.02, '#2e3a33', { rough: 0.9, sombra: false }), 0.03, 0.028);
      naFolha(B(0.34, 0, 0, 0.32, 0.01, 0.05, '#ffd166', { sombra: false }), 0.42, 0.041);
      [['#f7f4ee', 0.27, 0.24], ['#f7f4ee', 0.15, 0.2], ['#f472b6', 0.03, 0.26], ['#f7f4ee', -0.09, 0.18], ['#f7f4ee', -0.21, 0.23]].forEach(([cor, z, w]) => {
        naFolha(B(0.3, 0, 0, w, 0.01, 0.032, cor, { sombra: false }), z, 0.041);
        naFolha(B(0.63, 0, 0, 0.07, 0.01, 0.032, '#9fd8b4', { sombra: false }), z, 0.041);
      });
      naFolha(B(0.42, 0, 0, 0.16, 0.01, 0.1, '#e8b28a', { sombra: false }), -0.36, 0.041);
    },
    carrinhoCafe({ B, C, S }) {   // carrinho de café com toldo listrado
      B(0.1, 0.2, 0.18, 0.8, 0.6, 0.62, '#2fb3a6', { rough: 0.5 });
      B(0.08, 0.18, 0.8, 0.84, 0.64, 0.04, '#f7efe0');
      [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].forEach(([u, v]) => C(u, v, 0.1, 0.1, 0.05, '#2b2f36', { deitadoU: true }));
      [[0.12, 0.22], [0.84, 0.22], [0.12, 0.74], [0.84, 0.74]].forEach(([u, v]) => B(u, v, 0.84, 0.04, 0.04, 0.82, '#f7efe0'));
      for (let i = 0; i < 6; i++) B(0.06 + i * 0.147, 0.16, 1.66, 0.147, 0.7, 0.06, i % 2 ? '#f7efe0' : '#e84a5f', { rough: 0.7 });   // toldo
      B(0.25, 0.3, 0.84, 0.3, 0.26, 0.36, '#c9ced6', { metal: 0.7, rough: 0.3 });          // máquina
      C(0.4, 0.58, 0.84, 0.04, 0.08, '#f6f3ee'); vaporXicara(S, 0.4, 0.58, 0.94);
      [0.62, 0.72].forEach(u => C(u, 0.4, 0.84, 0.04, 0.12, '#f7efe0'));                     // copos
      S(0.8, 0.6, 0.9, 0.06, '#e0a960', { sy: 0.5 });                                        // pão de queijo
      B(0.3, 0.81, 0.36, 0.4, 0.01, 0.22, '#f7efe0', { sombra: false });                     // placa "café"
      C(0.5, 0.815, 0.47, 0.05, 0.01, '#6b3f22', { deitadoV: true, sombra: false });
    },
    rackHalteres({ B, C, L }) {   // rack de halteres coloridos em dois andares
      const preto = '#26282c', aco = { metal: 0.6, rough: 0.35 };
      [0.1, L - 0.16].forEach(u => { B(u, 0.25, 0, 0.06, 0.5, 0.04, preto, aco); B(u, 0.45, 0, 0.06, 0.08, 0.75, preto, aco); });
      const n = 5, cores = ['#e84a5f', '#ff9f1c', '#ffd166', '#2fb36d', '#2ea8e6'];
      [[0.38, 0.32], [0.68, 0.6]].forEach(([z, v], a) => {
        B(0.1, v - 0.12, z, L - 0.2, 0.24, 0.03, preto, aco);
        for (let i = 0; i < n; i++) {
          const u = 0.3 + i * (L - 0.6) / (n - 1), r = 0.055 + (n - i) * 0.006;
          C(u, v, z + 0.07, 0.015, 0.2, '#c0c4cc', { metal: 0.85, rough: 0.2, deitadoV: true });
          [-1, 1].forEach(s => C(u, v + s * 0.08, z + 0.07, r, 0.05, cores[(i + a) % n], { deitadoV: true, rough: 0.45 }));
        }
      });
    },
    sacoBoxe({ B, C, S }) {   // v2.57: saco de pancada: base com pés de borracha e anilhas de lastro, correntes, costuras e luvas penduradas
      const preto = '#26282c', aco = { metal: 0.6, rough: 0.35 }, cromo = { metal: 0.85, rough: 0.22 }, couro = { rough: 0.42 };
      [0.17, 0.75].forEach(v => { B(0.05, v, 0.02, 0.88, 0.08, 0.05, preto, aco); [0.05, 0.85].forEach(u => B(u, v - 0.01, 0, 0.08, 0.1, 0.03, '#e84a5f', { rough: 0.8 })); });
      B(0.07, 0.17, 0.07, 0.1, 0.66, 0.05, preto, aco); B(0.08, 0.455, 0.07, 0.09, 0.09, 1.9, preto, aco); B(0.08, 0.455, 1.92, 0.56, 0.09, 0.07, preto, aco);
      tubo(S, [[0.13, 0.5, 1.56], [0.38, 0.5, 1.94]], 0.02, preto, aco); [0.24, 0.24].forEach((u, i) => { const v = i ? 0.79 : 0.21; C(u, v, 0.07, 0.115, 0.045, '#3a3d44', aco); C(u, v, 0.115, 0.075, 0.012, '#c9a24a', { metal: 0.6, rough: 0.35 }); C(u, v, 0.127, 0.02, 0.05, '#c0c4cc', cromo); });
      const u = 0.58, v = 0.5; C(u, v, 1.84, 0.032, 0.08, '#c0c4cc', cromo);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { tubo(S, [[u, v, 1.86], [u + a * 0.1, v + b * 0.1, 1.65]], 0.008, '#c0c4cc', cromo); S(u + a * 0.1, v + b * 0.1, 1.645, 0.016, '#c0c4cc', { ...cromo, geo: GEO.esferaLow }); });
      S(u, v, 0.56, 1, '#c9302f', { ...couro, geo: new T3.LatheGeometry([[0, 0], [0.12, 0], [0.158, 0.025], [0.17, 0.09], [0.166, 0.3], [0.17, 0.55], [0.166, 0.8], [0.17, 1], [0.158, 1.065], [0.12, 1.085], [0, 1.085]].map(([r, y]) => new T3.Vector2(r, y)), 28) });
      [[0.66, 0.07], [1.46, 0.09]].forEach(([z, h]) => C(u, v, z, 0.174, h, preto, couro)); C(u, v, 1.0, 0.1735, 0.24, '#f7f4ee', couro);
      [0.99, 1.235].forEach(z => C(u, v, z, 0.176, 0.014, '#c9a24a', { metal: 0.5, rough: 0.4, sombra: false })); S(u, v + 0.168, 1.12, 0.075, '#c9302f', { geo: GEO.estrela, sombra: false });
      C(0.13, 0.57, 1.5, 0.014, 0.1, '#c0c4cc', { ...cromo, deitadoV: true });   // gancho com o par de luvas
      [[0.075, 1.2, 0.62], [0.195, 1.13, 0.64]].forEach(([a, z, w]) => { tubo(S, [[0.13, 0.6, 1.5], [a, w, z + 0.1]], 0.006, '#f2efe9', { rough: 0.9 }); C(a, w, z + 0.02, 0.046, 0.085, '#f7f4ee', couro); S(a, w, z - 0.05, 0.07, '#2f6fd8', { ...couro, geo: GEO.esferaMed, sz: 1.15, sy: 0.85 }); S(a + 0.05, w + 0.03, z - 0.03, 0.028, '#2f6fd8', { ...couro, geo: GEO.esferaLow, sz: 1.5 }); });
    },
    espelhoAcademia({ B, C, S, L }) {   // v2.25: espelho de duas folhas, barra de alongamento, tapete meio enrolado e halteres
      const met = { metal: 0.7, rough: 0.28 }, met2 = L / 2;
      B(0.06, 0.03, 0.08, L - 0.12, 0.07, 1.78, '#2b2f36', { rough: 0.4 });
      [0.1, met2 + 0.012].forEach(u => vidroEspelho(B(u, 0.102, 0.13, met2 - 0.112, 0.006, 1.68, '#ffffff', { rough: 0.12, sombra: false })));
      [0.35, L - 0.35].forEach(u => { C(u, 0.15, 0.95, 0.014, 0.1, '#c9ced6', { ...met, deitadoV: true }); C(u, 0.108, 0.95, 0.03, 0.012, '#c9ced6', { ...met, deitadoV: true }); });
      C(met2, 0.2, 0.95, 0.022, L - 0.36, '#c99c64', { deitadoU: true, map: texMadeira(), rough: 0.5 });   // barra
      B(0.24, 0.36, 0, L - 0.66, 0.46, 0.022, '#7b61ff', { rough: 0.85 });
      C(L - 0.4, 0.59, 0.065, 0.062, 0.46, '#6a50ec', { deitadoV: true, rough: 0.85 }); C(L - 0.4, 0.59, 0.065, 0.026, 0.466, '#b9acff', { deitadoV: true, rough: 0.9 });   // ponta enrolada
      [0.5, 0.72].forEach(v => { C(0.52, v, 0.07, 0.016, 0.2, '#c9ced6', { ...met, deitadoU: true }); [0.43, 0.61].forEach(u => C(u, v, 0.07, 0.05, 0.06, '#e8574a', { deitadoU: true, rough: 0.5 })); });
      B(L - 0.24, 0.44, 0, 0.15, 0.26, 0.1, '#2fb36d', { rough: 0.7 });   // bloco de ioga
    },
    // ---------- v1.45 · Pack Retrô ----------
    microRetro({ B, C, S }) {   // v2.49: micro-ondas verde-menta em cima de um aparador com portas ripadas e pés palito
      const cromo = { metal: 0.85, rough: 0.2 };
      [[0.2, 0.26, -1, -1], [0.8, 0.26, 1, -1], [0.2, 0.74, -1, 1], [0.8, 0.74, 1, 1]].forEach(([u, v, a, b]) => tubo(S, [[u, v, 0.18], [u + a * 0.035, v + b * 0.035, 0.0]], 0.026, '#a8703f', { map: texMadeira() }, 0.015, 2));
      B(0.12, 0.18, 0.17, 0.76, 0.64, 0.46, '#fbf6ec', { rough: 0.45, quina: 0.02 }); B(0.1, 0.16, 0.62, 0.8, 0.68, 0.035, '#c98f5a', { map: texMadeira() });
      [0.15, 0.505].forEach(u => { B(u, 0.818, 0.2, 0.345, 0.012, 0.39, '#a8e0cf', { rough: 0.45, sombra: false }); for (let i = 0; i < 6; i++) B(u + 0.025 + i * 0.052, 0.829, 0.225, 0.034, 0.008, 0.34, '#bfeadd', { rough: 0.45, sombra: false }); });
      [0.47, 0.53].forEach(u => S(u, 0.85, 0.42, 0.018, '#e0b45a', cromo));
      const z = -0.015;
      [[0.2, 0.3], [0.8, 0.3], [0.2, 0.72], [0.8, 0.72]].forEach(([u, v]) => C(u, v, 0.655, 0.03, 0.03, '#4a4f57'));
      B(0.14, 0.26, 0.685, 0.72, 0.54, 0.38, '#a8e0cf', { rough: 0.4 });
      B(0.17, 0.8, 0.725 , 0.42, 0.02, 0.3, '#202326', { rough: 0.3 });
      B(0.2, 0.817, 0.755, 0.36, 0.006, 0.24, '#c99a5a', { emis: 0xd99a4a, emisI: 0.35, rough: 0.15, sombra: false });
      C(0.38, 0.822, 0.775, 0.1, 0.006, '#f7f4ee', { sombra: false }).scale.z = 0.02;   // prato lá dentro
      [0.75, 0.98].forEach(q => C(0.617, 0.83, q, 0.012, 0.05, '#c3c8cf', { ...cromo, deitadoV: true })); C(0.617, 0.852, 0.725, 0.014, 0.28, '#c3c8cf', cromo);
      B(0.67, 0.803, 0.965, 0.14, 0.01, 0.06, '#14261a', { sombra: false }); B(0.69, 0.812, 0.98, 0.1, 0.003, 0.03, '#5be07d', { emis: 0x3ad060, emisI: 1, sombra: false });
      C(0.74, 0.815, 0.885 + z, 0.045, 0.03, '#fbf6ec', { deitadoV: true, rough: 0.35 }); B(0.735, 0.831, 0.88 + z, 0.01, 0.004, 0.035, '#2b2d31', { sombra: false });
      [[0.7, '#f2c94c'], [0.78, '#f28b8b']].forEach(([u, c]) => C(u, 0.81, 0.79, 0.018, 0.014, c, { deitadoV: true, sombra: false })); B(0.68, 0.803, 0.735, 0.12, 0.012, 0.03, '#5b8fd9', { sombra: false });
      for (let i = 0; i < 5; i++) B(0.858, 0.44 + i * 0.05, 0.78, 0.006, 0.03, 0.16, '#7cbfaa', { sombra: false });
      C(0.32, 0.5, 1.065, 0.06, 0.09, '#ffffff', { rough: 0.35 }); [0, 1, 2, 3, 4, 5].forEach(i => { const f = S(0.32 + Math.sin(i * 1.05) * 0.05, 0.5 + Math.cos(i * 1.05) * 0.05, 1.155, 1, i % 2 ? '#58b368' : '#6fca7c', { geo: GEO.folha, rough: 0.7 }); f.scale.set(0.034, 0.085, 0.022); f.rotation.order = 'YXZ'; f.rotation.set(0.6, i * 1.05, 0); });
    },
    geladeiraRetro({ B, C, S }) {   // geladeira retrô rosa com ímãs na porta
      [[0.2, 0.22], [0.8, 0.22], [0.2, 0.8], [0.8, 0.8]].forEach(([u, v]) => C(u, v, 0, 0.04, 0.09, '#5b6068'));
      B(0.14, 0.15, 0.09, 0.72, 0.68, 1.42, '#f2a6bd', { rough: 0.35 });                     // corpo
      B(0.15, 0.83, 0.12, 0.7, 0.04, 1.36, '#f6b4c8', { rough: 0.3 });                       // porta
      B(0.2, 0.875, 0.82, 0.2, 0.05, 0.05, '#b8bec6', { metal: 0.85, rough: 0.2 });           // puxador
      [0.35, 1.2].forEach(z => B(0.84, 0.82, z, 0.03, 0.05, 0.14, '#9aa1ad', { metal: 0.85, rough: 0.25 }));   // dobradiças
      const ima = { sombra: false, rough: 0.5 };
      C(0.42, 0.875, 1.2, 0.075, 0.008, '#f2c94c', { ...ima, deitadoV: true });               // carinha feliz
      S(0.67, 0.875, 1.21, 0.05, '#e8576a', { ...ima, sy: 0.15 });                            // coração
      B(0.58, 0.872, 0.78, 0.14, 0.004, 0.17, '#faf0d4', ima);                                // bilhete com brotinho
      B(0.64, 0.876, 0.83, 0.02, 0.002, 0.07, '#4caf50', ima);
      C(0.4, 0.875, 0.55, 0.055, 0.008, '#efe3cf', { ...ima, deitadoV: true });                // xícara
      [['#e84a5f', 0.07], ['#f2c94c', 0.055], ['#2ea8e6', 0.04]].forEach(([c, r]) => S(0.68, 0.874 + (0.07 - r) * 0.05, 0.5, r, c, { ...ima, sy: 0.12 }));   // arco-íris
    },
    snacksBebidas({ B, C }) {   // máquina azul de salgadinhos e latinhas, com teclado e leitor de cartão
      [[0.14, 0.16], [0.78, 0.16], [0.14, 0.76], [0.78, 0.76]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.06, '#2b2f36'));
      B(0.1, 0.12, 0.06, 0.8, 0.72, 1.86, '#2f6fd1', { rough: 0.35 });                       // corpo
      B(0.1, 0.84, 0.06, 0.62, 0.02, 1.86, '#f2ead8', { rough: 0.4 });                       // frente creme
      B(0.72, 0.84, 0.06, 0.045, 0.02, 1.86, '#f28a1e');                                       // faixa laranja
      for (let k = 0; k < 9; k++) B(0.899, 0.18 + k * 0.065, 0.2 + k * 0.17, 0.006, 0.09, 0.22, '#f28a1e', { sombra: false });   // curva na lateral
      B(0.15, 0.835, 0.5, 0.46, 0.03, 1.28, '#262a31', { rough: 0.6 });                      // fundo da vitrine
      const bebidas = ['#e84a5f', '#2ea8e6', '#2fb36d', '#ff9f1c', '#7b61ff', '#d6303a'], sacos = ['#e8453c', '#f2c14e', '#2ea8e6', '#2fb36d', '#ff8c1a', '#8a4fd6'];
      for (let r = 0; r < 4; r++) {
        const z = 0.56 + r * 0.3;
        B(0.16, 0.83, z - 0.02, 0.44, 0.05, 0.015, '#9aa1ad', { metal: 0.6, sombra: false });
        [0.23, 0.38, 0.53].forEach((u, i) => r < 2
          ? C(u, 0.85, z, 0.04, 0.16, bebidas[(r * 3 + i) % 6], { metal: 0.5, rough: 0.3, sombra: false })
          : B(u - 0.055, 0.84, z, 0.11, 0.03, 0.17, sacos[((r - 2) * 3 + i) % 6], { rough: 0.5, sombra: false }));
      }
      B(0.15, 0.866, 0.5, 0.46, 0.005, 1.28, '#cfe8f0', { opac: 0.25, rough: 0.05, depthWrite: false, sombra: false });   // vidro
      B(0.62, 0.86, 0.8, 0.09, 0.012, 0.85, '#2b2f36', { rough: 0.4 });                       // painel
      B(0.635, 0.867, 1.42, 0.06, 0.003, 0.15, '#7fb8ff', { emis: 0x4a8fe0, emisI: 0.8, sombra: false });   // telinha
      for (let i = 0; i < 12; i++) B(0.637 + (i % 3) * 0.02, 0.867, 1.33 - Math.floor(i / 3) * 0.04, 0.014, 0.003, 0.025, i === 9 ? '#e84a5f' : i === 11 ? '#2fb36d' : '#d9dde3', { sombra: false });
      B(0.635, 0.867, 1.0, 0.06, 0.003, 0.09, '#15171b', { sombra: false });                 // leitor de cartão
      B(0.645, 0.87, 1.06, 0.04, 0.002, 0.01, '#5be07d', { emis: 0x3ad060, emisI: 1, sombra: false });
      B(0.635, 0.867, 0.85, 0.06, 0.003, 0.08, '#15171b', { sombra: false });                // troco
      B(0.15, 0.862, 0.14, 0.46, 0.006, 0.26, '#2f6fd1', { sombra: false });                 // retirada
      B(0.17, 0.866, 0.16, 0.42, 0.004, 0.2, '#15171b', { sombra: false });
    },
    espresso({ B, C, S }) {   // v2.21: máquina de dois grupos com moedor ao lado, num armário de madeira (antes parecia um robô)
      const cromo = { metal: 0.6, rough: 0.28 }, cor = '#8f2a27', escuro = '#2b2f36';
      B(0.14, 0.2, 0, 0.72, 0.6, 0.07, escuro);
      B(0.1, 0.15, 0.07, 0.8, 0.68, 0.68, '#7a5236', { map: texMadeira(), rough: 0.7 });
      [0.13, 0.51].forEach((u, i) => { B(u, 0.825, 0.12, 0.36, 0.02, 0.58, '#8f6243', { map: texMadeira(), rough: 0.7 }); S(i ? 0.555 : 0.445, 0.86, 0.45, 0.018, '#d8b25a', { ...cromo, geo: GEO.esferaLow }); });
      B(0.07, 0.12, 0.75, 0.86, 0.76, 0.05, '#efe9dd', { rough: 0.3 });                       // tampo claro
      B(0.12, 0.26, 0.82, 0.52, 0.54, 0.07, '#c9ced6', cromo);                                // base com bandeja
      B(0.15, 0.56, 0.89, 0.46, 0.21, 0.008, escuro, { sombra: false });
      B(0.12, 0.26, 0.88, 0.52, 0.26, 0.34, cor, { rough: 0.35 });                            // corpo
      B(0.12, 0.26, 1.16, 0.52, 0.44, 0.18, cor, { rough: 0.35 });                            // cabeça que avança sobre as xícaras
      B(0.13, 0.7, 1.17, 0.5, 0.012, 0.035, '#e6e9ee', { ...cromo, sombra: false });
      B(0.14, 0.28, 1.34, 0.48, 0.4, 0.02, '#c9ced6', cromo);                                 // aquecedor de xícaras
      [[0.21, 0.38], [0.33, 0.38], [0.45, 0.38], [0.56, 0.38], [0.27, 0.54], [0.39, 0.54], [0.51, 0.54]].forEach(([u, v]) => C(u, v, 1.36, 0.045, 0.06, '#fbf8f2', { geo: GEO.xicara, rough: 0.3 }));
      [0.26, 0.5].forEach(u => {
        C(u, 0.6, 1.1, 0.05, 0.07, '#d5d9df', cromo); C(u, 0.6, 1.065, 0.042, 0.035, '#aab0b9', cromo);
        tubo(S, [[u, 0.63, 1.08], [u, 0.74, 1.07], [u, 0.84, 1.05]], 0.012, '#4a2f1f', {}, 0.019);   // cabo do porta-filtro
        C(u, 0.62, 0.898, 0.045, 0.06, '#fbf8f2', { geo: GEO.xicara, rough: 0.3 }); C(u, 0.62, 0.95, 0.036, 0.004, '#6b3f22', { sombra: false });
      });
      C(0.38, 0.71, 1.27, 0.042, 0.02, '#e6e9ee', { ...cromo, deitadoV: true, sombra: false }); C(0.38, 0.722, 1.27, 0.033, 0.01, '#fffdf6', { deitadoV: true, sombra: false });   // manômetro
      const ponteiro = B(0.376, 0.728, 1.268, 0.007, 0.004, 0.026, '#c0392b', { sombra: false }); ponteiro.rotation.z = -0.5;
      [0.19, 0.57].forEach(u => C(u, 0.715, 1.27, 0.024, 0.04, escuro, { deitadoV: true }));
      tubo(S, [[0.62, 0.66, 1.18], [0.655, 0.7, 1.1], [0.65, 0.74, 0.96]], 0.009, '#d5d9df', cromo);   // vaporizador
      B(0.7, 0.34, 0.8, 0.18, 0.32, 0.04, escuro); B(0.72, 0.36, 0.84, 0.14, 0.17, 0.32, escuro, { rough: 0.4 });   // moedor
      B(0.75, 0.52, 1.02, 0.08, 0.08, 0.07, '#c9ced6', cromo);
      C(0.79, 0.445, 1.16, 0.062, 0.1, '#5a3520', { geo: GEO.funil, rough: 0.8 });
      C(0.79, 0.445, 1.16, 0.085, 0.2, '#dfe9ee', { geo: GEO.funil, opac: 0.35, rough: 0.05, depthWrite: false });
      C(0.79, 0.445, 1.36, 0.092, 0.025, escuro);
      vaporXicara(S, 0.26, 0.62, 0.98);
    },
    // ---- v1.87 · exclusivos com cara de negócio ----
    cofreAntigo({ B, C, S }) {   // v2.35: cofre de ferro com pés de garra, almofada emoldurada, rebites, dobradiças, disco com marcas e volante
      const ferro = { rough: 0.45, metal: 0.35 }, ouro = { metal: 0.9, rough: 0.22 }, dourado = '#d9b24a', rebite = { metal: 0.6, rough: 0.35, geo: GEO.tacha, sombra: false };
      [[0.22, 0.24], [0.78, 0.24], [0.22, 0.76], [0.78, 0.76]].forEach(([u, v]) => { C(u, v, 0, 0.05, 0.03, '#a9832f', ouro); S(u, v, 0.06, 0.05, dourado, { ...ouro, sz: 0.8 }); });   // pés de garra
      B(0.15, 0.17, 0.06, 0.7, 0.64, 0.05, '#264a3b', ferro);                                   // rodapé
      B(0.16, 0.18, 0.1, 0.68, 0.62, 0.72, '#2f5a48', ferro);                                   // corpo
      B(0.14, 0.16, 0.82, 0.72, 0.66, 0.06, '#264a3b', ferro);                                  // tampo
      B(0.22, 0.79, 0.15, 0.56, 0.02, 0.6, '#36685a', ferro);                                   // porta
      B(0.27, 0.806, 0.2, 0.46, 0.012, 0.5, '#2f5a48', ferro);                                  // almofada
      [[0.27, 0.2, 0.46, 0.014], [0.27, 0.686, 0.46, 0.014]].forEach(([u, z, w, h]) => B(u, 0.815, z, w, 0.006, h, dourado, ouro));
      [0.27, 0.716].forEach(u => B(u, 0.815, 0.2, 0.014, 0.006, 0.5, dourado, ouro));
      for (let k = 0; k < 7; k++) { S(0.25 + k * 0.083, 0.81, 0.17, 0.011, '#c9a24a', rebite); S(0.25 + k * 0.083, 0.81, 0.73, 0.011, '#c9a24a', rebite); }   // rebites
      [0.3, 0.62].forEach(z => C(0.205, 0.8, z, 0.022, 0.12, dourado, ouro));                  // dobradiças
      const disco = C(0.42, 0.825, 0.47, 0.085, 0.02, dourado, { ...ouro, deitadoV: true });
      C(0.42, 0.84, 0.47, 0.04, 0.02, '#3a3d44', { ...ferro, deitadoV: true });
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; S(0.42 + Math.cos(a) * 0.068, 0.837, 0.47 + Math.sin(a) * 0.068, 0.006, '#3a3d44', { geo: GEO.tacha, sombra: false }); }
      S(0.62, 0.83, 0.38, 0.028, dourado, ouro);                                                  // volante de três raios
      [0, 2.09, 4.19].forEach(a => { const e = [0.62 + Math.cos(a) * 0.09, 0.83, 0.38 + Math.sin(a) * 0.09]; tubo(S, [[0.62, 0.83, 0.38], e], 0.009, dourado, ouro); S(e[0], e[1], e[2], 0.018, dourado, ouro); });
      B(0.43, 0.82, 0.62, 0.14, 0.006, 0.04, dourado, ouro);                                     // plaquinha
      for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) S(0.25 + b * 0.165, 0.175, 0.25 + a * 0.25, 0.012, '#1f3d31', rebite);   // rebites atrás
      [0.2, 0.67].forEach(z => B(0.16, 0.172, z, 0.68, 0.01, 0.03, '#264a3b', ferro));          // cintas de trás
    },
    trofeuEmpresa({ B, S }) {   // estrela dourada numa coluna, com a placa "Empresa do Ano"
      const ouro = { metal: 0.45, rough: 0.2 }, vivo = { emis: 0x6b4a00, emisI: 0.35 }, mad = { rough: 0.35 };
      B(0.19, 0.19, 0, 0.62, 0.62, 0.06, '#1f1814', mad); B(0.23, 0.23, 0.06, 0.54, 0.54, 0.52, '#3b2a20', mad); B(0.19, 0.19, 0.58, 0.62, 0.62, 0.05, '#1f1814', mad);
      quadroVivo('placaEmpresa', 224, 112, g => { g.fillStyle = '#edc24a'; g.fillRect(0, 0, 224, 112); g.strokeStyle = '#8a6414'; g.lineWidth = 5; g.strokeRect(6, 6, 212, 100); g.fillStyle = '#5e420a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 36px Nunito, sans-serif'; g.fillText('Empresa', 112, 38); g.fillText('do Ano', 112, 76); })(B(0.3, 0.772, 0.2, 0.4, 0.012, 0.2, '#ffffff', { rough: 0.35, sombra: false }));
      vasoTorno(S, [[0, 0], [0.17, 0], [0.17, 0.035], [0.13, 0.05], [0.1, 0.1], [0.05, 0.2], [0.035, 0.34], [0.05, 0.36], [0.03, 0.38], [0, 0.38]], '#e3b23c', ouro).position.y = 0.63;
      [-1, 1].forEach(s => { for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.32, f = S(0.5 + s * Math.sin(a) * 0.25, 0.5, 1.2 - Math.cos(a) * 0.25, 1, '#e3b23c', { ...ouro, geo: GEO.folha }); f.scale.set(0.022, 0.055, 0.014); f.rotation.z = s * (a - Math.PI / 2 + 0.4); } });   // louros
      const est = S(0.5, 0.5, 1.2, 0.18, '#f7cf5a', { ...ouro, ...vivo, geo: GEO.estrela }); est.scale.z *= 1.6;
      animar.push(() => { est.material.emissiveIntensity = 0.4 + Math.sin(t * 2) * 0.15; });
      return est;
    },
    // ---- v1.86 · exclusivos de diamante ----
    estatuaOuro({ B, C, S }) {   // figura dourada erguendo uma estrela, num pedestal de mármore (v2.24: era um busto sem forma)
      const ouro = { metal: 0.45, rough: 0.22 }, vivo = { emis: 0x6b4a00, emisI: 0.35 }, marm = { rough: 0.25 }, c1 = '#e3b23c';
      B(0.2, 0.2, 0, 0.6, 0.6, 0.08, '#e9e4da', marm); B(0.26, 0.26, 0.08, 0.48, 0.48, 0.42, '#f4f1ea', marm); B(0.255, 0.255, 0.42, 0.49, 0.49, 0.03, '#d8b25a', ouro); B(0.22, 0.22, 0.5, 0.56, 0.56, 0.06, '#e9e4da', marm);
      B(0.38, 0.735, 0.2, 0.24, 0.012, 0.1, '#e8b730', ouro); S(0.5, 0.75, 0.25, 0.035, '#8a6414', { geo: GEO.estrela, sombra: false });
      C(0.5, 0.5, 0.56, 0.17, 0.04, '#d8a632', ouro);
      [-1, 1].forEach(s => { tubo(S, [[0.5 + s * 0.065, 0.5, 0.6], [0.5 + s * 0.058, 0.5, 0.78], [0.5 + s * 0.04, 0.5, 0.94]], 0.032, c1, ouro, 0.05); S(0.5 + s * 0.068, 0.525, 0.615, 0.034, c1, { ...ouro, sz: 1.7, sy: 0.7 }); });
      vasoTorno(S, [[0, 0], [0.085, 0.0], [0.095, 0.04], [0.08, 0.13], [0.11, 0.26], [0.105, 0.31], [0.045, 0.345], [0.036, 0.39], [0, 0.39]], c1, ouro, 0.68).position.y = 0.9;
      tubo(S, [[0.59, 0.5, 1.2], [0.65, 0.51, 1.32], [0.6, 0.52, 1.47], [0.55, 0.52, 1.56]], 0.032, c1, ouro, 0.024);     // braço que ergue a estrela
      tubo(S, [[0.41, 0.5, 1.2], [0.335, 0.5, 1.1], [0.35, 0.53, 1.0], [0.42, 0.55, 0.965]], 0.032, c1, ouro, 0.024);   // mão na cintura
      S(0.5, 0.5, 1.355, 0.082, '#f0c550', { ...ouro, sy: 1.12 });
      const est = S(0.55, 0.52, 1.66, 0.105, '#ffe08a', { ...ouro, ...vivo, emisI: 0.8, geo: GEO.estrela }); est.scale.z *= 1.5;
      animar.push(() => { est.material.emissiveIntensity = 0.8 + Math.sin(t * 2) * 0.3; });
    },
    aquarioFundador(p) { DESENHOS.aquario(p, true); },   // v2.57: prêmio com cara própria: móvel azul com frisos dourados, placa, castelo e corais
    aquario({ B, C, S, L }, nobre = false) {   // móvel de madeira com aquário em cima, plantas e peixinhos nadando
      const m = texMadeira();
      const ouro = { metal: 0.75, rough: 0.28 }, borda = nobre ? '#d4a93a' : '#2b2d42', opB = nobre ? ouro : {};
      B(0.05, 0.15, 0, L - 0.1, 0.7, 0.48, nobre ? '#22315c' : '#4a2f1d', nobre ? { rough: 0.45 } : { map: m });
      [0.1, L / 2 + 0.05].forEach((u, i) => { const w = (L - 0.3) / 2; if (nobre) B(u - 0.012, 0.839, 0.088, w + 0.024, 0.01, 0.324, '#d4a93a', ouro); B(u, 0.84, 0.1, w, 0.014, 0.3, nobre ? '#2c3f75' : '#5a3a24', nobre ? { rough: 0.45 } : { map: m }); C(i ? u + 0.05 : u + w - 0.05, 0.862, 0.27, 0.016, 0.02, '#d4a93a', { ...ouro, deitadoV: true }); });
      B(0.08, 0.18, 0.48, L - 0.16, 0.64, 0.025, borda, opB);
      B(0.1, 0.2, 0.505, L - 0.2, 0.6, 0.05, '#e8d6a0', { sombra: false });                  // areia
      B(0.1, 0.2, 0.555, L - 0.2, 0.6, 0.5, '#2f9fd6', { opac: 0.24, rough: 0.05, emis: 0x1a7fb0, emisI: 0.3, sombra: false, depthWrite: false });   // água
      B(0.08, 0.18, 0.5, L - 0.16, 0.64, 0.6, '#d9f1ff', { opac: 0.1, rough: 0.02, sombra: false, depthWrite: false }); // vidro
      [[0.06, 0.16, L - 0.12, 0.08], [0.06, 0.76, L - 0.12, 0.08], [0.06, 0.16, 0.08, 0.68], [L - 0.14, 0.16, 0.08, 0.68], [0.06, 0.46, L - 0.12, 0.08]].forEach(([u, v, w, d]) => B(u, v, 1.1, w, d, 0.035, borda, opB));   // v2.57: tampa em moldura, para ver os peixes por cima
      if (nobre) {
        [0.34, 0.5].forEach((u, i) => { C(u, 0.42 + i * 0.05, 0.55, 0.055, 0.2 + i * 0.09, '#e0d6c4', { rough: 0.9, sombra: false }); C(u, 0.42 + i * 0.05, 0.75 + i * 0.09, 0.07, 0.09, '#c9503f', { geo: GEO.pico, sombra: false }).position.y = 0.795 + i * 0.09; }); B(0.34, 0.45, 0.55, 0.16, 0.05, 0.13, '#e0d6c4', { rough: 0.9, sombra: false }); B(0.4, 0.5, 0.55, 0.045, 0.004, 0.08, '#4a3b30', { sombra: false });
        [[1.25, 0.6, '#ff7f6a'], [1.55, 0.5, '#f7a8c4']].forEach(([u, v, c]) => [-0.9, -0.3, 0.3, 0.9].forEach((a, i) => tubo(S, [[u, v, 0.55], [u + a * 0.05, v + (i % 2) * 0.03, 0.64], [u + a * 0.11, v, 0.72 + (i % 2) * 0.05]], 0.018, c, { sombra: false }, 0.011, 6)));
        B(L / 2 - 0.2, 0.822, 0.395, 0.4, 0.038, 0.075, '#d4a93a', ouro); quadroVivo('placaFundador', 256, 44, g => { g.fillStyle = '#f0cf6a'; g.fillRect(0, 0, 256, 44); g.fillStyle = '#5a3f08'; g.font = '800 27px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('★ FUNDADOR ★', 128, 32); })(B(L / 2 - 0.185, 0.8605, 0.405, 0.37, 0.002, 0.056, '#ffffff', { rough: 0.4, sombra: false }));
        [[0.07, 0.17], [L - 0.07, 0.17], [0.07, 0.83], [L - 0.07, 0.83]].forEach(([u, v]) => { C(u, v, 0.5, 0.014, 0.6, '#d4a93a', ouro); S(u, v, 1.15, 0.03, '#d4a93a', ouro); });
      }
      B(0.2, 0.2, 1.085, L - 0.4, 0.04, 0.015, '#fff6d6', { emis: 0xfff1c0, emisI: 0.8, sombra: false });
      [[0.35, 0.3], [0.6, 0.6], [1.45, 0.35], [1.7, 0.62]].forEach(([u, v], i) => [0, 2.1, 4.2].forEach((a, k) => {   // v2.23: tufos de folhas compridas (eram cones)
        const h = 0.24 + ((i + k) % 3) * 0.07, du = Math.cos(a + i) * 0.05, dv = Math.sin(a + i) * 0.05;
        tubo(S, [[u, v, 0.55], [u + du, v + dv, 0.55 + h * 0.5], [u + du * 0.4, v + dv * 0.4, 0.55 + h]], 0.022, i % 2 ? '#3f9a4b' : '#2f7f3c', { sombra: false }, 0.006, 6);
      }));
      S(1.05, 0.45, 0.58, 0.07, '#9a8f80', { sombra: false });                                // pedra
      const peixes = (nobre ? [['#ffb020', 0.78, 0.0], ['#ffffff', 0.93, 1.3], ['#ffb020', 0.68, 2.6], ['#7b61ff', 0.88, 3.9], ['#e84a5f', 0.73, 5.1]] : [['#f28c28', 0.75, 0.0], ['#ffd166', 0.9, 2.1], ['#e84a5f', 0.68, 4.2]]).map(([cor, z, fase]) => {
        const p = S(L / 2, 0.5, z, 0.06, cor, { sombra: false, emis: new T3.Color(cor).getHex(), emisI: 0.35, sx: 1.5, sz: 0.9, sy: 0.6 });
        const cauda = new T3.Mesh(GEO.pico, p.material); cauda.scale.set(0.75, 0.8, 0.5); cauda.rotation.z = -Math.PI / 2; cauda.position.x = -1.1; p.add(cauda);   // v2.23
        return { p, z, fase };
      });
      animar.push(() => peixes.forEach(({ p, z, fase }) => {
        const a = t * 0.6 + fase; p.position.x = L / 2 + Math.sin(a) * (L / 2 - 0.3); p.position.y = z + Math.sin(a * 2.3) * 0.04;
        p.position.z = 0.5 + Math.cos(a * 1.4) * 0.15; p.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
      }));
    },
    luminariaArco({ B, C, S }) {   // v2.59: luminária de leitura dourada com cúpula de tecido pregueado, mesinha na haste e corrente
      const ouro = { metal: 0.5, rough: 0.3 }, sem = { sombra: false }, L2 = (p, n = 24) => new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), n);
      S(0.32, 0.5, 0, 1, '#f2efe8', { rough: 0.3, geo: L2([[0.001, 0], [0.175, 0], [0.19, 0.015], [0.185, 0.04], [0.15, 0.06], [0.05, 0.07], [0.001, 0.07]]) }); S(0.32, 0.5, 0.045, 1, '#c9a24a', { ...ouro, ...sem, geo: aroDeitado(0.182, 0.006, 5, 28) });
      S(0.32, 0.5, 0.07, 1, '#c9a24a', { ...ouro, geo: L2([[0.05, 0], [0.05, 0.02], [0.028, 0.04], [0.036, 0.06], [0.022, 0.09], [0.001, 0.09]], 16) }); tubo(S, [[0.32, 0.5, 0.14], [0.32, 0.5, 0.8], [0.32, 0.5, 1.36], [0.37, 0.5, 1.58], [0.53, 0.5, 1.68], [0.68, 0.5, 1.61], [0.72, 0.5, 1.47]], 0.017, '#d1aa50', ouro, 0.014, 30);
      C(0.32, 0.5, 0.66, 0.15, 0.018, '#7a4c2a', { map: texMadeira(), rough: 0.45 }); S(0.32, 0.5, 0.668, 1, '#c9a24a', { ...ouro, ...sem, geo: aroDeitado(0.15, 0.008, 5, 26) }); S(0.32, 0.5, 0.64, 0.028, '#c9a24a', { ...ouro, geo: GEO.esferaMed }); B(0.21, 0.52, 0.678, 0.1, 0.075, 0.022, '#b5483e', { rough: 0.7, quina: 0.004 }); C(0.4, 0.45, 0.678, 0.024, 0.045, '#ffffff', { rough: 0.35, ...sem });
      const pr = L2([[0.175, 0], [0.105, 0.2]], 40), p = pr.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.045 * Math.cos(Math.atan2(z, x) * 20); p.setX(i, x * k); p.setZ(i, z * k); } pr.computeVertexNormals();
      const cu = S(0.72, 0.5, 1.22, 1, '#f7e3bd', { emis: 0xffc46a, emisI: 0.38, rough: 0.9, geo: pr }); cu.material.side = T3.DoubleSide; [[0.176, 1.22], [0.106, 1.42]].forEach(([r, z]) => S(0.72, 0.5, z, 1, '#c9a24a', { ...ouro, ...sem, geo: aroDeitado(r, 0.006, 5, 28) })); S(0.72, 0.5, 1.3, 0.045, '#fff6d6', { emis: 0xffe2a0, emisI: 1.2, geo: GEO.esferaMed, ...sem }); C(0.72, 0.5, 1.4, 0.022, 0.07, '#c9a24a', ouro);
      tubo(S, [[0.76, 0.54, 1.38], [0.765, 0.545, 1.2], [0.765, 0.545, 1.1]], 0.0035, '#c9a24a', sem, 0.0035, 2); S(0.765, 0.545, 1.09, 0.014, '#e0bd68', { ...ouro, geo: GEO.esferaMed, ...sem });
    },
    tapetePersa({ B, L, D: P }) {   // v2.30: tapete persa pintado à mão: medalhão central, cantoneiras, barra com motivos e franjas
      const tap = B(0.08, 0.08, 0, L - 0.16, P - 0.16, 0.022, '#ffffff', { sombra: false, rough: 1 });
      quadroVivo('tapetePersaTex', 512, 512, c => {
        const W = 512, cen = W / 2, barra = () => { c.fillStyle = '#1f2a4d'; c.fillRect(0, 0, W, 54); c.fillRect(0, W - 54, W, 54); c.fillRect(0, 0, 54, W); c.fillRect(W - 54, 0, 54, W);
          c.fillStyle = '#e0b85a'; for (let i = 27; i < W; i += 34) [[i, 27], [i, W - 27], [27, i], [W - 27, i]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 10, y); c.lineTo(x, y + 10); c.lineTo(x - 10, y); c.fill(); });
          c.strokeStyle = '#e8cf8e'; c.lineWidth = 4; c.strokeRect(8, 8, W - 16, W - 16); c.strokeRect(56, 56, W - 112, W - 112); c.lineWidth = 2; c.strokeRect(64, 64, W - 128, W - 128); };
        c.fillStyle = '#8e1f25'; c.fillRect(0, 0, W, W);
        c.fillStyle = '#b8453b'; for (let x = 92; x < W - 70; x += 40) for (let y = 92; y < W - 70; y += 40) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
        const losango = (r, cor) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = (i % 2 ? r * 0.78 : r) * (i % 4 === 0 ? 1.12 : 1); c.lineTo(cen + Math.cos(a) * rr, cen + Math.sin(a) * rr); } c.fill(); };
        losango(120, '#e8cf8e'); losango(112, '#1f2a4d'); losango(80, '#8e1f25'); losango(52, '#e8cf8e'); losango(42, '#2f6b6b');
        c.fillStyle = '#e8cf8e'; c.beginPath(); c.arc(cen, cen, 14, 0, 7); c.fill();
        [[64, 64], [W - 64, 64], [64, W - 64], [W - 64, W - 64]].forEach(([x, y]) => { c.fillStyle = '#e8cf8e'; c.beginPath(); c.arc(x, y, 64, 0, 7); c.fill(); c.fillStyle = '#1f2a4d'; c.beginPath(); c.arc(x, y, 58, 0, 7); c.fill(); c.fillStyle = '#2f6b6b'; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill(); });
        barra();
      })(tap);
      [0.035, L - 0.08].forEach(u => { for (let j = 0.11; j < P - 0.1; j += 0.06) B(u, j, 0, 0.045, 0.014, 0.008, '#f2e6d0', { sombra: false }); });   // franjas
    },
    poltronaChefe({ B, C, S }) {   // poltrona de veludo verde com tachas douradas e encosto alto
      const tx = texTecido(), vel = '#2f6b4f', vel2 = '#3c7f5f', ouro = { metal: 0.85, rough: 0.3 };
      [[0.2, 0.22], [0.8, 0.22], [0.2, 0.78], [0.8, 0.78]].forEach(([u, v]) => C(u, v, 0, 0.04, 0.12, '#c9a24a', ouro));
      B(0.12, 0.14, 0.12, 0.76, 0.72, 0.24, vel, { map: tx, rough: 0.9 });
      B(0.2, 0.26, 0.36, 0.6, 0.56, 0.1, vel2, { map: tx, rough: 0.9 });                     // assento
      B(0.12, 0.08, 0.12, 0.76, 0.16, 0.95, vel, { map: tx, rough: 0.9 });                   // encosto alto
      [0.08, 0.78].forEach(u => B(u, 0.14, 0.12, 0.16, 0.72, 0.42, vel, { map: tx, rough: 0.9 }));   // braços
      [0.3, 0.5, 0.7].forEach(u => [0.62, 0.8, 0.98].forEach(z => S(u, 0.245, z, 0.016, '#e6c36a', { ...ouro, sombra: false })));
      [0.08, 0.78].forEach(u => { for (let v = 0.2; v < 0.86; v += 0.1) S(u + 0.08, v, 0.545, 0.012, '#e6c36a', { ...ouro, sombra: false }); });
    },
    trofeuEstrela({ B, C }) {   // troféu de ouro: estrela na frente de uma engrenagem
      const ouro = { metal: 0.9, rough: 0.22, emis: 0x6b4a00, emisI: 0.25 };
      B(0.2, 0.2, 0, 0.6, 0.6, 0.06, '#e8b730', ouro);
      B(0.24, 0.24, 0.06, 0.52, 0.52, 0.34, '#6b3f22', { map: texMadeira(), rough: 0.5 });
      B(0.36, 0.755, 0.16, 0.28, 0.012, 0.13, '#f2c14e', ouro);                              // plaquinha
      B(0.22, 0.22, 0.4, 0.56, 0.56, 0.03, '#e8b730', ouro);
      C(0.5, 0.5, 0.43, 0.12, 0.05, '#e8b730', ouro); C(0.5, 0.5, 0.48, 0.045, 0.12, '#f2c14e', ouro);
      C(0.5, 0.46, 0.95, 0.34, 0.09, '#c98f1a', { ...ouro, emisI: 0.15, geo: geoFigura('engrenagem'), deitadoV: true });
      const estrela = C(0.5, 0.6, 0.95, 0.28, 0.12, '#ffe07a', { ...ouro, emis: 0x9a7000, emisI: 0.4, geo: geoFigura('estrela'), deitadoV: true });
      animar.push(() => { estrela.material.emissiveIntensity = 0.4 + Math.sin(t * 2.5) * 0.2; });
    },
    // ---------- v1.74 · Natal (exclusivos de evento) ----------
    arvoreNatal({ B, C, S }) {   // v2.26: galhos em camadas recortadas, com bolas nas pontas e luzes por fora (antes ficavam escondidas nos cones)
      C(0.5, 0.5, 0, 0.17, 0.16, '#b3262e', { rough: 0.5 }); C(0.5, 0.5, 0.13, 0.18, 0.035, '#e6c36a', { metal: 0.7, rough: 0.3 });
      C(0.5, 0.5, 0.16, 0.05, 0.14, '#5b4030', { rough: 0.9 });
      const saias = [[0.25, 0.42, 0.42, 9], [0.52, 0.38, 0.34, 8], [0.77, 0.34, 0.26, 7], [0.99, 0.34, 0.175, 6]], verdes = ['#1f6b3f', '#24784a', '#2b8a55', '#349a61'];
      const cores = ['#e63946', '#ffd54a', '#4cc9f0', '#f8f9fa', '#c77dff'], luzes = [];
      saias.forEach(([z, h, r, n], k) => {
        const topo = k === 3 ? 0 : r * 0.3, raio = (f, a) => (topo + (r - topo) * Math.pow(1 - f, 1.25)) * (1 + 0.11 * (1 - f) * Math.cos(n * a + k)), alt = (f, a) => h * f - 0.035 * (1 - f) * Math.cos(n * a + k);
        S(0.5, 0.5, z, 1, verdes[k], { geo: saiaPinheiro(raio, alt, n * 6), rough: 0.8 });
        for (let i = 0; i < n; i++) {
          const a = (i * Math.PI * 2 - k) / n, d = raio(0, a);   // ponta do galho
          S(0.5 + Math.cos(a) * d * 0.97, 0.5 + Math.sin(a) * d * 0.97, z + alt(0, a) - 0.02, 0.036, cores[(i + k * 2) % 5], { geo: GEO.esferaMed, metal: 0.35, rough: 0.22 });
          const b = a + Math.PI / n, f = i % 2 ? 0.3 : 0.52, q = raio(f, b) + 0.008;
          luzes.push(S(0.5 + Math.cos(b) * q, 0.5 + Math.sin(b) * q, z + alt(f, b) + 0.004, 0.017, '#fff3b0', { geo: GEO.tacha, sombra: false }));
        }
      });
      acender(luzes, 0xffdf80, 1.3);
      C(0.5, 0.5, 1.375, 0.1, 0.035, '#ffd54a', { metal: 0.8, rough: 0.2, emis: 0xb08a00, emisI: 0.8, geo: geoFigura('estrela'), deitadoV: true });
      [[0.7, 0.72, 0.15, 0.13, '#3a86ff', '#ffd54a'], [0.16, 0.74, 0.13, 0.1, '#d62828', '#f8f9fa']].forEach(([u, v, l, h, cor, fita]) => {   // presentes no pé
        B(u, v, 0, l, l, h, cor, { rough: 0.55 }); B(u + l / 2 - 0.012, v - 0.003, 0, 0.024, l + 0.006, h + 0.004, fita, { rough: 0.4 }); B(u - 0.003, v + l / 2 - 0.012, 0, l + 0.006, 0.024, h + 0.004, fita, { rough: 0.4 });
      });
    },
    guirlanda({ B, S }) {   // v2.26: porta de Natal com guirlanda de pinheiro, laço e luzinhas (dos dois lados)
      const branco = '#f4f1ea', op = { rough: 0.6 };
      B(0.06, 0.34, 0, 0.88, 0.32, 0.07, '#8a6a4a', { map: texMadeira(), rough: 0.8 });
      B(0.17, 0.46, 0.07, 0.66, 0.08, 1.3, '#a9252d', { rough: 0.55 });
      [0.11, 0.81].forEach(u => B(u, 0.44, 0.07, 0.08, 0.12, 1.36, branco, op)); B(0.09, 0.43, 1.4, 0.82, 0.14, 0.09, branco, op);
      [0.445, 0.535].forEach(v => { [0.25, 0.52].forEach(u => B(u, v, 0.17, 0.23, 0.02, 0.3, '#8f1c24', op)); });
      [[0.44], [0.56]].forEach(([v]) => S(0.76, v, 0.62, 0.03, '#e6c36a', { metal: 0.85, rough: 0.25 }));
      S(0.5, 0.5, 1.5, 1, '#f7fbff', { geo: GEO.esferaMed, sx: 0.42, sy: 0.09, sz: 0.045, rough: 0.95 });   // neve no batente
      const luzes = [], z0 = 0.96;
      [1, -1].forEach(l => {
        const v = 0.5 + l * 0.085;
        S(0.5, v, z0, 1, '#1f6b3f', { geo: new T3.TorusGeometry(0.2, 0.045, 6, 24), rough: 0.9 });
        for (let i = 0; i < 48; i++) {
          const a = i / 48 * Math.PI * 2, f = i % 3 - 1, r = 0.2 + f * 0.035, t = a + Math.PI / 2 - f * 0.75;
          const g = S(0.5 + Math.cos(a) * r, v + l * (0.022 - Math.abs(f) * 0.012), z0 + Math.sin(a) * r, 1, ['#2b8a55', '#349a61', '#24784a'][i % 3], { geo: GEO.espinho, sx: 0.03, sy: 0.03, sz: 0.13, rough: 0.85 });
          g.rotation.z = t - Math.PI / 2;
        }
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.55; S(0.5 + Math.cos(a) * 0.2, v + l * 0.05, z0 + Math.sin(a) * 0.2, 0.026, i % 3 ? '#e63946' : '#ffd54a', { geo: GEO.esferaLow, rough: 0.3 }); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.9; luzes.push(S(0.5 + Math.cos(a) * (i % 2 ? 0.235 : 0.165), v + l * 0.045, z0 + Math.sin(a) * (i % 2 ? 0.235 : 0.165), 0.014, '#fff3b0', { geo: GEO.tacha, sombra: false })); }
        [-1, 1].forEach(s => {   // laço
          const al = S(0.5 + s * 0.065, v + l * 0.06, z0 - 0.19, 1, '#ffcf4a', { geo: GEO.esferaMed, sx: 0.07, sy: 0.022, sz: 0.045, rough: 0.5 }); al.rotation.z = s * 0.35;
          const pt = B(0.5 + s * 0.045 - 0.018, v + l * 0.055 - 0.006, z0 - 0.35, 0.036, 0.012, 0.15, '#f2b92e', { rough: 0.5 }); pt.rotation.z = s * 0.3;
        });
        S(0.5, v + l * 0.066, z0 - 0.19, 0.028, '#f2b92e', { geo: GEO.esferaLow, rough: 0.5 });
      });
      acender(luzes, 0xffdf80, 1.3);
    },
    // ---------- v2.29 · Grande Inauguração (exclusivos do lançamento) ----------
    placaComeco({ B, C, S }) {   // placa comemorativa inclinada num púlpito de pedra
      const ouro = { metal: 0.8, rough: 0.27 }, pedra = { rough: 0.5 };
      B(0.14, 0.2, 0, 0.72, 0.6, 0.07, '#16213f', pedra); B(0.2, 0.26, 0.07, 0.6, 0.48, 0.05, '#e6c36a', ouro);
      const f = new T3.Shape(); [[-0.72, 0.12], [-0.28, 0.12], [-0.28, 0.98], [-0.72, 0.72]].forEach(([a, b], i) => i ? f.lineTo(a, b) : f.moveTo(a, b)); f.closePath();   // lado do púlpito, mais alto atrás
      const g = new T3.ExtrudeGeometry(f, { depth: 0.52, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); g.rotateY(Math.PI / 2);
      S(0.24, 0, 0, 1, '#1d2b4f', { ...pedra, geo: g });
      const piv = new T3.Group(), pl = B(-0.33, -0.27, 0, 0.66, 0.54, 0.035, '#5b3a29', { map: texMadeira(), rough: 0.5 });
      pl.parent.add(piv); piv.position.set(0.5, 0.872, 0.5); piv.rotation.x = Math.atan2(0.26, 0.44);
      const chapa = B(-0.295, -0.235, 0.035, 0.59, 0.47, 0.014, '#e6c36a', ouro), face = S(0, 0, 0.0505, 1, '#ffffff', { rough: 0.4, metal: 0.35, sombra: false, geo: new T3.PlaneGeometry(0.55, 0.43).rotateX(-Math.PI / 2) });
      quadroVivo('placaComeco', 440, 344, c => {
        c.fillStyle = '#f0ca5e'; c.fillRect(0, 0, 440, 344); c.strokeStyle = '#8a6414'; c.lineWidth = 7; c.strokeRect(16, 16, 408, 312); c.fillStyle = '#4f370a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 38; c.lineTo(220 + Math.cos(a) * r, 74 + Math.sin(a) * r); } c.fill();
        c.font = '800 58px Nunito, sans-serif'; c.fillText('Estive no', 220, 154); c.fillText('começo', 220, 212); c.font = '800 44px Nunito, sans-serif'; c.fillText('2027', 220, 278);
      })(face);
      const cantos = [[-0.27, -0.21], [0.27, -0.21], [-0.27, 0.21], [0.27, 0.21]].map(([a, b]) => S(a, b, 0.052, 0.014, '#8a6414', { ...ouro, geo: GEO.esferaLow, sombra: false }));
      [pl, chapa, face, ...cantos].forEach(m => piv.add(m)); fundir(piv);
      C(0.5, 0.775, 0.42, 0.1, 0.02, '#e6c36a', { ...ouro, deitadoV: true }); C(0.5, 0.79, 0.42, 0.065, 0.014, '#fff1c0', { ...ouro, geo: geoFigura('estrela'), deitadoV: true, sombra: false });
    },
    trofeuInauguracao({ B, C, S }) {   // tesoura dourada de cortar a fita, com laço vermelho no pedestal
      const ouro = { metal: 0.8, rough: 0.24 }, verm = { rough: 0.5 }, mad = { map: texMadeira(), rough: 0.5 };
      B(0.17, 0.17, 0, 0.66, 0.66, 0.08, '#16213f', { rough: 0.5 }); B(0.23, 0.23, 0.08, 0.54, 0.54, 0.5, '#1d2b4f', { rough: 0.5 }); B(0.18, 0.18, 0.58, 0.64, 0.64, 0.05, '#e6c36a', ouro);
      B(0.222, 0.222, 0.3, 0.556, 0.556, 0.11, '#d8323f', verm);   // fita em volta
      [-1, 1].forEach(s => { const l = S(0.5 + s * 0.095, 0.8, 0.375, 1, '#e84350', { ...verm, geo: new T3.TorusGeometry(0.07, 0.03, 8, 20) }); l.scale.set(1.25, 0.72, 0.9); l.rotation.z = s * 0.35;
        tubo(S, [[0.5 + s * 0.015, 0.8, 0.34], [0.5 + s * 0.06, 0.815, 0.25], [0.5 + s * 0.11, 0.8, 0.15]], 0.026, '#d8323f', verm, 0.034); });
      S(0.5, 0.812, 0.355, 0.042, '#c0242f', { ...verm, geo: GEO.esferaMed });
      const topo = 0.63, meio = 1.06;
      [-1, 1].forEach(s => {
        const g = new T3.Group(), f = new T3.Shape(); f.moveTo(-0.034 * s, -0.05); f.lineTo(0.036 * s, -0.05); f.lineTo(0.036 * s, 0.16); f.quadraticCurveTo(0.03 * s, 0.36, -0.03 * s, 0.47); f.closePath();
        const lam = S(0, 0, 0, 1, '#f4f1e6', { metal: 0.85, rough: 0.18, geo: new T3.ExtrudeGeometry(f, { depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }) });
        const cabo = tubo(S, [[0, 0.009, -0.03], [-s * 0.012, 0.009, -0.11], [-s * 0.03, 0.009, -0.185]], 0.026, '#f2c14e', ouro, 0.022), aro = S(-s * 0.055, 0.009, -0.27, 1, '#f2c14e', { ...ouro, geo: new T3.TorusGeometry(0.082, 0.024, 10, 26) }); aro.scale.y = 1.12;
        lam.parent.add(g); [lam, cabo, aro].forEach(m => g.add(m)); g.position.set(0.5, meio, 0.5 + (s > 0 ? 0.004 : -0.024)); g.rotation.z = -s * 0.24; fundir(g);
      });
      C(0.5, 0.5, meio, 0.034, 0.085, '#fff1c0', { ...ouro, deitadoV: true });
      B(0.27, 0.42, topo, 0.46, 0.16, 0.07, '#5b3a29', mad);
      const b = S(0.5, 0.5, meio + 0.55, 0.055, '#fff3b0', { geo: GEO.estrela, emis: 0xfff3b0, emisI: 0.7 }); animar.push(() => { b.material.emissiveIntensity = 0.5 + Math.sin(t * 2.4) * 0.35; b.rotation.y = t * 0.8; });
    },
    // ---------- v2.27 · Virada do Império (exclusivos do Ano-Novo) ----------
    painel2027({ B, S }) {   // letreiro de festa: 2027 em dourado, com lâmpadas nos números
      B(0.08, 0.26, 0, 1.84, 0.48, 0.1, '#1d2b4f', { rough: 0.6 }); B(0.08, 0.26, 0.1, 1.84, 0.48, 0.025, '#e6c36a', { metal: 0.8, rough: 0.3 });
      const ouro = { metal: 0.75, rough: 0.28 }, luzes = [], z0 = 0.2, dois = [[0, 0.66], [0.05, 0.83], [0.17, 0.9], [0.29, 0.83], [0.33, 0.66], [0.25, 0.46], [0.1, 0.24], [0, 0.03]], arco = [];
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; arco.push([0.165 + Math.sin(a) * 0.165, 0.465 + Math.cos(a) * 0.435]); }
      const num = { 2: [dois, [[0, 0.03], [0.17, 0.03], [0.34, 0.03]]], 0: [arco], 7: [[[0, 0.88], [0.17, 0.88], [0.34, 0.88]], [[0.34, 0.88], [0.25, 0.6], [0.16, 0.3], [0.1, 0.03]]] };
      [2, 0, 2, 7].forEach((n, i) => num[n].forEach(tr => {
        const u0 = 0.2 + i * 0.425, pts = tr.map(([u, z]) => [u0 + u, 0.5, z0 + z]);
        tubo(S, pts, 0.052, '#e8b84a', ouro, 0.052, 3 * (pts.length - 1));
        [pts[0], pts[pts.length - 1]].forEach(([u, v, z]) => S(u, v, z, 0.052, '#e8b84a', { ...ouro, geo: GEO.esferaLow }));
        const curva = new T3.CatmullRomCurve3(pts.map(([u, v, z]) => new T3.Vector3(u, z, v))), q = Math.max(3, Math.round(curva.getLength() / 0.115));
        for (let k = 0; k <= q; k++) { const p = curva.getPointAt(k / q); [0.05, -0.05].forEach(d => luzes.push(S(p.x, 0.5 + d, p.y, 0.021, '#fff6d8', { geo: GEO.tacha, sombra: false }))); }
      }));
      acender(luzes, 0xffe9a8, 1.4);
      [[0.13, 0.62, 0.05], [1.87, 0.38, 0.05]].forEach(([u, v, r]) => S(u, v, 0.17, r, '#c77dff', { geo: GEO.esferaMed, rough: 0.3 })); S(1.83, 0.62, 0.165, 0.04, '#4cc9f0', { geo: GEO.esferaMed, rough: 0.3 }); S(0.2, 0.36, 0.16, 0.035, '#e63946', { geo: GEO.esferaMed, rough: 0.3 });
    },
    baldeEspumante({ C, S }) {   // mesinha com toalha, balde de gelo com espumante e taças servidas
      S(0.5, 0.5, 0, 1, '#f7f3ea', { rough: 0.95, geo: toalhaGeo() });
      S(0.5, 0.5, 0.735, 1, '#e6c36a', { geo: aroDeitado(0.335, 0.012, 5, 28), metal: 0.8, rough: 0.3 });
      const prata = { metal: 0.85, rough: 0.22 }, u = 0.42, v = 0.42;
      S(u, v, 0.74, 1, '#cfd6de', { ...prata, geo: new T3.LatheGeometry([[0, 0], [0.1, 0], [0.12, 0.03], [0.155, 0.24], [0.17, 0.25], [0.17, 0.265], [0.14, 0.255], [0.13, 0.2], [0, 0.19]].map(([r, y]) => new T3.Vector2(r, y)), 22) });
      [-1, 1].forEach(s => { const a = S(u + s * 0.165, v, 0.92, 0.2, '#cfd6de', { ...prata, geo: GEO.anelLuz }); a.scale.set(0.16, 0.2, 0.3); });
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 3) * 0.028; S(u + Math.cos(a) * r, v + Math.sin(a) * r, 0.965 + (i % 2) * 0.012, 0.03, '#dff3fb', { geo: GEO.box, sx: 1.3, sy: 1.3, sz: 1.3, rough: 0.15 }).rotation.set(i, i * 2, i * 3); }
      const g = S(u + 0.01, v, 0.86, 1, '#1f5138', { rough: 0.2, metal: 0.2, geo: new T3.LatheGeometry([[0, 0], [0.058, 0], [0.06, 0.2], [0.05, 0.27], [0.024, 0.34], [0.022, 0.4], [0, 0.4]].map(([r, y]) => new T3.Vector2(r, y)), 16) });
      const f = S(u + 0.01, v, 0.86, 1, '#e6c36a', { metal: 0.8, rough: 0.35, geo: new T3.LatheGeometry([[0.03, 0.315], [0.029, 0.34], [0.028, 0.44], [0.036, 0.45], [0.034, 0.485], [0, 0.495]].map(([r, y]) => new T3.Vector2(r, y)), 14) });
      const r = S(u + 0.01, v, 0.86, 1, '#f4ead0', { rough: 0.7, geo: new T3.CylinderGeometry(0.0615, 0.0605, 0.09, 16, 1, true).translate(0, 0.17, 0) });
      [g, f, r].forEach(m => { m.rotation.z = -0.2; m.rotation.x = 0.12; });
      const vinho = [];
      [[0.68, 0.6], [0.55, 0.72]].forEach(([a, b]) => {
        C(a, b, 0.74, 0.042, 0.008, '#e8eef2', { rough: 0.15 }); C(a, b, 0.745, 0.007, 0.11, '#e8eef2', { rough: 0.15 });
        vinho.push(S(a, b, 0.85, 1, '#ffd768', { rough: 0.15, geo: new T3.LatheGeometry([[0, 0], [0.018, 0.01], [0.031, 0.06], [0.032, 0.11], [0, 0.112]].map(([x, y]) => new T3.Vector2(x, y)), 12) }));
        S(a, b, 0.85, 1, '#f4f8fa', { rough: 0.15, geo: new T3.LatheGeometry([[0.0325, 0.1], [0.034, 0.15], [0.03, 0.15], [0.0315, 0.1]].map(([x, y]) => new T3.Vector2(x, y)), 12) });
      });
      acender(vinho, 0xffb52e, 0.35);
    },
    relogioVirada({ B, C, S }) {   // relógio de praça marcando os últimos instantes do ano, com estouro de fogos atrás
      const ouro = { metal: 0.8, rough: 0.28 }, az = { rough: 0.45 }, z0 = 1.02;
      B(0.24, 0.3, 0, 0.52, 0.4, 0.08, '#16213f', az); B(0.29, 0.34, 0.08, 0.42, 0.32, 0.07, '#e6c36a', ouro);
      S(0.5, 0.5, 0.15, 1, '#1d2b4f', { ...az, geo: new T3.LatheGeometry([[0.13, 0], [0.1, 0.05], [0.055, 0.12], [0.048, 0.4], [0.075, 0.5], [0.1, 0.55], [0, 0.55]].map(([r, y]) => new T3.Vector2(r, y)), 18) });
      S(0.5, 0.5, 0.42, 1, '#e6c36a', { geo: aroDeitado(0.056, 0.014, 6, 18), ...ouro });
      C(0.5, 0.5, z0, 0.31, 0.14, '#1d2b4f', { ...az, deitadoV: true });
      const cores = ['#ffd54a', '#ff6b8b', '#4cc9f0', '#c77dff'], pontas = [[], [], [], []];
      [1, -1].forEach(l => {
        S(0.5, 0.5 + l * 0.07, z0, 1, '#e6c36a', { geo: new T3.TorusGeometry(0.3, 0.026, 8, 36), ...ouro });
        C(0.5, 0.5 + l * 0.068, z0, 0.285, 0.012, '#fbf6e8', { rough: 0.6, deitadoV: true });
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, g = i % 3 === 0; const m = B(0.5 + Math.sin(a) * 0.235 - 0.009, 0.5 + l * 0.078 - 0.004, z0 + Math.cos(a) * 0.235 - (g ? 0.03 : 0.016), 0.018, 0.008, g ? 0.06 : 0.032, g ? '#c9922a' : '#1d2b4f', az); m.rotation.z = -a; }
        [[0, 0.13, 0.024], [-0.1, 0.19, 0.017]].forEach(([a, c, e]) => { const k = l * a, m = B(0.5 + Math.sin(k) * c / 2 - e / 2, 0.5 + l * 0.084 - 0.004, z0 + Math.cos(k) * c / 2 - c / 2, e, 0.008, c, '#1d2b4f', az); m.rotation.z = -k; });   // quase meia-noite, dos dois lados
        S(0.5, 0.5 + l * 0.088, z0, 0.024, '#e6c36a', { geo: GEO.esferaLow, ...ouro });
      });
      for (let i = 0; i < 16; i++) {   // fogos em volta do mostrador
        const a = i / 16 * Math.PI * 2 + 0.2; if (Math.cos(a) < -0.55) continue;
        const d = i % 2 ? 0.45 : 0.4, p = r => [0.5 + Math.sin(a) * r, 0.5, z0 + Math.cos(a) * r];
        tubo(S, [p(0.335), p((d + 0.335) / 2), p(d)], 0.009, '#e6c36a', ouro, 0.004, 2);
        const [u, v, z] = p(d + 0.015); pontas[i % 4].push(C(u, v, z, i % 2 ? 0.052 : 0.04, 0.025, cores[i % 4], { geo: geoFigura('estrela'), deitadoV: true, sombra: false }));
      }
      pontas.forEach((l, i) => acender(l, new T3.Color(cores[i]).getHex(), 0.55));
    },
    trenoNoel({ B, C, S }) {   // v2.26: trenó vermelho com lâminas douradas e saco de presentes
      const ouro = { metal: 0.8, rough: 0.3 }, verm = { rough: 0.45 };
      const f = new T3.Shape(); f.moveTo(0.34, 0.26); f.lineTo(1.5, 0.26); f.bezierCurveTo(1.78, 0.28, 1.86, 0.5, 1.8, 0.78); f.bezierCurveTo(1.72, 0.62, 1.6, 0.56, 1.42, 0.54); f.bezierCurveTo(1.1, 0.5, 0.86, 0.52, 0.66, 0.72); f.bezierCurveTo(0.54, 0.86, 0.38, 0.95, 0.18, 0.93); f.bezierCurveTo(0.3, 0.76, 0.24, 0.42, 0.34, 0.26);
      const lado = new T3.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 9 });
      const borda = [[0.18, 0.93], [0.42, 0.9], [0.62, 0.76], [0.84, 0.59], [1.1, 0.525], [1.42, 0.545], [1.66, 0.62], [1.8, 0.78]];
      [0.16, 0.79].forEach(v => {
        S(0, v, 0, 1, '#c2272f', { ...verm, geo: lado });
        tubo(S, borda.map(([u, z]) => [u, v + 0.025, z]), 0.02, '#e6c36a', ouro);
        tubo(S, [[0.1, v + 0.025, 0.05], [0.5, v + 0.025, 0.035], [1.4, v + 0.025, 0.035], [1.75, v + 0.025, 0.07], [1.93, v + 0.025, 0.24], [1.86, v + 0.025, 0.4], [1.76, v + 0.025, 0.34]], 0.024, '#e6c36a', ouro);
        [0.5, 0.95, 1.4].forEach(u => C(u, v + 0.025, 0.04, 0.018, 0.24, '#e6c36a', ouro));
        [0.62, 0.95, 1.28].forEach(u => S(u, v < 0.5 ? v - 0.012 : v + 0.062, 0.4, 0.028, '#ffe08a', { geo: GEO.esferaLow, ...ouro }));
      });
      B(0.32, 0.18, 0.25, 1.24, 0.64, 0.05, '#9c1d25', verm);
      const costas = B(0.24, 0.18, 0.27, 0.05, 0.64, 0.62, '#9c1d25', verm); costas.rotation.z = 0.06;
      const frente = B(1.62, 0.18, 0.3, 0.05, 0.64, 0.34, '#9c1d25', verm); frente.rotation.z = -0.35;
      B(1.02, 0.2, 0.3, 0.42, 0.6, 0.14, '#7a4a2a', { map: texTecido(), rough: 0.9 });   // banco
      S(0.66, 0.5, 0.3, 1, '#8a5a34', { rough: 0.95, map: texTecido(), geo: new T3.LatheGeometry([[0, 0], [0.24, 0.01], [0.3, 0.12], [0.3, 0.3], [0.24, 0.46], [0.19, 0.54], [0.23, 0.62], [0.2, 0.62], [0.16, 0.54], [0, 0.5]].map(([r, y]) => new T3.Vector2(r, y)), 18) });
      S(0.66, 0.5, 0.84, 1, '#e6c36a', { geo: aroDeitado(0.195, 0.014, 5, 20), ...ouro });
      [[0.55, 0.42, 0.8, 0.19, '#3a86ff', '#ffd54a', 0.25], [0.68, 0.5, 0.82, 0.16, '#2b8a55', '#f8f9fa', -0.3], [0.56, 0.56, 0.85, 0.13, '#ffd54a', '#d62828', -0.1]].forEach(([u, v, z, l, cor, fita, g]) => {
        const p = [B(u, v, z, l, l, l, cor, { rough: 0.55 }), B(u + l / 2 - 0.014, v - 0.003, z - 0.002, 0.028, l + 0.006, l + 0.006, fita, { rough: 0.4 }), B(u - 0.003, v + l / 2 - 0.014, z - 0.002, l + 0.006, 0.028, l + 0.006, fita, { rough: 0.4 })];
        p.forEach(m => { m.rotation.y = g; });
      });
    },
    poltronaNoel({ B, C, S }) {   // v2.26: poltrona do Noel, de veludo vermelho com pelúcia branca, cinto e gorro no encosto
      const tx = texTecido(), vel = '#b3202a', vel2 = '#cf3a42', ouro = { metal: 0.85, rough: 0.3 }, pel = { rough: 1 }, t = { map: tx, rough: 0.9 };
      [[0.2, 0.22], [0.8, 0.22], [0.2, 0.8], [0.8, 0.8]].forEach(([u, v]) => C(u, v, 0, 0.045, 0.12, '#c9a24a', ouro));
      B(0.12, 0.14, 0.12, 0.76, 0.72, 0.24, vel, t);
      B(0.21, 0.26, 0.36, 0.58, 0.58, 0.11, vel2, t);
      B(0.12, 0.08, 0.12, 0.76, 0.16, 0.98, vel, t);
      [0.08, 0.77].forEach(u => { B(u, 0.14, 0.12, 0.15, 0.72, 0.42, vel, t); tubo(S, [[u + 0.075, 0.24, 0.565], [u + 0.075, 0.5, 0.57], [u + 0.075, 0.87, 0.565], [u + 0.075, 0.885, 0.4], [u + 0.075, 0.885, 0.17]], 0.052, '#fbfbf7', pel); });
      tubo(S, [[0.12, 0.16, 0.6], [0.115, 0.16, 0.95], [0.2, 0.16, 1.11], [0.5, 0.16, 1.14], [0.8, 0.16, 1.11], [0.885, 0.16, 0.95], [0.88, 0.16, 0.6]], 0.058, '#fbfbf7', pel);
      B(0.17, 0.075, 0.66, 0.66, 0.172, 0.11, '#23262d', { rough: 0.5 });   // cinto com fivela
      [0.243, 0.061].forEach(v => { B(0.42, v, 0.635, 0.16, 0.012, 0.16, '#e6c36a', ouro); B(0.455, v - 0.003, 0.67, 0.09, 0.018, 0.09, '#23262d', { rough: 0.5 }); });
      // gorro pendurado no canto do encosto
      S(0.76, 0.16, 1.17, 1, '#fbfbf7', { geo: aroDeitado(0.115, 0.04, 7, 18), rough: 1 });
      tubo(S, [[0.76, 0.16, 1.16], [0.765, 0.16, 1.32], [0.82, 0.18, 1.43], [0.92, 0.21, 1.4], [0.965, 0.23, 1.29]], 0.112, '#c8232d', t, 0.02, 14);
      S(0.97, 0.235, 1.25, 0.048, '#fbfbf7', { geo: GEO.esferaMed, rough: 1 });
    },
    bonecoNeve({ B, C, S }) {   // boneco de neve com cartola, cachecol e nariz de cenoura
      const neve = { rough: 0.95 };
      S(0.5, 0.5, 0.2, 0.2, '#f4f8fb', neve);
      S(0.5, 0.5, 0.52, 0.15, '#f7fafc', neve);
      S(0.5, 0.5, 0.78, 0.11, '#fbfdff', neve);
      C(0.5, 0.5, 0.63, 0.135, 0.05, '#d62828', { rough: 0.8 });                 // cachecol
      B(0.58, 0.6, 0.5, 0.05, 0.03, 0.14, '#d62828', { rough: 0.8 });
      C(0.5, 0.5, 0.87, 0.13, 0.015, '#1d1f24');                                 // aba da cartola
      C(0.5, 0.5, 0.88, 0.08, 0.14, '#1d1f24');
      C(0.5, 0.5, 0.9, 0.082, 0.03, '#d62828');
      S(0.5, 0.61, 0.78, 0.022, '#ff8c1a', { sy: 2.4 });                          // nariz
      [[0.46, 0.83], [0.54, 0.83]].forEach(([u, z]) => S(u, 0.6, z, 0.014, '#111'));
      [0.46, 0.53, 0.6].forEach(z => S(0.5, 0.645, z, 0.016, '#111'));
      [[0.3, 0.2], [0.7, -0.2]].forEach(([u, r]) => { const b = B(u - 0.1, 0.48, 0.55, 0.2, 0.02, 0.02, '#5b4030'); b.rotation.z = r * 2; });
    },
    pilhaPresentes({ B, S }) {   // v2.49: presentes de quina viva, com tampa, fita e laço de verdade
      const caixas = [[0.12, 0.14, 0, 0.42, 0.38, 0.3, '#d62828', '#ffd54a'], [0.56, 0.18, 0, 0.32, 0.34, 0.24, '#2b8a55', '#f8f9fa'],
        [0.18, 0.56, 0, 0.32, 0.3, 0.22, '#3a86ff', '#ffd54a'], [0.55, 0.56, 0, 0.3, 0.3, 0.34, '#f8f9fa', '#d62828'],
        [0.19, 0.18, 0.3, 0.28, 0.28, 0.2, '#c77dff', '#f8f9fa'], [0.59, 0.6, 0.34, 0.22, 0.22, 0.16, '#ffd54a', '#d62828']];
      caixas.forEach(([u, v, z, lu, lv, h, cor, fita], i) => {
        const cu = u + lu / 2, cv = v + lv / 2, top = z + h, c = { rough: 0.5, quina: 0.008 }, f = { rough: 0.35, sombra: false };
        B(u, v, z, lu, lv, h - 0.05, cor, c); B(u - 0.012, v - 0.012, top - 0.06, lu + 0.024, lv + 0.024, 0.06, cor, c);
        B(cu - 0.024, v - 0.004, z, 0.048, lv + 0.008, h - 0.05, fita, f); B(u - 0.004, cv - 0.024, z, lu + 0.008, 0.048, h - 0.05, fita, f);
        B(cu - 0.024, v - 0.016, top - 0.06, 0.048, lv + 0.032, 0.064, fita, f); B(u - 0.016, cv - 0.024, top - 0.06, lu + 0.032, 0.048, 0.064, fita, f);
        if (i === 0) return;   // tem outro presente em cima
        if (i === 3) return;
        [[-1, 0.4], [1, 0.4], [-1, 2.0], [1, 2.0]].forEach(([s, a]) => { const l = S(cu + Math.cos(a) * s * 0.05, cv + Math.sin(a) * s * 0.05, top + 0.035, 1, fita, { rough: 0.35, geo: new T3.TorusGeometry(0.038, 0.011, 6, 14) }); l.scale.set(1.25, 0.8, 1); l.rotation.y = -a; });
        S(cu, cv, top + 0.025, 0.022, fita, { rough: 0.35 });
      });
    },
    renaLuz({ B, S }) {   // v2.21: rena de jardim com corpo, pescoço e galhada modelados, enfeitada de luzinhas
      S(0.48, 0.5, 0.005, 1, '#eef4f8', { geo: GEO.esferaLow, sx: 0.44, sy: 0.24, sz: 0.045, rough: 0.95 });   // neve
      const cor = '#d9a05c', corpo = [], p = m => { corpo.push(m); return m; }, low = { geo: GEO.esferaMed, rough: 0.5 }, op = { rough: 0.5 };
      p(S(0.42, 0.5, 0.6, 1, cor, { ...low, sx: 0.25, sy: 0.115, sz: 0.13 })); p(S(0.58, 0.5, 0.64, 1, cor, { ...low, sx: 0.13, sy: 0.11, sz: 0.145 })); p(S(0.24, 0.5, 0.61, 1, cor, { ...low, sx: 0.11, sy: 0.11, sz: 0.13 }));
      [[0.25, 0.43, -1], [0.25, 0.57, -1], [0.6, 0.44, 1], [0.6, 0.56, 1]].forEach(([u, v, f]) => p(tubo(S, [[u, v, 0.58], [u + f * 0.015, v, 0.32], [u - 0.005, v, 0.03]], 0.05, cor, op, 0.019)));
      p(tubo(S, [[0.6, 0.5, 0.66], [0.7, 0.5, 0.82], [0.74, 0.5, 0.99]], 0.085, cor, op, 0.055));
      p(S(0.77, 0.5, 1.02, 1, cor, { ...low, sx: 0.095, sy: 0.072, sz: 0.075 })); p(S(0.86, 0.5, 0.99, 1, cor, { ...low, sx: 0.075, sy: 0.045, sz: 0.045 }));
      [-1, 1].forEach(s => {
        const o = p(S(0.7, 0.5 + s * 0.1, 1.05, 1, cor, { geo: GEO.folha, sx: 0.025, sy: 0.07, sz: 0.032 })); o.rotation.x = s * 0.35;
        p(tubo(S, [[0.74, 0.5 + s * 0.035, 1.07], [0.69, 0.5 + s * 0.11, 1.2], [0.72, 0.5 + s * 0.16, 1.36]], 0.015, '#b87b3c', op, 0.008));
        p(tubo(S, [[0.7, 0.5 + s * 0.1, 1.18], [0.78, 0.5 + s * 0.13, 1.23], [0.81, 0.5 + s * 0.14, 1.31]], 0.012, '#b87b3c', op, 0.007));
        p(tubo(S, [[0.695, 0.5 + s * 0.12, 1.23], [0.63, 0.5 + s * 0.15, 1.28], [0.61, 0.5 + s * 0.17, 1.36]], 0.011, '#b87b3c', op, 0.007));
      });
      p(S(0.14, 0.5, 0.67, 1, cor, { ...low, sx: 0.045, sy: 0.035, sz: 0.05 }));
      acender(corpo, 0x7a4a18, 0.35);
      const luzes = [];   // fio de luzinhas enrolado no corpo
      for (let i = 0; i < 26; i++) { const k = i / 25, a = i * 1.9, u = 0.2 + k * 0.44, r = 0.128 + (k > 0.7 ? 0.008 : 0); luzes.push(S(u, 0.5 + Math.cos(a) * r * 0.92, 0.61 + k * 0.03 + Math.sin(a) * r * 1.06, 0.021, i % 3 ? '#fff3c4' : '#ffd27a', { geo: GEO.folha, sombra: false, rough: 0.5 })); }
      acender(luzes, 0xffd27a, 1.1);
      [[-1], [1]].forEach(([s]) => S(0.815, 0.5 + s * 0.062, 1.045, 0.013, '#2a1d14', { geo: GEO.esferaLow, sombra: false }));
      S(0.935, 0.5, 1.0, 0.03, '#ff3b3b', { geo: GEO.esferaMed, emis: 0xff2020, emisI: 1.2 });
      const laco = S(0.68, 0.5, 0.79, 0.4, '#c8322f', { geo: GEO.anelLuz, rough: 0.6 }); laco.rotation.set(Math.PI / 2, 0.55, 0); laco.scale.set(0.4, 0.4, 0.9);   // cachecol vermelho
    },
    // ---------- v1.38 · Pack Variado ----------
    ilhaCozinha({ B, C, S, L, D: P }) {   // v2.25: ilha com tampo em cascata, cooktop, pia, tábua de corte e banquetas com encosto
      const met = { metal: 0.75, rough: 0.25 }, cz = '#c9ced6', tampo = '#f3efe7', corpo = '#3f5560', lat = { metal: 0.8, rough: 0.3 };
      B(0.12, 0.14, 0.06, L - 0.24, 0.5, 0.8, corpo, { rough: 0.55 }); B(0.14, 0.18, 0, L - 0.28, 0.42, 0.07, '#23292f');
      B(0.04, 0.08, 0.86, L - 0.08, 0.68, 0.06, tampo, { rough: 0.22 }); [0.04, L - 0.1].forEach(u => B(u, 0.08, 0, 0.06, 0.68, 0.88, tampo, { rough: 0.22 }));
      for (let i = 0; i < 4; i++) { const w = (L - 0.36) / 4, u = 0.18 + i * w; B(u + 0.015, 0.635, 0.12, w - 0.03, 0.018, 0.68, '#4d6671', { rough: 0.5, arred: false }); B(u + w / 2 - 0.06, 0.655, 0.7, 0.12, 0.015, 0.016, '#c9a24a', { ...lat, arred: false }); }
      B(0.2, 0.2, 0.92, 0.62, 0.44, 0.012, '#1c1f24', { rough: 0.12, metal: 0.3 });
      [[0.36, 0.32, 0.09], [0.66, 0.32, 0.07], [0.36, 0.52, 0.07], [0.66, 0.52, 0.09]].forEach(([u, v, r]) => S(u, v, 0.934, 1, '#c0483a', { geo: aroDeitado(r, 0.004, 3, 20), sombra: false }));
      C(0.36, 0.34, 0.936, 0.1, 0.12, '#e0563f', { rough: 0.35 }); C(0.36, 0.34, 1.056, 0.105, 0.014, '#f0ebe0', { rough: 0.4 }); S(0.36, 0.34, 1.085, 0.018, '#2b2f36'); [0.24, 0.48].forEach(u => B(u - 0.02, 0.32, 1.01, 0.04, 0.045, 0.014, '#2b2f36', { arred: false }));   // panela
      C(0.66, 0.52, 0.936, 0.095, 0.03, '#2b2f36', { metal: 0.3 }); C(0.66, 0.52, 0.95, 0.082, 0.018, '#e9b23c', { rough: 0.7 }); tubo(S, [[0.73, 0.56, 0.96], [0.86, 0.66, 0.985]], 0.012, '#2b2f36', {}, 0.012, 1);   // frigideira
      B(L - 0.78, 0.22, 0.915, 0.4, 0.34, 0.008, cz, met); B(L - 0.75, 0.25, 0.921, 0.34, 0.28, 0.004, '#7f8790', { ...met, arred: false });   // cuba
      tubo(S, [[L - 0.58, 0.17, 0.92], [L - 0.58, 0.17, 1.2], [L - 0.58, 0.24, 1.27], [L - 0.58, 0.32, 1.22], [L - 0.58, 0.33, 1.16]], 0.014, cz, met, 0.012, 14); C(L - 0.58, 0.17, 0.92, 0.03, 0.02, cz, met);
      B(L - 1.08, 0.3, 0.92, 0.24, 0.34, 0.022, '#c99c64', { map: texMadeira() });   // tábua
      [[0.04, 0.12, '#e8574a'], [0.13, 0.08, '#e8574a'], [0.17, 0.2, '#5fae4f']].forEach(([u, v, c]) => S(L - 1.05 + u, 0.32 + v, 0.968, 0.032, c, { rough: 0.4 }));
      [0.55, L - 0.55].forEach(u => {
        const v = P - 0.14; C(u, v, 0, 0.13, 0.018, '#2b2f36', { metal: 0.4 }); C(u, v, 0.018, 0.022, 0.58, cz, met); S(u, v, 0.24, 1, cz, { ...met, geo: aroDeitado(0.09, 0.01, 5, 20) });
        C(u, v, 0.6, 0.145, 0.055, '#e0953f', { rough: 0.7 }); C(u, v, 0.585, 0.135, 0.02, '#8a5a2b');
      });
    },
    mesaRefeitorio({ B, C, S, L, D: P }) {   // v2.57: mesa posta: pratos com comida, copos, jarra, guardanapos e bancos com cantos arredondados
      const mad = { map: texMadeira() }, esc = '#4a3526', br = { rough: 0.3 };
      [0.42, L - 0.5].forEach(u => { [0.62, P - 0.7].forEach(v => B(u, v, 0, 0.08, 0.08, 0.68, esc, mad)); B(u, 0.6, 0.66, 0.08, P - 1.2, 0.06, esc, mad); }); B(0.5, P / 2 - 0.04, 0.2, L - 1, 0.08, 0.07, esc, mad); [0.42, L - 0.5].forEach(u => B(u, 0.7, 0.2, 0.08, P - 1.4, 0.07, esc, mad));
      [0, 1, 2, 3].forEach(i => B(0.2, 0.5 + i * (P - 1) / 4, 0.72, L - 0.4, (P - 1) / 4 - 0.006, 0.05, i % 2 ? '#c4955c' : '#c99c64', { ...mad, quina: 0.014 }));
      [0.22, P - 0.42].forEach(v => { B(0.3, v, 0.42, L - 0.6, 0.2, 0.05, '#a87b4f', { ...mad, quina: 0.02 }); [0.45, L - 0.45].forEach(u => { B(u - 0.03, v + 0.02, 0, 0.06, 0.16, 0.04, esc); B(u - 0.03, v + 0.07, 0.04, 0.06, 0.06, 0.38, esc); }); B(0.46, v + 0.085, 0.3, L - 0.92, 0.03, 0.05, esc); });
      const prato = (u, v, k) => { const z = 0.77, s = v < P / 2 ? 1 : -1; C(u, v, z, 0.115, 0.01, '#fbf8f2', br); S(u, v, z + 0.012, 1, '#fbf8f2', { ...br, geo: aroDeitado(0.108, 0.008, 5, 22) }); S(u - 0.035, v, z + 0.018, 0.05, '#fbf3e0', { geo: GEO.esferaLow, sz: 0.5, rough: 0.95 }); S(u + 0.04, v - 0.03, z + 0.018, 0.038, ['#8a4a2a', '#d98a3a', '#a8402f'][k % 3], { geo: GEO.esferaLow, sz: 0.55, rough: 0.8 }); [[0.03, 0.045], [0.055, 0.025], [0.005, 0.06]].forEach(([a, b]) => S(u + a, v + b, z + 0.02, 0.02, k % 2 ? '#3f9a4b' : '#e8543a', { geo: GEO.tacha })); B(u - 0.155, v - 0.07, z, 0.012, 0.14, 0.006, '#c9ced6', { metal: 0.7, rough: 0.3 }); B(u + 0.145, v - 0.07, z, 0.012, 0.14, 0.006, '#c9ced6', { metal: 0.7, rough: 0.3 }); C(u + 0.13, v + s * 0.14, z, 0.03, 0.09, '#d9eef5', { rough: 0.3 }); C(u + 0.13, v + s * 0.14, z + 0.012, 0.0305, 0.05, k % 2 ? '#ff9f1c' : '#7a3b8f', { rough: 0.3, sombra: false }); C(u + 0.13, v + s * 0.14, z + 0.09, 0.024, 0.001, '#a9c6d2', { rough: 0.3, sombra: false }); };
      [0.7, 1.5, 2.3].forEach((u, i) => { prato(u, 0.67, i); if (i !== 1) prato(u, P - 0.67, i + 1); });
      const jz = 0.77; S(1.12, P / 2, jz, 1, '#cfeaf5', { opac: 0.45, rough: 0.06, depthWrite: false, geo: new T3.LatheGeometry([[0, 0], [0.055, 0], [0.068, 0.05], [0.06, 0.14], [0.045, 0.18], [0.055, 0.215]].map(([r, y]) => new T3.Vector2(r, y)), 20) }); C(1.12, P / 2, jz + 0.006, 0.056, 0.11, '#ffb347', { sombra: false }); S(1.185, P / 2, jz + 0.12, 1, '#cfeaf5', { opac: 0.6, depthWrite: false, geo: new T3.TorusGeometry(0.035, 0.008, 6, 16) });
      B(1.82, P / 2 - 0.05, jz, 0.12, 0.1, 0.02, '#5b4030', mad); B(1.835, P / 2 - 0.02, jz + 0.02, 0.09, 0.04, 0.08, '#fbf8f2', { rough: 0.95 }); [1.4, 1.47].forEach((u, i) => { C(u, P / 2, jz, 0.022, 0.07, '#f4f1ea', br); C(u, P / 2, jz + 0.07, 0.023, 0.014, i ? '#2b2d31' : '#c9ced6', { metal: 0.5 }); });
    },
    cafeBarista({ B, C, S, L }) {   // v2.31: balcão de barista com máquina de dois grupos, manômetros, vaporizador, moedor de cone, jarra de leite e xícaras
      const cromo = { metal: 0.85, rough: 0.2 }, preto = '#1c1f24';
      B(0.05, 0.1, 0, L - 0.1, 0.8, 0.08, '#1d1b19'); B(0.05, 0.1, 0.08, L - 0.1, 0.8, 0.82, '#3a2a1f', { map: texMadeira(), rough: 0.55 });
      B(0.05, 0.895, 0.6, L - 0.1, 0.01, 0.02, '#c9a24a', { metal: 0.7, rough: 0.3, sombra: false });
      B(0.02, 0.07, 0.9, L - 0.04, 0.86, 0.04, '#e3ddd3', { rough: 0.25 });
      B(0.3, 0.22, 0.94, 0.9, 0.44, 0.44, '#d0d4dc', cromo); B(0.3, 0.663, 1.06, 0.9, 0.006, 0.24, '#b8322f', { rough: 0.35, sombra: false });   // corpo e frente vermelha
      B(0.3, 0.22, 1.38, 0.9, 0.44, 0.03, '#9aa1ad', cromo); [0.36, 0.48, 0.6, 0.72].forEach(u => C(u, 0.4, 1.41, 0.03, 0.05, '#f6f3ee', { rough: 0.3 }));   // xícaras aquecendo
      [0.62, 0.98].forEach(u => { C(u, 0.67, 1.06, 0.045, 0.04, '#d0d4dc', { ...cromo, deitadoV: true }); C(u, 0.66, 1.0, 0.05, 0.035, '#d0d4dc', cromo);
        tubo(S, [[u, 0.7, 1.015], [u, 0.8, 1.01], [u, 0.88, 1.0]], 0.014, preto, { rough: 0.4 }); C(u, 0.66, 0.945, 0.032, 0.05, '#f6f3ee', { rough: 0.3 }); });
      B(0.34, 0.6, 0.94, 0.82, 0.12, 0.012, '#7d848f', cromo);                                                          // bandeja de gotas
      [0.74, 0.86].forEach(u => { C(u, 0.665, 1.24, 0.038, 0.008, '#f6f3ee', { deitadoV: true, sombra: false }); B(u - 0.003, 0.674, 1.24, 0.006, 0.002, 0.03, '#c0392b', { sombra: false }); });   // manômetros
      tubo(S, [[0.38, 0.6, 1.2], [0.35, 0.72, 1.12], [0.34, 0.76, 1.0]], 0.008, '#d0d4dc', cromo); tubo(S, [[1.16, 0.6, 1.2], [1.19, 0.72, 1.12], [1.2, 0.76, 1.02]], 0.008, '#d0d4dc', cromo);   // vaporizadores
      vasoTorno(S, [[0, 0], [0.045, 0], [0.05, 0.07], [0.042, 0.11], [0, 0.11]], '#d0d4dc', cromo).position.set(1.28, 0.94, 0.78);   // jarra de leite
      B(1.38, 0.28, 0.94, 0.17, 0.22, 0.32, preto, { rough: 0.4 }); B(1.4, 0.5, 1.04, 0.13, 0.004, 0.08, '#2b2d31', { sombra: false });
      vasoTorno(S, [[0, 0], [0.035, 0], [0.1, 0.17], [0.1, 0.18], [0, 0.18]], '#6b4a2e', { opac: 0.8, rough: 0.2 }).position.set(1.465, 1.26, 0.39);   // cone de grãos
      C(1.465, 0.39, 1.44, 0.1, 0.015, preto);
      B(1.6, 0.25, 0.94, 0.14, 0.14, 0.1, '#2b2d31', { rough: 0.5 });                                                    // batedor de borra
      [[1.68, 0.78], [1.82, 0.78], [1.76, 0.62]].forEach(([u, v]) => { C(u, v, 0.94, 0.06, 0.008, '#f6f3ee', { rough: 0.3 }); C(u, v, 0.948, 0.042, 0.055, '#f6f3ee', { rough: 0.3 }); C(u, v, 0.998, 0.036, 0.004, '#6b3f22', { sombra: false }); });
      vaporXicara(S, 1.76, 0.62, 1.02);
      [[0.1, '#c0392b'], [0.17, '#e0a526'], [0.24, '#7a4a2a']].forEach(([u, k]) => { C(u, 0.3, 0.94, 0.028, 0.2, k, { opac: 0.85, rough: 0.2 }); C(u, 0.3, 1.14, 0.01, 0.06, preto); });   // xaropes
    },
    oliveira({ C, S }) {   // v2.21: tronco torcido que se abre em galhos, copa de folhas soltas e azeitonas
      vasoTorno(S, [[0.24, 0], [0.31, 0.04], [0.355, 0.26], [0.33, 0.44], [0.35, 0.48], [0.36, 0.54], [0.32, 0.55], [0.3, 0.5]], '#b3aca0', { rough: 0.9 });
      C(0.5, 0.5, 0.49, 0.31, 0.02, '#4a3526');
      const casca = '#7d6b55', r = { rough: 0.95 };
      tubo(S, [[0.5, 0.5, 0.5], [0.46, 0.52, 0.72], [0.53, 0.48, 0.95], [0.49, 0.5, 1.2]], 0.065, casca, r, 0.04);
      tubo(S, [[0.51, 0.49, 0.9], [0.6, 0.52, 1.08], [0.7, 0.57, 1.3]], 0.034, casca, r, 0.016);
      tubo(S, [[0.5, 0.49, 0.98], [0.4, 0.45, 1.12], [0.29, 0.42, 1.28]], 0.032, casca, r, 0.015);
      tubo(S, [[0.5, 0.5, 1.12], [0.52, 0.6, 1.25], [0.5, 0.68, 1.36]], 0.026, casca, r, 0.012);
      copaFolhas(S, [[0.5, 0.48, 1.5, 0.25], [0.28, 0.42, 1.34, 0.19], [0.73, 0.56, 1.37, 0.2], [0.5, 0.26, 1.38, 0.17], [0.47, 0.74, 1.4, 0.18]],
        { miolo: '#5f7a48', cores: ['#6f8f50', '#7f9e60', '#5f7f45', '#8fab72'], n: 40, comp: 0.062, larg: 0.024, seed: 11 });
      [[0.66, 0.74, 1.3], [0.36, 0.6, 1.28], [0.78, 0.42, 1.28], [0.55, 0.9, 1.36], [0.2, 0.54, 1.24], [0.62, 0.3, 1.24]].forEach(([u, v, z]) => S(u, v, z, 0.022, '#3f3a52', { geo: GEO.esferaLow, sz: 1.3, rough: 0.35, sombra: false }));
      copaBalanca(S(0.5, 0.5, 0.2, 0.01, '#9a958c', { sombra: false }), 1.2, 1.2, 0.02);
    },
    bancoJardim({ B, S, L }) {   // v2.57: laterais de ferro fundido com voluta e apoio de braço, assento curvo de ripas e encosto inclinado
      const mad = { map: texMadeira(), rough: 0.6 }, fe = { metal: 0.5, rough: 0.45 };
      [0.2, L - 0.2].forEach(u => {
        tubo(S, [[u, 0.8, 0.015], [u, 0.72, 0.2], [u, 0.74, 0.42]], 0.026, '#2f3133', fe, 0.02, 12); tubo(S, [[u, 0.12, 0.015], [u, 0.27, 0.22], [u, 0.24, 0.44], [u, 0.15, 0.9]], 0.026, '#2f3133', fe, 0.018, 20); tubo(S, [[u, 0.26, 0.4], [u, 0.5, 0.385], [u, 0.76, 0.42]], 0.02, '#2f3133', fe, 0.02, 12);
        tubo(S, [[u, 0.2, 0.68], [u, 0.45, 0.72], [u, 0.7, 0.7], [u, 0.79, 0.64], [u, 0.75, 0.58], [u, 0.7, 0.62]], 0.019, '#2f3133', fe, 0.012, 26); tubo(S, [[u, 0.72, 0.42], [u, 0.7, 0.55], [u, 0.74, 0.68]], 0.016, '#2f3133', fe);
        tubo(S, [[u, 0.3, 0.2], [u, 0.42, 0.3], [u, 0.55, 0.24], [u, 0.5, 0.15], [u, 0.43, 0.2]], 0.013, '#2f3133', fe, 0.009, 22); [0.8, 0.12].forEach(v => B(u - 0.035, v - 0.045, 0, 0.07, 0.09, 0.02, '#26282b', fe));
      });
      [[0.26, 0.412], [0.36, 0.404], [0.46, 0.4], [0.56, 0.402], [0.66, 0.41], [0.76, 0.418]].forEach(([v, z], i) => B(0.1, v - 0.041, z, L - 0.2, 0.082, 0.036, i % 2 ? '#b07a45' : '#a5713f', { ...mad, quina: 0.012 }));
      const e = [0.05, 0.16, 0.27, 0.38].map((z, i) => B(0.1, -0.018, z, L - 0.2, 0.036, i === 3 ? 0.11 : 0.085, i % 2 ? '#b07a45' : '#a5713f', { ...mad, quina: 0.012 })); fixo(pivo(e, 0, 0.44, 0.27, -0.2));
      [0.2, L - 0.2].forEach(u => [0.26, 0.76].forEach(v => S(u, v, 0.452, 0.012, '#c9a24a', { geo: GEO.tacha, metal: 0.6, rough: 0.3 })));
    },
    posteJardim({ C, S }) {   // v2.25: poste torneado com globo aceso, gola e ponteira
      const f = { metal: 0.45, rough: 0.45 }, c = '#2c3a3a';
      vasoTorno(S, [[0, 0], [0.18, 0], [0.18, 0.04], [0.14, 0.06], [0.13, 0.12], [0.08, 0.16], [0.055, 0.26], [0.065, 0.29], [0.045, 0.32], [0.036, 0.9], [0.055, 0.93], [0.036, 0.96], [0.032, 1.5], [0.07, 1.56], [0.11, 1.6], [0.11, 1.63], [0, 1.63]], c, f);
      S(0.5, 0.5, 1.79, 0.17, '#fff2c8', { emis: 0xffd98a, emisI: 0.9, rough: 0.2 });
      C(0.5, 0.5, 1.94, 0.075, 0.035, c, { ...f, geo: GEO.cone }); S(0.5, 0.5, 2, 0.025, c, f);
    },
    setupGamer({ B, C, S, L }) {   // v2.30: mesa com LED, três monitores em curva, PC com fans RGB, headset e cadeira gamer de verdade
      const preto = '#17181c', metal = { metal: 0.6, rough: 0.35 }, rgb = (c, i = 0.8) => ({ emis: c, emisI: i, sombra: false });
      [0.12, L - 0.22].forEach(u => { B(u - 0.02, 0.12, 0, 0.14, 0.6, 0.03, '#22242a', metal); B(u + 0.03, 0.39, 0.03, 0.06, 0.08, 0.68, '#22242a', metal); });
      B(0.05, 0.1, 0.71, L - 0.1, 0.66, 0.04, preto, { rough: 0.4 });
      B(0.1, 0.14, 0.75, L - 0.2, 0.58, 0.005, '#24262d', { rough: 1, sombra: false });                                   // mousepad gigante
      B(0.05, 0.758, 0.712, L - 0.1, 0.008, 0.02, '#00e5ff', rgb(0x00e5ff, 1));                                            // LED na borda
      B(L - 0.5, 0.18, 0, 0.22, 0.44, 0.48, '#121317', { rough: 0.3 });                                                    // gabinete embaixo da mesa
      [0.1, 0.24, 0.38].forEach((z, i) => S(L - 0.39, 0.621, z, 1, ['#ff3df2', '#7a5cff', '#00e5ff'][i], { geo: new T3.TorusGeometry(0.05, 0.009, 6, 18), ...rgb([0xff3df2, 0x7a5cff, 0x00e5ff][i]) }));
      const telas = [
        c => { const g = c.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, '#5b2a86'); g.addColorStop(1, '#ff8a5b'); c.fillStyle = g; c.fillRect(0, 0, 160, 90); c.fillStyle = '#2a1640'; c.beginPath(); c.moveTo(0, 90); c.lineTo(0, 60); c.lineTo(40, 38); c.lineTo(75, 62); c.lineTo(110, 34); c.lineTo(160, 64); c.lineTo(160, 90); c.fill(); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(122, 24, 9, 0, 7); c.fill(); c.fillStyle = '#3ee07a'; c.fillRect(6, 6, 46, 6); c.fillStyle = '#fff'; c.fillRect(76, 66, 8, 14); },
        c => { c.fillStyle = '#16151d'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#7a5cff'; c.fillRect(0, 0, 160, 12); ['#ff6b9a', '#3ee07a', '#ffd166', '#5ad1ff', '#ff6b9a', '#c3b7ff'].forEach((k, i) => { c.fillStyle = k; c.fillRect(8, 18 + i * 11, 22, 5); c.fillStyle = '#c9c6d6'; c.fillRect(34, 18 + i * 11, 40 + (i * 37) % 80, 5); }); },
        c => { c.fillStyle = '#101820'; c.fillRect(0, 0, 160, 90); c.strokeStyle = '#1f3a4a'; for (let x = 0; x < 160; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 90); c.stroke(); } [30, 52, 40, 66, 58, 74].forEach((h, i) => { c.fillStyle = i % 2 ? '#00e5ff' : '#3ee07a'; c.fillRect(12 + i * 24, 84 - h, 14, h); }); },
      ];
      [[0.44, 0.3, 0.35, 1], [1.0, 0.22, 0, 0], [1.56, 0.3, -0.35, 2]].forEach(([u, v, rot, k]) => {
        const g = new T3.Group(), a = B(-0.28, -0.02, 0, 0.56, 0.03, 0.33, '#0d0e12', { rough: 0.4 }); a.parent.add(g);
        const tela = B(-0.265, 0.011, 0.015, 0.53, 0.004, 0.3, '#ffffff', rgb(0xffffff, 0.8)); quadroVivo('telaGamer' + k, 160, 90, telas[k])(tela);
        g.add(a); g.add(tela); g.position.set(u, 0.9, v); g.rotation.y = rot;
        C(u, v - 0.03, 0.75, 0.015, 0.16, '#2b2d31', metal);
      });
      B(0.88, 0.14, 0.755, 0.24, 0.12, 0.01, '#2b2d31', metal);                                                           // pé central dos monitores
      B(0.78, 0.5, 0.755, 0.44, 0.15, 0.022, '#1b1c20'); const teclas = B(0.79, 0.51, 0.777, 0.42, 0.13, 0.004, '#ffffff', rgb(0xffffff, 0.45));   // teclado RGB
      quadroVivo('tecladoRGB', 168, 52, c => { const g = c.createLinearGradient(0, 0, 168, 0); ['#ff3df2', '#7a5cff', '#00e5ff', '#3ee07a'].forEach((k, i) => g.addColorStop(i / 3, k)); c.fillStyle = g; c.fillRect(0, 0, 168, 52); c.fillStyle = '#1b1c20'; for (let y = 3; y < 50; y += 10) for (let x = 3; x < 166; x += 10) c.fillRect(x, y, 8, 8); })(teclas);
      S(1.38, 0.57, 0.765, 0.03, '#1b1c20', { sz: 0.5, sy: 1.5 }); S(1.38, 0.555, 0.778, 0.006, '#00e5ff', rgb(0x00e5ff, 1));
      C(0.2, 0.6, 0.755, 0.045, 0.012, '#2b2d31', metal); C(0.2, 0.6, 0.767, 0.008, 0.2, '#2b2d31', metal);              // suporte do headset
      S(0.2, 0.6, 0.94, 1, '#202228', { geo: new T3.TorusGeometry(0.065, 0.012, 6, 16, Math.PI) });
      [-1, 1].forEach(s => S(0.2 + s * 0.065, 0.6, 0.93, 0.038, '#c0392b', { sx: 0.55 }));
      C(0.62, 0.6, 0.755, 0.025, 0.09, '#39d353', { metal: 0.6, rough: 0.3 });                                            // lata de energético
      const cx = 1.0, cv = 0.96;
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; tubo(S, [[cx, cv, 0.07], [cx + Math.cos(a) * 0.2, cv + Math.sin(a) * 0.2, 0.045]], 0.016, '#2b2d31', metal); S(cx + Math.cos(a) * 0.2, cv + Math.sin(a) * 0.2, 0.025, 0.024, '#111'); }
      C(cx, cv, 0.06, 0.028, 0.34, '#666a72', metal);
      B(0.8, 0.79, 0.4, 0.4, 0.34, 0.08, '#c0392b', { map: texTecido(), rough: 0.8 });
      [0.77, 1.19].forEach(u => B(u, 0.79, 0.43, 0.04, 0.34, 0.07, preto, { rough: 0.6 }));
      B(0.81, 1.08, 0.46, 0.38, 0.08, 0.7, '#c0392b', { map: texTecido(), rough: 0.8 });
      [0.78, 1.18].forEach(u => B(u, 1.08, 0.5, 0.04, 0.1, 0.62, preto, { rough: 0.6 }));
      B(0.93, 1.074, 0.62, 0.14, 0.006, 0.36, preto, { sombra: false });                                                    // faixa preta no encosto
      S(1.0, 1.06, 1.08, 0.08, preto, { sx: 1.5, sz: 0.55, sy: 0.45 });                                                    // almofada de cabeça
      [0.79, 1.21].forEach(u => { C(u, 0.95, 0.44, 0.012, 0.15, '#333', metal); B(u - 0.03, 0.85, 0.58, 0.06, 0.2, 0.03, preto); });
    },
    arcade({ B, C, S }) {   // fliperama (v2.23: jogo na tela, faixa lateral, painel com alavanca e botões)
      B(0.15, 0.2, 0, 0.7, 0.58, 0.85, '#3b2a86'); B(0.15, 0.2, 0.8, 0.7, 0.44, 0.88, '#3b2a86');
      B(0.12, 0.18, 1.62, 0.76, 0.64, 0.2, '#e0308b', { emis: 0xe0308b, emisI: 0.35 });      // letreiro
      [0.24, 0.38, 0.52, 0.66].forEach((u, i) => B(u, 0.821, 1.67, 0.1, 0.008, 0.1, i % 2 ? '#1fd6c3' : '#ffd23f', { emis: i % 2 ? 0x1fd6c3 : 0xffd23f, emisI: 0.5, sombra: false }));
      B(0.19, 0.64, 0.99, 0.62, 0.02, 0.6, '#17142b', { sombra: false });                    // moldura e tela
      B(0.23, 0.661, 1.03, 0.54, 0.006, 0.52, '#101a3c', { emis: 0x18306e, emisI: 0.6, sombra: false });
      const px = (u, z, w, h, cor) => B(u, 0.668, z, w, 0.006, h, cor, { emis: new T3.Color(cor).getHex(), emisI: 0.7, sombra: false });
      const naves = []; for (let l = 0; l < 2; l++) for (let c = 0; c < 4; c++) { const u = 0.29 + c * 0.115, z = 1.41 - l * 0.11, cor = l ? '#ff5da8' : '#7ee2a0'; naves.push(px(u, z, 0.07, 0.035, cor), px(u + 0.018, z + 0.035, 0.034, 0.02, cor)); }
      const nave = px(0.46, 1.07, 0.08, 0.03, '#ffd23f'), tiro = px(0.495, 1.16, 0.012, 0.045, '#ffffff');
      const x0 = nave.position.x, y0 = tiro.position.y;
      animar.push(() => { nave.position.x = x0 + Math.sin(t * 0.9) * 0.16; tiro.position.x = nave.position.x; tiro.position.y = y0 + (t * 0.5 % 1) * 0.2; });
      const pn = B(0.13, 0.58, 0.85, 0.74, 0.3, 0.07, '#1d1a33'); pn.rotation.x = 0.16;                                             // painel
      C(0.32, 0.74, 0.88, 0.012, 0.13, '#c9ced6', { metal: 0.8 }); S(0.32, 0.74, 1.02, 0.038, '#ff4d5e', { rough: 0.3 });
      [[0.52, '#ffd23f'], [0.62, '#1fd6c3'], [0.72, '#ff5da8']].forEach(([u, cor], i) => C(u, 0.74 - (i % 2) * 0.05, 0.905, 0.032, 0.03, cor, { rough: 0.3, sombra: false }));
      B(0.36, 0.781, 0.2, 0.28, 0.02, 0.36, '#241a54'); [0.43, 0.54].forEach(u => B(u, 0.803, 0.42, 0.03, 0.008, 0.07, '#ffd23f', { emis: 0xffd23f, emisI: 0.5, sombra: false }));   // moedeiro
      [[0.24, '#1fd6c3'], [0.36, '#ffd23f'], [0.48, '#ff5da8']].forEach(([z, cor]) => B(0.846, 0.24, z, 0.01, 0.48, 0.07, cor, { sombra: false }));   // faixas laterais
    },
    robo({ B, C, S }) {   // v2.35: robô de saia redonda com faixa de luz, tronco torneado, tela no peito, braços com mãos, visor, orelhas e antena
      const branco = '#f4f6f8', cinza = '#c9ced6', esc = '#1d2026', lisa = { rough: 0.28 };
      const torno = (z, pts, cor, op = {}) => S(0.5, 0.5, z, 1, cor, { ...op, geo: new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), 28) });
      torno(0, [[0, 0], [0.28, 0], [0.29, 0.03], [0.27, 0.14], [0.2, 0.24], [0, 0.24]], branco, lisa);   // saia
      S(0.5, 0.5, 0.06, 1, '#3fd8f0', { geo: aroDeitado(0.287, 0.012, 6, 36), emis: 0x3fd8f0, emisI: 0.9, sombra: false });   // faixa de luz
      torno(0.22, [[0, 0], [0.19, 0], [0.21, 0.12], [0.22, 0.3], [0.2, 0.44], [0.13, 0.5], [0, 0.5]], branco, lisa);   // tronco
      B(0.37, 0.7, 0.4, 0.26, 0.04, 0.2, esc);                                                    // moldura da tela, à frente da barriga
      quadroVivo('roboPeito', 128, 96, g => {
        g.fillStyle = '#0f3550'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#5ff0ff'; g.font = '800 30px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Olá!', 64, 40);
        g.strokeStyle = '#5ff0ff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 62, 14, 0.3, Math.PI - 0.3); g.stroke();
      })(B(0.385, 0.741, 0.415, 0.23, 0.004, 0.17, '#ffffff', { emis: 0xffffff, emisI: 0.6, sombra: false }));
      B(0.4, 0.27, 0.48, 0.2, 0.02, 0.16, cinza);                                                 // tampinha nas costas
      for (let k = 0; k < 4; k++) B(0.43, 0.265, 0.51 + k * 0.03, 0.14, 0.005, 0.012, '#8a8f99', { sombra: false });
      C(0.5, 0.5, 0.71, 0.06, 0.1, esc);                                                          // pescoço
      S(0.5, 0.5, 0.97, 0.2, branco, { ...lisa, sx: 1.1, sz: 0.9, geo: GEO.esferaMed });           // cabeça
      S(0.5, 0.55, 0.96, 0.18, esc, { rough: 0.15, sx: 1.05, sz: 0.55, sy: 1.0, geo: GEO.esferaMed });   // visor que acompanha a curva do rosto
      [0.44, 0.56].forEach(u => S(u, 0.716, 0.975, 0.028, '#5ff0ff', { emis: 0x5ff0ff, emisI: 1, sy: 0.4 }));
      B(0.47, 0.71, 0.928, 0.06, 0.004, 0.012, '#5ff0ff', { emis: 0x5ff0ff, emisI: 1, sombra: false });   // sorriso
      [0.28, 0.72].forEach(u => { C(u, 0.5, 0.97, 0.055, 0.05, cinza, { deitadoU: true }); C(u + (u < 0.5 ? -0.02 : 0.02), 0.5, 0.97, 0.03, 0.02, '#3fd8f0', { emis: 0x3fd8f0, emisI: 0.8, deitadoU: true }); });   // orelhas
      C(0.5, 0.5, 1.14, 0.008, 0.12, cinza); S(0.5, 0.5, 1.28, 0.025, '#ff6b5a', { emis: 0xff4a3a, emisI: 0.8 });   // antena
      [0.28, 0.72].forEach(u => S(u, 0.5, 0.64, 0.055, cinza, lisa));                               // ombros
      tubo(S, [[0.27, 0.5, 0.62], [0.24, 0.53, 0.5], [0.25, 0.58, 0.38]], 0.035, branco, lisa); S(0.25, 0.6, 0.35, 0.045, cinza, lisa);   // braço parado
      tubo(S, [[0.73, 0.5, 0.62], [0.81, 0.53, 0.72], [0.83, 0.56, 0.86]], 0.035, branco, lisa); S(0.83, 0.57, 0.9, 0.045, cinza, lisa);   // braço acenando
    },
    adega({ B, C }) {   // adega climatizada (v2.23: prateleiras iluminadas com o fundo das garrafas à mostra)
      B(0.12, 0.15, 0, 0.76, 0.66, 1.75, '#1d1a18', { rough: 0.4 });
      B(0.17, 0.805, 0.1, 0.66, 0.012, 1.42, '#5a3416', { emis: 0xffa34d, emisI: 0.28, sombra: false });
      const cores = ['#6d1a26', '#3f5a2a', '#8a2333', '#2f3d1c'];
      for (let k = 0; k < 6; k++) {
        B(0.17, 0.81, 0.1 + k * 0.236, 0.66, 0.045, 0.022, '#a9713d', { sombra: false });
        [0.265, 0.422, 0.578, 0.735].forEach((u, i) => { if ((k * 3 + i) % 7 === 5) return; C(u, 0.83, 0.198 + k * 0.236, 0.062, 0.05, cores[(k + i * 3) % 4], { deitadoV: true, rough: 0.25, sombra: false }); C(u, 0.857, 0.198 + k * 0.236, 0.028, 0.006, '#e2c48a', { deitadoV: true, sombra: false }); });
      }
      [[0.12, 0.05], [0.83, 0.05]].forEach(([u, w]) => B(u, 0.81, 0.04, w, 0.06, 1.67, '#2b2724', { rough: 0.35 }));
      B(0.12, 0.81, 1.54, 0.76, 0.06, 0.17, '#2b2724', { rough: 0.35 }); B(0.12, 0.81, 0.04, 0.76, 0.06, 0.06, '#2b2724', { rough: 0.35 });
      B(0.4, 0.872, 1.59, 0.2, 0.006, 0.07, '#ffb35c', { emis: 0xffa34d, emisI: 0.7, sombra: false });   // visor da temperatura
      B(0.77, 0.875, 0.6, 0.03, 0.03, 0.5, '#c9ced6', { metal: 0.8, rough: 0.25 });          // puxador
    },
    chesterfield({ C, B, S, L }) {   // v2.25: couro capitonê, braços e encosto enrolados, tachas e almofadas soltas
      const cor = '#6e3322', claro = '#7d3f2b', escuro = '#552618', couro = { rough: 0.42 }, ouro = { metal: 0.85, rough: 0.3, sombra: false };
      [0.16, L - 0.16].forEach(u => [0.2, 0.82].forEach(v => vasoTorno((a, b, z, r, c, o) => S(u, v, z, r, c, o), [[0, 0], [0.025, 0], [0.045, 0.05], [0.035, 0.1], [0, 0.1]], '#2a1a10')));
      B(0.08, 0.12, 0.1, L - 0.16, 0.78, 0.24, escuro, couro);
      const n = 3, w = (L - 0.56) / n;
      for (let i = 0; i < n; i++) B(0.28 + i * w + 0.006, 0.34, 0.34, w - 0.012, 0.57, 0.15, claro, couro);
      B(0.16, 0.1, 0.34, L - 0.32, 0.22, 0.42, cor, couro);
      C(L / 2, 0.19, 0.76, 0.115, L - 0.16, cor, { ...couro, deitadoU: true });   // rolo do encosto
      [0.17, L - 0.17].forEach(u => {
        B(u - 0.1, 0.12, 0.34, 0.2, 0.78, 0.26, cor, couro); C(u, 0.51, 0.62, 0.125, 0.8, cor, { ...couro, deitadoV: true });
        C(u, 0.915, 0.62, 0.1, 0.014, claro, { ...couro, deitadoV: true }); C(u, 0.925, 0.62, 0.022, 0.012, '#c9a24a', { ...ouro, deitadoV: true });   // rosca da frente
        for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9; S(u + Math.cos(a) * 0.108, 0.914, 0.62 + Math.sin(a) * 0.108, 0.009, '#c9a24a', { ...ouro, geo: GEO.tacha }); }
      });
      for (let l = 0; l < 2; l++) for (let u = 0.4 + l * 0.12; u < L - 0.34; u += 0.24) S(u, 0.322, 0.57 + l * 0.12, 0.018, '#4a1e0e', { geo: GEO.tacha, sombra: false });   // botões do capitonê
      for (let u = 0.3; u < L - 0.26; u += 0.12) S(u, 0.902, 0.14, 0.009, '#c9a24a', { ...ouro, geo: GEO.tacha });
    },
    mesaMarmore({ B, C, S, L }) {   // v2.25: tampo oval com veios, bases douradas caneladas, livros, vaso e bandeja
      const ouro = { metal: 0.8, rough: 0.28 }, f = new T3.Shape(), a = 0.36, x = L / 2 - 0.44;
      [0.52, L - 0.52].forEach(u => { C(u, 0.5, 0.02, 0.17, 0.35, '#c9a24a', ouro); C(u, 0.5, 0, 0.19, 0.025, '#a9832f', ouro);
        S(u, 0.5, 0, 1, '#e0bb62', { ...ouro, geo: hastesEmPe(0.172, 0.03, 0.36, 16) }); });
      f.absarc(x, 0, a, -Math.PI / 2, Math.PI / 2); f.absarc(-x, 0, a, Math.PI / 2, Math.PI * 1.5);
      const g = new T3.ExtrudeGeometry(f, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 16 }), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L + 0.5, p.getY(i) + 0.5);
      g.rotateX(Math.PI / 2);
      quadroVivo('marmoreVeios', 512, 256, q => {
        q.fillStyle = '#f6f3ee'; q.fillRect(0, 0, 512, 256); q.lineCap = 'round';
        for (let k = 0; k < 9; k++) { q.strokeStyle = k % 3 ? 'rgba(150,150,160,.35)' : 'rgba(110,112,125,.55)'; q.lineWidth = k % 3 ? 2 : 4; q.beginPath(); let px = k * 70 - 60, py = -10; q.moveTo(px, py); while (py < 270) { px += 16 + Math.sin(k * 3 + py / 22) * 16; py += 24; q.lineTo(px, py); } q.stroke(); }
      })(S(L / 2, 0.5, 0.435, 1, '#ffffff', { geo: g, rough: 0.14 }));
      B(0.42, 0.36, 0.446, 0.32, 0.23, 0.035, '#2d4a63'); B(0.45, 0.38, 0.481, 0.27, 0.2, 0.03, '#e0953f'); C(0.6, 0.47, 0.511, 0.035, 0.03, '#f4efe6', { rough: 0.3 });
      const vaso = (c, z) => S(L - 0.62, 0.5, z, 1, c, { rough: 0.3, geo: new T3.LatheGeometry([[0, 0], [0.05, 0], [0.09, 0.05], [0.085, 0.11], [0.04, 0.16], [0.045, 0.19]].map(([r, y]) => new T3.Vector2(r, y)), 20) }); vaso('#3f8a78', 0.446);
      [[-0.1, 0.02, 0.3], [0.07, -0.06, 0.34], [0.1, 0.07, 0.26], [-0.02, 0.09, 0.22]].forEach(([du, dv, h]) => { tubo(S, [[L - 0.62, 0.5, 0.6], [L - 0.62 + du * 0.6, 0.5 + dv * 0.6, 0.55 + h * 0.7], [L - 0.62 + du, 0.5 + dv, 0.55 + h]], 0.006, '#7a5a3a', {}, 0.004, 4); [0.65, 0.85, 1].forEach(k => S(L - 0.62 + du * k, 0.5 + dv * k, 0.55 + h * k, 0.022, k === 1 ? '#fff6ea' : '#ffd9d0', { geo: GEO.tacha })); });
    },
    fruteira({ C, S }) {   // mesinha com fruteira cheia
      const mad = { map: texMadeira() };
      C(0.5, 0.5, 0, 0.18, 0.03, '#3d2b1e'); C(0.5, 0.5, 0.03, 0.035, 0.62, '#6b4a2e', mad);
      C(0.5, 0.5, 0.65, 0.32, 0.04, '#c99c64', mad);
      C(0.5, 0.5, 0.69, 0.2, 0.08, '#efe3cc', { rough: 0.6 });                           // fruteira
      [[0.42, 0.44, '#d9342b'], [0.58, 0.45, '#f29a1f'], [0.5, 0.58, '#d9342b'], [0.4, 0.58, '#9cc93a'], [0.6, 0.58, '#f29a1f'], [0.5, 0.48, '#9cc93a']]
        .forEach(([u, v, c], i) => S(u, v, 0.8 + (i > 4 ? 0.07 : 0), 0.065, c, { rough: 0.45 }));
      S(0.5, 0.5, 0.92, 0.045, '#f2d04e', { sx: 2.6, rough: 0.5 });                     // banana
    },
    rede({ B, S, L }) {   // rede de descanso num suporte de madeira (v2.24: presa aos postes por cordas)
      const mad = { map: texMadeira(), rough: 0.6 }, cor = '#8a5a34', corda = '#e8dcc0';
      B(0.06, 0.42, 0, L - 0.12, 0.16, 0.08, cor, mad);
      [0.12, L - 0.12].forEach(u => { B(u - 0.05, 0.45, 0.08, 0.1, 0.1, 1.3, cor, mad); B(u - 0.12, 0.3, 0, 0.24, 0.4, 0.06, cor, mad); S(u, 0.5, 1.38, 0.06, cor, mad); });
      const listras = ['#e84a5f', '#f2c14e', '#2ea8e6', '#2fb36d'], n = 28, u0 = 0.42, u1 = L - 0.42, curva = k => 1.08 - Math.sin(Math.PI * k) * 0.42;
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = (i + 1) / n, z0 = curva(k0), z1 = curva(k1);
        const ua = u0 + k0 * (u1 - u0), ub = u0 + k1 * (u1 - u0), comp = Math.hypot(ub - ua, z1 - z0);
        const seg = B((ua + ub) / 2 - comp / 2 - 0.005, 0.22, (z0 + z1) / 2 - 0.015, comp + 0.01, 0.56, 0.03, listras[Math.floor(i / 3) % 4], { map: texTecido(), rough: 0.95, arred: false });
        seg.rotation.z = Math.atan2(z1 - z0, ub - ua);
      }
      [[u0, 0.17], [u1, L - 0.17]].forEach(([u, up]) => {   // travessa, argola e cordas em leque
        tubo(S, [[u, 0.18, 1.085], [u, 0.82, 1.085]], 0.022, cor, mad);
        [0.24, 0.37, 0.5, 0.63, 0.76].forEach(v => tubo(S, [[u, v, 1.085], [(u + up) / 2, 0.5 + (v - 0.5) * 0.55, 1.17], [up, 0.5, 1.27]], 0.007, corda, {}, 0.007, 4));
        S(up, 0.5, 1.27, 0.03, '#9aa1ad', { metal: 0.7, rough: 0.3 });
      });
      S(u0 + 0.2, 0.5, 0.93, 0.1, '#f6f3ee', { sz: 1.7, sy: 0.6, rough: 0.9 });           // travesseiro
    },
    pebolim({ B, C, L }) {   // mesa de pebolim com os dois times
      const mad = { map: texMadeira(), rough: 0.5 };
      [[0.15, 0.2], [L - 0.25, 0.2], [0.15, 0.7], [L - 0.25, 0.7]].forEach(([u, v]) => B(u, v, 0, 0.1, 0.1, 0.62, '#3d2b1e', mad));
      B(0.1, 0.15, 0.62, L - 0.2, 0.7, 0.28, '#1f5fa8', { rough: 0.45 });                // caixa
      B(0.16, 0.21, 0.86, L - 0.32, 0.58, 0.02, '#3fa34d', { rough: 0.9, sombra: false });   // campo
      B(L / 2 - 0.005, 0.21, 0.882, 0.01, 0.58, 0.003, '#ffffff', { sombra: false });
      const n = 8, timeA = [0, 1, 3, 5];
      for (let i = 0; i < n; i++) {
        const u = 0.28 + i * (L - 0.56) / (n - 1), cor = timeA.includes(i) ? '#e84a5f' : '#f2c14e';
        C(u, 0.5, 0.97, 0.012, 1.0, '#c3cad1', { deitadoV: true, metal: 0.8, rough: 0.25 });
        C(u, 1.02, 0.97, 0.03, 0.08, '#2b2d31', { deitadoV: true });                    // pegador
        const bonecos = i === 0 || i === n - 1 ? 1 : i % 2 ? 3 : 2;
        for (let k = 0; k < bonecos; k++) B(u - 0.025, 0.5 + (k - (bonecos - 1) / 2) * 0.18 - 0.025, 0.86, 0.05, 0.05, 0.14, cor, { rough: 0.5 });
      }
      C(L / 2 + 0.12, 0.42, 0.88, 0.03, 0.03, '#ffffff');                                 // bolinha
    },
    dardos({ B, C, S }) {   // v2.57: armário de dardos aberto, com alvo numerado, quadro de pontos nas portas e dardos com aletas
      const mad = { map: texMadeira(), rough: 0.5 };
      C(0.5, 0.42, 0, 0.27, 0.035, '#3d2b1e', mad); C(0.5, 0.42, 0.035, 0.2, 0.025, '#4a3526', mad); B(0.455, 0.375, 0.05, 0.09, 0.09, 0.98, '#4a3526', mad);
      B(0.2, 0.36, 1.03, 0.6, 0.06, 0.68, '#5b4030', mad); B(0.17, 0.34, 1.0, 0.66, 0.1, 0.035, '#3d2b1e', mad); B(0.17, 0.34, 1.71, 0.66, 0.12, 0.04, '#3d2b1e', mad); B(0.225, 0.42, 1.06, 0.55, 0.012, 0.62, '#2c5a44', { rough: 0.95 });
      C(0.5, 0.445, 1.37, 0.262, 0.03, '#16171b', { deitadoV: true, rough: 0.8 });
      quadroVivo('alvoDardos', 256, 256, g => {
        g.translate(128, 128); const setor = (r, a, c) => { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a, a + Math.PI / 10); g.fillStyle = c; g.fill(); };
        g.fillStyle = '#16171b'; g.beginPath(); g.arc(0, 0, 128, 0, 7); g.fill();
        for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10 - Math.PI / 20; [[98, 1], [91, 0], [60, 1], [53, 0]].forEach(([r, anel]) => setor(r, a, anel ? (i % 2 ? '#c9302f' : '#2f8f43') : (i % 2 ? '#1d1d1f' : '#f0e2bd'))); }
        g.fillStyle = '#2f8f43'; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.fillStyle = '#c9302f'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill();
        g.fillStyle = '#f7f4ee'; g.font = '800 19px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, i) => { const a = i * Math.PI / 10 - Math.PI / 2; g.fillText(n, Math.cos(a) * 113, Math.sin(a) * 113); });
      })(S(0.5, 0.4615, 1.37, 1, '#ffffff', { rough: 0.85, sombra: false, geo: new T3.CircleGeometry(0.255, 40) }));
      [-1, 1].forEach(s => {   // portas abertas com lousa e placar
        const porta = [B(0, -0.02, 0, 0.25, 0.03, 0.62, '#5b4030', mad), B(0.025, 0.01, 0.025, 0.2, 0.006, 0.57, '#26302b', { rough: 0.95, sombra: false }), ...[0, 1, 2, 3].map(i => B(0.045, 0.017, 0.47 - i * 0.11, 0.06 + (i * 37 % 5) * 0.012, 0.002, 0.018, '#f2efe6', { sombra: false })), ...[0, 1, 2].map(i => B(0.15, 0.017, 0.47 - i * 0.11, 0.045, 0.002, 0.018, '#ffd166', { sombra: false }))];
        if (s < 0) porta.forEach(m => { m.position.x = -m.position.x; });
        fixo(pivo(porta, 0.5 + s * 0.3, 1.06, 0.42, 0, s * -0.62));
      });
      [[0.47, 1.39, '#2ea8e6'], [0.545, 1.45, '#ffd166'], [0.56, 1.29, '#e84a5f']].forEach(([u, z, c], i) => { const w = 0.463; tubo(S, [[u, w, z], [u + 0.012, w + 0.05, z + 0.006]], 0.007, '#c9a24a', { metal: 0.7, rough: 0.3 }); tubo(S, [[u + 0.012, w + 0.05, z + 0.006], [u + 0.022, w + 0.1, z + 0.012]], 0.004, '#26282c'); [0, Math.PI / 2].forEach(r => { const a = B(-0.022, -0.022, -0.002, 0.044, 0.044, 0.004, c, { sombra: false }); const p = pivo([a], u + 0.024, z + 0.013, w + 0.11, 0, 0); p.rotation.z = r + 0.4 + i; fixo(p); }); });
    },
    esteira({ B, C, S, L }) {   // v2.35: esteira com capô do motor, lona com roletes, apoios, colunas inclinadas, painel aceso e corrimãos curvos
      const esc = '#2b2d31', cinza = '#4a4f57', met = { metal: 0.6, rough: 0.3 }, cor = '#e8572f', borr = '#15171b';
      B(0.08, 0.24, 0.04, L - 0.5, 0.52, 0.12, esc, { rough: 0.5 });                             // chassi
      [0.28, 0.66].forEach(v => B(0.12, v, 0, 0.08, 0.06, 0.05, borr));                          // pés de borracha
      B(0.12, 0.3, 0.16, L - 0.62, 0.4, 0.02, borr, { rough: 0.95 });                             // lona
      for (let u = 0.2; u < L - 0.55; u += 0.09) B(u, 0.3, 0.181, 0.012, 0.4, 0.002, '#24272c', { sombra: false });
      C(0.12, 0.5, 0.17, 0.035, 0.4, '#9aa1ad', { ...met, deitadoV: true });                     // rolete de trás
      [0.24, 0.7].forEach(v => B(0.08, v, 0.16, L - 0.56, 0.06, 0.025, '#9aa1ad', met));        // apoios dos pés
      B(L - 0.5, 0.24, 0.04, 0.34, 0.52, 0.2, cinza, { rough: 0.4 });                             // capô do motor
      C(L - 0.5, 0.5, 0.14, 0.1, 0.52, cinza, { rough: 0.4, deitadoV: true });
      [0.234, 0.757].forEach(v => B(L - 0.5, v, 0.15, 0.32, 0.009, 0.03, cor, { sombra: false }));
      [0.3, 0.7].forEach(v => C(L - 0.13, v, 0.04, 0.04, 0.03, borr, { deitadoV: true }));     // rodinhas para arrastar
      [0.27, 0.73].forEach(v => {
        tubo(S, [[L - 0.3, v, 0.2], [L - 0.27, v, 0.7], [L - 0.24, v, 1.16]], 0.03, '#9aa1ad', met);   // colunas
        tubo(S, [[L - 0.3, v, 1.12], [L - 0.55, v + (v < 0.5 ? -0.07 : 0.07), 1.06], [L - 0.85, v + (v < 0.5 ? -0.07 : 0.07), 0.98]], 0.022, '#9aa1ad', met);   // corrimão
        tubo(S, [[L - 0.62, v + (v < 0.5 ? -0.07 : 0.07), 1.045], [L - 0.84, v + (v < 0.5 ? -0.07 : 0.07), 0.985]], 0.03, borr, { rough: 0.8 });   // pega de borracha
      });
      B(L - 0.42, 0.2, 1.12, 0.26, 0.6, 0.16, esc, { rough: 0.4 });                               // painel
      B(L - 0.425, 0.32, 1.15, 0.005, 0.36, 0.1, '#2ea8e6', { emis: 0x2ea8e6, emisI: 0.7, sombra: false });
      ['#e8572f', '#ffd166', '#2fb36d'].forEach((c, i) => B(L - 0.38, 0.3 + i * 0.07, 1.28, 0.05, 0.04, 0.012, c, { sombra: false }));
      C(L - 0.3, 0.74, 1.24, 0.04, 0.05, cinza);                                                   // porta-garrafa
      C(L - 0.3, 0.74, 1.27, 0.03, 0.16, '#2ea8e6', { opac: 0.7, rough: 0.2 });
      B(L - 0.44, 0.19, 1.28, 0.3, 0.62, 0.02, cor, { sombra: false });                          // tampo colorido do painel
    },
    bicicleta({ B, C, S }) {   // bicicleta ergométrica (v2.24: quadro tubular, volante, pedais e guidão)
      const esc = '#2b2d31', cz = '#c3cad1', met = { metal: 0.6, rough: 0.3 }, vm = '#e0362f', pin = { rough: 0.35, metal: 0.2 };
      [0.14, 0.84].forEach(u => { tubo(S, [[u, 0.26, 0.045], [u, 0.74, 0.045]], 0.03, esc, {}, 0.03, 1); [0.26, 0.74].forEach(v => S(u, v, 0.04, 0.04, '#15171b')); });
      tubo(S, [[0.14, 0.5, 0.05], [0.4, 0.5, 0.12], [0.84, 0.5, 0.05]], 0.03, vm, pin);
      C(0.68, 0.5, 0.36, 0.2, 0.05, esc, { deitadoV: true, metal: 0.4, rough: 0.35 }); C(0.68, 0.5, 0.36, 0.165, 0.056, cz, { ...met, deitadoV: true }); C(0.68, 0.5, 0.36, 0.135, 0.06, vm, { ...pin, deitadoV: true }); C(0.68, 0.5, 0.36, 0.035, 0.09, cz, { ...met, deitadoV: true });   // volante
      [0.44, 0.56].forEach(v => tubo(S, [[0.84, v, 0.06], [0.68, v, 0.36], [0.6, 0.5, 0.72]], 0.018, vm, pin));                       // garfo
      tubo(S, [[0.42, 0.5, 0.32], [0.6, 0.5, 0.7]], 0.032, vm, pin, 0.028, 1); tubo(S, [[0.4, 0.5, 0.12], [0.42, 0.5, 0.32]], 0.03, vm, pin, 0.03, 1);
      tubo(S, [[0.42, 0.5, 0.3], [0.32, 0.5, 0.62]], 0.03, vm, pin, 0.026, 1); tubo(S, [[0.33, 0.5, 0.58], [0.29, 0.5, 0.8]], 0.018, cz, met, 0.018, 1);   // canote
      S(0.27, 0.5, 0.82, 1, '#15171b', { rough: 0.8 }).scale.set(0.12, 0.04, 0.085); S(0.37, 0.5, 0.822, 1, '#15171b', { rough: 0.8 }).scale.set(0.085, 0.03, 0.035);   // selim
      C(0.42, 0.5, 0.32, 0.075, 0.09, esc, { deitadoV: true });
      [[1, 0.13, -0.09], [-1, -0.13, 0.09]].forEach(([s, du, dz]) => { tubo(S, [[0.42, 0.5 + s * 0.06, 0.32], [0.42 + du, 0.5 + s * 0.075, 0.32 + dz]], 0.014, cz, met, 0.014, 1); B(0.42 + du - 0.045, 0.5 + s * 0.12 - 0.04, 0.31 + dz, 0.09, 0.08, 0.025, '#15171b'); });   // pedais
      tubo(S, [[0.6, 0.5, 0.68], [0.64, 0.5, 1.0]], 0.024, cz, met, 0.022, 1);
      tubo(S, [[0.48, 0.3, 1.08], [0.6, 0.3, 1.05], [0.65, 0.4, 1.01], [0.65, 0.6, 1.01], [0.6, 0.7, 1.05], [0.48, 0.7, 1.08]], 0.018, esc);   // guidão
      [0.3, 0.7].forEach(v => tubo(S, [[0.47, v, 1.082], [0.57, v, 1.058]], 0.024, vm, { rough: 0.8 }, 0.024, 1));
      B(0.64, 0.41, 1.03, 0.03, 0.18, 0.13, '#15171b').rotation.z = -0.4; B(0.634, 0.425, 1.05, 0.004, 0.15, 0.1, '#2fd37a', { emis: 0x2fd37a, emisI: 0.8, sombra: false }).rotation.z = -0.4;   // painel virado para quem pedala
    },
    caixa({ B, C, S }) {   // v2.58: balcão ripado com caixa registradora de teclas, visor do cliente, cupom saindo, maquininha e pote de gorjetas
      const mad = { map: texMadeira(), rough: 0.5 }, sem = { sombra: false }, pr = { rough: 0.45 };
      B(0.1, 0.16, 0, 0.8, 0.68, 0.08, '#1f2f3a', pr); B(0.05, 0.1, 0.08, 0.9, 0.78, 0.86, '#2f4858', pr); for (let i = 0; i < 9; i++) B(0.07 + i * 0.0965, 0.875, 0.11, 0.07, 0.022, 0.79, '#c99c64', { map: texMadeiraEmPe(), rough: 0.5, arred: false });
      B(0.02, 0.07, 0.94, 0.96, 0.86, 0.05, '#ebe6dc', { rough: 0.3 }); B(0.05, 0.878, 0.915, 0.9, 0.012, 0.014, '#d8b45e', { metal: 0.5, rough: 0.35, ...sem });
      B(0.16, 0.24, 0.99, 0.54, 0.46, 0.11, '#4a505b', pr); B(0.18, 0.7, 1.0, 0.5, 0.012, 0.085, '#5a616d', { ...pr, ...sem }); C(0.43, 0.712, 1.055, 0.012, 0.01, '#d8dde4', { deitadoV: true, metal: 0.6, ...sem });            // gaveta
      perfilU(S, [[0.27, 1.1], [0.68, 1.1], [0.68, 1.13], [0.46, 1.23], [0.42, 1.36], [0.3, 1.36]], 0.19, 0.48, '#33383f', pr, 0.012);
      const t0 = pivo([B(-0.2, -0.1, 0, 0.28, 0.2, 0.006, '#22262c', sem), ...Array.from({ length: 20 }, (_, i) => B(-0.19 + (i % 5) * 0.053, -0.09 + Math.floor(i / 5) * 0.047, 0.006, 0.043, 0.037, 0.014, i === 19 ? '#2fb36d' : i === 14 ? '#e84a5f' : i % 5 === 4 ? '#7fb6d9' : '#f3f1ea', sem)), B(0.095, -0.1, 0, 0.1, 0.09, 0.012, '#ffd166', sem)], 0.43, 1.196, 0.578, 0.43); fixo(t0);
      { const v = B(0.225, 0.436, 1.255, 0.41, 0.006, 0.075, '#ffffff', { emis: 0xffffff, emisI: 0.8, arred: false, ...sem }); v.rotation.x = -0.3; quadroVivo('caixaVisor', 256, 48, c => { c.fillStyle = '#0c1f1a'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#5dffb0'; c.font = '700 36px Nunito, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('US$ 24,90', 244, 26); })(v); }
      B(0.52, 0.29, 1.36, 0.11, 0.004, 0.13, '#ffffff', sem); [0.4, 0.43, 0.455].forEach((z, i) => B(0.535, 0.295, 1 + z, 0.08 - i * 0.02, 0.001, 0.008, '#8a93a3', sem));                                                        // cupom
      C(0.28, 0.33, 1.36, 0.012, 0.16, '#7d848f', { metal: 0.4 }); B(0.2, 0.31, 1.5, 0.17, 0.04, 0.075, '#33383f', pr); B(0.21, 0.306, 1.512, 0.15, 0.004, 0.05, '#46e0a0', { emis: 0x2fd08a, emisI: 0.6, ...sem });              // visor do cliente (de costas)
      { const m = B(-0.055, 0, 0, 0.11, 0.2, 0.035, '#2b2f36', { rough: 0.4 }), p = [m, B(-0.043, 0.02, 0.0355, 0.086, 0.06, 0.002, '#8ff0c0', { emis: 0x2fb36d, emisI: 0.5, ...sem }), ...Array.from({ length: 9 }, (_, i) => B(-0.041 + (i % 3) * 0.03, 0.095 + Math.floor(i / 3) * 0.03, 0.036, 0.022, 0.02, 0.005, i === 6 ? '#e84a5f' : i === 8 ? '#2fb36d' : '#dfe3e9', sem))]; fixo(pivo(p, 0.83, 1.0, 0.6, 0.12, -0.2)); }
      C(0.84, 0.29, 0.99, 0.062, 0.13, '#dff1f7', { opac: 0.4, rough: 0.08 }); C(0.84, 0.29, 0.995, 0.055, 0.045, '#e0b545', { metal: 0.4, rough: 0.4, ...sem }); { const n = B(-0.045, -0.002, 0, 0.09, 0.004, 0.1, '#8fc79a', sem); n.rotation.z = 0.3; fixo(pivo([n], 0.84, 1.04, 0.29, 0.2, 0.5)); } C(0.84, 0.29, 1.115, 0.066, 0.016, '#d9573b', pr);
    },
    arara({ B, C, S, L }) {   // v2.49: arara com roupas de verdade (camisas, vestido, calça, casaco) em cabides
      const met = { metal: 0.7, rough: 0.3 }, tec = { map: texTecido(), rough: 0.95 };
      [0.12, L - 0.12].forEach(u => { tubo(S, [[u, 0.24, 0.07], [u, 0.76, 0.07]], 0.022, '#c3cad1', met, 0.022, 1); [0.27, 0.73].forEach(v => S(u, v, 0.03, 0.03, '#2b2f36', { geo: GEO.esferaLow })); C(u, 0.5, 0.07, 0.02, 1.52, '#c3cad1', met); });
      C(L / 2, 0.5, 1.58, 0.02, L - 0.2, '#c3cad1', { deitadoU: true, ...met }); [0.38, 0.62].forEach(v => C(L / 2, v, 0.13, 0.012, L - 0.24, '#c3cad1', { deitadoU: true, ...met }));
      const pecas = [['camisa', '#2ea8e6', 0.72], ['camisa', '#f6f3ee', 0.76], ['vestido', '#e84a5f', 0.98], ['casaco', '#2b2d42', 0.92], ['camisa', '#f2c14e', 0.72], ['vestido', '#7b61ff', 0.95], ['calca', '#4d6a8f', 0.86], ['camisa', '#f472b6', 0.74]];
      pecas.forEach(([tipo, c, h], i) => {
        const u = 0.3 + i * (L - 0.6) / 7;
        const g = roupaGeo(tipo, 0.52, h, 0.04); g.rotateY(Math.PI / 2 + (i % 3 - 1) * 0.1); S(u, 0.5, 1.475, 1, c, { ...tec, geo: g });
        tubo(S, [[u, 0.5, 1.47], [u, 0.5, 1.56], [u, 0.52, 1.605], [u, 0.49, 1.61]], 0.006, '#c3cad1', met, 0.006, 6);
        if (tipo !== 'calca') tubo(S, [[u, 0.4, 1.45], [u, 0.5, 1.49], [u, 0.6, 1.45]], 0.011, '#a8703f', {}, 0.011, 4);
      });
      [[0.3, '#c98f5a'], [0.62, '#e84a5f'], [L - 0.4, '#2b2f36']].forEach(([u, c]) => [0, 0.09].forEach(d => { S(u + d, 0.5, 0.17, 0.04, c, { sx: 0.9, sz: 0.8, sy: 2.3, rough: 0.5, geo: GEO.esferaLow }); }));   // sapatos na prateleira de baixo
    },
    fogao({ B, C, S, L }) {   // v2.58: fogão industrial com grelhas de ferro, dois fornos com visor, puxadores roliços, frontão com prateleira e panelas com cabo e tampa
      const inox = { metal: 0.6, rough: 0.3 }, ferro = { metal: 0.3, rough: 0.6 }, sem = { sombra: false };
      [[0.1, 0.16], [L - 0.18, 0.16], [0.1, 0.76], [L - 0.18, 0.76]].forEach(([u, v]) => C(u + 0.04, v + 0.04, 0, 0.035, 0.12, '#8d949f', inox));
      B(0.05, 0.1, 0.1, L - 0.1, 0.78, 0.76, '#c3cad1', inox); B(0.05, 0.86, 0.7, L - 0.1, 0.04, 0.15, '#d3d9df', inox);
      [[0.1, L / 2 - 0.13], [L / 2 + 0.03, L / 2 - 0.13]].forEach(([u, w]) => { B(u, 0.875, 0.14, w, 0.025, 0.53, '#b2bac3', inox); B(u + 0.09, 0.9, 0.22, w - 0.18, 0.004, 0.26, '#2a2e35', { rough: 0.15, ...sem }); B(u + 0.115, 0.9035, 0.245, w - 0.23, 0.001, 0.21, '#54391f', { emis: 0xff9a3c, emisI: 0.35, ...sem }); [0.31, 0.38].forEach(z => B(u + 0.115, 0.9045, z, w - 0.23, 0.001, 0.006, '#8d949f', sem));
        tubo(S, [[u + 0.07, 0.9, 0.585], [u + 0.08, 0.945, 0.59], [u + w - 0.08, 0.945, 0.59], [u + w - 0.07, 0.9, 0.585]], 0.015, '#e3e7ec', inox, 0.015, 10); });
      for (let i = 0; i < 7; i++) { const u = 0.2 + i * (L - 0.4) / 6; C(u, 0.905, 0.775, 0.036, 0.012, '#8d949f', { deitadoV: true, ...inox, ...sem }); C(u, 0.918, 0.775, 0.029, 0.03, '#23262b', { deitadoV: true, rough: 0.5 }); B(u - 0.004, 0.933, 0.778, 0.008, 0.003, 0.024, i === 3 ? '#ff5a3c' : '#f3f1ea', sem); }
      B(0.04, 0.09, 0.86, L - 0.08, 0.8, 0.025, '#2f343c', { rough: 0.5 }); B(0.05, 0.09, 0.885, L - 0.1, 0.03, 0.32, '#c9d0d7', inox); B(0.05, 0.09, 1.205, L - 0.1, 0.16, 0.022, '#dbe0e6', inox); [[0.3, '#c0503a'], [0.42, '#e0b545'], [0.54, '#5f8f4f']].forEach(([u, c]) => { C(u, 0.17, 1.227, 0.035, 0.09, '#f3ece0', sem); C(u, 0.17, 1.317, 0.037, 0.022, c, sem); });
      const chamas = [];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const u = 0.38 + c * (L - 0.76) / 2, v = 0.32 + r * 0.38; C(u, v, 0.885, 0.09, 0.014, '#8d949f', { ...inox, ...sem }); C(u, v, 0.899, 0.05, 0.014, '#1b1d21', sem);
        if ((r + c) % 2 === 0) chamas.push(S(u, v, 0.912, 1, '#2e7bff', { emis: 0x2e7bff, emisI: 1, ...sem, geo: aroDeitado(0.07, 0.009, 5, 18) }));
        const q = 0.165; [[u - q, v - q, 2 * q, 0.016], [u - q, v + q - 0.016, 2 * q, 0.016]].forEach(([a, b, w, d]) => B(a, b, 0.915, w, d, 0.02, '#17191d', ferro)); [u - q, u + q - 0.016].forEach(a => B(a, v - q, 0.915, 0.016, 2 * q, 0.02, '#17191d', ferro)); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([x, y]) => B(u + (x < 0 ? -q : x > 0 ? 0.045 : -0.007), v + (y < 0 ? -q : y > 0 ? 0.045 : -0.007), 0.917, x ? q - 0.045 : 0.014, y ? q - 0.045 : 0.014, 0.018, '#17191d', ferro));
      }
      const panela = (u, v, r, h, cor, op, tampa) => { S(u, v, 0.937, 1, cor, { ...op, geo: new T3.LatheGeometry([[0.001, 0], [r * 0.93, 0], [r, 0.018], [r, h - 0.01], [r + 0.009, h], [r - 0.005, h], [r - 0.01, h - 0.025], [0.001, h - 0.028]].map(p => new T3.Vector2(...p)), 26) }); if (tampa) { S(u, v, 0.937 + h, 1, cor, { ...op, geo: new T3.LatheGeometry([[r + 0.004, 0], [r * 0.8, 0.02], [r * 0.3, 0.034], [0.001, 0.036]].reverse().map(p => new T3.Vector2(...p)), 26) }); S(u, v, 0.937 + h + 0.046, 0.018, '#2b2d31', { geo: GEO.esferaMed }); }
        [-1, 1].forEach(s => tubo(S, [[u + s * r, v - 0.035, 0.937 + h * 0.75], [u + s * (r + 0.04), v - 0.02, 0.937 + h * 0.77], [u + s * (r + 0.04), v + 0.02, 0.937 + h * 0.77], [u + s * r, v + 0.035, 0.937 + h * 0.75]], 0.008, '#2b2d31', {}, 0.008, 8)); };
      panela(0.38, 0.33, 0.145, 0.24, '#d9dde3', inox, true); panela(L / 2, 0.7, 0.125, 0.13, '#d9573b', { rough: 0.35 }, false); C(L / 2, 0.7, 1.04, 0.114, 0.006, '#e8b04a', sem); vaporXicara(S, L / 2, 0.7, 1.08);
      { const u = L - 0.38, v = 0.32; S(u, v, 0.937, 1, '#2b2d31', { ...ferro, geo: new T3.LatheGeometry([[0.001, 0], [0.12, 0], [0.155, 0.045], [0.149, 0.046], [0.115, 0.012], [0.001, 0.01]].map(p => new T3.Vector2(...p)), 24) }); tubo(S, [[u + 0.05, v + 0.14, 0.975], [u + 0.08, v + 0.24, 1.0], [u + 0.11, v + 0.35, 1.01]], 0.013, '#17191d', {}, 0.017, 6); C(u, v, 0.948, 0.07, 0.008, '#fbf7ea', sem); S(u + 0.01, v, 0.957, 0.026, '#f5b52e', { sz: 0.5, geo: GEO.esferaMed, ...sem }); }   // frigideira com ovo
      const seed = Math.random() * 6; animar.push(() => chamas.forEach((b, i) => { b.material.emissiveIntensity = 0.8 + Math.sin(t * 9 + i * 2 + seed) * 0.25; }));
    },
    maca({ B, C, S, L }) {   // v2.57: maca elétrica: base com pistão, colchão em três partes, apoio de rosto, toalhas, pedras quentes e carrinho com lupa
      const met = { metal: 0.65, rough: 0.28 }, est = { map: texTecido(), rough: 0.85, quina: 0.04 };
      B(0.28, 0.32, 0.03, 0.88, 0.36, 0.07, '#f4f1ec', { rough: 0.35, quina: 0.03 }); [0.34, 1.02].forEach(u => [0.35, 0.6].forEach(v => C(u + 0.03, v + 0.02, 0, 0.03, 0.04, '#2b2d31', { rough: 0.8 })));
      [0.5, 0.92].forEach(u => { C(u, 0.5, 0.1, 0.075, 0.24, '#f4f1ec', { rough: 0.35 }); C(u, 0.5, 0.34, 0.048, 0.22, '#c3cad1', met); }); B(0.2, 0.28, 0.55, 1.12, 0.44, 0.05, '#c3cad1', met);
      B(0.09, 0.2, 0.6, 0.38, 0.6, 0.14, '#f3e3dc', est); B(0.49, 0.2, 0.6, 0.5, 0.6, 0.14, '#f3e3dc', est); B(1.01, 0.2, 0.6, 0.42, 0.6, 0.14, '#f3e3dc', est); B(0.1, 0.197, 0.655, 1.32, 0.606, 0.012, '#d98aa0', { sombra: false, rough: 0.7 });
      const ap = S(0.24, 0.5, 0.775, 1, '#ffffff', { rough: 0.95, geo: aroDeitado(0.115, 0.045, 10, 26) }); ap.scale.set(0.85, 1, 1.25);   // apoio de rosto
      B(0.62, 0.193, 0.735, 0.62, 0.614, 0.022, '#f4b6c2', { map: texTecido(), rough: 0.95 }); [0.185, 0.803].forEach(v => B(0.62, v, 0.56, 0.62, 0.012, 0.19, '#f4b6c2', { map: texTecido(), rough: 0.95 })); [0.66, 1.18].forEach(u => { B(u, 0.193, 0.7575, 0.022, 0.614, 0.002, '#ffffff', { sombra: false }); B(u, 0.8155, 0.565, 0.022, 0.002, 0.185, '#ffffff', { sombra: false }); });
      [[0.76, 0.5, 0.045], [0.88, 0.5, 0.04], [0.99, 0.5, 0.034], [1.08, 0.5, 0.028]].forEach(([u, v, r]) => S(u, v, 0.765, r, '#3b3f47', { geo: GEO.esferaMed, sz: 0.5, sy: 0.85, rough: 0.3 }));
      const cu = L - 0.24, cv = 0.5; [[-0.13, -0.19], [0.13, -0.19], [-0.13, 0.19], [0.13, 0.19]].forEach(([a, b]) => { C(cu + a, cv + b, 0.05, 0.013, 0.83, '#c9a24a', met); S(cu + a, cv + b, 0.028, 0.028, '#2b2d31', { geo: GEO.esferaLow }); });   // carrinho
      [0.22, 0.52, 0.86].forEach(z => B(cu - 0.15, cv - 0.21, z, 0.3, 0.42, 0.022, '#fbf7f2', { rough: 0.35 })); B(cu - 0.13, cv - 0.19, 0.54, 0.26, 0.38, 0.14, '#f3d3d9', { rough: 0.5 }); C(cu, cv + 0.197, 0.61, 0.012, 0.02, '#c9a24a', { ...met, deitadoV: true });
      [0, 1].forEach(i => { const t0 = C(cu - 0.06 + i * 0.12, cv, 0.3, 0.055, 0.34, i ? '#ffffff' : '#f4b6c2', { deitadoV: true, rough: 0.95 }); t0.receiveShadow = true; C(cu - 0.06 + i * 0.12, cv + 0.171, 0.3, 0.025, 0.004, '#d9c3bd', { deitadoV: true, sombra: false }); });
      C(cu - 0.07, cv - 0.02, 0.882, 0.04, 0.05, '#ffffff', { rough: 0.3 }); C(cu - 0.07, cv - 0.02, 0.932, 0.042, 0.016, '#c9a24a', met); C(cu + 0.06, cv + 0.02, 0.882, 0.026, 0.1, '#f472b6', { rough: 0.35 }); C(cu + 0.06, cv + 0.02, 0.982, 0.012, 0.035, '#ffffff'); C(cu - 0.02, cv + 0.13, 0.882, 0.03, 0.06, '#bfe3d0', { rough: 0.3 });
      tubo(S, [[cu + 0.11, cv - 0.17, 0.88], [cu + 0.12, cv - 0.17, 1.2], [cu + 0.02, cv - 0.12, 1.42], [cu - 0.12, cv - 0.04, 1.38]], 0.012, '#fbf7f2', { rough: 0.35 }, 0.012, 20); const lp = S(cu - 0.2, cv + 0.01, 1.34, 1, '#fbf7f2', { rough: 0.35, geo: aroDeitado(0.085, 0.02, 8, 26) }), lz = C(cu - 0.2, cv + 0.01, 1.33, 0.076, 0.012, '#fff6e0', { emis: 0xfff0c8, emisI: 0.55, sombra: false }); lp.rotation.z = lz.rotation.z = 0.2;
    },
    vitrine({ B, C, S, L }) {   // v2.57: vitrine refrigerada: vidro curvo na frente, duas prateleiras iluminadas, bolos confeitados, tortas, copinhos e etiquetas de preço
      const vidro = { opac: 0.2, rough: 0.04, depthWrite: false, sombra: false }, inox = { metal: 0.7, rough: 0.28 }, F = L - 0.1;
      B(0.08, 0.16, 0, L - 0.16, 0.66, 0.08, '#2b2d31', { rough: 0.6 }); B(0.05, 0.12, 0.08, F, 0.74, 0.56, '#efe6d3', { rough: 0.45, quina: 0.02 }); for (let i = 0; i < 11; i++) B(0.08 + i * (L - 0.16) / 11, 0.862, 0.12, (L - 0.16) / 11 - 0.018, 0.014, 0.48, '#c99c64', { map: texMadeira() });
      B(0.04, 0.11, 0.64, L - 0.08, 0.78, 0.035, '#c3cad1', inox); B(0.05, 0.12, 0.675, F, 0.035, 0.63, '#f7f1e4', { rough: 0.5 }); B(0.05, 0.12, 1.3, F, 0.42, 0.045, '#c3cad1', { ...inox, quina: 0.015 }); B(0.12, 0.44, 1.29, L - 0.24, 0.05, 0.012, '#fff6e0', { emis: 0xfff0c8, emisI: 0.9, sombra: false });
      B(0.08, 0.16, 0.675, L - 0.16, 0.7, 0.012, '#fff6e0', { emis: 0xfff0c8, emisI: 0.35, sombra: false }); B(0.08, 0.16, 0.985, L - 0.16, 0.42, 0.014, '#e8f6fa', { opac: 0.45, rough: 0.05, depthWrite: false }); [0.09, L / 2, L - 0.09].forEach(u => B(u - 0.008, 0.16, 0.96, 0.016, 0.36, 0.025, '#c3cad1', inox));
      const arco = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; arco.push([0.54 + Math.sin(a) * 0.34, 0.98 + Math.cos(a) * 0.35]); } arco.push([0.88, 0.68]); const dentro = arco.map(([v, z]) => [v - 0.012, z - 0.006]).reverse(); perfilU(S, [...arco, ...dentro], 0.055, F - 0.01, '#cfe8f0', vidro, 0);
      [0.05, L - 0.062].forEach(u => { perfilU(S, [[0.15, 0.68], [0.15, 1.31], ...arco], u, 0.012, '#cfe8f0', vidro, 0); tubo(S, arco.map(([v, z]) => [u + 0.006, v, z]), 0.01, '#c3cad1', inox, 0.01, 30); }); B(0.05, 0.868, 0.675, F, 0.02, 0.02, '#c3cad1', inox);
      const bolo = (u, v, z, r, h, base, cob, topo) => { C(u, v, z, r * 1.25, 0.01, '#ffffff', { rough: 0.3 }); C(u, v, z + 0.01, r, h, base, { rough: 0.8 }); C(u, v, z + 0.01 + h * 0.45, r * 1.005, h * 0.14, '#fff3e0', { rough: 0.8, sombra: false }); C(u, v, z + 0.01 + h, r * 1.03, 0.018, cob, { rough: 0.45 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; S(u + Math.cos(a) * r * 0.98, v + Math.sin(a) * r * 0.98, z + h - 0.006 - (i % 3) * 0.012, 0.017, cob, { geo: GEO.esferaLow, sz: 1.5, rough: 0.45, sombra: false }); S(u + Math.cos(a) * r * 0.72, v + Math.sin(a) * r * 0.72, z + h + 0.036, 0.017, topo, { geo: GEO.tacha, sombra: false }); } };
      bolo(0.36, 0.36, 0.999, 0.115, 0.11, '#7a4a2a', '#4a2a1a', '#d9342b'); bolo(0.8, 0.36, 0.999, 0.115, 0.11, '#f0d9a8', '#f4b6c2', '#ffffff'); bolo(1.24, 0.36, 0.999, 0.115, 0.1, '#e8b85a', '#fff3e0', '#3f9a4b');
      [0, 1, 2].forEach(i => { C(1.58 + (i % 2) * 0.12, 0.26 + i * 0.1, 0.999, 0.036, 0.09, ['#7a4a2a', '#f4b6c2', '#f2d04e'][i], { geo: GEO.xicara, rough: 0.5 }); S(1.58 + (i % 2) * 0.12, 0.26 + i * 0.1, 1.095, 0.032, '#fff8ec', { geo: GEO.esferaLow, rough: 0.6 }); });
      C(0.34, 0.56, 0.69, 0.15, 0.012, '#ffffff', { rough: 0.3 }); C(0.34, 0.56, 0.702, 0.135, 0.045, '#d99a4e', { rough: 0.8 }); C(0.34, 0.56, 0.747, 0.12, 0.008, '#c0392b', { rough: 0.3, sombra: false }); for (let i = -2; i <= 2; i++) [0, 1].forEach(k => { const h = Math.sqrt(0.0144 - (i * 0.045) ** 2), m = B(-h, -0.007, 0, h * 2, 0.014, 0.008, '#e0aa5e', { sombra: false }), g = pivo([m], 0.34 + (k ? i * 0.045 : 0), 0.754, 0.56 + (k ? 0 : i * 0.045), 0, k ? Math.PI / 2 : 0); fixo(g); });   // torta trançada
      B(0.6, 0.42, 0.69, 0.42, 0.34, 0.012, '#3a3f47', { rough: 0.4 }); for (let i = 0; i < 12; i++) S(0.66 + (i % 4) * 0.1, 0.49 + Math.floor(i / 4) * 0.1, 0.728, 0.038, ['#d99a4e', '#f472b6', '#7a4a2a', '#fff3e0'][(i * 3 + Math.floor(i / 4)) % 4], { geo: GEO.esferaLow, sz: 0.75, rough: 0.6 });
      B(1.12, 0.42, 0.69, 0.7, 0.34, 0.012, '#c99c64', { map: texMadeira() }); for (let i = 0; i < 6; i++) { const u = 1.2 + (i % 3) * 0.24, v = 0.5 + Math.floor(i / 3) * 0.17; if (i % 2) { [-1, 0, 1].forEach(k => S(u + k * 0.045, v + Math.abs(k) * 0.014, 0.73, 0.04 - Math.abs(k) * 0.011, k ? '#c9853c' : '#dda050', { geo: GEO.esferaLow, sz: 0.8, rough: 0.7 })); } else { S(u, v, 0.725, 1, '#e8a0b8', { rough: 0.5, geo: aroDeitado(0.042, 0.023, 8, 18) }); } }
      [[0.27, '#d9342b'], [0.76, '#2ea8e6'], [1.4, '#2fb36d']].forEach(([u, c]) => { B(u, 0.79, 0.69, 0.12, 0.008, 0.062, '#ffffff', { rough: 0.6 }); B(u + 0.012, 0.7985, 0.726, 0.06, 0.001, 0.012, c, { sombra: false }); B(u + 0.012, 0.7985, 0.704, 0.09, 0.001, 0.01, '#4a4f5a', { sombra: false }); });
    },
    biombo({ B, S, L }) {   // v2.57: três folhas com treliça de madeira, tela pintada de bambu, dobradiças e ponteiras
      const mad = { map: texMadeira(), rough: 0.6 }, a = 0.42, larg = (L - 0.1) / 3 / Math.cos(a), passo = (L - 0.1) / 3, h = larg / 2;
      const pinta = k => quadroVivo('bambu' + k, 200, 460, g => {
        const d = g.createLinearGradient(0, 0, 0, 460); d.addColorStop(0, '#f8efdc'); d.addColorStop(1, '#eadbbd'); g.fillStyle = d; g.fillRect(0, 0, 200, 460); if (k === 1) { g.fillStyle = '#e58b6a'; g.beginPath(); g.arc(118, 104, 46, 0, 7); g.fill(); } g.fillStyle = 'rgba(120,150,140,.25)'; g.beginPath(); g.moveTo(0, 380); g.quadraticCurveTo(60, 320 + k * 14, 110, 372); g.quadraticCurveTo(160, 330, 200, 366); g.lineTo(200, 460); g.lineTo(0, 460); g.fill();
        [[44 + k * 18, 11, '#5f8f5a'], [132 - k * 14, 8, '#7aa66a'], [172 - k * 40, 6, '#94b884']].forEach(([x, w, c], n) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; for (let y = 460; y > 20 + n * 60; y -= 62) { g.beginPath(); g.moveTo(x + (460 - y) * 0.03, y); g.lineTo(x + (460 - y + 58) * 0.03, y - 58); g.stroke(); } g.fillStyle = c; for (let i = 0; i < 6; i++) { const y = 70 + n * 50 + i * 52, s = (i + n) % 2 ? 1 : -1, bx = x + (460 - y) * 0.03; for (let q = 0; q < 3; q++) { g.save(); g.translate(bx, y); g.rotate(s * (0.5 + q * 0.42)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 9, 17, 0, 42); g.quadraticCurveTo(-s * 5, 17, 0, 0); g.fill(); g.restore(); } } });
      });
      [0, 1, 2].forEach(i => {
        const uc = 0.05 + (i + 0.5) * passo, giro = i % 2 ? a : -a, p = [], q = (...x) => p.push(B(...x)), t = '#6b4a2e';
        [-h, h - 0.05].forEach(u => q(u, -0.025, 0.02, 0.05, 0.05, 1.78, t, mad)); [[0.1, 0.06], [0.52, 0.04], [1.72, 0.06]].forEach(([z, e]) => q(-h + 0.05, -0.022, z, larg - 0.1, 0.044, e, t, mad));
        q(-h + 0.05, -0.012, 0.16, larg - 0.1, 0.024, 0.36, '#8a6238', mad); q(-h + 0.09, -0.018, 0.2, larg - 0.18, 0.036, 0.28, '#7a5430', mad); [-h, h - 0.05].forEach(u => q(u - 0.004, -0.029, 0, 0.058, 0.058, 0.04, '#c9a24a', { metal: 0.65, rough: 0.3 }));
        [-1, 0, 1].forEach(k => q(k * larg * 0.22 - 0.006, -0.017, 1.42, 0.012, 0.034, 0.3, t, { ...mad, sombra: false })); [1.42, 1.56].forEach(z => q(-h + 0.05, -0.017, z, larg - 0.1, 0.034, 0.014, t, { ...mad, sombra: false }));
        const tela = [0, Math.PI].map(r => { const m = S(0, 0, 1.14, 1, '#ffffff', { rough: 0.95, sombra: r === 0, geo: new T3.PlaneGeometry(larg - 0.1, 1.16) }); m.position.z = r ? -0.004 : 0.004; m.rotation.y = r; pinta(i)(m); return m; }); fixo(pivo([...p, ...tela], uc, 0, 0.5, 0, giro));
      });
      [1, 2].forEach(i => [0.45, 1.5].forEach(z => S(0.05 + i * passo, 0.5 + (i % 2 ? 1 : -1) * Math.sin(a) * h, z, 1, '#c9a24a', { metal: 0.65, rough: 0.3, geo: new T3.CylinderGeometry(0.018, 0.018, 0.09, 10) })));
    },
    escultura({ B, S }) {   // v2.21: nó contínuo de metal dourado num pedestal com placa
      B(0.2, 0.2, 0, 0.6, 0.6, 0.06, '#d9d4c7', { rough: 0.4 });
      B(0.24, 0.24, 0.06, 0.52, 0.52, 0.74, '#f1eee8', { rough: 0.35 });
      B(0.2, 0.2, 0.8, 0.6, 0.6, 0.05, '#d9d4c7', { rough: 0.4 });
      B(0.38, 0.755, 0.5, 0.24, 0.012, 0.12, '#c9a24a', { metal: 0.5, rough: 0.35, sombra: false });   // placa
      B(0.36, 0.36, 0.85, 0.28, 0.28, 0.07, '#2b2d31', { rough: 0.3 });
      S(0.5, 0.5, 1.3, 1, '#e6b43c', { geo: GEO.noEscultura, metal: 0.55, rough: 0.25 });
    },
    vitrola({ B, C }) {   // vitrola num móvel retrô, com discos guardados embaixo
      const mad = { map: texMadeira(), rough: 0.45 }, cor = '#8a5a34';
      [[0.2, 0.26], [0.8, 0.26], [0.2, 0.74], [0.8, 0.74]].forEach(([u, v]) => C(u, v, 0, 0.025, 0.3, '#3d2b1e'));
      B(0.12, 0.18, 0.3, 0.76, 0.64, 0.04, cor, mad); B(0.12, 0.18, 0.76, 0.76, 0.64, 0.04, cor, mad);   // fundo e tampo
      [0.12, 0.84].forEach(u => B(u, 0.18, 0.3, 0.04, 0.64, 0.5, cor, mad));            // laterais
      B(0.12, 0.18, 0.3, 0.76, 0.03, 0.5, cor, mad);                                       // costas
      for (let i = 0; i < 9; i++) B(0.2 + i * 0.065, 0.24, 0.34, 0.035, 0.52, 0.38, ['#2b2d31', '#d9342b', '#2b5fa8', '#f2c14e', '#7b61ff'][i % 5]);   // discos
      B(0.18, 0.24, 0.8, 0.64, 0.52, 0.08, '#2b2d31', { rough: 0.4 });                    // toca-discos
      C(0.45, 0.5, 0.88, 0.2, 0.015, '#4b4f57', { metal: 0.6 });
      C(0.45, 0.5, 0.895, 0.18, 0.01, '#15171b', { rough: 0.2 });                         // disco
      C(0.45, 0.5, 0.905, 0.055, 0.008, '#e84a5f');
      B(0.7, 0.3, 0.9, 0.03, 0.32, 0.03, '#c3cad1', { metal: 0.8 });                       // braço da agulha
      C(0.71, 0.3, 0.88, 0.04, 0.04, '#c3cad1', { metal: 0.8 });
    },
    piano({ B, C, S }) {   // piano de cauda (v2.24: corpo com a curva de verdade e tampa presa no lado reto)
      const laca = { rough: 0.12, metal: 0.1 }, preto = '#141518', ouro = { metal: 0.8, rough: 0.3 };
      const cauda = f => { const p = new T3.Shape(), x = u => 0.9 + (u - 0.9) * f, y = v => 0.8 + (v - 0.8) * f; p.moveTo(x(0.2), y(1.5)); p.lineTo(x(1.6), y(1.5)); p.lineTo(x(1.6), y(0.3)); p.bezierCurveTo(x(1.6), y(0.06), x(1.2), y(0.04), x(1.04), y(0.24)); p.bezierCurveTo(x(0.86), y(0.5), x(0.86), y(0.8), x(0.55), y(0.88)); p.bezierCurveTo(x(0.3), y(0.94), x(0.2), y(1.06), x(0.2), y(1.2)); p.closePath(); return p; };
      const placaG = (f, h) => { const g = new T3.ExtrudeGeometry(cauda(f), { depth: h, bevelEnabled: false, curveSegments: 12 }); g.rotateX(Math.PI / 2); g.translate(0, h, 0); return g; };
      S(0, 0, 0.62, 1, preto, { ...laca, geo: placaG(1, 0.3) });
      S(0, 0, 0.915, 1, '#d9a94a', { ...ouro, geo: placaG(0.88, 0.012) });                    // chapa dourada das cordas
      for (let i = 0; i < 9; i++) tubo(S, [[0.42 + i * 0.12, 1.32, 0.934], [Math.min(1.42, 1.0 + i * 0.055), 0.95 - i * 0.07, 0.934]], 0.004, '#f7edc8', { sombra: false }, 0.004, 1);
      [[0.32, 1.36], [1.48, 1.36], [1.32, 0.35]].forEach(([u, v]) => { C(u, v, 0.05, 0.045, 0.57, preto, laca); S(u, v, 0.035, 0.035, '#c9a24a', ouro); });
      [0.86, 0.93, 1.0].forEach(u => B(u, 1.34, 0.1, 0.03, 0.12, 0.02, '#c9a24a', ouro)); C(0.945, 1.32, 0.1, 0.02, 0.52, preto, laca);   // pedais
      B(0.2, 1.5, 0.62, 1.4, 0.24, 0.12, preto, laca);                                      // teclado (caixa)
      [0.2, 1.54].forEach(u => B(u, 1.48, 0.74, 0.06, 0.26, 0.14, preto, laca));
      B(0.27, 1.53, 0.74, 1.26, 0.18, 0.025, '#f8f6f0', { rough: 0.3 });
      for (let i = 0; i < 17; i++) if (i % 7 !== 2 && i % 7 !== 6) B(0.32 + i * 0.07, 1.53, 0.765, 0.035, 0.1, 0.03, preto, { sombra: false });
      B(0.5, 1.4, 0.92, 0.8, 0.03, 0.24, preto, laca);                                      // estante da partitura
      B(0.68, 1.432, 0.95, 0.42, 0.008, 0.18, '#f8f6f0', { sombra: false });
      for (let i = 0; i < 4; i++) [0.71, 0.91].forEach(u => B(u, 1.441, 0.985 + i * 0.035, 0.16, 0.003, 0.006, '#3b3f47', { sombra: false }));
      const gt = placaG(1, 0.03); gt.translate(-1.6, 0, 0);
      S(1.6, 0, 0.925, 1, preto, { ...laca, geo: gt }).rotation.z = -0.62;                      // tampa
      tubo(S, [[0.98, 0.62, 0.92], [0.98, 0.62, 0.925 + 0.62 * Math.tan(0.62)]], 0.012, '#c9a24a', ouro, 0.012, 1);   // vareta
      [0.55, 1.1].forEach(u => [1.8, 1.93].forEach(v => B(u, v, 0, 0.05, 0.05, 0.42, preto, laca)));
      B(0.53, 1.78, 0.42, 0.64, 0.22, 0.08, '#7a1f2b', { map: texTecido() });                // banqueta
    },
    sofaL({ B, C, L, D }) {   // sofá de canto em L com almofadas
      const o = { map: texTecido(), rough: 0.95 }, cor = '#5b7fa8', claro = '#7d9cc2';
      [[0.14, 0.14], [L - 0.2, 0.14], [0.14, D - 0.2], [0.94, 0.94]].forEach(([u, v]) => C(u, v, 0, 0.03, 0.07, '#3d2b1e'));
      B(0.08, 0.08, 0.07, L - 0.16, 0.82, 0.28, cor, o);                                   // assento do fundo
      B(0.08, 0.9, 0.07, 0.82, D - 0.98, 0.28, cor, o);                                    // assento do lado
      B(0.08, 0.08, 0.35, L - 0.16, 0.2, 0.48, cor, o);                                    // encosto do fundo
      B(0.08, 0.28, 0.35, 0.2, D - 0.36, 0.48, cor, o);                                    // encosto do lado
      B(L - 0.24, 0.28, 0.35, 0.16, 0.62, 0.18, cor, o);                                   // braço direito
      B(0.28, D - 0.24, 0.35, 0.62, 0.16, 0.18, cor, o);                                   // braço da frente
      [[0.3, 0.3, 0.6, 0.6], [0.92, 0.3, 0.8, 0.6], [0.3, 0.92, 0.6, 0.8]].forEach(([u, v, lu, lv]) => B(u, v, 0.35, lu, lv, 0.07, claro, o));   // almofadas do assento
      B(0.32, 0.3, 0.42, 0.3, 0.12, 0.3, '#f2c14e', o); B(1.3, 0.3, 0.42, 0.3, 0.12, 0.3, '#e84a5f', o);   // almofadas de encosto
      B(0.3, 1.3, 0.42, 0.12, 0.3, 0.3, '#f6f3ee', o);
    },
    lareira({ B, C, S, L }) {   // v2.25: lareira elétrica com moldura trabalhada, lenha empilhada e chamas pontudas que dançam
      const cl = '#f3efe7', op = { rough: 0.45 }, u0 = 0.38, u1 = L - 0.38;
      B(0.02, 0.05, 0, L - 0.04, 0.6, 0.06, '#5b5f68', { rough: 0.6 });   // soleira de pedra
      B(0.08, 0.06, 0.06, L - 0.16, 0.38, 1.02, cl, op);
      [0.08, L - 0.3].forEach(u => { B(u, 0.4, 0.06, 0.22, 0.09, 0.96, cl, op); B(u + 0.045, 0.49, 0.2, 0.13, 0.012, 0.66, '#ddd6c8', { ...op, arred: false }); B(u - 0.015, 0.4, 0.06, 0.25, 0.11, 0.1, '#e6dfd1', op); });
      B(0.3, 0.4, 0.84, L - 0.6, 0.07, 0.2, cl, op); B(0.42, 0.47, 0.89, L - 0.84, 0.012, 0.09, '#ddd6c8', { ...op, arred: false });
      B(0.04, 0.04, 1.06, L - 0.08, 0.5, 0.035, '#e6dfd1', op); B(0, 0.02, 1.09, L, 0.55, 0.055, cl, op);   // prateleira
      B(u0 - 0.06, 0.435, 0.08, u1 - u0 + 0.12, 0.012, 0.75, '#c9a24a', { metal: 0.8, rough: 0.3, arred: false }); B(u0 - 0.03, 0.44, 0.08, u1 - u0 + 0.06, 0.012, 0.72, '#17130f', { arred: false });
      [[u0 + 0.06, u1 - 0.06, 0.13, 0.5], [u0 + 0.12, u1 - 0.18, 0.21, 0.49]].forEach(([a, b, z, v]) => { C((a + b) / 2, v, z, 0.045, b - a, '#6b4326', { deitadoU: true, map: texMadeira() }); C(b, v, z, 0.036, 0.008, '#e0b27a', { deitadoU: true }); });
      B(u0, 0.455, 0.085, u1 - u0, 0.09, 0.02, '#ff7a2a', { emis: 0xff5a14, emisI: 0.8, sombra: false, arred: false });   // brasa
      const f = new T3.Shape(); f.moveTo(0, 0); f.bezierCurveTo(-0.6, 0.05, -0.55, 0.45, -0.12, 0.68); f.quadraticCurveTo(-0.02, 0.8, 0.02, 1); f.bezierCurveTo(0.12, 0.72, 0.5, 0.6, 0.5, 0.3); f.quadraticCurveTo(0.48, 0.03, 0, 0);
      const geo = new T3.ExtrudeGeometry(f, { depth: 1, bevelEnabled: false, curveSegments: 8 }), chamas = [], n = 4, w = (u1 - u0) / n;
      const chama = (u, v, larg, alt, c, e) => { const m = S(u, v, 0.15, 1, c, { geo, emis: e, emisI: 1.05, sombra: false }); m.scale.set(larg, alt, 0.012); chamas.push([m, alt]); };
      for (let i = 0; i < n; i++) chama(u0 + w * (i + 0.5), 0.458, w * 1.05, [0.42, 0.54, 0.48, 0.38][i], '#ff6a1f', 0xff5a14);
      for (let i = 0; i < 3; i++) chama(u0 + w * (i + 1), 0.474, w * 0.62, [0.3, 0.36, 0.27][i], '#ffc23c', 0xffa51e);
      vasoTorno((a, b, z, r, c, o) => S(0.3, 0.28, z + 1.145, r, c, o), [[0, 0], [0.05, 0], [0.085, 0.08], [0.05, 0.18], [0.035, 0.22], [0.05, 0.25]], '#2a9d8f', { rough: 0.3 });
      B(L - 0.56, 0.12, 1.145, 0.32, 0.04, 0.32, '#c9a24a', { metal: 0.7, rough: 0.3 }); B(L - 0.525, 0.161, 1.18, 0.25, 0.006, 0.25, '#8cc4e6', { sombra: false }); B(L - 0.525, 0.165, 1.18, 0.25, 0.006, 0.09, '#5fae6a', { sombra: false });
      const pavios = []; [0.62, 0.74].forEach((u, i) => { C(u, 0.28, 1.145, 0.035, 0.1 + i * 0.06, '#fff6ea'); pavios.push(S(u, 0.28, 1.27 + i * 0.06, 0.016, '#ffc861', { emis: 0xffb02e, emisI: 1, sombra: false, geo: GEO.tacha })); }); acender(pavios, 0xffb02e, 1);   // velas
      const seed = Math.random() * 6;
      animar.push(() => chamas.forEach(([m, alt], i) => {
        const k = 0.82 + Math.sin(t * 5 + i * 1.9 + seed) * 0.14 + Math.sin(t * 11 + i) * 0.05;
        m.scale.y = alt * k; m.rotation.z = Math.sin(t * 3.1 + i * 2.3 + seed) * 0.06; m.material.emissiveIntensity = 0.85 + k * 0.25;
      }));
    },
    extintor({ B, C, S }) {   // v2.57: suporte tubular com a placa presa nele, manômetro, mangueira e rótulo
      const aco = { metal: 0.65, rough: 0.3 }, vm = '#d62d2d', br = { rough: 0.3 };
      B(0.24, 0.26, 0, 0.52, 0.48, 0.05, '#2b2d31', { rough: 0.6, quina: 0.03 }); C(0.5, 0.55, 0.05, 0.15, 0.03, '#3a3d44', { rough: 0.6 }); tubo(S, [[0.5, 0.32, 0.05], [0.5, 0.32, 0.8], [0.5, 0.32, 1.52]], 0.02, '#9aa1ad', aco); B(0.45, 0.32, 0.5, 0.1, 0.13, 0.03, '#9aa1ad', aco);
      S(0.5, 0.55, 0.08, 1, vm, { ...br, geo: new T3.LatheGeometry([[0, 0], [0.095, 0], [0.112, 0.02], [0.112, 0.44], [0.104, 0.5], [0.075, 0.55], [0.035, 0.575], [0.035, 0.61], [0, 0.61]].map(([r, y]) => new T3.Vector2(r, y)), 26) });
      C(0.5, 0.55, 0.5, 0.1165, 0.025, '#9aa1ad', aco); C(0.5, 0.55, 0.69, 0.034, 0.05, '#c9a24a', { metal: 0.7, rough: 0.3 });
      B(0.482, 0.47, 0.74, 0.036, 0.2, 0.018, '#1d1f24', { rough: 0.5 }); B(0.484, 0.472, 0.74, 0.032, 0.05, 0.066, '#1d1f24', { rough: 0.5 }); const al = B(-0.018, -0.02, 0, 0.036, 0.2, 0.018, '#1d1f24', { rough: 0.5 }); fixo(pivo([al], 0.5, 0.79, 0.49, -0.28)); B(0.535, 0.545, 0.735, 0.03, 0.012, 0.012, '#ffd166', { sombra: false });
      C(0.5, 0.6, 0.71, 0.024, 0.014, '#f7f4ee', { deitadoV: true, sombra: false }); B(0.5, 0.608, 0.71, 0.014, 0.001, 0.004, vm, { sombra: false });
      tubo(S, [[0.53, 0.55, 0.71], [0.62, 0.57, 0.69], [0.655, 0.6, 0.5], [0.635, 0.6, 0.3]], 0.015, '#1d1f24', { rough: 0.8 }, 0.015, 18); C(0.635, 0.6, 0.18, 0.027, 0.13, '#1d1f24', { geo: GEO.cone, rough: 0.7 });
      quadroVivo('rotuloExtintor', 96, 128, g => { g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#d62d2d'; g.fillRect(0, 0, 96, 30); g.fillStyle = '#fff'; g.font = '800 22px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('ABC', 48, 23); [['A', '#2fb36d', 24], ['B', '#d62d2d', 48], ['C', '#2f6fd8', 72]].forEach(([l, c, x]) => { g.fillStyle = c; g.fillRect(x - 10, 38, 20, 20); }); g.fillStyle = '#6b6f78'; [70, 82, 94, 106].forEach((y, i) => g.fillRect(14, y, 68 - i * 9, 5)); })(S(0.5, 0.55, 0.38, 1, '#ffffff', { rough: 0.5, sombra: false, geo: new T3.CylinderGeometry(0.114, 0.114, 0.2, 12, 1, true, -0.62, 1.24) }));
      B(0.31, 0.335, 1.1, 0.38, 0.025, 0.42, '#a31f24', { quina: 0.01 }); quadroVivo('placaExtintor', 192, 212, g => { g.fillStyle = '#d62d2d'; g.fillRect(0, 0, 192, 212); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(9, 9, 174, 194); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(44, 62, 38, 88, 12); g.fill(); g.fillRect(54, 46, 18, 16); g.fillRect(48, 36, 44, 9); g.beginPath(); g.moveTo(128, 34); g.quadraticCurveTo(172, 84, 154, 122); g.quadraticCurveTo(142, 150, 120, 150); g.quadraticCurveTo(94, 146, 98, 112); g.quadraticCurveTo(108, 116, 112, 104); g.quadraticCurveTo(118, 72, 128, 34); g.fill(); g.font = '800 26px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('EXTINTOR', 96, 188); })(S(0.5, 0.362, 1.31, 1, '#ffffff', { rough: 0.5, sombra: false, geo: new T3.PlaneGeometry(0.36, 0.4) }));
    },
    mesaCentro({ B, C, S }) {   // v2.59: mesa de centro de cantos redondos e pés inclinados, com bandeja, vela, revistas de capa impressa, livros e vaso com folhagem
      const mad = { map: texMadeira(), rough: 0.45 }, sem = { sombra: false }, rev = p => new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), 20);
      const tampo = (z, l, h, r, cor) => { const f = new T3.Shape(), a = l / 2; f.moveTo(-a + r, -a); f.lineTo(a - r, -a); f.absarc(a - r, -a + r, r, -Math.PI / 2, 0); f.lineTo(a, a - r); f.absarc(a - r, a - r, r, 0, Math.PI / 2); f.lineTo(-a + r, a); f.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI); f.lineTo(-a, -a + r); f.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5); const g = new T3.ExtrudeGeometry(f, { depth: h - 0.016, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return S(0.5, 0.5, z + 0.008, 1, cor, { ...mad, geo: g }); };
      tampo(0.38, 0.84, 0.045, 0.13, '#c99c64'); tampo(0.15, 0.62, 0.025, 0.1, '#a77b4f');
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { tubo(S, [[0.5 + a * 0.28, 0.5 + b * 0.28, 0.385], [0.5 + a * 0.315, 0.5 + b * 0.315, 0.2], [0.5 + a * 0.35, 0.5 + b * 0.35, 0.012]], 0.032, '#5a3b26', mad, 0.018, 4); tubo(S, [[0.5 + a * 0.342, 0.5 + b * 0.342, 0.055], [0.5 + a * 0.346, 0.5 + b * 0.346, 0.03], [0.5 + a * 0.35, 0.5 + b * 0.35, 0.004]], 0.022, '#c9a24a', { metal: 0.5, rough: 0.35 }, 0.02, 2); });
      const capa = (nome, f1, f2, txt) => quadroVivo('revista' + nome, 160, 208, c => { c.fillStyle = f1; c.fillRect(0, 0, 160, 208); c.fillStyle = '#fff8e8'; c.font = '700 30px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(txt, 80, 36); c.fillStyle = f2; c.beginPath(); c.arc(80, 118, 46, 0, 7); c.fill(); c.fillStyle = '#fff8e8'; [[52, 26], [72, 42], [92, 60]].forEach(([x, h]) => c.fillRect(x, 146 - h, 14, h)); c.fillRect(20, 180, 120, 6); c.fillRect(20, 192, 70, 6); });
      [['A', '#e2574c', '#f2a93b', 'Negócios', 0.26, 0.6, 0.35], ['B', '#2f7fb8', '#1d5078', 'Império', 0.3, 0.63, -0.12]].forEach(([n, a, b, x, u, v, r], i) => { const z = 0.426 + i * 0.013, m = B(-0.11, -0.145, 0, 0.22, 0.29, 0.011, '#f7f4ec', { ...sem, quina: 0.002 }), p = new T3.Mesh(GEO.plano, material('#ffffff', { rough: 0.45 })); p.rotation.x = -Math.PI / 2; p.scale.set(0.22, 0.29, 1); p.position.set(0, 0.0116, 0); m.parent.add(p); capa(n, a, b, x)(p); fixo(pivo([m, p], u + 0.07, z, v, 0, r)); });
      S(0.68, 0.34, 0.425, 1, '#d8d0c2', { rough: 0.5, geo: rev([[0.001, 0], [0.13, 0], [0.142, 0.022], [0.135, 0.022], [0.125, 0.009], [0.001, 0.009]]) });
      S(0.64, 0.31, 0.434, 1, '#4f8f8a', { rough: 0.35, geo: rev([[0.001, 0], [0.03, 0], [0.052, 0.04], [0.05, 0.085], [0.028, 0.12], [0.03, 0.135], [0.022, 0.135], [0.02, 0.12], [0.001, 0.115]]) }); for (let k = 0; k < 10; k++) { const a = k * 2.4, r = 0.05 + (k % 3) * 0.022; tubo(S, [[0.64, 0.31, 0.55], [0.64 + Math.cos(a) * r * 0.5, 0.31 + Math.sin(a) * r * 0.5, 0.64 + (k % 3) * 0.025], [0.64 + Math.cos(a) * r * 1.4, 0.31 + Math.sin(a) * r * 1.4, 0.65 + (k % 4) * 0.035]], 0.013, k % 2 ? '#4f9a55' : '#79bd6b', { rough: 0.7, ...sem }, 0.003, 4); }
      C(0.755, 0.39, 0.434, 0.034, 0.06, '#f6ead0', { rough: 0.5 }); C(0.755, 0.39, 0.494, 0.003, 0.014, '#2b2d31', sem); S(0.755, 0.39, 0.518, 0.009, '#ffb347', { geo: GEO.tacha, sz: 1.7, emis: 0xff9a2e, emisI: 1.2, ...sem });
      [['#3f6d8f', 0.045, 0], ['#d98b4a', 0.035, 0.12], ['#7a8f5a', 0.03, -0.1]].reduce((z, [k, h, r]) => { fixo(pivo([B(-0.15, -0.11, 0, 0.3, 0.22, h, '#f4eee0', { ...sem, quina: 0.003 }), B(-0.155, -0.114, 0, 0.31, 0.228, 0.006, k, sem), B(-0.155, -0.114, h - 0.006, 0.31, 0.228, 0.006, k, sem), B(-0.155, -0.114, 0, 0.008, 0.228, h, k, sem)], 0.5, z, 0.52, 0, r)); return z + h; }, 0.176);
    },
    globo({ C, S }) {   // globo terrestre (v2.24: continentes desenhados, eixo inclinado e meridiano de latão)
      const mad = { map: texMadeira(), rough: 0.5 }, ouro = { metal: 0.75, rough: 0.3, emis: 0x4a3200, emisI: 0.3 };
      [0, 1, 2].forEach(i => { const a = i * 2.094 + 0.5, x = Math.sin(a), y = Math.cos(a); tubo(S, [[0.5 + x * 0.33, 0.5 + y * 0.33, 0.01], [0.5 + x * 0.2, 0.5 + y * 0.2, 0.25], [0.5 + x * 0.24, 0.5 + y * 0.24, 0.55], [0.5 + x * 0.38, 0.5 + y * 0.38, 0.82]], 0.03, '#6b4a2e', mad, 0.026); });
      C(0.5, 0.5, 0.26, 0.2, 0.025, '#6b4a2e', mad);
      S(0.5, 0.5, 0.84, 1, '#6b4a2e', { ...mad, geo: aroDeitado(0.385, 0.032) });                 // aro
      const terra = S(0.5, 0.5, 0.86, 0.3, '#ffffff', { rough: 0.45, geo: GEO.esfera });
      quadroVivo('mapaMundi', 512, 256, g => {
        g.fillStyle = '#3f8fd0'; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; for (let x = 0; x < 512; x += 43) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 32; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
        const P = (lon, lat) => [(lon + 180) / 360 * 512, (90 - lat) / 180 * 256];
        CONTINENTES
          .forEach(([c, p]) => { g.fillStyle = c; g.strokeStyle = 'rgba(60,70,30,.45)'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(...P(p[i], p[i + 1])); g.closePath(); g.fill(); g.stroke(); });
        g.fillStyle = '#eef4f7'; g.fillRect(0, 238, 512, 18); g.fillRect(0, 0, 512, 6);
      })(terra);
      terra.rotation.order = 'ZYX'; terra.rotation.z = -0.41;   // gira em volta do próprio eixo inclinado
      S(0.5, 0.5, 0.86, 1, '#c9a24a', { ...ouro, geo: aroDeitado(0.325, 0.014) }).rotation.x = Math.PI / 2;
      [1, -1].forEach(s => S(0.5 + Math.sin(0.41) * 0.315 * s, 0.5, 0.86 + Math.cos(0.41) * 0.315 * s, 0.025, '#c9a24a', ouro));
      animar.push(() => { terra.rotation.y = t * 0.15 - 0.6; });
    },
    massagem({ B, C, S }) {   // v2.59: poltrona de massagem de casca curva, encosto e assento em gomos macios, apoio de pernas com canaletas, travesseiro e controle na haste
      const couro = { rough: 0.55 }, casca = { rough: 0.22 }, sem = { sombra: false }, luz = { emis: 0x5ad1ff, emisI: 0.9, sombra: false };
      const suave = (pts, n = 30) => new T3.CatmullRomCurve3(pts.map(([v, z]) => new T3.Vector3(v, z, 0)), true, 'catmullrom', 0.5).getPoints(n).slice(0, -1).map(p => [p.x, p.y]);
      B(0.24, 0.24, 0, 0.52, 0.56, 0.05, '#2b2d31', { rough: 0.5, quina: 0.02 }); B(0.3, 0.3, 0.05, 0.4, 0.46, 0.1, '#3a3d44', { rough: 0.5 });
      const lado = suave([[0.84, 0.13], [0.93, 0.3], [0.925, 0.58], [0.83, 0.68], [0.62, 0.69], [0.5, 0.8], [0.42, 1.08], [0.3, 1.27], [0.16, 1.22], [0.08, 0.9], [0.12, 0.45], [0.3, 0.13], [0.55, 0.08]]);
      [0.12, 0.775].forEach(u => perfilU(S, lado, u, 0.105, '#efece6', casca, 0.03));
      const meio = suave([[0.8, 0.14], [0.82, 0.36], [0.5, 0.4], [0.36, 0.62], [0.2, 1.24], [0.1, 1.2], [0.1, 0.7], [0.18, 0.3], [0.4, 0.12]]); perfilU(S, meio, 0.2, 0.6, '#d9d3c8', casca, 0.02);   // casca de trás
      const gomo = (v, z, a, comp, esp, u = 0.235, w = 0.53, cor = '#7a4a38') => { const ps = []; for (let i = 0; i < 10; i++) { const t0 = i / 10 * Math.PI * 2, x = Math.sign(Math.cos(t0)) * Math.pow(Math.abs(Math.cos(t0)), 0.7) * comp / 2, y = Math.sin(t0) * esp / 2; ps.push([v + x * Math.cos(a) - y * Math.sin(a), z + x * Math.sin(a) + y * Math.cos(a)]); } return perfilU(S, ps, u, w, cor, couro, 0.018); };
      for (let i = 0; i < 6; i++) { const k = i / 5; gomo(0.475 - 0.215 * k, 0.6 + 0.56 * k, 1.93, 0.128, 0.1); }                                       // encosto
      [[0.52, 0.455], [0.645, 0.462], [0.77, 0.458]].forEach(([v, z]) => gomo(v, z, 0, 0.14, 0.09));                                                   // assento
      perfilU(S, suave([[0.8, 0.13], [0.94, 0.1], [0.985, 0.16], [0.93, 0.42], [0.84, 0.44], [0.79, 0.3]], 20), 0.25, 0.5, '#6b3f30', couro, 0.02);
      [0.255, 0.475, 0.695].forEach(u => perfilU(S, suave([[0.9, 0.12], [1.0, 0.12], [1.02, 0.2], [0.96, 0.42], [0.88, 0.42]], 14), u, 0.05, '#7a4a38', couro, 0.016));   // canaletas das pernas
      S(0.5, 0.275, 1.2, 0.1, '#8d5a46', { ...couro, sx: 1.6, sz: 0.62, sy: 0.6 }); [0.3, 0.7].forEach(u => S(u, 0.33, 1.17, 0.036, '#2b2d31', { geo: GEO.esferaMed, sx: 0.6, sz: 1.2, ...sem }));   // travesseiro e alto-falantes
      [0.1185, 0.8815].forEach(u => tubo(S, [[u, 0.87, 0.3], [u, 0.8, 0.56], [u, 0.52, 0.66], [u, 0.38, 0.98]], 0.006, '#5ad1ff', luz, 0.006, 16));
      tubo(S, [[0.85, 0.86, 0.6], [0.88, 0.95, 0.72], [0.84, 0.93, 0.86]], 0.011, '#3a3d44', { metal: 0.4 }, 0.011, 8); { const g = B(-0.07, -0.008, 0, 0.14, 0.016, 0.1, '#1d1f24', { rough: 0.3 }), t1 = B(-0.06, -0.011, 0.01, 0.12, 0.002, 0.08, '#5ad1ff', luz); fixo(pivo([g, t1], 0.8, 0.85, 0.92, 0.35)); }
    },
    bonsai({ B, C, S }) {   // v2.30: bonsai de tronco retorcido em vaso oval esmaltado, sobre mesinha de madeira escura
      const mad = { map: texMadeira(), rough: 0.5 }, casca = { rough: 0.95 };
      B(0.18, 0.24, 0.42, 0.64, 0.52, 0.05, '#3a2418', mad); B(0.2, 0.26, 0.37, 0.6, 0.48, 0.05, '#2e1c13', mad);
      [[0.21, 0.27], [0.73, 0.27], [0.21, 0.68], [0.73, 0.68]].forEach(([u, v]) => B(u, v, 0, 0.06, 0.05, 0.37, '#2e1c13', mad));
      const vaso = vasoTorno(S, [[0, 0], [0.12, 0], [0.13, 0.012], [0.15, 0.07], [0.158, 0.088], [0.14, 0.09], [0.135, 0.078], [0, 0.078]], '#2f5f8a', { rough: 0.25 });
      vaso.position.y = 0.47; vaso.scale.x = 1.45;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B(0.5 + a * 0.15 - 0.015, 0.5 + b * 0.08 - 0.012, 0.465, 0.03, 0.024, 0.012, '#24476a', { sombra: false }));
      const terra = C(0.5, 0.5, 0.548, 0.135, 0.008, '#3d2b1f', { rough: 1 }); terra.scale.x *= 1.45;
      [[0.38, 0.47, 0.06], [0.6, 0.56, 0.05], [0.66, 0.44, 0.04]].forEach(([u, v, r]) => S(u, v, 0.556, r, '#5f8f3e', { geo: GEO.esferaLow, flat: true, sz: 0.25, rough: 1 }));   // musgo
      [[0.32, 0.55, 0.025], [0.7, 0.52, 0.02]].forEach(([u, v, r]) => S(u, v, 0.56, r, '#9aa1ad', { geo: GEO.esferaLow, flat: true, sz: 0.7 }));
      tubo(S, [[0.47, 0.5, 0.54], [0.42, 0.52, 0.64], [0.47, 0.49, 0.74], [0.56, 0.5, 0.82], [0.53, 0.51, 0.92], [0.49, 0.5, 1.0]], 0.05, '#6b4a33', casca, 0.016, 30);
      S(0.47, 0.5, 0.555, 0.06, '#6b4a33', { ...casca, sz: 0.4 });                                                        // raiz aparente
      tubo(S, [[0.43, 0.515, 0.66], [0.34, 0.54, 0.72], [0.26, 0.53, 0.74], [0.21, 0.52, 0.73]], 0.018, '#6b4a33', casca, 0.008);
      tubo(S, [[0.55, 0.5, 0.82], [0.64, 0.48, 0.88], [0.72, 0.49, 0.9], [0.78, 0.5, 0.89]], 0.016, '#6b4a33', casca, 0.007);
      tubo(S, [[0.5, 0.5, 0.95], [0.4, 0.47, 0.97], [0.35, 0.46, 0.99]], 0.012, '#6b4a33', casca, 0.006);
      copaFolhas(S, [[0.23, 0.52, 0.79, 0.1], [0.76, 0.5, 0.95, 0.1], [0.36, 0.47, 1.02, 0.075], [0.5, 0.5, 1.08, 0.11]],
        { miolo: '#3a6b30', cores: ['#4a8a3e', '#5a9b45', '#3f7a35', '#6aa852'], n: 34, comp: 0.04, larg: 0.02, achata: 0.25, seed: 23 });
    },
    sinuca({ B, C, S, L, D }) {   // v2.58: mesa de sinuca com pés torneados, tabelas de feltro, caçapas com aro de latão, marcas nas bordas, triângulo, giz e taco afinado
      const mad = { map: texMadeira(), rough: 0.45 }, sem = { sombra: false }, lat = { metal: 0.55, rough: 0.35 };
      const pe = [[0.05, 0], [0.065, 0.02], [0.05, 0.05], [0.04, 0.1], [0.062, 0.26], [0.07, 0.36], [0.05, 0.42], [0.075, 0.46], [0.075, 0.62]].map(p => new T3.Vector2(...p));
      [[0.36, 0.36], [L - 0.36, 0.36], [0.36, D - 0.36], [L - 0.36, D - 0.36], [L / 2, 0.36], [L / 2, D - 0.36]].forEach(([u, v]) => S(u, v, 0, 1, '#4a2f1c', { ...mad, geo: new T3.LatheGeometry(pe, 16) }));
      B(0.24, 0.24, 0.6, L - 0.48, D - 0.48, 0.14, '#5b3a24', mad); B(0.2, 0.2, 0.7, L - 0.4, D - 0.4, 0.06, '#6b4426', mad); B(0.25, 0.234, 0.62, L - 0.5, D - 0.468, 0.012, '#c9a24c', { ...lat, ...sem });
      B(0.3, 0.3, 0.76, L - 0.6, D - 0.6, 0.02, '#1f7a4a', { map: texTecido(), rough: 1 });
      const m = L / 2, tab = (u, v, w, d) => B(u, v, 0.775, w, d, 0.045, '#259157', { map: texTecido(), rough: 1 });                                                                              // tabelas entre as caçapas
      [[0.42, m - 0.09], [m + 0.09, L - 0.42]].forEach(([a, b]) => { tab(a, 0.32, b - a, 0.05); tab(a, D - 0.37, b - a, 0.05); }); [0.32, L - 0.37].forEach(u => tab(u, 0.42, 0.05, D - 0.84));
      B(0.18, 0.18, 0.76, L - 0.36, 0.14, 0.07, '#7a4c2a', mad); B(0.18, D - 0.32, 0.76, L - 0.36, 0.14, 0.07, '#7a4c2a', mad); B(0.18, 0.32, 0.76, 0.14, D - 0.64, 0.07, '#7a4c2a', mad); B(L - 0.32, 0.32, 0.76, 0.14, D - 0.64, 0.07, '#7a4c2a', mad);
      [[0.345, 0.345], [m, 0.325], [L - 0.345, 0.345], [0.345, D - 0.345], [m, D - 0.325], [L - 0.345, D - 0.345]].forEach(([u, v]) => { C(u, v, 0.79, 0.068, 0.0425, '#0e0f12', sem); S(u, v, 0.832, 1, '#c9a24c', { ...lat, geo: aroDeitado(0.07, 0.011, 6, 20) }); });
      const marca = (u, v) => B(u - 0.009, v - 0.009, 0.8302, 0.018, 0.018, 0.001, '#f3ead6', sem); for (let k = 1; k <= 3; k++) [0.25, D - 0.25].forEach(v => { const p = (m - 0.35) / 4 * k; marca(0.35 + p, v); marca(m + p, v); }); [1, 2, 3].forEach(k => [0.25, L - 0.25].forEach(u => marca(u, 0.35 + (D - 0.7) / 4 * k)));
      const cores = ['#f2c14e', '#2b5fa8', '#d9342b', '#7b61ff', '#ff9f1c', '#2fb36d', '#15171b', '#8a1f2b', '#f2c14e', '#2b5fa8', '#d9342b', '#7b61ff', '#ff9f1c', '#2fb36d', '#8a1f2b'], R = 0.034, x0 = L - 0.98, z = 0.78 + R; let k = 0;
      for (let f = 0; f < 5; f++) for (let j = 0; j <= f; j++) { const u = x0 + f * R * 1.75, v = D / 2 + (j - f / 2) * R * 2.02, c = k === 4 ? '#15171b' : cores[k === 6 ? 4 : k]; S(u, v, z, R, c, { rough: 0.15, geo: GEO.esferaMed }); S(u, v, z + R * 0.965, R * 0.36, '#fbfbf5', { geo: GEO.esferaLow, sz: 0.14, ...sem }); k++; }
      const a = [x0 - 0.085, D / 2], w = R * 5 * 1.02 + 0.045, xf = x0 + 4 * R * 1.75 + 0.055; [[a, [xf, D / 2 - w]], [[xf, D / 2 - w], [xf, D / 2 + w]], [[xf, D / 2 + w], a]].forEach(([p, q]) => tubo(S, [[p[0], p[1], 0.8], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.8], [q[0], q[1], 0.8]], 0.013, '#8a5a34', mad, 0.013, 3));   // triângulo
      S(0.86, D / 2, z, R, '#fbfbf5', { rough: 0.12, geo: GEO.esferaMed });
      tubo(S, [[0.42, D / 2 + 0.34, 0.85], [0.95, D / 2 + 0.22, 0.822], [1.72, D / 2 + 0.05 + 0.09, 0.8]], 0.017, '#c99c64', { map: texMadeira(), rough: 0.35 }, 0.007, 8); tubo(S, [[0.42, D / 2 + 0.34, 0.851], [0.55, D / 2 + 0.31, 0.844], [0.68, D / 2 + 0.281, 0.837]], 0.0185, '#2a1a12', { rough: 0.35 }, 0.017, 4);
      B(0.22, 0.6, 0.83, 0.035, 0.035, 0.03, '#2ea8e6', { rough: 0.9, ...sem });                                                                                                                 // giz
    },
    // ---- v1.64 · Pack Decoração ----
    monstera({ C, S }) {   // costela-de-adão (v2.24: folhas recortadas de verdade, em hastes curvas)
      const vaso = vasoTorno(S, [[0, 0], [0.16, 0], [0.19, 0.06], [0.215, 0.36], [0.225, 0.4], [0.225, 0.43], [0.195, 0.43], [0.185, 0.38], [0, 0.38]], '#b5b0a6', { rough: 0.9 });
      C(0.5, 0.5, 0.385, 0.185, 0.02, '#4b3826');
      [[0.2, 0.26, 0.5, 0.34, 0], [1.35, 0.27, 0.36, 0.32, 1], [2.5, 0.24, 0.62, 0.34, 2], [3.6, 0.27, 0.44, 0.32, 0], [4.7, 0.25, 0.56, 0.34, 1], [5.6, 0.28, 0.3, 0.3, 2], [0.9, 0.1, 0.8, 0.32, 1], [3.9, 0.12, 0.74, 0.3, 2]]
        .forEach(([a, r, alt, tam, c]) => {
          const du = Math.sin(a), dv = Math.cos(a), u = 0.5 + du * r, v = 0.5 + dv * r, z = 0.4 + alt;
          tubo(S, [[0.5 + du * 0.03, 0.5 + dv * 0.03, 0.39], [0.5 + du * r * 0.45, 0.5 + dv * r * 0.45, 0.4 + alt * 0.65], [u, v, z]], 0.013, '#4d7a3c', { rough: 0.7 }, 0.009);
          const f = S(u - du * 0.03, v - dv * 0.03, z, 1, ['#2f7a3a', '#3a8f45', '#46a052'][c], { rough: 0.5, geo: forma('monstera', folhaMonstera) });
          f.scale.setScalar(tam); f.rotation.order = 'YXZ'; f.rotation.set(0.42 - alt * 0.45, a, 0);
        });
      copaBalanca(vaso, 0.5, 0.42, 0.03);   // v1.93: folhas balançando
    },
    cactos({ C, S }) {   // v2.25: três espécies: coluna com braços, bola com flor e palma, em vasos de barro com pedrinhas
      const gomos = (perfilC, n, prof) => { const g = new T3.LatheGeometry(perfilC.map(([r, y]) => new T3.Vector2(r, y)), n * 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 - prof * (0.5 - 0.5 * Math.cos(Math.atan2(z, x) * n)); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; };
      const vaso = (u, v, e, cor) => { S(u, v, 0, e, cor, { rough: 0.85, geo: new T3.LatheGeometry([[0, 0], [0.1, 0], [0.135, 0.17], [0.155, 0.17], [0.155, 0.22], [0.13, 0.22], [0.125, 0.2]].map(([r, y]) => new T3.Vector2(r, y)), 24) }); C(u, v, 0.19 * e, 0.128 * e, 0.012, '#6b4a33'); [0.4, 2.3, 4.2].forEach(a => S(u + Math.sin(a) * 0.1 * e, v + Math.cos(a) * 0.1 * e, 0.21 * e, 0.018, '#e8dfcf', { geo: GEO.tacha })); };
      vaso(0.3, 0.32, 1.1, '#c9683f'); vaso(0.74, 0.4, 1, '#e0a04a'); vaso(0.46, 0.76, 0.95, '#3f8f9a');
      S(0.3, 0.32, 0.2, 1, '#3f8a4a', { rough: 0.7, geo: gomos([[0.06, 0], [0.075, 0.1], [0.075, 0.62], [0.066, 0.7], [0.04, 0.755], [0, 0.77]], 9, 0.22) });
      [[1, 0.42, 0.7], [-1, 0.54, 0.76]].forEach(([l, z0, z1]) => { tubo(S, [[0.3 + l * 0.05, 0.32, z0], [0.3 + l * 0.13, 0.32, z0 + 0.02], [0.3 + l * 0.155, 0.32, z0 + 0.1], [0.3 + l * 0.155, 0.32, z1]], 0.036, '#4a9a55', { rough: 0.7 }, 0.036, 10); S(0.3 + l * 0.155, 0.32, z1, 0.036, '#4a9a55', { rough: 0.7, geo: GEO.esferaLow }); });
      const bola = []; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI; bola.push([Math.max(0, Math.sin(a)) * 0.13, 0.11 - Math.cos(a) * 0.11]); }
      S(0.46, 0.76, 0.18, 1, '#5aa860', { rough: 0.7, geo: gomos(bola, 11, 0.2) });
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, f = S(0.46 + Math.sin(a) * 0.028, 0.76 + Math.cos(a) * 0.028, 0.415, 1, '#ff6b9a', { geo: GEO.tacha, sombra: false }); f.scale.set(0.022, 0.012, 0.022); } S(0.46, 0.76, 0.425, 0.014, '#ffd166', { geo: GEO.tacha });
      [[0.74, 0.4, 0.33, 0.1, 0.14, 0], [0.68, 0.4, 0.52, 0.075, 0.1, 0.35], [0.82, 0.41, 0.53, 0.08, 0.105, -0.4], [0.75, 0.4, 0.6, 0.06, 0.08, 0.05]].forEach(([u, v, z, r, h, g], i) => { const m = S(u, v, z, 1, i % 2 ? '#74b768' : '#62a85c', { rough: 0.75 }); m.scale.set(r, h, 0.034); m.rotation.z = g; });
      [[0.66, 0.62], [0.855, 0.635], [0.755, 0.685]].forEach(([u, z]) => S(u, 0.4, z, 0.02, '#e8574a', { geo: GEO.tacha }));   // figos
    },
    orquidea({ B, C, S }) {   // v2.21: duas hastes em arco com flores de cinco pétalas
      B(0.33, 0.33, 0, 0.34, 0.34, 0.05, '#d9d4c7', { rough: 0.5 }); B(0.36, 0.36, 0.05, 0.28, 0.28, 0.55, '#f4f1ea', { rough: 0.6 }); B(0.32, 0.32, 0.6, 0.36, 0.36, 0.05, '#e3ddcf', { rough: 0.5 });
      vasoTorno(S, [[0.07, 0.65], [0.1, 0.66], [0.13, 0.75], [0.125, 0.83], [0.135, 0.85], [0.11, 0.85], [0.105, 0.81]], '#2f7f8f', { rough: 0.25 });
      C(0.5, 0.5, 0.81, 0.11, 0.015, '#5a4330');
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, f = S(0.5 + Math.sin(a) * 0.12, 0.5 + Math.cos(a) * 0.12, 0.89, 1, i % 2 ? '#3f8a48' : '#2f7a3a', { geo: GEO.folha, rough: 0.4 }); f.scale.set(0.045, 0.14, 0.012); f.rotation.order = 'YXZ'; f.rotation.set(1.15, a, 0); }
      const flor = (u, v, z, a, r, c) => {   // pétalas abertas em volta do miolo, viradas para fora
        for (let k = 0; k < 5; k++) { const g = k * 1.2566, x = Math.sin(g) * r * 0.62, m = S(u + Math.cos(a) * x, v - Math.sin(a) * x, z + Math.cos(g) * r * 0.62, 1, c, { geo: GEO.folha, rough: 0.5 }); m.scale.set(r * 0.46, r * 0.62, r * 0.14); m.rotation.order = 'YXZ'; m.rotation.set(0, a, -g); }
        S(u + Math.sin(a) * r * 0.2, v + Math.cos(a) * r * 0.2, z - r * 0.08, r * 0.3, '#c2387e', { geo: GEO.esferaLow, sombra: false }); S(u + Math.sin(a) * r * 0.42, v + Math.cos(a) * r * 0.42, z, r * 0.13, '#f6d04d', { geo: GEO.esferaLow, sombra: false });
      };
      const base = C(0.5, 0.5, 0.8, 0.01, 0.02, '#5a4330');
      [[0.9, 1, '#fbf7fb'], [-2.0, 0.86, '#f5bcd6']].forEach(([a, k, c]) => {
        const p = (d, z) => [0.5 + Math.sin(a) * d, 0.5 + Math.cos(a) * d, z];
        tubo(S, [p(0.01, 0.82), p(0.03, 0.82 + 0.34 * k), p(0.12, 0.82 + 0.58 * k), p(0.27, 0.82 + 0.56 * k)], 0.009, '#6b8040', {}, 0.005);
        [[0.05, 0.42, 0.075], [0.11, 0.56, 0.085], [0.19, 0.55, 0.08], [0.27, 0.48, 0.065]].forEach(([d, z, r], i) => { const q = p(d, 0.82 + z * k); flor(q[0], q[1], q[2], 0.78 + (i % 2 ? 0.35 : -0.35), r, c); });
      });
      copaBalanca(base, 0.88, 0.86, 0.02);
    },
    cerejeira({ C, S }) {   // v2.21: galhos à mostra e flores em camadas, num vaso de cerâmica
      vasoTorno(S, [[0.17, 0], [0.24, 0.03], [0.29, 0.2], [0.25, 0.4], [0.27, 0.46], [0.29, 0.48], [0.25, 0.5], [0.23, 0.46]], '#3f5a73', { rough: 0.3 });
      C(0.5, 0.5, 0.44, 0.24, 0.02, '#4b3826');
      const casca = '#5b4030', r = { rough: 0.9 };
      const tronco = tubo(S, [[0.5, 0.5, 0.45], [0.56, 0.5, 0.7], [0.47, 0.52, 0.98], [0.52, 0.5, 1.3]], 0.052, casca, r, 0.026);
      tubo(S, [[0.51, 0.51, 0.88], [0.36, 0.48, 1.05], [0.2, 0.46, 1.16]], 0.028, casca, r, 0.011);
      tubo(S, [[0.48, 0.51, 1.02], [0.62, 0.56, 1.18], [0.8, 0.6, 1.27]], 0.026, casca, r, 0.011);
      tubo(S, [[0.5, 0.51, 1.15], [0.46, 0.66, 1.28], [0.44, 0.78, 1.34]], 0.02, casca, r, 0.009);
      copaFolhas(S, [[0.52, 0.48, 1.52, 0.23], [0.23, 0.46, 1.25, 0.16], [0.77, 0.59, 1.36, 0.16], [0.44, 0.76, 1.41, 0.16], [0.55, 0.25, 1.36, 0.16], [0.32, 0.4, 1.45, 0.16]],
        { miolo: '#ef9fbe', cores: ['#fbd3e1', '#f8bcd1', '#fde6ee', '#f4a9c4'], n: 26, comp: 0.05, larg: 0.044, achata: 0.62, seed: 5 });
      [[0.33, 0.36], [0.68, 0.6], [0.6, 0.34], [0.42, 0.66]].forEach(([u, v]) => S(u, v, 0.465, 0.028, '#f8bcd1', { geo: GEO.folha, sz: 0.25, sombra: false }));   // pétalas caídas
      copaBalanca(tronco, 1.18, 1.15, 0.02);
    },
    vasosCeramica({ S }) {   // trio de vasos de cerâmica torneados; os galhos secos saem da boca do vaso maior
      [[0.3, 0.35, 0.72, 0.15, '#e9e2d4'], [0.68, 0.4, 0.52, 0.13, '#c97b55'], [0.47, 0.71, 0.36, 0.16, '#5c6b78']].forEach(([u, v, h, r, cor]) => {
        const m = vasoTorno(S, [[0, 0], [r * 0.6, 0], [r * 0.92, h * 0.2], [r, h * 0.38], [r * 0.82, h * 0.58], [r * 0.42, h * 0.76], [r * 0.36, h * 0.88], [r * 0.5, h], [r * 0.4, h], [r * 0.3, h * 0.88]], cor, { rough: 0.45 });
        m.position.set(u, 0, v);
      });
      [[-0.16, 0.04, 1.3], [0.05, -0.1, 1.42], [0.17, 0.1, 1.24], [-0.03, 0.14, 1.12]].forEach(([a, b, z]) => {
        const no = k => [0.3 + a * k * k, 0.35 + b * k * k, 0.6 + (z - 0.6) * k];
        tubo(S, [no(0), no(0.5), no(1)], 0.011, '#7a5a3a', { rough: 0.8 }, 0.005);
        [0.62, 0.8, 1].forEach((k, i) => { const [u, v, h] = no(k); S(u + (i % 2 ? 0.018 : -0.018), v, h, 0.026, '#f2d9c4', { geo: GEO.esferaLow, sz: 1.3, sombra: false }); });
      });
    },
    gaiola({ B, C, S }) {   // v2.30: gaiola vitoriana de grades curvas, com samambaia num vasinho e um passarinho no poleiro
      const ouro = { metal: 0.8, rough: 0.3 }, g = '#c9a24a';
      vasoTorno(S, [[0, 0], [0.17, 0], [0.17, 0.03], [0.12, 0.06], [0.07, 0.11], [0.05, 0.3], [0.045, 0.5], [0.06, 0.6], [0.1, 0.66], [0.15, 0.7], [0.16, 0.73], [0, 0.73]], '#2b2d31', { rough: 0.4 });
      [0.11, 0.6].forEach(z => C(0.5, 0.5, z, z < 0.3 ? 0.075 : 0.065, 0.02, g, ouro));
      vasoTorno(S, [[0, 0], [0.24, 0], [0.25, 0.02], [0.24, 0.05], [0, 0.05]], '#2b2d31', { rough: 0.4 }).position.y = 0.73;
      const anel = (z, r) => { const a = S(0.5, 0.5, z, 1, g, { ...ouro, geo: new T3.TorusGeometry(r, 0.01, 6, 36) }); a.rotation.x = Math.PI / 2; };
      anel(0.8, 0.225); anel(1.0, 0.225); anel(1.2, 0.225);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        tubo(S, [[0.5 + c * 0.225, 0.5 + s * 0.225, 0.78], [0.5 + c * 0.225, 0.5 + s * 0.225, 1.2], [0.5 + c * 0.19, 0.5 + s * 0.19, 1.33], [0.5 + c * 0.1, 0.5 + s * 0.1, 1.42], [0.5, 0.5, 1.45]], 0.006, g, ouro, 0.006, 12); }
      C(0.5, 0.5, 1.44, 0.03, 0.03, g, ouro); C(0.5, 0.5, 1.47, 0.008, 0.06, g, ouro);
      S(0.5, 0.5, 1.57, 1, g, { ...ouro, geo: new T3.TorusGeometry(0.035, 0.008, 6, 18) });
      tubo(S, [[0.29, 0.5, 1.02], [0.5, 0.5, 1.02], [0.71, 0.5, 1.02]], 0.007, '#8a5a2b', { rough: 0.6 }, 0.007, 4);   // poleiro
      S(0.5, 0.5, 1.06, 0.04, '#d8433a', { sx: 1.25, sz: 0.85, sy: 0.9, rough: 0.5 }); S(0.54, 0.5, 1.11, 0.027, '#d8433a', { rough: 0.5 }); S(0.5, 0.5, 1.05, 0.03, '#f3e2c4', { sx: 1.1, sz: 0.8, sy: 0.75, rough: 0.6 });
      const bico = S(0.575, 0.5, 1.105, 1, '#ff8a1c', { geo: new T3.ConeGeometry(0.009, 0.025, 6) }); bico.rotation.z = -Math.PI / 2;
      [-1, 1].forEach(s => S(0.552, 0.5 + s * 0.02, 1.118, 0.005, '#1d1d1d'));
      B(0.4, 0.49, 1.04, 0.07, 0.02, 0.02, '#a82e28', { rough: 0.5 });                                                     // cauda
      vasoTorno(S, [[0, 0], [0.06, 0], [0.075, 0.08], [0, 0.08]], '#c96f4a', { rough: 0.7 }).position.y = 0.78;
      copaFolhas(S, [[0.5, 0.5, 0.9, 0.09]], { miolo: '#3f7a3a', cores: ['#4f9d55', '#5fae5f', '#6dbb68'], n: 22, comp: 0.07, larg: 0.016, achata: 0.15, seed: 9 });
    },
    luminariaGlobos({ C, S }) {   // luminária de pé com três globos de vidro acesos (v2.23: hastes saindo do poste)
      const ouro = { metal: 0.8, rough: 0.3 };
      C(0.5, 0.5, 0, 0.17, 0.035, '#1f2024', { metal: 0.7, rough: 0.3 });
      C(0.5, 0.5, 0.035, 0.018, 1.36, '#1f2024', { metal: 0.7, rough: 0.3 }); S(0.5, 0.5, 1.4, 0.035, '#c9a24a', ouro);
      [[0.0, 1.46, 1.2], [2.1, 1.66, 1.39], [4.2, 1.34, 1.05]].forEach(([a, z, sai]) => {
        const p = r => [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r];
        tubo(S, [[...p(0), sai], [...p(0.14), sai + 0.01], [...p(0.24), z - 0.1]], 0.012, '#c9a24a', ouro);
        const [u, v] = p(0.24); C(u, v, z - 0.12, 0.04, 0.03, '#c9a24a', ouro);
        S(u, v, z, 0.11, '#fff2cc', { emis: 0xffe2a0, emisI: 0.9, rough: 0.2, opac: 0.92 });
      });
    },
    aparadorAbajur({ B, C, S, L }) {   // aparador de madeira com abajur, livros e um vasinho
      const mad = { map: texMadeira(), rough: 0.5 };
      [[0.15, 0.25], [L - 0.21, 0.25], [0.15, 0.69], [L - 0.21, 0.69]].forEach(([u, v]) => B(u, v, 0, 0.06, 0.06, 0.62, '#3a2a1f'));
      B(0.1, 0.2, 0.62, L - 0.2, 0.6, 0.06, '#8a5a3a', mad);
      B(0.14, 0.24, 0.28, L - 0.28, 0.52, 0.04, '#8a5a3a', mad);                                // prateleira de baixo
      C(0.45, 0.5, 0.68, 0.09, 0.06, '#c9a24a', { metal: 0.8, rough: 0.3 });
      C(0.45, 0.5, 0.74, 0.02, 0.42, '#c9a24a', { metal: 0.8, rough: 0.3 });
      C(0.45, 0.5, 1.08, 0.2, 0.26, '#f3e7c9', { geo: GEO.cone, emis: 0xffd98a, emisI: 0.7, rough: 0.9 });
      [['#2b5fa8', 0], ['#e84a5f', 0.05], ['#f2c14e', 0.1]].forEach(([c, d], i) => B(1.0 + i * 0.09, 0.35, 0.68, 0.07, 0.3, 0.26 - d, c, { rough: 0.7 }));
      C(1.55, 0.5, 0.68, 0.08, 0.16, '#f2efe8', { rough: 0.4 }); S(1.55, 0.5, 0.9, 0.1, '#4f9d55', { geo: GEO.esferaLow, flat: true });
      [['#7b61ff', 0.4], ['#2fb36d', 0.9], ['#d9b382', 1.4]].forEach(([c, u]) => B(u, 0.3, 0.32, 0.3, 0.4, 0.2, c, { map: texTecido(), rough: 0.9 }));   // cestos
    },
    lanternaPedra({ S }) {   // v2.25: lanterna japonesa sextavada, com beiral de pontas viradas e janelas acesas
      const pedra = { rough: 0.95 }, a = '#a3a097', b = '#8f8c83';
      const sexto = (perfilV, ponta = 0) => { let g = new T3.LatheGeometry(perfilV.map(([r, y]) => new T3.Vector2(r, y)), 12); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), canto = Math.round(Math.atan2(x, z) / (Math.PI / 6)) % 2 === 0; if (!canto) { p.setX(i, x * 0.866); p.setZ(i, z * 0.866); } else if (ponta && r > 0.3) p.setY(i, p.getY(i) + ponta); } g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
      const peca = (z, perfilV, c, ponta) => S(0.5, 0.5, z, 1, c, { ...pedra, geo: sexto(perfilV, ponta) });
      peca(0, [[0.36, 0], [0.36, 0.07], [0.3, 0.1], [0.2, 0.15], [0, 0.15]], b);
      vasoTorno((u, v, z, r, c, o) => S(u, v, z + 0.14, r, c, o), [[0.13, 0], [0.1, 0.06], [0.09, 0.22], [0.115, 0.25], [0.115, 0.29], [0.09, 0.32], [0.1, 0.48], [0.14, 0.52]], a, pedra);
      peca(0.65, [[0.12, 0], [0.31, 0.08], [0.31, 0.13], [0, 0.13]], b);
      peca(0.78, [[0.2, 0], [0.2, 0.26], [0, 0.26]], '#6f6c64');
      const luz = []; for (let i = 0; i < 6; i++) { const q = (i + 0.5) * Math.PI / 3, m = S(0.5 + Math.sin(q) * 0.176, 0.5 + Math.cos(q) * 0.176, 0.91, 1, '#ffdf9a', { geo: GEO.box, emis: 0xffc861, emisI: 1.1, sombra: false }); m.scale.set(0.125, 0.17, 0.012); m.rotation.y = q; luz.push(m); const k = i * Math.PI / 3, o = S(0.5 + Math.sin(k) * 0.2, 0.5 + Math.cos(k) * 0.2, 0.91, 1, a, { ...pedra, geo: GEO.box }); o.scale.set(0.05, 0.26, 0.05); o.rotation.y = k; }
      acender(luz, 0xffc861, 1.1);
      peca(1.03, [[0, 0], [0.43, 0.015], [0.44, 0.055], [0.3, 0.1], [0.17, 0.19], [0.09, 0.27], [0, 0.28]], a, 0.045);
      vasoTorno((u, v, z, r, c, o) => S(u, v, z + 1.29, r, c, o), [[0.06, 0], [0.075, 0.03], [0.045, 0.05], [0.07, 0.09], [0.055, 0.14], [0, 0.2]], b, pedra);
      [[0.24, 0.72, 0.03, 0.09], [0.78, 0.66, 0.02, 0.07], [0.34, 0.8, 0.02, 0.06]].forEach(([u, v, z, r]) => { const m = S(u, v, z, 1, '#7aa35a', { geo: GEO.esferaLow, rough: 1 }); m.scale.set(r, r * 0.5, r); });   // musgo
    },
    totemMarca({ B, S }) {   // v2.25: totem com painel aceso dos dois lados, topo arredondado e base de metal
      const f = new T3.Shape(), l = 0.25, h = 1.95, r = 0.12; f.moveTo(-l, 0); f.lineTo(l, 0); f.lineTo(l, h - r); f.quadraticCurveTo(l, h, l - r, h); f.lineTo(-l + r, h); f.quadraticCurveTo(-l, h, -l, h - r); f.closePath();
      const corpo = new T3.ExtrudeGeometry(f, { depth: 0.16, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }); corpo.translate(0, 0, -0.08);
      B(0.16, 0.26, 0, 0.68, 0.48, 0.05, '#c9ced6', { metal: 0.7, rough: 0.3 }); B(0.2, 0.3, 0.05, 0.6, 0.4, 0.03, '#2b2f36', { metal: 0.4 });
      S(0.5, 0.5, 0.08, 1, '#23262d', { geo: corpo, rough: 0.35 });
      const arte = quadroVivo('totemArte', 160, 640, g => {
        const d = g.createLinearGradient(0, 0, 0, 640); d.addColorStop(0, '#ffb63d'); d.addColorStop(0.55, '#ff8a1f'); d.addColorStop(1, '#e8602a'); g.fillStyle = d; g.fillRect(0, 0, 160, 640);
        g.fillStyle = 'rgba(255,255,255,.16)'; [0, 1, 2].forEach(i => { g.beginPath(); g.moveTo(0, 330 + i * 90); g.lineTo(160, 250 + i * 90); g.lineTo(160, 290 + i * 90); g.lineTo(0, 370 + i * 90); g.fill(); });
        g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(80, 120, 54, 0, 7); g.fill();
        g.fillStyle = '#e8702a'; g.beginPath(); g.moveTo(46, 146); g.lineTo(42, 98); g.lineTo(62, 118); g.lineTo(80, 86); g.lineTo(98, 118); g.lineTo(118, 98); g.lineTo(114, 146); g.fill();   // coroa
        g.fillStyle = '#fff6e0'; [[34, 214, 92, 14], [48, 240, 64, 9]].forEach(q => g.fillRect(...q));
        [[36, 70], [66, 104], [96, 146]].forEach(([x, a]) => g.fillRect(x, 560 - a, 24, a)); g.fillRect(30, 568, 100, 6);   // gráfico subindo
      });
      [0.402, 0.598].forEach((v, i) => { const m = B(0.29, v - 0.003, 0.22, 0.42, 0.006, 1.7, '#ffffff', { emis: 0xffffff, emisI: 0.55, sombra: false, arred: false }); if (!i) m.rotation.y = Math.PI; arte(m); });
    },
    cavalete({ B, S }) {   // quadro num cavalete de madeira (v2.24: pernas abertas para baixo, como um cavalete)
      const mad = { map: texMadeira(), rough: 0.6 }, cor = '#a8743f';
      [[0.16, 0.45], [0.84, 0.55]].forEach(([u, ut]) => tubo(S, [[u, 0.68, 0.01], [ut, 0.42, 1.72]], 0.026, cor, mad, 0.022, 2));
      tubo(S, [[0.5, 0.1, 0.01], [0.5, 0.42, 1.66]], 0.026, cor, mad, 0.022, 2);
      B(0.42, 0.38, 1.62, 0.16, 0.08, 0.07, cor, mad);
      tubo(S, [[0.22, 0.63, 0.34], [0.78, 0.63, 0.34]], 0.016, cor, mad, 0.016, 1);
      B(0.16, 0.56, 0.6, 0.68, 0.12, 0.04, cor, mad);                                         // apoio da tela
      const pint = quadroVivo('pintura', 192, 224, g => {   // paisagem: sol, morros e mar
        g.fillStyle = '#ffd9a0'; g.fillRect(0, 0, 192, 224); g.fillStyle = '#ffb35c'; g.fillRect(0, 70, 192, 60);
        g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(128, 78, 24, 0, 7); g.fill();
        [['#7b6fb0', 96, 0], ['#3f8f8a', 118, 60], ['#2f7a55', 140, 130]].forEach(([c, y, d]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 160); for (let x = 0; x <= 192; x += 6) g.lineTo(x, y + Math.sin((x + d) / 26) * 14); g.lineTo(192, 160); g.fill(); });
        g.fillStyle = '#2f86b8'; g.fillRect(0, 152, 192, 72); g.fillStyle = 'rgba(255,240,190,.8)'; for (let i = 0; i < 9; i++) g.fillRect(112 + (i * 17 % 26) - 8, 158 + i * 7, 22 + (i * 7 % 14), 3);
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(52, 190); g.lineTo(52, 160); g.lineTo(74, 186); g.fill(); g.fillStyle = '#7a3b2a'; g.fillRect(40, 190, 36, 6);
      });
      B(0.18, 0.575, 0.64, 0.64, 0.035, 0.75, '#fbf7ee', { rough: 0.9 });                         // tela
      pint(B(0.2, 0.61, 0.66, 0.6, 0.006, 0.71, '#ffffff', { rough: 0.9, sombra: false }));
      B(0.44, 0.46, 1.39, 0.12, 0.16, 0.05, cor, mad);                                         // trava de cima
    },
    espelhoChao({ S }) {   // v2.25: espelho em arco inclinado, moldura dourada com friso e apoio atrás
      const ouro = { metal: 0.8, rough: 0.28 }, arco = (l, z0, z1, f = new T3.Shape()) => { f.moveTo(-l, z0); f.lineTo(l, z0); f.lineTo(l, z1); f.absarc(0, z1, l, 0, Math.PI); f.lineTo(-l, z0); return f; };
      const peca = (f, prof, w, cor, op) => { const g = new T3.ExtrudeGeometry(f, { depth: prof, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, w); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.7 + 0.5, p.getY(i) / 1.95); const m = S(0.5, 0.66, 0.02, 1, cor, { ...op, geo: g }); m.rotation.x = -0.11; return m; };
      const anel = (l, z0, z1, e) => { const f = arco(l, z0, z1); f.holes.push(arco(l - e, z0 + e, z1, new T3.Path())); return f; };
      peca(anel(0.35, 0, 1.58, 0.05), 0.06, 0, '#c9a24a', ouro); peca(anel(0.325, 0.025, 1.58, 0.014), 0.075, 0, '#ecd08a', ouro);
      peca(arco(0.33, 0.02, 1.58), 0.02, 0, '#6b4a2f', {});
      vidroEspelho(peca(arco(0.302, 0.048, 1.58), 0.006, 0.022, '#ffffff', { rough: 0.12, sombra: false }));
      [0.3, 0.7].forEach(u => tubo(S, [[u, 0.2, 0.012], [u, 0.5, 1.25]], 0.016, '#a9832f', ouro, 0.016, 1)); tubo(S, [[0.3, 0.3, 0.42], [0.7, 0.3, 0.42]], 0.012, '#a9832f', ouro, 0.012, 1);
    },
    tapeteRedondo({ S, L, D }) {   // v2.65: tapete de cordão enrolado: cada volta é um gomo, com faixas de cor e borda de alças
      const faixas = [['#2b7a78', 0, 3], ['#f3e7c9', 3, 5], ['#e0a54a', 5, 8], ['#f3e7c9', 8, 10], ['#c9744a', 10, 14], ['#e8d6b4', 14, 17]], p = 0.054;
      faixas.forEach(([c, a, b]) => { const pts = []; for (let k = b - 1; k >= a; k--) { if (k === b - 1) pts.push([(k + 1) * p, 0.004]); pts.push([(k + 0.82) * p, 0.02], [(k + 0.5) * p, 0.027], [(k + 0.18) * p, 0.02], [k * p, 0.011]); } S(L / 2, D / 2, 0, 1, c, { rough: 1, sombra: false, geo: new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), 44) }); });
      const n = 30; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, m = S(L / 2 + Math.sin(a) * 0.925, D / 2 + Math.cos(a) * 0.925, 0.012, 1, i % 2 ? '#c9744a' : '#e8d6b4', { rough: 1, sombra: false, geo: GEO.tacha }); m.scale.set(0.05, 0.012, 0.042); m.rotation.y = a; }
    },
    // ---------- v2.39: itens de parede (a parede fica em v = 0; não ocupam o chão) ----------
    quadroAbstrato({ B }) {   // tela grande com moldura de madeira clara, manchas de cor e luz de galeria em cima
      B(0.1, 0.01, 1.18, 0.8, 0.05, 0.9, '#c9a46a', { map: texMadeira(), rough: 0.5 });
      const tela = B(0.14, 0.055, 1.22, 0.72, 0.012, 0.82, '#ffffff', { rough: 0.85 });
      quadroVivo('abstratoTex', 256, 288, c => {
        c.fillStyle = '#f4efe4'; c.fillRect(0, 0, 256, 288);
        [['#e86a4a', 70, 90, 64], ['#2b7a78', 170, 120, 78], ['#f2c14e', 110, 200, 52], ['#1f2a4d', 190, 230, 34]].forEach(([k, x, y, r]) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
        c.strokeStyle = '#1f2a4d'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 250); c.bezierCurveTo(90, 160, 150, 300, 236, 40); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(30, 30, 60, 8);
      })(tela);
      B(0.32, 0.01, 2.17, 0.36, 0.04, 0.03, '#2b2d31', { metal: 0.5, rough: 0.4 });                 // luz de galeria
      B(0.3, 0.05, 2.12, 0.4, 0.07, 0.05, '#2b2d31', { metal: 0.5, rough: 0.4 });
      B(0.33, 0.1, 2.115, 0.34, 0.012, 0.012, '#fff3c4', { emis: 0xffd27a, emisI: 1.2, sombra: false });
    },
    prateleiraParede({ B, C, S }) {   // duas prateleiras de madeira com mão-francesa, livros, vaso e porta-retrato
      const mad = { map: texMadeira(), rough: 0.55 }, cor = '#a5713f';
      [1.32, 1.82].forEach(z => {
        B(0.08, 0.01, z, 0.84, 0.24, 0.035, cor, mad);
        [0.16, 0.8].forEach(u => { B(u, 0.01, z - 0.14, 0.03, 0.03, 0.14, '#2b2d31', { metal: 0.5 }); B(u, 0.01, z - 0.03, 0.03, 0.18, 0.03, '#2b2d31', { metal: 0.5 }); });
      });
      [['#2b5fa8', 0.14, 0.22], ['#e84a5f', 0.2, 0.26], ['#f2c14e', 0.26, 0.2], ['#2fb36d', 0.32, 0.24], ['#7b61ff', 0.38, 0.21]].forEach(([k, u, h]) => B(u, 0.05, 1.355, 0.055, 0.17, h, k, { rough: 0.6 }));
      const livro = B(0.45, 0.05, 1.355, 0.055, 0.17, 0.22, '#ff9f1c', { rough: 0.6 }); livro.rotation.z = -0.35; livro.position.x += 0.04;
      vasoTorno(S, [[0, 0], [0.05, 0], [0.065, 0.08], [0.055, 0.12], [0, 0.11]], '#f2efe8').position.set(0.72, 1.355, 0.13);
      copaFolhas(S, [[0.72, 0.13, 1.53, 0.08]], { miolo: '#2f6b38', cores: ['#4f9d55', '#5fb567', '#3f8a4a'], n: 18, comp: 0.05, larg: 0.024, seed: 7 });
      B(0.2, 0.06, 1.855, 0.18, 0.025, 0.22, '#2b2d31', { rough: 0.5 });                           // porta-retrato
      B(0.22, 0.086, 1.875, 0.14, 0.004, 0.18, '#9fc6e0', { rough: 0.6, sombra: false });
      C(0.6, 0.13, 1.855, 0.07, 0.12, '#c97b55', { rough: 0.7 });                                  // pote de cerâmica
      S(0.78, 0.13, 1.9, 0.05, '#e0b84a', { metal: 0.7, rough: 0.3 });                             // bola dourada
    },
    tvParede({ B, C, S, L }) {   // v2.60: TV fina com luz de fundo, painel da semana, suporte articulado, canaleta do cabo e barra de som com tecido
      const m = L / 2, sem = { sombra: false }, pr = { rough: 0.35, metal: 0.2 };
      B(m - 0.22, 0.004, 1.42, 0.44, 0.02, 0.42, '#3a3d44', { metal: 0.5, rough: 0.4 }); B(m - 0.05, 0.02, 1.55, 0.1, 0.03, 0.14, '#23252a', pr);   // suporte
      [[0.16, 1.24, L - 0.32, 0.02], [0.16, 2.06, L - 0.32, 0.02]].forEach(([u, z, w, h]) => B(u, 0.012, z, w, 0.012, h, '#ffd9a0', { emis: 0xffb860, emisI: 0.9, ...sem }));   // fita de luz atrás
      B(0.1, 0.042, 1.2, L - 0.2, 0.026, 0.93, '#17191e', { ...pr, quina: 0.01 }); B(0.11, 0.0685, 1.205, L - 0.22, 0.004, 0.02, '#8b93a0', { metal: 0.5, rough: 0.35, ...sem }); B(m - 0.04, 0.0728, 1.211, 0.08, 0.001, 0.008, '#e9edf2', sem); C(L - 0.17, 0.0735, 1.215, 0.005, 0.002, '#e84a5f', { deitadoV: true, emis: 0xe84a5f, emisI: 1.2, ...sem });
      quadroVivo('tvParedeTex', 640, 310, c => {
        const d = c.createLinearGradient(0, 0, 640, 310), cx = (x, y, w, h) => { c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); }; d.addColorStop(0, '#1b2c54'); d.addColorStop(1, '#101a33'); c.fillStyle = d; c.fillRect(0, 0, 640, 310);
        c.fillStyle = '#fff'; c.font = '700 27px Nunito, sans-serif'; c.fillText('Painel da semana', 26, 42); c.fillStyle = '#ff9f1c'; c.fillRect(26, 54, 70, 5); c.fillStyle = '#2fd37a'; c.beginPath(); c.arc(606, 34, 7, 0, 7); c.fill();
        cx(24, 74, 340, 212); [70, 104, 88, 132, 118, 150, 168].forEach((h, i) => { const g = c.createLinearGradient(0, 270 - h, 0, 270); g.addColorStop(0, i === 6 ? '#4be08f' : '#5aa2ff'); g.addColorStop(1, i === 6 ? '#1f8f55' : '#2b5fc8'); c.fillStyle = g; c.beginPath(); c.roundRect(44 + i * 45, 270 - h, 28, h, 6); c.fill(); });
        cx(380, 74, 236, 100); c.lineWidth = 15; c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(432, 124, 31, 0, 7); c.stroke(); c.strokeStyle = '#ff9f1c'; c.lineCap = 'round'; c.beginPath(); c.arc(432, 124, 31, -1.57, 2.9); c.stroke(); c.fillStyle = '#4be08f'; c.font = '700 38px Nunito, sans-serif'; c.fillText('+18%', 490, 136);
        cx(380, 186, 236, 100); c.strokeStyle = '#ffc04d'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); [[398, 262], [436, 244], [474, 250], [512, 222], [552, 228], [596, 202]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(596, 202, 7, 0, 7); c.fill();
      })(B(0.12, 0.0686, 1.235, L - 0.24, 0.003, 0.87, '#ffffff', { emis: 0xffffff, emisI: 0.6, rough: 0.25, arred: false, ...sem }));
      B(m - 0.46, 0.012, 1.03, 0.92, 0.1, 0.085, '#23262c', { rough: 0.5, quina: 0.02 }); B(m - 0.43, 0.1125, 1.042, 0.86, 0.003, 0.061, '#4a4e58', { map: texTecido(), rough: 1, ...sem }); [-0.44, 0.425].forEach(u => B(m + u, 0.1128, 1.045, 0.012, 0.004, 0.055, '#c9a24a', { metal: 0.5, rough: 0.35, ...sem }));
      B(m - 0.025, 0.004, 0.16, 0.05, 0.018, 0.87, '#f1eee7', sem); B(m + 0.06, 0.004, 0.2, 0.13, 0.012, 0.09, '#f7f5f0', sem); [0.095, 0.145].forEach(u => C(m + u, 0.017, 0.245, 0.01, 0.003, '#8b8f97', { deitadoV: true, ...sem }));   // canaleta e tomada
    },
    diplomaParede({ B }) {   // três diplomas emoldurados em escadinha
      [[0.08, 1.62, 0.4, 0.3], [0.52, 1.7, 0.4, 0.3], [0.3, 1.24, 0.4, 0.3]].forEach(([u, z, w, h], i) => {
        B(u, 0.01, z, w, 0.035, h, '#2b2d31', { rough: 0.4 });
        const p = B(u + 0.04, 0.045, z + 0.04, w - 0.08, 0.004, h - 0.08, '#ffffff', { rough: 0.8, sombra: false });
        quadroVivo('diplomaTex', 160, 112, c => {
          c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, 160, 112); c.strokeStyle = '#c9a046'; c.lineWidth = 4; c.strokeRect(8, 8, 144, 96);
          c.fillStyle = '#1f2a4d'; c.fillRect(40, 26, 80, 8); c.fillStyle = '#8a8f99'; [46, 58, 70].forEach(y => c.fillRect(30, y, 100, 4));
          c.fillStyle = '#c0392b'; c.beginPath(); c.arc(124, 86, 10, 0, 7); c.fill();
        })(p);
        if (i === 2) B(u + w / 2 - 0.03, 0.04, z - 0.02, 0.06, 0.01, 0.04, '#c9a046', { metal: 0.7, rough: 0.3 });
      });
    },
    // ---------- v2.65: itens novos ----------
    jardineira({ B, S, L }) {   // floreira comprida de ripas com lavanda e capim
      const mad = { map: texMadeira(), rough: 0.6 };
      [0.14, L - 0.2].forEach(u => [0.3, 0.64].forEach(v => B(u, v, 0, 0.06, 0.06, 0.1, '#33363b', { metal: 0.4 })));
      for (let i = 0; i < 4; i++) { const z = 0.09 + i * 0.105, c = i % 2 ? '#b98350' : '#a97343'; [0.24, 0.72].forEach(v => B(0.1, v, z, L - 0.2, 0.04, 0.095, c, { ...mad, quina: 0.01 })); [0.1, L - 0.14].forEach(u => B(u, 0.26, z, 0.04, 0.48, 0.095, c, { ...mad, quina: 0.01 })); }
      [0.085, L - 0.145].forEach(u => [0.225, 0.715].forEach(v => B(u, v, 0.07, 0.06, 0.06, 0.46, '#8a5a34', mad))); B(0.14, 0.27, 0.42, L - 0.28, 0.46, 0.03, '#4b3826');
      const tufos = []; for (let u = 0.3, i = 0; u < L - 0.2; u += 0.235, i++) tufos.push([u, 0.42 + (i % 2) * 0.16, 0.5, 0.13]);
      copaFolhas(S, tufos, { miolo: '#5f8560', cores: ['#7fa678', '#8fb588', '#6c9468'], n: 20, comp: 0.075, larg: 0.018, seed: 23 });
      const p = S(0.5, 0.5, 0.45, 0.01, '#4b3826', { sombra: false });
      tufos.forEach(([u, v], i) => { for (let k = 0; k < 9; k++) { const a = k * 2.4 + i, r = 0.02 + k * 0.012, h = 0.26 + ((k * 7 + i * 3) % 5) * 0.022, x = u + Math.sin(a) * r, y = v + Math.cos(a) * r, x1 = x + Math.sin(a) * r * 0.9, y1 = y + Math.cos(a) * r * 0.9;
        tubo(S, [[x, y, 0.5], [x1, y1, 0.5 + h]], 0.006, '#7f9f68', { sombra: false }, 0.005, 1); [0, 1, 2].forEach(q => S(x1, y1, 0.5 + h + q * 0.032, 0.02 - q * 0.004, ['#8468cc', '#9c82de', '#6f54b8'][(k + q) % 3], { geo: GEO.tacha, sz: 1.2, sombra: false })); } });
      copaBalanca(p, 0.46, 0.45, 0.012);
    },
    ficusLira({ C, S }) {   // figueira-lira: tronco fino, folhas largas em espiral, cesto trançado
      const cesto = vasoTorno(S, [[0, 0], [0.19, 0], [0.225, 0.08], [0.24, 0.2], [0.232, 0.33], [0.215, 0.38], [0.2, 0.38], [0.195, 0.33]], '#d6ab6c', { map: texTecido(), rough: 0.95 });
      [0.05, 0.13, 0.21, 0.29].forEach((z, i) => S(0.5, 0.5, z, 1, i % 2 ? '#f0dcb4' : '#b98a4c', { geo: aroDeitado([0.215, 0.236, 0.242, 0.238][i], 0.012, 5, 30), rough: 0.95 }));
      [0, Math.PI].forEach(a => { const s = Math.cos(a); tubo(S, [[0.5 + s * 0.225, 0.42, 0.3], [0.5 + s * 0.29, 0.5, 0.36], [0.5 + s * 0.225, 0.58, 0.3]], 0.014, '#b98a4c', { rough: 0.95 }, 0.014, 10); });
      C(0.5, 0.5, 0.33, 0.2, 0.02, '#4b3826'); tubo(S, [[0.5, 0.5, 0.33], [0.47, 0.51, 0.7], [0.52, 0.49, 1.05], [0.5, 0.5, 1.5]], 0.026, '#7a5c3e', { rough: 0.9 }, 0.014); tubo(S, [[0.51, 0.49, 0.95], [0.6, 0.55, 1.15], [0.64, 0.58, 1.34]], 0.017, '#7a5c3e', { rough: 0.9 }, 0.01);
      const lira = forma('folhaLira', () => { const f = new T3.Shape(); f.moveTo(0, 0); f.bezierCurveTo(0.3, 0.05, 0.16, 0.36, 0.32, 0.55); f.bezierCurveTo(0.46, 0.85, 0.2, 1.02, 0, 0.98); f.bezierCurveTo(-0.2, 1.02, -0.46, 0.85, -0.32, 0.55); f.bezierCurveTo(-0.16, 0.36, -0.3, 0.05, 0, 0); const g = new T3.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false, curveSegments: 5 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.4 * y * y - 0.5 * Math.abs(x) + 0.05 * Math.sin(y * 14)); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); return compartilhar(g); });
      for (let i = 0; i < 23; i++) { const ramo = i > 17, k = ramo ? (i - 18) / 5 : i / 18, a = i * 2.4, z = ramo ? 1.12 + k * 0.24 : 0.72 + k * 0.8, u = ramo ? 0.6 + k * 0.04 : 0.5, v = ramo ? 0.55 + k * 0.03 : 0.5, f = S(u + Math.sin(a) * 0.03, v + Math.cos(a) * 0.03, z, 1, ['#3f8f45', '#4fa552', '#357c3e', '#62b660'][i % 4], { rough: 0.45, geo: lira }); f.scale.setScalar(ramo ? 0.24 : 0.33 - k * 0.09); f.rotation.order = 'YXZ'; f.rotation.set(0.1 - k * 0.85, a, 0); }
      copaBalanca(cesto, 0.6, 0.4, 0.018);
    },
    suportePlantas({ B, C, S }) {   // escadinha de três degraus com vasos variados
      const mad = { map: texMadeira(), rough: 0.55 };
      [0.12, 0.82].forEach(u => { [[0.12, 1.02], [0.4, 0.68], [0.68, 0.34]].forEach(([v, h]) => B(u, v, 0, 0.045, 0.045, h, '#8a5a34', mad)); B(u, 0.12, 0.08, 0.045, 0.6, 0.04, '#8a5a34', mad); });
      [[0.06, 1.0], [0.34, 0.66], [0.62, 0.32]].forEach(([v, z]) => { [0, 0.095, 0.19].forEach(k => B(0.08, v + k, z, 0.84, 0.085, 0.03, k ? '#c28d58' : '#b5804c', { ...mad, quina: 0.01 })); });
      const vaso = (u, v, z, r, h, cor) => { S(u, v, z, 1, cor, { rough: 0.6, geo: new T3.LatheGeometry([[0, 0], [r * 0.7, 0], [r, h * 0.9], [r * 1.08, h * 0.9], [r * 1.08, h], [r * 0.9, h]].map(([a, b]) => new T3.Vector2(a, b)), 18) }); C(u, v, z + h * 0.88, r * 0.92, 0.012, '#4b3826', { sombra: false }); };
      vaso(0.27, 0.2, 1.03, 0.085, 0.13, '#f2efe8'); vaso(0.7, 0.2, 1.03, 0.095, 0.15, '#3f8f9a'); vaso(0.3, 0.48, 0.69, 0.095, 0.14, '#d9714f'); vaso(0.73, 0.48, 0.69, 0.08, 0.12, '#e3a645'); vaso(0.26, 0.76, 0.35, 0.08, 0.11, '#7b9bb5'); vaso(0.68, 0.76, 0.35, 0.1, 0.14, '#f2efe8');
      copaFolhas(S, [[0.27, 0.2, 1.24, 0.1], [0.73, 0.48, 0.87, 0.085]], { miolo: '#2f6b38', cores: ['#3fa34d', '#57c065', '#7cc46a'], n: 26, comp: 0.055, larg: 0.026, seed: 9 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7; tubo(S, [[0.7, 0.2, 1.16], [0.7 + Math.sin(a) * 0.09, 0.2 + Math.cos(a) * 0.09, 1.34 + (i % 3) * 0.05], [0.7 + Math.sin(a) * 0.2, 0.2 + Math.cos(a) * 0.17, 1.26 + (i % 3) * 0.05]], 0.012, i % 2 ? '#6fbf62' : '#4fa552', { rough: 0.6 }, 0.003, 8); }
      for (let i = 0; i < 7; i++) { const a = i * 0.9 - 0.4, l = 0.16 + (i % 3) * 0.06; tubo(S, [[0.3, 0.48, 0.83], [0.3 + Math.sin(a) * 0.11, 0.48 + Math.abs(Math.cos(a)) * 0.12, 0.84], [0.3 + Math.sin(a) * 0.13, 0.49 + Math.abs(Math.cos(a)) * 0.15, 0.84 - l]], 0.006, '#5f9a50', {}, 0.004, 6); [0.3, 0.55, 0.8, 1].forEach(k => S(0.3 + Math.sin(a) * 0.13, 0.49 + Math.abs(Math.cos(a)) * 0.15, 0.85 - l * k, 0.022, k % 0.5 ? '#7cc46a' : '#5fae58', { geo: GEO.esferaLow })); }
      copaFolhas(S, [[0.68, 0.76, 0.55, 0.11]], { miolo: '#3a7a3f', cores: ['#4fa552', '#6fbf62'], n: 18, comp: 0.05, larg: 0.03, seed: 4 }); for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.03 + i * 0.009; S(0.68 + Math.sin(a) * r, 0.76 + Math.cos(a) * r, 0.655 - r * 0.45, 0.026, i % 2 ? '#e84a7f' : '#f58ab0', { geo: GEO.esferaLow, sombra: false }); }
      for (let i = 0; i < 6; i++) { const m = S(0.26 + Math.sin(i * 1.05) * 0.04, 0.76 + Math.cos(i * 1.05) * 0.04, 0.485, 0.04, '#8fc3a5', { geo: GEO.esferaLow, sz: 1.3 }); m.rotation.set(Math.cos(i * 1.05) * 0.7, 0, -Math.sin(i * 1.05) * 0.7); } S(0.26, 0.76, 0.5, 0.036, '#a8d6ba', { geo: GEO.esferaLow, sz: 1.3 });
    },
    carrinhoFlores({ B, C, S }) {   // carrinho de florista: toldo listrado, baldes com buquês e duas rodas de raios
      const mad = { map: texMadeira(), rough: 0.55 }, ferro = { metal: 0.5, rough: 0.4 };
      B(0.12, 0.2, 0.4, 0.76, 0.56, 0.05, '#4f9a84'); B(0.12, 0.74, 0.28, 0.76, 0.03, 0.17, '#5fae97'); B(0.12, 0.19, 0.28, 0.76, 0.03, 0.17, '#5fae97'); [0.12, 0.85].forEach(u => B(u, 0.2, 0.28, 0.03, 0.56, 0.17, '#4f9a84')); for (let i = 0; i < 5; i++) S(0.2 + i * 0.15, 0.775, 0.36, 0.022, '#f7f0de', { geo: GEO.esferaLow, sy: 0.3, sombra: false });
      [0.13, 0.86].forEach(u => { S(u + (u < 0.5 ? -0.03 : 0.03), 0.5, 0.21, 1, '#7a5233', { geo: forma('rodaFlor', () => { const g = new T3.TorusGeometry(0.19, 0.018, 7, 28); g.rotateY(Math.PI / 2); return compartilhar(g); }) }); const x = u + (u < 0.5 ? -0.03 : 0.03); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; tubo(S, [[x, 0.5 - Math.cos(a) * 0.18, 0.21 - Math.sin(a) * 0.18], [x, 0.5 + Math.cos(a) * 0.18, 0.21 + Math.sin(a) * 0.18]], 0.009, '#a5713f', {}, 0.009, 1); } S(x, 0.5, 0.21, 0.035, '#c9a24a', { geo: GEO.esferaLow, metal: 0.6 }); });
      [0.18, 0.8].forEach(u => { B(u, 0.22, 0.45, 0.025, 0.025, 1.12, '#f7f0de'); B(u, 0.7, 0.45, 0.025, 0.025, 0.98, '#f7f0de'); }); [0.25, 0.75].forEach(u => tubo(S, [[u, 0.2, 0.36], [u, 0.08, 0.42], [u, 0.02, 0.56]], 0.016, '#7a5233', {}, 0.016, 6)); B(0.22, 0.01, 0.55, 0.56, 0.03, 0.03, '#7a5233', mad);
      const toldo = []; for (let i = 0; i < 7; i++) { const w = 0.88 / 7; toldo.push(B(0.06 + i * w, 0, -0.012, w + 0.001, 0.72, 0.024, i % 2 ? '#fff7ea' : '#e8708a', { quina: 0.005 })); toldo.push(B(0.06 + i * w, 0.7, -0.09, w + 0.001, 0.018, 0.09, i % 2 ? '#fff7ea' : '#e8708a', { quina: 0.005 })); } fixo(pivo(toldo, 0, 1.58, 0.14, 0.2));
      const balde = (u, v, z, r, h, cor) => { S(u, v, z, 1, cor, { rough: 0.45, metal: 0.25, geo: new T3.LatheGeometry([[0, 0], [r * 0.78, 0], [r, h], [r * 1.06, h], [r * 1.06, h + 0.012], [r * 0.9, h]].map(([a, b]) => new T3.Vector2(a, b)), 16) }); };
      [[0.28, 0.34, 0.6, ['#e84a5f', '#ff8a94'], '#c9d3d6'], [0.52, 0.32, 0.64, ['#f7c948', '#ffe08a'], '#9fc0c8'], [0.74, 0.35, 0.6, ['#9c82de', '#c2b0f0'], '#c9d3d6'], [0.3, 0.6, 0.5, ['#ffffff', '#ffe9f0'], '#9fc0c8'], [0.54, 0.61, 0.52, ['#ff9f5a', '#ffc08a'], '#c9d3d6'], [0.75, 0.6, 0.48, ['#f58ab0', '#e85a90'], '#9fc0c8']].forEach(([u, v, z, cs, cb], q) => {
        balde(u, v, 0.45, 0.085, 0.16, cb); copaFolhas(S, [[u, v, z + 0.06, 0.1]], { miolo: '#3a7a3f', cores: ['#4fa552', '#6fbf62'], n: 9, comp: 0.06, larg: 0.028, seed: 3 + q });
        for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.018 + i * 0.011; const f = S(u + Math.sin(a) * r, v + Math.cos(a) * r, z + 0.16 - r * 0.55, 0.036, cs[i % 2], { geo: GEO.esferaLow, sz: 0.75 }); S(f.position.x, f.position.z, f.position.y + 0.022, 0.012, i % 2 ? '#fff3b0' : '#e0a030', { geo: GEO.tacha, sombra: false }); } });
    },
    barracaFesta({ B, C, S }) {   // v2.67 · A festa da rua: barraca de madeira com toldo em duas águas, bandeirinhas, bolos no balcão e lampiões
      const mad = { map: texMadeira(), rough: 0.6 }, cores = ['#e84a5f', '#f7c948', '#2fb3a6', '#f58ab0', '#5a8fd6'];
      [[0.1, 0.16], [0.86, 0.16], [0.1, 0.78], [0.86, 0.78]].forEach(([u, v]) => { B(u, v, 0, 0.045, 0.045, v < 0.5 ? 1.62 : 1.5, '#8a5d3a', mad); });
      B(0.12, 0.72, 0.1, 0.76, 0.05, 0.6, '#c98a52', mad); for (let i = 1; i < 6; i++) B(0.12 + i * 0.127, 0.77, 0.1, 0.008, 0.006, 0.6, '#8a5d3a', { sombra: false });
      [0.12, 0.83].forEach(u => B(u, 0.2, 0.1, 0.05, 0.52, 0.6, '#b87a46', mad)); B(0.07, 0.52, 0.7, 0.86, 0.36, 0.045, '#e3b27a', mad); B(0.16, 0.2, 0.34, 0.68, 0.5, 0.03, '#b87a46', mad);
      B(0.12, 0.155, 0.1, 0.76, 0.02, 1.2, '#f3e3c3', { rough: 0.85 }); [0.35, 0.6].forEach(u => B(u, 0.145, 0.1, 0.03, 0.012, 1.2, '#8a5d3a', mad));   // fundo de lona clara
      const toldo = []; for (let i = 0; i < 7; i++) { const w = 0.96 / 7, cor = i % 2 ? '#fff7ea' : '#e84a5f';
        toldo.push(B(0.02 + i * w, 0, 0, w + 0.001, 0.78, 0.022, cor, { quina: 0.005, rough: 0.8 })); toldo.push(B(0.02 + i * w, 0.76, -0.1, w + 0.001, 0.018, 0.11, cor, { quina: 0.005, rough: 0.8 })); toldo.push(S(0.02 + (i + 0.5) * w, 0.77, -0.1, w * 0.48, cor, { geo: GEO.esferaLow, sz: 0.12, sy: 0.55, rough: 0.8 })); }
      fixo(pivo(toldo, 0, 1.66, 0.12, 0.17));
      // corda com bandeirinhas entre os postes da frente
      const ponto = q => [0.1 + q * 0.8, 0.86, 1.3 - Math.sin(q * Math.PI) * 0.11]; tubo(S, [0, 0.25, 0.5, 0.75, 1].map(ponto), 0.006, '#7a5233', {}, 0.006, 16);
      const tri = forma('bandeirinhaFesta', () => { const s = new T3.Shape(); s.moveTo(-0.045, 0); s.lineTo(0.045, 0); s.lineTo(0.045, -0.12); s.lineTo(0, -0.082); s.lineTo(-0.045, -0.12); s.closePath(); return compartilhar(new T3.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })); });
      for (let i = 0; i < 7; i++) { const [u, v, z] = ponto((i + 0.5) / 7); S(u, v, z, 1, cores[i % 5], { geo: tri, rough: 0.8, sombra: false }); }
      // balcão: bolo com fatia, tortinhas e jarra de suco
      C(0.28, 0.7, 0.745, 0.03, 0.06, '#fff7ea'); C(0.28, 0.7, 0.8, 0.125, 0.014, '#fff7ea'); C(0.28, 0.7, 0.814, 0.1, 0.075, '#c9824a'); C(0.28, 0.7, 0.889, 0.103, 0.022, '#f7a8bd'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; S(0.28 + Math.sin(a) * 0.075, 0.7 + Math.cos(a) * 0.075, 0.918, 0.016, '#d9304a', { geo: GEO.esferaLow, sombra: false }); }
      B(0.44, 0.6, 0.745, 0.2, 0.2, 0.014, '#8a5d3a', mad); [[0.49, 0.65], [0.59, 0.65], [0.49, 0.75], [0.59, 0.75]].forEach(([u, v], i) => { C(u, v, 0.759, 0.036, 0.03, '#e0a960'); S(u, v, 0.792, 0.03, ['#d9304a', '#f7c948', '#7a4fb0', '#f7c948'][i], { geo: GEO.esferaLow, sy: 0.5, sombra: false }); });
      C(0.76, 0.66, 0.745, 0.055, 0.17, '#f7a53a', { rough: 0.25 }); C(0.76, 0.66, 0.915, 0.058, 0.012, '#fff7ea'); [[0.72, 0.8], [0.81, 0.79]].forEach(([u, v]) => { C(u, v, 0.745, 0.026, 0.07, '#fff7ea'); });
      // dois lampiões de papel sob o toldo
      [[0.3, '#ffd98a'], [0.7, '#ffb98a']].forEach(([u, cor]) => { tubo(S, [[u, 0.42, 1.58], [u, 0.42, 1.44]], 0.005, '#7a5233', {}, 0.005, 1); S(u, 0.42, 1.36, 0.085, cor, { sy: 0.95, brilho: 0.55, rough: 0.7 }); C(u, 0.42, 1.435, 0.03, 0.014, '#7a5233', { sombra: false }); C(u, 0.42, 1.275, 0.03, 0.014, '#7a5233', { sombra: false }); });
    },
    cadeiraSuspensa({ C, S }) {   // cadeira-ovo de vime pendurada num arco, com almofada
      const vime = { rough: 0.85 }, fe = { metal: 0.5, rough: 0.4 };
      S(0.5, 0.47, 0.03, 1, '#33363b', { ...fe, geo: aroDeitado(0.36, 0.022, 8, 40) }); tubo(S, [[0.5, 0.11, 0.03], [0.5, 0.03, 0.5], [0.5, 0.03, 1.25], [0.5, 0.14, 1.78], [0.5, 0.36, 1.98], [0.5, 0.5, 1.9]], 0.026, '#33363b', fe, 0.022, 28); tubo(S, [[0.18, 0.31, 0.03], [0.4, 0.13, 0.05], [0.5, 0.1, 0.1]], 0.018, '#33363b', fe, 0.016, 8); tubo(S, [[0.82, 0.31, 0.03], [0.6, 0.13, 0.05], [0.5, 0.1, 0.1]], 0.018, '#33363b', fe, 0.016, 8);
      tubo(S, [[0.5, 0.5, 1.92], [0.5, 0.5, 1.7]], 0.01, '#c9a24a', fe, 0.01, 1); S(0.5, 0.5, 1.9, 0.03, '#c9a24a', { ...fe, geo: GEO.esferaLow });
      const cz = 1.02, ry = 0.7, rx = 0.45, abre = 1.3, pt = (a, h) => { const y = Math.cos(h), k = Math.sin(h) * rx * (1 + 0.12 * -y); return [0.5 + Math.sin(a) * k, 0.5 + Math.cos(a) * k * 0.92, cz + y * ry]; };
      const largura = h => { const y = Math.cos(h); return y > 0.8 ? 0 : y < -0.72 ? 0 : abre; };   // a boca do ovo fica virada para a frente
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, pts = []; const f = Math.abs(a > Math.PI ? a - Math.PI * 2 : a); for (let k = 0; k <= 12; k++) { const h = 0.05 + k / 12 * 3.04; if (f >= largura(h)) pts.push(pt(a, h)); else if (pts.length > 1) { tubo(S, pts, 0.0095, i % 2 ? '#d6ab6c' : '#c79857', vime, 0.0095, pts.length * 2); pts.length = 0; } else pts.length = 0; } if (pts.length > 1) tubo(S, pts, 0.0095, i % 2 ? '#d6ab6c' : '#c79857', vime, 0.0095, pts.length * 2); }
      for (let k = 1; k < 12; k++) { const h = 0.05 + k / 12 * 3.04, l = largura(h), pts = []; for (let q = 0; q <= 14; q++) pts.push(pt(l + (Math.PI * 2 - 2 * l) * q / 14, h)); tubo(S, pts, 0.0085, '#c08d4c', vime, 0.0085, 24); }
      const boca = []; for (let q = 0; q <= 20; q++) { const h = 0.64 + (2.375 - 0.64) * (q <= 10 ? q / 10 : (20 - q) / 10), s = q <= 10 ? 1 : -1, w = abre * Math.pow(Math.sin(Math.PI * (q <= 10 ? q / 10 : (20 - q) / 10)), 0.35); boca.push(pt(s * w, h)); } tubo(S, boca, 0.021, '#b17f42', vime, 0.021, 54);
      const f = S(0.5, 0.52, 0.45, 1, '#f3ead8', { map: texTecido(), rough: 0.95, geo: almofadaGeo() }); f.scale.set(0.31, 0.075, 0.29); const e = S(0.5, 0.24, 0.82, 1, '#f3ead8', { map: texTecido(), rough: 0.95, geo: almofadaGeo() }); e.scale.set(0.25, 0.06, 0.28); e.rotation.x = Math.PI / 2 - 0.12; const al = S(0.68, 0.38, 0.62, 1, '#4f9a84', { map: texTecido(), rough: 0.95, geo: almofadaGeo() }); al.scale.set(0.13, 0.045, 0.12); al.rotation.set(Math.PI / 2 - 0.4, 0, 0.2);
    },
    namoradeira({ C, S, L }) {   // sofá de dois lugares em veludo, encosto em concha com gomos e pés dourados
      const vel = { rough: 0.85, map: texTecido() }, cor = '#2f7a6d', esc = '#27685d', ouro = { metal: 0.7, rough: 0.3 };
      [[0.3, 0.3], [L - 0.3, 0.3], [0.32, 0.74], [L - 0.32, 0.74]].forEach(([u, v]) => { C(u, v, 0, 0.022, 0.17, '#c9a24a', ouro); });
      const base = new T3.Shape(), r = 0.3; base.moveTo(0.14 + r, 0.14); base.lineTo(L - 0.14 - r, 0.14); base.quadraticCurveTo(L - 0.12, 0.14, L - 0.12, 0.14 + r); base.lineTo(L - 0.12, 0.7); base.quadraticCurveTo(L - 0.12, 0.88, L - 0.32, 0.88); base.lineTo(0.32, 0.88); base.quadraticCurveTo(0.12, 0.88, 0.12, 0.7); base.lineTo(0.12, 0.14 + r); base.quadraticCurveTo(0.12, 0.14, 0.14 + r, 0.14);
      const chapa = (h, bis) => { const g = new T3.ExtrudeGeometry(base, { depth: h, bevelEnabled: true, bevelSize: -bis, bevelThickness: bis, bevelSegments: 3, curveSegments: 8 }); g.rotateX(Math.PI / 2); g.translate(0, h, 0); return g; };
      S(0, 0, 0.17, 1, esc, { ...vel, geo: chapa(0.15, 0.02) }); const as = S(L * 0.04, 0.045, 0.335, 1, cor, { ...vel, geo: chapa(0.09, 0.035) }); as.scale.set(0.92, 1, 0.92);
      const n = 23, am = []; { const cv = q => [q * (L / 2 - 0.17), Math.pow(Math.abs(q), 5) * 0.42]; let t0 = 0, ant = cv(-1); for (let i = 0; i <= 400; i++) { const q = i / 200 - 1, p = cv(q); t0 += Math.hypot(p[0] - ant[0], p[1] - ant[1]); am.push([t0, q]); ant = p; } }
      const borda = k => { const alvo = am[400][0] * k / (n - 1), q = (am.find(x => x[0] >= alvo - 1e-6) || am[400])[1], x = q * (L / 2 - 0.17), a = Math.pow(Math.abs(q), 5); return [L / 2 + x, 0.2 + a * 0.42, 0.93 - Math.pow(Math.abs(q), 2.6) * 0.26]; };
      for (let k = 0; k < n; k++) { const [u, v, z] = borda(k), h = z - 0.3, m = S(u, v, 0.3 + h / 2, 1, k % 2 ? cor : '#34867a', { ...vel, geo: GEO.esferaMed }); m.scale.set(0.06, h / 2 + 0.03, 0.066); }
      { const pos = [], idx = [], N = 44; for (let i = 0; i <= N; i++) { const [u, v, z] = borda(i / N * (n - 1)), e = u < L / 2 ? -1 : 1, dv = Math.min(1, Math.abs(u - L / 2) / (L / 2 - 0.17)) ** 6; pos.push(u + e * dv * 0.045, 0.19, v - 0.045 * (1 - dv), u + e * dv * 0.045, z - 0.03, v - 0.045 * (1 - dv)); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0).map((_, i) => i % 2 ? (i >> 1) % 2 : (i >> 2) / 8), 2)); g.setAttribute('normal', new T3.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => [0, 0.4, -0.9][i % 3]), 3)); g.setIndex(idx); S(0, 0, 0, 1, cor, { ...vel, geo: g }); }   // forro das costas
      const topo = []; for (let k = 0; k < n; k++) { const [u, v, z] = borda(k); topo.push([u, v - 0.035, z - 0.02]); } tubo(S, topo, 0.03, esc, vel, 0.03, 40);
      const costas = []; for (let k = 0; k < n; k++) { const [u, v] = borda(k); costas.push([u, v - 0.055, 0.3]); } tubo(S, costas, 0.022, '#c9a24a', ouro, 0.022, 40);
      [[0.42, '#e3a645', 0.25], [L - 0.42, '#f0dfc4', -0.25]].forEach(([u, c, g]) => { const a = S(u, 0.42, 0.56, 1, c, { map: texTecido(), rough: 0.95, geo: almofadaGeo() }); a.scale.set(0.15, 0.05, 0.14); a.rotation.set(Math.PI / 2 - 0.3, 0, g); });
    },
    abajurLateral({ B, C, S }) {   // mesinha redonda com gaveta, abajur de cúpula plissada, livros e xícara
      const mad = { map: texMadeira(), rough: 0.5 }, ouro = { metal: 0.75, rough: 0.3 };
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; tubo(S, [[0.5 + Math.sin(a) * 0.17, 0.5 + Math.cos(a) * 0.17, 0.5], [0.5 + Math.sin(a) * 0.27, 0.5 + Math.cos(a) * 0.27, 0]], 0.024, '#8a5a34', mad, 0.013, 1); }
      C(0.5, 0.5, 0.42, 0.27, 0.12, '#b5804c', mad); C(0.5, 0.5, 0.54, 0.31, 0.03, '#c28d58', mad); S(0.5, 0.5, 0.555, 1, '#a06d3c', { geo: aroDeitado(0.31, 0.015, 6, 36) }); B(0.38, 0.742, 0.445, 0.24, 0.03, 0.075, '#d6a26a', mad); S(0.5, 0.782, 0.482, 0.015, '#c9a24a', { ...ouro, geo: GEO.esferaLow });
      S(0.43, 0.42, 0.57, 1, '#e8825a', { rough: 0.35, geo: new T3.LatheGeometry([[0, 0], [0.07, 0], [0.075, 0.015], [0.05, 0.03], [0.095, 0.1], [0.1, 0.15], [0.07, 0.22], [0.025, 0.26], [0.02, 0.3]].map(([r, y]) => new T3.Vector2(r, y)), 24) }); C(0.43, 0.42, 0.86, 0.012, 0.1, '#c9a24a', ouro);
      const g = new T3.CylinderGeometry(0.13, 0.215, 0.27, 60, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.cos(a * 30); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); S(0.43, 0.42, 1.03, 1, '#fff0cf', { geo: g, emis: 0xffd08a, emisI: 0.5, rough: 0.9 }); C(0.43, 0.42, 1.155, 0.128, 0.008, '#ffe9bd', { emis: 0xffd08a, emisI: 0.8 }); [[0.215, 0.895], [0.131, 1.163]].forEach(([r, z]) => S(0.43, 0.42, z, 1, '#c98a4a', { geo: aroDeitado(r, 0.007, 5, 40) })); S(0.43, 0.42, 1.185, 0.018, '#c9a24a', { ...ouro, geo: GEO.esferaLow });
      B(0.58, 0.46, 0.57, 0.17, 0.12, 0.03, '#2f6d8f'); B(0.59, 0.465, 0.6, 0.15, 0.115, 0.025, '#e84a5f'); C(0.56, 0.68, 0.57, 0.05, 0.008, '#f7f5ef'); C(0.56, 0.68, 0.578, 0.032, 0.05, '#f7f5ef', { rough: 0.3 }); C(0.56, 0.68, 0.622, 0.027, 0.007, '#6b4226', { sombra: false });
    },
    luminariaTripe({ C, S }) {   // tripé de madeira com cúpula larga de linho
      const mad = { map: texMadeira(), rough: 0.5 }, ouro = { metal: 0.75, rough: 0.3 };
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; tubo(S, [[0.5 + Math.sin(a) * 0.045, 0.5 + Math.cos(a) * 0.045, 1.18], [0.5 + Math.sin(a) * 0.34, 0.5 + Math.cos(a) * 0.34, 0.01]], 0.026, '#b5804c', mad, 0.017, 1); S(0.5 + Math.sin(a) * 0.336, 0.5 + Math.cos(a) * 0.336, 0.025, 0.021, '#c9a24a', { ...ouro, geo: GEO.esferaLow, sz: 1.4 }); tubo(S, [[0.5, 0.5, 0.56], [0.5 + Math.sin(a) * 0.195, 0.5 + Math.cos(a) * 0.195, 0.6]], 0.008, '#c9a24a', ouro, 0.008, 1); }
      C(0.5, 0.5, 1.14, 0.07, 0.07, '#c9a24a', ouro); C(0.5, 0.5, 1.2, 0.016, 0.16, '#c9a24a', ouro); S(0.5, 0.5, 0.56, 0.028, '#c9a24a', { ...ouro, geo: GEO.esferaLow });
      S(0.5, 0.5, 1.47, 1, '#fff1d6', { geo: new T3.CylinderGeometry(0.23, 0.275, 0.34, 40, 1, true), emis: 0xffd08a, emisI: 0.45, rough: 0.95 }); C(0.5, 0.5, 1.632, 0.228, 0.008, '#ffe9bd', { emis: 0xffd08a, emisI: 0.8 }); [[0.275, 1.302], [0.231, 1.64]].forEach(([r, z]) => S(0.5, 0.5, z, 1, '#a5713f', { geo: aroDeitado(r, 0.009, 5, 40) }));
      tubo(S, [[0.52, 0.72, 1.3], [0.52, 0.72, 1.1]], 0.004, '#c9a24a', ouro, 0.004, 1); S(0.52, 0.72, 1.09, 0.014, '#c9a24a', { ...ouro, geo: GEO.esferaLow });
    },
    espelhoRedondo({ S }) {   // espelho de sol: disco com raios de madeira e aro dourado
      const deita = g => { g.translate(0.5, 1.66, 0); return g; }, ouro = { metal: 0.75, rough: 0.28 };
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = i % 2 ? 0.43 : 0.36; tubo(S, [[0.5 + Math.cos(a) * 0.25, 0.028, 1.66 + Math.sin(a) * 0.25], [0.5 + Math.cos(a) * r, 0.02, 1.66 + Math.sin(a) * r]], 0.013, i % 2 ? '#b5804c' : '#d6a26a', { map: texMadeira(), rough: 0.5 }, 0.008, 1); S(0.5 + Math.cos(a) * r, 0.022, 1.66 + Math.sin(a) * r, 0.014, '#c9a24a', { ...ouro, geo: GEO.tacha }); }
      S(0, 0.045, 0, 1, '#c9a24a', { ...ouro, geo: deita(new T3.TorusGeometry(0.265, 0.024, 8, 44)) }); S(0, 0.05, 0, 1, '#ecd08a', { ...ouro, geo: deita(new T3.TorusGeometry(0.24, 0.009, 6, 44)) });
      vidroEspelho(S(0, 0.052, 0, 1, '#ffffff', { rough: 0.12, sombra: false, geo: deita(new T3.CircleGeometry(0.245, 40)) })); S(0, 0.03, 0, 1, '#6b4a2f', { geo: deita(new T3.CircleGeometry(0.265, 24)) });
    },
    jardimParede({ B, S, L }) {   // quadro vivo de musgo e folhagens com moldura de madeira
      const mad = { map: texMadeira(), rough: 0.55 }, z0 = 1.08, z1 = 2.12; let sem = 77; const ac = () => (sem = sem * 16807 % 2147483647) / 2147483647;
      B(0.12, 0.004, z0, L - 0.24, 0.05, z1 - z0, '#3f7a3f', { rough: 1 }); [[0.08, z0 - 0.04, L - 0.16, 0.06], [0.08, z1 - 0.02, L - 0.16, 0.06]].forEach(([u, z, w, h]) => B(u, 0.002, z, w, 0.11, h, '#a5713f', mad)); [0.08, L - 0.14].forEach(u => B(u, 0.002, z0, 0.06, 0.11, z1 - z0, '#b5804c', mad));
      for (let i = 0; i < 90; i++) { const m = S(0.18 + ac() * (L - 0.36), 0.045, z0 + 0.08 + ac() * (z1 - z0 - 0.16), 0.032 + ac() * 0.045, ['#4f8f3e', '#5f9f48', '#3f7f3a', '#6fae50', '#356f35'][i % 5], { geo: GEO.esferaLow, sy: 0.9, rough: 1 }); m.rotation.z = ac() * 3; }
      for (let i = 0; i < 84; i++) { const f = S(0.2 + ac() * (L - 0.4), 0.09, z0 + 0.12 + ac() * (z1 - z0 - 0.24), 1, ['#57b35a', '#3f9a4a', '#8fd07a', '#2f7d42'][i % 4], { geo: GEO.folha, rough: 0.6 }); f.scale.set(0.036, 0.07 + ac() * 0.035, 0.012); f.rotation.order = 'YXZ'; f.rotation.set(0.7 + ac() * 0.3, (ac() - 0.5) * 1.6, (ac() - 0.5) * 2.4); }
      [[0.45, 1.8], [1.5, 1.38], [1.12, 1.9], [0.62, 1.3], [1.62, 1.86], [0.95, 1.52]].forEach(([u, z], i) => { const c = ['#f58ab0', '#fff3e0', '#f7c948'][i % 3]; for (let k = 0; k < 5; k++) S(u + Math.cos(k * 1.257) * 0.034, 0.13, z + Math.sin(k * 1.257) * 0.034, 0.027, c, { geo: GEO.esferaLow, sy: 0.5, sombra: false }); S(u, 0.145, z, 0.018, '#e0902f', { geo: GEO.tacha, sombra: false }); });
      for (let i = 0; i < 7; i++) { const u = 0.3 + i * (L - 0.6) / 6, l = 0.14 + ac() * 0.2; tubo(S, [[u, 0.09, z0 + 0.06], [u + 0.02, 0.135, z0 - 0.02], [u + (ac() - 0.5) * 0.08, 0.12, z0 - l]], 0.006, '#4f9447', {}, 0.004, 6); for (let k = 1; k < 5; k++) S(u + (k % 2 ? 0.022 : -0.018), 0.13, z0 - l * k / 4.4, 0.024, '#7cc46a', { geo: GEO.esferaLow, sy: 0.4, sz: 1.3, sombra: false }); }
    },
    relogioParede({ S }) {   // relógio grande de estação, com numeração e aro de madeira
      const z = 1.72, no = g => { g.translate(0.5, z, 0); return g; };
      const caixa3 = new T3.CylinderGeometry(0.36, 0.36, 0.05, 44); caixa3.rotateX(Math.PI / 2); S(0, 0.028, 0, 1, '#4a3222', { geo: no(caixa3) }); S(0, 0.055, 0, 1, '#a5713f', { rough: 0.45, geo: no(new T3.TorusGeometry(0.345, 0.028, 8, 48)) }); S(0, 0.062, 0, 1, '#d9b06a', { metal: 0.6, rough: 0.3, geo: no(new T3.TorusGeometry(0.316, 0.008, 6, 48)) });
      quadroVivo('relogioParedeTex', 320, 320, c => { c.fillStyle = '#fbf5e6'; c.fillRect(0, 0, 320, 320); c.translate(160, 160); for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * Math.PI / 30); c.fillStyle = '#2b2d31'; c.fillRect(i % 5 ? -1 : -2.5, -150, i % 5 ? 2 : 5, i % 5 ? 7 : 13); c.restore(); } c.fillStyle = '#2b2d31'; c.font = '800 38px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) c.fillText(i, Math.sin(i * Math.PI / 6) * 112, -Math.cos(i * Math.PI / 6) * 112 + 2); c.font = '700 15px Nunito, sans-serif'; c.fillStyle = '#a5713f'; c.fillText('KRONA', 0, 48); })(S(0, 0.056, 0, 1, '#ffffff', { sombra: false, rough: 0.6, geo: no(new T3.CircleGeometry(0.318, 44)) }));
      [[-1.05, 0.15, 0.013], [1.05, 0.235, 0.009]].forEach(([a, l, e], i) => tubo(S, [[0.5 - Math.sin(a) * 0.04, 0.066 + i * 0.006, z - Math.cos(a) * 0.04], [0.5 + Math.sin(a) * l, 0.066 + i * 0.006, z + Math.cos(a) * l]], e, '#23252a', { sombra: false }, e * 0.6, 1)); S(0.5, 0.075, z, 0.02, '#c0392b', { geo: GEO.esferaLow, sy: 0.5, sombra: false });
    },
    tapetePelo({ S, L, D }) {   // tapete felpudo redondo, com mechas e barra mais escura
      const cx = L / 2, cy = D / 2; let sem = 31; const ac = () => (sem = sem * 16807 % 2147483647) / 2147483647, raio = a => 0.86 + 0.022 * Math.sin(a * 3 + 0.5) + 0.016 * Math.sin(a * 5);
      const f = new T3.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, r = raio(a); i ? f.lineTo(Math.cos(a) * r, Math.sin(a) * r) : f.moveTo(r, 0); }
      const g = new T3.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: false }); g.rotateX(-Math.PI / 2); S(cx, cy, 0.002, 1, '#e8d8be', { geo: g, rough: 1, sombra: false });
      for (let i = 0; i < 330; i++) { const a = i * 2.39996, k = Math.sqrt((i + 0.5) / 330), r = raio(-a) * k * 0.985, m = S(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.026, 1, (k > 0.86 ? ['#e6d3b5', '#ead9bf', '#e1ccab', '#eddec6'] : ['#fbf4e8', '#f1e6d5', '#fffaf1', '#eadcc8'])[Math.floor(ac() * 4)], { geo: GEO.tacha, rough: 1, sombra: false }); m.scale.set(0.05 + ac() * 0.02, 0.02 + ac() * 0.012, 0.022 + ac() * 0.01); m.rotation.y = ac() * 3.1; }
    },
    // ---------- v2.39: tapetes ----------
    tapeteListrado({ B, L, D: P }) {   // listras largas em tons de areia, terracota e verde, com franja
      const t = { map: texTecido(), rough: 1, sombra: false };
      B(0.12, 0.16, 0, L - 0.24, P - 0.32, 0.02, '#efe2c8', t);
      const cores = ['#c9744a', '#efe2c8', '#2b7a78', '#efe2c8', '#e0a54a', '#efe2c8', '#2b7a78', '#efe2c8', '#c9744a'], fx = (P - 0.32) / cores.length;
      cores.forEach((k, i) => { if (k !== '#efe2c8') B(0.12, 0.16 + i * fx, 0.004, L - 0.24, fx, 0.02, k, t); });
      const desenho = quadroVivo('tapeteListradoTrama', 1024, 1024, c => {   // v2.70: a trama aparece em todas as faixas
        const h = 1024 / cores.length;
        cores.forEach((k, i) => {
          const y = i * h, areia = k === '#efe2c8'; c.fillStyle = areia ? '#ead9b6' : k; c.fillRect(0, y, 1024, h + 1);
          if (areia) for (let x = 0; x < 16; x++) { const cx = x * 64 + 32, cy = y + h / 2; c.fillStyle = x % 2 ? '#c9744a' : '#2b7a78'; c.beginPath(); c.moveTo(cx, cy - 26); c.lineTo(cx + 24, cy); c.lineTo(cx, cy + 26); c.lineTo(cx - 24, cy); c.fill(); c.fillStyle = '#ead9b6'; c.beginPath(); c.moveTo(cx, cy - 11); c.lineTo(cx + 10, cy); c.lineTo(cx, cy + 11); c.lineTo(cx - 10, cy); c.fill(); }
          else { c.strokeStyle = 'rgba(255,243,214,.75)'; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= 32; x++) c[x ? 'lineTo' : 'moveTo'](x * 32, y + h / 2 + (x % 2 ? 14 : -14)); c.stroke(); }
          c.fillStyle = '#fff3d6'; c.fillRect(0, y - 3, 1024, 6);
        });
        c.globalAlpha = 0.06; c.fillStyle = '#3a2a1a'; for (let y = 0; y < 1024; y += 6) c.fillRect(0, y, 1024, 2); c.globalAlpha = 1;
      });
      desenho(B(0.13, 0.17, 0.0245, L - 0.26, P - 0.34, 0.002, '#ffffff', { arred: false, rough: 1, sombra: false }));
      for (let u = 0.15; u < L - 0.14; u += 0.055) { B(u, 0.07, 0, 0.016, 0.1, 0.008, '#f4ead6', { sombra: false }); B(u, P - 0.17, 0, 0.016, 0.1, 0.008, '#f4ead6', { sombra: false }); }
    },
    tapeteGrande({ B, L, D: P }) {   // v2.40: tapete de pelo baixo cinza-azulado com moldura dupla, treliça suave e medalhão no meio
      const tex = quadroVivo('tapeteGrandeTex', 512, 320, c => {
        c.fillStyle = '#3f5a78'; c.fillRect(0, 0, 512, 320);
        c.fillStyle = '#efe5cf'; c.fillRect(12, 12, 488, 296); c.fillStyle = '#c98a4a'; c.fillRect(18, 18, 476, 284); c.fillStyle = '#48678a'; c.fillRect(24, 24, 464, 272);
        c.strokeStyle = '#c9c2b2'; c.lineWidth = 3; c.strokeRect(40, 40, 432, 240);
        c.save(); c.beginPath(); c.rect(44, 44, 424, 232); c.clip();
        for (let i = 0; i < 13; i++) for (let j = 0; j < 7; j++) { const x = 61 + i * 34, y = 58 + j * 34; c.fillStyle = (i + j) % 2 ? '#5b7ea4' : '#d9b98a'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 3.5 : 9; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); }   // v2.65
        c.strokeStyle = 'rgba(239,229,207,.42)'; c.lineWidth = 2;
        for (let k = -320; k < 512; k += 34) { c.beginPath(); c.moveTo(k, 44); c.lineTo(k + 232, 276); c.stroke(); c.beginPath(); c.moveTo(k + 232, 44); c.lineTo(k, 276); c.stroke(); }
        c.restore();
        c.fillStyle = '#d8d3c7'; c.beginPath(); c.moveTo(256, 110); c.lineTo(316, 160); c.lineTo(256, 210); c.lineTo(196, 160); c.closePath(); c.fill();
        c.fillStyle = '#c98a4a'; c.beginPath(); c.moveTo(256, 128); c.lineTo(294, 160); c.lineTo(256, 192); c.lineTo(218, 160); c.closePath(); c.fill();
        c.fillStyle = '#48678a'; c.beginPath(); c.arc(256, 160, 9, 0, 7); c.fill();
        [[60, 60], [452, 60], [60, 260], [452, 260]].forEach(([x, y]) => { c.fillStyle = '#c98a4a'; c.fillRect(x - 7, y - 7, 14, 14); });
        ruido(c, 512, 320, 7000, 'rgba(0,0,0,.05)', 1);
      });
      B(0.08, 0.08, 0, L - 0.16, P - 0.16, 0.02, '#2f4660', { rough: 1, sombra: false });   // debrum
      tex(B(0.1, 0.1, 0.004, L - 0.2, P - 0.2, 0.022, '#ffffff', { rough: 1, sombra: false, arred: false }));
    },
    passadeira({ B, L, D: P }) {   // v2.40: passadeira estilo kilim, com barras e losangos tecidos e franja nas pontas
      const tex = quadroVivo('passadeiraTex', 512, 128, c => {
        c.fillStyle = '#8a2f3c'; c.fillRect(0, 0, 512, 128);
        c.fillStyle = '#e8c66a'; c.fillRect(0, 10, 512, 8); c.fillRect(0, 110, 512, 8);
        c.fillStyle = '#2f4f5e'; c.fillRect(0, 22, 512, 10); c.fillRect(0, 96, 512, 10);
        for (let x = 0; x < 512; x += 16) { c.fillStyle = '#e8c66a'; c.beginPath(); c.moveTo(x, 32); c.lineTo(x + 8, 40); c.lineTo(x + 16, 32); c.fill(); c.beginPath(); c.moveTo(x, 96); c.lineTo(x + 8, 88); c.lineTo(x + 16, 96); c.fill(); }
        for (let x = 48; x < 512; x += 104) {
          [[30, '#e8c66a'], [20, '#2f4f5e'], [10, '#f3e7c9']].forEach(([r, k]) => { c.fillStyle = k; c.beginPath(); c.moveTo(x, 64 - r); c.lineTo(x + r * 1.3, 64); c.lineTo(x, 64 + r); c.lineTo(x - r * 1.3, 64); c.closePath(); c.fill(); });
        }
        ruido(c, 512, 128, 3000, 'rgba(0,0,0,.06)', 1);
      });
      tex(B(0.1, 0.2, 0, L - 0.2, P - 0.4, 0.022, '#ffffff', { rough: 1, sombra: false, arred: false }));
      for (let v = 0.23; v < P - 0.22; v += 0.05) { B(0.03, v, 0, 0.08, 0.014, 0.008, '#f4ead6', { sombra: false }); B(L - 0.11, v, 0, 0.08, 0.014, 0.008, '#f4ead6', { sombra: false }); }
    },
    // ---------- v2.39: balcão de recepção para escritório ----------
    recepcao({ B, C, S, L }) {   // balcão curvo de recepção com tampo alto, painel com a marca, monitor e campainha
      const mad = { map: texMadeira(), rough: 0.5 };
      B(0.1, 0.35, 0, L - 0.2, 0.55, 1.0, '#f4f1ea', { rough: 0.4 });                              // corpo branco
      B(0.06, 0.82, 0.02, L - 0.12, 0.1, 0.96, '#8a6038', { rough: 0.6 });                          // fundo escuro entre as ripas
      for (let u = 0.14; u < L - 0.14; u += 0.12) B(u, 0.915, 0.06, 0.05, 0.016, 0.88, '#a77a4c', { rough: 0.55 });   // ripas lisas (a textura nas ripas finas virava ruído)
      B(0.04, 0.3, 1.0, L - 0.08, 0.66, 0.05, '#f7f4ee', { rough: 0.3 });                           // tampo alto
      B(0.1, 0.12, 0.72, L - 0.2, 0.3, 0.04, '#e8e2d6', { rough: 0.4 });                            // mesa de trabalho por trás
      B(L / 2 - 0.36, 0.931, 0.5, 0.72, 0.02, 0.22, '#2b2d42', { rough: 0.4 });                      // placa
      quadroVivo('recepcaoTex', 256, 80, c => { c.fillStyle = '#2b2d42'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#ffd27a'; c.font = 'bold 34px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('RECEPÇÃO', 128, 42); c.fillStyle = '#ff9f1c'; c.fillRect(70, 66, 116, 4); })(B(L / 2 - 0.33, 0.952, 0.52, 0.66, 0.004, 0.18, '#ffffff', { emis: 0xffffff, emisI: 0.25, sombra: false }));
      B(0.4, 0.2, 0.76, 0.06, 0.06, 0.24, '#2b2d31', { metal: 0.4 });                               // monitor
      B(0.2, 0.18, 0.98, 0.46, 0.03, 0.3, '#1d1f24', { rough: 0.3 });
      B(0.22, 0.212, 1.0, 0.42, 0.004, 0.26, '#3a86ff', { emis: 0x3a86ff, emisI: 0.5, sombra: false });
      C(L - 0.4, 0.55, 1.05, 0.05, 0.02, '#c9a046', { metal: 0.8, rough: 0.25 });                    // campainha
      S(L - 0.4, 0.55, 1.08, 0.035, '#e0b84a', { metal: 0.8, rough: 0.25, sz: 0.7 });
      vasoTorno(S, [[0, 0], [0.04, 0], [0.05, 0.08], [0.04, 0.12], [0, 0.11]], '#2f3b52').position.set(L - 0.18, 1.05, 0.5);
      copaFolhas(S, [[L - 0.18, 0.5, 1.22, 0.07]], { miolo: '#2f6b38', cores: ['#4f9d55', '#5fb567'], n: 14, comp: 0.045, larg: 0.022, seed: 3 });
    },
    // ---------- v2.39: exclusivos novos dos ramos com menos opções ----------
    cabineVocal({ B, C, S }) {   // v2.59: cabine de gravação oca: dá para ver a espuma, a luz e o microfone pelo vidro da porta e da lateral
      const cor = '#454a55', f = { rough: 0.6 }, sem = { sombra: false }, bor = { rough: 0.35 };
      B(0.05, 0.05, 0, 0.9, 0.9, 0.07, '#23262c', f); B(0.06, 0.06, 0.07, 0.88, 0.05, 2.0, cor, f); B(0.06, 0.06, 0.07, 0.05, 0.88, 2.0, cor, f); B(0.05, 0.05, 2.05, 0.9, 0.9, 0.09, '#2b2e35', f); B(0.09, 0.09, 2.14, 0.4, 0.4, 0.04, '#3a3e48', f); for (let i = 0; i < 5; i++) B(0.14, 0.14 + i * 0.06, 2.181, 0.3, 0.025, 0.003, '#17191d', sem);
      B(0.89, 0.06, 0.07, 0.05, 0.88, 0.82, cor, f); B(0.89, 0.06, 1.72, 0.05, 0.88, 0.35, cor, f); B(0.89, 0.06, 0.89, 0.05, 0.16, 0.83, cor, f); B(0.89, 0.78, 0.89, 0.05, 0.16, 0.83, cor, f); [[0.2, 0.87, 0.6, 0.02], [0.2, 1.72, 0.6, 0.02]].forEach(([v, z, d, h]) => B(0.932, v, z, 0.014, d, h, '#c9a24a', bor)); [0.2, 0.78].forEach(v => B(0.932, v, 0.87, 0.014, 0.02, 0.87, '#c9a24a', bor));
      B(0.938, 0.1, 0.14, 0.008, 0.8, 0.66, '#59606e', { map: texTecido(), rough: 1, ...sem });                                                                     // feltro da lateral
      for (let i = 0; i < 5; i++) for (let j = 0; j < 11; j++) { const u = 0.125 + i * 0.152, z = 0.12 + j * 0.172, par = (i + j) % 2; for (let k = 0; k < 3; k++) B(par ? u + k * 0.05 : u, 0.11, par ? z : z + k * 0.056, par ? 0.036 : 0.146, 0.03, par ? 0.166 : 0.04, par ? '#7a5fa0' : '#69508c', { rough: 1, arred: false, ...sem }); }
      for (let j = 0; j < 11; j++) for (let i = 0; i < 4; i++) B(0.11, 0.16 + i * 0.18, 0.12 + j * 0.172, 0.02, 0.17, 0.16, (i + j) % 2 ? '#7a5fa0' : '#69508c', { rough: 1, arred: false, ...sem });
      B(0.11, 0.11, 0.07, 0.78, 0.8, 0.012, '#6b4a3a', { map: texTecido(), rough: 1, ...sem }); B(0.2, 0.3, 2.035, 0.6, 0.1, 0.014, '#fff3d6', { emis: 0xffe2a8, emisI: 1.1, ...sem });
      C(0.32, 0.66, 0.08, 0.12, 0.018, '#1d1f24'); C(0.32, 0.66, 0.09, 0.011, 1.2, '#8b93a0', { metal: 0.4 }); S(0.32, 0.66, 1.27, 1, '#c9ced6', { metal: 0.45, rough: 0.4, geo: new T3.LatheGeometry([[0.001, 0], [0.032, 0], [0.036, 0.09], [0.042, 0.1], [0.042, 0.17], [0.03, 0.2], [0.001, 0.205]].map(p => new T3.Vector2(...p)), 18) }); S(0.32, 0.75, 1.41, 1, '#17191d', { geo: new T3.TorusGeometry(0.075, 0.006, 5, 22), ...sem }); tubo(S, [[0.32, 0.66, 1.2], [0.37, 0.71, 1.26], [0.36, 0.75, 1.34]], 0.005, '#17191d', sem, 0.005, 6); B(0.64, 0.36, 1.05, 0.2, 0.02, 0.26, '#2b2e35', f); B(0.66, 0.381, 1.07, 0.16, 0.002, 0.22, '#fffaf0', sem); C(0.74, 0.35, 0.08, 0.01, 0.98, '#2b2e35');   // microfone e partitura
      const V = (u, v, z, w, d, h) => { const g = B(u, v, z, w, d, h, '#bcdcec', { opac: 0.2, rough: 0.05, depthWrite: false, arred: false, ...sem }); g.renderOrder = 2; }; V(0.15, 0.925, 0.13, 0.7, 0.008, 1.72); V(0.912, 0.22, 0.89, 0.006, 0.56, 0.83);
      [[0.06, 0.08], [0.86, 0.08]].forEach(([u, w]) => B(u, 0.9, 0.07, w, 0.05, 1.98, '#2b2e35', f)); B(0.06, 0.9, 0.07, 0.88, 0.05, 0.07, '#2b2e35', f); B(0.06, 0.9, 1.85, 0.88, 0.05, 0.2, '#2b2e35', f); [0.5, 1.5].forEach(z => B(0.13, 0.945, z, 0.03, 0.014, 0.1, '#c9a24a', bor)); tubo(S, [[0.885, 0.945, 0.88], [0.885, 0.985, 0.9], [0.885, 0.985, 1.16], [0.885, 0.945, 1.18]], 0.011, '#c9a24a', bor, 0.011, 8);
      quadroVivo('cabineNoAr', 256, 72, c => { c.fillStyle = '#c42f3f'; c.fillRect(0, 0, 256, 72); c.fillStyle = '#fff6ee'; c.font = '700 44px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Gravando', 128, 39); })(B(0.29, 0.948, 1.885, 0.42, 0.02, 0.12, '#ffffff', { emis: 0xffffff, emisI: 0.55, arred: false, ...sem }));
    },
    tecladoSintetizador({ B, C }) {   // teclado em suporte X, com teclas pretas e brancas e um banquinho
      [0.25, 0.75].forEach(u => { const a = B(u - 0.02, 0.42, 0, 0.04, 0.04, 0.86, '#2b2d31', { metal: 0.6 }); a.rotation.x = 0.4; const b = B(u - 0.02, 0.42, 0, 0.04, 0.04, 0.86, '#2b2d31', { metal: 0.6 }); b.rotation.x = -0.4; });
      B(0.05, 0.3, 0.8, 0.9, 0.3, 0.08, '#1d1f24', { rough: 0.4 });
      for (let i = 0; i < 18; i++) B(0.08 + i * 0.048, 0.44, 0.88, 0.044, 0.15, 0.02, '#f7f7f4', { rough: 0.4 });
      [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 14, 15].forEach(i => B(0.115 + i * 0.048, 0.44, 0.9, 0.026, 0.09, 0.022, '#111', { rough: 0.4 }));
      B(0.08, 0.33, 0.885, 0.3, 0.08, 0.004, '#3a86ff', { emis: 0x3a86ff, emisI: 0.6, sombra: false });
      [0.5, 0.58, 0.66, 0.74, 0.82].forEach(u => C(u, 0.36, 0.88, 0.016, 0.02, '#c0c4cc', { metal: 0.7 }));
      C(0.5, 0.86, 0, 0.16, 0.02, '#2b2d31', { metal: 0.6 }); C(0.5, 0.86, 0.02, 0.025, 0.46, '#3a3d44', { metal: 0.7 }); C(0.5, 0.86, 0.48, 0.16, 0.07, '#2b2b2b', { rough: 0.5 });
    },
    vitrineCelulares({ B, C, S, L }) {   // v2.58: vitrine com tampo de vidro (dá para ver os aparelhos), duas fileiras em suportes, fita de LED e demonstração em cima
      const pr = { rough: 0.5 }, sem = { sombra: false }, ouro = { metal: 0.55, rough: 0.35 };
      B(0.1, 0.24, 0, L - 0.2, 0.5, 0.07, '#17191d', pr); B(0.06, 0.18, 0.07, L - 0.12, 0.62, 0.47, '#33373f', pr); for (let i = 0; i < 16; i++) B(0.085 + i * (L - 0.17) / 16, 0.8, 0.1, 0.075, 0.018, 0.4, '#3f444d', pr);
      B(0.05, 0.17, 0.54, L - 0.1, 0.64, 0.03, '#c9a24c', ouro); B(0.08, 0.2, 0.57, L - 0.16, 0.58, 0.02, '#f7f4ee', { rough: 0.6 }); perfilU(S, [[0.22, 0.59], [0.46, 0.59], [0.46, 0.67], [0.22, 0.67]], 0.1, L - 0.2, '#ece7dd', { rough: 0.6 }, 0.008);   // dois degraus
      const TELA = ['#3a86ff', '#e84a5f', '#2fb36d', '#7b61ff', '#ff9f1c', '#2ea8e6'];
      const cel = (u, v, z, i, w = 0.105, h = 0.2) => { const c = TELA[i % 6], ps = [B(-w / 2, -0.007, 0, w, 0.014, h, i % 3 ? '#23262c' : '#dfe3e9', { rough: 0.3, quina: 0.006 }), B(-w / 2 + 0.006, 0.0075, 0.007, w - 0.012, 0.002, h - 0.014, c, { emis: new T3.Color(c).multiplyScalar(0.5).getHex(), emisI: 0.6, ...sem }), B(-w / 2 + 0.016, 0.0098, h - 0.05, w * 0.45, 0.001, 0.016, '#ffffff', sem), ...[0, 1, 2].map(k => B(-w / 2 + 0.016 + k * 0.026, 0.0098, 0.022, 0.018, 0.001, 0.018, '#ffffff', sem))]; fixo(pivo(ps, u, z, v, -0.5)); };
      for (let i = 0; i < 7; i++) { const u = 0.24 + i * (L - 0.48) / 6; cel(u, 0.38, 0.675, i); B(u - 0.06, 0.3, 0.67, 0.12, 0.06, 0.05, '#d9d2c4', { rough: 0.6, ...sem }); }
      for (let i = 0; i < 6; i++) { const u = 0.34 + i * (L - 0.68) / 5; cel(u, 0.61, 0.592, i + 3); B(u - 0.05, 0.545, 0.59, 0.1, 0.05, 0.04, '#d9d2c4', { rough: 0.6, ...sem }); B(u - 0.045, 0.71, 0.591, 0.09, 0.045, 0.006, '#ffd27a', sem); }
      const vid = B(0.075, 0.195, 0.57, L - 0.15, 0.59, 0.4, '#d9eef6', { opac: 0.16, rough: 0.04, metal: 0.1, depthWrite: false, arred: false }); vid.renderOrder = 2;
      [0.06, L - 0.085].forEach(u => [0.18, 0.775].forEach(v => B(u, v, 0.56, 0.025, 0.025, 0.42, '#c9a24c', ouro))); [0.18, 0.775].forEach(v => B(0.06, v, 0.96, L - 0.12, 0.025, 0.025, '#c9a24c', ouro)); [0.06, L - 0.085].forEach(u => B(u, 0.18, 0.96, 0.025, 0.62, 0.025, '#c9a24c', ouro));
      B(0.09, 0.21, 0.945, L - 0.18, 0.012, 0.012, '#fff6dc', { emis: 0xffe2a0, emisI: 1, ...sem });
      B(L - 0.46, 0.3, 0.985, 0.34, 0.3, 0.02, '#2b2f36', pr); C(L - 0.29, 0.43, 1.005, 0.035, 0.05, '#c9ced6', ouro); cel(L - 0.29, 0.47, 1.05, 0, 0.13, 0.25);                                                                         // aparelho de demonstração
      { const p = B(0.16, 0.42, 0.985, 0.26, 0.012, 0.17, '#ffffff', { arred: false }); p.rotation.x = -0.25; quadroVivo('promoCelular', 256, 168, c => { c.fillStyle = '#d93f55'; c.fillRect(0, 0, 256, 168); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 40px Nunito, sans-serif'; c.fillText('Troca de', 128, 54); c.fillText('tela na hora', 128, 108); })(p); }
    },
    lavaSeca({ B, C, S }) {   // v2.49: lavadora embaixo e secadora em cima, com as mesmas portas de vidro e roupas
      const cromo = { metal: 0.8, rough: 0.25 };
      B(0.14, 0.16, 0, 0.72, 0.68, 0.05, '#2b2f36', { rough: 0.6 });
      [0, 1].forEach(i => {
        const z = 0.04 + i * 0.965, cz = z + 0.4;
        B(0.1, 0.12, z, 0.8, 0.74, 0.95, '#eef1f4', { rough: 0.3, quina: 0.025 });
        B(0.12, 0.862, z + 0.76, 0.76, 0.012, 0.15, i ? '#3b4250' : '#2f6f9f', { rough: 0.35, sombra: false });
        const vis = B(0.4, 0.873, z + 0.8, 0.2, 0.004, 0.07, '#ffffff', { emis: 0xffffff, emisI: 0.85, sombra: false });
        quadroVivo(i ? 'visorLavaSeca1' : 'visorLavaSeca0', 96, 34, c => { c.fillStyle = '#071a26'; c.fillRect(0, 0, 96, 34); c.fillStyle = i ? '#ffc861' : '#6fe3ff'; c.font = '800 21px Nunito, sans-serif'; c.fillText(i ? '40 min' : '28 min', 8, 24); })(vis);
        C(0.75, 0.88, z + 0.835, 0.045, 0.03, '#e8edf2', { deitadoV: true, ...cromo });
        if (i) [0.18, 0.26].forEach(u => C(u, 0.876, z + 0.835, 0.022, 0.015, '#ff9f1c', { deitadoV: true, sombra: false }));
        else { B(0.15, 0.872, z + 0.785, 0.19, 0.014, 0.1, '#e8edf2', { rough: 0.35, sombra: false }); B(0.195, 0.886, z + 0.8, 0.1, 0.01, 0.018, '#9aa1ad', { ...cromo, sombra: false }); }
        C(0.46, 0.858, cz, 0.24, 0.006, i ? '#4a4038' : '#28465c', { deitadoV: true, sombra: false });
        const roupas = [[i ? '#2fb36d' : '#e84a5f', 0.08, 0.02, 0.075], ['#ffd166', -0.07, -0.05, 0.075], ['#ffffff', -0.02, 0.09, 0.06]].map(([k, x, y, r]) => { const m = S(0, 0, 0, r, k, { rough: 0.9, sz: 0.85, sy: 0.4, geo: GEO.esferaLow, flat: true }); m.position.set(x, y, 0); return m; });
        const tambor = pivo(roupas, 0.46, cz, 0.9, 0, 0); fundir(tambor); animar.push(() => { tambor.rotation.z = i ? t * 1.4 : Math.sin(t * 0.9) * 2.6; });
        C(0.46, 0.93, cz, 0.205, 0.01, i ? '#f0dcc0' : '#a9d8f2', { deitadoV: true, opac: 0.3, rough: 0.05, depthWrite: false });
        S(0.46, 0.93, cz, 1, '#d7dbe0', { ...cromo, geo: new T3.TorusGeometry(0.228, 0.03, 10, 36) });
        B(0.68, 0.93, cz - 0.07, 0.035, 0.04, 0.14, '#9aa1ad', cromo);
      });
    },
    bancoSupino({ B, C, S, L }) {   // v2.57: a barra passou a cruzar o banco (antes corria no mesmo sentido dele); almofada dividida, ganchos, anilhas e suporte de anilhas
      const preto = '#2b2d31', aco = { metal: 0.7, rough: 0.3 }, cromo = { metal: 0.85, rough: 0.2 }, couro = { rough: 0.45 };
      B(0.2, 0.46, 0.06, L - 0.42, 0.08, 0.07, preto, aco); [0.2, L - 0.3].forEach(u => { B(u, 0.22, 0.02, 0.08, 0.56, 0.05, preto, aco); [0.2, 0.7].forEach(v => B(u - 0.005, v, 0, 0.09, 0.1, 0.028, '#e84a5f', { rough: 0.8 })); });
      [0.62, L - 0.45].forEach(u => B(u, 0.46, 0.12, 0.07, 0.08, 0.28, preto, aco));
      B(0.4, 0.37, 0.39, L - 0.68, 0.26, 0.03, preto, aco);
      B(0.38, 0.34, 0.42, 0.46, 0.32, 0.1, '#1f2125', { ...couro, quina: 0.03 }); B(0.86, 0.34, 0.42, L - 1.16, 0.32, 0.1, '#1f2125', { ...couro, quina: 0.03 });
      [[0.38, 0.46], [0.86, L - 1.16]].forEach(([u, w]) => B(u + 0.004, 0.336, 0.462, w - 0.008, 0.328, 0.016, '#e84a5f', { rough: 0.6, sombra: false }));   // vivo vermelho
      B(0.92, 0.345, 0.52, 0.2, 0.31, 0.014, '#f7f4ee', { rough: 0.95 }); [0.338, 0.652].forEach(v => B(0.92, v, 0.38, 0.2, 0.012, 0.15, '#f7f4ee', { rough: 0.95 })); [0.338, 0.652].forEach(v => B(0.92, v - 0.001, 0.41, 0.2, 0.014, 0.018, '#2ea8e6', { sombra: false }));   // toalha
      [0.17, 0.75].forEach(v => {   // colunas com ganchos e furos de regulagem
        B(0.27, v, 0.06, 0.08, 0.08, 1.12, preto, aco); B(0.34, v + 0.005, 0.98, 0.1, 0.07, 0.03, preto, aco); B(0.42, v + 0.005, 0.98, 0.025, 0.07, 0.1, '#e84a5f', { rough: 0.5 });
        [0.55, 0.66, 0.77, 0.88].forEach(z => B(0.351, v + 0.028, z, 0.002, 0.024, 0.024, '#c9ced6', { sombra: false }));
      });
      B(0.28, 0.25, 0.32, 0.06, 0.5, 0.05, preto, aco);
      C(0.385, 0.5, 1.03, 0.017, 1.16, '#c0c4cc', { ...cromo, deitadoV: true });
      [-1, 1].forEach(s => { [[0.44, 0.19, 0.045, '#e84a5f'], [0.488, 0.155, 0.04, '#2f6fd8'], [0.527, 0.032, 0.03, '#c0c4cc']].forEach(([d, r, h, c]) => C(0.385, 0.5 + s * d, 1.03, r, h, c, { deitadoV: true, rough: 0.5 })); C(0.385, 0.5 + s * 0.512, 1.03, 0.07, 0.006, '#f7f4ee', { deitadoV: true, sombra: false }); });
      C(L - 0.3, 0.5, 0.36, 0.05, 0.4, '#1f2125', { ...couro, deitadoV: true }); [0.3, 0.7].forEach(v => C(L - 0.3, v, 0.36, 0.052, 0.014, '#e84a5f', { deitadoV: true }));   // rolo de apoio das pernas
      [[1.25, 0.86], [1.5, 0.9]].forEach(([u, v]) => { C(u, v, 0.05, 0.018, 0.2, '#c0c4cc', { ...cromo, deitadoU: true }); [-1, 1].forEach(s => C(u + s * 0.08, v, 0.055, 0.055, 0.07, '#3a3d44', { deitadoU: true, rough: 0.5 })); });
    },
    cadeiraPedicure({ B, C, S }) {   // v2.49: poltrona de pedicure: base curva com bacia de hidromassagem, estofado com apoio de cabeça, braços e esmaltes
      const est = { map: texTecido(), rough: 0.75 }, branco = '#f4f1ea', rosa = '#e58fab', cromo = { metal: 0.85, rough: 0.2 };
      perfilU(S, [[0.12, 0.02], [0.93, 0.02], [0.96, 0.1], [0.95, 0.22], [0.66, 0.24], [0.58, 0.3], [0.56, 0.42], [0.12, 0.42]], 0.18, 0.64, branco, { rough: 0.35 }, 0.025);
      const bacia = S(0.5, 0.79, 0.27, 1, '#ffffff', { rough: 0.25, geo: aroDeitado(0.19, 0.03, 8, 32) }); bacia.scale.set(1.2, 1, 0.68);
      const agua = C(0.5, 0.79, 0.268, 0.18, 0.012, '#7fd0ee', { rough: 0.05, emis: 0x4fb8e8, emisI: 0.25, sombra: false }); agua.scale.z = 0.12; agua.scale.x = 0.22;
      [[0.4, 0.8, 0.02], [0.46, 0.83, 0.014], [0.6, 0.77, 0.018], [0.57, 0.82, 0.012]].forEach(([u, v, r]) => S(u, v, 0.284, r, '#ffffff', { geo: GEO.esferaLow, sombra: false }));
      tubo(S, [[0.5, 0.6, 0.28], [0.5, 0.6, 0.38], [0.5, 0.66, 0.4], [0.5, 0.71, 0.34]], 0.014, '#d0d4dc', cromo);
      B(0.24, 0.2, 0.42, 0.52, 0.46, 0.13, rosa, est);                                                                    // assento
      B(0.27, 0.6, 0.44, 0.46, 0.075, 0.1, '#f0aac0', est);
      fixo(pivo([B(-0.29, -0.09, 0, 0.58, 0.09, 0.66, branco, { rough: 0.35 }), B(-0.25, -0.005, 0.03, 0.5, 0.09, 0.3, rosa, est), B(-0.25, -0.005, 0.33, 0.5, 0.08, 0.16, rosa, est), B(-0.17, 0.0, 0.5, 0.34, 0.1, 0.13, '#f0aac0', est)], 0.5, 0.46, 0.22, -0.2));   // encosto em gomos e apoio de cabeça
      [0.13, 0.76].forEach(u => { B(u, 0.26, 0.36, 0.11, 0.38, 0.3, branco, { rough: 0.35 }); B(u + 0.005, 0.24, 0.66, 0.1, 0.42, 0.06, rosa, est); });   // braços
      B(0.84, 0.42, 0.68, 0.12, 0.26, 0.02, '#ffffff', { rough: 0.3 });                                                   // bandejinha
      ['#e84a5f', '#7b61ff', '#f2a03d'].forEach((k, i) => { C(0.9, 0.48 + i * 0.07, 0.7, 0.022, 0.045, k, { rough: 0.2 }); C(0.9, 0.48 + i * 0.07, 0.745, 0.01, 0.035, '#2b2f36'); });
    },
    estanteEscada({ B, C, S }) {   // estante escada encostada na parede (v2.24: prateleiras dentro da estrutura)
      const mad = { map: texMadeira(), rough: 0.55 }, cor = '#b98a5a', frente = z => 0.68 - z * 0.27;
      [0.17, 0.83].forEach(u => { tubo(S, [[u, frente(0), 0.01], [u, frente(1.9), 1.9]], 0.03, cor, mad, 0.03, 1); tubo(S, [[u, 0.1, 0.01], [u, 0.1, 1.9]], 0.026, cor, mad, 0.026, 1); tubo(S, [[u, 0.1, 1.86], [u, frente(1.86), 1.86]], 0.02, cor, mad, 0.02, 1); });
      [0.22, 0.66, 1.1, 1.54].forEach(z => B(0.16, 0.09, z, 0.68, frente(z) - 0.09, 0.035, cor, mad));
      [['#2b5fa8', 0.24, 0.24], ['#e84a5f', 0.31, 0.28], ['#f2c14e', 0.38, 0.22], ['#2fb36d', 0.45, 0.26]].forEach(([c, h0, h]) => { B(h0, 0.2, 0.255, 0.06, 0.24, h, c); B(h0 + 0.012, 0.441, 0.32, 0.036, 0.003, 0.05, '#fff6dc', { sombra: false }); });
      B(0.58, 0.22, 0.255, 0.2, 0.22, 0.14, '#d9c3a0', { map: texTecido() });                       // cesto
      vasoTorno(S, [[0, 0], [0.05, 0], [0.07, 0.1], [0.075, 0.12], [0.06, 0.12], [0.055, 0.1], [0, 0.1]], '#f2efe8').position.set(0.64, 0.695, 0.32);
      copaFolhas(S, [[0.64, 0.32, 0.88, 0.09]], { miolo: '#2f6b38', cores: ['#4f9d55', '#5fb567', '#3f8a4a'], n: 22, comp: 0.05, larg: 0.026, seed: 11 });
      B(0.24, 0.24, 0.695, 0.24, 0.17, 0.05, '#7b61ff'); B(0.26, 0.25, 0.745, 0.2, 0.15, 0.045, '#ff9f1c');
      vasoTorno(S, [[0, 0], [0.045, 0], [0.06, 0.09], [0.05, 0.1], [0, 0.09]], '#c97b55').position.set(0.34, 1.135, 0.24);
      copaFolhas(S, [[0.34, 0.24, 1.29, 0.075]], { miolo: '#2f6b38', cores: ['#3f8a4a', '#57a860'], n: 18, comp: 0.045, larg: 0.02, seed: 23 });
      C(0.62, 0.24, 1.135, 0.04, 0.13, '#8fc7d9', { rough: 0.2 }); C(0.62, 0.24, 1.265, 0.02, 0.05, '#8fc7d9', { rough: 0.2 });
      B(0.38, 0.15, 1.575, 0.24, 0.03, 0.18, '#c9a24a', { metal: 0.6, rough: 0.3 }); B(0.4, 0.181, 1.595, 0.2, 0.004, 0.14, '#8fd3ff', { sombra: false }); S(0.5, 0.186, 1.63, 0.035, '#3fa34d', { sz: 0.1, sombra: false });   // porta-retrato
    },
    fonteZen({ C, S }) {   // fonte de pedra em três níveis com água correndo (v2.23: fios de água no lugar da redoma)
      const pedra = { rough: 0.9 }, agua = { opac: 0.8, rough: 0.05, metal: 0.1, sombra: false }, fio = { opac: 0.7, rough: 0.05, sombra: false };
      C(0.5, 0.5, 0, 0.42, 0.22, '#7d7b75', pedra); C(0.5, 0.5, 0.215, 0.37, 0.02, '#5fb3d9', agua);
      C(0.5, 0.5, 0.22, 0.08, 0.35, '#8c8a84', pedra);
      C(0.5, 0.5, 0.55, 0.24, 0.1, '#7d7b75', pedra); C(0.5, 0.5, 0.645, 0.21, 0.02, '#5fb3d9', agua);
      C(0.5, 0.5, 0.65, 0.05, 0.25, '#8c8a84', pedra);
      C(0.5, 0.5, 0.9, 0.13, 0.07, '#7d7b75', pedra); C(0.5, 0.5, 0.965, 0.11, 0.02, '#5fb3d9', agua);
      const queda = (n, giro, r, z0, z1, sai) => { for (let i = 0; i < n; i++) {
        const a = giro + i * Math.PI * 2 / n, p = (q, z) => [0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q, z];
        tubo(S, [p(r - 0.03, z0), p(r + sai * 0.7, z0 - 0.02), p(r + sai, z0 - (z0 - z1) * 0.45), p(r + sai * 1.1, z1)], 0.017, '#a9dcf2', fio, 0.011, 8);
        const [u, v] = p(r + sai * 1.1, 0); S(u, v, z1 + 0.012, 0.035, '#e6f6fd', { geo: GEO.esferaLow, sz: 0.3, opac: 0.8, sombra: false });
      } };
      queda(6, 0.3, 0.24, 0.67, 0.235, 0.06); queda(5, 0, 0.13, 0.985, 0.665, 0.04);
      [[0.2, 0.25], [0.78, 0.3], [0.3, 0.8], [0.75, 0.78]].forEach(([u, v]) => S(u, v, 0.23, 0.05, '#e9e2d4', { sz: 0.5 }));   // seixos
    },
    cristaleira({ B, C, S }) {   // cristaleira de madeira com portas de vidro e a coleção dentro
      const mad = { map: texMadeira(), rough: 0.5 };
      B(0.1, 0.25, 0, 0.8, 0.55, 0.1, '#5b3a24', mad);
      B(0.1, 0.25, 0.1, 0.06, 0.55, 1.75, '#5b3a24', mad); B(0.84, 0.25, 0.1, 0.06, 0.55, 1.75, '#5b3a24', mad);
      B(0.1, 0.25, 1.85, 0.8, 0.55, 0.08, '#5b3a24', mad); B(0.16, 0.25, 0.1, 0.68, 0.04, 1.75, '#5b3a24', mad);
      [0.55, 1.0, 1.42].forEach(z => B(0.16, 0.29, z, 0.68, 0.46, 0.02, '#dfe9ee', { opac: 0.5, rough: 0.05 }));
      C(0.3, 0.5, 0.12, 0.05, 0.2, '#c9a24a', { metal: 0.85, rough: 0.25 }); S(0.3, 0.5, 0.38, 0.07, '#c9a24a', { metal: 0.85, rough: 0.25, sz: 0.8 });   // taça
      C(0.6, 0.5, 0.12, 0.06, 0.28, '#2b5fa8', { rough: 0.3 });                                // vaso azul
      [[0.3, '#e84a5f'], [0.5, '#f2c14e'], [0.7, '#2fb36d']].forEach(([u, c]) => S(u, 0.5, 0.64, 0.06, c, { rough: 0.2 }));   // bolas de vidro
      C(0.5, 0.5, 1.02, 0.12, 0.02, '#f2efe8', { deitadoV: true }); C(0.5, 0.5, 1.15, 0.1, 0.012, '#2b5fa8', { deitadoV: true });   // prato de coleção
      [0.3, 0.45, 0.6].forEach((u, i) => B(u, 0.42, 1.44, 0.1, 0.1, 0.12 + i * 0.04, '#c9a24a', { metal: 0.85, rough: 0.25 }));   // medalhas e troféus
      B(0.12, 0.79, 0.12, 0.38, 0.02, 1.7, '#dfe9ee', { opac: 0.25, rough: 0.05, sombra: false, depthWrite: false });   // portas de vidro
      B(0.5, 0.79, 0.12, 0.38, 0.02, 1.7, '#dfe9ee', { opac: 0.25, rough: 0.05, sombra: false, depthWrite: false });
    },
    mastroBandeira({ B, C, S }) {   // v2.60: base redonda de mármore com aro e plaquinha, mastro de latão em dois trechos, ponteira de lança, corda com presilhas e bandeira com franja
      const ouro = { metal: 0.6, rough: 0.28 }, sem = { sombra: false }, L2 = (p, n = 26) => new T3.LatheGeometry(p.map(q => new T3.Vector2(...q)), n);
      S(0.5, 0.5, 0, 1, '#57504a', { rough: 0.35, geo: L2([[0.001, 0], [0.31, 0], [0.32, 0.015], [0.32, 0.05], [0.3, 0.065], [0.001, 0.065]], 30) }); S(0.5, 0.5, 0.065, 1, '#efebe3', { rough: 0.25, geo: L2([[0.001, 0], [0.25, 0], [0.255, 0.012], [0.235, 0.05], [0.14, 0.085], [0.1, 0.1], [0.001, 0.1]], 30) }); S(0.5, 0.5, 0.068, 1, '#c9a24a', { ...ouro, ...sem, geo: aroDeitado(0.256, 0.007, 5, 30) });
      S(0.5, 0.5, 0.16, 1, '#c9a24a', { ...ouro, geo: L2([[0.075, 0], [0.078, 0.02], [0.045, 0.04], [0.04, 0.09], [0.05, 0.1], [0.03, 0.125], [0.001, 0.125]], 18) }); { const p = B(-0.075, 0, -0.022, 0.15, 0.006, 0.044, '#d8b45e', { ...ouro, ...sem }), l = [0.006, -0.01].map((z, i) => B(-0.055 + i * 0.012, 0.006, z, 0.11 - i * 0.024, 0.001, 0.006, '#6b4f1c', sem)); fixo(pivo([p, ...l], 0.5, 0.045, 0.812, -0.12)); }
      C(0.5, 0.5, 0.27, 0.021, 0.92, '#d9b75f', ouro); C(0.5, 0.5, 1.19, 0.016, 0.94, '#d9b75f', ouro); S(0.5, 0.5, 1.16, 1, '#b98f36', { ...ouro, geo: L2([[0.022, 0], [0.03, 0.012], [0.03, 0.04], [0.017, 0.055]], 16) });
      S(0.5, 0.5, 2.12, 1, '#e0bd68', { ...ouro, geo: L2([[0.017, 0], [0.034, 0.012], [0.034, 0.024], [0.016, 0.036], [0.034, 0.062], [0.03, 0.09], [0.012, 0.15], [0.001, 0.19]], 16) });
      tubo(S, [[0.522, 0.512, 2.1], [0.527, 0.52, 1.5], [0.524, 0.52, 1.02]], 0.0045, '#f2e6d0', { rough: 0.9, ...sem }, 0.0045, 6); tubo(S, [[0.524, 0.52, 1.02], [0.54, 0.53, 0.92], [0.505, 0.53, 0.86], [0.49, 0.53, 0.95], [0.515, 0.525, 1.0]], 0.0045, '#f2e6d0', { rough: 0.9, ...sem }, 0.0045, 12); B(0.485, 0.515, 0.99, 0.05, 0.016, 0.014, '#b98f36', { ...ouro, ...sem }); [2.07, 1.69].forEach(z => S(0.518, 0.505, z, 0.012, '#b98f36', { ...ouro, ...sem, geo: GEO.esferaMed }));
      const geo = new T3.PlaneGeometry(0.66, 0.42, 18, 6); geo.translate(0.33, 0, 0);
      const base = Float32Array.from(geo.attributes.position.array);
      const band = S(0.52, 0.5, 1.88, 1, '#ffffff', { geo, rough: 0.85 }); band.material.side = T3.DoubleSide; band.userData.anima = true;
      quadroVivo('bandeiraEmpresa', 320, 204, c => {
        c.fillStyle = '#e0b04a'; c.fillRect(0, 0, 320, 204); c.fillStyle = '#b5842a'; for (let i = 0; i < 40; i++) { c.fillRect(i * 8, 0, 2, 9); c.fillRect(i * 8, 195, 2, 9); if (i < 26) c.fillRect(311, i * 8, 9, 2); }   // franja dourada
        const g = c.createLinearGradient(0, 0, 0, 204); g.addColorStop(0, '#ffab33'); g.addColorStop(1, '#f28c0f'); c.fillStyle = g; c.fillRect(0, 9, 311, 186); c.fillStyle = 'rgba(150,80,0,.35)'; c.fillRect(0, 9, 14, 186); c.strokeStyle = '#ffe2a8'; c.lineWidth = 3; c.strokeRect(24, 20, 276, 164);
        c.fillStyle = '#fff6e0'; [[118, 108, 22, 44], [150, 84, 22, 68], [182, 60, 22, 92]].forEach(([x, y, w, h]) => { c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill(); }); c.strokeStyle = '#fff6e0'; c.lineWidth = 8; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(108, 86); c.lineTo(196, 36); c.moveTo(170, 35); c.lineTo(197, 35); c.lineTo(186, 58); c.stroke();
      })(band);
      const p = geo.attributes.position;
      animar.push(() => { for (let i = 0; i < p.count; i++) { const x = base[i * 3], k = x / 0.66; p.setZ(i, Math.sin(x * 9 - t * 3.2) * 0.035 * k + Math.sin(x * 5 - t * 1.7) * 0.015 * k); p.setY(i, base[i * 3 + 1] - k * k * 0.03); } p.needsUpdate = true; geo.computeVertexNormals(); });
    },
    carrinhoBar({ B, C, S }) {   // carrinho de bar dourado com garrafas e taças (v2.24: quatro rodas, balde de gelo e puxador)
      const ouro = { metal: 0.85, rough: 0.25 }, vid = { opac: 0.6, rough: 0.05 }, dz = '#c9a24a';
      [[0.2, 0.25], [0.78, 0.25], [0.2, 0.73], [0.78, 0.73]].forEach(([u, v]) => { C(u, v, 0.12, 0.015, 0.8, dz, ouro); C(u, v, 0.065, 0.065, 0.03, '#1f2024', { deitadoU: true }); C(u, v, 0.065, 0.025, 0.036, dz, { ...ouro, deitadoU: true }); });
      [0.32, 0.8].forEach(z => {
        B(0.18, 0.23, z, 0.62, 0.52, 0.025, '#dfe9ee', vid);
        [[0.2, 0.25, 0.78, 0.25], [0.2, 0.73, 0.78, 0.73], [0.2, 0.25, 0.2, 0.73], [0.78, 0.25, 0.78, 0.73]].forEach(([a, b, c, d]) => [0, 0.1].forEach(h => tubo(S, [[a, b, z + 0.012 + h], [c, d, z + 0.012 + h]], 0.01, dz, ouro, 0.01, 1)));   // moldura e guarda-corpo
      });
      tubo(S, [[0.78, 0.27, 0.9], [0.9, 0.3, 0.97], [0.92, 0.49, 0.98], [0.9, 0.68, 0.97], [0.78, 0.71, 0.9]], 0.014, dz, ouro);   // puxador
      [['#2f6a3a', 0.29], ['#7a2a2a', 0.41], ['#c98a3a', 0.53]].forEach(([c, u]) => { C(u, 0.38, 0.825, 0.045, 0.2, c, { rough: 0.15 }); C(u, 0.38, 1.02, 0.03, 0.05, c, { rough: 0.15, geo: GEO.cone }); C(u, 0.38, 1.06, 0.016, 0.08, c, { rough: 0.15 }); C(u, 0.38, 1.13, 0.018, 0.02, '#e9d9a8'); C(u, 0.38, 0.88, 0.047, 0.08, '#f7efd8', { sombra: false }); });
      [[0.36, 0.6], [0.47, 0.62]].forEach(([u, v]) => { C(u, v, 0.826, 0.03, 0.006, '#e8f2f6', vid); C(u, v, 0.83, 0.006, 0.08, '#e8f2f6', vid); S(u, v, 0.94, 0.038, '#e8f2f6', { ...vid, sy: 1.1, geo: GEO.esferaLow }); });
      vasoTorno(S, [[0, 0], [0.055, 0], [0.075, 0.14], [0.082, 0.145], [0.074, 0.15], [0.068, 0.11], [0, 0.1]], '#d5dbe2', { metal: 0.5, rough: 0.3 }).position.set(0.67, 0.826, 0.55);
      [[0, 0], [0.035, 0.02], [-0.03, 0.025], [0.01, -0.035]].forEach(([a, b], i) => { B(0.67 + a - 0.02, 0.55 + b - 0.02, 0.94 + (i % 2) * 0.012, 0.04, 0.04, 0.04, '#e6f6ff', { rough: 0.1 }).rotation.y = i; });
      [0.32, 0.5, 0.66].forEach((u, i) => { const c = ['#2f6a3a', '#1f3f6a', '#6a2f4f'][i]; C(u, 0.48, 0.345, 0.048, 0.2, c, { rough: 0.15 }); C(u, 0.48, 0.545, 0.018, 0.09, c, { rough: 0.15 }); });
    },
    telescopio({ B, C, S }) {   // v2.59: telescópio de latão com faixa de couro, buscador, ocular em cotovelo, forquilha e tripé de madeira com bandeja
      const mad = { map: texMadeira(), rough: 0.5 }, lat = { metal: 0.6, rough: 0.3 }, sem = { sombra: false };
      [0.55, 2.65, 4.74].forEach(a => {
        const p = (r, z) => [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, z], q = (r, z, d) => { const [u, v] = p(r, z); return [u - Math.sin(a) * d, v + Math.cos(a) * d, z]; };
        [-0.024, 0.024].forEach(d => tubo(S, [q(0.05, 0.98, d), q(0.13, 0.72, d), q(0.215, 0.44, d * 0.7)], 0.015, '#7a4c2a', mad, 0.014, 3));   // perna dupla em cima
        tubo(S, [p(0.17, 0.59), p(0.25, 0.32), p(0.335, 0.03)], 0.021, '#6b4024', mad, 0.017, 3); tubo(S, [p(0.196, 0.5), p(0.206, 0.47), p(0.216, 0.44)], 0.031, '#c9a24a', lat, 0.031, 2); S(...p(0.338, 0.018), 0.022, '#2b2d31', { geo: GEO.esferaMed });
        tubo(S, [p(0.03, 0.5), p(0.1, 0.5), p(0.185, 0.51)], 0.008, '#c9a24a', lat, 0.008, 2);
      });
      C(0.5, 0.5, 0.49, 0.1, 0.016, '#7a4c2a', mad); C(0.5, 0.5, 0.506, 0.104, 0.008, '#c9a24a', lat);
      S(0.5, 0.5, 0.95, 1, '#c9a24a', { ...lat, geo: new T3.LatheGeometry([[0.001, 0], [0.075, 0], [0.085, 0.02], [0.075, 0.045], [0.045, 0.06], [0.04, 0.12], [0.055, 0.14], [0.001, 0.145]].map(p => new T3.Vector2(...p)), 20) });
      const D = [0.81, 0.17, 0.56], N = [-0.54, -0.11, 0.83], c0 = [0.5, 0.5, 1.24], e = (k, h = 0) => c0.map((x, i) => x + D[i] * k + N[i] * h), reto = (a, b, h = 0) => [e(a, h), e((a + b) / 2, h), e(b, h)];
      [-1, 1].forEach(s => tubo(S, [[0.5, 0.5, 1.08], [0.5 - 0.017 * s, 0.5 + 0.075 * s, 1.13], [0.5 - 0.017 * s, 0.5 + 0.082 * s, 1.26]], 0.014, '#b08a36', lat, 0.014, 6)); [-1, 1].forEach(s => S(0.5 - 0.02 * s, 0.5 + 0.092 * s, 1.24, 0.026, '#c9a24a', { ...lat, geo: GEO.esferaMed, sy: 0.6 }));   // forquilha
      const T = (a, b, r, c, op = lat, r1 = r, h = 0) => tubo(S, reto(a, b, h), r, c, op, r1, 2);
      T(-0.3, 0.36, 0.056, '#d1aa50'); T(-0.12, 0.13, 0.0585, '#6b2f28', { rough: 0.75 }); [-0.13, 0.135].forEach(k => T(k - 0.012, k + 0.012, 0.064, '#e0bd68')); T(0.3, 0.45, 0.074, '#c39a40'); T(0.435, 0.46, 0.08, '#e0bd68');
      T(0.452, 0.4615, 0.068, '#17202c', sem); { const l = S(...e(0.45), 0.067, '#8fc6e2', { rough: 0.05, metal: 0.2, geo: GEO.esferaMed, sombra: false }); l.scale.multiplyScalar(0.9); }
      T(-0.38, -0.29, 0.043, '#b08a36'); T(-0.41, -0.375, 0.05, '#e0bd68'); tubo(S, [e(-0.4), e(-0.455, 0.01), e(-0.465, 0.1)], 0.026, '#23252a', {}, 0.03, 6); [-1, 1].forEach(s => { const [u, v, z] = e(-0.335, -0.02); S(u - 0.02 * s, v + 0.058 * s, z, 0.02, '#23252a', { geo: GEO.esferaMed, sy: 0.7, ...sem }); });   // focalizador
      T(-0.2, 0.08, 0.02, '#c39a40', lat, 0.02, 0.1); T(0.07, 0.1, 0.026, '#e0bd68', lat, 0.026, 0.1); [-0.14, 0.03].forEach(k => tubo(S, [e(k, 0.05), e(k, 0.075), e(k, 0.1)], 0.009, '#b08a36', lat, 0.009, 2));   // buscador
    },
    mesaXadrez({ B, C, S, L }) {   // v2.30: mesa de clube com tabuleiro 8x8, peças torneadas no meio da partida, relógio de xadrez e banquetas
      const mad = { map: texMadeira(), rough: 0.5 }, cx = L / 2;
      vasoTorno(S, [[0, 0], [0.2, 0], [0.2, 0.03], [0.12, 0.06], [0.06, 0.12], [0.045, 0.4], [0.06, 0.5], [0.05, 0.62], [0.1, 0.66], [0, 0.66]], '#3a2a1f', mad).position.x = cx;
      B(cx - 0.42, 0.08, 0.66, 0.84, 0.84, 0.05, '#5b3a26', mad);
      B(cx - 0.33, 0.17, 0.71, 0.66, 0.66, 0.018, '#3a2a1f', mad);
      const tab = B(cx - 0.31, 0.19, 0.728, 0.62, 0.62, 0.004, '#ffffff', { sombra: false, rough: 0.45 });
      quadroVivo('tabuleiroXadrez', 256, 256, c => { c.fillStyle = '#6b4226'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#7a4a2a' : '#ecd9b0'; c.fillRect(12 + i * 29, 12 + j * 29, 29, 29); } c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.strokeRect(11, 11, 234, 234); })(tab);
      const P = (pts) => new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r * 1.15, y * 1.15)), 14);
      const G = {
        p: P([[0, 0], [0.026, 0], [0.026, 0.008], [0.018, 0.014], [0.011, 0.03], [0.009, 0.044], [0.016, 0.049], [0.009, 0.053], [0.015, 0.064], [0.015, 0.072], [0.009, 0.082], [0, 0.085]]),
        t: P([[0, 0], [0.028, 0], [0.028, 0.01], [0.02, 0.017], [0.016, 0.06], [0.023, 0.066], [0.023, 0.092], [0.017, 0.092], [0.017, 0.086], [0, 0.086]]),
        b: P([[0, 0], [0.027, 0], [0.027, 0.009], [0.017, 0.016], [0.01, 0.05], [0.018, 0.056], [0.01, 0.061], [0.015, 0.076], [0.015, 0.09], [0.008, 0.104], [0.004, 0.11], [0.006, 0.114], [0, 0.119]]),
        q: P([[0, 0], [0.029, 0], [0.029, 0.01], [0.018, 0.018], [0.011, 0.07], [0.02, 0.077], [0.011, 0.083], [0.021, 0.113], [0.012, 0.117], [0.008, 0.121], [0.009, 0.128], [0, 0.133]]),
        k: P([[0, 0], [0.03, 0], [0.03, 0.01], [0.019, 0.019], [0.012, 0.078], [0.021, 0.085], [0.012, 0.09], [0.019, 0.118], [0.016, 0.124], [0, 0.126]]),
        c: P([[0, 0], [0.027, 0], [0.027, 0.009], [0.018, 0.016], [0.014, 0.024], [0, 0.024]]),
      };
      const cav = new T3.Shape(); [[-0.012, 0], [0.016, 0], [0.018, 0.03], [0.012, 0.05], [-0.004, 0.064], [-0.016, 0.058], [-0.026, 0.044], [-0.024, 0.036], [-0.01, 0.038], [-0.014, 0.02]].forEach(([a, b], i) => i ? cav.lineTo(a, b) : cav.moveTo(a, b));
      const cabeca = new T3.ExtrudeGeometry(cav, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }); cabeca.translate(0, 0, -0.009); cabeca.scale(1.15, 1.15, 1.15);
      const pos = (i, j) => [cx - 0.31 + 0.0109 + (i + 0.5) * 0.0703, 0.19 + 0.0109 + (j + 0.5) * 0.0703];
      const branca = { rough: 0.35 }, preta = { rough: 0.3 };
      [['k', 0, 6, 0], ['t', 0, 5, 0], ['p', 1, 5, 0], ['p', 1, 6, 0], ['p', 1, 7, 0], ['p', 3, 2, 0], ['q', 2, 3, 0], ['n', 2, 5, 0], ['b', 3, 4, 0], ['p', 1, 0, 0],
       ['k', 7, 1, 1], ['t', 7, 3, 1], ['p', 6, 0, 1], ['p', 6, 1, 1], ['p', 6, 2, 1], ['p', 4, 4, 1], ['q', 5, 1, 1], ['n', 5, 2, 1], ['b', 4, 6, 1], ['p', 6, 6, 1]].forEach(([tp, i, j, lado]) => {
        const [u, v] = pos(i, j), cor = lado ? '#24252b' : '#f6efe0', op = lado ? preta : branca;
        if (tp === 'n') { S(u, v, 0.732, 1, cor, { ...op, geo: G.c }); const h = S(u, v, 0.758, 1, cor, { ...op, geo: cabeca }); h.rotation.y = lado ? 0 : Math.PI; return; }
        S(u, v, 0.732, 1, cor, { ...op, geo: G[tp] });
        if (tp === 'k') { B(u - 0.004, v - 0.004, 0.875, 0.008, 0.008, 0.032, cor, { ...op, sombra: false }); B(u - 0.012, v - 0.004, 0.888, 0.024, 0.008, 0.008, cor, { ...op, sombra: false }); }
      });
      [[cx - 0.4, 0.86, '#24252b'], [cx + 0.36, 0.12, '#f6efe0']].forEach(([u, v, cor]) => { const d = S(u, v, 0.725, 1, cor, { geo: G.p, rough: 0.35 }); d.rotation.x = Math.PI / 2; d.position.y = 0.735; });   // peças capturadas, deitadas
      B(cx - 0.09, 0.82, 0.71, 0.18, 0.07, 0.07, '#4a2f1d', mad);                                                          // relógio de xadrez
      [-1, 1].forEach(s => { C(cx + s * 0.045, 0.892, 0.745, 0.024, 0.004, '#f8f4ea', { deitadoV: true, sombra: false }); C(cx + s * 0.045, 0.855, 0.78, 0.012, 0.016, s > 0 ? '#c0392b' : '#2b2d31'); });
      [0.28, L - 0.28].forEach(u => {
        for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + (u > 1 ? 0 : Math.PI / 3); tubo(S, [[u, 0.5, 0.43], [u + Math.cos(a) * 0.14, 0.5 + Math.sin(a) * 0.14, 0]], 0.018, '#3a2a1f', mad, 0.014); }
        C(u, 0.5, 0.18, 0.1, 0.012, '#3a2a1f', mad);                                                                       // aro de pé
        C(u, 0.5, 0.42, 0.17, 0.04, '#3a2a1f', mad); S(u, 0.5, 0.46, 0.5, '#2f6b4f', { geo: GEO.puffGomos, sz: 0.25, rough: 0.6 });
      });
    },
    // ---- divisórias (paredes internas): pintadas com a mesma cor das paredes da sala ----
    divisoria({ B, L }) { paredeInterna(B, 0, L); moldurasInternas(B, 0, L); },
    divisoria_porta({ B, L }) {
      paredeInterna(B, 0, 1, true, false); paredeInterna(B, L - 1, L, false, true); moldurasInternas(B, 0, 0.97); moldurasInternas(B, L - 0.97, L);
      const cor = (st.corParede || { dir: '#b9c7b9' }).dir, m = { map: texMadeira() };
      B(1, -0.08, 2.08, L - 2, 0.16, 0.32, cor);                        // verga em cima da passagem
      B(1, -0.1, 2.4, L - 2, 0.2, 0.04, '#efe6d3');
      B(0.97, -0.11, 0, 0.06, 0.22, 2.1, '#8a6440', m); B(L - 1.03, -0.11, 0, 0.06, 0.22, 2.1, '#8a6440', m);   // batentes
      B(0.97, -0.11, 2.05, L - 1.94, 0.22, 0.06, '#8a6440', m);
    },
    divisoria_vidro({ B, L }) { vidroInterno(B, L, false); },
    // peças em L: parede na borda de trás e na da esquerda, fechando o canto (o quadrado de dentro fica livre)
    divisoria_canto({ B, L, D }) { paredeInterna(B, 0, L); paredeInternaLado(B, 0, D); moldurasInternas(B, ESP_DIV, L, false, [1]); moldurasInternas(B, 0, L, false, [-1]); moldurasInternas(B, ESP_DIV, D, true, [1]); moldurasInternas(B, 0, D, true, [-1]); },
    divisoria_vidro_canto({ B, L, D }) { vidroInterno(B, L, false); vidroInterno(B, D, true); },
    mureta({ B, S, L }) {   // v1.35: em cima da borda de trás, como as outras divisórias (v2.24: floreira com folhas e flores)
      const cor = (st.corParede || { dir: '#b9c7b9' }).dir;
      B(0, -0.2, 0, L, 0.4, 0.85, cor);
      B(-0.02, -0.22, 0.85, L + 0.04, 0.44, 0.05, '#efe6d3'); B(-0.012, -0.214, 0, L + 0.024, 0.428, 0.1, '#efe6d3');   // v2.65: rodapé e almofadas em relevo
      for (let k = 0, n = Math.max(1, Math.round(L / 1)); k < n; k++) [-1, 1].forEach(s => { const w = L / n; B(k * w + 0.1, s > 0 ? 0.192 : -0.214, 0.2, w - 0.2, 0.022, 0.54, corDeTom(cor, 0.88), { sombra: false }); B(k * w + 0.135, s > 0 ? 0.196 : -0.22, 0.235, w - 0.27, 0.024, 0.47, corDeTom(cor, 1.04), { sombra: false }); });
      B(0.06, -0.16, 0.9, L - 0.12, 0.32, 0.18, '#7a5a3c', { map: texMadeira() });   // floreira
      B(0.1, -0.12, 1.06, L - 0.2, 0.24, 0.03, '#4b3826');
      const tufos = []; for (let u = 0.2, i = 0; u < L - 0.1; u += 0.2, i++) tufos.push([u, Math.sin(u * 7) * 0.03, 1.15 + (i % 3) * 0.02, 0.115 + (i % 2) * 0.02]);
      copaFolhas(S, tufos, { miolo: '#2f6b38', cores: ['#3fa34d', '#57c065', '#2f8f43', '#7cc46a'], n: 15, comp: 0.07, larg: 0.032, seed: 41 });
      tufos.forEach(([u, v, z, r], i) => { if (i % 2) return; [-1, 1].forEach(s => { S(u + 0.05 * s, v + s * r * 0.92, z + r * 0.45, 0.03, ['#e84a5f', '#f2c14e', '#f7a8c4'][(i / 2) % 3], { sy: 0.8, geo: GEO.esferaLow, sombra: false }); }); });
    },
    // ---- v1.35: divisórias curtas (1 quadrado), ripado, madeira, LED e neon ----
    divisoria_curta({ B, L }) { paredeInterna(B, 0, L); moldurasInternas(B, 0, L); },
    divisoria_vidro_curta({ B, L }) { vidroInterno(B, L, false); },
    divisoria_ripado({ B, L }) { ripadoInterno(B, L); },
    divisoria_ripado_curta({ B, L }) { ripadoInterno(B, L); },
    divisoria_madeira({ B, L }) {   // painel de madeira lisa com frisos verticais
      const e = ESP_DIV, m = { map: texMadeira(), rough: 0.55 };
      B(-e, -e, 0, L + 2 * e, 2 * e, 2.4, '#b98a5a', m);
      for (let u = 0.5; u < L; u += 0.5) [-e - 0.006, e - 0.004].forEach(v => B(u - 0.012, v, 0.14, 0.024, 0.01, 2.22, '#8a6440', { sombra: false }));
      B(-e - 0.005, -e - 0.02, 2.4, L + 2 * e + 0.01, 2 * e + 0.04, 0.04, '#6e5a44', m);
      B(-e, -e - 0.02, 0, L + 2 * e, 2 * e + 0.04, 0.12, '#6e5a44', m);
    },
    divisoria_led({ B, L }) {   // v2.25: painel de LED com ondas de luz dos dois lados, moldura fina e rodapé técnico
      paredeInterna(B, 0, L);
      const e = ESP_DIV, telas = [], ondas = quadroVivo('ledOndas', 320, 288, g => {
        const d = g.createLinearGradient(0, 0, 320, 288); d.addColorStop(0, '#5a5a5a'); d.addColorStop(1, '#262626'); g.fillStyle = d; g.fillRect(0, 0, 320, 288);
        [[70, 34, '#8a8a8a'], [120, 28, '#b8b8b8'], [168, 24, '#e6e6e6'], [214, 30, '#9c9c9c']].forEach(([y, h, c], k) => { g.fillStyle = c; g.globalAlpha = 0.75; g.beginPath(); for (let x = 0; x <= 320; x += 8) g.lineTo(x, y + Math.sin(x / 46 + k * 1.3) * 26); for (let x = 320; x >= 0; x -= 8) g.lineTo(x, y + h * (0.4 + 0.6 * Math.sin(x / 320 * Math.PI)) + Math.sin(x / 46 + k * 1.3 + 0.35) * 26); g.fill(); });
        g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 0; x < 320; x += 40) g.fillRect(x, 0, 2, 288); for (let y = 0; y < 288; y += 36) g.fillRect(0, y, 320, 2);   // módulos do painel
      });
      [[-e - 0.012, -e - 0.022], [e + 0.004, e + 0.014]].forEach(([vm, vt]) => {
        B(0.07, vm, 0.4, L - 0.14, 0.008, 1.74, '#15171b', { sombra: false, arred: false });
        telas.push(ondas(B(0.1, vt, 0.43, L - 0.2, 0.008, 1.68, '#333333', { emis: 0x3355ff, emisI: 1.7, sombra: false, arred: false })));
      });
      const seed = Math.random();
      animar.push(() => telas.forEach((m, i) => m.material.emissive.setHSL((t * 0.04 + seed + i * 0.08) % 1, 0.85, 0.55)));
    },
    divisoria_neon({ B, S, L }) {   // parede com neon (moldura, raio e faíscas) dos dois lados
      paredeInterna(B, 0, L);
      const e = ESP_DIV, tubos = [], rosa = { emis: 0xff1f8e, emisI: 1.1, rough: 0.3, sombra: false }, ciano = { emis: 0x00c8ff, emisI: 1.1, rough: 0.3, sombra: false }, amar = { emis: 0xffb020, emisI: 1.1, rough: 0.3, sombra: false };
      const linhas = { rosa: [], ciano: [], amar: [] };   // cada cor vira uma peça só (leve no celular)
      const traco = (pts, v, cor, fecha) => { const p = fecha ? [...pts, pts[0]] : pts; for (let i = 0; i < p.length - 1; i++) linhas[cor].push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], v]); };
      [-e - 0.025, e + 0.025].forEach(v => {
        const c = L / 2, a = 0.2, b = L - 0.2, q = 0.12;
        traco([[a + q, 0.7], [b - q, 0.7], [b, 0.7 + q], [b, 1.95 - q], [b - q, 1.95], [a + q, 1.95], [a, 1.95 - q], [a, 0.7 + q]], v, 'rosa', true);
        traco([[c + 0.08, 1.78], [c - 0.2, 1.28], [c - 0.02, 1.28], [c - 0.1, 0.87], [c + 0.2, 1.42], [c + 0.02, 1.42]], v, 'ciano', true);   // raio
        if (L > 1.4) [-1, 1].forEach(s => [[0.42, 1.6, 0.1], [0.5, 1.12, 0.07]].forEach(([d, z, r]) => { traco([[c + s * d, z + r], [c + s * d, z - r]], v, 'amar'); traco([[c + s * d - r, z], [c + s * d + r, z]], v, 'amar'); }));   // faíscas
      });
      [['rosa', '#ff3d9a', rosa], ['ciano', '#22d3ff', ciano], ['amar', '#ffc94d', amar]].forEach(([k, cor, op]) => { if (linhas[k].length) tubos.push(S(0, 0, 0, 1, cor, { ...op, geo: hastesGeo(linhas[k], 0.02) })); });
      const seed = Math.random() * 10;
      animar.push(() => { const k = Math.sin(t * 6 + seed) > 0.985 ? 0.3 : 1.1; tubos.forEach(m => { m.material.emissiveIntensity = k; }); });
    },
    cozinhaEquipe({ B, C, L }) {   // cozinha da equipe: armários, cooktop, coifa, pia e geladeira pequena
      const mad = { map: texMadeira(), rough: 0.5 }, inox = { metal: 0.75, rough: 0.25 };
      B(0.04, 0.1, 0, L - 0.7, 0.78, 0.88, '#e9e4da', { rough: 0.5 });                     // armários de baixo
      for (let u = 0.5; u < L - 0.7; u += 0.6) B(u - 0.01, 0.875, 0.08, 0.02, 0.02, 0.72, '#cfc8ba');
      for (let u = 0.25; u < L - 0.7; u += 0.6) B(u, 0.89, 0.66, 0.12, 0.02, 0.025, '#8a8f98', inox);
      B(0.02, 0.06, 0.88, L - 0.66, 0.86, 0.05, '#4b4f57', { rough: 0.35 });               // tampo
      B(0.02, 0.03, 0.93, L - 0.66, 0.03, 1.47, '#dfeaf0', { rough: 0.3 });                 // azulejo até o alto: a coifa e o armário ficam presos nele
      for (let z = 1.05; z < 2.4; z += 0.15) B(0.02, 0.058, z, L - 0.66, 0.004, 0.006, '#b9cad3', { sombra: false });
      B(0.25, 0.25, 0.93, 0.7, 0.5, 0.02, '#15171b', { rough: 0.2 });                       // cooktop
      [[0.42, 0.38], [0.78, 0.38], [0.42, 0.62], [0.78, 0.62]].forEach(([u, v]) => C(u, v, 0.95, 0.09, 0.005, '#3d4047'));
      B(0.2, 0.05, 1.75, 0.8, 0.45, 0.18, '#c3cad1', inox);                                  // coifa
      B(0.5, 0.06, 1.93, 0.2, 0.2, 0.47, '#c3cad1', inox);
      B(1.3, 0.24, 0.93, 0.6, 0.44, 0.02, '#c3cad1', inox);                                  // pia
      B(1.35, 0.29, 0.935, 0.5, 0.34, 0.02, '#6f7882', inox);
      C(1.6, 0.14, 0.93, 0.025, 0.3, '#c3cad1', inox);
      B(L - 0.62, 0.1, 0, 0.58, 0.8, 1.7, '#e9ecef', { ...inox, metal: 0.4 });               // geladeira
      B(L - 0.6, 0.895, 1.05, 0.54, 0.01, 0.01, '#9aa1ad');
      B(L - 0.12, 0.91, 1.15, 0.03, 0.03, 0.4, '#8a8f98', inox);
      B(L - 0.12, 0.91, 0.45, 0.03, 0.03, 0.4, '#8a8f98', inox);
      B(1.15, 0.1, 1.5, L - 1.9, 0.35, 0.6, "#c99c64", mad);                                // armário de cima, ao lado da coifa
    },
    trofeu({ B, S }) {   // v2.24: taça torneada com alças e placa virada para a frente
      const ouro = { metal: 0.85, rough: 0.22, emis: 0x6b4a00, emisI: 0.35 }, mad = { map: texMadeira(), rough: 0.5 };
      B(0.17, 0.17, 0, 0.66, 0.66, 0.08, '#3e271b', mad); B(0.22, 0.22, 0.08, 0.56, 0.56, 0.64, '#5b3a29', mad); B(0.17, 0.17, 0.72, 0.66, 0.66, 0.06, '#3e271b', mad);
      quadroVivo('placaTrofeu', 192, 96, g => { g.fillStyle = '#edc24a'; g.fillRect(0, 0, 192, 96); g.strokeStyle = '#8a6414'; g.lineWidth = 5; g.strokeRect(6, 6, 180, 84); g.fillStyle = '#5e420a'; g.font = '800 50px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Nº 1', 96, 51); })(B(0.34, 0.782, 0.32, 0.32, 0.012, 0.16, '#ffffff', { rough: 0.35, sombra: false }));
      const taca = vasoTorno(S, [[0, 0], [0.15, 0], [0.15, 0.03], [0.11, 0.05], [0.04, 0.09], [0.03, 0.17], [0.045, 0.2], [0.03, 0.22], [0.09, 0.27], [0.16, 0.36], [0.185, 0.48], [0.195, 0.56], [0.205, 0.57], [0.18, 0.565], [0.165, 0.46], [0.1, 0.34], [0, 0.31]], '#f2c14e', ouro); taca.position.y = 0.78;
      [-1, 1].forEach(s => tubo(S, [[0.5 + s * 0.18, 0.5, 1.29], [0.5 + s * 0.3, 0.5, 1.28], [0.5 + s * 0.29, 0.5, 1.15], [0.5 + s * 0.13, 0.5, 1.09]], 0.016, '#f2c14e', ouro));
      S(0.5, 0.676, 1.24, 0.05, '#fff3b0', { geo: GEO.estrela, emis: 0xfff3b0, emisI: 0.6 });
      animar.push(() => { taca.material.emissiveIntensity = 0.35 + Math.sin(t * 2.4) * 0.12; });
    },
    neon({ B, C, L }) {   // letreiro neon com o texto ABERTO (v2.23: eram barras sem significado)
      [0.25, L - 0.25].forEach(u => { C(u, 0.5, 0, 0.16, 0.04, '#2b2d36', { metal: 0.6 }); C(u, 0.5, 0.04, 0.028, 1.0, '#2b2d36', { metal: 0.6 }); });
      B(0.1, 0.44, 1.0, L - 0.2, 0.1, 0.72, '#1d1b2b');
      if (!TX.neonAberto) {
        const c = novaTela(512, 200), g = c.getContext('2d');
        g.fillStyle = '#171525'; g.fillRect(0, 0, 512, 200); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const brilho = (cor, desenha) => { g.shadowColor = cor; g.strokeStyle = cor; [[26, 9], [12, 7]].forEach(([b, l]) => { g.shadowBlur = b; g.lineWidth = l; desenha(); }); g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; desenha(); };
        brilho('#ff3d9a', () => { g.beginPath(); g.moveTo(44, 20); g.lineTo(468, 20); g.quadraticCurveTo(492, 20, 492, 44); g.lineTo(492, 156); g.quadraticCurveTo(492, 180, 468, 180); g.lineTo(44, 180); g.quadraticCurveTo(20, 180, 20, 156); g.lineTo(20, 44); g.quadraticCurveTo(20, 20, 44, 20); g.stroke(); });
        g.font = '800 98px Nunito, sans-serif'; brilho('#22d3ff', () => g.strokeText('ABERTO', 256, 106, 430));
        TX.neonAberto = compartilhar(new T3.CanvasTexture(c)); TX.neonAberto.encoding = T3.sRGBEncoding;
      }
      const luz = B(0.14, 0.54, 1.04, L - 0.28, 0.012, 0.64, '#ffffff', { emis: 0xffffff, emisI: 0.9, sombra: false });
      luz.material.map = luz.material.emissiveMap = TX.neonAberto; luz.material.needsUpdate = true;
      const seed = Math.random() * 10;
      animar.push(() => { luz.material.emissiveIntensity = Math.sin(t * 7 + seed) > 0.985 ? 0.25 : 0.9; });
    },
    // ---------- prêmios de nível ----------
    notaEmoldurada({ B, S }) {   // v2.28 · nível 5: a primeira nota que entrou no caixa, emoldurada num cavalete
      const mad = { map: texMadeira(), rough: 0.5 }, ouro = { metal: 0.8, rough: 0.28 };
      [[0.465, 0.18], [0.535, 0.82]].forEach(([a, b]) => tubo(S, [[a, 0.5, 1.36], [(a + b) / 2, 0.52, 0.69], [b, 0.54, 0.015]], 0.022, '#5b3a29', mad));
      tubo(S, [[0.5, 0.48, 1.36], [0.5, 0.31, 0.69], [0.5, 0.14, 0.015]], 0.022, '#5b3a29', mad);
      S(0.5, 0.49, 1.37, 0.05, '#5b3a29', { ...mad, geo: GEO.esferaMed });
      B(0.14, 0.52, 0.6, 0.72, 0.12, 0.035, '#6b4a2e', mad);
      B(0.08, 0.545, 0.635, 0.84, 0.05, 0.56, '#e6c36a', ouro); B(0.125, 0.59, 0.68, 0.75, 0.012, 0.47, '#1d2b4f', { rough: 0.8 });
      quadroVivo('primeiraNota', 384, 200, g => {
        g.fillStyle = '#d8ecd0'; g.fillRect(0, 0, 384, 200); g.strokeStyle = '#3f8f5a'; g.lineWidth = 10; g.strokeRect(12, 12, 360, 176); g.lineWidth = 3; g.strokeRect(25, 25, 334, 150);
        g.fillStyle = '#3f8f5a'; g.beginPath(); g.arc(192, 90, 48, 0, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#f4fbf0'; g.font = '800 72px Nunito, sans-serif'; g.fillText('$', 192, 94); g.fillStyle = '#2c6e43'; g.font = '800 46px Nunito, sans-serif'; [[62, 58], [322, 58]].forEach(([x, y]) => g.fillText('1', x, y));
        g.font = '800 25px Nunito, sans-serif'; g.fillText('PRIMEIRA VENDA', 192, 157);
      })(B(0.185, 0.602, 0.75, 0.63, 0.006, 0.33, '#ffffff', { sombra: false, rough: 0.8 }));
      B(0.38, 0.6, 0.652, 0.24, 0.012, 0.035, '#c9922a', ouro);
    },
    maqueteCidade({ B, C, S, L }) {   // v2.28 · nível 20: a cidade inteira numa maquete, com a matriz laranja no meio
      const mad = { map: texMadeira(), rough: 0.5 }, ouro = { metal: 0.8, rough: 0.3 };
      B(0.16, 0.16, 0, L - 0.32, 0.68, 0.07, '#3e271b', mad); B(0.2, 0.2, 0.07, L - 0.4, 0.6, 0.5, '#6b4a2e', mad);
      [0.3, 1.03].forEach(u => B(u, 0.795, 0.14, 0.67, 0.012, 0.36, '#7d5836', mad)); B(0.07, 0.07, 0.57, L - 0.14, 0.86, 0.07, '#5b3a29', mad); B(0.85, 0.925, 0.583, 0.3, 0.012, 0.044, '#e6c36a', ouro);
      B(0.11, 0.11, 0.64, L - 0.22, 0.78, 0.02, '#8fbf6a', { rough: 0.95 });
      const z = 0.66; B(0.11, 0.46, z, L - 0.22, 0.1, 0.006, '#5d6470', { sombra: false }); [0.62, 1.28].forEach(u => B(u, 0.11, z, 0.09, 0.78, 0.006, '#5d6470', { sombra: false }));
      for (let i = 0; i < 12; i++) B(0.16 + i * 0.145, 0.507, z + 0.006, 0.06, 0.008, 0.002, '#f4efe4', { sombra: false });
      const luzes = [];
      const predio = (u, v, lu, lv, h, cor) => {
        B(u, v, z, lu, lv, h, cor, { rough: 0.7 }); B(u - 0.006, v - 0.006, z + h, lu + 0.012, lv + 0.012, 0.014, '#f7f3ea');
        for (let k = 0; k < Math.floor((h - 0.03) / 0.065); k++) { const zz = z + 0.03 + k * 0.065; for (let a = 0; a < Math.round(lu / 0.06); a++) luzes.push(B(u + 0.016 + a * (lu - 0.02) / Math.round(lu / 0.06), v - 0.002, zz, 0.032, lv + 0.004, 0.032, '#fff0b8', { sombra: false, geo: GEO.box })); for (let b = 0; b < Math.round(lv / 0.06); b++) luzes.push(B(u - 0.002, v + 0.016 + b * (lv - 0.02) / Math.round(lv / 0.06), zz, lu + 0.004, 0.032, 0.032, '#fff0b8', { sombra: false, geo: GEO.box })); }
      };
      [[0.17, 0.17, 0.16, 0.2, 0.42, '#5b86b8'], [0.4, 0.2, 0.17, 0.17, 0.26, '#d9c7a3'], [0.17, 0.63, 0.18, 0.17, 0.2, '#c96a5a'], [0.42, 0.62, 0.14, 0.18, 0.13, '#7fb0a8'], [1.42, 0.17, 0.18, 0.2, 0.5, '#6d7fa8'], [1.67, 0.2, 0.14, 0.16, 0.28, '#d9a066'], [1.43, 0.62, 0.14, 0.17, 0.16, '#d9c7a3'], [1.64, 0.62, 0.17, 0.18, 0.24, '#8a6fb0'], [0.76, 0.16, 0.13, 0.16, 0.22, '#7fb0a8'], [1.12, 0.16, 0.12, 0.16, 0.3, '#c96a5a']].forEach(a => predio(...a));
      predio(0.9, 0.17, 0.21, 0.23, 0.62, '#f08a2c'); C(1.005, 0.285, z + 0.63, 0.008, 0.12, '#e6c36a', ouro); C(1.005, 0.285, z + 0.79, 0.06, 0.02, '#e6c36a', { ...ouro, geo: geoFigura('estrela'), deitadoV: true });
      C(1.0, 0.72, z, 0.13, 0.012, '#e9e2d2'); C(1.0, 0.72, z + 0.012, 0.09, 0.006, '#6cc4e8', { rough: 0.2 }); C(1.0, 0.72, z + 0.01, 0.014, 0.06, '#e9e2d2');
      [[0.78, 0.63], [0.8, 0.8], [1.2, 0.64], [1.21, 0.81], [0.34, 0.83], [0.57, 0.84], [1.6, 0.84], [0.36, 0.14], [1.63, 0.14], [1.84, 0.42], [0.15, 0.42]].forEach(([u, v]) => { C(u, v, z, 0.008, 0.05, '#7a4a2a'); S(u, v, z + 0.075, 0.036, '#3f8f4a', { geo: GEO.esferaLow, rough: 0.95 }); });
      [[0.3, 0.485, '#e84a5f'], [0.86, 0.535, '#ffffff'], [1.5, 0.485, '#2ea8e6'], [1.12, 0.535, '#ffd166']].forEach(([u, v, c]) => { B(u, v - 0.014, z + 0.01, 0.06, 0.028, 0.018, c); B(u + 0.014, v - 0.011, z + 0.028, 0.03, 0.022, 0.012, '#2b3444'); });
      acender(luzes, 0xffdc80, 0.55);
    },
    mesaPresidente({ B, C, S, L }) {   // v2.28 · nível 25: mesa da presidência com cadeira de encosto alto
      const mad = { map: texMadeira(), rough: 0.42 }, ouro = { metal: 0.8, rough: 0.28 }, couro = { map: texTecido(), rough: 0.7 }, m1 = '#5a3020', m2 = '#6f3f2a';
      [0.14, 1.36].forEach(u => { B(u, 0.92, 0, 0.5, 0.78, 0.07, '#3e2015', mad); B(u + 0.02, 0.94, 0.07, 0.46, 0.74, 0.62, m1, mad); [0.12, 0.31, 0.5].forEach(z => { B(u + 0.06, 0.925, z, 0.38, 0.018, 0.16, m2, mad); S(u + 0.25, 0.918, z + 0.08, 0.018, '#e6c36a', { ...ouro, geo: GEO.esferaLow }); }); });
      B(0.62, 1.5, 0.1, 0.76, 0.14, 0.59, m1, mad); B(0.68, 1.635, 0.17, 0.64, 0.018, 0.44, m2, mad);
      [0.2, 1.42].forEach(u => B(u, 1.675, 0.14, 0.38, 0.016, 0.48, m2, mad));
      C(1, 1.655, 0.39, 0.13, 0.018, '#e6c36a', { ...ouro, deitadoV: true }); C(1, 1.668, 0.39, 0.085, 0.014, '#fff1c0', { ...ouro, geo: geoFigura('estrela'), deitadoV: true, sombra: false });
      B(0.07, 0.86, 0.69, L - 0.14, 0.92, 0.025, '#e6c36a', ouro); B(0.05, 0.84, 0.715, L - 0.1, 0.96, 0.055, m2, mad);
      const z = 0.77; B(0.68, 0.92, z, 0.64, 0.42, 0.008, '#23452f', { rough: 0.85 }); B(0.84, 0.98, z + 0.008, 0.22, 0.29, 0.005, '#fbf8ef', { sombra: false }); tubo(S, [[1.12, 1.02, z + 0.018], [1.13, 1.12, z + 0.018], [1.14, 1.22, z + 0.018]], 0.009, '#1d2b4f', ouro);
      B(0.76, 1.6, z, 0.48, 0.07, 0.085, '#3e2015', mad); B(0.78, 1.668, z + 0.015, 0.44, 0.008, 0.055, '#e6c36a', { ...ouro, sombra: false });
      C(0.34, 1.3, z, 0.085, 0.02, '#c9a24a', ouro); C(0.34, 1.3, z + 0.02, 0.013, 0.25, '#c9a24a', ouro);   // luminária de banqueiro
      const cup = C(0.34, 1.3, z + 0.27, 0.075, 0.3, '#1f7a4a', { rough: 0.25, deitadoU: true }); cup.scale.set(0.055, 0.3, 0.085);
      acender([B(0.21, 1.25, z + 0.215, 0.26, 0.1, 0.008, '#fff3c4', { sombra: false })], 0xffe9a0, 0.9);
      [['#8a2432', 0], ['#1d2b4f', 0.035], ['#2c6e43', 0.07]].forEach(([c, dz], i) => B(1.5 + i * 0.012, 1.02 + i * 0.01, z + dz, 0.26 - i * 0.02, 0.19, 0.033, c, { rough: 0.8 }));
      C(1.68, 1.48, z, 0.055, 0.02, '#3e2015', mad); S(1.68, 1.48, z + 0.085, 0.07, '#3f8fd0', { geo: GEO.esferaMed, rough: 0.3 }); S(1.68, 1.48, z + 0.085, 1, '#e6c36a', { ...ouro, geo: aroDeitado(0.076, 0.006, 5, 20) }).rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; tubo(S, [[1, 0.46, 0.09], [1 + Math.sin(a) * 0.14, 0.46 + Math.cos(a) * 0.14, 0.075], [1 + Math.sin(a) * 0.27, 0.46 + Math.cos(a) * 0.27, 0.055]], 0.022, '#c9a24a', ouro); S(1 + Math.sin(a) * 0.27, 0.46 + Math.cos(a) * 0.27, 0.03, 0.03, '#23262d', { geo: GEO.esferaLow }); }
      C(1, 0.46, 0.08, 0.035, 0.3, '#c9a24a', ouro); B(0.7, 0.2, 0.38, 0.6, 0.56, 0.13, '#7a2230', couro);
      const enc = B(0.7, 0.1, 0.46, 0.6, 0.14, 0.92, '#7a2230', couro); enc.rotation.x = -0.08;
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) S(0.84 + i * 0.16, 0.243 - k * 0.0145, 0.66 + k * 0.18, 0.017, '#e6c36a', { ...ouro, geo: GEO.esferaLow, sombra: false });
      [0.66, 1.26].forEach(u => { B(u, 0.24, 0.66, 0.08, 0.42, 0.06, '#5a3020', mad); B(u + 0.02, 0.56, 0.46, 0.04, 0.05, 0.2, '#c9a24a', ouro); });
    },
    sinoBolsa({ B, C, S }) {   // v2.28 · nível 30: o sino que abre o pregão, balançando de vez em quando
      const ouro = { metal: 0.8, rough: 0.24 }, mad = { map: texMadeira(), rough: 0.5 };
      B(0.08, 0.2, 0, 0.84, 0.6, 0.08, '#16213f', { rough: 0.5 }); B(0.13, 0.25, 0.08, 0.74, 0.5, 0.2, '#1d2b4f', { rough: 0.5 }); B(0.1, 0.22, 0.28, 0.8, 0.56, 0.04, '#e6c36a', ouro);
      B(0.32, 0.745, 0.12, 0.36, 0.014, 0.12, '#e6c36a', { ...ouro, sombra: false });
      [0.375, 0.445, 0.515, 0.585].forEach((u, i) => B(u, 0.758, 0.135, 0.045, 0.006, 0.03 + i * 0.018, '#1d2b4f', { sombra: false }));   // barrinhas subindo na placa
      tubo(S, [[0.18, 0.5, 0.32], [0.17, 0.5, 0.75], [0.2, 0.5, 1.2], [0.34, 0.5, 1.42], [0.5, 0.5, 1.47], [0.66, 0.5, 1.42], [0.8, 0.5, 1.2], [0.83, 0.5, 0.75], [0.82, 0.5, 0.32]], 0.038, '#5b3a29', mad);
      [0.18, 0.82].forEach(u => C(u, 0.5, 0.32, 0.065, 0.05, '#e6c36a', ouro)); S(0.5, 0.5, 1.53, 0.045, '#e6c36a', { ...ouro, geo: GEO.esferaMed });
      const LT = (pts, n = 28) => new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), n);
      const pecas = [S(0.5, 0.5, 0, 1, '#f2c14e', { ...ouro, geo: LT([[0.2, -0.56], [0.235, -0.57], [0.25, -0.55], [0.215, -0.48], [0.175, -0.38], [0.155, -0.24], [0.125, -0.15], [0.05, -0.11], [0, -0.105]]) }),
        S(0.5, 0.5, 0, 1, '#8a6414', { ...ouro, geo: LT([[0, -0.16], [0.11, -0.18], [0.145, -0.26], [0.165, -0.4], [0.2, -0.56]].reverse().map(([r, y]) => [r, y]).reverse()) }),
        S(0.5, 0.5, -0.4, 1, '#fff1c0', { ...ouro, geo: aroDeitado(0.183, 0.01, 5, 28) }), S(0.5, 0.5, -0.56, 0.05, '#8a6414', { ...ouro, geo: GEO.esferaMed }), C(0.5, 0.5, -0.55, 0.012, 0.4, '#8a6414', ouro), C(0.5, 0.5, -0.12, 0.028, 0.11, '#c9922a', ouro),
        tubo(S, [[0.5, 0.5, -0.6], [0.505, 0.5, -0.7], [0.5, 0.5, -0.82]], 0.011, '#b3202a'), S(0.5, 0.5, -0.85, 0.032, '#b3202a', { geo: GEO.esferaMed, sy: 1 })];
      const piv = new T3.Group(); pecas[0].parent.add(piv); piv.position.set(0.5, 1.45, 0.5); pecas.forEach(m => { piv.add(m); m.position.x -= 0.5; m.position.z -= 0.5; }); fundir(piv);
      const s0 = Math.random() * 9; animar.push(() => { const k = (t + s0) % 9; piv.rotation.z = k < 3.2 ? Math.sin(k * 6) * 0.2 * (1 - k / 3.2) : 0; });
    },
    globoDourado({ B, C, S }) {   // v2.28 · nível 35: o mundo em azul e ouro, girando
      const ouro = { metal: 0.8, rough: 0.25 };
      vasoTorno(S, [[0, 0], [0.32, 0], [0.32, 0.05], [0.27, 0.08], [0.15, 0.14], [0.11, 0.26], [0.1, 0.42], [0.14, 0.52], [0.24, 0.57], [0.24, 0.61], [0, 0.61]], '#ece8de', { rough: 0.4 });
      [[0.3, 0.065], [0.115, 0.27], [0.243, 0.59]].forEach(([r, z]) => S(0.5, 0.5, z, 1, '#e6c36a', { ...ouro, geo: aroDeitado(r, 0.014, 6, 30) }));
      C(0.5, 0.5, 0.61, 0.05, 0.08, '#e6c36a', ouro);
      const terra = S(0.5, 0.5, 1.04, 0.33, '#ffffff', { rough: 0.35, metal: 0.25, geo: GEO.esfera });
      quadroVivo('mapaOuro', 512, 256, g => {
        g.fillStyle = '#17264d'; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(230,195,106,.35)'; g.lineWidth = 1.5; for (let x = 0; x < 512; x += 42.7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 32; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
        CONTINENTES.forEach(([, p]) => { g.fillStyle = '#f0c04a'; g.strokeStyle = '#fff0b8'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] + 180) / 360 * 512, (90 - p[i + 1]) / 180 * 256); g.closePath(); g.fill(); g.stroke(); });
      })(terra);
      terra.userData.anima = true; terra.rotation.order = 'ZYX'; terra.rotation.z = -0.41;
      const arco = []; for (let i = 0; i <= 14; i++) { const a = -0.41 + Math.PI + i / 14 * Math.PI; arco.push([0.5 - Math.sin(a) * 0.375, 0.5, 1.04 + Math.cos(a) * 0.375]); } tubo(S, arco, 0.02, '#e6c36a', ouro, 0.02, 30);
      [1, -1].forEach(s => S(0.5 + Math.sin(0.41) * 0.35 * s, 0.5, 1.04 + Math.cos(0.41) * 0.35 * s, 0.032, '#e6c36a', { ...ouro, geo: GEO.esferaMed }));
      animar.push(() => { terra.rotation.y = t * 0.18 - 0.6; });
    },
    bustoFundador({ B, C, S }) {   // v2.28 · nível 40: busto de bronze com o rosto, o cabelo e os acessórios do próprio jogador
      const bronze = { metal: 0.5, rough: 0.36 }, c1 = '#b08a58', c2 = '#8c6a40', c3 = '#54402a';
      B(0.18, 0.18, 0, 0.64, 0.64, 0.08, '#d9d4c7', { rough: 0.6 }); B(0.25, 0.25, 0.08, 0.5, 0.5, 0.56, '#ece8de', { rough: 0.55 }); B(0.2, 0.2, 0.64, 0.6, 0.6, 0.06, '#d9d4c7', { rough: 0.6 });
      B(0.33, 0.746, 0.3, 0.34, 0.014, 0.14, '#e6c36a', { metal: 0.8, rough: 0.3, sombra: false }); C(0.5, 0.758, 0.37, 0.045, 0.008, c3, { geo: geoFigura('estrela'), deitadoV: true, sombra: false });
      vasoTorno(S, [[0, 0.7], [0.12, 0.7], [0.12, 0.73], [0.065, 0.765], [0.08, 0.8], [0.19, 0.85], [0.255, 0.93], [0.262, 0.99], [0.225, 1.05], [0.1, 1.095], [0.07, 1.13], [0.068, 1.2], [0, 1.2]], c1, bronze, 0.62);
      [-1, 1].forEach(s => tubo(S, [[0.5 + s * 0.085, 0.535, 1.105], [0.5 + s * 0.08, 0.63, 1.035], [0.5 + s * 0.045, 0.657, 0.96], [0.5 + s * 0.006, 0.635, 0.87]], 0.02, c2, bronze));   // gola do paletó
      const a0 = animar.length, p = criarPessoa({ ...JOGADOR_PADRAO, ...(st.jogador || {}), corpo: 1.05, jaqueta: true }); animar.length = a0; p.humor('feliz'); p.g.updateMatrixWorld(true);
      let cab = null; p.g.traverse(o => { if (!cab && o.isGroup && o.scale.x === CABECA_ESC) cab = o; });
      const inv = cab.matrixWorld.clone().invert(), tom = tomPele((st.jogador || {}).pele || JOGADOR_PADRAO.pele), peles = [new T3.Color(corViva(tom)), new T3.Color(tom)], K = [c1, c2, c3, '#cdb080'].map(c => new T3.Color(corViva(c)));
      const troca = c => peles.some(q => Math.abs(c.r - q.r) + Math.abs(c.g - q.g) + Math.abs(c.b - q.b) < 0.16) ? K[0] : c.r + c.g + c.b < 0.2 ? K[2] : c.r + c.g + c.b > 2.6 ? K[3] : K[1];   // pele, olhos, brilho e cabelo viram tons de bronze
      cab.traverseVisible(o => {
        if (!o.isMesh || o.userData.casca || o.material.transparent) return;
        const geo = o.geometry.clone(), cv = o.material.vertexColors && geo.attributes.color, n = geo.attributes.position.count, cor = new Float32Array(n * 3), c = new T3.Color(), fixa = o.geometry === GEO.sorriso ? K[2] : troca(o.material.color);
        for (let i = 0; i < n; i++) { const q = cv ? troca(c.fromBufferAttribute(cv, i)) : fixa; cor[i * 3] = q.r; cor[i * 3 + 1] = q.g; cor[i * 3 + 2] = q.b; }
        geo.userData = {}; geo.setAttribute('color', new T3.BufferAttribute(cor, 3)); geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
        const m = S(0.5, 0.5, 1.355, 0.98, '#ffffff', { ...bronze, geo }); m.material.vertexColors = true; m.material.color.set('#ffffff'); m.material.needsUpdate = true;
      });
      descartar(p.g);
    },
    miniaturaJato({ B, C, S, L }) {   // v2.28 · nível 45: miniatura do jato da empresa, decolando do pedestal
      const ouro = { metal: 0.8, rough: 0.26 }, br = { rough: 0.3, metal: 0.1 };
      B(0.4, 0.2, 0, 1.2, 0.6, 0.07, '#16213f', { rough: 0.5 }); B(0.46, 0.26, 0.07, 1.08, 0.48, 0.42, '#1d2b4f', { rough: 0.5 }); B(0.42, 0.22, 0.49, 1.16, 0.56, 0.04, '#e6c36a', ouro);
      B(0.76, 0.735, 0.2, 0.48, 0.014, 0.16, '#e6c36a', { ...ouro, sombra: false }); C(1, 0.75, 0.28, 0.055, 0.01, '#1d2b4f', { geo: geoFigura('estrela'), deitadoV: true, sombra: false });
      tubo(S, [[0.78, 0.5, 0.53], [0.84, 0.5, 0.72], [0.95, 0.5, 0.92]], 0.03, '#e6c36a', ouro, 0.018); C(0.78, 0.5, 0.53, 0.08, 0.02, '#e6c36a', ouro);
      const LT = pts => { const g = new T3.LatheGeometry(pts.map(([r, y]) => new T3.Vector2(r, y)), 20); g.rotateZ(-Math.PI / 2); return g; };   // corpo deitado, bico para +u
      const chapa = (pts, h) => { const f = new T3.Shape(); pts.forEach(([a, b], i) => i ? f.lineTo(a, b) : f.moveTo(a, b)); f.closePath(); return new T3.ExtrudeGeometry(f, { depth: h, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); };
      const p = [S(0, 0, 0, 1, '#fbfbf8', { ...br, geo: LT([[0, -0.82], [0.03, -0.8], [0.075, -0.6], [0.108, -0.35], [0.115, 0], [0.115, 0.4], [0.1, 0.58], [0.07, 0.72], [0.03, 0.81], [0, 0.83]]) }),
        S(0, 0, 0, 1, '#f08a2c', { ...br, geo: LT([[0.1165, -0.2], [0.1172, -0.1], [0.1172, -0.02], [0.1165, 0.0]]) }), S(0, 0, 0, 1, '#e6c36a', { ...ouro, geo: LT([[0.1165, 0.02], [0.1175, 0.03], [0.1165, 0.045]]) })];
      [-1, 1].forEach(s => {
        const asa = chapa([[0.24, 0.05], [-0.2, 0.05], [-0.42, 0.72], [-0.27, 0.72]].map(([a, b]) => [a, b * s]), 0.014); asa.rotateX(Math.PI / 2); p.push(S(0, 0, -0.03, 1, '#eef1f4', { ...br, geo: asa }));
        const pt = chapa([[-0.29, 0], [-0.4, 0], [-0.47, 0.13], [-0.4, 0.13]], 0.012); p.push(S(0, s * 0.72 - 0.006, -0.04, 1, '#f08a2c', { ...br, geo: pt }));
        const est = chapa([[-0.6, 0.0], [-0.76, 0.0], [-0.86, 0.27], [-0.77, 0.27]].map(([a, b]) => [a, b * s]), 0.012); est.rotateX(Math.PI / 2); p.push(S(0, 0, 0.3, 1, '#f08a2c', { ...br, geo: est }));
        p.push(S(-0.42, s * 0.165, 0.06, 1, '#dfe4ea', { ...br, geo: LT([[0.03, -0.17], [0.05, -0.12], [0.062, 0], [0.062, 0.12], [0.05, 0.15], [0.045, 0.13]]) }), S(-0.29, s * 0.165, 0.06, 0.047, '#2b3444', { geo: GEO.esferaLow, sx: 0.2 }), B(-0.5, s * 0.115 - 0.03, 0.05, 0.16, 0.06, 0.02, '#dfe4ea', br));
        for (let i = 0; i < 6; i++) p.push(S(0.06 + i * 0.075, s * 0.107, 0.04, 0.02, '#2b3a55', { geo: GEO.esferaLow, sy: 0.35, sombra: false, rough: 0.15 }));
        p.push(S(0.62, s * 0.05, 0.062, 0.042, '#2b3a55', { geo: GEO.esferaLow, sx: 1.25, sy: 0.7, sz: 0.55, rough: 0.12 }));
      });
      const deriva = chapa([[-0.52, 0.06], [-0.74, 0.04], [-0.86, 0.32], [-0.74, 0.32]], 0.014); p.push(S(0, -0.007, 0, 1, '#f08a2c', { ...br, geo: deriva }));
      const jato = new T3.Group(); p[0].parent.add(jato); p.forEach(m => jato.add(m)); jato.position.set(1.0, 1.0, 0.5); jato.rotation.set(0.08, 0, 0.2); jato.scale.setScalar(0.98); fundir(jato);
    },
    placa({ B, C, S }) {   // placa de honra no pedestal (v2.23: a face dourada agora olha para a frente)
      const ouro = { metal: 0.85, rough: 0.25, emis: 0x6b4a00, emisI: 0.2 };
      C(0.5, 0.5, 0, 0.24, 0.05, '#3e271b'); C(0.5, 0.5, 0.05, 0.04, 0.75, '#5b3a29'); C(0.5, 0.5, 0.42, 0.055, 0.04, '#c9a24a', ouro);
      B(0.16, 0.44, 0.78, 0.68, 0.1, 0.64, '#5b3a29', { map: texMadeira() });
      B(0.22, 0.535, 0.84, 0.56, 0.02, 0.52, '#e8b730', ouro);
      B(0.32, 0.553, 1.08, 0.36, 0.008, 0.045, '#7a5a10', { sombra: false });
      [0.93, 1.0].forEach((z, i) => B(0.35 - i * 0.02, 0.553, z, 0.3 + i * 0.04, 0.008, 0.022, '#9c7414', { sombra: false }));
      const estrela = S(0.5, 0.553, 1.24, 0.075, '#fff3b0', { geo: GEO.estrela, emis: 0xfff3b0, emisI: 0.8 });
      [-1, 1].forEach(s => [0, 1, 2].forEach(k => S(0.5 + s * (0.1 + k * 0.012), 0.558, 1.19 + k * 0.045, 0.026, '#7a5a10', { sx: 0.5, sy: 0.3, geo: GEO.esferaLow, sombra: false })));   // louros
      animar.push(() => { estrela.material.emissiveIntensity = 0.5 + Math.sin(t * 2.5) * 0.4; });
    },
    estatua({ B, C, S }) {   // v2.21: magnata de casaca e cartola, com uma moeda erguida e a bengala na outra mão
      const o1 = '#d19a2c', o2 = '#a8741f', ouro = { metal: 0.45, rough: 0.35 };
      B(0.16, 0.16, 0, 0.68, 0.68, 0.1, '#d9d4c7', { rough: 0.6 }); B(0.22, 0.22, 0.1, 0.56, 0.56, 0.48, '#ece8de', { rough: 0.55 }); B(0.18, 0.18, 0.58, 0.64, 0.64, 0.06, '#d9d4c7', { rough: 0.6 });
      B(0.36, 0.775, 0.26, 0.28, 0.014, 0.16, o2, { ...ouro, sombra: false });
      [0.43, 0.57].forEach(u => { S(u, 0.55, 0.675, 0.06, o2, { ...ouro, geo: GEO.esferaMed, sy: 1.5, sz: 0.65 }); tubo(S, [[u, 0.5, 0.68], [u, 0.5, 0.85], [u + (u < 0.5 ? 0.015 : -0.015), 0.5, 1.02]], 0.047, o2, ouro, 0.06); });
      vasoTorno(S, [[0.17, 0.92], [0.155, 1.0], [0.135, 1.1], [0.15, 1.22], [0.155, 1.3], [0.12, 1.37], [0.05, 1.4], [0, 1.4]], o1, ouro, 0.85);   // casaca
      B(0.475, 0.615, 1.1, 0.05, 0.015, 0.2, '#ecc65c', { ...ouro, sombra: false }); [1.13, 1.2].forEach(z => S(0.5, 0.634, z, 0.012, o2, { ...ouro, geo: GEO.esferaLow, sombra: false }));
      [-1, 1].forEach(s => { const g = S(0.5 + s * 0.035, 0.63, 1.335, 1, o2, { ...ouro, geo: GEO.folha }); g.scale.set(0.036, 0.022, 0.014); });   // gravata-borboleta
      S(0.5, 0.5, 1.485, 0.105, o1, { ...ouro, geo: GEO.esferaMed }); S(0.5, 0.605, 1.48, 0.018, o1, { ...ouro, geo: GEO.esferaLow });
      [-1, 1].forEach(s => { const b = S(0.5 + s * 0.032, 0.6, 1.448, 1, o2, { ...ouro, geo: GEO.folha }); b.scale.set(0.038, 0.014, 0.014); b.rotation.z = -s * 0.25; });   // bigode
      C(0.5, 0.5, 1.555, 0.155, 0.018, o2, ouro); C(0.5, 0.5, 1.57, 0.1, 0.16, o2, ouro); C(0.5, 0.5, 1.58, 0.103, 0.03, '#ecc65c', ouro);
      tubo(S, [[0.63, 0.5, 1.29], [0.75, 0.52, 1.33], [0.78, 0.55, 1.52]], 0.042, o1, ouro, 0.032); S(0.78, 0.555, 1.55, 0.04, o1, { ...ouro, geo: GEO.esferaLow });
      C(0.78, 0.56, 1.66, 0.085, 0.025, '#ecc65c', { ...ouro, deitadoV: true }); C(0.78, 0.575, 1.66, 0.06, 0.012, o2, { ...ouro, deitadoV: true, sombra: false });   // moeda
      tubo(S, [[0.37, 0.5, 1.29], [0.27, 0.51, 1.17], [0.27, 0.6, 1.05]], 0.042, o1, ouro, 0.032); S(0.27, 0.62, 1.03, 0.038, o1, { ...ouro, geo: GEO.esferaLow });
      C(0.27, 0.63, 0.64, 0.014, 0.42, o2, ouro); S(0.27, 0.63, 1.075, 0.026, '#ecc65c', { ...ouro, geo: GEO.esferaLow });
    },
    coroa({ C, S }) {   // coroa do império numa almofada (v2.24: parecia um bolo com velas)
      const ouro = { metal: 0.45, rough: 0.2 }, vivo = { emis: 0x6b4a00, emisI: 0.35 }, mad = { map: texMadeira(), rough: 0.5 };
      vasoTorno(S, [[0, 0], [0.3, 0], [0.3, 0.05], [0.24, 0.08], [0.12, 0.14], [0.09, 0.3], [0.1, 0.55], [0.16, 0.68], [0.29, 0.74], [0.31, 0.76], [0.31, 0.8], [0, 0.8]], '#5b3a29', mad);
      C(0.5, 0.5, 0.775, 0.315, 0.015, '#c9a24a', ouro);
      const al = S(0.5, 0.5, 0.86, 1, '#a01f33', { rough: 0.95, geo: almofadaGeo() }); al.scale.set(0.27, 0.075, 0.27);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { S(0.5 + a * 0.222, 0.5 + b * 0.222, 0.858, 0.022, '#e3b23c', { ...ouro, geo: GEO.esferaLow }); C(0.5 + a * 0.228, 0.5 + b * 0.228, 0.785, 0.014, 0.06, '#e3b23c', { ...ouro, geo: GEO.cone }); });
      const co = S(0.5, 0.5, 0.9, 1, '#f2c14e', { ...ouro, ...vivo, geo: forma('coroa', coroaGeo) }); co.scale.set(0.17, 0.2, 0.17);
      S(0.5, 0.5, 0.94, 0.15, '#c22a41', { rough: 0.95, sy: 0.6 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a); S(0.5 + sa * 0.19, 0.5 + ca * 0.19, 1.112, 0.019, '#f6cd57', { ...ouro, geo: GEO.esferaLow }); const j = S(0.5 + sa * 0.176, 0.5 + ca * 0.176, 0.95, 1, ['#e84a5f', '#2ea8e6', '#2fb36d'][i % 3], { rough: 0.15, geo: GEO.esferaLow }); j.scale.set(0.018, 0.024, 0.011); j.rotation.y = a; }
      animar.push(() => { co.material.emissiveIntensity = 0.42 + Math.sin(t * 2) * 0.14; });
    },
  };

  // Monta um móvel num grupo próprio (posição = canto do móvel no piso)
  // Giro do móvel em 4 direções (0 = frente para +y, 1 = +x, 2 = −y, 3 = −x): o móvel é montado
  // "de frente" num grupo interno, que gira em volta do eixo vertical e volta para o canto (0, 0).
  function girarGrupo(interno, rot, L, D) {
    rot = ((rot || 0) % 4 + 4) % 4;
    interno.rotation.y = rot * Math.PI / 2;
    interno.position.set(rot === 2 ? L : rot === 3 ? D : 0, 0, rot === 1 ? L : rot === 2 ? D : 0);
  }
  const PLANTAS_MURCHAM = new Set(['jardineira', 'ficusLira', 'suportePlantas', 'jardimParede', 'costela', 'monstera', 'bonsai', 'jardim', 'oliveira', 'orquidea', 'cerejeira', 'vasosCeramica', 'gaiola', 'cactos']);
  // v2.44: painel de vendas ao vivo na TV de apresentação (faturamento do dia, clientes, reputação e meses)
  let painelTela = null;
  function desenharPainel() {
    const d = typeof dadosPainel === 'function' ? dadosPainel() : null, sig = JSON.stringify(d);
    if (sig === painelTela.sig) return;
    painelTela.sig = sig;
    const { c } = painelTela, x = c.getContext('2d'), W = c.width, H = c.height;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#16345a'); g.addColorStop(1, '#0e2340');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const fonte = (peso, tam) => `${peso} ${tam}px Fredoka, "Segoe UI", sans-serif`;
    x.fillStyle = '#9fc3e8'; x.font = fonte(700, 15); x.textBaseline = 'top'; x.fillText(d && d.aberto ? 'VENDAS DE HOJE' : 'LOJA FECHADA', 14, 12);
    if (d && d.aberto) { x.fillStyle = '#2fe08a'; x.beginPath(); x.arc(W - 18, 20, 5, 0, 7); x.fill(); }
    const dinheiro = v => typeof fmt === 'function' ? fmt(v) : 'US$ ' + Math.round(v).toLocaleString('pt-BR');
    x.fillStyle = '#ffffff'; x.font = fonte(700, 38); x.fillText(dinheiro(d ? d.hoje : 0), 14, 32);
    x.fillStyle = '#d6e4f5'; x.font = fonte(600, 16);
    x.fillText(`${d ? d.clientes : 0} ${d && d.clientes === 1 ? 'cliente' : 'clientes'}`, 14, 78);
    const est = d ? Math.max(0, Math.min(5, Math.round(d.rep / 20))) : 0;
    x.fillStyle = '#ffd166'; x.font = fonte(700, 17); x.fillText('★'.repeat(est), 128, 77); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillText('★'.repeat(5 - est), 128 + est * 15.5, 77);
    // barrinhas dos meses (o último é o mês atual, em laranja)
    const ms = d && d.meses && d.meses.length ? d.meses : [0], mx = Math.max(1, ...ms), bw = Math.min(30, (W - 28) / ms.length - 6), y0 = H - 12;
    ms.forEach((v, i) => {
      const h = Math.max(3, v / mx * 46), bx = 14 + i * (bw + 6);
      x.fillStyle = i === ms.length - 1 ? '#ff9f1c' : '#2fb36d'; x.fillRect(bx, y0 - h, bw, h);
    });
    painelTela.tex.needsUpdate = true;
  }
  function telaPainel(tela) {
    if (!painelTela) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 160;
      const tex = compartilhar(new T3.CanvasTexture(c)); tex.encoding = T3.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T3.LinearFilter;
      painelTela = { c, tex, sig: null, ult: 0 }; desenharPainel();
    }
    const m = tela.material; m.map = painelTela.tex; m.emissiveMap = painelTela.tex; m.color.set('#ffffff'); m.emissive.set(0xffffff); m.emissiveIntensity = 0.85; m.needsUpdate = true;
    animar.push(() => { if (t - painelTela.ult < 1) return; painelTela.ult = t; desenharPainel(); });
    return tela;
  }
  // v2.57: verso dos aparelhos (antes era uma chapa lisa): tampa parafusada, respiro ou grade, etiqueta e cabo de força
  // [u, largura, v das costas, z de baixo, altura, tipo de respiro]
  const COSTAS = {
    geladeira: [0.1, 0.8, 0.1, 0, 1.9, 'grade'], snacks: [0.12, 0.76, 0.14, 0.05, 1.79, 'respiro'], adega: [0.12, 0.76, 0.15, 0, 1.75, 'grade'], snacksBebidas: [0.1, 0.8, 0.12, 0.06, 1.86, 'respiro'],
    geladeiraRetro: [0.14, 0.72, 0.15, 0.09, 1.42, 'grade'], lavadora: [0.1, 0.8, 0.12, 0.04, 0.95, 'agua'], secadora: [0.1, 0.8, 0.12, 0, 0.97, 'duto'], lavaSeca: [0.1, 0.8, 0.12, 0.04, 0.95, 'agua', 0.965],
    arcade: [0.15, 0.7, 0.2, 0, 1.6, 'respiro'], impressora: [0.1, 0.8, 0.12, 0.56, 0.34, 'respiro'], frigobar: [0.18, 0.64, 0.18, 0.06, 0.8, 'grade'],
  };
  function desenharCostas({ B, C, S }, [u, w, v, z, h, tipo], cabo = true) {
    const m = u + w / 2, sem = { sombra: false }, y = v - 0.008, aco = { metal: 0.4, rough: 0.5, sombra: false };
    B(u + 0.05, y, z + 0.07, w - 0.1, 0.012, h - 0.14, '#a3a9b3', aco);
    [u + 0.075, u + w - 0.075].forEach(a => [z + 0.1, z + h - 0.1].forEach(b => C(a, y - 0.002, b, 0.011, 0.008, '#5b6068', { ...aco, deitadoV: true })));
    if (tipo === 'grade') {   // serpentina do condensador e motor embaixo
      const z0 = z + h * 0.36, n = Math.round(h * 0.52 / 0.075); for (let i = 0; i < n; i++) B(u + 0.12, y - 0.018, z0 + i * 0.075, w - 0.24, 0.01, 0.012, '#2b2d31', sem); [0.16, w - 0.17].forEach(a => B(u + a, y - 0.012, z0 - 0.02, 0.012, 0.014, (n - 1) * 0.075 + 0.05, '#2b2d31', sem));
      B(u + 0.11, y - 0.003, z + 0.11, w - 0.22, 0.006, h * 0.16, '#1b1c20', sem); C(m - 0.08, y - 0.004, z + 0.11 + h * 0.07, h * 0.055, 0.014, '#4a4f5a', { ...aco, deitadoV: true });
    } else if (tipo === 'respiro') for (let i = 0; i < 6; i++) B(u + 0.14, y - 0.004, z + h * 0.7 + i * h * 0.032, w - 0.28, 0.006, h * 0.014, '#2b2d31', sem);
    else if (tipo === 'duto') { C(m, y - 0.02, z + h * 0.55, 0.12, 0.05, '#c9ced6', { ...aco, deitadoV: true }); C(m, y - 0.046, z + h * 0.55, 0.095, 0.004, '#1b1c20', { ...sem, deitadoV: true }); for (let i = -2; i <= 2; i++) B(m - 0.09, y - 0.051, z + h * 0.55 + i * 0.034 - 0.004, 0.18, 0.004, 0.008, '#8a8f98', sem); }
    else { [['#2ea8e6', -0.09], ['#e84a5f', 0.03]].forEach(([c, a]) => { C(m + a, y - 0.02, z + h * 0.82, 0.024, 0.05, c, { ...sem, deitadoV: true }); tubo(S, [[m + a, y - 0.03, z + h * 0.82], [m + a, y - 0.05, z + h * 0.74], [m + a + 0.015, y - 0.03, z + h * 0.3], [m + a + 0.02, y - 0.02, 0.03]], 0.014, '#d5d9df', sem, 0.014, 16); }); }
    const ez = z + h * (tipo === 'grade' ? 0.275 : 0.45), ea = u + w - 0.27 + (tipo === 'duto' ? 0.03 : 0); if (tipo !== 'grade' || h > 1) { B(ea, y - 0.003, ez, 0.15, 0.004, Math.min(0.1, h * 0.12), '#fbf8f1', sem); B(ea + 0.012, y - 0.005, ez + 0.012, 0.04, 0.004, 0.034, '#ffd166', sem); }
    if (cabo) tubo(S, [[u + 0.13, y - 0.004, z + h * 0.12], [u + 0.11, y - 0.035, z + 0.05 + h * 0.03], [u + 0.09, y - 0.03, 0.014], [u - 0.02, y - 0.04, 0.012]], 0.011, '#1d1f24', sem, 0.011, 14);
  }
  function construirMovel(tipo, rot, o = {}) {
    const def = defMovel(tipo), g = new T3.Group(), m0 = new T3.Group();
    if (!def || !DESENHOS[tipo]) return g;
    g.add(m0);
    const aplicar = op => { const e = CLARO ? { ...op, estilo: true } : op; return o.fantasma ? { ...e, opac: 0.6, depthWrite: false } : e; };
    // v2.44: variação de cor escolhida pelo jogador (troca as cores originais do desenho)
    const variante = o.mv && o.mv.cor && typeof CORES_MOVEL === 'object' && CORES_MOVEL[tipo] && CORES_MOVEL[tipo][o.mv.cor];
    const troca = variante && variante.troca;
    // v2.44: planta murcha quando a sala está suja (as folhas puxam para o amarelado); a faxina devolve o verde
    const murcha = PLANTAS_MURCHAM.has(tipo) && !o.fantasma ? Math.max(0, Math.min(1, ((st.sujeira || 0) - 1) / 4)) : 0;
    const tc = c => {
      if (troca && typeof c === 'string' && troca[c.toLowerCase()]) return troca[c.toLowerCase()];
      if (murcha && typeof c === 'string' && c[0] === '#' && c.length === 7) {
        const n = parseInt(c.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
        if (g > r + 8 && g > b) { const k = murcha * 0.85, mix = (a, z) => Math.round(a + (z - a) * k); return '#' + ((1 << 24) | (mix(r, 0xb8) << 16) | (mix(g, 0x98) << 8) | mix(b, 0x42)).toString(16).slice(1); }
      }
      return c;
    };
    const B = (u, v, z, lu, lv, h, c, op = {}) => caixa(m0, u, v, z, lu, lv, h, tc(c), aplicar(op));
    const C = (u, v, z, r, h, c, op = {}) => {
      const m = cilindro(m0, u, v, z, r, h, tc(c), aplicar(op));
      if (op.deitadoU) { m.rotation.z = Math.PI / 2; m.position.y = z; m.scale.set(r, h, r); }
      if (op.deitadoV) { m.rotation.x = Math.PI / 2; m.position.y = z; m.scale.set(r, h, r); }
      return m;
    };
    const S = (u, v, z, r, c, op = {}) => esfera(m0, u, v, z, r, tc(c), aplicar(op));
    const nVivos = animar.length + luminarias.length;
    try { DESENHOS[tipo]({ B, C, S, L: def.w, D: def.d, mv: o.mv || {} }); if (COSTAS[tipo]) { const c = COSTAS[tipo]; desenharCostas({ B, C, S }, c); if (c[6]) desenharCostas({ B, C, S }, [c[0], c[1], c[2], c[3] + c[6], c[4], 'duto'], false); } }
    catch (e) {   // v1.89: um desenho com erro não derruba a sala inteira; vira um caixote e avisa no console uma vez
      while (m0.children.length) m0.remove(m0.children[0]);
      B(0.1, 0.1, 0, def.w - 0.2, def.d - 0.2, 0.5, '#b98a5a');
      if (!construirMovel.avisados) construirMovel.avisados = {};
      if (!construirMovel.avisados[tipo]) { construirMovel.avisados[tipo] = 1; console.warn('[iso3d] desenho com erro:', tipo, e); }
    }
    if (!o.fantasma) { fundir(m0, null, animar.length + luminarias.length === nVivos); contornar(m0); contornarLuz(m0, 0.22, 4); }
    girarGrupo(m0, rot, def.w, def.d);
    return g;
  }

  // ---------- personagens ----------
  const ACESSORIO_TIPO = { exigente: 'oculos', apressado: 'relogio', influencer: 'celular', fiel: 'cachecol', simpatico: 'bochechas', indeciso: 'mao_queixo' };
  // ---------- personagens ----------
  // Proporção de "boneco colecionável": cabeça grande, tronco moldado, pernas e braços cheios.
  // A cabeça é modelada no raio 0,21 e o grupo inteiro é ampliado (acessórios acompanham).
  const QUADRIL = 0.68, OMBRO = 1.19, TRONCO_Y = 0.94, PESCOCO_Y = 1.29, CABECA_Y = CLARO ? 1.51 : 1.54, CABECA_ESC = CLARO ? 1.06 : 1.2;   // v1.82: cabeça menor, proporção menos "boneco"
  const perfil = pts => pts.map(([r, y]) => new T3.Vector2(r, y));
  // tronco: cintura, peito e ombros arredondados (gira em volta do eixo vertical)
  const PERFIL_TRONCO = perfil([[0, -0.25], [0.148, -0.25], [0.158, -0.2], [0.162, -0.1], [0.17, 0.02], [0.182, 0.13], [0.18, 0.2], [0.162, 0.26], [0.12, 0.305], [0.06, 0.322], [0, 0.325]]);
  // v2.19: tira de roupa que acompanha a curva do tronco (alça, cordão, lapela, gravata, toalha). Peças retas ficavam
  // descoladas do corpo quando vistas de lado. pts: [altura, ângulo inicial, ângulo final] de cima para baixo ou ao contrário.
  const raioTronco = y => {
    for (let i = 1; i < PERFIL_TRONCO.length; i++) { const a = PERFIL_TRONCO[i - 1], b = PERFIL_TRONCO[i]; if (y <= b.y && b.y > a.y) return a.x + (b.x - a.x) * Math.max(0, (y - a.y) / (b.y - a.y)); }
    return 0;
  };
  const GEO_TIRA = new Map();
  function tiraCorpo(pts, folga = 0.008, cols = 4) {
    const chave = JSON.stringify([pts, folga, cols]);
    if (GEO_TIRA.has(chave)) return GEO_TIRA.get(chave);
    const ord = [...pts].sort((a, b) => a[0] - b[0]), linhas = [], pos = [], uv = [], idx = [];
    ord.forEach((p, i) => {
      if (i) { const q = ord[i - 1], n = Math.max(1, Math.ceil((p[0] - q[0]) / 0.04)); for (let k = 1; k < n; k++) linhas.push(p.map((v, j) => q[j] + (v - q[j]) * k / n)); }
      linhas.push(p);
    });
    linhas.forEach(([y, f0, f1], l) => { for (let c = 0; c <= cols; c++) { const f = f0 + (f1 - f0) * c / cols, r = raioTronco(y) + folga; pos.push(Math.sin(f) * r, y, Math.cos(f) * r); uv.push(c / cols, l / (linhas.length - 1)); } });
    for (let l = 0; l < linhas.length - 1; l++) for (let c = 0; c < cols; c++) { const a = l * (cols + 1) + c, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    GEO_TIRA.set(chave, compartilhar(geo));
    return geo;
  }
  const GEO_P = {
    tronco: compartilhar(new T3.LatheGeometry(PERFIL_TRONCO, 28)),
    // v2.19: avental em duas partes: a de baixo gira na cintura para acompanhar a perna e deitar no colo de quem senta
    aventalPeito: compartilhar(new T3.LatheGeometry(perfil([[0.172, -0.24], [0.17, -0.2], [0.174, -0.1], [0.181, 0.02], [0.192, 0.13], [0.19, 0.19]]), 14, -0.95, 1.9)),
    aventalSaia: compartilhar(new T3.LatheGeometry(perfil([[0.17, -0.46], [0.177, -0.3], [0.172, -0.2], [0.175, -0.125]]), 14, -0.95, 1.9)),
    // perfil de baixo para cima (como o tronco): de cima para baixo as faces ficavam do avesso e a saia "sumia" de um lado
    saia: compartilhar(new T3.LatheGeometry(perfil([[0, -0.37], [0.25, -0.37], [0.245, -0.34], [0.205, -0.2], [0.17, -0.06], [0.15, 0.02], [0, 0.02]]), 24)),
    saiaBarra: compartilhar(new T3.LatheGeometry(perfil([[0.247, -0.373], [0.254, -0.37], [0.25, -0.336], [0.244, -0.333]]), 24)),
    saiaCos: compartilhar(new T3.LatheGeometry(perfil([[0.166, -0.036], [0.174, -0.03], [0.173, 0.026], [0.164, 0.034]]), 28)),
    saiaColo: compartilhar(new T3.LatheGeometry(perfil([[0.15, -0.31], [0.176, -0.325], [0.182, -0.31], [0.18, -0.18], [0.176, 0], [0.14, 0.08], [0, 0.1]]), 24)),
    camiseta: compartilhar(new T3.LatheGeometry(perfil([[0.16, -0.22], [0.165, -0.1], [0.173, 0.02], [0.186, 0.13], [0.184, 0.2], [0.166, 0.26], [0.124, 0.305]]), 6, -0.26, 0.52)),
    quadril: compartilhar(new T3.LatheGeometry(perfil([[0, -0.1], [0.1, -0.1], [0.155, -0.06], [0.168, 0.0], [0.162, 0.06], [0.15, 0.09], [0, 0.09]]), 24)),
    // v2.18: perna afinada (coxa mais cheia, joelho, tornozelo fino) no lugar do cilindro reto; mesma altura de antes
    perna: compartilhar(new T3.LatheGeometry(perfil([[0, -0.292], [0.05, -0.29], [0.057, -0.27], [0.06, -0.2], [0.0615, -0.15], [0.063, -0.1], [0.0645, -0.06], [0.066, -0.02], [0.07, 0.03], [0.074, 0.08], [0.083, 0.18], [0.088, 0.25], [0.08, 0.282], [0.045, 0.292], [0, 0.294]]), 16)),
    // braço afinado até o punho (antes era um palito da mesma grossura)
    braco: compartilhar(new T3.LatheGeometry(perfil([[0, -0.195], [0.03, -0.19], [0.036, -0.17], [0.038, -0.1], [0.04, -0.06], [0.042, -0.02], [0.0445, 0.025], [0.047, 0.07], [0.05, 0.14], [0.046, 0.18], [0, 0.196]]), 14)),
    // manga que nasce do ombro: cobre o alto do braço e se abre um pouco na barra (antes era uma cápsula solta, parecia ombreira)
    manga: compartilhar(new T3.LatheGeometry(perfil([[0.058, -0.085], [0.064, -0.075], [0.066, -0.04], [0.066, 0.01], [0.0635, 0.04], [0.056, 0.066], [0.04, 0.084], [0.02, 0.093], [0, 0.095]]), 16)),
    // v2.65: ombros: peça que desce do pescoço até a manga e fecha o vão que deixava a manga solta do corpo
    ombros: compartilhar((() => { const g = new T3.SphereGeometry(1, 16, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setY(i, y * (1 - 0.18 * x * x)); p.setZ(i, p.getZ(i) * (1 - 0.2 * Math.abs(x))); } g.computeVertexNormals(); return g; })()),
    mangaBarra: compartilhar(new T3.LatheGeometry(perfil([[0.057, -0.088], [0.066, -0.078], [0.0685, -0.058], [0.064, -0.054]]), 16)),
    // aba de trás do paletó: contorna o quadril e fica aberta na frente
    paleto: compartilhar(new T3.LatheGeometry(perfil([[0.182, -0.37], [0.184, -0.33], [0.18, -0.27], [0.172, -0.21], [0.166, -0.15]]), 22, 0.42, Math.PI * 2 - 0.84)),
    // v2.20: roupas dos clientes — barra longa do sobretudo, colete/jaqueta acolchoada (com gomos) e bermuda
    abaLonga: compartilhar(new T3.LatheGeometry(perfil([[0.222, -0.4], [0.218, -0.36], [0.198, -0.2], [0.181, -0.05], [0.176, 0.03]]), 24, 0.3, Math.PI * 2 - 0.6)),
    puffer: compartilhar(new T3.LatheGeometry(perfil([[0.15, -0.27], [0.178, -0.25], [0.19, -0.205], [0.178, -0.155], [0.192, -0.105], [0.182, -0.055], [0.2, 0], [0.192, 0.055], [0.208, 0.11], [0.2, 0.16], [0.202, 0.2], [0.178, 0.26], [0.125, 0.305], [0.07, 0.32]]), 26)),
    bermuda: compartilhar(new T3.LatheGeometry(perfil([[0.074, -0.055], [0.09, -0.05], [0.091, -0.025], [0.092, 0], [0.093, 0.025], [0.093, 0.05], [0.093, 0.075], [0.094, 0.12], [0.096, 0.22], [0.088, 0.285], [0, 0.297]]), 16)),
    gola: compartilhar(new T3.TorusGeometry(0.066, 0.02, 8, 20)),
    cabelo: compartilhar(new T3.SphereGeometry(0.226, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    esf: compartilhar(new T3.SphereGeometry(1, 14, 10)),
    franja: compartilhar(new T3.SphereGeometry(0.222, 18, 8, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.2, Math.PI * 0.2)),
  };

  // v2.24: cabelo como uma peça só, moldada em volta da cabeça (antes eram bolas soltas em cima de uma calota lisa).
  // Ângulo a: 0 = testa, ±PI = nuca. Medidas do crânio: 0,21 x 0,205 x 0,2.
  const CR = [0.21, 0.205, 0.2];
  function malhaAneis(aneis, polo) {   // costura anéis de pontos sem emenda visível
    const pos = [], idx = [], n = aneis[0].length;
    aneis.forEach(an => an.forEach(p => pos.push(...p)));
    for (let j = 0; j < aneis.length - 1; j++) for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n;
      idx.push(a, c, b, c, d, b);
    }
    if (polo) { const k = pos.length / 3; pos.push(...polo); for (let i = 0; i < n; i++) idx.push(k, i, (i + 1) % n); }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    return compartilhar(g);
  }
  // linha: até onde o cabelo desce em cada ângulo; vol: espessura do cabelo em cada ponto (fração do raio da cabeça)
  function cascoGeo(linha, vol, n = 60, m = 12) {
    const ponto = (a, tt, v) => { const k = 1 + v; return [Math.sin(tt) * Math.sin(a) * CR[0] * k, Math.cos(tt) * CR[1] * k, Math.sin(tt) * Math.cos(a) * CR[2] * k]; }, aneis = [];
    for (let j = 1; j <= m + 2; j++) aneis.push(Array.from({ length: n }, (_, i) => {
      const a = -Math.PI + i / n * Math.PI * 2, fim = linha(a), k = Math.min(1, j / m), tt = fim * (j > m ? 1 : k * 0.985);
      return ponto(a, tt, j === m + 1 ? vol(a, tt, 1) * 0.45 : j === m + 2 ? -0.05 : vol(a, tt, k));
    }));
    return malhaAneis(aneis, ponto(0, 0, vol(0, 0, 0)));
  }
  // mecha: tubo de grossura variável (rabo de cavalo, trança, cacho)
  function mechaGeo(pts, raio, n = 16, lados = 9) {
    const curva = new T3.CatmullRomCurve3(pts.map(p => new T3.Vector3(...p))), fr = curva.computeFrenetFrames(n, false), aneis = [], c = new T3.Vector3(), v = new T3.Vector3();
    for (let j = 0; j <= n; j++) { curva.getPointAt(j / n, c); const r = raio(j / n);
      aneis.push(Array.from({ length: lados }, (_, i) => { const a = -i / lados * Math.PI * 2; v.copy(c).addScaledVector(fr.normals[j], Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r); return [v.x, v.y, v.z]; })); }
    return malhaAneis(aneis);
  }
  // coroa: faixa de ouro com seis pontas (raio 1, altura 1)
  function coroaGeo() {
    const n = 72, aneis = [], alt = i => 0.45 + 0.55 * Math.pow(Math.abs(((i / n * 6) % 1) * 2 - 1), 1.2);
    const anel = (r, h) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, y = h * alt(i), k = r * (1 + y * 0.12); return [Math.sin(a) * k, y, Math.cos(a) * k]; });
    aneis.push(anel(1, 0.0), anel(1, 0.02), anel(1, 0.98), anel(0.985, 1), anel(0.93, 1), anel(0.92, 0.98), anel(0.92, 0.02), anel(0.92, 0));
    return malhaAneis(aneis.map(an => an.slice()).reverse());
  }
  const entre = (pts, x) => {   // curva suave passando pelos pontos [x, valor]
    x = Math.abs(x); let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const [x0, v0] = pts[i], [x1, v1] = pts[i + 1], k = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))); return v0 + (v1 - v0) * k * k * (3 - 2 * k);
  };
  const morro = (d, l) => Math.exp(-(d * d) / (l * l));
  const LINHA_CURTA = [[0, 0.92], [0.55, 0.9], [0.95, 1.08], [1.22, 1.5], [1.5, 1.34], [1.8, 1.5], [2.2, 2.0], [3.15, 2.12]];
  const LINHA_LONGA = [[0, 0.88], [0.5, 0.95], [0.9, 1.25], [1.25, 1.62], [1.6, 1.8], [3.15, 2.1]];
  const beira = (k, min = 0.3) => min + (1 - min) * Math.sqrt(Math.max(0, 1 - k ** 5));   // volume que afina até a pele na borda
  const fios = (a, tt, q, forca, torce = 1.2) => forca * Math.sin(a * q + tt * torce) * Math.min(1, Math.sin(tt) * 1.4);
  const caracol = (a, tt, f) => f * Math.cos(a * 9) * Math.cos(tt * 9) * Math.min(1, Math.sin(tt) * 1.6);
  const afunda = (a, tt) => Math.abs(a) > 1.05 ? 0.055 * Math.max(0, Math.min(1, (tt - 1.12) / 0.45)) : 0;   // atrás, o casco some por baixo do cabelo comprido
  const CASCOS = {
    rente: () => cascoGeo(a => entre(LINHA_CURTA, a), () => 0.03, 48, 9),
    renteLongo: () => cascoGeo(a => entre(LINHA_LONGA, a), () => 0.045, 48, 9),
    curto: () => cascoGeo(a => entre(LINHA_CURTA, a) + (Math.abs(a) < 1 ? 0.16 * Math.sin((a + 0.55) * 1.4) + 0.035 * Math.sin(a * 11) : 0),
      (a, tt) => 0.1 + 0.11 * morro(tt - 0.75, 0.5) * morro(a - 0.25, 0.8) + fios(a, tt, 9, 0.022, 2.5) - 0.05 * morro(a + 0.75, 0.13) * Math.min(1, tt * 1.4)),
    topete: () => cascoGeo(a => entre(LINHA_CURTA, a) - (Math.abs(a) < 0.8 ? 0.08 : 0),
      (a, tt) => 0.06 + 0.3 * morro(tt - 0.62, 0.46) * morro(a, 1.0) + 0.12 * morro(tt, 0.75) + fios(a, tt, 8, 0.018, 0.4), 60, 14),
    espetado: () => cascoGeo(a => entre(LINHA_CURTA, a) + 0.07 * Math.abs(Math.sin(a * 5)), (a, tt) => 0.08 + fios(a, tt, 8, 0.018, 1)),
    repartido: () => cascoGeo(a => entre(LINHA_LONGA, a), (a, tt) => 0.1 - 0.045 * morro(a, 0.13) * Math.min(1, tt * 2) + fios(Math.abs(a), tt, 7, 0.013, 2.2)),
    solto: () => cascoGeo(a => entre(LINHA_LONGA, a), (a, tt) => 0.1 - 0.045 * morro(a, 0.13) * Math.min(1, tt * 2) + fios(Math.abs(a), tt, 7, 0.013, 2.2) * (1 - afunda(a, tt) * 18) - afunda(a, tt)),
    preso: () => cascoGeo(a => entre([[0, 0.86], [0.6, 0.92], [1.1, 1.3], [1.5, 1.42], [1.8, 1.6], [2.3, 2.0], [3.15, 2.1]], a), (a, tt) => 0.075 + fios(a, tt, 10, 0.012, 0)),
    chanel: () => cascoGeo(a => entre([[0, 1.14], [0.62, 1.16], [0.8, 1.42], [1.2, 1.75], [3.15, 2.0]], a), (a, tt) => 0.125 + fios(a, tt, 9, 0.01, 0) * (1 - afunda(a, tt) * 18) - afunda(a, tt)),
    cacheado: () => cascoGeo(a => entre([[0, 0.98], [0.6, 1.0], [1.1, 1.38], [1.5, 1.45], [2.0, 1.9], [3.15, 2.1]], a) + 0.05 * Math.cos(a * 9), (a, tt, k) => (0.3 + 0.05 * morro(tt, 0.8)) * beira(k, 0.4) + caracol(a, tt, 0.06), 72, 18),
    cachosLongos: () => cascoGeo(a => entre(LINHA_LONGA, a) + 0.04 * Math.cos(a * 9), (a, tt) => 0.2 + caracol(a, tt, 0.06) * (1 - afunda(a, tt) * 18) - afunda(a, tt) * 1.6, 72, 18),
    afro: () => cascoGeo(a => entre([[0, 0.94], [0.6, 0.98], [1.1, 1.35], [1.5, 1.45], [2.0, 1.95], [3.15, 2.15]], a), (a, tt, k) => (0.55 + 0.1 * morro(tt, 0.9)) * beira(k, 0.22) + 0.022 * Math.cos(a * 14) * Math.cos(tt * 13), 72, 18),
  };
  // v2.24: boné e touca param acima da orelha (desciam até o queixo, como touca de natação)
  const PECAS_CABECA = {
    bone: () => cascoGeo(a => entre([[0, 1.04], [0.7, 1.08], [1.5, 1.3], [3.15, 1.62]], a), (a, tt) => 0.16 + 0.03 * morro(tt, 0.7) - 0.012 * morro(Math.sin(a * 3), 0.12) * Math.min(1, tt * 2), 60, 9),
    touca: () => cascoGeo(a => entre([[0, 1.02], [0.7, 1.08], [1.4, 1.36], [3.15, 1.85]], a), (a, tt, k) => 0.17 + 0.13 * Math.sin(Math.min(1, k) * Math.PI) * (0.6 + 0.4 * tt) + 0.012 * Math.sin(a * 14) * k, 60, 11),
  };
  // v2.57: cabelo comprido numa peça só: nasce no alto da cabeça e desce sem emenda (antes, casco e manto deixavam um risco nas costas)
  function compridoGeo({ linha, vol, y1, abre, onda, ponta = () => 0, esp = 0.05, n = 66, rente = false }) {
    const M = 9, N = 11, T = M + N, ini = 0.98, fim = 1.26, sua = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, aneis = [];
    const volume = (a, tt, q) => rente ? 0.045 + (vol(a, tt, q) - 0.045) * sua((tt - 0.95) / 0.55) : vol(a, tt, q);
    const testa = (a, s, dentro) => { const tt = linha(a) * (s > 0.985 ? 1 : s), v = dentro ? -0.05 : volume(a, tt, s) * (1 - 0.6 * sua((s - 0.93) / 0.07)); return [Math.sin(tt) * Math.sin(a) * CR[0] * (1 + v), Math.cos(tt) * CR[1] * (1 + v), Math.sin(tt) * Math.cos(a) * CR[2] * (1 + v)]; };
    const costa = (a, j, dentro) => {
      if (j <= M) { const tt = Math.PI / 2 * j / M, v = volume(a, tt, 0.5); return [Math.sin(tt) * Math.sin(a) * CR[0] * (1 + v), Math.cos(tt) * CR[1] * (1 + v), Math.sin(tt) * Math.cos(a) * CR[2] * (1 + v)]; }
      const k = (j - M) / N, A = Math.min(Math.PI, Math.max(abre(k) - 0.06, Math.PI - (Math.PI - Math.abs(a)) * (Math.PI - abre(k)) / (Math.PI - fim))), b = Math.sign(a) * (Math.abs(a) + (A - Math.abs(a)) * sua(k * 3)), fino = 0.25 + 0.75 * sua((Math.abs(a) - ini) / 0.7);
      const R = 1 + volume(a, Math.PI / 2, 0.5) + onda(a, k) - (dentro ? esp / CR[0] * fino : 0);
      return [Math.sin(b) * CR[0] * R, y1 * k + ponta(a) * k * k, Math.cos(b) * CR[2] * R];
    };
    const anel = (j, dentro, dy = 0) => Array.from({ length: n }, (_, i) => { const a = -Math.PI + i / n * Math.PI * 2, w = sua((Math.abs(a) - ini) / (fim - ini)), p = testa(a, j / T, dentro), q = costa(a, j, dentro); return [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] + dy - p[1]) * w, p[2] + (q[2] - p[2]) * w]; });
    for (let j = 1; j <= T; j++) aneis.push(anel(j, false));
    for (let j = T; j >= M; j -= 2) aneis.push(anel(j, true, j === T ? -0.008 : 0));
    return malhaAneis(aneis, [0, CR[1] * (1 + volume(0, 0, 0)), 0]);
  }
  const risca = (a, tt) => 0.1 - 0.045 * morro(a, 0.13) * Math.min(1, tt * 2) + fios(Math.abs(a), tt, 7, 0.013, 2.2);
  const COMPRIDOS = {
    longo: rente => compridoGeo({ rente, linha: a => entre(LINHA_LONGA, a), vol: risca, y1: -0.36, abre: k => 1.12 + k * 0.83, esp: 0.055, onda: (a, k) => 0.042 * Math.sin(a * 11 + k * 1.2) * Math.min(1, k * 2.2) + 0.03 * Math.sin(k * 3) - 0.13 * k ** 4, ponta: a => -0.055 * Math.pow(Math.sin(a / 2), 6) + 0.007 * Math.sin(a * 11 + 1.2) }),
    chanel: rente => compridoGeo({ rente, linha: a => entre([[0, 1.14], [0.62, 1.16], [0.8, 1.42], [1.2, 1.75], [3.15, 2.0]], a), vol: (a, tt) => 0.125 + fios(a, tt, 9, 0.01, 0), y1: -0.17, abre: k => 1.0 - k * 0.08, esp: 0.055, onda: (a, k) => 0.055 * Math.sin(k * 2.6) - 0.1 * k ** 5 + 0.013 * Math.sin(a * 12) * Math.min(1, k * 3) }),
    cachosLongos: rente => compridoGeo({ rente, n: 90, linha: a => entre(LINHA_LONGA, a) + 0.04 * Math.cos(a * 9), vol: (a, tt) => 0.2 + caracol(a, tt, 0.06), y1: -0.31, abre: k => 1.08 + k * 0.7, esp: 0.075, onda: (a, k) => 0.07 * Math.cos(a * 9) * Math.cos(k * 15 + Math.PI / 2) * Math.min(1, k * 4) + 0.03 * Math.sin(k * 3) }),
  };
  const FORMAS = {};
  const forma = (nome, faz) => FORMAS[nome] || (FORMAS[nome] = faz());

  function criarPessoa(o) {
    const g = new T3.Group(), corpo = o.corpo || 1, prof = 0.74 * Math.max(1, corpo * 0.95);
    const fosco = { rough: 0.85 };
    const vestido = o.roupa === 'vestido', tipoRoupa = o.roupa || 'camiseta';
    // v1.77: jaqueta só no visual padrão; camisa social, terno, moletom e regata têm a própria forma
    const temJaqueta = o.jaqueta && tipoRoupa === 'camiseta', regata = o.regata || tipoRoupa === 'regata', mangaLonga = tipoRoupa === 'terno' || tipoRoupa === 'moletom';
    const estampa = o.estampa && o.estampa !== 'liso' ? texturaEstampa(o.camisa, o.estampa) : null;
    const pele = material(tomPele(o.pele), { rough: 0.55 }), roupa = estampa ? material('#ffffff', { ...fosco, map: estampa }) : material(o.camisa, fosco), tecidoBaixo = material(o.calca || '#2f3b52', fosco), pernaDeFora = vestido || o.baixo === 'saia' || o.baixo === 'bermuda', calca = pernaDeFora ? pele : tecidoBaixo;
    const casacoMat = o.casaco ? material(o.corCasaco || '#5b4a3a', fosco) : null;   // v2.20: casaco dos clientes (sobretudo, cardigan, jeans, puffer)
    const sapato = material(o.sapato || '#33302d', { rough: 0.55 }), sapatoFino = tipoRoupa === 'terno' || tipoRoupa === 'social' || vestido || o.baixo === 'saia', sola = material(sapatoFino ? '#2b2522' : '#f2efe9', { rough: 0.7 }), cadarco = material(new T3.Color(o.sapato || '#33302d').getHSL({}).l > 0.6 ? '#8a8f98' : '#f2efe9', { rough: 0.7 }), escuro = material('#17120f', { rough: 0.15 });
    const brilho = new T3.MeshBasicMaterial({ color: 0xffffff });
    const pernas = [-1, 1].map(s => {
      const piv = new T3.Group(); piv.position.set(s * 0.08 * corpo, QUADRIL, 0); g.add(piv);
      const p = malha(GEO_P.perna, calca, piv); p.position.y = -0.33; p.scale.set(Math.min(1.25, corpo), 1, Math.min(1.25, corpo));
      // v2.18: barra da calça e tênis com bico para a frente (o pé aparece e a perna "pousa" no chão)
      if (o.baixo === 'bermuda') { const b = malha(GEO_P.bermuda, tecidoBaixo, piv); b.position.y = -0.33; b.scale.set(Math.min(1.25, corpo), 1, Math.min(1.25, corpo)); }
      if (!pernaDeFora) { const barra = malha(GEO.cil, calca, piv); barra.scale.set(0.064 * Math.min(1.25, corpo), 0.035, 0.064 * Math.min(1.25, corpo)); barra.position.y = -0.585; }
      const pe = malha(GEO_P.esf, sapato, piv); pe.scale.set(0.074, 0.06, 0.14); pe.position.set(0, -0.615, 0.05);
      const so = malha(GEO.cil, sola, piv); so.scale.set(0.077, 0.026, 0.144); so.position.set(0, -0.665, 0.05);
      if (!sapatoFino) {   // v2.57: tênis com biqueira e cadarço
        const bi = malha(GEO.esferaLow, sola, piv, false); bi.scale.set(0.066, 0.036, 0.05); bi.position.set(0, -0.638, 0.147);
        [[0.088, 0.0565], [0.112, 0.052], [0.136, 0.045]].forEach(([z, h]) => { const c = malha(GEO.box, cadarco, piv, false); c.scale.set(0.05, 0.007, 0.011); c.position.set(0, -0.614 + h, z); c.rotation.x = 0.35; });
      }   // v2.23: sola oval, do tamanho do sapato (era uma placa quadrada)
      return piv;
    });
    const quadril = malha(GEO_P.quadril, o.baixo === 'bermuda' ? tecidoBaixo : calca, g); quadril.scale.set(corpo, 1, prof); quadril.position.y = QUADRIL;
    let saia = null, colo = null;
    if (vestido || o.baixo === 'saia') {   // saia rodada na cor da roupa, do quadril até o joelho (v2.20: ou saia separada, na cor de baixo)
      quadril.visible = false;
      saia = malha(GEO_P.saia, vestido ? roupa : tecidoBaixo, g); saia.scale.set(corpo * (vestido ? 1 : 0.96), 1, prof / 0.74 * 0.9); saia.position.y = 0.78;
      colo = new T3.Group(); colo.position.y = QUADRIL; g.add(colo); colo.visible = false;   // v2.49: sentada, a saia cobre as coxas até o joelho (antes a perna atravessava o pano)
      const pano = malha(GEO_P.saiaColo, vestido ? roupa : tecidoBaixo, colo); pano.scale.set(corpo * 1.13, 1, 0.61 * Math.max(1, corpo)); saia.userData.larg = [saia.scale.x, saia.scale.z];
    }
    const tronco = malha(GEO_P.tronco, roupa, g); tronco.scale.set(corpo, 1, prof); tronco.position.y = TRONCO_Y;
    const cinto = vestido || o.baixo === 'saia' ? null : malha(GEO.cil, material('#2b2522', { rough: 0.5 }), g); if (cinto) { cinto.scale.set(0.16 * corpo, 0.035, 0.16 * prof); cinto.position.y = 0.72; }
    const pescoco = malha(GEO.cil, pele, g); pescoco.scale.set(0.055, 0.12, 0.055); pescoco.position.y = PESCOCO_Y;
    const gola = malha(GEO_P.gola, roupa, g); gola.rotation.x = Math.PI / 2; gola.scale.set(1, prof / 0.74, 1); gola.position.y = 1.25;
    const frente = 0.182 * prof;   // superfície da frente do peito
    if (o.logo) {   // v1.94: selo da empresa no peito do uniforme (círculo claro com miolo laranja)
      const selo = malha(GEO.cil, material('#fbf7ef', fosco), g, false); selo.rotation.x = Math.PI / 2; selo.scale.set(0.042, 0.012, 0.042); selo.position.set(0.075 * corpo, TRONCO_Y + 0.12, frente + 0.004);
      const miolo = malha(GEO.cil, material('#ff9f1c', fosco), g, false); miolo.rotation.x = Math.PI / 2; miolo.scale.set(0.024, 0.012, 0.024); miolo.position.set(0.075 * corpo, TRONCO_Y + 0.12, frente + 0.009);
    }
    if (temJaqueta) {   // o protagonista: jaqueta aberta sobre camiseta clara
      const tee = malha(GEO_P.camiseta, material('#f7f4ee', fosco), g); tee.scale.set(corpo, 1, prof); tee.position.y = TRONCO_Y;
      const golaTee = malha(GEO_P.gola, material('#f7f4ee', fosco), g); golaTee.rotation.x = Math.PI / 2; golaTee.scale.set(0.92, prof / 0.74 * 0.92, 1); golaTee.position.y = 1.235;
    }
    // v1.77: peças de cada tipo de roupa do personagem
    const corDe = (c, k) => '#' + new T3.Color(c).multiplyScalar(k).getHexString();
    const tira = (pts, mat, folga, cols) => { const m = malha(tiraCorpo(pts, folga, cols), mat, g, false); m.scale.set(corpo, 1, prof); m.position.y = TRONCO_Y; return m; };
    const lado = (s, pts) => pts.map(([y, a, b]) => s > 0 ? [y, a, b] : [y, -b, -a]);   // espelha a tira para o outro lado
    const peito = (y, folga = 0) => (raioTronco(y - TRONCO_Y) + folga) * prof;   // onde fica a frente do corpo nessa altura
    if (tipoRoupa === 'social' || tipoRoupa === 'terno') {   // colarinho em V e botões
      const corGola = tipoRoupa === 'terno' ? '#f7f4ee' : (estampa ? '#f7f4ee' : corDe(o.camisa, 0.85));
      if (tipoRoupa === 'terno') {   // camisa branca por baixo do paletó aberto + gravata
        // v2.18: paletó de verdade: camisa só no V, lapelas, dois botões e a aba do paletó cobrindo o quadril
        tira([[0.3, -0.42, 0.42], [0.15, -0.28, 0.28], [0, -0.08, 0.08], [-0.03, -0.01, 0.01]], material('#f7f4ee', fosco), 0.005, 8);
        const grav = material(o.gravata || '#b8323f', { rough: 0.5 });
        const n = malha(GEO_P.esf, grav, g); n.scale.set(0.026, 0.024, 0.018); n.position.set(0, 1.205, peito(1.205, 0.014));
        tira([[0.26, -0.08, 0.08], [0.05, -0.16, 0.16], [0, -0.01, 0.01]], grav, 0.012);
        const lapela = material(corDe(o.camisa, 0.82), fosco);
        [-1, 1].forEach(s => {
          tira(lado(s, [[0.295, 0.36, 0.75], [0.15, 0.22, 0.58], [0.02, 0.07, 0.3], [-0.05, 0, 0.03]]), lapela, 0.014);
        });
        [0.885, 0.815].forEach(y => { const b = malha(GEO_P.esf, material('#1c1a1f', { rough: 0.35 }), g, false); b.scale.setScalar(0.013); b.position.set(0, y, peito(y, 0.004)); });
        const aba = malha(GEO_P.paleto, roupa, g); aba.scale.set(corpo * 0.97, 1, prof * 1.02); aba.position.y = TRONCO_Y;
      }
      [-1, 1].forEach(s => {
        const c = malha(geoArredondada(0.075, 0.05, 0.016), material(corGola, fosco), g);
        c.position.set(s * 0.045, 1.235, frente * 0.62 + 0.05); c.rotation.set(-0.5, s * 0.5, s * 0.75);
      });
      if (tipoRoupa === 'social') for (let i = 0; i < 4; i++) {
        const b = malha(GEO_P.esf, material('#f2efe9', { rough: 0.4 }), g, false); b.scale.setScalar(0.011); b.position.set(0, 1.14 - i * 0.1, frente + 0.012 - i * 0.004);
      }
    }
    if (tipoRoupa === 'moletom') {   // capuz caído nas costas, bolso canguru e cordões
      const capuz = malha(GEO_P.esf, roupa, g); capuz.scale.set(0.135 * corpo, 0.075, 0.085); capuz.rotation.x = -0.35; capuz.position.set(0, 1.225, -0.1 * prof - 0.02);   // v2.19: volume cheio (antes sobrava um vão atrás do pescoço)
      const bolso = malha(geoArredondada(0.2, 0.1, 0.02), estampa ? material(corDe(o.camisa, 1), fosco) : material(corDe(o.camisa, 0.88), fosco), g); bolso.scale.x = corpo; bolso.position.set(0, 0.8, frente - 0.004);
      [-1, 1].forEach(s => { const c = malha(GEO.cil, material('#f2efe9', fosco), g, false); c.scale.set(0.007, 0.07, 0.007); c.position.set(s * 0.03, 1.17, frente + 0.012); });
    }
    // v2.57: acabamentos: barra da camiseta e do moletom, punho, tira dos botões, fecho e bolsos da jaqueta, fivela, bolsos de trás e barra da saia
    const corBarra = material(corDe(o.camisa, 0.8), fosco), PI_2 = Math.PI * 2;
    if (o.baixo !== 'saia' && !casacoMat && !vestido && ['camiseta', 'regata', 'moletom', 'social'].includes(tipoRoupa)) tira(tipoRoupa === 'moletom' ? [[-0.2, 0, PI_2], [-0.155, 0, PI_2]] : temJaqueta ? [[-0.2, 0.27, PI_2 - 0.27], [-0.165, 0.27, PI_2 - 0.27]] : [[-0.2, 0, PI_2], [-0.183, 0, PI_2]], corBarra, 0.005, 20);
    if (temJaqueta) [-1, 1].forEach(s => { tira(lado(s, [[-0.2, 0.25, 0.32], [0.27, 0.25, 0.34]]), corBarra, 0.007, 2); tira(lado(s, [[-0.13, 0.62, 0.68], [-0.02, 0.78, 0.84]]), corBarra, 0.005, 2); });
    if (tipoRoupa === 'social' && !casacoMat) { tira([[-0.2, -0.09, 0.09], [0.25, -0.09, 0.09]], material(corDe(o.camisa, 0.93), fosco), 0.004, 3); if (!o.logo && !o.avental) tira([[0.03, 0.34, 0.68], [0.115, 0.34, 0.66]], material(corDe(o.camisa, 0.9), fosco), 0.005, 3); tira([[0.17, Math.PI - 1.15, Math.PI + 1.15], [0.18, Math.PI - 1.15, Math.PI + 1.15]], corBarra, 0.005, 12); }
    if (cinto) { const fv = malha(GEO.box, material('#d4af37', { rough: 0.5 }), g, false); fv.scale.set(0.046, 0.034, 0.01); fv.position.set(0, 0.72, 0.163 * prof); }
    if (!pernaDeFora && !o.casaco && tipoRoupa !== 'terno') [-1, 1].forEach(s => { const b = malha(GEO.box, material(corDe(o.calca || '#2f3b52', 0.8), fosco), g, false); b.scale.set(0.066, 0.056, 0.01); b.position.set(s * 0.072 * corpo, 0.655, -0.157 * prof); b.rotation.y = -s * 0.42; b.rotation.x = 0.08; });
    if (saia) malha(GEO_P.saiaBarra, material(corDe(vestido ? o.camisa : o.calca || '#2f3b52', 0.8), fosco), saia, false);
    if (saia && !vestido) malha(GEO_P.saiaCos, material(corDe(o.calca || '#2f3b52', 0.8), fosco), saia, false);
    let saiaAv = null;
    if (o.avental) {
      saiaAv = new T3.Group(); saiaAv.position.set(0, 0.77, 0.1); g.add(saiaAv);
      const corAv = typeof o.avental === 'string' ? o.avental : '#fbfbf7';   // v1.49: avental na cor do uniforme do ramo
      const branco = material(corAv, fosco);
      const avS = malha(GEO_P.aventalSaia, branco, saiaAv); avS.scale.set(corpo * 1.01, 1, prof * 1.01); avS.position.set(0, TRONCO_Y - 0.77, -0.1);
      const corLaco = material('#' + new T3.Color(corAv).multiplyScalar(0.82).getHexString(), fosco);
      if (!o.avCintura) {   // o de cintura (cozinha) só tem a parte de baixo
        const av = malha(GEO_P.aventalPeito, branco, g); av.scale.set(corpo, 1, prof); av.position.y = TRONCO_Y;
        // v2.19: alça que sai do peito, passa pelos ombros e fecha atrás do pescoço
        [-1, 1].forEach(s => tira(lado(s, [[0.17, 0.36, 0.5], [0.26, 0.48, 0.66], [0.3, 0.72, 1.0]]), corLaco, 0.012));
        tira([[0.284, 0.72, Math.PI * 2 - 0.72], [0.302, 0.72, Math.PI * 2 - 0.72]], corLaco, 0.012, 20);
      }
      tira([[-0.135, 0.85, Math.PI * 2 - 0.85], [-0.11, 0.85, Math.PI * 2 - 0.85]], corLaco, 0.006, 20);   // faixa da cintura, presa nos dois lados do avental
      if (!casacoMat) {   // v2.57: laço atrás da cintura
        const zl = -(raioTronco(-0.122) + 0.012) * prof;
        [-1, 1].forEach(s => { const al = malha(GEO_P.esf, corLaco, g, false); al.scale.set(0.042, 0.024, 0.013); al.position.set(s * 0.042, 0.824, zl - 0.006); al.rotation.z = s * 0.3; const pt = malha(geoArredondada(0.02, 0.12, 0.008, 0.004), corLaco, g, false); pt.position.set(s * 0.024, 0.756, zl - 0.003); pt.rotation.z = s * 0.2; });
        const no = malha(GEO_P.esf, corLaco, g, false); no.scale.set(0.016, 0.018, 0.015); no.position.set(0, 0.818, zl - 0.01);
      }
      const bolso = malha(GEO.box, material('#' + new T3.Color(corAv).multiplyScalar(0.9).getHexString(), fosco), saiaAv); bolso.scale.set(0.16 * corpo, 0.07, 0.01); bolso.position.set(0, -0.15, 0.172 * prof + 0.01 - 0.1);
      if (o.crachaCor) { const c = malha(GEO.box, material(o.crachaCor), g); c.scale.set(0.05, 0.034, 0.01); c.position.set(0.075 * corpo, 1.09, frente + 0.012); c.rotation.x = -0.12; }
    }
    { const om = malha(GEO_P.ombros, casacoMat || (regata ? pele : roupa), g); om.scale.set(0.222 * corpo + 0.012, 0.088, 0.112 * Math.min(1.25, corpo) * (casacoMat ? 1.1 : 1)); om.position.y = OMBRO - 0.028; if (regata) om.visible = false; }   // v2.65
    const bracos = [-1, 1].map(s => {
      // v2.18: ombro um pouco para dentro (a manga encosta no tronco), braço afinado e mão com palma e polegar
      const piv = new T3.Group(); piv.position.set(s * (0.165 * corpo + 0.024), OMBRO, 0); g.add(piv);
      const gordo = o.casaco === 'puffer' ? 1.22 : o.casaco ? 1.08 : 1;
      const manga = malha(GEO_P.manga, casacoMat || (regata ? pele : roupa), piv); manga.position.y = -0.07; manga.scale.set(Math.min(1.2, corpo) * gordo * (regata ? 0.86 : 1), 1, Math.min(1.2, corpo) * gordo * (regata ? 0.86 : 1));     // manga curta (regata: ombro de fora)
      if (!regata && !casacoMat && !mangaLonga) { const pu = malha(GEO_P.mangaBarra, material(corDe(o.camisa, 0.8), fosco), piv, false); pu.position.y = -0.07; pu.scale.set(Math.min(1.2, corpo), 1, Math.min(1.2, corpo)); }   // v2.57
      const b = malha(GEO_P.braco, casacoMat || (mangaLonga ? roupa : pele), piv); b.position.y = -0.25; if (casacoMat) b.scale.set(gordo * 1.08, 1, gordo * 1.08);   // v1.77: terno e moletom têm manga comprida
      if (mangaLonga || casacoMat) { const punho = malha(GEO.cil, material(casacoMat ? corDe(o.corCasaco || '#5b4a3a', 0.8) : tipoRoupa === 'terno' ? '#f7f4ee' : corDe(o.camisa, 0.85), fosco), piv); punho.scale.set(0.041, 0.03, 0.041); punho.position.y = -0.425; }
      const mao = malha(GEO_P.esf, pele, piv); mao.scale.set(0.046, 0.066, 0.038); mao.position.set(0, -0.475, 0.004);
      const ded = malha(GEO_P.esf, pele, piv); ded.scale.set(0.017, 0.034, 0.018); ded.position.set(-s * 0.036, -0.455, 0.02); ded.rotation.z = s * 0.45;   // polegar
      piv.rotation.z = s * 0.06;
      return piv;
    });

    // ---- cabeça (modelada no raio 0,21) ----
    const cabeca = new T3.Group(); cabeca.position.y = CABECA_Y; cabeca.scale.setScalar(CABECA_ESC); g.add(cabeca);
    const cranio = malha(GEO.esfera, pele, cabeca); cranio.scale.set(0.21, 0.205, 0.2);
    if (!['longo', 'meioPreso', 'chanel', 'cachosLongos'].includes(o.estilo)) [-1, 1].forEach(s => { const or = malha(GEO_P.esf, pele, cabeca, false); or.scale.set(0.022, 0.04, 0.03); or.position.set(s * 0.205, -0.015, 0.0); });
    // v2.24: tudo do rosto encosta na pele e acompanha a curva dela (de lado, olhos e sobrancelhas ficavam no ar)
    const naPele = (m, x, y, fora = 0) => {
      const z = CR[2] * Math.sqrt(Math.max(0.02, 1 - (x / CR[0]) ** 2 - (y / CR[1]) ** 2)), n = new T3.Vector3(x / CR[0] ** 2, y / CR[1] ** 2, z / CR[2] ** 2).normalize();
      m.position.set(x + n.x * fora, y + n.y * fora, z + n.z * fora); m.rotation.order = 'YXZ'; m.rotation.x = -Math.asin(n.y); m.rotation.y = Math.atan2(n.x, n.z); return m;
    };
    const nariz = naPele(malha(GEO_P.esf, pele, cabeca, false), 0, -0.035, 0.001);
    // v1.82: cada rosto um pouco diferente (nariz, olhos e sobrancelha), sempre igual para a mesma pessoa
    const semRosto = [...String(o.pele) + o.cabelo + (o.estilo || '') + (o.camisa || '') + (o.nome || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const varR = k => ((semRosto >>> (k * 3)) % 9) / 8 - 0.5;   // -0,5 a 0,5
    // v1.92: nariz, olhos e sobrancelhas variam de pessoa para pessoa (sempre igual para a mesma pessoa)
    nariz.scale.set(0.024 + varR(0) * 0.01, 0.02 + varR(1) * 0.008, 0.02 + varR(2) * 0.008);
    nariz.material = material(corDeTom(tomPele(o.pele), 0.9), { rough: 0.55 });
    nariz.layers.set(CAMADA_DETALHE);   // v2.02: detalhes do rosto só são desenhados quando a pessoa aparece grande o bastante
    // olhos brilhantes com dois reflexos (grupo: piscar achata o olho e o reflexo juntos)
    const olhos = [-1, 1].map(s => {
      const e = new T3.Group(); naPele(e, s * (0.07 + varR(4) * 0.012), 0.005, -0.003); cabeca.add(e);
      const pupila = malha(GEO_P.esf, escuro, e, false); pupila.scale.set(0.029, 0.04 + varR(3) * 0.006, 0.011);
      const r1 = malha(GEO_P.esf, brilho, e, false); r1.scale.set(0.011, 0.011, 0.004); r1.position.set(0.01, 0.015, 0.0095);
      const r2 = malha(GEO_P.esf, brilho, e, false); r2.scale.set(0.0055, 0.0055, 0.003); r2.position.set(-0.009, -0.013, 0.0098);
      r1.layers.set(CAMADA_DETALHE); r2.layers.set(CAMADA_DETALHE);
      return e;
    });
    const sobrancelhas = [-1, 1].map(s => {
      const b = malha(GEO_P.esf, material(corDeTom(o.cabelo, 0.8), { rough: 0.8 }), cabeca, false);
      b.scale.set(0.04 + varR(5) * 0.01, 0.013 + varR(6) * 0.004, 0.008); naPele(b, s * 0.074, 0.068 + varR(7) * 0.01, 0.001);
      b.userData.y0 = b.position.y;
      b.layers.set(CAMADA_DETALHE);
      return b;
    });
    // olheiras (cansado) e boca em "O" (surpreso/comemorando)
    const olheira = material(corDeTom(tomPele(o.pele), 0.72), { opac: 0.5, depthWrite: false });
    const olheiras = [-1, 1].map(s => { const b = malha(GEO_P.esf, olheira, cabeca, false); b.scale.set(0.03, 0.01, 0.006); naPele(b, s * 0.072, -0.038, 0); b.visible = false; b.layers.set(CAMADA_DETALHE); return b; });
    const labio = material('#7a3e36', { rough: 0.5 });
    const bocaFeliz = malha(GEO.sorriso, labio, cabeca, false); naPele(bocaFeliz, 0, -0.068, 0.002); bocaFeliz.rotation.z = Math.PI; bocaFeliz.scale.set(0.5, 0.42, 0.6);
    const bocaTriste = malha(GEO.sorriso, labio, cabeca, false); naPele(bocaTriste, 0, -0.1, 0.002); bocaTriste.scale.set(0.42, 0.32, 0.6);
    const bocaReta = malha(GEO.sorriso, labio, cabeca, false); naPele(bocaReta, 0, -0.078, 0.002); bocaReta.rotation.z = Math.PI; bocaReta.scale.set(0.56, 0.44, 0.55);   // v2.65: sorriso leve que se lê de cima (reta, a curva do rosto fazia parecer triste)   // v2.49: neutro com um meio sorriso
    const bocaO = malha(GEO_P.esf, material('#5a2420', { rough: 0.5 }), cabeca, false); bocaO.scale.set(0.024, 0.03, 0.008); naPele(bocaO, 0, -0.088, 0); bocaO.visible = false;   // v1.92
    const corado = material('#ef7d7d', { opac: 0.32, depthWrite: false });
    const bochechas = [-1, 1].map(s => {
      const b = malha(GEO_P.esf, corado, cabeca, false); b.scale.set(0.032, 0.02, 0.006); naPele(b, s * 0.118, -0.045, 0);
      b.layers.set(CAMADA_DETALHE);
      return b;
    });

    // cabelo: volume principal + franja + o que cada estilo pede
    const corCabelo = material(o.cabelo, { rough: 0.55 }), estilo = o.estilo || 'curto';
    const tufo = (x, y, z, sx, sy, sz, rx = 0, rz = 0) => { const t = malha(GEO_P.esf, corCabelo, cabeca); t.scale.set(sx, sy, sz); t.position.set(x, y, z); t.rotation.set(rx, 0, rz); return t; };
    // peças de cabelo prontas; as que nascem abaixo da aba (tranças, cabelo comprido) continuam com chapéu
    const peca = (nome, faz, baixo) => malha(forma(nome, faz), corCabelo, cabeca);
    const casco = nome => peca('casco-' + nome, CASCOS[nome]);
    const mecha = (nome, pts, raio, n) => peca(nome, () => mechaGeo(pts, raio, n));
    const laco = (cor, x, y, z, r, rx, rz = 0) => { const e = malha(GEO_P.gola, material(cor, fosco), cabeca, false); e.scale.setScalar(r / 0.066); e.position.set(x, y, z); e.rotation.set(rx, 0, rz); };
    // v2.18: com touca, boné, capacete ou chapéu, sai o volume de cima (antes os cachos, o coque e as pontas
    // atravessavam a peça) e fica o cabelo rente, mais o que desce abaixo da aba
    const chapeuBaixo = !!(o.touca || o.bone || o.acess === 'bone' || o.kit === 'solar' || o.acessorio === 'celular');
    const chapeuAlto = o.extra === 'chapeu' || o.acess === 'cartola' || o.acess === 'coroa', coberto = chapeuBaixo || chapeuAlto;
    const comprido = ['longo', 'meioPreso', 'trancas', 'chanel', 'cachosLongos'].includes(estilo);
    if (estilo !== 'careca') {
      const base = { longo: 'solto', meioPreso: 'solto', trancas: 'repartido', coque: 'preso', rabo: 'preso', raspado: 'rente', moicano: 'rente' }[estilo] || (CASCOS[estilo] ? estilo : 'curto');
      const solta = { longo: 'longo', meioPreso: 'longo', chanel: 'chanel', cachosLongos: 'cachosLongos' }[estilo];
      if (solta) { const mt = peca('solta-' + solta + (coberto ? '-rente' : ''), () => COMPRIDOS[solta](coberto)); if (chapeuBaixo && solta === 'cachosLongos') mt.scale.set(0.92, 1, 0.92); }
      else casco(coberto ? (comprido ? 'renteLongo' : 'rente') : base);
      if (estilo === 'trancas') [-1, 1].forEach(s => {   // duas tranças nascendo atrás da orelha e caindo na frente do ombro
        mecha('tranca' + s, [[s * 0.17, -0.02, -0.1], [s * 0.225, -0.1, -0.06], [s * 0.24, -0.2, 0.0], [s * 0.225, -0.3, 0.06], [s * 0.215, -0.4, 0.09]],
          k => k > 0.97 ? 0.018 : (0.043 - k * 0.012) * (0.72 + 0.28 * Math.abs(Math.sin(k * Math.PI * 6.5))), 34);
        laco('#ffd166', s * 0.217, -0.375, 0.085, 0.024, 1.3);
      });
      if (!coberto) {
        if (estilo === 'coque') { tufo(0, 0.2, -0.14, 0.1, 0.092, 0.1); tufo(0, 0.245, -0.165, 0.066, 0.06, 0.066); laco('#e6b8a2', 0, 0.17, -0.119, 0.08, 0.96); }
        if (estilo === 'meioPreso') { tufo(0, 0.262, -0.05, 0.072, 0.066, 0.072); laco('#e6b8a2', 0, 0.222, -0.045, 0.05, Math.PI / 2 - 0.2); }
        if (estilo === 'rabo') {   // rabo de cavalo preso no alto
          mecha('rabo', [[0, 0.12, -0.17], [0, 0.15, -0.25], [0, 0.08, -0.315], [0, -0.06, -0.31], [0, -0.2, -0.27], [0, -0.27, -0.29]], k => k > 0.98 ? 0.004 : 0.034 + 0.034 * Math.sin(Math.min(1, k * 1.05) * Math.PI * 0.95), 20);
          laco('#e84a5f', 0, 0.138, -0.212, 0.042, 0.35);
        }
        if (estilo === 'espetado') for (let i = 0; i < 17; i++) {   // pontas espalhadas, cada uma saindo na direção da cabeça
          const y = 1 - i / 17 * 0.75, a = i * 2.39996 + 0.4, h = Math.sqrt(1 - y * y), d = new T3.Vector3(Math.sin(a) * h, y, Math.cos(a) * h);
          if (y < (d.z > 0 ? 0.62 : 0.25)) continue;   // nada na testa
          const p = malha(GEO.pico, corCabelo, cabeca); p.scale.set(0.066, 0.14, 0.066); p.position.set(d.x * 0.235, d.y * 0.24, d.z * 0.225);
          p.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.clone().add(new T3.Vector3(0, 0.7, 0.12)).normalize());
        }
        if (estilo === 'moicano') mecha('crista', Array.from({ length: 12 }, (_, i) => { const tt = 0.86 - i * 0.255; return [0, Math.cos(tt) * 0.222, Math.sin(tt) * 0.218]; }),   // crista da testa até a nuca
          k => (0.03 + 0.062 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + k * 0.92)), 0.6)) * (0.86 + 0.14 * Math.abs(Math.sin(k * Math.PI * 8))), 60).scale.x = 0.42;
      } else if (estilo === 'rabo') mecha('raboBaixo', [[0, -0.07, -0.17], [0, -0.1, -0.235], [0, -0.2, -0.25], [0, -0.32, -0.225]], k => k > 0.98 ? 0.004 : 0.03 + 0.024 * Math.sin(Math.min(1, k * 1.05) * Math.PI * 0.95), 14);
    }
    // v1.94: barba e bigode (o.barba: 'cheia' | 'bigode' | 'cavanhaque'), na cor do cabelo
    if (o.barba) {
      const corBarba = material(corDeTom(o.cabelo, 0.9), { rough: 0.75 });
      const pelo = (x, y, sx, sy, sz, rz = 0) => { const t = naPele(malha(GEO_P.esf, corBarba, cabeca, false), x, y, 0); t.scale.set(sx, sy, sz); t.rotation.z = rz; return t; };
      if (o.barba === 'cheia') malha(forma('barba', () => {   // de orelha a orelha, passando pelo queixo, com a boca livre
        const n = 34, m = 8, aneis = [];
        for (let i = 0; i <= n; i++) { const a = -1.5 + 3 * i / n, c = Math.abs(a), alto = entre([[0, 1.99], [0.22, 1.97], [0.42, 1.78], [0.75, 1.7], [1.15, 1.55], [1.5, 1.4]], a), baixo = entre([[0, 2.45], [0.8, 2.3], [1.2, 2.0], [1.5, 1.75]], a), an = [];
          const pt = (tt, v) => [Math.sin(tt) * Math.sin(a) * CR[0] * (1 + v), Math.cos(tt) * CR[1] * (1 + v), Math.sin(tt) * Math.cos(a) * CR[2] * (1 + v)];
          for (let j = 0; j <= m; j++) an.push(pt(alto + (baixo - alto) * j / m, 0.012 + 0.1 * Math.sin(Math.PI * Math.min(1, 0.06 + j / m)) * Math.min(1, (1.55 - c) * 3)));
          for (let j = m; j >= 0; j--) an.push(pt(alto + (baixo - alto) * j / m, -0.05));
          aneis.push(an); }
        return malhaAneis(aneis.reverse());
      }), corBarba, cabeca, false);
      if (o.barba === 'cheia' || o.barba === 'bigode') [-1, 1].forEach(s => pelo(s * 0.026, -0.064, 0.034, 0.012, 0.012, s * -0.22));
      if (o.barba === 'cavanhaque') { pelo(0, -0.142, 0.036, 0.034, 0.02); pelo(0, -0.112, 0.012, 0.014, 0.008); }
    }
    // acessórios
    let celular = null;
    // v2.24: fio = arame que passa pelos pontos dados (haste de óculos, arco de fone, corrente)
    const fio = (pts, r, mat, pai, n = 14, fechado = false) => malha(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts.map(p => new T3.Vector3(...p)), fechado), n, r, 6, fechado), mat, pai, false);
    const porOculos = lente => {   // aros na frente dos olhos, ponte sobre o nariz e hastes até a orelha
      const aro = material('#222', { metal: 0.6, rough: 0.25 }), xo = Math.abs(olhos[0].position.x), giro = 0.24;
      [-1, 1].forEach(s => {
        const a = malha(lente ? GEO_P.esf : GEO.aro, lente ? material('#141820', { rough: 0.1, metal: 0.4 }) : aro, cabeca, false);
        a.position.set(s * xo, 0.005, 0.2); a.rotation.y = s * giro; if (lente) a.scale.set(0.05, 0.04, 0.01); else a.scale.setScalar(0.92);
        const px = xo + 0.047 * Math.cos(giro), pz = 0.2 - 0.047 * Math.sin(giro);
        fio([[s * px, 0.014, pz], [s * (px + 0.045), 0.016, pz - 0.05], [s * 0.216, 0.014, 0.05], [s * 0.219, 0.012, 0.0], [s * 0.212, -0.004, -0.03]], 0.0055, aro, cabeca);
      });
      const vao = xo - 0.045 * Math.cos(giro);
      fio([[-vao, 0.01, 0.208], [0, 0.02, 0.215], [vao, 0.01, 0.208]], 0.0055, aro, cabeca, 6);
    };
    if (o.acessorio === 'oculos') {
      porOculos(false);
      cabeca.rotation.x = -0.1;   // nariz empinado
    }
    // arco de fone por cima do cabelo (o cabelo de cada estilo tem uma altura)
    const porArco = (mat, r) => {
      const alto = coberto || estilo === 'careca' || estilo === 'raspado' || estilo === 'moicano' ? 0.222 : 0.25, pts = [];
      for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; pts.push([Math.cos(a) * 0.236, 0.0 + Math.pow(Math.sin(a), 0.9) * alto, -0.01]); }
      return fio(pts, r, mat, cabeca, 26);
    };
    const porMic = mat => { fio([[0.232, -0.03, 0.02], [0.222, -0.085, 0.09], [0.165, -0.115, 0.155], [0.085, -0.112, 0.192]], 0.006, mat, cabeca); const m = malha(GEO_P.esf, mat, cabeca, false); m.scale.set(0.024, 0.017, 0.017); m.position.set(0.078, -0.112, 0.194); };
    const relogioPulso = () => {   // v2.23: pulseira redonda com mostrador (era uma moldura quadrada em volta da mão)
      const r = malha(GEO.cil, material('#2b2522', { rough: 0.5 }), bracos[0]); r.scale.set(0.054, 0.024, 0.054); r.position.y = -0.405;
      const cx = malha(GEO.cil, material('#d4af37', { metal: 0.9, rough: 0.2 }), bracos[0]); cx.scale.set(0.03, 0.018, 0.03); cx.rotation.z = Math.PI / 2; cx.position.set(-0.056, -0.405, 0);
      const mo = malha(GEO.cil, material('#fffaf0', { rough: 0.3 }), bracos[0]); mo.scale.set(0.022, 0.02, 0.022); mo.rotation.z = Math.PI / 2; mo.position.set(-0.058, -0.405, 0);
    };
    if (o.acessorio === 'relogio') relogioPulso();
    if (o.acessorio === 'cachecol') { const c = malha(new T3.TorusGeometry(0.085, 0.04, 10, 20), material('#b8323f', fosco), g); c.rotation.x = Math.PI / 2; c.position.y = 1.27; }
    if (o.acessorio === 'celular') {
      celular = malha(GEO.box, material('#111', { emis: 0x2266aa, emisI: 0.5, rough: 0.2 }), bracos[1]); celular.scale.set(0.065, 0.13, 0.014); celular.position.set(0, -0.52, 0.055);
      malha(forma('bone', PECAS_CABECA.bone), material('#d9578f', fosco), cabeca);
      const aba = malha(GEO_P.esf, material('#d9578f', fosco), cabeca); aba.scale.set(0.15, 0.014, 0.115); aba.position.set(0, 0.128, 0.2); aba.rotation.x = 0.02;
    }
    // v1.77: acessórios que o jogador escolhe (o.acess; o.extra é dos clientes)
    const extra = o.acess;
    if (extra === 'oculos' || extra === 'oculosSol') porOculos(extra === 'oculosSol');
    if (extra === 'fone') {   // fone de ouvido grande
      const pr = material('#2b2d42', { rough: 0.4 }), al = material('#e84a5f', { rough: 0.6 });
      porArco(pr, 0.015);
      [-1, 1].forEach(s => { const c = malha(GEO.cil, pr, cabeca); c.scale.set(0.065, 0.045, 0.065); c.rotation.z = Math.PI / 2; c.position.set(s * 0.228, -0.01, 0);
        const d = malha(GEO.cil, al, cabeca, false); d.scale.set(0.04, 0.008, 0.04); d.rotation.z = Math.PI / 2; d.position.set(s * 0.252, -0.01, 0); });
    }
    if (extra === 'brincos') [-1, 1].forEach(s => { const b = malha(GEO_P.esf, material('#d4af37', { metal: 0.9, rough: 0.2 }), cabeca, false); b.scale.setScalar(0.016); b.position.set(s * 0.21, -0.06, 0.01); });
    // v1.86: acessórios exclusivos da 💎 Loja
    if (extra === 'coroa') {
      const ouro = material('#f0c04a', { metal: 0.75, rough: 0.25, emis: 0x6b4a00, emisI: 0.6 });
      // v2.24: faixa com pontas, bolinhas e pedras, forro de veludo (parecia uma forma de bolo com pregos)
      const co = malha(forma('coroa', coroaGeo), ouro, cabeca); co.scale.set(0.185, 0.13, 0.182); co.position.set(0, 0.135, -0.01);
      const ve = malha(GEO.esfera, material('#a01f33', { rough: 0.95 }), cabeca); ve.scale.set(0.172, 0.1, 0.17); ve.position.set(0, 0.165, -0.01);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a), pd = ['#e84a5f', '#2ea8e6', '#2fb36d'][i % 3];
        const b = malha(GEO_P.esf, ouro, cabeca, false); b.scale.setScalar(0.017); b.position.set(sa * 0.205, 0.27, ca * 0.202 - 0.01);
        const j = malha(GEO_P.esf, material(pd, { rough: 0.15 }), cabeca, false); j.scale.set(0.019, 0.023, 0.012); j.position.set(sa * 0.19, 0.17, ca * 0.187 - 0.01); j.rotation.y = a; }
    }
    if (extra === 'cartola') {
      const pr = material('#1f2230', { rough: 0.45 });
      const aba = malha(GEO.cil, pr, cabeca); aba.scale.set(0.27, 0.018, 0.27); aba.position.set(0, 0.165, -0.01);
      const copa = malha(GEO.cil, pr, cabeca); copa.scale.set(0.178, 0.27, 0.178); copa.position.set(0, 0.305, -0.01);
      const fita = malha(GEO.cil, material('#b8323f', fosco), cabeca, false); fita.scale.set(0.182, 0.045, 0.182); fita.position.set(0, 0.2, -0.01);
    }
    if (extra === 'colarOuro') {
      const gr = { metal: 0.8, rough: 0.25, emis: 0x6b4a00, emisI: 0.45 }, pts = [], desce = tipoRoupa === 'terno' ? 0.02 : 0.013;   // corrente deitada no peito e nos ombros
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, y = 1.232 - 0.075 * Math.pow(0.5 + 0.5 * Math.cos(a), 1.6), r = raioTronco(y - TRONCO_Y) + desce; pts.push([Math.sin(a) * r * corpo, y, Math.cos(a) * r * prof]); }
      fio(pts, 0.01, material('#e3b23c', gr), g, 48, true);
      const m = malha(GEO.cil, material('#f2c14e', gr), g, false); m.scale.set(0.03, 0.012, 0.03); m.rotation.x = Math.PI / 2 - 0.12; m.position.set(0, 1.128, peito(1.128, desce));
    }
    // v1.87: exclusivos com cara de trabalho
    if (extra === 'headset') {   // headset de call: arco fino, uma concha e o microfone na frente da boca
      const pr = material('#30343f', { rough: 0.35 }), dz = material('#e3b23c', { metal: 0.8, rough: 0.25 });
      porArco(pr, 0.011);
      [-1, 1].forEach(s => { const c = malha(GEO.cil, pr, cabeca); c.scale.set(0.055, 0.035, 0.055); c.rotation.z = Math.PI / 2; c.position.set(s * 0.222, -0.02, 0);
        const a = malha(GEO.cil, dz, cabeca, false); a.scale.set(0.035, 0.008, 0.035); a.rotation.z = Math.PI / 2; a.position.set(s * 0.242, -0.02, 0); });
      porMic(pr);
    }
    if (extra === 'cracha') {   // crachá dourado preso no peito
      tira([[0.165, 0.32, 0.78], [0.095, 0.32, 0.78]], material('#e3b23c', { metal: 0.75, rough: 0.25, emis: 0x6b4a00, emisI: 0.5 }), 0.015, 8);
      tira([[0.147, 0.4, 0.7], [0.135, 0.4, 0.7]], material('#fff6dc', { rough: 0.6 }), 0.019, 6);
      tira([[0.122, 0.4, 0.62], [0.112, 0.4, 0.62]], material('#fff6dc', { rough: 0.6 }), 0.019, 6);
    }
    if (extra === 'relogio') relogioPulso();
    if (extra === 'cachecol') { const c = malha(new T3.TorusGeometry(0.085, 0.04, 10, 20), material(o.calca || '#b8323f', fosco), g); c.rotation.x = Math.PI / 2; c.position.y = 1.27; }
    // v1.49: peças de uniforme de cada ramo
    if (o.toalha) {   // toalha no ombro (academia)
      const tw = material(o.toalha, fosco);
      tira([[0.03, -0.95, -0.4], [0.25, -1.0, -0.42], [0.3, -1.45, -0.5]], tw, 0.013);   // v2.19: cai na frente, dobra no ombro e desce nas costas
      tira([[0.08, -Math.PI + 0.4, -Math.PI + 0.95], [0.25, -Math.PI + 0.42, -Math.PI + 1.0], [0.3, -Math.PI + 0.5, -Math.PI + 1.75]].map(([y, a, b]) => [y, a, b]), tw, 0.013);
    }
    if (o.touca) {   // touca de cozinha (marmitas)
      malha(forma('touca', PECAS_CABECA.touca), material(o.touca, fosco), cabeca);
    }
    if (o.bone || o.acess === 'bone') {   // boné com aba
      const cb = material(o.bone || o.calca || '#2b2d42', fosco);
      malha(forma('bone', PECAS_CABECA.bone), cb, cabeca);
      const ab = malha(GEO_P.esf, cb, cabeca); ab.scale.set(0.15, 0.014, 0.115); ab.position.set(0, 0.128, 0.2); ab.rotation.x = 0.02;
      const bt = malha(GEO_P.esf, cb, cabeca, false); bt.scale.set(0.022, 0.012, 0.022); bt.position.set(0, 0.245, 0);
    }
    if (o.oculosProtecao) {   // óculos de proteção (assistência)
      const lente = material('#ffd166', { opac: 0.55, depthWrite: false, rough: 0.2 });
      const tira2 = material('#2b2f36', fosco);   // v2.24: duas lentes curvas e elástico em volta da cabeça
      [-1, 1].forEach(s => {
        const l = naPele(malha(GEO_P.esf, lente, cabeca, false), s * 0.068, 0.006, 0.006); l.scale.set(0.066, 0.052, 0.02);
        fio([[s * 0.122, 0.012, 0.172], [s * 0.19, 0.014, 0.105], [s * 0.218, 0.014, 0.02], [s * 0.2, 0.02, -0.09]], 0.009, tira2, cabeca);
      });
      fio([[-0.022, 0.012, 0.212], [0, 0.018, 0.214], [0.022, 0.012, 0.212]], 0.009, tira2, cabeca, 4);
    }
    // v2.20: casacos dos clientes. Seguem a curva do tronco (tiraCorpo) e ficam abertos na frente, mostrando a camisa
    let barraCasaco = null;
    if (casacoMat) {
      const PI2 = Math.PI * 2, corCas = o.corCasaco || '#5b4a3a', escCas = material(corDe(corCas, 0.8), fosco), cl = material(corDe(corCas, 1.25), fosco);
      if (o.casaco === 'puffer') {
        const pf = malha(GEO_P.puffer, casacoMat, g); pf.scale.set(corpo, 1, prof * 1.02); pf.position.y = TRONCO_Y;
        const ziper = malha(geoArredondada(0.014, 0.42, 0.014, 0.005), escCas, g, false); ziper.position.set(0, 0.93, 0.203 * prof);
        const golaP = malha(new T3.TorusGeometry(0.078, 0.034, 10, 20), casacoMat, g); golaP.rotation.x = Math.PI / 2; golaP.scale.set(1, 0.95, 1); golaP.position.y = 1.262;
      } else {
        const ab = o.casaco === 'sobretudo' ? 0.3 : 0.42;
        tira([[o.casaco === 'jeans' ? -0.19 : -0.25, ab, PI2 - ab], [0.3, ab * 1.25, PI2 - ab * 1.25]], casacoMat, 0.012, 22);
        if (o.casaco === 'sobretudo') {
          barraCasaco = malha(GEO_P.abaLonga, casacoMat, g); barraCasaco.scale.set(corpo, 1, prof * 1.18); barraCasaco.position.y = 0.76;
          [-1, 1].forEach(s => tira(lado(s, [[0.295, 0.34, 0.85], [0.16, 0.3, 0.72], [0.02, 0.3, 0.36]]), escCas, 0.018));
          tira([[-0.15, ab, PI2 - ab], [-0.115, ab, PI2 - ab]], escCas, 0.018, 22);   // cinto do casaco
        }
        if (o.casaco === 'cardigan') {
          const aba = malha(GEO_P.paleto, casacoMat, g); aba.scale.set(corpo, 1, prof * 1.06); aba.position.y = TRONCO_Y;
          [-1, 1].forEach(s => tira(lado(s, [[-0.25, 0.4, 0.54], [0.15, 0.4, 0.54], [0.3, 0.5, 0.75]]), cl, 0.017, 2));
        }
        if (o.casaco === 'jeans') {
          tira([[-0.2, ab, PI2 - ab], [-0.16, ab, PI2 - ab]], escCas, 0.017, 22);
          [-1, 1].forEach(s => { tira(lado(s, [[0.295, 0.5, 1.05], [0.235, 0.5, 0.9]]), escCas, 0.02); tira(lado(s, [[0.05, 0.6, 0.95], [0.13, 0.6, 0.95]]), cl, 0.016); });
        }
      }
    }
    let bengala = null;
    if (o.bengala) {   // bengala de quem já tem mais idade (grupo à parte: some quando a pessoa senta)
      const mad = material('#6b4226', { rough: 0.5 }), mb = bengala = new T3.Group(); bracos[1].add(bengala);
      const h = malha(GEO.cil, mad, mb); h.scale.set(0.013, 0.66, 0.013); h.position.set(0, -0.82, 0.05);
      const c = malha(geoArredondada(0.028, 0.026, 0.13, 0.01), mad, mb); c.position.set(0, -0.49, 0.04);
    }
    // v2.18: peça de cada função, para reconhecer o ramo de longe
    const kit = o.kit, fk = (c, x = {}) => material(c, { ...fosco, ...x });
    if (kit === 'chef') {   // dólmã: duas fileiras de botões
      [-1, 1].forEach(s => [1.12, 1.04, 0.96].forEach(y => { const b = malha(GEO_P.esf, fk('#d8d2c6'), g, false); b.scale.setScalar(0.013); b.position.set(s * 0.05 * corpo, y, frente * (y > 1 ? 1 : 0.95) + 0.006); }));
    }
    if (kit === 'treino') {   // apito no cordão e munhequeira
      const cord = fk('#ff6b35');
      [-1, 1].forEach(s => tira(lado(s, [[0.3, 0.6, 0.72], [0.1, 0, 0.07]]), cord, 0.008, 2));
      const ap = malha(geoArredondada(0.05, 0.03, 0.03, 0.01), material('#c9ced6', { metal: 0.6, rough: 0.3 }), g, false); ap.position.set(0, 1.03, peito(1.03, 0.018));
      [0, 1].forEach(i => { const m = malha(GEO.cil, fk(i ? '#ff6b35' : '#1f2937'), bracos[i]); m.scale.set(0.047, 0.04, 0.047); m.position.y = -0.4; });
    }
    if (kit === 'solar') {   // capacete e colete refletivo
      const amarelo = fk('#ffc83d', { rough: 0.45 });
      const cp = malha(GEO_P.cabelo, amarelo, cabeca); cp.rotation.x = -0.3; cp.position.set(0, 0.085, -0.015); cp.scale.set(1.1, 0.95, 1.1);
      const ab = malha(GEO.cil, amarelo, cabeca); ab.scale.set(0.25, 0.012, 0.25); ab.rotation.x = -0.3; ab.position.set(0, 0.125, 0.02);
      const crista = malha(geoArredondada(0.04, 0.05, 0.28, 0.015), amarelo, cabeca); crista.rotation.x = -0.3; crista.position.set(0, 0.26, -0.03);
      const colete = malha(GEO_P.tronco, fk('#ff8c1a'), g); colete.scale.set(corpo * 1.05, 1, prof * 1.05); colete.position.y = TRONCO_Y;
      const faixa = material('#e9eef2', { rough: 0.25, metal: 0.3 });
      [-0.12, 0].forEach(y => tira([[y - 0.013, 0, Math.PI * 2], [y + 0.013, 0, Math.PI * 2]], faixa, 0.013, 24));
      [0.45, Math.PI - 0.62].forEach(f => [-1, 1].forEach(s => tira(lado(s, [[0.01, f, f + 0.17], [0.27, f, f + 0.17]]), faixa, 0.013, 2)));   // suspensórios refletivos, frente e costas
    }
    if (kit === 'tecnico') {   // cinto de ferramentas com chave de fenda
      const bolsa = malha(geoArredondada(0.1, 0.11, 0.06, 0.015), fk('#5a4632'), g); bolsa.position.set(0.12 * corpo, 0.7, 0.12 * prof); bolsa.rotation.y = 0.6;
      const cabo = malha(GEO.cil, fk('#e63946'), g, false); cabo.scale.set(0.012, 0.045, 0.012); cabo.position.set(0.13 * corpo, 0.78, 0.13 * prof);
    }
    if (kit === 'barbeiro') {   // pente no bolso do peito
      const pe = malha(geoArredondada(0.026, 0.075, 0.01, 0.004), fk('#1f1d22', { rough: 0.3 }), g, false); pe.position.set(-0.07 * corpo, 1.115, peito(1.115, -0.002)); pe.rotation.y = -0.35;
    }
    if (kit === 'barista') {   // pano listrado pendurado na cintura
      const pp = saiaAv || g, dy = saiaAv ? 0.77 : 0, dz = saiaAv ? 0.1 : 0;
      const pano = malha(geoArredondada(0.07, 0.16, 0.012, 0.006), fk('#f7f4ee'), pp); pano.position.set(-0.13 * corpo, 0.66 - dy, 0.135 * prof - dz); pano.rotation.y = -0.6;
      const lista = malha(GEO.box, fk('#c0392b'), pp, false); lista.scale.set(0.072, 0.014, 0.014); lista.position.set(-0.13 * corpo, 0.7 - dy, 0.137 * prof - dz); lista.rotation.y = -0.6;
    }
    if (kit === 'cracha') {   // crachá no cordão
      const cord = fk(o.corCordao || '#2b6cb0');
      [-1, 1].forEach(s => tira(lado(s, [[0.3, 0.6, 0.74], [0.1, 0, 0.09]]), cord, 0.008, 2));
      const cartao = malha(geoArredondada(0.075, 0.1, 0.012, 0.008), fk('#ffffff'), g, false); cartao.position.set(0, 1.0, frente + 0.008);
      const faixa = malha(GEO.box, cord, g, false); faixa.scale.set(0.076, 0.03, 0.013); faixa.position.set(0, 1.035, frente + 0.01);
    }
    // v1.50: o que o cliente traz, de acordo com o ramo
    if (o.item) {
      const mao = bracos[o.acessorio === 'celular' ? 0 : 1], it = o.item, f = fosco;
      if (it === 'copo') {   // copo de café para viagem
        const c = malha(GEO.cil, material('#f7f4ee', f), mao); c.scale.set(0.055, 0.14, 0.055); c.position.set(0, -0.52, 0.07);
        const l = malha(GEO.cil, material('#b07a4f', f), mao); l.scale.set(0.058, 0.055, 0.058); l.position.set(0, -0.52, 0.07);
        const tp = malha(GEO.cil, material('#4a3226', f), mao); tp.scale.set(0.06, 0.025, 0.06); tp.position.set(0, -0.44, 0.07);
      }
      if (it === 'garrafa') {   // garrafinha de água
        const c = malha(GEO.cil, material('#2ea8e6', { rough: 0.35 }), mao); c.scale.set(0.045, 0.2, 0.045); c.position.set(0, -0.54, 0.06);
        const tp = malha(GEO.cil, material('#f7f4ee', f), mao); tp.scale.set(0.034, 0.04, 0.034); tp.position.set(0, -0.42, 0.06);
      }
      if (it === 'celular') { const c = malha(geoArredondada(0.09, 0.17, 0.02), material('#1d1f24', { rough: 0.3 }), mao); c.position.set(0, -0.5, 0.055); }
      if (it === 'notebook') {   // notebook fechado na mão
        // v2.23: pendurado pela borda, como uma pasta, com capa escura e etiqueta (parecia uma bandeja)
        const nb = malha(geoArredondada(0.04, 0.23, 0.32), material('#4a5468', { rough: 0.6 }), mao); nb.position.set(0, -0.605, 0);
        const zi = malha(GEO.box, material('#c9ced6', { rough: 0.4 }), mao); zi.scale.set(0.044, 0.01, 0.27); zi.position.set(0, -0.53, 0);
        const lg = malha(GEO.cil, material('#ff9f1c', { rough: 0.5 }), mao); lg.scale.set(0.028, 0.046, 0.028); lg.rotation.z = Math.PI / 2; lg.position.set(0, -0.63, 0);
      }
      if (it === 'pasta') {   // pasta executiva
        const couro = material('#5a3a22', { rough: 0.5 }), esc = material('#3f2715', { rough: 0.55 }), met = material('#d4af37', { metal: 0.7, rough: 0.3 });   // v2.57: aba, fechos e alça de verdade
        const p = malha(geoArredondada(0.08, 0.21, 0.32, 0.02), couro, mao); p.position.set(0, -0.665, 0);
        const aba = malha(geoArredondada(0.088, 0.1, 0.324, 0.02), esc, mao); aba.position.set(0, -0.606, 0);
        fio([[0, -0.558, -0.062], [0, -0.52, -0.052], [0, -0.505, 0], [0, -0.52, 0.052], [0, -0.558, 0.062]], 0.011, esc, mao, 12);
        [-0.085, 0.085].forEach(z => [-1, 1].forEach(s => { const f1 = malha(GEO.box, met, mao, false); f1.scale.set(0.008, 0.036, 0.024); f1.position.set(s * 0.045, -0.652, z); }));
      }
      if (it === 'toalha') { const tw = malha(geoArredondada(0.1, 0.22, 0.03), material('#f7f4ee', f), mao); tw.position.set(0, -0.56, 0.03); }
      if (it === 'cesto') {   // cesto de roupa na frente do corpo
        const c = malha(geoArredondada(0.34, 0.15, 0.24), material('#e2c99a', f), g); c.position.set(0, 0.8, frente + 0.12);
        [['#e84a5f', -0.08], ['#2ea8e6', 0.04], ['#ffd166', 0.1]].forEach(([cor, x]) => { const r = malha(GEO_P.esf, material(cor, f), g); r.scale.set(0.08, 0.045, 0.08); r.position.set(x, 0.88, frente + 0.12); });
      }
      if (it === 'violao') {   // capa de violão nas costas
        const cor = material('#2b2f36', f), costas = -(0.17 * prof + 0.06);
        const b1 = malha(GEO_P.esf, cor, g); b1.scale.set(0.15, 0.17, 0.06); b1.position.set(0.04, 0.78, costas);
        const b2 = malha(GEO_P.esf, cor, g); b2.scale.set(0.11, 0.12, 0.055); b2.position.set(0.02, 1.0, costas);
        const br = malha(geoArredondada(0.05, 0.42, 0.04), cor, g); br.position.set(-0.02, 1.3, costas); br.rotation.z = 0.12;
      }
      if (it === 'cachorro') {   // cachorrinho na coleira, ao lado
        const pelo = material(o.corItem || '#c98a4f', { rough: 0.8 }), esc = material('#2b2522', { rough: 0.6 });
        const cx = 0.4, cz = 0.22, ec = 1.6, dg = new T3.Group(); dg.position.set(cx, 0, cz); dg.scale.setScalar(ec); g.add(dg);
        const corpoC = malha(GEO_P.esf, pelo, dg); corpoC.scale.set(0.09, 0.085, 0.16); corpoC.position.y = 0.2;
        const cab = malha(GEO_P.esf, pelo, dg); cab.scale.set(0.085, 0.08, 0.085); cab.position.set(0, 0.3, 0.15);
        const foc = malha(GEO_P.esf, pelo, dg); foc.scale.set(0.045, 0.04, 0.05); foc.position.set(0, 0.28, 0.23);
        const nar = malha(GEO_P.esf, esc, dg); nar.scale.setScalar(0.018); nar.position.set(0, 0.295, 0.275);
        [-1, 1].forEach(s => {
          const or = malha(GEO_P.esf, esc, dg); or.scale.set(0.03, 0.06, 0.02); or.position.set(s * 0.065, 0.3, 0.13); or.rotation.z = s * 0.4;
          const ol = malha(GEO_P.esf, esc, dg, false); ol.scale.setScalar(0.013); ol.position.set(s * 0.035, 0.32, 0.225);
          [-0.09, 0.09].forEach(z => { const p = malha(GEO.cil, pelo, dg); p.scale.set(0.025, 0.14, 0.025); p.position.set(s * 0.05, 0.07, z); });
        });
        const rabo = malha(GEO_P.esf, pelo, dg); rabo.scale.set(0.02, 0.02, 0.07); rabo.position.set(0, 0.27, -0.17); rabo.rotation.x = -0.7;
        const col = malha(GEO.cil, material('#e84a5f', f), dg); col.scale.set(0.06, 0.02, 0.06); col.position.set(0, 0.25, 0.11); col.rotation.x = 0.5;
        // guia: da mão até a coleira
        const a = new T3.Vector3(0.21 * corpo + 0.03, OMBRO - 0.47, 0.02), b = new T3.Vector3(cx, 0.25 * ec, cz + 0.11 * ec);
        const gui = malha(GEO.cil, material('#e84a5f', f), g); const d = b.clone().sub(a);
        gui.scale.set(0.006, d.length(), 0.006); gui.position.copy(a).add(b).multiplyScalar(0.5);
        gui.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize());
      }
    }
    // detalhes de variedade dos clientes comuns
    if (o.extra) {
      const cor = material(o.corExtra || '#2c3e50', fosco), costas = -(0.17 * prof + 0.05);
      if (o.extra === 'mochila') {
        const mo = malha(geoArredondada(0.24 * corpo, 0.3, 0.12), cor, g); mo.position.set(0, 0.98, costas);
        const bolso = malha(geoArredondada(0.16 * corpo, 0.11, 0.05), cor, g); bolso.position.set(0, 0.89, costas - 0.07);
        [-1, 1].forEach(s => tira(lado(s, [[-0.08, 0.62, 0.8], [0.2, 0.56, 0.74], [0.3, 0.8, 1.15]]), cor, o.casaco === 'puffer' ? 0.036 : 0.024, 2));
      }
      if (o.extra === 'bolsa') {
        const bo = malha(geoArredondada(0.07, 0.15, 0.19), cor, g); bo.position.set(0.2 * corpo + 0.05, 0.79, 0);
        // v2.20: alça transversal que dá a volta no corpo (antes passava por dentro do peito)
        const fa = o.casaco === 'puffer' ? 0.036 : 0.024, P1 = Math.PI;
        tira([[-0.12, 1.2, 1.36], [0.1, 0.3, 0.46], [0.29, -0.7, -0.5]], cor, fa, 2);
        tira([[-0.12, P1 - 1.36, P1 - 1.2], [0.1, P1 - 0.46, P1 - 0.3], [0.29, P1 + 0.5, P1 + 0.7]], cor, fa, 2);
      }
      if (o.extra === 'sacola') {
        const pp = material('#f5efe4', fosco), sa = malha(geoArredondada(0.09, 0.2, 0.17, 0.008), pp, bracos[0]); sa.position.set(0, -0.69, 0);   // v2.57: sacola de papel com alças, faixa e etiqueta
        const fx = malha(GEO.box, cor, bracos[0], false); fx.scale.set(0.092, 0.05, 0.172); fx.position.set(0, -0.735, 0);
        const boca = malha(GEO.box, material('#cfc4b0', fosco), bracos[0], false); boca.scale.set(0.07, 0.004, 0.15); boca.position.set(0, -0.589, 0);
        [-0.03, 0.03].forEach(x => fio([[x, -0.592, -0.05], [x * 0.7, -0.535, -0.034], [x * 0.4, -0.508, 0], [x * 0.7, -0.535, 0.034], [x, -0.592, 0.05]], 0.0055, cor, bracos[0], 12));
        [-1, 1].forEach(s => { const e = malha(GEO.cil, cor, bracos[0], false); e.scale.set(0.024, 0.004, 0.024); e.rotation.z = Math.PI / 2; e.position.set(s * 0.046, -0.655, 0); });
      }
      if (o.extra === 'chapeu') {
        const aba = malha(GEO.cil, cor, cabeca); aba.scale.set(0.3, 0.012, 0.3); aba.position.y = 0.15;
        const copa = malha(GEO.cil, cor, cabeca); copa.scale.set(0.18, 0.13, 0.18); copa.position.y = 0.22;
        const fita = malha(GEO.cil, material('#1d1a18', fosco), cabeca); fita.scale.set(0.183, 0.03, 0.183); fita.position.y = 0.17;
      }
      if (o.extra === 'oculosSol') {
        porOculos(true);
      }
      if (o.extra === 'fones') {
        porArco(cor, 0.018);
        [-1, 1].forEach(s => { const c = malha(GEO_P.esf, cor, cabeca); c.scale.set(0.035, 0.066, 0.066); c.position.set(s * 0.236, -0.005, 0); });
        porMic(cor);
      }
    }
    // junta as peças fixas: cada perna, cada braço e a cabeça viram poucas malhas
    pernas.forEach(p => fundir(p)); bracos.forEach(b => fundir(b));
    const joelhos = pernas.map(p => dobrarMembro(p, -0.33, 0.075)), cotovelos = bracos.map(b => dobrarMembro(b, -0.25, 0.06));   // v2.22
    // mão ocupada com algo que pende (sacola, pasta, bengala...): o cotovelo quase não dobra, para a peça não tombar
    const pesada = [o.extra === 'sacola', !!(o.bengala || ['pasta', 'notebook', 'toalha', 'cachorro'].includes(o.item))];
    if (o.acessorio === 'celular') { pesada[0] = pesada[0] || pesada[1]; pesada[1] = false; }
    fundir(cabeca, new Set([bocaFeliz, bocaTriste, bocaReta, bocaO, ...sobrancelhas, ...olheiras, ...bochechas]));
    // v2.19: o que se veste no tronco acompanha o balanço dele (antes o tronco subia a cada passo e entrava na roupa)
    const pecas = new T3.Group();
    g.children.filter(c => c.isMesh && !c.userData.anima && c.position.y > 0.6 && ![tronco, quadril, cinto, saia, barraCasaco].includes(c))
      .forEach(c => { c.position.y -= TRONCO_Y; pecas.add(c); });
    if (pecas.children.length) {
      pecas.updateMatrix = function () { this.position.copy(tronco.position); this.quaternion.copy(tronco.quaternion); T3.Object3D.prototype.updateMatrix.call(this); };
      g.add(pecas); fundir(pecas);
    }
    if (saiaAv) fundir(saiaAv);
    fundir(g, new Set([tronco, saia, barraCasaco]));
    contornar(g);
    // tudo num subgrupo, para poder "abaixar" o corpo ao sentar
    contornarLuz(g, 0.55, 3);   // v1.95: contorno de luz no personagem
    const ajuste = new T3.Group(), porte = new T3.Group();
    porte.scale.setScalar(o.altura || 1);   // v1.94: gente mais alta e mais baixa
    [...g.children].forEach(c => porte.add(c));
    ajuste.add(porte); g.add(ajuste);
    // sombra de contato nos pés
    const sombraPes = sombraContato(0, 0, 0.6, 0.5, 0.5);
    g.add(sombraPes);
    // v1.35 (desempenho): só o tronco e a cabeça projetam sombra; braços, pernas e detalhes ficam com a sombra
    // de contato nos pés. Com a sala lotada, nem isso (ver ajustarSombrasMultidao).
    const projetam = [];
    g.traverse(c => { if (c.isMesh && c.castShadow) { c.castShadow = false; if (c === tronco || c.parent === cabeca) projetam.push(c); } });
    projetam.forEach(c => { c.castShadow = !multidao; });
    g.userData.projetam = projetam;
    // v2.20: quem está com pressa anda inclinado para a frente; quem tem mais idade, um pouco curvado
    const inclina = o.acessorio === 'relogio' ? 0.13 : o.idoso ? 0.07 : 0;
    const emPe = () => { if (saiaAv) saiaAv.rotation.x = 0; if (saia) { saia.scale.set(saia.userData.larg[0], 1, saia.userData.larg[1]); colo.visible = false; } if (bengala) bengala.visible = true; if (barraCasaco) barraCasaco.scale.y = 1; ajuste.rotation.x = 0; ajuste.position.set(0, 0, 0); sombraPes.visible = true; bracos.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * 0.08; b.rotation.y = 0; }); tronco.rotation.x = 0; joelhos.forEach(j => { j.x = 0; }); cotovelos.forEach((c, i) => { c.x = pesada[i] ? -0.05 : -0.16; }); };
    // v2.22: põe um braço na pose: ombro para a frente, abertura para dentro e cotovelo
    // v2.23: 'giro' torce o braço no próprio eixo, para o antebraço passar na frente do peito (braços cruzados)
    const braco = (i, ombro, dentro, cotovelo, giro = 0) => { bracos[i].rotation.set(ombro, (i ? -1 : 1) * giro, (i ? -1 : 1) * dentro); cotovelos[i].x = cotovelo; };
    // gestos das mãos ocupadas parado ou andando (celular erguido, mão no queixo, cesto no colo)
    const maos = () => {
      if (o.item === 'cesto') { braco(0, -0.35, 0.02, -1.05); braco(1, -0.35, 0.02, -1.05); }
      if (o.acessorio === 'celular') braco(1, -0.95, 0.12, -0.55);
    };
    const subir = d => { tronco.position.y = TRONCO_Y + d; cabeca.position.y = CABECA_Y + d; };   // v2.60: pescoço e gola vão no grupo que acompanha o tronco

    const m = {
      g, pernas, bracos, joelhos, cotovelos, cabeca, tronco, celular, acessorio: o.acessorio, humorAtual: null,
      // v1.92: humores — feliz, neutro, focado (trabalhando), cansado, bravo, surpreso/comemorando
      humor(h) {
        if (h === m.humorAtual) return;
        m.humorAtual = h;
        const o2 = h === 'surpreso' || h === 'comemorando';
        bocaFeliz.visible = h === 'feliz'; bocaTriste.visible = h === 'bravo' || h === 'cansado'; bocaO.visible = o2;
        bocaFeliz.scale.set(0.74, 0.74, 0.65);   // v1.92: sorriso maior, para ler de longe
        bocaReta.visible = !bocaFeliz.visible && !bocaTriste.visible && !o2;
        sobrancelhas.forEach((b, i) => {
          b.rotation.z = (i ? 1 : -1) * (h === 'bravo' ? 0.45 : h === 'cansado' ? -0.5 : h === 'focado' ? -0.06 : o2 ? -0.32 : h === 'feliz' ? -0.3 : -0.24);   // v2.49: a curva do rosto inclina a sobrancelha para dentro; sem compensar, o neutro parecia bravo
          b.position.y = b.userData.y0 + (o2 ? 0.018 : h === 'feliz' ? 0.006 : h === 'focado' || h === 'bravo' ? -0.008 : 0);
        });
        olheiras.forEach(b => { b.visible = h === 'cansado'; });
        bochechas.forEach(b => {
          b.visible = h === 'feliz' || o2 || h === 'bravo' || o.acessorio === 'bochechas';
          b.scale.x = h === 'feliz' || o2 ? 0.042 : 0.032;
          b.material = h === 'bravo' ? (m.matBravo || (m.matBravo = material('#e0463f', { opac: 0.45, depthWrite: false }))) : corado;
        });
      },
      andar(fase) {
        emPe();
        const a = Math.sin(fase) * 0.42, pulo = Math.abs(Math.cos(fase));
        pernas[0].rotation.x = a; pernas[1].rotation.x = -a;
        if (saiaAv) saiaAv.rotation.x = -Math.abs(a) * 0.65;
        if (inclina) ajuste.rotation.x = inclina;
        // v2.22: a perna que vem para a frente dobra o joelho e o cotovelo acompanha o balanço do braço
        const vem = Math.cos(fase);
        joelhos[0].x = 0.06 + Math.max(0, -vem) * 0.95; joelhos[1].x = 0.06 + Math.max(0, vem) * 0.95;
        bracos[0].rotation.x = -a * 0.8; bracos[1].rotation.x = a * 0.8;
        cotovelos.forEach((c, i) => { c.x = pesada[i] ? -0.06 : -(o.acessorio === 'relogio' ? 0.75 : 0.34) - Math.max(0, i ? -a : a) * 0.9; });
        maos();
        subir(pulo * 0.045);                                     // v1.92: pulinho a cada passo
        ajuste.scale.set(1 + (1 - pulo) * 0.025, 1 - (1 - pulo) * 0.03, 1);   // achata um tiquinho ao pisar
        tronco.rotation.y = Math.sin(fase) * 0.08;
        cabeca.rotation.z = Math.sin(fase) * 0.05; cabeca.rotation.x = -0.04 + pulo * 0.04;
      },
      // v1.92: digitando — braços para a frente com as mãos batendo de leve, cabeça um pouco baixa olhando a tela
      digitar(tt, seed) {
        const k = tt * 9 + seed * 2;
        [0, 1].forEach(i => braco(i, -0.3, 0.12, -1.12 + Math.max(0, Math.sin(k + i * 2.1)) ** 3 * 0.16));
        cabeca.rotation.x = 0.13; cabeca.rotation.y = Math.sin(tt * 0.35 + seed) * 0.12;
        tronco.rotation.x = 0.05;
        if ((tt * 0.23 + seed) % 6 < 0.35) cabeca.rotation.y += 0.35;   // de vez em quando olha para o lado
      },
      // v2.36: sentado à mesa, os braços sobem até o tampo (em pé o teclado fica na altura da cintura)
      alcancarMesa(k = 0.42) { bracos.forEach(b => { b.rotation.x -= k; }); cotovelos.forEach(c => { c.x += k * 0.55; }); },
      // v2.22: gesto de cada função no posto (antes todo mundo "digitava")
      trabalhar(tt, seed, oficio) {
        if (oficio === 'digitar') return m.digitar(tt, seed);
        const k = tt * 2.2 + seed * 2, s = Math.sin(k), c = Math.cos(k);
        cabeca.rotation.x = 0.13; cabeca.rotation.y = Math.sin(tt * 0.35 + seed) * 0.1; tronco.rotation.x = 0.05;
        if (oficio === 'cafe') { const p = Math.max(0, s) ** 2; braco(0, -0.22, 0.16, -1.15); braco(1, -0.55 + p * 0.4, 0.14, -0.85 - p * 0.4); }           // segura a xícara e puxa a alavanca
        else if (oficio === 'panela') { braco(0, -0.15, 0.1, -1.1); braco(1, -0.42 + s * 0.13, 0.16 + c * 0.15, -0.9); }                                     // mexe em círculos
        else if (oficio === 'cabelo') { const x = Math.max(0, Math.sin(tt * 9 + seed)) * (s > -0.3 ? 0.12 : 0); braco(0, -0.75, 0.2, -1.15); braco(1, -0.8 + c * 0.1, 0.16, -1.05 - x); cabeca.rotation.z = s * 0.08; }   // pente numa mão, tesoura na outra
        else if (oficio === 'ferramenta') { tronco.rotation.x = 0.12; cabeca.rotation.x = 0.2; braco(0, -0.3, 0.2, -1.05); braco(1, -0.36, 0.18 + Math.sin(tt * 7 + seed) * 0.05 * (s > 0 ? 1 : 0), -0.95 + Math.sin(tt * 7 + seed) * 0.07 * (s > 0 ? 1 : 0)); }   // gira a chave
        else if (oficio === 'dobrar') { const ab = Math.max(0, s) * 0.42; braco(0, -0.34, 0.2 - ab, -1.0 - ab * 0.4); braco(1, -0.34, 0.2 - ab, -1.0 - ab * 0.4); }              // abre e fecha a roupa
        else if (oficio === 'escovar') { braco(0, -0.25, 0.14, -1.0); braco(1, -0.4 + s * 0.3, 0.1, -0.85 - s * 0.3); }                                     // escovadas de vai e vem
        else if (oficio === 'treinar') {   // palmas para animar o aluno e, de vez em quando, aponta para a frente
          cabeca.rotation.x = 0; tronco.rotation.x = 0;
          if (Math.sin(tt * 0.6 + seed) > 0.55) { braco(0, 0, -0.08, -0.16); braco(1, -1.4, 0.05, -0.1 + s * 0.05); }
          else { const p = 0.12 + Math.abs(Math.sin(tt * 5 + seed)) * 0.2; braco(0, -0.4, p, -1.3); braco(1, -0.4, p, -1.3); }
        }
        else return m.digitar(tt, seed);
      },
      // v2.22: jeitos de esperar no balcão e de sair (clientes)
      esperar(tt, seed) {
        m.parado(tt, seed);
        if (o.acessorio === 'relogio') {   // apressado: bate o pé e olha o relógio
          const bate = Math.max(0, Math.sin(tt * 9 + seed));
          pernas[1].rotation.x = -0.16 * bate; joelhos[1].x = 0.3 * bate;
          if ((tt * 0.5 + seed) % 1 < 0.6) { braco(0, -0.7, 0, -1.5, 0.75); cabeca.rotation.x = 0.24; cabeca.rotation.y = -0.1; }
        } else if (o.acessorio === 'oculos') {   // exigente: braços cruzados, olhando em volta
          braco(0, -0.42, -0.02, -1.6, 1.15); braco(1, -0.62, -0.02, -1.6, 1.1); cabeca.rotation.y = Math.sin(tt * 1.1 + seed) * 0.42;
        }
      },
      despedir(k, humor) {   // por cima da caminhada: contente acena, bravo sai pisando duro (k de 0 a 1)
        const s = Math.min(1, Math.sin(Math.min(1, k) * Math.PI) * 1.6);
        if (humor === 'feliz' && !pesada[1] && o.acessorio !== 'celular' && o.item !== 'cesto') { braco(1, -2.3 * s, -0.25 * s, -0.5 - Math.sin(k * 26) * 0.35 * s); }
        else if (humor === 'bravo') { tronco.rotation.x = 0.08 * s; cabeca.rotation.x = 0.16 * s; [0, 1].forEach(i => { if (!pesada[i]) cotovelos[i].x -= 0.7 * s; }); }
      },
      // v1.92: comemorar uma venda (k de 0 a 1): pulinho com os braços para cima
      comemorar(k) {
        const s = Math.sin(k * Math.PI);
        ajuste.position.y = s * 0.14; ajuste.scale.set(1, 1 + s * 0.03, 1);   // v2.23: o corpo todo pula (só o tronco subia e abria uma fresta na cintura)
        bracos.forEach((b, i) => { b.rotation.x = -2.75 * s; b.rotation.z = (i ? 1 : -1) * (0.08 + 0.42 * s); cotovelos[i].x = -0.16 - 0.3 * s; });
        joelhos.forEach((j, i) => { const f = Math.max(0, 0.35 - k) * 1.6; j.x = f * 2; pernas[i].rotation.x = -f; });   // agacha um pouco antes de pular
        cabeca.rotation.x = -0.15 * s;
      },
      // v1.92: espreguiçar na pausa (k de 0 a 1)
      espreguicar(k) {
        const s = Math.sin(k * Math.PI);
        bracos.forEach((b, i) => { b.rotation.x = -2.9 * s; b.rotation.z = (i ? 1 : -1) * (0.08 + 0.2 * s); cotovelos[i].x = -0.16 - 0.7 * s; });
        tronco.rotation.x = -0.08 * s; cabeca.rotation.x = -0.22 * s;
        subir(s * 0.02);
      },
      // sentado: quadril desce até o assento, pernas para frente, mãos no colo
      // v2.37: k vai de 0 (em pé) a 1 (sentado): sentar e levantar viram movimento, com o tronco indo à frente no meio
      sentar(tt, seed, alturaAssento = 0.46, k = 1) {
        m.parado(tt, seed);
        const e = k >= 1 ? 1 : k <= 0 ? 0 : k * k * (3 - 2 * k);
        ajuste.position.set(0, (alturaAssento - QUADRIL + 0.06) * e, -0.06 * e);
        sombraPes.visible = e < 0.5;
        pernas[0].rotation.x = pernas[1].rotation.x = -1.36 * e; joelhos.forEach((j, i) => { j.x = (1.3 + Math.sin(tt * 0.8 + seed + i * 2) * 0.04) * e; });   // v2.22: joelho dobrado, pés para baixo
        if (saiaAv) saiaAv.rotation.x = -1.42 * e;   // o avental deita no colo
        if (bengala) bengala.visible = e < 0.5;
        if (saia) { saia.scale.set(saia.userData.larg[0] * (1 - 0.24 * e), 1 - 0.58 * e, saia.userData.larg[1] * (1 - 0.24 * e)); colo.visible = e > 0.3; colo.rotation.x = -1.36 * e; } if (barraCasaco) barraCasaco.scale.y = 1 - 0.6 * e;   // saia e casaco se acomodam no assento
        if (e < 1) tronco.rotation.x = Math.sin(e * Math.PI) * 0.34;
        [0, 1].forEach(i => braco(i, -0.3 * e - Math.sin(e * Math.PI) * 0.25, 0.1 * e, (pesada[i] ? -0.75 : -1.0) * e - 0.16 * (1 - e)));
        maos();
      },
      // estende o braço entregando algo (k de 0 a 1)
      entregar(k) {
        bracos[1].rotation.x = -1.2 * k; bracos[1].rotation.z = -0.1 * k; cotovelos[1].x = -0.16 - Math.sin(k * Math.PI) * 0.5;
        tronco.rotation.x = 0.06 * k;
        cabeca.rotation.x = 0.12 * k;
      },
      // em pé na mesinha, levando a xícara à boca de vez em quando
      cafe(tt, seed) {
        m.parado(tt, seed);
        m.gole(tt, seed);
      },
      // v2.36: só o braço levando a xícara (ou o garfo) à boca; serve em pé e sentado
      gole(tt, seed, rapido = 0.9) {
        const gole = Math.max(0, Math.sin(tt * rapido + seed)) ** 6;
        braco(1, -0.45 - gole * 0.9, 0.12 + gole * 0.3, -1.2 - gole * 0.3);   // v2.22: o cotovelo leva a xícara à boca
        cabeca.rotation.x = -gole * 0.15;
      },
      parado(tt, seed) {
        emPe();
        pernas[0].rotation.x = pernas[1].rotation.x = 0; tronco.rotation.y = 0; tronco.rotation.x = 0; cabeca.rotation.x = o.acessorio === 'oculos' ? -0.1 : 0;
        subir(Math.sin(tt * 1.6 + seed) * 0.006);
        const resp = Math.sin(tt * 1.6 + seed);   // v1.92: respiração (peito enche e esvazia)
        tronco.scale.y = 1 + resp * 0.012; ajuste.scale.set(1, 1, 1);
        bracos.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (0.08 + resp * 0.012); });
        cabeca.rotation.y = Math.sin(tt * 0.45 + seed * 3) * 0.22;
        cabeca.rotation.z = Math.sin(tt * 0.31 + seed * 5) * 0.04;
        bracos[0].rotation.x = Math.sin(tt * 1.1 + seed) * 0.03;
        bracos[1].rotation.x = -Math.sin(tt * 1.1 + seed) * 0.03;
        if (m.acessorio === 'mao_queixo') { braco(1, -1.35, 0.28, -2.05, 0.3); braco(0, -0.42, 0, -1.6, 1.15); }   // mão no queixo, a outra apoiando o cotovelo
        maos();
      },
      piscar(tt, seed) {
        const fecha = ((tt + seed) % 3.7) < 0.12;
        const h = m.humorAtual;   // v1.92: alegre aperta os olhos; comemorando quase fecha ("^^"); cansado fica com o olho caído
        olhos.forEach(e => { e.scale.y = fecha ? 0.1 : h === 'cansado' ? 0.55 : h === 'comemorando' ? 0.3 : h === 'feliz' ? 0.82 : 1; });
      },
    };
    return m;
  }

  // ---------- decorações temáticas (Natal, Festa Junina, Carnaval...) ----------
  const GEO_DEC = {};
  function geoDec() {
    if (GEO_DEC.esf) return GEO_DEC;
    GEO_DEC.esf = compartilhar(new T3.SphereGeometry(1, 8, 6));
    GEO_DEC.cone = compartilhar(new T3.ConeGeometry(1, 1, 10));
    GEO_DEC.toro = compartilhar(new T3.TorusGeometry(0.2, 0.065, 8, 20));
    const tri = new T3.Shape(); tri.moveTo(-0.08, 0); tri.lineTo(0.08, 0); tri.lineTo(0, -0.17); tri.lineTo(-0.08, 0);
    GEO_DEC.bandeira = compartilhar(new T3.ExtrudeGeometry(tri, { depth: 0.006, bevelEnabled: false }));
    const cor = new T3.Shape(); cor.moveTo(0, -0.12);
    cor.bezierCurveTo(-0.2, 0.02, -0.12, 0.17, 0, 0.08); cor.bezierCurveTo(0.12, 0.17, 0.2, 0.02, 0, -0.12);
    GEO_DEC.coracao = compartilhar(new T3.ExtrudeGeometry(cor, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }));
    return GEO_DEC;
  }
  // percorre o alto das duas paredes do fundo; f(x, y, z, ang) a cada "passo"; devolve os pontos do varal (com barriga)
  function varal(z, barriga, passo, f) {
    const linhas = [];
    [['dir', W], ['esq', D]].forEach(([lado, L]) => {
      const vao = 1.6, pts = [];
      const ponto = s => { const fr = (s % vao) / vao, zz = z - barriga * 4 * fr * (1 - fr);
        return lado === 'dir' ? [s, 0.07, zz] : [0.07, s, zz]; };
      for (let s = 0.15; s <= L - 0.15; s += 0.1) pts.push(V(...ponto(s)));
      linhas.push(pts);
      if (f) for (let s = 0.3; s <= L - 0.3; s += passo) { const [x, y, zz] = ponto(s); f(x, y, zz, lado === 'dir' ? 0 : Math.PI / 2, s); }
    });
    return linhas;
  }
  function decoracaoTema(tema) {
    if (!tema) return;
    const G = geoDec(), dec = new T3.Group(), soltos = [];
    const peca = (geo, cor, x, y, z, esc, o = {}) => {
      const m = malha(geo, material(cor, o), dec, false);
      m.position.copy(V(x, y, z)); if (Array.isArray(esc)) m.scale.set(...esc); else m.scale.setScalar(esc);
      return m;
    };
    const fio = (linhas, r, cor) => linhas.forEach(pts =>
      malha(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), pts.length * 2, r, 5, false), material(cor, { rough: 0.8 }), dec, false));
    // luzinhas que piscam: uma malha instanciada por cor (poucas chamadas de desenho)
    const luzinhas = (pontos, cores) => {
      const mats = cores.map(c => new T3.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.8, roughness: 0.3 }));
      cores.forEach((c, k) => ['dir', 'esq'].forEach(lado => {   // uma por parede, para sumir junto com ela
        const meus = pontos.filter((p, i) => i % cores.length === k && (p.z < 0.45) === (lado === 'dir'));
        if (!meus.length) return;
        const im = new T3.InstancedMesh(G.esf, mats[k], meus.length), mx = new T3.Matrix4();
        meus.forEach((p, i) => { mx.makeScale(0.035, 0.05, 0.035).setPosition(p); im.setMatrixAt(i, mx); });
        im.userData.parede = lado; soltos.push(im);
      }));
      animar.push(() => mats.forEach((m, k) => { m.emissiveIntensity = 0.25 + 1.1 * Math.max(0, Math.sin(t * 2.4 + k * 1.9)); }));
    };
    // em cima da mesa do tio (coordenadas locais da mesa: 0–3 × 0–2)
    const naMesaTio = (lx, ly) => { const mt = mesaTioAtual(); return mt ? localParaMundo(mt.x, mt.y, mt.rot, 3, 2, lx, ly) : null; };
    // enfeites de parede entre as janelas
    const naParede = [['dir', 4.15], ['esq', 2.2], ...(W >= 12 ? [['dir', 8.3]] : [])].map(([lado, s]) => lado === 'dir' ? [s, 0.08, 0] : [0.08, s, Math.PI / 2]);
    // escala de uma peça achatada contra a parede (largura, altura, espessura) — na parede da esquerda a espessura vai no eixo x
    const chato = (ang, w, h, e) => ang ? [e, h, w] : [w, h, e];

    if (tema === 'natal') {
      const pontos = [];
      fio(varal(3.2, 0.14, 0.3, (x, y, z, ang) => pontos.push(V(x + (ang ? 0.04 : 0), y + (ang ? 0 : 0.04), z - 0.05))), 0.045, '#2f6b3a');
      luzinhas(pontos, ['#ff4d4d', '#ffd23f', '#4dd97a', '#4da6ff']);
      naParede.forEach(([x, y, ang]) => {   // guirlanda com laço
        const g = peca(G.toro, '#2f6b3a', x, y, 1.9, 1, { rough: 0.9 }); g.rotation.y = ang;
        [[-0.12, 0.13], [0.15, 0.08], [0.05, -0.18], [-0.17, -0.06]].forEach(([a, b]) =>
          peca(G.esf, '#d62828', x + (ang ? 0.04 : a), y + (ang ? a : 0.04), 1.9 + b, 0.035, { rough: 0.3 }));
        peca(G.esf, '#c1121f', x + (ang ? 0.05 : -0.06), y + (ang ? -0.06 : 0.05), 1.68, chato(ang, 0.07, 0.05, 0.03));
        peca(G.esf, '#c1121f', x + (ang ? 0.05 : 0.06), y + (ang ? 0.06 : 0.05), 1.68, chato(ang, 0.07, 0.05, 0.03));
      });
      const p = naMesaTio(2.2, 0.62);   // arvorezinha em cima da mesa do tio
      if (p) {
        [[1.02, 0.17, 0.2], [1.17, 0.13, 0.16], [1.3, 0.09, 0.12]].forEach(([z, r, h]) => peca(G.cone, '#2f7a3e', p[0], p[1], z + h / 2, [r, h, r], { rough: 0.8 }));
        peca(G.esf, '#ffd23f', p[0], p[1], 1.45, 0.035, { emis: 0xffb000, emisI: 0.8 });
        [[0.09, 0.03, 1.1], [-0.07, 0.07, 1.16], [0.02, -0.09, 1.08], [-0.05, -0.04, 1.24]].forEach(([a, b, z], i) =>
          peca(G.esf, ['#d62828', '#ffd23f', '#4da6ff', '#d62828'][i], p[0] + a, p[1] + b, z, 0.022, { rough: 0.3 }));
        cilindro(dec, p[0], p[1], 1.02, 0.04, 0.04, '#6b4423', { sombra: false });
      }
    }
    if (tema === 'junina') {
      const cores = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#f77f00', '#ef476f'];
      let i = 0;
      fio(varal(3.22, 0.16, 0.24, (x, y, z, ang) => {
        const b = peca(G.bandeira, cores[i++ % cores.length], x + (ang ? 0.01 : 0), y + (ang ? 0 : 0.01), z + 0.005, 1, { rough: 0.85 });
        b.rotation.y = ang;
      }), 0.008, '#8a6a43');
      fio(varal(2.95, 0.12, 0.28, null), 0.006, '#8a6a43');   // um segundo varal mais embaixo, sem bandeiras para não pesar
      naParede.forEach(([x, y, ang]) => {   // chapéu de palha pendurado
        peca(G.esf, '#e9c46a', x + (ang ? 0.03 : 0), y + (ang ? 0 : 0.03), 1.85, chato(ang, 0.26, 0.26, 0.02), { rough: 0.9 });   // aba
        peca(G.esf, '#d9b24c', x + (ang ? 0.06 : 0), y + (ang ? 0 : 0.06), 1.85, chato(ang, 0.13, 0.13, 0.07), { rough: 0.9 });   // copa
        peca(G.esf, '#c1121f', x + (ang ? 0.07 : 0), y + (ang ? 0 : 0.07), 1.78, chato(ang, 0.13, 0.025, 0.04));                 // fita
      });
    }
    if (tema === 'carnaval') {
      const cores = ['#ff006e', '#ffbe0b', '#3a86ff', '#8338ec', '#06d6a0', '#fb5607'];
      let i = 0;
      varal(3.25, 0, 0.45, (x, y, z, ang) => {   // serpentinas enroladas caindo do teto
        const c = cores[i++ % cores.length], comp = 0.5 + ((i * 37) % 5) * 0.12, pts = [];
        for (let k = 0; k <= 16; k++) { const f = k / 16, a = f * 9 + i;
          pts.push(V(x + (ang ? 0.04 + Math.sin(a) * 0.03 : Math.sin(a) * 0.05), y + (ang ? Math.sin(a) * 0.05 : 0.04 + Math.sin(a) * 0.03), z - f * comp)); }
        malha(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), 24, 0.012, 4, false), material(c, { rough: 0.6 }), dec, false);
      });
      naParede.forEach(([x, y, ang], k) => {   // máscara de baile com plumas
        const m = peca(G.esf, cores[k % 6], x + (ang ? 0.02 : 0), y + (ang ? 0 : 0.02), 1.9, [0.2, 0.09, 0.03], { rough: 0.3, metal: 0.4 });
        if (ang) m.rotation.y = ang;
        [-0.08, 0.08].forEach(d => peca(G.esf, '#1b1b1b', x + (ang ? 0.045 : d), y + (ang ? d : 0.045), 1.91, chato(ang, 0.045, 0.03, 0.01)));
        [-0.1, 0, 0.1].forEach((d, j) => peca(G.esf, cores[(k + j + 2) % 6], x + (ang ? 0.03 : d), y + (ang ? d : 0.03), 2.07, [0.03, 0.12, 0.02]));
      });
      // confete no chão (instanciado, uma chamada de desenho)
      const n = 420, im = new T3.InstancedMesh(GEO.box, new T3.MeshStandardMaterial({ roughness: 0.7 }), n), mx = new T3.Matrix4(), q = new T3.Quaternion(), cor = new T3.Color();
      for (let k = 0; k < n; k++) {
        const a = Math.sin(k * 12.9898) * 43758.5453, b = Math.sin(k * 78.233) * 12345.678;
        q.setFromAxisAngle(new T3.Vector3(0, 1, 0), (a % 1) * 6.28);
        mx.compose(V(0.3 + Math.abs(a % 1) * (W - 0.6), 0.3 + Math.abs(b % 1) * (D - 0.6), 0.004), q, new T3.Vector3(0.08, 0.004, 0.08));
        im.setMatrixAt(k, mx); im.setColorAt(k, cor.set(cores[k % cores.length]));
      }
      im.receiveShadow = true; soltos.push(im);
    }
    if (tema === 'maes') {
      const cores = ['#ff8fab', '#ffffff', '#e63946', '#ffc8dd'];
      let i = 0;
      fio(varal(3.2, 0.14, 0.26, (x, y, z, ang) => {
        const c = cores[i++ % cores.length], dx = ang ? 0.03 : 0, dy = ang ? 0 : 0.03;
        peca(G.esf, c, x + dx, y + dy, z - 0.02, chato(ang, 0.06, 0.06, 0.025), { rough: 0.6 });
        peca(G.esf, '#ffd166', x + dx * 1.6, y + dy * 1.6, z - 0.02, 0.022);
      }), 0.02, '#4f8a4b');
      naParede.forEach(([x, y, ang], k) => {
        const h = peca(G.coracao, k % 2 ? '#ff8fab' : '#e63946', x, y, 1.85, 1.6, { rough: 0.35 });
        h.rotation.y = ang ? Math.PI / 2 : 0;
      });
    }
    if (tema === 'criancas') {
      const cores = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c'];
      let i = 0;
      varal(2.9, 0, 1.7, (x, y, z, ang) => {   // cachos de três balões encostados na parede
        [[-0.13, 0.12], [0.13, 0.05], [0, 0.28]].forEach(([d, dz]) => {
          const c = cores[i++ % cores.length], bx = x + (ang ? 0.2 : d), by = y + (ang ? d : 0.2);
          peca(G.esf, c, bx, by, z + dz, [0.15, 0.19, 0.15], { rough: 0.22 });
          cilindro(dec, bx, by, z + dz - 0.75, 0.004, 0.58, '#dddddd', { sombra: false });
        });
      });
    }
    // o que está encostado numa parede some junto com ela quando a câmera gira
    const decD = new T3.Group(), decE = new T3.Group(), caixaB = new T3.Box3(), centro = new T3.Vector3();
    const parede = o => { caixaB.setFromObject(o).getCenter(centro); return centro.z < 0.45 ? decD : centro.x < 0.45 ? decE : null; };
    [...dec.children].forEach(o => { const p = parede(o); if (p) p.add(o); });
    [dec, decD, decE].forEach(d => { fundir(d); grupoSala.add(d); });
    paredesVis.dir.push(decD); paredesVis.esq.push(decE);
    soltos.forEach(o => (o.userData.parede === "dir" ? decD : o.userData.parede === "esq" ? decE : grupoSala).add(o));
  }

  // ---------- cena estática (reconstruída quando o estado muda) ----------
  // ---------- v1.89: a sala fica num lote de verdade (maquete): calçada colada no prédio, caminho até a porta,
  // sebes e árvores marcando o terreno, rua na frente com vagas pintadas ----------
  // v2.34: entorno refeito — postes de verdade que acendem à noite, árvores e cerca viva de copa cheia, grama com
  // tufos e flores, calçada em ladrilho com banco, lixeira, hidrante e placa, carros novos e um carro passando na rua
  const GEO_TUFO = compartilhar(new T3.ConeGeometry(1, 1, 5));
  // gota de 8 faces (pétala), haste de 3 lados e bolinha de 20 faces, com luz suave
  const suave = g => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1; n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); } return compartilhar(g); };
  const GEO_GOTA = suave(new T3.OctahedronGeometry(1, 0)), GEO_BOLINHA = suave(new T3.IcosahedronGeometry(1, 0)), GEO_HASTE = compartilhar(new T3.ConeGeometry(1, 1, 3, 1, true));
  // v2.65: folha solta (losango dobrado, 4 faces), copa com ondulações e pedra irregular
  const GEO_FOLHINHA = (() => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([0, 0, 0, 0.36, 0.1, 0.5, 0, 0, 1, -0.36, 0.1, 0.5], 3)); g.setAttribute('uv', new T3.Float32BufferAttribute([0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5], 2)); g.setIndex([0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3]); g.setAttribute('normal', new T3.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return compartilhar(g); })();
  const GEO_COPA = (() => { const g = new T3.SphereGeometry(1, 13, 9), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.055 * Math.sin(x * 7 + 1) * Math.sin(y * 6 + 2) + 0.05 * Math.sin(z * 8) * Math.cos(x * 5 + y * 4); p.setXYZ(i, x * k, y * k, z * k); uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.6); } g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= 9; j++) { const a = j * 14, b = a + 13; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); } return compartilhar(g); })();
  const GEO_PEDRA = (() => { const g = new T3.CylinderGeometry(1, 1.06, 1, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.13 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return compartilhar(g); })();
  // v2.58: texturas do lado de fora, desenhadas uma vez e repetidas por metro
  function texRua(tipo) {
    if (TX[tipo]) return TX[tipo];
    const N = tipo === 'ruaAsfalto' ? 512 : 256, c = novaTela(N, N), g = c.getContext('2d'), R = i => rnd(i * 7 + tipo.length * 131);
    const volta = (x, y, f) => [-N, 0, N].forEach(dx => [-N, 0, N].forEach(dy => { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); }));   // emenda sem costura
    const nuvem = (i, r, cor) => volta(R(i) * N, R(i + 1) * N, () => mancha(g, 0, 0, r, cor));
    if (tipo === 'ruaAsfalto') {
      g.fillStyle = '#ececec'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 26; i++) nuvem(i * 3, 40 + R(i + 400) * 70, i % 2 ? 'rgba(30,34,44,.07)' : 'rgba(255,255,255,.12)');
      for (let i = 0; i < 5200; i++) { g.fillStyle = i % 3 ? `rgba(24,28,36,${0.08 + R(i) * 0.16})` : `rgba(255,255,255,${0.1 + R(i) * 0.22})`; g.fillRect(R(i + 9000) * N, R(i + 20000) * N, 1.6, 1.6); }
    } else if (tipo === 'ruaCalcada') {   // 1 repetição = 4 placas (2×2)
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const x = i * 128, y = j * 128, v = R(i * 5 + j * 11);
        g.fillStyle = tomDe('#f0ede6', 0.91 + v * 0.1); g.fillRect(x, y, 128, 128);
        for (let k = 0; k < 4; k++) mancha(g, x + 24 + R(i * 9 + j * 5 + k) * 80, y + 24 + R(i * 3 + j * 7 + k + 60) * 80, 16 + k * 5, k % 2 ? 'rgba(90,80,64,.04)' : 'rgba(255,255,255,.14)');
        for (let k = 0; k < 130; k++) { g.fillStyle = k % 3 ? 'rgba(80,70,58,.17)' : 'rgba(255,255,255,.5)'; g.fillRect(x + R(k + i * 300 + j * 700) * 126, y + R(k + 5000 + i * 300 + j * 700) * 126, 1.7, 1.7); }
        g.fillStyle = 'rgba(92,82,66,.55)'; g.fillRect(x, y, 128, 3); g.fillRect(x, y, 3, 128); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 3, y + 3, 125, 1.6); g.fillRect(x + 3, y + 3, 1.6, 125);
      }
    } else if (tipo === 'ruaGrama') {
      g.fillStyle = '#e9efe2'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 22; i++) nuvem(i * 5, 22 + R(i + 80) * 34, i % 2 ? 'rgba(40,84,20,.17)' : 'rgba(255,255,196,.28)');
      for (let i = 0; i < 1500; i++) { const x = R(i) * N, y = R(i + 4000) * N; g.strokeStyle = i % 2 ? 'rgba(34,80,18,.22)' : 'rgba(250,255,206,.34)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R(i + 8000) - 0.5) * 5, y - 3 - R(i + 9000) * 5); g.stroke(); }
    } else if (tipo === 'ruaFolha') {   // v2.65: folhas miúdas em camadas, para sebes, arbustos e copas
      g.fillStyle = '#8f9a86'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 900; i++) { const v = i / 900, a = R(i + 3000) * 6.3, t = 6 + R(i + 5000) * 5; volta(R(i) * N, R(i + 1500) * N, () => { g.rotate(a); g.fillStyle = tomDe('#ffffff', 0.62 + v * 0.3 + R(i + 7000) * 0.08); g.beginPath(); g.moveTo(-t, 0); g.quadraticCurveTo(0, -t * 0.62, t, 0); g.quadraticCurveTo(0, t * 0.62, -t, 0); g.fill(); g.strokeStyle = 'rgba(40,60,30,.2)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-t, 0); g.lineTo(t, 0); g.stroke(); }); }
    } else {   // corte da terra: camadas, raízes e pedrinhas (só na lateral da maquete)
      const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#c9a98a'); gr.addColorStop(0.16, '#f4e2cf'); gr.addColorStop(0.55, '#ead2ba'); gr.addColorStop(1, '#bd9c80'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
      [[0.2, 8, 'rgba(92,54,28,.3)'], [0.46, 10, 'rgba(255,238,214,.34)'], [0.7, 9, 'rgba(84,50,28,.26)']].forEach(([h, e, cor], q) => { g.strokeStyle = cor; g.lineWidth = e; g.beginPath(); for (let x = -8; x <= N + 8; x += 8) { const y = h * N + Math.sin(x / N * Math.PI * 4 + q * 2) * 7 + Math.sin(x / N * Math.PI * 10 + q) * 3; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); });
      for (let i = 0; i < 30; i++) { const y = (0.22 + R(i + 60) * 0.7) * N, r = 2.5 + R(i + 90) * 5; [-N, 0, N].forEach(dx => { g.fillStyle = 'rgba(70,40,22,.3)'; g.beginPath(); g.ellipse(R(i) * N + dx + 1, y + 1.5, r * 1.2, r * 0.8, 0, 0, 7); g.fill(); g.fillStyle = i % 2 ? '#e2d3c0' : '#c7b39c'; g.beginPath(); g.ellipse(R(i) * N + dx, y, r * 1.2, r * 0.8, 0, 0, 7); g.fill(); }); }
    }
    TX[tipo] = compartilhar(textura(c));
    return TX[tipo];
  }
  // tampo com textura em escala fixa (metros por repetição), alinhado ao mundo para emendar de um trecho no outro
  function chaoRua(pai, x, z, y, w, d, cor, tipo, passo) {
    const geo = new T3.PlaneGeometry(w, d), uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + w / 2 + p.getX(i)) / passo, (z + d / 2 - p.getY(i)) / -passo);
    const m = new T3.Mesh(geo, new T3.MeshStandardMaterial({ color: cor, map: texRua(tipo), roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, y, z + d / 2); m.receiveShadow = true; pai.add(m); return m;
  }
  // perfil recortado e engrossado na largura, com quina arredondada (carroceria e cabine dos carros)
  function perfilCarro(pts, meia, bisel, curva) {
    const s = new T3.Shape(); pts.forEach((p, i) => { if (!i) s.moveTo(p[0], p[1]); else if (p.length === 4) s.quadraticCurveTo(p[2], p[3], p[0], p[1]); else if (p.length === 5) s.absarc(p[2], p[3], p[4], Math.PI, 0, true); else s.lineTo(p[0], p[1]); });
    const g = new T3.ExtrudeGeometry(s, { depth: (meia - bisel) * 2, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.7, bevelSegments: 2, curveSegments: curva || 6 });
    g.translate(0, 0, -(meia - bisel)); g.rotateY(-Math.PI / 2); return g;   // o perfil fica no plano z (comprimento) × y (altura)
  }
  function construirEntorno(pai) {
    const g = new T3.Group();
    const x0 = Math.min(0, ...lotesR.map(l => l[0])), z0 = Math.min(0, ...lotesR.map(l => l[1]));
    const x1 = Math.max(W, ...lotesR.map(l => l[0] + 4)), z1 = Math.max(D, ...lotesR.map(l => l[1] + 4));
    const ix0 = x0 - 2.6, iz0 = z0 - 2.8, ix1 = x1 + 2.8, iz1 = z1 + 8.0;   // borda da maquete (v2.41: rua em escala de gente: vaga + duas pistas)
    const sem = { sombra: false, rough: 0.95 }, CAL = '#cfc8b9', JUNTA = '#a89f8d', ASF = '#555b67';
    let semente = 7 + Math.round(x1 * 13 + z1 * 7);
    const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;   // sempre o mesmo desenho para o mesmo terreno
    // folhagem (árvores, sebes, arbustos) num grupo próprio: facetada e juntada à parte
    // (o que faz sombra fica num grupo e o resto em outro: a malha juntada só projeta sombra se alguma peça projetar)
    const verde = new T3.Group(), verdeSem = new T3.Group(); g.add(verde); g.add(verdeSem);
    // v2.65: peças miúdas (folha, pétala, haste) escritas direto numa malha só por grupo, sem criar um objeto para cada uma.
    // mini() devolve sempre o mesmo objeto de apoio: posição, giro e tamanho valem até a próxima chamada
    const lotes = new Map(), apoio = new T3.Object3D(), coresMini = new Map(); let pendente = null;
    const gravaMini = () => {
      if (!pendente) return; const { geo, cor, L } = pendente; pendente = null; apoio.updateMatrix();
      const e = apoio.matrix.elements, p = geo.attributes.position.array, n = geo.attributes.normal.array, q = geo.index ? geo.index.array : null, b = L.pos.length / 3, { x: sx, y: sy, z: sz } = apoio.scale;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i] / (sx * sx), o = n[i + 1] / (sy * sy), d = n[i + 2] / (sz * sz);
        L.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        const nx = e[0] * a + e[4] * o + e[8] * d, ny = e[1] * a + e[5] * o + e[9] * d, nz = e[2] * a + e[6] * o + e[10] * d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        L.nor.push(nx / l, ny / l, nz / l); L.cor.push(cor.r, cor.g, cor.b);
      }
      if (q) for (let i = 0; i < q.length; i++) L.ind.push(q[i] + b); else for (let i = 0; i < p.length / 3; i++) L.ind.push(i + b);
    };
    const mini = (geo, cor, pai = verdeSem) => {
      gravaMini(); if (!lotes.has(pai)) lotes.set(pai, { pos: [], nor: [], cor: [], ind: [] });
      if (!coresMini.has(cor)) { const m = material(cor, {}); coresMini.set(cor, m.color.clone()); m.dispose(); }
      pendente = { geo, cor: coresMini.get(cor), L: lotes.get(pai) };
      apoio.position.set(0, 0, 0); apoio.rotation.order = 'XYZ'; apoio.rotation.set(0, 0, 0); apoio.scale.set(1, 1, 1); return apoio;
    };
    const fechaMini = () => {
      gravaMini(); lotes.forEach((L, pai) => {
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(L.pos, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(L.nor, 3)); geo.setAttribute('color', new T3.Float32BufferAttribute(L.cor, 3));
        geo.setIndex(L.pos.length / 3 > 65535 ? new T3.Uint32BufferAttribute(L.ind, 1) : new T3.Uint16BufferAttribute(L.ind, 1)); geo.computeBoundingSphere();
        const m = new T3.Mesh(geo, new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })); m.receiveShadow = true; pai.add(m);
      }); lotes.clear();
    };
    // v2.65: folhas que saem da superfície de um volume (raios rx, ry, rz), para a borda não ser uma bola lisa
    const folhasSoltas = (x, y, z, rx, ry, rz, cor, n, pai) => {
      const tons = [corDeTom(cor, 0.86), corDeTom(cor, 1.08), corDeTom(cor, 1.24)];
      for (let i = 0; i < n; i++) {
        const h = -0.25 + 1.2 * (i + 0.5) / n, a = i * 2.39996 + acaso(), c = Math.sqrt(Math.max(0, 1 - h * h));
        const l = 0.075 + acaso() * 0.045, m = mini(GEO_FOLHINHA, tons[i % 3], pai);
        m.position.set(x + Math.sin(a) * c * rx * 0.96, y + h * ry * 0.96, z + Math.cos(a) * c * rz * 0.96); m.scale.set(l, l, l * 1.15);
        m.rotation.order = 'YXZ'; m.rotation.set(-0.35 - h * 0.7 + (acaso() - 0.5) * 0.7, a + (acaso() - 0.5) * 0.9, (acaso() - 0.5) * 0.8);
      }
    };
    const folhagem = (x, y, z, r, cor, achata = 0.9, sombra = true, alvo = null) => {
      const pai = alvo ? alvo[sombra ? 0 : 1] : sombra ? verde : verdeSem;
      const m = malha(GEO_COPA, material(cor, { rough: 0.9, map: texRua('ruaFolha') }), pai, sombra);
      m.scale.set(r, r * achata, r); m.position.set(x, y, z); m.rotation.set((acaso() - 0.5) * 0.7, acaso() * 6, (acaso() - 0.5) * 0.7);
      folhasSoltas(x, y, z, r, r * achata, r, cor, Math.round(6 + r * 34), alvo ? alvo[1] : verdeSem);
      return m;
    };
    caixa(g, ix0, iz0, -0.8, ix1 - ix0, iz1 - iz0, 0.74, '#8a6646', sem);                     // terra (miolo)
    caixa(g, ix0, iz0, -0.1, ix1 - ix0, iz1 - iz0, 0.06, '#7fae5b', sem);                     // borda da grama
    caixa(g, ix0, iz0, -0.82, ix1 - ix0, iz1 - iz0, 0.04, '#5c4230', sem);                    // fundo da terra
    [[ix0, iz1, ix1 - ix0, 0], [ix1, iz1, iz1 - iz0, Math.PI / 2], [ix1, iz0, ix1 - ix0, Math.PI], [ix0, iz0, iz1 - iz0, -Math.PI / 2]].forEach(([x, z, l, r]) => {   // camadas de terra nas quatro laterais
      const geo = new T3.PlaneGeometry(l, 0.7), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * l / 1.4);
      const m = new T3.Mesh(geo, new T3.MeshStandardMaterial({ color: '#a8794f', map: texRua('ruaTerra'), roughness: 1 })); m.rotation.y = r;
      m.position.set(x + Math.cos(r) * l / 2 + Math.sin(r) * 0.004, -0.45, z - Math.sin(r) * l / 2 + Math.cos(r) * 0.004); g.add(m);
    });
    chaoRua(g, ix0, iz0, -0.038, ix1 - ix0, z1 + 0.55 - iz0, '#86b862', 'ruaGrama', 2.2);
    // calçada colada no prédio (o prédio "senta" no chão)
    caixa(g, x0 - ESP - 0.55, z0 - ESP - 0.55, -0.065, x1 - x0 + ESP + 1.1, z1 - z0 + ESP + 1.1, 0.062, CAL, sem);
    chaoRua(g, x0 - ESP - 0.55, z0 - ESP - 0.55, -0.001, x1 - x0 + ESP + 1.1, z1 - z0 + ESP + 1.1, CAL, 'ruaCalcada', 1.1);
    // calçada da rua (frente) em ladrilhos: juntas nos dois sentidos e algumas placas de tom um pouco diferente
    const zc = z1 + 0.55, LAD = 0.65;
    caixa(g, ix0, zc, -0.065, ix1 - ix0, 1.3, 0.062, CAL, sem);
    chaoRua(g, ix0, zc, 0, ix1 - ix0, 1.3, CAL, 'ruaCalcada', LAD * 2);
    const pz0 = Math.max(z0, Math.min((Number.isInteger(st.porta) ? st.porta : 5) - 0.5, z1 - 1.6)), pz1 = pz0 + 1.4;   // v2.23: acompanha a porta quando ela muda de lugar
    caixa(g, x0 - 1.9, pz0, -0.06, 1.35, zc - pz0, 0.058, '#bfb5a0', sem);                    // caminho lateral até a calçada
    chaoRua(g, x0 - 1.9, pz0, -0.0005, 1.35, zc - pz0, '#c3b9a4', 'ruaCalcada', 0.9);
    caixa(g, x0 - ESP - 0.6, pz0, -0.058, 0.6, pz1 - pz0, 0.058, '#bfb5a0', sem);            // ligação com a porta
    caixa(g, x0 - ESP - 0.55, pz0 + 0.3, -0.002, 0.5, pz1 - pz0 - 0.6, 0.008, '#7a4b33', sem);   // capacho de fora
    // meio-fio, rua, faixa central, vagas, faixa de pedestres e bueiros
    const zr = zc + 1.3;
    caixa(g, ix0, zr, -0.065, ix1 - ix0, 0.12, 0.09, '#b9b2a2', sem);
    caixa(g, ix0, zr + 0.12, -0.07, ix1 - ix0, iz1 - zr - 0.12, 0.044, ASF, sem);   // topo em -0,025 (acima da grama)
    chaoRua(g, ix0, zr + 0.12, -0.0252, ix1 - ix0, iz1 - zr - 0.12, ASF, 'ruaAsfalto', 4);
    for (let x = ix0 + 1.1; x < ix1 - 0.05; x += 1.1) caixa(g, x, zr - 0.001, -0.02, 0.016, 0.125, 0.0465, '#8d8574', sem);   // emendas do meio-fio
    caixa(g, ix0, zr + 0.12, -0.0245, ix1 - ix0, 0.2, 0.001, '#474c57', sem);   // sarjeta mais escura
    const VAGA = 1.95, meioRua = zr + 0.12 + VAGA + (iz1 - zr - 0.12 - VAGA) / 2;
    const faixaX = ix1 - 2.3;   // faixa de pedestres perto da esquina da direita
    for (let x = ix0 + 0.5; x < faixaX - 1.4; x += 3.0) caixa(g, x, meioRua - 0.06, -0.025, 1.4, 0.12, 0.004, '#f4f1e6', sem);
    caixa(g, ix0, zr + 0.12 + VAGA, -0.025, faixaX - 0.3 - ix0, 0.08, 0.004, '#f4f1e6', sem);   // linha que separa as vagas da pista
    for (let z = zr + 0.3; z < iz1 - 0.3; z += 0.55) caixa(g, faixaX, z, -0.025, 1.6, 0.3, 0.004, '#f4f1e6', sem);
    [[0.3, 0.62, 0.95, 0.6], [0.63, 0.3, 0.7, 0.8]].forEach(([fx, fz, w, d]) => {   // dois remendos, longe um do outro
      const x = ix0 + (ix1 - ix0) * fx, z = meioRua + (iz1 - meioRua) * fz; caixa(g, x - 0.02, z - 0.02, -0.0252, w + 0.04, d + 0.04, 0.0012, '#3f444e', sem); caixa(g, x, z, -0.0248, w, d, 0.0014, '#4c525d', sem);
    });
    // v2.58: piso tátil na travessia e tampa de ferro na pista
    caixa(g, faixaX - 0.05, zr - 0.52, -0.001, 1.7, 0.42, 0.008, '#d9a62e', sem);
    for (let i = 0; i < 14; i++) for (let k = 0; k < 3; k++) { const b = malha(GEO.tacha, material('#c08f1f', { rough: 0.8 }), g, false); b.scale.set(0.028, 0.014, 0.028); b.position.set(faixaX + 0.02 + i * 0.12, 0.008, zr - 0.45 + k * 0.14); }
    { const tx = ix0 + (ix1 - ix0) * 0.36, tz = meioRua + (iz1 - meioRua) * 0.42; cilindro(g, tx, tz, -0.026, 0.36, 0.006, '#383d46', sem); cilindro(g, tx, tz, -0.024, 0.32, 0.006, '#6a707b', sem);
      for (let i = -2; i <= 2; i++) { const l = Math.sqrt(0.08 - i * i * 0.0036 * 3) * 0.95; caixa(g, tx - l, tz + i * 0.105 - 0.018, -0.0185, l * 2, 0.036, 0.004, '#4a505a', sem); } }
    const vagas = [];
    const VG = 4.6;   // comprimento da vaga (carro de ~3,7 m)
    for (let x = ix0 + 1.2; x + VG <= faixaX - 0.35; x += VG) vagas.push(x);
    vagas.forEach(x => { caixa(g, x, zr + 0.12, -0.025, 0.08, VAGA, 0.004, '#f4f1e6', sem); caixa(g, x + VG, zr + 0.12, -0.025, 0.08, VAGA, 0.004, '#f4f1e6', sem); });
    [ix0 + 0.45, faixaX - 0.55].forEach(x => {   // bueiros no meio-fio
      caixa(g, x, zr + 0.13, -0.024, 0.4, 0.16, 0.004, '#3a3f47', sem);
      for (let i = 1; i < 6; i++) caixa(g, x + i * 0.066, zr + 0.15, -0.0195, 0.02, 0.12, 0.002, '#6c727c', sem);
    });
    // v2.65: sebe aparada (bloco de folhas com o alto arredondado, folhas soltas na borda e uma flor branca aqui e ali)
    const sebe = (x, z, w, d) => {
      const L = Math.max(w, d), e = Math.min(w, d), alt = 0.5, f = new T3.Shape(), q = 0.11;
      f.moveTo(-e / 2, -0.05); f.lineTo(-e / 2 - 0.015, alt - q); f.quadraticCurveTo(-e / 2 - 0.01, alt, -e / 2 + q, alt + 0.01); f.lineTo(e / 2 - q, alt + 0.01); f.quadraticCurveTo(e / 2 + 0.01, alt, e / 2 + 0.015, alt - q); f.lineTo(e / 2, -0.05); f.closePath();
      const geo = new T3.ExtrudeGeometry(f, { depth: L, steps: Math.max(2, Math.round(L / 0.3)), bevelEnabled: false, curveSegments: 4 }), p = geo.attributes.position, uv = geo.attributes.uv, nn = geo.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const lado = Math.abs(nn.getX(i)) > Math.abs(nn.getY(i)), px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
        if (Math.abs(nn.getZ(i)) > 0.9) uv.setXY(i, px / 0.85, py / 0.85); else uv.setXY(i, pz / 0.85, (lado ? py : px + 0.4) / 0.85);
        const o = 0.016 * Math.sin(pz * 9 + py * 5) + 0.012 * Math.sin(pz * 4.3 + px * 11); if (py > 0) { p.setX(i, px + (px > 0 ? o : -o)); p.setY(i, py + o * 0.9); }
      }
      geo.computeVertexNormals();
      const m = malha(geo, material('#64a24a', { rough: 0.9, map: texRua('ruaFolha') }), verde, true);
      if (w > d) { m.rotation.y = Math.PI / 2; m.position.set(x, 0, z + d / 2); } else m.position.set(x + w / 2, 0, z);
      const n = Math.round(L * 15), tons = ['#5d9a46', '#76b85a', '#8aca68', '#54903f'];
      for (let i = 0; i < n; i++) {
        const k = acaso() * L, t2 = (acaso() - 0.5) * e, borda = acaso() < 0.4, s2 = acaso() < 0.5 ? -1 : 1, px = borda ? s2 * (e / 2 + 0.005) : t2, py = borda ? 0.08 + acaso() * 0.36 : alt + 0.01, l = 0.07 + acaso() * 0.045;
        const fl = mini(GEO_FOLHINHA, tons[i % 4]); fl.scale.set(l, l, l * 1.1);
        fl.position.set(w > d ? x + k : x + w / 2 + px, py, w > d ? z + d / 2 + px : z + k); fl.rotation.order = 'YXZ'; fl.rotation.set(borda ? -0.2 : -0.75 + acaso() * 0.5, borda ? (w > d ? (s2 > 0 ? 0 : Math.PI) : s2 * Math.PI / 2) + (acaso() - 0.5) : acaso() * 6.3, 0);
        if (i % 13 === 5 && !borda) flor5(fl.position.x, py + 0.045, fl.position.z, '#fbfbf4', '#f2c84b', 0.024);
      }
    };
    // flor de cinco pétalas vista de cima
    const flor5 = (x, y, z, cor, miolo, r) => {
      for (let k = 0; k < 5; k++) { const p = mini(GEO_GOTA, cor); p.scale.set(r, r * 0.5, r); p.position.set(x + Math.cos(k * 1.257) * r * 1.05, y, z + Math.sin(k * 1.257) * r * 1.05); }
      const m = mini(GEO_GOTA, miolo); m.scale.setScalar(r * 0.7); m.position.set(x, y + r * 0.3, z);
    };
    sebe(ix0 + 0.25, iz0 + 0.25, ix1 - ix0 - 0.5, 0.45);
    sebe(ix1 - 0.7, iz0 + 0.7, 0.45, zc - iz0 - 0.95);
    sebe(ix0 + 0.25, iz0 + 0.7, 0.45, pz0 - iz0 - 1.0);
    // árvore: tronco afinando, dois galhos e copa de várias bolas facetadas, escura embaixo e clara em cima
    const arvore = (x, z, s = 1) => {
      // v2.42: cada árvore no seu grupo; some quando fica entre a câmera e a sala (como as paredes da frente)
      const tg = new T3.Group(), tgSem = new T3.Group(), alvo = [tg, tgSem], verde = tg; tg.add(tgSem); g.add(tg);
      arvoresCena.push({ g: tg, x, z, r: 0.66 * s, h: 1.25 * s });
      const mt = material('#7a5236', { rough: 0.6 });
      const tr = malha(GEO.cone, mt, verde, true); tr.scale.set(0.085 * s, 0.95 * s, 0.085 * s); tr.position.set(x, 0.42 * s - 0.05, z);
      [[0.11, -0.75], [-0.1, 0.7]].forEach(([dx, ang]) => {
        const b = malha(GEO.cil, mt, verde, false); b.scale.set(0.032 * s, 0.34 * s, 0.032 * s); b.position.set(x + dx * s, 0.86 * s, z); b.rotation.z = ang;
      });
      [[0, 1.12, 0, 0.5, '#5a9845'], [0.3, 0.98, 0.1, 0.36, '#4e8a3c'], [-0.28, 1.0, -0.08, 0.38, '#4e8a3c'], [-0.08, 1.02, 0.3, 0.32, '#4e8a3c'],
        [0.12, 1.0, -0.3, 0.32, '#5a9845'], [0.05, 1.42, 0.04, 0.38, '#6aab50'], [0.22, 1.3, -0.12, 0.27, '#76b85a'], [-0.18, 1.32, 0.14, 0.26, '#7cc05e'], [0.02, 1.68, 0, 0.22, '#86c866']]
        .forEach(([dx, dy, dz, r, cor], i) => folhagem(x + dx * s, dy * s, z + dz * s, r * s * (0.92 + acaso() * 0.16), cor, 0.88, i < 6, alvo));
      fundir(tgSem); fundir(tg);
    };
    const arbusto = (x, z, s = 1) => [[0, 0, 0.26, '#5a9845'], [0.2, 0.08, 0.2, '#62a24c'], [-0.16, 0.1, 0.19, '#6cad52'], [0.04, -0.14, 0.17, '#76b85a']]
      .forEach(([dx, dz, r, cor]) => folhagem(x + dx * s, r * s * 0.55 - 0.05, z + dz * s, r * s, cor, 0.8, false));
    arvore(ix0 + 0.9, iz0 + 1.1, 1.9); arvore(ix1 - 1.1, iz0 + 1.1, 1.8); arvore(ix0 + 0.9, (pz0 + iz0) / 2 + 0.6, 1.7);   // longe o bastante das paredes   // v2.41: 3,5 a 4 m (antes da altura de uma pessoa)
    arbusto(x0 - 2.25, pz1 + 0.9, 0.8);   // v2.23: na grama, fora do caminho de quem c
    // grama com tufos e florzinhas (só nas faixas de grama, longe dos caminhos)
    const flores = ['#ffffff', '#ffd84a', '#f28ab2', '#b48cf0', '#ff9a52'];
    const espalhar = (xa, za, xb, zb, n) => {
      if (xb - xa < 0.3 || zb - za < 0.3) return;
      for (let i = 0; i < n; i++) {
        const x = xa + acaso() * (xb - xa), z = za + acaso() * (zb - za);
        if (acaso() < 0.6) for (let k = 0; k < 5; k++) {
          const f = mini(GEO_HASTE, ['#7cb85a', '#6aa94e', '#88c364'][k % 3]);
          const h = 0.09 + acaso() * 0.07; f.scale.set(0.013, h, 0.013); f.position.set(x + (k - 2) * 0.022, -0.04 + h / 2, z + (acaso() - 0.5) * 0.05); f.rotation.set((acaso() - 0.5) * 0.7, 0, (2 - k) * 0.24);
        }
        else flor5(x, 0.005, z, flores[Math.floor(acaso() * flores.length)], '#ffd23e', 0.024);
      }
    };
    espalhar(x1 + ESP + 0.65, iz0 + 0.9, ix1 - 0.8, zc - 0.15, 26);       // lateral direita
    espalhar(x0 - ESP + 0.2, iz0 + 0.8, x1 + ESP - 0.2, z0 - ESP - 0.65, 22);   // fundos
    espalhar(ix0 + 0.8, pz1 + 0.1, x0 - 2.0, zc - 0.15, 10);               // canto do caminho
    // v2.65: canteiros de terra coberta de casca, com lavanda, hortênsia, capim e forração; pedras de passagem e luz baixa de jardim
    const capim = (x, z, e = 1, cores = ['#8fb95a', '#a9c86c', '#739f48']) => { for (let k = 0; k < 11; k++) { const a = k * 2.4 + acaso(), inc = 0.2 + acaso() * 0.55, h = (0.24 + acaso() * 0.14) * e, f = mini(GEO_HASTE, cores[k % 3]); f.scale.set(0.012 * e, h, 0.012 * e); f.position.set(x + Math.sin(a) * inc * h * 0.5, h / 2 * Math.cos(inc) - 0.03, z + Math.cos(a) * inc * h * 0.5); f.rotation.set(Math.cos(a) * inc, 0, -Math.sin(a) * inc); } };
    const lavanda = (x, z) => {
      folhagem(x, 0.07, z, 0.13, '#7c9c72', 0.75, false);
      for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.03 + (k / 11) * 0.12, inc = r * 2.2, h = 0.2 + acaso() * 0.09, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        const h1 = mini(GEO_HASTE, '#7f9f68'); h1.scale.set(0.007, h, 0.007); h1.position.set(px, 0.1 + h / 2, pz); h1.rotation.set(Math.cos(a) * inc, 0, -Math.sin(a) * inc);
        const f = mini(GEO_GOTA, ['#8a6fd1', '#a187e0', '#7459bd'][k % 3]); f.scale.set(0.021, 0.062, 0.021); f.position.set(px + Math.sin(a) * inc * h * 0.55, 0.12 + h, pz + Math.cos(a) * inc * h * 0.55); f.rotation.set(Math.cos(a) * inc, 0, -Math.sin(a) * inc); }
    };
    const hortensia = (x, z, cores) => {
      folhagem(x, 0.13, z, 0.25, '#4f8f45', 0.8, false);
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, r = k ? 0.17 : 0, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, y = k ? 0.27 : 0.36; const b = mini(GEO_BOLINHA, cores[k % cores.length]); b.scale.set(0.085, 0.066, 0.085); b.position.set(px, y, pz);
        for (let q = 0; q < 8; q++) { const t2 = q * 2.4, h = 0.25 + 0.7 * (q / 8), c2 = Math.sqrt(1 - h * h), p = mini(GEO_GOTA, corDeTom(cores[k % cores.length], q % 2 ? 1.14 : 0.94)); p.scale.set(0.025, 0.014, 0.025); p.position.set(px + Math.sin(t2) * c2 * 0.08, y + h * 0.064, pz + Math.cos(t2) * c2 * 0.08); } }
    };
    const luzJardim = (x, z) => {
      cilindro(g, x, z, -0.05, 0.022, 0.36, '#3a4240', { rough: 0.45, metal: 0.4 }); cilindro(g, x, z, 0.36, 0.07, 0.022, '#3a4240', { rough: 0.45, metal: 0.4 });
      luzesChao.push([x, z]);
    };
    const luzesChao = [], juntaLuz = () => {   // os clarões e as lentes de todas as luzes do jardim numa malha cada
      if (!luzesChao.length) return; const plano = new T3.PlaneGeometry(1.5, 1.5), lente = new T3.CylinderGeometry(0.034, 0.034, 0.06, 12); plano.rotateX(-Math.PI / 2);
      const junta = (q, y) => { const pos = [], nor = [], uv = [], ind = [], P = q.attributes; luzesChao.forEach(([x, z]) => { const b = pos.length / 3; for (let i = 0; i < P.position.count; i++) { pos.push(P.position.getX(i) + x, P.position.getY(i) + y, P.position.getZ(i) + z); nor.push(P.normal.getX(i), P.normal.getY(i), P.normal.getZ(i)); uv.push(P.uv.getX(i), P.uv.getY(i)); } q.index.array.forEach(i => ind.push(i + b)); }); const o = new T3.BufferGeometry(); o.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); o.setIndex(ind); return o; };
      const cone = malha(junta(lente, 0.33), material('#fff2cf', { emis: 0xffd98a, emisI: 0.5 }), g, false);
      const brilho = new T3.Mesh(junta(plano, 0.02), new T3.MeshBasicMaterial({ color: 0xffc77a, alphaMap: texBlob(), transparent: true, opacity: 0, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor }));
      brilho.renderOrder = 1; brilho.raycast = () => {}; g.add(brilho); luminarias.push({ brilho, cone });
    };
    const canteiroChao = (x, z, w, d, plantas) => {   // terra, bordadura de pedrinhas e plantas ao longo do lado maior
      const emX = w > d, L = Math.max(w, d), e = Math.min(w, d);
      chaoRua(g, x, z, -0.016, w, d, '#7a5236', 'ruaTerra', 0.9);
      const n = Math.floor(L / 0.17); for (let i = 0; i <= n; i++) [0, 1].forEach(l => { const p = malha(GEO_PEDRA, material(['#aaa294', '#958d7e', '#bcb4a5'][(i + l) % 3], { rough: 0.95 }), g, false), k = i / n * L; p.scale.set(0.075 + acaso() * 0.02, 0.07, 0.055 + acaso() * 0.015); p.position.set(emX ? x + k : x + l * w, -0.005, emX ? z + l * d : z + k); p.rotation.y = acaso() * 3; });
      for (let k = 0.26, i = 0; k < L - 0.15; k += 0.4, i++) { const t2 = e / 2 + (i % 2 ? 0.05 : -0.05), px = emX ? x + k : x + t2, pz = emX ? z + t2 : z + k; plantas(i, px, pz); }
    };
    const mistura3 = (i, x, z) => [() => hortensia(x, z, ['#e58fb6', '#f0aecb', '#d873a2']), () => lavanda(x, z), () => capim(x, z, 1.15), () => lavanda(x, z), () => hortensia(x, z, ['#7fa4e0', '#9bbbee', '#6b8fd0']), () => capim(x, z, 1)][i % 6]();
    const latZ0 = z0 + 0.4, latZ1 = zc - 0.5, xCant = ix1 - 1.28;
    if (latZ1 - latZ0 > 1) canteiroChao(xCant, latZ0, 0.46, latZ1 - latZ0, mistura3);                                 // lateral direita, junto da sebe
    canteiroChao(x0 + 0.6, iz0 + 0.86, Math.max(1.2, x1 - x0 - 1.2), 0.46, (i, x, z) => mistura3(i + 2, x, z));        // fundos
    const xPed = x1 + ESP + 0.85; for (let z = z0 + 0.5, i = 0; z < zc - 0.4; z += 0.56, i++) { const p = malha(GEO_PEDRA, material(['#a39b8c', '#938b7c', '#b0a899'][i % 3], { rough: 0.95 }), g, false); p.scale.set(0.2, 0.03, 0.17); p.position.set(xPed + (i % 2 ? 0.07 : -0.05), -0.024, z); p.rotation.y = acaso() * 3; }
    [0.2, 0.5, 0.8].forEach(k => luzJardim(xCant - 0.13, latZ0 + (latZ1 - latZ0) * k)); luzJardim(x0 + 0.5, iz0 + 1.45); luzJardim(x1 - 0.5, iz0 + 1.45);
    // canteiros com árvore e flores na calçada da frente
    const canteiro = (x) => {
      caixa(g, x - 0.38, zc + 0.27, -0.06, 0.76, 0.76, 0.1, '#9c8f7a', sem); caixa(g, x - 0.32, zc + 0.33, -0.06, 0.64, 0.64, 0.115, '#6b4a33', sem);
      for (let i = 0; i < 9; i++) {   // v2.58: moitinhas verdes com flores de pétalas (antes eram bolas claras)
        const a = i / 9 * Math.PI * 2 + acaso() * 0.3, r = 0.2 + acaso() * 0.05, px = x + Math.cos(a) * r, pz = zc + 0.65 + Math.sin(a) * r;
        folhagem(px, 0.07, pz, 0.075 + acaso() * 0.02, ['#5a9845', '#6cad52', '#4e8a3c'][i % 3], 0.8, false);
        const cf = ['#f06fa4', '#ffcf3a', '#fbfbf6', '#a678ea'][i % 4];
        for (let k = 0; k < 5; k++) { const p = mini(GEO_GOTA, cf); p.scale.set(0.021, 0.012, 0.021); p.position.set(px + Math.cos(k * 1.257) * 0.022, 0.142, pz + Math.sin(k * 1.257) * 0.022); }
        const m = mini(GEO_GOTA, i % 4 === 1 ? '#c9702a' : '#ffd23e'); m.scale.setScalar(0.014); m.position.set(px, 0.15, pz);
      }
      arvore(x, zc + 0.65, 1.55);   // v2.41: ~2,9 m
    };
    // poste: base, coluna, braço até a rua e luminária que acende à noite (com mancha de luz no chão)
    const matPoste = material('#34403f', { rough: 0.45, metal: 0.45 });
    const matLuz = material('#fff2cf', { emis: 0xffd98a, emisI: 0.5 });
    const poste = (x) => {
      caixa(g, x - 0.1, zc + 0.95, -0.065, 0.2, 0.2, 0.14, '#34403f', { rough: 0.45, metal: 0.45 });
      const HP = 3.4;   // v2.41: poste em escala de rua (antes 2,2 m, pouco mais alto que uma pessoa)
      const p = malha(GEO.cil, matPoste, g, true); p.scale.set(0.055, HP, 0.055); p.position.set(x, HP / 2 - 0.05, zc + 1.05);
      const anel = malha(GEO.cil, matPoste, g, false); anel.scale.set(0.08, 0.08, 0.08); anel.position.set(x, 0.4, zc + 1.05);
      const topo = malha(GEO.esferaLow, matPoste, g, false); topo.scale.setScalar(0.07); topo.position.set(x, HP, zc + 1.05);
      caixa(g, x - 0.03, zc + 1.05, HP - 0.15, 0.06, 0.55, 0.06, '#34403f', { rough: 0.45, metal: 0.45, sombra: false });
      const mao = malha(GEO.box, matPoste, g, false); mao.scale.set(0.04, 0.04, 0.38); mao.position.set(x, HP - 0.42, zc + 1.2); mao.rotation.x = -0.75;
      caixa(g, x - 0.2, zc + 1.42, HP - 0.26, 0.4, 0.4, 0.12, '#2a3332', { rough: 0.45, metal: 0.45 });
      const vidro = malha(GEO.box, matLuz, g, false); vidro.scale.set(0.34, 0.035, 0.32); vidro.position.set(x, HP - 0.275, zc + 1.62);
      const brilho = new T3.Mesh(GEO.plano, new T3.MeshBasicMaterial({ color: 0xffc77a, alphaMap: texBlob(), transparent: true, opacity: 0, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor }));   // v2.42: não escreve alfa (fora da maquete virava mancha branca)
      brilho.rotation.x = -Math.PI / 2; brilho.scale.set(3.6, 3.6, 1); brilho.position.set(x, 0.012, zc + 1.6); brilho.renderOrder = 1; brilho.raycast = () => {};
      g.add(brilho); luminarias.push({ brilho, cone: vidro });
      // halo em volta da lâmpada: de cima a lente fica escondida, então o brilho mostra que o poste está aceso
      const halo = new T3.Sprite(new T3.SpriteMaterial({ color: 0xffd98a, map: texBlob(), transparent: true, opacity: 0, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor }));
      halo.scale.set(1.1, 1.1, 1); halo.position.set(x, HP - 0.29, zc + 1.62); halo.renderOrder = 2; halo.raycast = () => {};
      g.add(halo); luminarias.push({ brilho: halo, halo: true });
    };
    // mobiliário da calçada
    const banco = (x) => {   // de costas para a loja, olhando a rua
      const z = zc + 0.16, mad = { rough: 0.7 };
      [0, 0.13, 0.26].forEach(dz => caixa(g, x, z + 0.1 + dz, 0.42, 1.5, 0.11, 0.045, '#b07a45', mad));   // v2.41: assento a 45 cm, banco de 1,5 m
      [0.58, 0.74].forEach(h => caixa(g, x, z + 0.06, h, 1.5, 0.04, 0.1, '#b07a45', mad));
      [0.1, 1.34].forEach(dx => { caixa(g, x + dx, z + 0.1, -0.065, 0.06, 0.36, 0.49, '#2f3638', { rough: 0.5, metal: 0.4 }); caixa(g, x + dx, z + 0.04, 0.36, 0.06, 0.06, 0.5, '#2f3638', { rough: 0.5, metal: 0.4 }); });
    };
    const lixeira = (x) => {
      const z = zc + 0.3;
      cilindro(g, x, z, -0.065, 0.19, 0.8, '#3f7656', { rough: 0.55 });   // v2.41: ~85 cm
      cilindro(g, x, z, 0.12, 0.192, 0.035, '#2f5a42', { rough: 0.55, sombra: false }); cilindro(g, x, z, 0.52, 0.192, 0.035, '#2f5a42', { rough: 0.55, sombra: false });
      cilindro(g, x, z, 0.72, 0.205, 0.06, '#2b3436', { rough: 0.5, metal: 0.3 });
      esfera(g, x, z, 0.78, 0.175, '#2b3436', { rough: 0.5, metal: 0.3, sz: 0.35 });
    };
    const hidrante = (x) => {
      const z = zc + 1.1, cor = '#d8432f', o = { rough: 0.45 };
      cilindro(g, x, z, -0.065, 0.15, 0.1, cor, o); cilindro(g, x, z, 0.0, 0.105, 0.48, cor, o);   // v2.41: ~70 cm
      cilindro(g, x, z, 0.42, 0.13, 0.07, cor, o); esfera(g, x, z, 0.5, 0.11, cor, o);
      cilindro(g, x, z, 0.6, 0.035, 0.06, '#b8b8b0', { rough: 0.4, metal: 0.5, sombra: false });
      [-1, 1].forEach(s2 => { const b = cilindro(g, x + s2 * 0.14, z, 0.31, 0.045, 0.08, '#b8b8b0', { rough: 0.4, metal: 0.5, sombra: false }); b.rotation.z = Math.PI / 2; b.position.y = 0.31; });
    };
    const placaRua = (x) => {
      const z = zc + 1.12;
      cilindro(g, x, z, -0.065, 0.035, 2.45, '#3c4a48', { rough: 0.45, metal: 0.4 });   // v2.41: placa acima da cabeça (antes na altura do rosto)
      const pl = caixa(g, x - 0.04, z - 0.6, 2.38, 0.04, 1.2, 0.26, '#2f7d57', { sombra: false, rough: 0.5 });
      quadroVivo('placaRuaImperio', 512, 112, c => {
        c.fillStyle = '#2f7d57'; c.fillRect(0, 0, 512, 112); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(9, 9, 494, 94);
        c.fillStyle = '#ffffff'; c.font = '700 52px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Av. do Império', 256, 58);
      })(pl);
    };
    const span = ix1 - ix0;
    const canteirosX = [ix0 + span * 0.2, ix0 + span * 0.86]; canteirosX.forEach(canteiro); poste(ix0 + span * 0.42); poste(ix1 - 1.5);   // v2.42: a luz no chão fica dentro da maquete
    banco(ix0 + span * 0.55); lixeira(ix0 + span * 0.27); lixeira(ix0 + span * 0.55 + 1.8); hidrante(ix0 + span * 0.66); placaRua(ix0 + 0.35);
    // carros: carroceria, cabine com vidros, rodas com calota, faróis, lanternas e para-choques
    const matFarol = material('#fff4c2', { emis: 0xfff0b0, emisI: 0.5, sombra: false });
    const matLanterna = material('#e0453a', { emis: 0xff3020, emisI: 0.35 });
    // v2.58: carro com perfil de verdade (capô, para-brisa inclinado, porta-malas), caixas de roda, portas, maçanetas, grade e placa.
    // Antes a lataria tapava o para-brisa e o vidro de trás.
    const carro = (cor, luxo) => {
      const c = new T3.Group(), lat = { rough: luxo ? 0.25 : 0.42, metal: luxo ? 0.5 : 0.12 }, preto = { rough: 0.6 }, cromo = { rough: 0.3, metal: 0.6 };
      const mC = material(cor, lat), mE = material(corDeTom(cor, 0.62), lat), mV = material('#2b4056', { rough: 0.12, metal: 0.3 });
      const poe = (geo, mat, x = 0, y = 0, z = 0) => { const m = malha(geo, mat, c, true); m.position.set(x, y, z); return m; };
      // carroceria: frente em +z; arcos das rodas recortados no próprio perfil
      poe(perfilCarro([[-0.78, 0.12], [-0.69, 0.12], [-0.33, 0.12, -0.51, 0.12, 0.18], [0.33, 0.12], [0.69, 0.12, 0.51, 0.12, 0.18], [0.78, 0.12], [0.8, 0.2], [0.785, 0.27, 0.81, 0.25], [0.4, 0.335, 0.62, 0.325], [-0.5, 0.345], [-0.76, 0.33, -0.7, 0.345], [-0.8, 0.22, -0.8, 0.32]], 0.36, 0.022), mC);
      poe(perfilCarro([[0.44, 0.33], [0.17, 0.535, 0.24, 0.51], [-0.3, 0.54, -0.04, 0.565], [-0.56, 0.335, -0.42, 0.5]], 0.305, 0.03), mC);   // cabine
      poe(perfilCarro([[0.455, 0.35], [0.2, 0.542, 0.262, 0.522], [0.1, 0.45], [0.3, 0.35]], 0.262, 0.006), mV);        // para-brisa
      poe(perfilCarro([[-0.33, 0.549], [-0.57, 0.356, -0.442, 0.517], [-0.42, 0.356], [-0.25, 0.5]], 0.262, 0.006), mV);   // vidro de trás
      poe(perfilCarro([[0.375, 0.354], [0.165, 0.507, 0.225, 0.492], [0.005, 0.522, 0.1, 0.52], [0.005, 0.354]], 0.313, 0.004), mV);     // vidros das portas
      poe(perfilCarro([[-0.035, 0.354], [-0.035, 0.524], [-0.285, 0.51, -0.15, 0.527], [-0.475, 0.354, -0.375, 0.478]], 0.313, 0.004), mV);
      [-1, 1].forEach(s => {
        [0.29, -0.09, -0.36].forEach(z => caixa(c, s * 0.361 - 0.002, z, 0.15, 0.004, 0.006, 0.18, corDeTom(cor, 0.5), { sombra: false }));   // vincos das portas
        [0.0, -0.31].forEach(z => caixa(c, s * 0.366 - 0.006, z, 0.292, 0.012, 0.06, 0.012, '#c9ced6', { ...cromo, sombra: false }));   // maçanetas
        caixa(c, s * 0.362 - 0.004, -0.31, 0.125, 0.008, 0.62, 0.028, '#2a2e35', { ...preto, sombra: false });                 // friso de baixo
        caixa(c, s * 0.375 - 0.035, 0.27, 0.352, 0.07, 0.04, 0.045, cor, lat);                                                  // retrovisor
      });
      caixa(c, -0.355, 0.775, 0.1, 0.71, 0.05, 0.085, '#2d3138', preto); caixa(c, -0.355, -0.825, 0.1, 0.71, 0.05, 0.085, '#2d3138', preto);   // para-choques
      caixa(c, -0.13, 0.8, 0.205, 0.26, 0.024, 0.05, '#20242a', { ...preto, sombra: false }); [0.218, 0.236].forEach(z => caixa(c, -0.125, 0.815, z, 0.25, 0.012, 0.005, '#aeb4bd', { ...cromo, sombra: false }));   // grade
      [[0.823, 0.012], [-0.835, 0.012]].forEach(([z, d]) => { caixa(c, -0.075, z, 0.122, 0.15, d, 0.045, '#f2f3f0', { sombra: false }); caixa(c, -0.075, z - 0.0005, 0.157, 0.15, d + 0.001, 0.011, '#2f5fae', { sombra: false }); });   // placas
      caixa(c, -0.012, -0.82, 0.3, 0.024, 0.02, 0.012, '#c9ced6', { ...cromo, sombra: false });
      [-1, 1].forEach(s => [-0.51, 0.51].forEach(z => {   // rodas com pneu, aro e raios
        poe(GEO.cil, material('#1b1e23', { rough: 0.85 }), s * 0.3, 0.145, z).scale.set(0.146, 0.11, 0.146); c.children[c.children.length - 1].rotation.z = Math.PI / 2;
        const aro = poe(GEO.cil, material('#c4c9d1', cromo), s * 0.357, 0.145, z); aro.scale.set(0.094, 0.012, 0.094); aro.rotation.z = Math.PI / 2; aro.castShadow = false;
        for (let k = 0; k < 5; k++) { const v = poe(GEO.box, material('#4a505a', preto), s * 0.364, 0.145 + Math.cos(k * 1.2566) * 0.055, z + Math.sin(k * 1.2566) * 0.055); v.scale.set(0.006, 0.034, 0.03); v.rotation.x = k * 1.2566; v.castShadow = false; }
      }));
      if (luxo) caixa(c, -0.36, -0.3, 0.2, 0.72, 0.6, 0.008, '#d8b45e', { ...cromo, sombra: false });
      fundir(c);
      c.userData.escala = 2.2; c.scale.setScalar(2.2);   // v2.41: carro em escala de gente
      [-0.265, 0.265].forEach(dx => { const f = malha(GEO.box, matFarol, c, false); f.scale.set(0.135, 0.048, 0.03); f.position.set(dx, 0.235, 0.808); });
      [-0.27, 0.27].forEach(dx => { const f = malha(GEO.box, matLanterna, c, false); f.scale.set(0.12, 0.05, 0.03); f.position.set(dx, 0.262, -0.808); });
      fundir(c, null, true);
      g.add(c);
      return c;
    };
    const zVaga = zr + 0.12 + VAGA / 2;
    const estacionar = (c, x) => { c.position.set(x, -0.025, zVaga); c.rotation.y = Math.PI / 2; };   // v2.42: paralelo à calçada, dentro da vaga (antes ficava atravessado e invadia a pista)
    if (vagas[0] !== undefined) estacionar(carro('#d9604f'), vagas[0] + VG / 2);
    // o carro de luxo fica na segunda vaga; o azul só aparece se sobrar uma vaga depois dela
    if (st.carro && vagas.length > 1) estacionar(carro('#1f2230', true), vagas[1] + VG / 2);
    if (vagas.length > 2) { const c = carro('#3c9aa5'); estacionar(c, vagas[vagas.length - 1] + VG / 2); c.rotation.y = -Math.PI / 2; }
    // um carro passa pela pista de lá de tempos em tempos (aparece e some nas bordas da maquete)
    const passa = carro('#f2c230'), zPista = (meioRua + iz1) / 2, ida = ix1 - ix0 - 3.2, CICLO = 17, ANDA = 0.5;
    passa.rotation.y = Math.PI / 2; passa.position.set(ix0, -0.025, zPista);
    const fase0 = acaso() * CICLO;
    animar.push(() => {
      const f = ((t + fase0) % CICLO) / CICLO;
      if (f > ANDA) { passa.visible = false; return; }
      const k = f / ANDA, s = Math.max(0.001, Math.min(1, k / 0.05, (1 - k) / 0.05));
      passa.visible = true; passa.position.x = ix0 + 1.6 + ida * k; passa.scale.setScalar(s * 2.2);
    });
    // v2.43: gente passando na calçada (uma em cada sentido, cada uma no seu ritmo); some e aparece nas pontas da maquete
    [
      { pele: '#e0ac69', cabelo: '#3b2a1e', estilo: 'rabo', camisa: '#d9604f', calca: '#2f3b52', zc: zc + 0.71, dir: 1, ciclo: 23 },
      { pele: '#8d5524', cabelo: '#1d1a18', estilo: 'curto', camisa: '#3f7fbf', calca: '#3d3d46', zc: zc + 0.8, dir: -1, ciclo: 29 },
    ].forEach((p, n) => {
      const m = criarPessoa({ pele: p.pele, cabelo: p.cabelo, estilo: p.estilo, camisa: p.camisa, calca: p.calca, corpo: 1 });
      pai.add(m.g); m.g.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const a0 = ix0 + 0.4, vai = ix1 - ix0 - 0.8, VEL = 1.15, f0 = acaso() * p.ciclo, dura = vai / VEL;
      animar.push(() => {
        const s0 = (t + f0) % p.ciclo;
        if (s0 > dura) { m.g.visible = false; return; }
        const k = s0 / dura, x = p.dir > 0 ? a0 + vai * k : a0 + vai * (1 - k), e = Math.max(0.001, Math.min(1, k / 0.04, (1 - k) / 0.04));
        // desvia dos canteiros das árvores (o resto da calçada tem banco e lixeira de um lado, postes e hidrante do outro)
        const desvio = canteirosX.reduce((d, cx) => Math.max(d, Math.max(0, 1 - Math.abs(x - cx) / 0.95)), 0);
        m.g.visible = true; m.g.position.set(x, 0, p.zc + 0.42 * desvio * desvio * (3 - 2 * desvio)); m.g.scale.setScalar(e);
        m.andar(s0 * VEL * 4 + n); if (m.piscar) m.piscar(t, n * 3.1);
      });
    });
    fechaMini(); fundir(verde); fundir(verdeSem); juntaLuz();
    fundir(g);
    pai.add(g);
  }
  function reconstruir() {
    limparGrupo(grupoSala); montagem++;
    pickaveis = []; animar = []; voce = null; luminarias = []; arvoresCena = [];
    construirSala(grupoSala); soltarDesenhos();
    if (CLARO) try { construirEntorno(grupoSala); } catch (e) { console.warn("[iso3d] entorno:", e); }   // v1.87
    fundir(grupoSala);   // paredes, janelas e acabamentos viram poucas malhas
    OBJETOS.filter(o => !(o.tralha && rep('tralhas')) && !(o.naMesa && !mesaTioAtual())).forEach(o => {
      const g = new T3.Group(); g.userData.id = o.id; g.userData.fixo = !!o.fixo;
      const nAnim = animar.length;
      o.d(g);
      if (o.naMesa) {   // acompanha a mesa do tio: leva da posição original para onde ela está agora
        const mt = mesaTioAtual(), giro = new T3.Group(), base = new T3.Group();
        g.position.set(-3, 0, -2); giro.add(g); girarGrupo(giro, mt.rot, 3, 2);
        base.add(giro); base.position.set(mt.x, 0, mt.y);
        grupoSala.add(base);
      } else grupoSala.add(g);
      if (animar.length === nAnim) fundir(g);
      if (o.base) grupoSala.add(sombraContato(...o.base));
      if (!o.fixo) pickaveis.push(g);
    });
    moveisMontados = new Map();
    montarMoveis(st.moveis.map((mv, i) => [mv, i]));
    mudancaG = null; montarMudanca();   // o grupo antigo já saiu com a limpeza da sala
    // v1.86: entregas — área marcada no chão; a caminho = móvel transparente; chegou = caixa de papelão
    caixasEntrega = [];
    (st.entregas || []).forEach(en => {
      const def = defMovel(en.tipo); if (!def) return;
      const g = new T3.Group(), [w, d] = tamanho(def, en.rot);
      (typeof quadradosMovel === 'function' ? quadradosMovel(def, en.rot) : [[0, 0]]).forEach(([i, j]) =>
        caixa(g, i + 0.05, j + 0.05, 0.012, 0.9, 0.9, 0.008, '#f2b632', { opac: 0.75, sombra: false, emis: 0xf2a91e, emisI: 0.45 }));
      if (!en.chegou) g.add(construirMovel(en.tipo, en.rot, { fantasma: true, mv: {} }));
      else {
        const s = Math.min(0.9, Math.max(0.5, Math.min(w, d) * 0.62)), h = s * 0.72, cxa = new T3.Group();
        caixa(cxa, -s / 2, -s / 2, 0, s, s, h, '#a8692f', { rough: 0.9 });
        caixa(cxa, -0.045, -s / 2 - 0.004, h - 0.002, 0.09, s + 0.008, 0.008, '#ead9ac', { sombra: false });          // fita em cima
        caixa(cxa, -0.045, s / 2 - 0.002, h * 0.55, 0.09, 0.008, h * 0.45 + 0.004, '#ead9ac', { sombra: false });    // fita descendo na frente
        caixa(cxa, s / 2 - 0.002, -0.13, h * 0.35, 0.006, 0.26, 0.16, '#f7f3ea', { sombra: false });                 // etiqueta
        caixa(cxa, s / 2 + 0.002, -0.1, h * 0.45, 0.004, 0.2, 0.018, '#2b2d42', { sombra: false });
        cxa.position.set(w / 2, 0, d / 2);
        if (typeof contornar === 'function' && TOON) contornar(cxa);
        g.add(cxa); g.add(sombraContato(w / 2, d / 2, s + 0.3, s + 0.3, 0.5));
        caixasEntrega.push({ g: cxa, fase: (en.x * 7 + en.y * 3) % 6 });
      }
      g.position.set(en.x, 0, en.y);
      grupoSala.add(g);
    });
    decoracaoTema(st.tema);
    atualizarParedes();
    // grade da obra
    limparGrupo(grupoGrade);
    const linhaGrade = { opac: 0.7, sombra: false, emis: 0xffffff, emisI: 0.5 };
    for (let gx = 0; gx <= W; gx++) caixa(grupoGrade, gx - 0.015, 0, 0.008, 0.03, D, 0.004, '#ffffff', linhaGrade);
    for (let gy = 0; gy <= D; gy++) caixa(grupoGrade, 0, gy - 0.015, 0.008, W, 0.03, 0.004, '#ffffff', linhaGrade);
    lotesR.forEach(([lx, ly]) => {
      for (let k = 0; k <= 4; k++) {
        caixa(grupoGrade, lx + k - 0.015, ly, 0.008, 0.03, 4, 0.004, '#ffffff', linhaGrade);
        caixa(grupoGrade, lx, ly + k - 0.015, 0.008, 4, 0.03, 0.004, '#ffffff', linhaGrade);
      }
    });
    const pyG = Number.isInteger(st.porta) ? st.porta : 5;
    [[0, pyG - 1], [0, pyG]].forEach(([gx, gy]) => caixa(grupoGrade, gx, gy, 0.012, 1, 1, 0.005, '#ff9f1c', { opac: 0.45, sombra: false }));
    sujo = false; moveisSujos = false;
  }

  // v1.96: cada móvel montado fica guardado pela sua "foto" (JSON do móvel), com as animações e a luz que criou.
  // Colocar, mover, girar ou tirar um móvel só monta/desmonta aquele móvel, sem refazer paredes, piso e rua.
  let moveisMontados = new Map(), moveisSujos = false, assinaturaMoveis = '';
  const chavePop = mv => mv.tipo + '|' + mv.x + '|' + mv.y + '|' + (mv.rot || 0);
  function montarMoveis(lista) {
    const novos = [], montados = [];
    lista.forEach(([mv, i]) => {
      const a0 = animar.length;
      const g = construirMovel(mv.tipo, mv.rot, { mv }), def = defMovel(mv.tipo);
      if (def && !def.piso && !def.divisoria) {   // parede já tem sombra própria (fica na borda, não no meio)
      const [w, d] = tamanho(def, mv.rot); g.add(sombraContato(w / 2, d / 2, w + 0.35, d + 0.35, 0.5)); }
      let lum = null;
      const LUZ_NOITE = { luminaria: 3.4, arco: 3, luminariaArco: 3, luminariaGlobos: 3.6, posteJardim: 3.4, aparadorAbajur: 2.8, lanternaPedra: 2.4, lareira: 3.2, abajurLateral: 2.8, luminariaTripe: 3.4 };   // v2.65: antes só a luminária de pé clareava o chão
      if (LUZ_NOITE[mv.tipo]) {   // acende de verdade no fim do dia
        // v1.96: em vez de uma luz de verdade (que obriga o 3D a recompilar todos os materiais, um travamento de segundos),
        // uma mancha de luz quente no chão em volta, que acende à noite
        const brilho = new T3.Mesh(GEO.plano, new T3.MeshBasicMaterial({ color: 0xffc77a, alphaMap: texBlob(), transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending }));
        brilho.rotation.x = -Math.PI / 2; const [lw, ld] = def ? tamanho(def, mv.rot) : [1, 1]; brilho.scale.set(LUZ_NOITE[mv.tipo], LUZ_NOITE[mv.tipo], 1); brilho.position.set(lw / 2, 0.012, ld / 2); brilho.renderOrder = 1; brilho.raycast = () => {};
        g.add(brilho);
        lum = { brilho, cone: g.children[0].children.find(c => c.geometry === GEO.cone) }; luminarias.push(lum);
      }
      g.position.set(mv.x, 0, mv.y); g.userData.id = 'm' + i;
      grupoSala.add(g); pickaveis.push(g);
      // v1.97: item de luxo solta uma estrelinha dourada de vez em quando
      if (typeof DECORACAO === 'object' && DECORACAO[mv.tipo] >= 0.06 && def) brilhoLuxo(g, def, mv);
      const e = { g, lum, anims: animar.slice(a0) };
      const k = JSON.stringify(mv); if (!moveisMontados.has(k)) moveisMontados.set(k, []); moveisMontados.get(k).push(e);
      // v1.95: móvel que acabou de ser colocado (ou movido/girado) entra com um "pop"
      const chave = chavePop(mv);
      if (chavesAntes && !chavesAntes.has(chave) && def) novos.push(chave);
      if (def) montados.push({ g, mv, def, chave, e });
    });
    // o pop anda por quadro (montar leva um tempinho e "comeria" a animação); remontado logo em seguida, continua de onde estava
    if (novos.length <= 3) novos.forEach(c => popsAtivos.set(c, 0));
    for (const [c, feito] of popsAtivos) if (feito > 0.8) popsAtivos.delete(c);
    montados.forEach(({ g, mv, def, chave, e }) => {
      if (!popsAtivos.has(chave)) return;
      const a0 = animar.length; e.poeira = popMovel(g, mv, def, chave); e.anims.push(...animar.slice(a0));
    });
    chavesAntes = new Set(st.moveis.map(chavePop));
  }
  let TEX_BRILHO = null;
  function brilhoLuxo(g, def, mv) {
    if (!TEX_BRILHO) {
      const c = novaTela(64, 64), x = c.getContext('2d');
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,248,214,1)'); gr.addColorStop(0.25, 'rgba(255,214,102,.9)'); gr.addColorStop(1, 'rgba(255,190,60,0)');
      x.fillStyle = gr; x.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 6 : 31; x[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      x.closePath(); x.fill();
      TEX_BRILHO = compartilhar(new T3.CanvasTexture(c)); TEX_BRILHO.encoding = T3.sRGBEncoding;
    }
    const sp = new T3.Sprite(new T3.SpriteMaterial({ map: TEX_BRILHO, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    sp.raycast = () => {}; sp.visible = false; g.add(sp);
    const caixaG = new T3.Box3().setFromObject(g), alto = Math.max(0.4, caixaG.max.y);
    const [w, d] = tamanho(def, mv.rot), seed = (mv.x * 7.3 + mv.y * 3.1) % 5, PER = 3.6;
    animar.push(() => {
      const ciclo = (t + seed) / PER, k = (ciclo % 1) * PER / 0.7;   // 0,7 s acesa a cada 3,6 s
      if (k >= 1) { sp.visible = false; return; }
      const n = Math.floor(ciclo);
      if (!sp.visible) sp.position.set(w * (0.2 + 0.6 * ((n * 0.618) % 1)), alto * (0.75 + 0.2 * ((n * 0.37) % 1)), d * (0.2 + 0.6 * ((n * 0.41) % 1)));
      sp.visible = true;
      const s = Math.sin(k * Math.PI) * 0.42; sp.scale.set(s, s, 1); sp.material.rotation = k * 1.2;
    });
  }
  // v2.44: logo depois da faxina, a sala vazia ganha caixas de mudança arrumadas e um vasinho novo
  // (somem quando chegam os primeiros móveis ou quando algo é posto em cima delas)
  const MUDANCA = [[0.6, 0.2, 1.9, 1.0], [7.85, 0.25, 8.65, 0.95]];   // áreas [x0, y0, x1, y1]
  let mudancaG = null;
  function montarMudanca() {
    if (mudancaG) { grupoSala.remove(mudancaG); descartar(mudancaG); mudancaG = null; }
    if (!rep('tralhas')) return;
    const reais = st.moveis.filter(mv => { const d = defMovel(mv.tipo); return d && !d.piso && !d.divisoria; });
    if (reais.length >= 4) return;
    const tampa = ([x0, y0, x1, y1]) => [...st.moveis, ...(st.entregas || [])].some(mv => {
      const d = defMovel(mv.tipo); if (!d) return false; const [w, dd] = tamanho(d, mv.rot);
      return mv.x < x1 && mv.x + w > x0 && mv.y < y1 && mv.y + dd > y0;
    });
    const g = new T3.Group(), papelao = { rough: 0.9, quina: 0.01 }, fita = '#e9d6a4', sem = { sombra: false };
    const cx = (x, y, z, s, h, cor, giro) => {
      const b = new T3.Group(); b.position.set(x, z, y); b.rotation.y = giro || 0; g.add(b);
      caixa(b, -s / 2, -s / 2, 0, s, s, h, cor, papelao);
      caixa(b, -0.04, -s / 2 - 0.003, h - 0.002, 0.08, s + 0.006, 0.006, fita, sem);                // fita em cima
      caixa(b, -0.04, s / 2 - 0.002, h * 0.6, 0.08, 0.006, h * 0.4 + 0.004, fita, sem);            // fita descendo
      caixa(b, s / 2 - 0.002, -s * 0.28, h * 0.42, 0.005, s * 0.42, h * 0.26, '#f7f3ea', sem);     // etiqueta
      caixa(b, s / 2 + 0.002, -s * 0.22, h * 0.52, 0.004, s * 0.3, 0.016, '#3a3d52', sem);         // "escrito à mão"
      caixa(b, s / 2 + 0.002, -s * 0.22, h * 0.47, 0.004, s * 0.2, 0.012, '#3a3d52', sem);
    };
    if (!tampa(MUDANCA[0])) {
      cx(1.0, 0.58, 0, 0.66, 0.48, '#b7834a', 0.08);
      cx(1.02, 0.6, 0.48, 0.5, 0.36, '#c79a5b', -0.18);
      cx(1.62, 0.5, 0, 0.42, 0.28, '#c08d52', 0.35);
      g.add(sombraContato(1.05, 0.6, 0.8, 0.8, 0.45));
    }
    if (!tampa(MUDANCA[1])) {   // vasinho novo, com folhas verdes (o seco de antes foi para o lixo)
      const x = 8.25, y = 0.6;
      cilindro(g, x, y, 0, 0.17, 0.3, '#e8e1d4', { geo: GEO.cone });
      cilindro(g, x, y, 0.29, 0.14, 0.02, '#4b3826');
      [[0, 0, 0.62, 0.14], [-0.1, 0.05, 0.5, 0.12], [0.1, -0.05, 0.52, 0.12], [0.03, 0.1, 0.44, 0.1]].forEach(([dx, dy, z, r], i) =>
        esfera(g, x + dx, y + dy, z, r, i % 2 ? '#5f9e4f' : '#4f8a43', { geo: GEO.esferaLow, flat: true }));
      g.add(sombraContato(x, y, 0.6, 0.6, 0.4));
    }
    if (!g.children.length) return;
    if (typeof contornar === 'function' && TOON) contornar(g);
    fundir(g); mudancaG = g; grupoSala.add(g);
  }
  // v2.44: comemoração no cenário — a equipe pula junto e, nos grandes momentos, sobem balões coloridos da sala
  let festaIni = -9, festaAte = -9, baloes = [], grupoFesta = null;
  const CORES_BALAO = ['#ff9f1c', '#2ea8e6', '#2fb36d', '#7b61ff', '#e84a5f', '#ffd166'];
  function festejar(forca = 1) {
    if (!renderer) return;
    const dur = forca >= 1 ? 2.4 : 1.6;
    festaIni = t; festaAte = t + dur;
    modelosEquipe.forEach((m, i) => { m.festa = { ini: t + i * 0.07, ate: t + dur, rep: true }; });
    if (forca < 1) return;
    if (!grupoFesta) { grupoFesta = new T3.Group(); scene.add(grupoFesta); }
    const n = (forca >= 2 ? 12 : 7) >> (qualidade === 'baixa' ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const b = new T3.Group(), cor = CORES_BALAO[i % CORES_BALAO.length];
      const corpo = esfera(b, 0, 0, 0.42, 0.24, cor, { sombra: false, sz: 1.18, rough: 0.35 });
      esfera(b, 0, 0, 0.14, 0.035, cor, { sombra: false });                                   // nózinho
      cilindro(b, 0, 0, -0.4, 0.005, 0.54, '#f5f0e6', { sombra: false });                     // cordinha
      const x = 1 + Math.random() * (tw() - 2), y = 1 + Math.random() * (td() - 2);
      b.position.copy(V(x, y, 0.4 + Math.random() * 0.5));
      grupoFesta.add(b);
      baloes.push({ g: b, ini: t + i * 0.12, vel: 1.1 + Math.random() * 0.6, fase: Math.random() * 6, y0: b.position.y });
    }
  }
  function animarFesta() {
    if (!baloes.length) return;
    baloes = baloes.filter(bl => {
      const k = t - bl.ini;
      if (k < 0) { bl.g.visible = false; return true; }
      bl.g.visible = true;
      if (k > 4.2) { grupoFesta.remove(bl.g); descartar(bl.g); return false; }
      bl.g.position.y = bl.y0 + bl.vel * k * (0.6 + 0.4 * Math.min(1, k));   // sobe acelerando um pouco
      bl.g.rotation.z = Math.sin(t * 2 + bl.fase) * 0.12; bl.g.rotation.x = Math.cos(t * 1.7 + bl.fase) * 0.1;
      const s = k < 0.25 ? k / 0.25 : k > 3.7 ? Math.max(0.01, (4.2 - k) / 0.5) : 1; bl.g.scale.setScalar(s);
      return true;
    });
  }
  function desmontarMovel(e) {
    grupoSala.remove(e.g); descartar(e.g);
    if (e.poeira) { grupoSala.remove(e.poeira); descartar(e.poeira); }
    const i = pickaveis.indexOf(e.g); if (i >= 0) pickaveis.splice(i, 1);
    if (e.lum) { const j = luminarias.indexOf(e.lum); if (j >= 0) luminarias.splice(j, 1); }
    if (e.anims.length) { const fora = new Set(e.anims); animar = animar.filter(f => !fora.has(f)); }
  }
  function atualizarMoveis() {
    const sobras = moveisMontados, faltam = [];
    moveisMontados = new Map();
    st.moveis.forEach((mv, i) => {
      const k = JSON.stringify(mv), lista = sobras.get(k);
      if (lista && lista.length) {   // continua igual: só acerta o número (a posição na lista pode ter mudado)
        const e = lista.shift(); e.g.userData.id = 'm' + i;
        if (!moveisMontados.has(k)) moveisMontados.set(k, []); moveisMontados.get(k).push(e);
      } else faltam.push([mv, i]);
    });
    sobras.forEach(lista => lista.forEach(desmontarMovel));
    montarMoveis(faltam);
    montarMudanca();
    moveisSujos = false;
  }
  // v1.95: "pop" de móvel novo — cresce do chão passando um tiquinho do tamanho e assenta, com uma nuvem de poeira
  function popMovel(g, mv, def, chave) {
    // o tempo do pop anda por quadro, no máximo 1/30 s de cada vez: montar a sala (lento) não "pula" a animação
    const [w, d] = tamanho(def, mv.rot), DUR = 0.5;
    let ultimo = null;
    const poeira = new T3.Mesh(GEO.plano, new T3.MeshBasicMaterial({ color: 0xffffff, alphaMap: texBlob(), transparent: true, opacity: 0, depthWrite: false }));
    poeira.rotation.x = -Math.PI / 2; poeira.position.set(mv.x + w / 2, 0.02, mv.y + d / 2); poeira.renderOrder = 2; poeira.raycast = () => {};
    grupoSala.add(poeira);
    const coloca = s => { g.scale.set(s, s, s); g.position.set(mv.x + (w / 2) * (1 - s), 0, mv.y + (d / 2) * (1 - s)); };
    const mola = k => k >= 1 ? 1 : 1 - Math.cos(k * Math.PI * 2.5) * Math.exp(-k * 5) * 0.6;   // sobe até ~1,08 e assenta
    coloca(mola(Math.min(1, (popsAtivos.get(chave) || 0) / DUR)));
    animar.push(() => {
      let feito = popsAtivos.get(chave) || 0;
      if (ultimo != null) feito += Math.min(1 / 30, Math.max(0, t - ultimo));
      ultimo = t; popsAtivos.set(chave, feito);
      const k = Math.min(1, feito / DUR);
      coloca(mola(k));
      const kp = Math.min(1, feito / 0.7);
      poeira.visible = kp < 1;
      poeira.scale.set((Math.max(w, d) + 0.4) * (0.6 + kp * 0.9), (Math.max(w, d) + 0.4) * (0.6 + kp * 0.9), 1);
      poeira.material.opacity = Math.sin(kp * Math.PI) * 0.55;
    });
    return poeira;
  }
  function reconstruirEquipe() {
    modelosEquipe.forEach(m => { grupoEquipe.remove(m.g); descartar(m.g); if (m.cadeira) { grupoEquipe.remove(m.cadeira); descartar(m.cadeira); } });
    modelosEquipe = st.funcionarios.map((f, i) => {
      const h = hashStr(f.cabelo + f.camisa + i);
      const esc = CLARO && f.escritorio;   // escritório: roupa colorida e, em parte do time, fone de ouvido
      const uni = (CLARO && UNIFORMES[f.ramo]) || {};   // v1.49: uniforme do ramo (freela mantém o colete laranja)
      // v1.94: sem uniforme do ramo, a equipe veste a cor da marca (cada empresa tem a sua); freela mantém o colete
      // v2.09: cor escolhida pelo jogador vale também nos ramos com uniforme próprio (o formato da roupa do ramo continua)
      const escolhida = !f.freela && CLARO && st.uniformeEscolhido && st.corMarca;
      const marca = escolhida || (!f.freela && !uni.camisa && !uni.camisas && CLARO && st.corMarca);
      const m = criarPessoa({ pele: f.pele, cabelo: f.cabelo, camisa: escolhida || (!f.freela && (uni.camisa || (uni.camisas && uni.camisas[(h >> 3) % uni.camisas.length]))) || marca || f.camisa, calca: uni.calca || CALCAS_EQ[h % CALCAS_EQ.length], estilo: ESTILOS_EQ[(h >> 2) % ESTILOS_EQ.length], corpo: 0.95 + (h % 4) * 0.06,
        altura: 0.94 + ((h >> 5) % 5) * 0.03, barba: BARBAS_EQ[(h >> 7) % BARBAS_EQ.length], roupa: f.freela ? undefined : uni.roupas ? uni.roupas[(h >> 9) % uni.roupas.length] : marca && !uni.camisa ? ['camiseta', 'social', 'camiseta', 'moletom'][(h >> 9) % 4] : undefined, logo: !!marca && !uni.kit,
        kit: f.freela ? null : uni.kit, avCintura: uni.avCintura, corCordao: st.corMarca,
        avental: uni.avental !== undefined ? uni.avental : !esc, crachaCor: '#ff9f1c', regata: uni.regata, toalha: uni.toalha, touca: uni.touca, bone: uni.bone, oculosProtecao: uni.oculosProtecao,
        extra: (uni.fones || (esc && h % 3 !== 0 && uni.fones !== false)) ? 'fones' : null, corExtra: '#2b2f36' });
      m.g.position.set(f.x + 0.5, 0, f.y + 0.5);
      m.g.rotation.y = f.olha != null ? f.olha : Math.PI / 4 + ((h % 5) - 2) * 0.15;   // de frente para o móvel que opera
      m.rotBase = m.g.rotation.y; m.posto = [f.x + 0.5, f.y + 0.5];
      if (f.sentado && f.olha != null) {   // v2.36: trabalha sentado numa cadeira de escritório, perto do tampo
        const fx = Math.sin(f.olha), fy = Math.cos(f.olha);
        const [dx, dy] = f.desloc || [0, 0];
        m.sentado = true; m.posto = [f.x + 0.5 + dx, f.y + 0.5 + dy];   // v2.37: o deslocamento já inclui a chegada perto da mesa
        m.g.position.set(m.posto[0], 0, m.posto[1]);
        const rot = (((Math.round((f.olha - Math.PI) / (Math.PI / 2))) % 4) + 4) % 4;
        m.cadeira = construirMovel('cadeira', rot);
        m.cadeiraBase = [f.x + dx - fx * SENTADO_MESA.recuo, f.y + dy - fy * SENTADO_MESA.recuo]; m.cadeiraF = [fx, fy];
        m.cadeira.position.set(m.cadeiraBase[0], 0, m.cadeiraBase[1]);
        grupoEquipe.add(m.cadeira);
      }
      m.g.userData.id = 'f' + i; m.fase = f.fase; m.oficio = OFICIO_MOVEL[f.movel] || OFICIOS[f.ramo] || (f.movel === 'bancada' ? 'dobrar' : 'digitar'); m.triste = f.triste;
      m.humor(f.triste ? 'cansado' : 'feliz');
      grupoEquipe.add(m.g);
      return m;
    });
  }
  // v2.22: o gesto de trabalho vem do móvel que a pessoa opera; sem móvel com gesto próprio, vale o do ramo
  const OFICIOS = { cafeteria: 'cafe', marmitas: 'panela', petshop: 'escovar', estetica: 'cabelo', academia: 'treinar', assistencia: 'ferramenta', lavanderia: 'dobrar', solar: 'ferramenta' };
  const OFICIO_MOVEL = {
    estacao: 'digitar', estacaoDev: 'digitar', mesa: 'digitar', mesaEmPe: 'digitar', mesaCriacao: 'digitar', caixa: 'digitar', reuniao: 'digitar', mesaSom: 'digitar',
    cafeteira: 'cafe', carrinhoCafe: 'cafe', fogao: 'panela', panelao: 'panela', seladora: 'dobrar', mesaEmbalagem: 'dobrar', mesaPassar: 'escovar',
    cadeira_salao: 'cabelo', lavatorio: 'escovar', maca: 'escovar', manicure: 'ferramenta', banheira: 'escovar', mesaTosa: 'escovar',
    estacaoSolda: 'ferramenta', bancadaInversor: 'ferramenta', lousaDigital: 'treinar',
  };
  const SENTADO_MESA = { recuo: 0.08, altura: 0.5, afasta: 0.3 };   // afasta: a cadeira rola para trás quando a pessoa levanta   // v2.36: a cadeira fica um pouco atrás de quem senta   // v2.36: quanto a pessoa e a cadeira chegam perto da mesa
  const CALCAS_EQ = ['#2f3b52', '#3d3d46', '#2b4c7e'];
  // v1.49: uniforme de cada ramo (ramos de escritório sem entrada usam roupa própria, sem avental)
  const UNIFORMES = {
    // v2.18: cada função ganhou uma peça própria (kit), para reconhecer o ramo de longe
    cafeteria:   { camisa: '#2f2a28', avental: '#b07a4f', kit: 'barista' },
    marmitas:    { camisa: '#f7f4ee', avental: '#2fb36d', touca: '#ffffff', kit: 'chef', avCintura: true },
    petshop:     { camisa: '#2ea8e6', avental: '#ffd166', bone: '#2ea8e6' },
    estetica:    { camisa: '#f28dba', avental: '#fbd3e3', kit: 'barbeiro' },
    academia:    { regata: true, toalha: '#ffffff', calca: '#1f2937', avental: false, kit: 'treino' },
    assistencia: { camisa: '#2b4c7e', calca: '#2b4c7e', oculosProtecao: true, avental: false, kit: 'tecnico' },
    lavanderia:  { camisa: '#bfe3f5', avental: '#2ea8e6' },
    estudio:     { fones: true },
    solar:       { camisa: '#2b4c7e', calca: '#3d4a5c', avental: false, kit: 'solar', fones: false },
    consultoria: { camisas: ['#2f3b52', '#3d3d46', '#4a5568', '#5b3a4a'], roupas: ['terno', 'social', 'terno', 'social'], fones: false },
    software:    { kit: 'cracha' },
    ecommerce:   { kit: 'cracha' },
    educacao:    { kit: 'cracha', roupas: ['social', 'camiseta', 'social', 'moletom'] },
  };
  const ESTILOS_EQ = ['curto', 'coque', 'longo', 'cacheado', 'careca', 'cachosLongos', 'rabo', 'trancas', 'afro', 'chanel', 'espetado', 'topete', 'meioPreso', 'raspado'];   // v1.94: todos os estilos
  const BARBAS_EQ = [null, null, null, 'cheia', null, 'bigode', null, 'cavanhaque'];

  function atualizarFantasma() {
    const f = st.fantasma, tile = st.tileHover;
    grupoFantasma.visible = !!(f && tile);
    if (!f || !tile) return;
    const def = defMovel(f.tipo), rotF = def && def.naParede ? (tile[0] === 0 && tile[1] > 0 ? 1 : 0) : f.rot, [w, d] = tamanho(def, rotF);   // v2.39: item de parede vira sozinho
    const ok = cb.podeColocar ? cb.podeColocar(tile[0], tile[1], w, d) : true;
    const chave = `${f.tipo}|${rotF}|${ok}`;
    if (chave !== assinaturaFantasma) {
      assinaturaFantasma = chave;
      limparGrupo(grupoFantasma);
      grupoFantasma.add(construirMovel(f.tipo, rotF, { fantasma: true, mv: { estilo: f.estilo } }));
      (typeof quadradosMovel === "function" ? quadradosMovel(def, rotF) : [[0, 0]]).forEach(([i, j]) =>   // só os quadrados que a peça usa (L, passagem)
        caixa(grupoFantasma, i + 0.04, j + 0.04, 0.015, 0.92, 0.92, 0.01, ok ? '#2fb36d' : '#e84a5f', { opac: 0.55, sombra: false, emis: ok ? 0x2fb36d : 0xe84a5f, emisI: 0.4 }));
    }
    grupoFantasma.position.set(tile[0], 0, tile[1]);
  }

  // ---------- clientes andando ----------
  let portaT = 0;
  const linhaPorta = () => (Number.isInteger(st.porta) ? st.porta : 5) + 0.3;
  const chegaNaPorta = (x, y) => x < 1.7 && Math.abs(y - linhaPorta()) < (x < 0 ? 2.2 : 1.1);
  // v2.53: a pessoa para na frente do assento, vira de costas e só então senta indo para trás (antes andava para dentro do móvel)
  const kSenta = resta => resta > 0 ? lim01((1 - resta / TEMPO_SENTAR - 0.3) / 0.7) : 1, kLevanta = resta => lim01(resta / TEMPO_SENTAR / 0.85);
  const poeNoAssento = (p, l, k) => { const e = suaviza(k); p.x = mistura(l.pe[0], l.x, e); p.z = mistura(l.pe[1], l.y, e); };
  function atualizarClientes() {
    const vistos = new Set();
    let pertoDaPorta = false;
    st.andantes.forEach(a => {
      let m = modelosClientes.get(a);
      if (!m) {
        m = criarPessoa({ pele: a.pele, cabelo: a.cabelo, estilo: a.estilo || 'curto', camisa: a.camisa, calca: a.calca, roupa: a.roupa, corpo: a.corpo || 1, altura: a.altura, barba: a.barba, acessorio: ACESSORIO_TIPO[a.tipo], extra: a.extra, corExtra: a.corExtra,
          regata: a.regata, item: a.item, corItem: a.corItem,   // v1.50: item do ramo
          casaco: a.casaco, corCasaco: a.corCasaco, baixo: a.baixo, sapato: a.sapato, estampa: a.estampa, gravata: a.gravata, bengala: a.bengala, idoso: a.idoso });   // v2.20: visual de cada tipo
        m.px = a.x; m.py = a.y; m.rot = Math.atan2(1, 0); m.seed = Math.random() * 9;
        grupoClientes.add(m.g); modelosClientes.set(a, m);
      }
      vistos.add(a);
      const dx = a.x - m.px, dy = a.y - m.py;
      let alvo = m.rot;
      const parado = a.estado === 'sentado';
      if (parado && a.assento) alvo = a.assento.ang;
      else if (Math.hypot(dx, dy) > 0.0005) alvo = Math.atan2(dx, dy);
      else if (a.estado === 'atendido' && a.alvo) alvo = Math.atan2(a.alvo[0] - a.x, a.alvo[1] - a.y);
      let dif = alvo - m.rot; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
      m.rot += dif * (parado ? 0.35 : 0.2);
      m.px = a.x; m.py = a.y;
      m.g.position.set(a.x, 0, a.y); m.g.rotation.y = m.rot;
      if (parado && a.assento && a.assento.pe) poeNoAssento(m.g.position, a.assento, kSenta(a.sentando));
      else if (a.levantando > 0 && a.saiDe) poeNoAssento(m.g.position, a.saiDe, kLevanta(a.levantando));
      m.humor(a.humor || 'neutro');
      // acabou de chegar ao balcão: o funcionário mais perto entrega o pedido
      if (a.estado === 'atendido' && m.ultimoEstado !== 'atendido') entregarPedido(a);
      m.ultimoEstado = a.estado;
      const andando = a.estado === 'entrando' || a.estado === 'saindo' || a.estado === 'indoSentar';
      if (a.estado === 'saindo' && m.saiuEm === undefined && !(a.levantando > 0)) m.saiuEm = t;
      if (a.levantando > 0) m.sentar(t, m.seed, a.alturaSaida || 0.46, kLevanta(a.levantando));   // v2.37: levanta antes de ir embora
      else if (andando && a.parou) m.parado(t, m.seed);
      else if (andando) { m.andar(a.fase); if (a.estado === 'saindo' && t - m.saiuEm < 1.8) m.despedir((t - m.saiuEm) / 1.8, a.humor); }
      else if (a.estado === 'atendido') m.esperar(t, m.seed);
      else if (parado && a.assento && a.assento.tipo === 'cafe') m.cafe(t, m.seed);
      else if (parado && a.assento) { const ks = kSenta(a.sentando); m.sentar(t, m.seed, a.assento.altura, ks); if (ks >= 1 && a.assento.mesa) m.gole(t, m.seed, 1.4); }   // v2.43: à mesa, come e bebe
      else m.parado(t, m.seed);
      m.piscar(t, m.seed);
      if (chegaNaPorta(a.x, a.y)) pertoDaPorta = true;
    });
    for (const [a, m] of modelosClientes) if (!vistos.has(a)) { grupoClientes.remove(m.g); descartar(m.g); modelosClientes.delete(a); }
    // v2.53: a porta também abre para a equipe que vai almoçar fora e para o gato, e no mesmo ritmo em qualquer celular
    (st.rotinas || []).forEach(r => { if ((r.estado === 'indo' || r.estado === 'voltando') && chegaNaPorta(r.x, r.y)) pertoDaPorta = true; });
    if (visita && visita.tipo === 'gato' && visita.querPorta) pertoDaPorta = true;
    if (porta) porta.rotation.y += ((pertoDaPorta ? -1.4 : 0) - porta.rotation.y) * (1 - Math.exp(-Math.min(0.1, Math.max(0, t - portaT)) * (pertoDaPorta ? 7 : 5)));
    portaT = t;
  }

  // v2.09: quem está andando desvia de quem está perto (e cruza pela direita), em vez de atravessar.
  // Só muda onde o boneco aparece (até ~0,3 quadrado do caminho); rotas, filas e regras do jogo continuam iguais.
  const DESVIO = { raio: 0.62, max: 0.34, frente: 1.1 };
  let chaoSet = new Set(), chaoT = -9;
  function chaoOcupado() { if (t - chaoT > 0.4 || t < chaoT) { chaoT = t; try { chaoSet = tilesOcupados(true); } catch (e) { chaoSet = new Set(); } } return chaoSet; }
  // v2.53: o desvio só vale se o corpo continuar em piso livre
  function desvioCabe(p, dx, dy) {
    if (p.x < 0.95 && Math.abs(p.y - linhaPorta()) < 2.4) return false;   // no vão da porta e na calçada, segue reto
    const x = p.x + dx, y = p.y + dy, oc = chaoOcupado(), bx = Math.floor(p.x), by = Math.floor(p.y);
    if (x < 0.27 || y < 0.27 || x > W - 0.15 || y > D - 0.15) return false;
    return [[x + Math.sign(dx) * 0.24, y], [x, y + Math.sign(dy) * 0.24], [x, y]].every(([a, b]) => { const i = Math.floor(a), j = Math.floor(b); return (i === bx && j === by) || !oc.has(i + ',' + j); });
  }
  function desviarPessoas(dt) {
    const gente = [];
    for (const [a, m] of modelosClientes) gente.push({ m, x: m.g.position.x, y: m.g.position.z, anda: !(a.levantando > 0) && !(a.parou && a.estado === 'entrando') && (a.estado === 'entrando' || a.estado === 'saindo' || a.estado === 'indoSentar'), rot: m.rot, cede: a.estado === 'atendido' || a.estado === 'pensando' ? 0.26 : 0 });
    modelosEquipe.forEach((m, i) => {
      if (!m.g.visible) return;
      const r = st.rotinas[i], anda = !!r && !(r.levantando > 0) && (r.estado === 'indo' || r.estado === 'voltando');
      gente.push({ m, x: m.g.position.x, y: m.g.position.z, anda, rot: m.g.rotation.y, cede: r && r.estado === 'pausa' && !r.assento ? 0.26 : r && r.estado === 'posto' && !m.sentado ? 0.16 : 0 });
    });
    if (voce) gente.push({ m: voce, x: vocePos.x, y: vocePos.y, anda: !!vocePos.pts, rot: vocePos.rot, cede: vocePos.sentado || vocePos.abrindo ? 0 : 0.3 });
    if (visita && visita.tipo === 'gato' && visita.m.g.position.y < 0.5) gente.push({ m: visita.m, x: visita.x, y: visita.y, anda: false, rot: 0 });
    const k = st.semDesvio ? 1 : Math.min(1, dt * 7);   // semDesvio: chave para comparar em teste
    gente.forEach(p => {
      const d0 = p.m.desv || (p.m.desv = { x: 0, y: 0 });
      let ax = 0, ay = 0;
      if (p.anda && !st.semDesvio) {
        const fx = Math.sin(p.rot), fy = Math.cos(p.rot);
        gente.forEach(o => {
          if (o === p) return;
          const ox = o.x + ((o.m.desv && o.m.desv.x) || 0), oy = o.y + ((o.m.desv && o.m.desv.y) || 0);
          const rx = p.x - ox, ry = p.y - oy, d = Math.hypot(rx, ry);
          if (d < DESVIO.raio && d > 1e-3) { const f = (DESVIO.raio - d) / DESVIO.raio; ax += rx / d * f; ay += ry / d * f; }   // afasta
          const frente = -(rx * fx + ry * fy);   // o outro está na minha frente?
          if (frente > 0 && frente < DESVIO.frente && Math.abs(rx * fy - ry * fx) < 0.5) {
            const f = 0.6 * (1 - frente / DESVIO.frente);
            ax += fy * f; ay += -fx * f;            // abre para a direita
          }
        });
      }
      // v2.67: quem está parado em pé também dá um passinho para o lado quando alguém passa colado
      if (!p.anda && p.cede && !st.semDesvio) gente.forEach(o => {
        if (o === p || !o.anda) return;
        const rx = p.x - o.x - ((o.m.desv && o.m.desv.x) || 0), ry = p.y - o.y - ((o.m.desv && o.m.desv.y) || 0), d = Math.hypot(rx, ry);
        if (d < DESVIO.raio && d > 1e-3) { const f = (DESVIO.raio - d) / DESVIO.raio; ax += rx / d * f; ay += ry / d * f; }
      });
      const lim = p.anda ? DESVIO.max : p.cede || 0, n = Math.hypot(ax, ay), s = n > lim ? lim / n : 1;
      const f = n > 1e-4 ? [1, 0.75, 0.5, 0.25].find(f => desvioCabe(p, ax * s * f, ay * s * f)) || 0 : 0;   // corredor estreito: desvia o quanto couber
      d0.x += (ax * s * f - d0.x) * k; d0.y += (ay * s * f - d0.y) * k;
      if (!p.anda && !desvioCabe(p, d0.x, d0.y)) d0.x = d0.y = 0;
      if (Math.abs(d0.x) + Math.abs(d0.y) < 1e-4) return;
      p.m.g.position.x = p.x + d0.x; p.m.g.position.z = p.y + d0.y;
    });
    // conta quantas vezes alguém andando aparece "dentro" de outra pessoa (para medir em teste)
    for (let i = 0; i < gente.length; i++) for (let j = i + 1; j < gente.length; j++) {
      const a = gente[i], b = gente[j];
      if ((a.anda || b.anda) && Math.hypot(a.m.g.position.x - b.m.g.position.x, a.m.g.position.z - b.m.g.position.z) < 0.3) contagemEncostos++;
    }
  }
  let contagemEncostos = 0;
  function entregarPedido(a) {
    let melhor = null, dist = 3.2;
    modelosEquipe.forEach((m, i) => {
      const f = st.funcionarios[i], r = st.rotinas[i]; if (!f || (r && (r.estado !== 'posto' || r.papo > 0))) return;   // quem está em pausa não atende
      const d = Math.hypot(f.x + 0.5 - a.x, f.y + 0.5 - a.y);
      if (d < dist && !(m.entrega && t < m.entrega.ate)) { dist = d; melhor = m; }
    });
    if (melhor) melhor.entrega = { ini: t, ate: t + 1.4, x: a.x, y: a.y };
  }
  // v2.37: a cadeira de quem trabalha sentado rola para trás ao levantar e volta ao sentar (vazia, fica afastada da mesa)
  function rolarCadeira(m, r) {
    if (!m.cadeira || !m.cadeiraBase) return;
    let k = 1;
    if (r && r.estado !== 'posto') k = r.levantando > 0 && r.daMesa ? kLevanta(r.levantando) : 0;
    else if (r && r.sentando > 0) k = kSenta(r.sentando);
    const e = k * k * (3 - 2 * k), tras = [Math.floor(m.cadeiraBase[0] + 0.5 - m.cadeiraF[0] * 0.95), Math.floor(m.cadeiraBase[1] + 0.5 - m.cadeiraF[1] * 0.95)];
    const d = (1 - e) * (chaoOcupado().has(tras.join(',')) || tras[0] < 0 || tras[1] < 0 || tras[0] >= W || tras[1] >= D ? 0.06 : SENTADO_MESA.afasta);
    m.cadeira.position.set(m.cadeiraBase[0] - m.cadeiraF[0] * d, 0, m.cadeiraBase[1] - m.cadeiraF[1] * d);
  }
  function animarEquipe() {
    modelosEquipe.forEach((m, i) => {
      const r = st.rotinas[i], fora = !!r && r.estado === 'fora';
      rolarCadeira(m, r);
      m.g.visible = !fora;   // almoçando fora da loja
      const p = m.g.position, base = m.rotBase ?? (m.rotBase = m.g.rotation.y);
      let alvo = base;
      if (r && r.estado !== 'posto') {
        const dx = r.x - (m.rx ?? r.x), dy = r.y - (m.ry ?? r.y);   // v2.67: rumo pelo caminho de verdade (antes o desvio entrava na conta e o corpo girava para o lado errado)
        m.rx = r.x; m.ry = r.y;
        p.set(r.x, 0, r.y);
        if ((r.estado === 'indo' || r.estado === 'voltando') && r.levantando > 0) { m.sentar(t, m.fase || i, r.alturaSaida || 0.5, kLevanta(r.levantando)); alvo = m.g.rotation.y; if (r.saiDe && !r.daMesa) poeNoAssento(p, r.saiDe, kLevanta(r.levantando)); }   // v2.37: levantando
        else if ((r.estado === 'indo' || r.estado === 'voltando') && r.parou) { m.parado(t, m.fase || i); alvo = m.g.rotation.y; }   // v2.67: esperando a vez na porta
        else if (r.estado === 'indo' || r.estado === 'voltando') { m.andar(r.fase); alvo = Math.hypot(dx, dy) > 0.0005 ? Math.atan2(dx, dy) : m.g.rotation.y; }
        else if (r.estado === 'pausa' && r.assento) {   // v2.36: sentado no sofá, no banco ou à mesa do refeitório
          const ks = kSenta(r.sentando); if (r.assento.pe) poeNoAssento(p, r.assento, ks);
          m.sentar(t, m.fase || i, r.assento.altura, ks);
          if (ks < 1) { /* ainda sentando: sem gesto */ }
          else if (r.tipo === 'cafe') m.gole(t, m.fase || i);
          else if (r.assento.mesa) m.gole(t, m.fase || i, 1.7);   // comendo
          else { const ciclo = (t * 0.12 + i * 0.37) % 1; if (ciclo < 0.25) m.gole(t, m.fase || i, 0.6); }
        }
        else if (r.estado === 'pausa' && r.tipo === 'cafe') m.cafe(t, m.fase || i);
        else {
          m.parado(t, m.fase || i);
          const ciclo = (t * 0.12 + i * 0.37) % 1;   // v1.92: na pausa, de vez em quando se espreguiça
          if (r.estado === 'pausa' && ciclo < 0.18) m.espreguicar(ciclo / 0.18);
        }
        m.humor(st.funcionarios[i] && st.funcionarios[i].triste ? 'cansado' : 'feliz');
        if (r.olha != null) alvo = r.olha;
        m.piscar(t, i * 1.3);
        let dif = alvo - m.g.rotation.y; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
        m.g.rotation.y += dif * 0.2;
        return;
      }
      m.rx = m.ry = undefined;
      if (m.posto) p.set(m.posto[0], 0, m.posto[1]);
      const ks = r ? kSenta(r.sentando) : 1;   // v2.37: acabou de voltar: ainda está sentando
      if (m.sentado) m.sentar(t, m.fase || i, SENTADO_MESA.altura, ks); else m.parado(t, m.fase || i);
      // v1.92: no posto trabalhando = digitando e com cara de concentrado; triste = cansado
      const f = st.funcionarios[i], trabalhando = !!(r && r.trabalhando && !(r.papo > 0));
      if (trabalhando && ks >= 1) { m.trabalhar(t, m.fase || i, m.oficio); if (m.sentado) m.alcancarMesa(); }
      const e = m.entrega, festa = m.festa && t < m.festa.ate;
      m.humor(f && f.triste ? 'cansado' : festa ? 'comemorando' : trabalhando ? 'focado' : 'feliz');
      m.piscar(t, i * 1.3);
      if (r && r.olha != null) alvo = r.olha;   // virado para o colega no papo
      if (e && t < e.ate) {
        const p = m.g.position;
        alvo = Math.atan2(e.x - p.x, e.y - p.z);
        const k = Math.sin(Math.min(1, (t - e.ini) / (e.ate - e.ini)) * Math.PI);
        m.entregar(k);
        if (!e.festejou && t > e.ate - 0.1) { e.festejou = true; m.festa = { ini: e.ate, ate: e.ate + 0.75 }; }   // logo depois de entregar, comemora a venda
      } else if (festa) m.comemorar(m.festa.rep ? ((t - m.festa.ini) / 0.8) % 1 : (t - m.festa.ini) / (m.festa.ate - m.festa.ini));
      let dif = alvo - m.g.rotation.y; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
      m.g.rotation.y += dif * 0.15;
    });
  }

  // ---------- Alex andando pela sala ----------
  // a "casa" do jogador é ao lado da mesa do tio, onde quer que ela esteja
  const mesaTioAtual = () => (st.moveis || []).find(m => m.tipo === 'mesaTio');   // some enquanto está sendo movida
  const CASA_VOCE = [6.27, 3.62];
  let casaVoce = '3,2,0';
  const vocePos = { x: CASA_VOCE[0], y: CASA_VOCE[1], pts: null, i: 0, espera: 4, fase: 0, rot: Math.PI / 4 - 0.2 };
  function moverVoce(dt) {
    if (!voce) return;
    const v = vocePos, mt = mesaTioAtual();
    if (!mt) { voce.parado(t, 0); voce.g.position.set(v.x, 0, v.y); return; }   // mesa sendo movida: espera parado
    // com cadeira no seu lugar ao lado da mesa, a "casa" é a cadeira: senta de frente para a mesa
    const [lx, ly] = localParaMundo(mt.x, mt.y, mt.rot, 3, 2, 3.5, 1.5).map(Math.floor);
    const cadeiraCasa = (st.moveis || []).some(m => m.tipo === 'cadeira' && m.x === lx && m.y === ly);
    // v1.35: móvel em cima do seu lugar? fica no quadrado livre mais perto da mesa (recalcula de tempos em tempos)
    if (!cadeiraCasa && t - (v.altT || -9) > 0.5) { v.altT = t; v.alt = typeof lugarVoceAlternativo === 'function' ? lugarVoceAlternativo(mt) : null; }
    const alt = cadeiraCasa ? null : v.alt;
    const CASA_VOCE = cadeiraCasa ? [lx + 0.5, ly + 0.5] : alt ? [alt[0] + 0.5, alt[1] + 0.5] : localParaMundo(mt.x, mt.y, mt.rot, 3, 2, 3.27, 1.62).map((c, i) => Math.max(0.46, Math.min((i ? D : W) - 0.4, c)));
    const chave = `${mt.x},${mt.y},${mt.rot},${cadeiraCasa},${alt}`;
    if (casaVoce !== chave) {   // a mesa mudou de lugar: volta direto para o lado dela
      v.x = CASA_VOCE[0]; v.y = CASA_VOCE[1]; v.pts = null; v.rot = Math.PI / 4 - 0.2 + angFrente(mt.rot);
      casaVoce = chave;
    }
    // v2.53: colocaram um móvel onde ele estava (ou no caminho dele): volta para o lugar dele, sem ficar preso dentro
    if (chaoOcupado().has(Math.floor(v.x) + ',' + Math.floor(v.y)) && Math.hypot(v.x - CASA_VOCE[0], v.y - CASA_VOCE[1]) > 0.8) { v.x = CASA_VOCE[0]; v.y = CASA_VOCE[1]; v.pts = null; v.tarefa = v.abrindo = null; v.espera = 3; }
    // v1.86: chegou móvel? vai até a caixa e abre
    if (v.abrindo) {
      const k = Math.min(1, (t - v.abrindo.ini) / 1.5);
      voce.parado(t, 0); voce.entregar(Math.sin(k * Math.PI) * 0.9);
      v.rot = v.abrindo.rot;
      if (k >= 1) { const id = v.abrindo.id; v.abrindo = null; v.espera = 2.5; if (cb.abrirCaixa) cb.abrirCaixa(id); }
      let dif0 = v.rot - voce.g.rotation.y; while (dif0 > Math.PI) dif0 -= Math.PI * 2; while (dif0 < -Math.PI) dif0 += Math.PI * 2;
      voce.g.rotation.y += dif0 * 0.2; voce.g.position.set(v.x, 0, v.y);
      return;
    }
    if (!v.pts && v.tarefa) { v.abrindo = { id: v.tarefa.id, ini: t, rot: Math.atan2(v.tarefa.cx - v.x, v.tarefa.cy - v.y) }; v.tarefa = null; }
    if (!v.pts && !v.abrindo && cb.caminho && st.interativo && t - (v.caixaT || -9) > 0.6) {
      v.caixaT = t;
      const en = (st.entregas || []).find(e => e.chegou), def = en && defMovel(en.tipo);
      if (def) {
        const [w, d] = tamanho(def, en.rot), cx = en.x + w / 2, cy = en.y + d / 2, de = [Math.floor(v.x), Math.floor(v.y)];
        const viz = [];
        for (let i = 0; i < w; i++) viz.push([en.x + i, en.y - 1], [en.x + i, en.y + d]);
        for (let j = 0; j < d; j++) viz.push([en.x - 1, en.y + j], [en.x + w, en.y + j]);
        viz.sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.y) - Math.hypot(b[0] - v.x, b[1] - v.y));
        for (const p of viz.slice(0, 6)) {
          if (p[0] === de[0] && p[1] === de[1]) { v.tarefa = { id: en.id, cx, cy }; break; }
          const rota = cb.caminho(de, p);
          if (rota && rota.length > 1) { v.pts = [[v.x, v.y], ...rota.slice(1).map(([x, y]) => [x + 0.5, y + 0.5])]; v.i = 0; v.tarefa = { id: en.id, cx, cy }; break; }
        }
      }
    }
    if (!v.pts) {
      v.espera -= dt;
      if (v.espera <= 0 && cb.caminho && !st.construcao && st.interativo) {
        // v2.09: tocando no personagem, ele fica na mesa trabalhando (ou levanta e circula)
        const ficar = st.voceFica && !v.forcaVolta, passear = v.forcaVolta;
        v.forcaVolta = false;
        v.espera = ficar ? 1.5 : (cadeiraCasa ? 12 : 5) + Math.random() * 7;   // sentado, demora mais para levantar
        // na maior parte do tempo volta para perto da mesa; às vezes dá uma volta pela sala
        const destino = ficar || (!passear && Math.random() < 0.45) ? [Math.floor(CASA_VOCE[0]), Math.floor(CASA_VOCE[1])]
          : [1 + Math.floor(Math.random() * (W - 2)), 1 + Math.floor(Math.random() * (D - 2))];
        const naPorta = !ficar && destino[0] <= 2 && Math.abs(destino[1] + 0.5 - linhaPorta()) < 1.6;   // v2.67: não fica parado na passagem da porta
        const lotado = naPorta || !ficar && st.andantes.some(a => Math.hypot(a.x - destino[0] - 0.5, a.y - destino[1] - 0.5) < 0.9 || (a.tile && a.estado !== 'saindo' && a.tile[0] === destino[0] && a.tile[1] === destino[1]));   // v2.53: não para em cima de um cliente
        const rota = cb.caminho([Math.floor(v.x), Math.floor(v.y)], destino);
        if (rota && rota.length > 1 && !lotado) {
          const fim = destino[0] === Math.floor(CASA_VOCE[0]) && destino[1] === Math.floor(CASA_VOCE[1]) ? CASA_VOCE : null;
          v.pts = [[v.x, v.y], ...rota.slice(1).map(([x, y]) => [x + 0.5, y + 0.5])];
          if (fim) v.pts.push(fim);
          v.i = 0;
        }
      }
      const sentado = v.sentado = cadeiraCasa && Math.hypot(v.x - CASA_VOCE[0], v.y - CASA_VOCE[1]) < 0.05;
      if (sentado) { v.rot = -Math.PI / 2 + angFrente(mt.rot); voce.sentar(t, 0, 0.5); voce.digitar(t, 0); voce.humor(t < festaAte ? "comemorando" : "focado"); }
      else if (t < festaAte) { voce.parado(t, 0); voce.comemorar(((t - festaIni) / 0.8) % 1); voce.humor("comemorando"); }   // v2.44
      else { voce.parado(t, 0); voce.humor("feliz"); }   // v1.92: na mesa, digitando
    } else {
      let passo = 1.5 * dt;
      while (passo > 0 && v.i < v.pts.length - 1) {
        const [tx, ty] = v.pts[v.i + 1], dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
        if (d < 1e-4) { v.i++; continue; }
        v.rot = Math.atan2(dx, dy);
        if (d <= passo) { v.x = tx; v.y = ty; v.i++; passo -= d; } else { v.x += dx / d * passo; v.y += dy / d * passo; passo = 0; }
      }
      v.fase += dt * 7;
      voce.andar(v.fase); voce.humor("feliz");
      if (v.i >= v.pts.length - 1) v.pts = null;
    }
    let dif = v.rot - voce.g.rotation.y; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2;
    voce.g.rotation.y += dif * 0.15;
    voce.g.position.set(v.x, 0, v.y);
  }

  // ---------- v2.51: visitas raras (o gato Boleto e o disco voador) ----------
  // Ficam num grupo à parte da sala: remontar paredes ou móveis não interrompe a cena.
  let visita = null;
  const suaviza = k => k * k * (3 - 2 * k), mistura = (a, b, k) => a + (b - a) * k, lim01 = k => Math.max(0, Math.min(1, k));
  const giroAte = (de, para, k) => { let d = para - de; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return de + d * k; };
  function criarGato() {
    const g = new T3.Group(), corpo = new T3.Group(), cabeca = new T3.Group();
    const pelo = '#e8903a', risca = '#c46a1f', claro = '#fff1dc', escuro = '#3a2a20', f = { rough: 0.9 };
    g.add(corpo); corpo.add(cabeca);
    // corpo comprido (frente em +y do jogo), peito claro e riscas nas costas
    esfera(corpo, 0, 0, 0.23, 0.115, pelo, { ...f, sy: 1.85, sz: 0.95 });
    esfera(corpo, 0, 0.13, 0.215, 0.085, claro, { ...f, sz: 1.05 });
    [-0.11, -0.03, 0.05].forEach(y => esfera(corpo, 0, y, 0.262, 0.088, risca, { ...f, sy: 0.22, sz: 0.92 }));
    cabeca.position.copy(V(0, 0.23, 0.335));
    esfera(cabeca, 0, 0, 0, 0.105, pelo, { ...f, sx: 1.08, sz: 0.94 });
    esfera(cabeca, 0, 0.075, -0.03, 0.05, claro, { ...f, sx: 1.25, sz: 0.8 });
    esfera(cabeca, 0, 0.124, -0.012, 0.013, '#e07a86', { ...f, geo: GEO.esferaLow });
    [-1, 1].forEach(l => {
      const o = malha(GEO.espinho, material(pelo, f), cabeca); o.scale.set(0.044, 0.085, 0.03); o.position.set(l * 0.063, 0.115, -0.01); o.rotation.set(0, Math.PI / 4, -l * 0.2);
      const d = malha(GEO.espinho, material('#f0a9a0', f), cabeca, false); d.scale.set(0.024, 0.052, 0.012); d.position.set(l * 0.063, 0.108, 0.012); d.rotation.set(0, Math.PI / 4, -l * 0.2);
      esfera(cabeca, l * 0.043, 0.02, 0.083, 0.03, risca, { ...f, sy: 0.9, sz: 0.4 });
    });
    fundir(cabeca); fundir(corpo);
    const olhos = [], fechados = [];
    [-1, 1].forEach(l => {
      olhos.push(esfera(cabeca, l * 0.045, 0.09, 0.018, 0.019, escuro, { ...f, sombra: false }));
      const p = caixa(cabeca, l * 0.045 - 0.02, 0.098, 0.012, 0.04, 0.008, 0.008, escuro, { sombra: false }); fechados.push(p);
    });
    const pernas = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([l, fr]) => {
      const p = new T3.Group(); p.position.copy(V(l * 0.06, fr * 0.13, 0.2)); g.add(p);
      cilindro(p, 0, 0, -0.18, 0.03, 0.2, pelo, f); esfera(p, 0, 0.012, -0.175, 0.036, claro, { ...f, sy: 1.25, sz: 0.7 });
      fundir(p); return p;
    });
    const rabo = []; let pai = corpo, base = V(0, -0.19, 0.25);
    for (let i = 0; i < 4; i++) {
      const p = new T3.Group(); p.position.copy(base); pai.add(p); rabo.push(p);
      const c = cilindro(p, 0, 0, 0, 0.026 - i * 0.002, 0.12, i % 2 ? risca : pelo, f); c.castShadow = false;
      esfera(p, 0, 0, 0.115, 0.026 - i * 0.002, i === 3 ? claro : pelo, { ...f, geo: GEO.esferaLow, sombra: false });
      pai = p; base = V(0, 0, 0.112);
    }
    if (TOON) contornar(g);
    const dorme = v => { olhos.forEach(o => { o.visible = !v; }); fechados.forEach(o => { o.visible = v; }); };
    dorme(false);
    const pernasPe = sentado => pernas.forEach((p, i) => {   // sentado: as da frente acompanham o peito e as de trás dobram
      const l = i % 2 ? 1 : -1, fr = i < 2;
      p.scale.set(1, sentado && fr ? 1.32 : 1, 1);
      p.position.copy(sentado ? (fr ? V(l * 0.055, 0.1, 0.262) : V(l * 0.095, -0.12, 0.05)) : V(l * 0.06, fr ? 0.13 : -0.13, 0.2));
    });
    g.scale.setScalar(1.25); g.rotation.order = 'YXZ';
    // v2.53: toda troca de pose é suavizada (antes ele pulava de uma pose para a outra)
    const juntas = [corpo, cabeca, ...pernas, ...rabo]; let antes = null;
    const curva = (a, ...r) => rabo.forEach((p, i) => { p.rotation.set(i ? r[0] : a, 0, r[1] || 0); });
    const m0 = {
      g, corpo, dorme,
      andar(fase) {
        corpo.position.set(0, Math.abs(Math.sin(fase)) * 0.012, 0); corpo.rotation.x = 0; corpo.scale.set(1, 1, 1);
        cabeca.position.copy(V(0, 0.23, 0.335)); cabeca.rotation.set(0, 0, 0);
        pernasPe(false); pernas.forEach((p, i) => { p.rotation.x = Math.sin(fase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55; });
        curva(-0.5, 0.18, Math.sin(fase * 0.5) * 0.12);
      },
      sentar(tt) {   // sentado: costas em pé, olhando em volta
        corpo.rotation.x = -0.55; corpo.position.set(0, 0.03, 0.1); corpo.scale.set(1, 1, 1);
        cabeca.position.copy(V(0, 0.16, 0.36)); cabeca.rotation.set(0.5, Math.sin(tt * 0.9) * 0.5, 0);
        pernasPe(true); pernas.forEach((p, i) => { p.rotation.x = i < 2 ? 0 : -1.45; });
        curva(-1.3, 0.35, Math.sin(tt * 2) * 0.15);
      },
      pata(k) { pernas[0].rotation.x = -1.35 * k; cabeca.rotation.set(0.75, -0.15, 0); },
      deitar(tt) {   // enrolado: patas escondidas, cabeça baixa e respiração lenta
        const r = 1 + Math.sin(tt * 1.7) * 0.035;
        corpo.rotation.x = 0; corpo.position.set(0, -0.125, 0); corpo.scale.set(1.12, r, 1);
        cabeca.position.copy(V(-0.05, 0.21, 0.235)); cabeca.rotation.set(0.15, -0.5, -0.12);
        pernas.forEach((p, i) => { p.scale.setScalar(0.35); p.position.copy(V((i % 2 ? 1 : -1) * 0.07, i < 2 ? 0.1 : -0.1, 0.1)); p.rotation.x = i < 2 ? -1.2 : 1.2; });
        rabo.forEach((p, i) => p.rotation.set(i ? 0.05 : -1.5, 0, i ? -0.62 : -0.5 - Math.sin(tt * 1.1) * 0.05));
      },
      pular(k) {   // no ar: estica as patas da frente na subida e recolhe na chegada
        m0.andar(0); const s = Math.sin(k * Math.PI);
        pernas.forEach((p, i) => { p.rotation.x = i < 2 ? -0.9 * s : 0.85 * s; }); cabeca.rotation.x = -0.15 * s; curva(-0.9, 0.12);
      },
      assentar(dt, ritmo) {
        const k = 1 - Math.exp(-dt * ritmo);
        if (antes) juntas.forEach((j, i) => { const a = antes[i]; a.p.lerp(j.position, k); a.q.slerp(j.quaternion, k); a.s.lerp(j.scale, k); j.position.copy(a.p); j.quaternion.copy(a.q); j.scale.copy(a.s); });
        else antes = juntas.map(j => ({ p: j.position.clone(), q: j.quaternion.clone(), s: j.scale.clone() }));
      },
    };
    return m0;
  }
  function criarOvni() {
    const g = new T3.Group(), nave = new T3.Group(), luzes = []; g.add(nave);
    const metal = '#c3ccd8';
    esfera(nave, 0, 0, 0, 0.85, metal, { sz: 0.2, rough: 0.35 });
    cilindro(nave, 0, 0, -0.03, 0.88, 0.05, '#8d99ab', { rough: 0.4 });
    esfera(nave, 0, 0, -0.1, 0.42, '#8d99ab', { sz: 0.28, rough: 0.4 });
    fundir(nave);
    esfera(nave, 0, 0, 0.13, 0.36, '#a9f0e4', { sz: 0.86, opac: 0.55, sombra: false, rough: 0.1 });
    // quem dirige: dois olhos grandes na penumbra da cabine
    esfera(nave, 0, 0, 0.22, 0.13, '#6fbf73', { sz: 1.15, sombra: false });
    [-1, 1].forEach(l => esfera(nave, l * 0.055 + 0.075, 0.075 - l * 0.055, 0.26, 0.035, '#14213d', { sz: 1.3, sombra: false }));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      luzes.push(esfera(nave, Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.075, 0.05, '#ffd166', { geo: GEO.esferaLow, sombra: false, emis: 0xffb52e, emisI: 1 }));
    }
    const raio = new T3.Mesh(new T3.CylinderGeometry(0.28, 0.85, 1, 28, 1, true), new T3.MeshBasicMaterial({ color: 0x9dfbe0, transparent: true, opacity: 0, depthWrite: false, side: T3.DoubleSide }));
    raio.raycast = () => {}; g.add(raio);
    return { g, nave, luzes, raio };
  }
  function plantaSeca() {
    const g = new T3.Group();
    cilindro(g, 0, 0, 0, 0.2, 0.34, '#b5653a', { geo: GEO.cone }); cilindro(g, 0, 0, 0.33, 0.15, 0.02, '#4b3826');
    [[-0.1, 0.4], [0.1, -0.35], [0.02, 0.05]].forEach(([dx, a], i) => { const h = cilindro(g, dx, i * 0.05 - 0.05, 0.34, 0.014, 0.42, '#7d6b3c'); h.rotation.z = a; esfera(g, dx * 2.1, i * 0.05 - 0.05, 0.74, 0.06, '#8b7340', { geo: GEO.esferaLow }); });
    fundir(g); return g;
  }
  function comecarVisita(tipo) {
    if (visita || !renderer || st.construcao) return false;
    const grupo = new T3.Group(), v = { tipo, grupo, k: 0, fase: 'ini', avisos: {} };
    if (tipo === 'gato') {
      const mt = mesaTioAtual(); if (!mt || !cb.caminho) return false;
      const m = criarGato(), py = Number.isInteger(st.porta) ? st.porta : 5, porta = [0, py];
      // onde pular para a mesa: o lado livre mais perto do notebook
      const lado = [[1.3, 2.5], [0.5, 2.5], [2.5, 2.5], [-0.5, 1.5], [3.5, 1.5], [1.5, -0.5]].map(([a, b]) => localParaMundo(mt.x, mt.y, mt.rot, 3, 2, a, b).map(Math.floor))
        .map(p => ({ p, rota: p[0] === porta[0] && p[1] === porta[1] ? [porta] : cb.caminho(porta, p) })).find(x => x.rota && x.rota.length);
      if (!lado) return false;
      v.m = m; m.g.userData.id = 'gato'; grupo.add(m.g);
      v.sombra = sombraContato(0, 0, 0.55, 0.55, 0.4); grupo.add(v.sombra);
      v.pts = [[-1.75, py + 0.25], [-0.4, py + 0.25], ...lado.rota.map(([x, y]) => [x + 0.5, y + 0.5])];
      v.i = 0; v.x = v.pts[0][0]; v.y = v.pts[0][1]; v.rot = Math.PI / 2; v.passo = 0; v.fase = 'entra';
      v.mesa = JSON.stringify([mt.x, mt.y, mt.rot]);
      v.xic = new T3.Group();
      cilindro(v.xic, 0, 0, 0, 0.055, 0.11, '#f7f3ea', { rough: 0.4 }); cilindro(v.xic, 0, 0, 0.1, 0.045, 0.012, '#5a3a22', { sombra: false });
      const asa = malha(GEO.aro, material('#f7f3ea', { rough: 0.4 }), v.xic, false); asa.position.set(0.062, 0.055, 0); asa.scale.setScalar(0.75);
      fundir(v.xic); grupo.add(v.xic);
      v.xic.scale.setScalar(1.2);
      v.poca = new T3.Group(); [[0, 0, 0.2], [0.17, 0.06, 0.1], [-0.13, 0.12, 0.12], [0.06, -0.15, 0.09]].forEach(([x, y, r]) => cilindro(v.poca, x, y, 0, r, 0.004, '#6f4526', { sombra: false, rough: 0.25 })); fundir(v.poca); grupo.add(v.poca);
    } else {
      const o = criarOvni(); v.o = o; o.g.userData.id = 'ovni'; grupo.add(o.g);
      v.planta = plantaSeca(); grupo.add(v.planta);
      // atrás do canto da sala: aparece por cima da parede, sem cobrir o piso nem ficar embaixo dos painéis
      v.cx = -1.3; v.cy = -1.7;
    }
    scene.add(grupo); visita = v;
    if (cb.visita) cb.visita(tipo, 'chegou');
    return true;
  }
  function acabarVisita() { if (!visita) return; const v = visita; visita = null; if (v.tipo === 'ovni') abrirCaminhoRaio(v, 0); scene.remove(v.grupo); descartar(v.grupo); if (destacado && destacado.userData.id === v.tipo) destacado = null; if (cb.visita) cb.visita(v.tipo, 'saiu'); }
  const avisaVisita = (v, que) => { if (!v.avisos[que]) { v.avisos[que] = true; if (cb.visita) cb.visita(v.tipo, que); } };
  function animarVisita(dt) {
    const v = visita; if (!v) return;
    v.grupo.visible = !st.construcao;
    if (v.tipo === 'gato') animarGato(v, dt); else animarOvni(v, dt);
  }
  function animarGato(v, dt) {
    const mt = mesaTioAtual(), m = v.m, g = m.g;
    if (!mt || JSON.stringify([mt.x, mt.y, mt.rot]) !== v.mesa) return acabarVisita();   // mudaram a mesa: ele vai embora
    const naMesa = (a, b) => localParaMundo(mt.x, mt.y, mt.rot, 3, 2, a, b), [cx, cy] = naMesa(0.64, 0.9), [tx0, ty0] = naMesa(1.2, 1.11), [xx, xy] = naMesa(0.57, 1.33), [qx, qy] = naMesa(0.57, 1.86), TAMPO = 1.03, TECLADO = 1.075;
    const rumoMesa = Math.atan2(naMesa(0, 1)[0] - naMesa(0, 0)[0], naMesa(0, 1)[1] - naMesa(0, 0)[1]);   // sentado à esquerda do notebook, de frente para a beirada
    const rumoTeclado = rumoMesa + Math.PI / 2;   // v2.53: deita no teclado de lado, na frente da tela (antes o corpo atravessava a tela)
    let ritmo = 10, incl = 0;
    v.querPorta = v.x < 1.7 && (v.fase === 'entra' || v.fase === 'sai');
    const aberta = porta && porta.rotation.y < -1;
    v.k += dt;
    let z = 0;
    const segue = cb.segurar && cb.segurar();
    if (v.fase === 'entra' || v.fase === 'sai') {
      ritmo = 24;
      // espera a porta abrir, sentado, dos dois lados
      const espera = !aberta && (v.fase === 'entra' ? v.x < -1.6 : v.x > 0.3 && v.x < 0.95 && Math.abs(v.y - linhaPorta()) < 0.8) && (v.parado = (v.parado || 0) + dt) < 2.5;
      let passo = espera ? 0 : 1.05 * dt;
      while (passo > 0 && v.i < v.pts.length - 1) {
        const [tx, ty] = v.pts[v.i + 1], dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
        if (d < 1e-4) { v.i++; continue; }
        v.alvoRot = Math.atan2(dx, dy);
        if (d <= passo) { v.x = tx; v.y = ty; v.i++; passo -= d; } else { v.x += dx / d * passo; v.y += dy / d * passo; passo = 0; }
      }
      if (espera) m.sentar(t); else { v.passo += dt * 11; m.andar(v.passo); }
      if (v.i >= v.pts.length - 1) { if (v.fase === 'sai') return acabarVisita(); v.fase = 'mira'; v.k = 0; }
    } else if (v.fase === 'mira') {
      m.sentar(t); v.alvoRot = Math.atan2(cx - v.x, cy - v.y);
      if (v.k > 1.1) { v.fase = 'sobe'; v.k = 0; v.de = [v.x, v.y]; }
    } else if (v.fase === 'sobe' || v.fase === 'desce') {
      const k = lim01(v.k / 0.62), sobe = v.fase === 'sobe', a = sobe ? v.de : [tx0, ty0], b = sobe ? [cx, cy] : v.de;
      v.x = mistura(a[0], b[0], k); v.y = mistura(a[1], b[1], k); z = mistura(sobe ? 0 : TECLADO, sobe ? TAMPO : 0, k) + Math.sin(k * Math.PI) * (sobe ? 0.5 : 0.28);
      m.pular(k); ritmo = 18; incl = (sobe ? -0.75 : -0.2) * (1 - k) + (sobe ? 0.25 : 0.7) * k * Math.sin(k * Math.PI); v.alvoRot = Math.atan2(b[0] - a[0], b[1] - a[1]);
      if (k >= 1) { v.k = 0; if (sobe) v.fase = 'pata'; else { v.fase = 'sai'; v.pts = v.pts.slice().reverse(); v.i = 0; } }
    } else if (v.fase === 'pata') {   // olha para você, empurra a xícara devagar... e derruba
      z = TAMPO; v.alvoRot = rumoMesa; m.sentar(v.k * 0.4);
      const k = v.k; if (k > 1.1) m.pata(k < 2.9 ? suaviza(lim01((k - 1.1) % 0.6 / 0.3 > 1 ? 2 - (k - 1.1) % 0.6 / 0.3 : (k - 1.1) % 0.6 / 0.3)) : lim01((3.4 - k) * 2));
      v.x = cx; v.y = cy;
      if (k > 3.6) { v.fase = 'muda'; v.k = 0; }
    } else if (v.fase === 'muda') {   // levanta, dá uns passos e sobe no teclado
      const k = lim01((v.k - 0.35) / 0.8), e = suaviza(k);
      v.x = mistura(cx, tx0, e); v.y = mistura(cy, ty0, e); z = mistura(TAMPO, TECLADO, lim01(e * 2)); v.alvoRot = rumoTeclado; ritmo = 14;
      if (k > 0 && k < 1) { v.passo += dt * 9; m.andar(v.passo); } else m.andar(0);
      if (v.k > 1.3) { v.fase = 'dorme'; v.k = 0; }
    } else if (v.fase === 'dorme') {
      z = TECLADO; v.x = tx0; v.y = ty0; v.alvoRot = rumoTeclado; m.deitar(t); m.dorme(v.k > 0.7 || !!v.dormiu); if (v.k > 0.7) v.dormiu = true; ritmo = 4;
      if (segue) v.k -= dt;   // com uma janela aberta ou no modo foto, continua dormindo
      if (v.k > 26) { m.dorme(false); m.sentar(t); ritmo = 6; if (v.k > 27.1) { v.fase = 'desce'; v.k = 0; } }
    }
    // a xícara anda até a beirada e cai
    const kp = v.fase === 'pata' ? lim01((v.k - 1.1) / 1.8) : ['muda', 'dorme', 'desce', 'sai'].includes(v.fase) ? 1 : 0;
    const kq = v.fase === 'pata' ? lim01((v.k - 2.9) / 0.38) : kp;
    v.xic.position.set(mistura(xx, qx, kp * 0.36 + kq * 0.64), kq > 0 ? mistura(TAMPO, 0.055, kq * kq) : TAMPO, mistura(xy, qy, kp * 0.36 + kq * 0.64));
    v.xic.rotation.set(0, 0.6, kq * Math.PI / 2);
    if (kq >= 1) avisaVisita(v, 'xicara');
    const kPoca = kq >= 1 ? Math.min(1, (v.pocaK = (v.pocaK || 0) + dt) / 0.8) : 0;
    v.poca.position.set(qx, 0.006, qy); v.poca.scale.set(kPoca + 0.01, 1, kPoca + 0.01); v.poca.visible = kPoca > 0;
    m.assentar(dt, ritmo);
    g.position.set(v.x, z, v.y); v.rot = giroAte(v.rot, v.alvoRot ?? v.rot, 1 - Math.exp(-dt * 9)); g.rotation.y = v.rot; g.rotation.x += (incl - g.rotation.x) * (1 - Math.exp(-dt * 16));
    v.sombra.position.set(v.x, z > 0.9 ? TAMPO + 0.004 : 0.008, v.y);
  }
  // v2.52: a árvore que fica no caminho do raio (visto pela câmera, em qualquer giro) encolhe enquanto a nave está lá
  function abrirCaminhoRaio(v, some) {
    const inv = camera.matrixWorldInverse, pe = V(v.cx, v.cy, 0).applyMatrix4(inv), alto = V(v.cx, v.cy, 4.6).applyMatrix4(inv);
    arvoresCena.forEach(a => {
      const p = V(a.x, a.z, a.h).applyMatrix4(inv), y = Math.max(pe.y, Math.min(alto.y, p.y));
      const tapa = Math.hypot(p.x - pe.x, p.y - y) < a.r + 1.1, e = tapa ? Math.max(0.001, 1 - some) : 1;
      a.g.scale.setScalar(e); a.g.position.set(a.x * (1 - e), 0, a.z * (1 - e));   // encolhe em volta do próprio tronco
    });
  }
  function animarOvni(v, dt) {
    const { g, nave, luzes, raio } = v.o; v.k += dt;
    const segura = cb.segurar && cb.segurar();
    if (segura && v.k > 6.2 && v.k < 6.4) v.k = 5.6;   // no modo foto fica parado com a planta no raio
    const k = v.k, ALT = 4.1, chega = suaviza(lim01(k / 2.2)), some = lim01((k - 7.6) / 0.9);
    const x = mistura(v.cx - 7, v.cx, chega) + some * some * 9, y = mistura(v.cy + 5, v.cy, chega) - some * some * 12, z = mistura(8, ALT, chega) + Math.sin(t * 2.2) * 0.07 + some * some * 9;
    g.position.set(x, z, y);
    nave.rotation.set(Math.sin(t * 1.7) * 0.06 + (1 - chega) * 0.25, 0, Math.cos(t * 1.4) * 0.06 - (1 - chega) * 0.25);
    g.scale.setScalar((1 - some * 0.75) * 1.3);
    luzes.forEach((l, i) => { l.material.emissiveIntensity = (Math.floor(t * 7) + i) % 4 === 0 ? 2.6 : 0.6; });
    const kr = lim01((k - 2.3) / 0.5) * (1 - lim01((k - 7.1) / 0.35)), alt = ALT - 0.1;
    raio.material.opacity = (0.42 + Math.sin(t * 16) * 0.05) * kr; raio.visible = kr > 0; raio.scale.set(1, alt / 1.3, 1); raio.position.y = -alt / 2.6 - 0.1;
    const kp = suaviza(lim01((k - 2.9) / 4)), foi = k > 7.2;
    v.planta.visible = !foi; v.planta.position.set(v.cx, kp * (ALT - 0.55), v.cy); v.planta.rotation.set(Math.sin(k * 2.2) * 0.35 * kp, k * 2.4 * (kp > 0 ? 1 : 0), 0); v.planta.scale.setScalar(1 - Math.max(0, kp - 0.8) * 3);
    abrirCaminhoRaio(v, suaviza(lim01((k - 0.4) / 0.9)) * (1 - suaviza(lim01((k - 7.7) / 0.8))));
    if (k > 2.4) avisaVisita(v, 'raio');
    if (k > 8.6) acabarVisita();
  }

  // ---------- câmera ----------
  const DIR_CAMERA = new T3.Vector3(1, 0.92, 1).normalize();
  // giro (yaw, limitado para não mostrar as paredes "cortadas"), zoom e arrasto da câmera
  const cam = { ang: 0, zoom: 1, panX: 0, panY: 0, alvoAng: 0, alvoZoom: 1 };
  const VOLTA = Math.PI * 2, ZOOM_MAX = 2.6, ZOOM_MIN = 0.55,   // v1.84: dá para afastar e ver o escritório de longe
  EIXO_Y = new T3.Vector3(0, 1, 0);
  const dirCamera = new T3.Vector3();
  // v2.42: árvore do lado da câmera que cobre o piso da sala some (igual às paredes da frente)
  let arvoresCena = [];
  function esconderArvores() {
    if (!arvoresCena.length) return;
    camera.updateMatrixWorld();
    const cx = tw() / 2, cz = td() / 2, proj = (x, y, z) => new T3.Vector3(x, y, z).project(camera);
    const piso = [proj(-ESP, 0, -ESP), proj(tw() + ESP, 0, -ESP), proj(tw() + ESP, 0, td() + ESP), proj(-ESP, 0, td() + ESP)];
    const dentro = p => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const a = piso[i], b = piso[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    arvoresCena.forEach(a => {
      const perto = (a.x - cx) * dirCamera.x + (a.z - cz) * dirCamera.z > 0;
      a.g.visible = !(perto && dentro(proj(a.x, a.h, a.z)));   // só quando o meio da copa cai em cima do piso
    });
  }
  function ajustarCamera() {
    const alvo = V(tw() / 2 - 0.4, td() / 2 - 0.4, 1.1);
    dirCamera.copy(DIR_CAMERA).applyAxisAngle(EIXO_Y, cam.ang);
    atualizarParedes();
    camera.position.copy(alvo).addScaledVector(dirCamera, 60);
    camera.up.set(0, 1, 0); camera.lookAt(alvo); camera.updateMatrixWorld();
    const inv = camera.matrixWorldInverse;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const x of [-ESP, tw() + ESP]) for (const y of [-ESP, td() + ESP]) for (const z of [-0.45, H]) {
      const p = V(x, y, z).applyMatrix4(inv);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    escala = Math.min(cw * 0.94 / (x1 - x0), ch * livreFrac * (livreFrac < 0.99 ? 0.84 : 0.86) / (y1 - y0)) * cam.zoom;
    // v2.02: com a pessoa pequena na tela (menos de ~60 px de altura), brilho dos olhos, sobrancelhas, nariz e bochechas não são desenhados
    camera.layers[escala * 1.9 >= 60 ? 'enable' : 'disable'](CAMADA_DETALHE);
    const subir = livreFrac < 0.999 ? ch / 2 - (topoLivre + ch * livreFrac / 2) : 0;   // v2.00: centro da sala no meio do espaço livre
    const meiaL = cw / 2 / escala, meiaA = ch / 2 / escala;
    // o arrasto só vale com zoom, e nunca deixa a sala sair da tela
    const folgaX = Math.max(0, (x1 - x0) / 2 - meiaL * 0.6), folgaY = Math.max(0, (y1 - y0) / 2 - meiaA * 0.6);
    cam.panX = Math.max(-folgaX, Math.min(folgaX, cam.panX)); cam.panY = Math.max(-folgaY, Math.min(folgaY, cam.panY));
    const cx = (x0 + x1) / 2 - desloc / escala + cam.panX, cy = (y0 + y1) / 2 - (10 + subir) / escala + cam.panY;
    camera.left = cx - meiaL; camera.right = cx + meiaL; camera.top = cy + meiaA; camera.bottom = cy - meiaA;
    camera.near = 1; camera.far = 200;
    camera.updateProjectionMatrix();
    esconderArvores();
    // sombra do sol cobrindo a sala inteira
    ultimaHoraSol = -1;   // o sol é reposicionado no próximo quadro (depende da hora)
    const s = Math.max(tw(), td()) * 0.9;
    Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 40 });
    sol.shadow.camera.updateProjectionMatrix();
    janelaLuz.position.copy(V(W * 0.55, -4, 4)); janelaLuz.target.position.copy(V(W * 0.6, D * 0.6, 0)); janelaLuz.target.updateMatrixWorld();
  }

  function ajustar() {
    const r = cv.parentElement.getBoundingClientRect();
    cw = r.width; ch = r.height; dpr = Math.min(QUALIDADES[qualidade].dpr, window.devicePixelRatio || 1);
    cv.width = cw * dpr; cv.height = ch * dpr;
    renderer.setPixelRatio(dpr); renderer.setSize(cw, ch, false);
    ajustarCamera();
  }

  // ---------- camada 2D: nomes, balões e marcadores ----------
  const tela = (x, y, z) => { const v = V(x, y, z).project(camera); return [(v.x + 1) / 2 * cw, (1 - v.y) / 2 * ch]; };
  function pilula(x, y, texto, fundo, corTexto = '#fff', tam = 12) {
    ctx.font = `700 ${tam}px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif`;
    const w = ctx.measureText(texto).width + 16, h = tam + 9;
    ctx.fillStyle = fundo; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    return [w, h];
  }
  function balao(x, y, texto, icone) {
    ctx.save();
    ctx.font = '600 12px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif';
    const conteudo = icone ? `${icone} ${texto}` : texto, w = Math.min(190, ctx.measureText(conteudo).width + 18), h = 24;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(45,32,20,.25)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 11);
    ctx.moveTo(x - 5, y); ctx.lineTo(x, y + 7); ctx.lineTo(x + 5, y);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2d42'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(conteudo, x, y - h / 2 + 1, w - 10);
    ctx.restore();
  }
  // v1.87: falas viram um ícone no balão (sem texto, sem cara de chat)
  function iconeFala(txt, ic) {
    const m = String(txt || '').match(/\p{Extended_Pictographic}️?/u);
    if (m) return m[0];
    if (ic) return ic;
    return /\?/.test(txt) ? '❓' : /!/.test(txt) ? '❗' : '💬';
  }
  function pensamento(x, y, icone) {
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(45,32,20,.25)'; ctx.lineWidth = 1.5;
    [[x - 6, y + 10, 3], [x - 2, y + 3, 4.5]].forEach(([cx, cy, r]) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(x + 4, y - 12, 14, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = '15px "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icone, x + 4, y - 11);
    ctx.restore();
  }
  // moedinhas douradas pulando de cada venda (k: 0 → 1 ao longo da animação)
  function moedinhas([x, y], k, semente) {
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI * (0.2 + 0.6 * ((i + (semente % 1)) / 3.5));
      const r = 10 + k * 34, cx = x + Math.cos(ang) * r, cy = y - Math.sin(ang) * r * 1.2 + k * k * 42;
      const giro = Math.abs(Math.cos(k * 9 + i));   // a moeda "gira" ficando fina
      ctx.fillStyle = '#f6c544'; ctx.strokeStyle = '#c98f12'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, 5 * Math.max(0.25, giro), 5, 0, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // v1.48: barrinha de progresso em cima de quem está trabalhando (enche e recomeça, com moedinha ao lado)
  // v1.48: barrinha de progresso em cima de quem está trabalhando (enche e recomeça, com moedinha ao lado)
  // v2.43: desenhada uma vez em 32 etapas e depois só copiada (antes era redesenhada a cada quadro para cada pessoa:
  // ~7% do tempo do jogo com a equipe cheia, pesando em celular simples)
  const BARRA = { w: 34, h: 7, etapas: 32, cache: new Map(), dpr: 0 };
  function spriteBarrinha(e) {
    if (BARRA.dpr !== dpr) { BARRA.cache.clear(); BARRA.dpr = dpr; }
    let c = BARRA.cache.get(e);
    if (c) return c;
    const { w, h } = BARRA, k = e / (BARRA.etapas - 1), W2 = w + 16, H2 = 20;
    c = document.createElement('canvas'); c.width = Math.ceil(W2 * dpr); c.height = Math.ceil(H2 * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const x0 = 14, y = H2 / 2;
    g.fillStyle = 'rgba(255,255,255,.92)'; g.strokeStyle = 'rgba(45,42,62,.35)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(x0, y - h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = '#2fb36d';
    g.beginPath(); g.roundRect(x0 + 1.5, y - h / 2 + 1.5, Math.max(h - 3, (w - 3) * k), h - 3, (h - 3) / 2); g.fill();
    const cx = x0 - 7;
    g.fillStyle = '#f2c14e'; g.strokeStyle = '#c98f1a'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, y, 6, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#8a5a00'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', cx, y + 0.5);
    BARRA.cache.set(e, c);
    return c;
  }
  function barrinha(x, y, k) {
    const e = Math.min(BARRA.etapas - 1, Math.floor(k * BARRA.etapas)), c = spriteBarrinha(e);
    const pulo = k > 0.92 ? Math.sin((k - 0.92) / 0.08 * Math.PI) * 3 : 0;   // a barra cheia dá um pulinho
    ctx.drawImage(c, x - BARRA.w / 2 + 6 - 14, y - 10 - pulo, c.width / dpr, c.height / dpr);
  }
  function desenharCamada2D() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    // v1.87: o nome só aparece no começo e quando o mouse/toque está perto de você
    const pertoVoce = st.tileHover && Math.abs(st.tileHover[0] + 0.5 - vocePos.x) < 1.3 && Math.abs(st.tileHover[1] + 0.5 - vocePos.y) < 1.3;
    if (st.nome && voce && (t < 5 || pertoVoce)) {
      const [x, y] = tela(vocePos.x, vocePos.y, 2.2 + Math.sin(t * 2) * 0.012);
      pilula(x, y, st.nome, 'rgba(30,30,45,.78)');
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(st.nome, x, y + 1);
    }
    if (!st.construcao) modelosEquipe.forEach((m, i) => {
      const f = st.funcionarios[i], r = st.rotinas[i];
      if (!f || !m.g.visible) return;
      const [x, y] = tela(m.g.position.x, m.g.position.z, 2.1);
      if (r && r.fala) pensamento(x + 8, y - 2 + Math.sin(t * 3 + i) * 1.2, iconeFala(r.fala));   // v1.87: ícone, sem texto
      else if (f.triste) {
        ctx.font = '18px "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💢', x + 14, y - 4 + Math.sin(t * 4) * 2);
      } else if (CLARO && r && r.trabalhando) { const [bx, by] = tela(m.g.position.x, m.g.position.z, 1.98); barrinha(bx, by, (t * 0.22 + f.fase * 0.13) % 1); }
    });
    // móvel que precisa de alguém e está sem ninguém: soninho em cima
    if (!st.construcao) st.parados.forEach((pm, i) => {
      const [x, y] = tela(pm.x, pm.y, 1.45 + Math.sin(t * 2 + i) * 0.05);
      ctx.globalAlpha = 0.9; pensamento(x, y, '💤');   // v1.87: só o ícone
      ctx.globalAlpha = 1;
    });
    st.andantes.forEach(a => {
      const [x, y] = tela(a.x, a.y, 2.12);
      if (a.fala) pensamento(x + 8, y - 2 + Math.sin(t * 3 + (a.fase || 0)) * 1.2, iconeFala(a.fala, a.tipo && a.tipo !== 'comum' && typeof TIPOS_CLIENTE !== 'undefined' ? TIPOS_CLIENTE[a.tipo].icone : ''));
      else if (a.tipo && a.tipo !== 'comum' && typeof TIPOS_CLIENTE !== 'undefined') pensamento(x + 10, y - 4 + Math.sin(t * 3 + a.fase) * 1.5, TIPOS_CLIENTE[a.tipo].icone);
    });
    st.bolhas.forEach(b => {
      const [x, y] = tela(b.x, b.y, b.z + b.vida * 0.9);
      if (b.moedas && b.vida < 0.75) moedinhas(tela(b.x, b.y, b.z - 0.3), b.vida / 0.75, b.x * 7 + b.y * 3);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, b.vida - 0.8) / 0.8);
      const [w, h] = pilula(x, y, b.texto, '#2fb36d', '#fff', 13);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.texto, x, y + 1);
      ctx.restore();
    });
    st.alertas.forEach((a, i) => {
      const [x, y] = tela(a.x, a.y, 2.0 + Math.sin(t * 3 + i) * 0.08), r = 14;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e84a5f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.font = `${r * 1.15}px "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(a.icone, x, y + 1);
    });
    if (visita && visita.fase === 'dorme') { const [x, y] = tela(visita.x, visita.y, 1.5 + Math.sin(t * 2) * 0.03); pensamento(x + 6, y, visita.carinho > t ? '❤️' : '💤'); }   // v2.51
    if (st.escuro > 0.01) { ctx.fillStyle = `rgba(14,16,32,${st.escuro})`; ctx.fillRect(0, 0, cw, ch); }
    if (st.interativo && !st.construcao) desenharMarcador(); else marcadorTela = null;
  }
  let marcadorTela = null;   // v2.00: onde o "!" foi desenhado, para o toque nele valer como toque no objeto
  function desenharMarcador() {
    marcadorTela = null;
    const g = pickaveis.find(p => p.userData.id === st.marcador);
    if (!g) return;
    const caixaG = new T3.Box3().setFromObject(g);
    const topo = new T3.Vector3((caixaG.min.x + caixaG.max.x) / 2, caixaG.max.y, (caixaG.min.z + caixaG.max.z) / 2).project(camera);
    const x = (topo.x + 1) / 2 * cw, y = (1 - topo.y) / 2 * ch - 30 - Math.abs(Math.sin(t * 3)) * 9, r = 14;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(x - 6, y + r - 3); ctx.lineTo(x + 6, y + r - 3); ctx.lineTo(x, y + r + 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${r * 1.2}px Fredoka, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + 1);
    const meio = caixaG.getCenter(new T3.Vector3()).project(camera);
    marcadorTela = { x, y: y + 4, id: st.marcador, ox: (meio.x + 1) / 2 * cw, oy: (1 - meio.y) / 2 * ch };
  }

  // ---------- destaque ao passar o mouse ----------
  let destacado = null;
  function destacar(id) {
    const g = id ? [...pickaveis, ...modelosEquipe.map(m => m.g), ...(visita && visita.m ? [visita.m.g] : [])].find(p => p.userData.id === id) : null;
    if (g === destacado) return;
    const pintar = (obj, cor) => obj && obj.traverse(o => { if (o.material && o.material.emissive && !o.userData.brilhoProprio) {
      if (cor) { o.userData.emisAntes = o.userData.emisAntes ?? o.material.emissive.getHex(); o.material.emissive.setHex(cor); }
      else if (o.userData.emisAntes !== undefined) { o.material.emissive.setHex(o.userData.emisAntes); delete o.userData.emisAntes; }
    } });
    pintar(destacado, null);
    destacado = g;
    pintar(destacado, 0x5a3a00);
  }

  // ---------- ciclo do dia: 8h (h = 0) até 18h (h = 1) ----------
  // manhã dourada → meio-dia claro → pôr do sol laranja; as luzes acendem no fim do expediente
  // v2.44: manhã cedo fresca e azulada, meio-dia neutro, fim de tarde dourado, pôr do sol alaranjado
  const CORES_DIA = [
    { h: 0, sol: new T3.Color(0xd6e2ff), ceu: new T3.Color(0xdde8ff), janela: new T3.Color(0xcfe0ff) },
    { h: 0.18, sol: new T3.Color(0xffe9cf), ceu: new T3.Color(0xfff1e0), janela: new T3.Color(0xe6efff) },
    { h: 0.45, sol: new T3.Color(0xfff1dc), ceu: new T3.Color(0xfff4e6), janela: new T3.Color(0xdcecff) },
    { h: 0.68, sol: new T3.Color(0xffc477), ceu: new T3.Color(0xffe2b8), janela: new T3.Color(0xffcf8a) },
    { h: 0.84, sol: new T3.Color(0xff9a52), ceu: new T3.Color(0xffc9a0), janela: new T3.Color(0xffa868) },
    { h: 0.93, sol: new T3.Color(0xe8846a), ceu: new T3.Color(0xb4aed6), janela: new T3.Color(0xa79ccc) },
    { h: 1, sol: new T3.Color(0x7f9cff), ceu: new T3.Color(0x8b9be0), janela: new T3.Color(0x7f95f0) },   // v2.71: luar, para contrastar com as lâmpadas quentes
  ];
  const BRANCO_SOL = new T3.Color(0xfff6ea), solTmp = new T3.Color();
  const cicloTmp = { ceu: new T3.Color(), corSol: new T3.Color(), corJanela: new T3.Color() };
  let horaSuave = 0.35, ultimaHoraSol = -1;
  // ---------- poeira flutuando na luz do dia (mais quando a sala está suja) ----------
  const N_POEIRA = 70;
  let poeira = null;
  function criarPoeira() {
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(N_POEIRA * 3), 3));
    const mat = new T3.PointsMaterial({ color: 0xfff1c9, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
    poeira = new T3.Points(geo, mat);
    poeira.frustumCulled = false; poeira.renderOrder = 2;
    poeira.userData.seeds = Array.from({ length: N_POEIRA }, () => [Math.random(), Math.random(), Math.random(), Math.random() * 6.28, 0.3 + Math.random() * 0.7]);
    scene.add(poeira);
  }
  function animarPoeira(ciclo) {
    if (!poeira) return;
    const suja = Math.min(1, ((st.sujeira || 0) + (100 - st.conservacao) / 12) / 5);
    const alvo = st.construcao || st.escuro > 0.3 ? 0 : (1 - ciclo.noite) * (0.22 + suja * 0.5) * (rep('janelas') ? 1 : 0.55);
    poeira.material.opacity += (alvo - poeira.material.opacity) * 0.05;
    poeira.visible = poeira.material.opacity > 0.01;
    if (!poeira.visible) return;
    const p = poeira.geometry.attributes.position.array;
    poeira.userData.seeds.forEach(([u, v, w, fase, vel], i) => {
      const a = t * 0.12 * vel + fase;
      p[i * 3] = 0.6 + u * (W - 1.2) + Math.sin(a) * 0.35;              // x
      p[i * 3 + 1] = 0.4 + ((w + t * 0.015 * vel) % 1) * 2.4;            // altura
      p[i * 3 + 2] = 0.6 + v * (D - 1.2) + Math.cos(a * 0.8) * 0.35;      // profundidade
    });
    poeira.geometry.attributes.position.needsUpdate = true;
  }

  function cicloDoDia() {
    const alvo = st.hora == null ? 0.35 : st.hora;
    horaSuave += (alvo - horaSuave) * (Math.abs(alvo - horaSuave) > 0.5 ? 0.04 : 0.2);   // a virada do dia escurece/clareia aos poucos
    const h = Math.max(0, Math.min(1, horaSuave));
    let i = 0; while (i < CORES_DIA.length - 2 && h > CORES_DIA[i + 1].h) i++;
    const a = CORES_DIA[i], b = CORES_DIA[i + 1], k = (h - a.h) / (b.h - a.h);
    cicloTmp.corSol.copy(a.sol).lerp(b.sol, k); cicloTmp.ceu.copy(a.ceu).lerp(b.ceu, k); cicloTmp.corJanela.copy(a.janela).lerp(b.janela, k);
    const tarde = Math.max(0, (h - 0.72) / 0.28);              // 0 até ~15h, 1 às 18h
    return {
      h, ...cicloTmp,
      sol: 0.78 + Math.sin(h * Math.PI) * 0.3 - tarde * 0.55,
      ambiente: 0.9 + Math.sin(h * Math.PI) * 0.15 - tarde * 0.4,
      janela: 1 - tarde * 0.6,
      noite: tarde,
      lampadas: 0.7 + tarde * 1.1,
      dourado: Math.max(0, 1 - Math.abs(h - 0.76) / 0.16),   // v2.44: força da "hora dourada" (pico ~16h30)
    };
  }
  function posicionarSol(h) {
    if (Math.abs(h - ultimaHoraSol) < 0.004) return;
    ultimaHoraSol = h;
    // o sol "atravessa" a sala: entra baixo de um lado de manhã e sai baixo do outro no fim da tarde
    // v2.71: fica sempre de lado para a câmera (antes passava por trás dela ao meio-dia, e as sombras se escondiam atrás dos objetos)
    const ang = (0.56 + h * 0.16) * Math.PI, alt = 7.5 + Math.sin(h * Math.PI) * 6;
    sol.position.copy(V(tw() / 2 + Math.cos(ang) * 11, td() / 2 + Math.sin(ang) * 11, alt));
    sol.target.position.copy(V(tw() / 2, td() / 2, 0)); sol.target.updateMatrixWorld();
  }

  // ---------- loop ----------
  // v1.35 (desempenho): com muita gente na sala, os bonecos param de projetar sombra (fica a sombra de contato)
  let multidao = false;
  function ajustarSombrasMultidao() {
    const n = modelosEquipe.length + modelosClientes.size + 1;   // só gente conta
    const lim = QUALIDADES[qualidade].penumbra ? 34 : 16;   // v2.71: com o sol de lado a sombra das pessoas aparece; o computador em Alta aguenta mais gente
    if ((n > lim) === multidao) return;
    multidao = n > lim;
    [grupoEquipe, grupoClientes].forEach(gr => gr.traverse(o => { if (o.userData.projetam) o.userData.projetam.forEach(c => { c.castShadow = !multidao; }); }));
    if (voce && voce.g.userData.projetam) voce.g.userData.projetam.forEach(c => { c.castShadow = !multidao; });
  }
  function iluminar() {   // luz: arandelas piscando até a elétrica ser feita; sala mais viva quando conservada
    const n = Math.sin(t * 13) * Math.sin(t * 3.7) + Math.sin(t * 1.3), f = rep('eletrica') || n > -1.25 ? 1 : 0.12;
    const c = st.conservacao / 100, ciclo = cicloDoDia();
    luzesParede.forEach(({ luz, bulbo }) => { luz.intensity = (0.45 + ciclo.noite * LUZ.lampada) * f; bulbo.material.emissiveIntensity = 1.6 * f * (0.5 + ciclo.lampadas * 0.5); });
    luminarias.forEach(({ brilho, cone, halo }) => { brilho.material.opacity = halo ? 0.46 * ciclo.noite : 0.04 + 0.42 * ciclo.noite; if (halo) brilho.visible = ciclo.noite > 0.02; if (cone) cone.material.emissiveIntensity = 0.5 + ciclo.noite * 1.6; });
    paredeClara.forEach(m => { m.emissiveIntensity = 0.13 * Math.min(1, ciclo.ambiente); });
    atualizarVidro(ciclo); salaViva.forEach(f => f(ciclo));   // v2.38
    RIM.forca.value = Math.max(0.35, Math.min(1, ciclo.ambiente)) * (CLARO ? 1 : 0.7);   // v1.95: contorno mais fraco à noite
    hemi.intensity = (CLARO ? LUZ.hemi + c * 0.08 : 0.28 + c * 0.14) * ciclo.ambiente; hemi.color.copy(ciclo.ceu);
    sol.intensity = (CLARO ? LUZ.sol + c * 0.25 : 1.1 + c * 0.5) * ciclo.sol; sol.color.copy(CLARO ? solTmp.copy(ciclo.corSol).lerp(BRANCO_SOL, 0.5 - ciclo.dourado * 0.3) : ciclo.corSol);   // v2.44: no fim da tarde o branco dilui menos o dourado
    janelaLuz.intensity = (rep('janelas') ? LUZ.janela : 0.1) * ciclo.janela; janelaLuz.color.copy(ciclo.corJanela);
    posicionarSol(ciclo.h);
    animarPoeira(ciclo);
  }
  function desenharCena() {
    AMBIENTE.k = LUZ.env + (LUZ.envNoite - LUZ.env) * Math.max(0, Math.min(1, (horaSuave - 0.72) / 0.28)); renderer.toneMappingExposure = LUZ.expo;
    try { renderer.render(scene, camera); } finally { AMBIENTE.k = 1; }
  }
  let vezSombra = false;
  function quadro(ts) {
    t = ts / 1000;
    ajustarSombrasMultidao();
    const dt = Math.min(0.1, (ts - (ultimoQuadro || ts)) / 1000);
    ultimoQuadro = ts;
    // um erro na lógica não pode congelar a tela inteira
    if (cb.tick) try { cb.tick(dt); } catch (e) { console.error(e); }
    st.escuro += (st.escuroAlvo - st.escuro) * 0.035;
    const alvoDesloc = st.construcao && cw > 1000 ? -Math.min(190, cw * 0.14) : 0;
    let mexeu = false;
    if (Math.abs(alvoDesloc - desloc) > 0.3) { desloc += (alvoDesloc - desloc) * 0.12; mexeu = true; }
    // v2.00: no celular, com a Reforma aberta embaixo, a sala sobe e cabe no espaço livre acima do painel
    let alvoLivre = 1;
    if (st.construcao && cw < 900 && Math.floor(t * 10) !== ultimaMedidaLivre) {   // mede 10 vezes por segundo
      ultimaMedidaLivre = Math.floor(t * 10);
      const ob = document.getElementById('obra');
      if (ob && ob.offsetParent && !ob.classList.contains('recolhida')) {
        const r0 = cv.getBoundingClientRect(), topo = ob.getBoundingClientRect().top - r0.top;
        const rl = document.getElementById('relogio');   // o relógio cobre o alto da tela: a sala fica entre ele e o painel
        const cima = rl && rl.offsetParent ? Math.max(0, Math.min(topo - 80, rl.getBoundingClientRect().bottom - r0.top)) : 0;
        if (topo > 80 && topo < ch * 0.85) { alvoLivre = (topo - cima) / ch; topoLivreMedido = cima; }
      }
      livreAlvoMedido = alvoLivre;
    } else if (st.construcao && cw < 900) alvoLivre = livreAlvoMedido;
    else if (st.orbita && cw <= 720) {   // v2.62: na entrada do jogador novo, a sala cabe acima do cartão
      const ce = document.querySelector('.card-entrada');
      if (ce) { const topo = ce.getBoundingClientRect().top - cv.getBoundingClientRect().top; if (topo > 120 && topo < ch * 0.85) { alvoLivre = topo / ch; topoLivreMedido = 0; } }
    }
    if (Math.abs(alvoLivre - livreFrac) > 0.002) { livreFrac += (alvoLivre - livreFrac) * 0.14; mexeu = true; }
    { const alvoTopo = alvoLivre < 0.999 ? topoLivreMedido : 0; if (Math.abs(alvoTopo - topoLivre) > 0.3) { topoLivre += (alvoTopo - topoLivre) * 0.14; mexeu = true; } }
    if (st.orbita) { cam.alvoAng = VOLTA * Math.round(cam.ang / VOLTA) + Math.sin(t * 0.13) * 0.5; cam.alvoZoom = 1.12; cam.panX = cam.panY = 0; }
    if (Math.abs(cam.alvoAng - cam.ang) > 0.0005) { cam.ang += (cam.alvoAng - cam.ang) * (st.orbita ? 0.03 : 0.15); mexeu = true; }
    if (Math.abs(cam.alvoZoom - cam.zoom) > 0.0005) { cam.zoom += (cam.alvoZoom - cam.zoom) * 0.18; mexeu = true; }
    if (mexeu || camSuja) { camSuja = false; ajustarCamera(); }

    if (sujo) { reconstruir(); destacado = null; }
    else if (moveisSujos) { atualizarMoveis(); destacado = null; }   // v1.96: só os móveis que mudaram
    const sigEq = st.construcao ? assinaturaEquipe : JSON.stringify(st.funcionarios) + (st.corMarca || '') + (st.uniformeEscolhido ? '!' : '');
    if (sigEq !== assinaturaEquipe) { assinaturaEquipe = sigEq; reconstruirEquipe(); destacado = null; }
    grupoEquipe.visible = !st.construcao;
    grupoGrade.visible = st.construcao;
    atualizarFantasma();
    atualizarClientes();
    animarEquipe();
    moverVoce(dt);
    desviarPessoas(dt);
    try { animarVisita(dt); } catch (e) { console.error(e); acabarVisita(); }   // v2.51
    caixasEntrega.forEach(c => { const k = Math.abs(Math.sin(t * 2.6 + c.fase)); c.g.position.y = k * k * 0.05; c.g.scale.set(1 + 0.03 * (1 - k), 1 - 0.04 * (1 - k), 1 + 0.03 * (1 - k)); });
    if (voce) voce.piscar(t, 0.5);
    animar.forEach(f => f());

    iluminar();
    // v2.60: no celular a sombra é refeita um quadro sim, outro não (ela pesa quase metade do desenho e a diferença não aparece)
    const alterna = QUALIDADES[qualidade].sombraAlterna && sol.shadow.map;
    if (alterna) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (vezSombra = !vezSombra); }
    animarFesta();

    desenharCena();
    if (alterna) renderer.shadowMap.autoUpdate = true;
    if (QUALIDADES[qualidade].penumbra && !penumbraOff) try { desenharPenumbra(); } catch (e) { penumbraOff = true; renderer.setRenderTarget(null); console.error(e); }
    desenharCamada2D();
    medirDesempenho(ts);
    requestAnimationFrame(quadro);
  }

  // ---------- mouse ----------
  function apontar(e) {
    const r = cv.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
  }
  function idNoPonto(e) {
    if (!st.interativo || st.fantasma) return null;
    if (marcadorTela && !st.construcao && st.marcador === marcadorTela.id) {   // v2.00: tocar no "!" abre o objeto marcado (no celular o objeto é pequeno e o "!" fica por cima de outros)
      const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * cw, py = (e.clientY - r.top) / r.height * ch;
      // v2.04: vale o caminho todo do "!" até o objeto (antes, um pouco ao lado abria as caixas de trás ou a mesa); no dedo a folga é maior
      const { x, y, ox, oy } = marcadorTela, dx = ox - x, dy = oy - y;
      const k = Math.max(0, Math.min(1, ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(px - x - dx * k, py - y - dy * k) < (ultimoPonteiro === 'mouse' ? 30 : 42)) return marcadorTela.id;
    }
    apontar(e);
    const alvos = [...pickaveis.filter(p => !st.construcao || p.userData.id.startsWith('m') || p.userData.id === 'porta'), ...(st.construcao ? [] : modelosEquipe.map(m => m.g)), ...(visita && !st.construcao ? [visita.m ? visita.m.g : visita.o.g] : [])];
    const hit = ray.intersectObjects(alvos, true).find(h => h.object.visible);
    if (!hit) return null;
    for (let o = hit.object; o; o = o.parent) if (o.userData.id) return o.userData.id;
    return null;
  }
  function tileNoPonto(e) {
    if (!st.fantasma) return null;
    apontar(e);
    const p = new T3.Vector3();
    if (!ray.ray.intersectPlane(chao, p)) return null;
    const [w, d] = tamanho(defMovel(st.fantasma.tipo), st.fantasma.rot);
    return [Math.round(p.x - w / 2), Math.round(p.z - d / 2)];
  }

  // Mapa de ambiente: uma "sala invisível" de paredes quentes com janelas claras,
  // pré-filtrada (PMREM). Dá a luz ambiente difusa e os reflexos suaves nos materiais.
  function criarAmbiente() {
    const amb = new T3.Scene(), base = new T3.BoxGeometry(1, 1, 1);
    const sala = new T3.Mesh(base, new T3.MeshBasicMaterial({ color: 0x8c7d6c, side: T3.BackSide }));
    sala.scale.set(20, 8, 20); sala.position.y = 3; amb.add(sala);
    const chaoA = new T3.Mesh(base, new T3.MeshBasicMaterial({ color: 0x5e4c3b })); chaoA.scale.set(20, 0.1, 20); chaoA.position.y = -0.9; amb.add(chaoA);
    const painel = (x, y, z, w, h, d, forca, cor = 0xffffff) => {
      const m = new T3.Mesh(base, new T3.MeshBasicMaterial({ color: cor })); m.material.color.multiplyScalar(forca);
      m.scale.set(w, h, d); m.position.set(x, y, z); amb.add(m);
    };
    painel(0, 6.9, 0, 6, 0.1, 6, 2.2, 0xfff3e0);     // teto iluminado
    painel(9.9, 3, -2, 0.1, 3, 5, 3.0, 0xdfeeff);    // janela fria
    painel(-3, 3, -9.9, 6, 3, 0.1, 2.0, 0xffe9c8);   // janela quente
    painel(-9.9, 2, 4, 0.1, 2, 3, 1.2);
    const pmrem = new T3.PMREMGenerator(renderer);
    const tx = pmrem.fromScene(amb, 0.04).texture;
    pmrem.dispose(); base.dispose();
    return tx;
  }

  function init(canvas, callbacks) {
    cv = canvas; ctx = cv.getContext('2d'); cb = callbacks || {};
    aquecerMini();
    glc = document.createElement('canvas');
    glc.className = 'cena-3d';
    cv.parentElement.insertBefore(glc, cv);
    renderer = new T3.WebGLRenderer({ canvas: glc, antialias: true, alpha: true });
    if (!/[?&]dev\b/.test(location.search)) renderer.debug.checkShaderErrors = false;   // v2.43: a checagem trava o quadro esperando o shader compilar (no celular, centenas de ms)
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    // fluxo de cor "físico": cores em sRGB, cálculo de luz linear e tone mapping de cinema
    renderer.outputEncoding = T3.sRGBEncoding;
    renderer.toneMapping = tomDeCor(); renderer.toneMappingExposure = CLARO ? 1.06 : 0.95;
    renderer.physicallyCorrectLights = false;
    scene = new T3.Scene();
    scene.environment = criarAmbiente();
    camera = new T3.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    hemi = new T3.HemisphereLight(0xfff1dc, CLARO ? 0xd9c4a6 : 0x6b5a48, 0.35); scene.add(hemi);
    sol = new T3.DirectionalLight(0xffe7c4, 1.5);
    sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.015; sol.shadow.radius = CLARO ? 9 : 5;
    scene.add(sol, sol.target);
    // luz fria e suave entrando pelas janelas (sem sombra)
    janelaLuz = new T3.DirectionalLight(0xcfe4ff, 0.45);
    scene.add(janelaLuz, janelaLuz.target);
    grupoSala = new T3.Group(); grupoEquipe = new T3.Group(); grupoClientes = new T3.Group(); grupoFantasma = new T3.Group(); grupoGrade = new T3.Group();
    scene.add(grupoSala, grupoEquipe, grupoClientes, grupoFantasma, grupoGrade);
    criarPoeira();

    new ResizeObserver(ajustar).observe(cv.parentElement);
    ajustar();
    cv.addEventListener('mousemove', e => {
      foraDaCena = false;
      st.tileHover = tileNoPonto(e);
      hoverId = idNoPonto(e);
      destacar(st.interativo ? hoverId : null);
      cv.style.cursor = st.fantasma ? 'crosshair' : hoverId ? 'pointer' : 'default';
      cb.hover && cb.hover(hoverId, e.clientX, e.clientY);
    });
    // v2.67: com um móvel na mão, sair da sala para tocar em "Girar" não apaga o lugar escolhido (o móvel sumia)
    cv.addEventListener('mouseleave', () => { hoverId = null; foraDaCena = true; if (!st.fantasma) st.tileHover = null; destacar(null); cb.hover && cb.hover(null); });
    // câmera: roda = zoom · botão direito (ou Shift) arrastando = girar · arrastar com zoom = mover
    // toque: 1 dedo gira (ou move, com zoom), 2 dedos = pinça (zoom) e giro
    cv.addEventListener('wheel', e => {
      if (!st.interativo || st.orbita) return;
      e.preventDefault();
      controleCamera('zoom', e.deltaY < 0 ? 1.15 : 1 / 1.15);
    }, { passive: false });
    const toques = new Map();
    let arrasto = null, gesto = null;
    cv.addEventListener('pointerdown', e => {
      ultimoPonteiro = e.pointerType || 'mouse';
      if (!st.interativo || st.orbita) return;
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (toques.size === 2) {
        const [a, b] = [...toques.values()];
        gesto = { dist: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) };
        arrasto = null;
      } else arrasto = { x: e.clientX, y: e.clientY, girar: e.button === 2 || e.shiftKey, total: 0, chao: tileNoPonto(e), previa: previaToque };
    });
    window.addEventListener('pointermove', e => {
      if (!toques.has(e.pointerId)) return;
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (gesto && toques.size >= 2) {
        const [a, b] = [...toques.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
        controleCamera('zoom', dist / gesto.dist, true);
        // diferença de ângulo sempre entre -180° e 180° (senão, ao passar da horizontal, a sala dava uma volta)
        let dAng = ang - gesto.ang;
        if (dAng > Math.PI) dAng -= 2 * Math.PI; else if (dAng < -Math.PI) dAng += 2 * Math.PI;
        controleCamera('girar', dAng * 0.8, true);
        gesto = { dist, ang }; arrastou = true;
        return;
      }
      // v2.08: com um móvel na mão, o dedo arrasta o móvel (anda o mesmo tanto que o dedo, sem ficar escondido embaixo dele)
      if (st.fantasma && arrasto && e.pointerType !== 'mouse') {
        const agora = tileNoPonto(e);
        if (!agora || !arrasto.chao || !arrasto.previa) return;
        let alvo = [arrasto.previa[0] + agora[0] - arrasto.chao[0], arrasto.previa[1] + agora[1] - arrasto.chao[1]];
        if (cb.limitar) alvo = cb.limitar(alvo);
        if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) < 8 && !arrastou) return;
        arrastou = true;
        if (!previaToque || alvo[0] !== previaToque[0] || alvo[1] !== previaToque[1]) mostrarPrevia(alvo);
        return;
      }
      if (!arrasto || st.fantasma) return;
      const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
      arrasto.total += Math.abs(dx) + Math.abs(dy);
      arrasto.x = e.clientX; arrasto.y = e.clientY;
      if (arrasto.total < 6) return;
      arrastou = true;
      // sem zoom, arrastar com um dedo gira a sala (não há o que mover); com zoom, move
      if (arrasto.girar || cam.alvoZoom < 1.05) controleCamera('girar', -dx * 0.006, true);
      else { cam.panX -= dx / escala; cam.panY += dy / escala; camSuja = true; }
    });
    const soltar = e => {
      if (!toques.delete(e.pointerId)) return;
      if (toques.size < 2) gesto = null;
      // tirou um dos dois dedos: o que ficou continua a partir de onde está (sem salto)
      if (toques.size === 1 && arrastou) { const [r] = [...toques.values()]; arrasto = { x: r.x, y: r.y, girar: false, total: 6 }; }
      if (!toques.size) { arrasto = null; setTimeout(() => { arrastou = false; }, 0); }
    };
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    cv.addEventListener('click', e => {
      if (arrastou) return;
      if (st.fantasma) {
        const tile = tileNoPonto(e);
        if (!tile) return;
        // v2.00: no toque, o 1º toque mostra onde o móvel fica; tocar de novo no mesmo lugar (ou no ✓) confirma
        if (ultimoPonteiro !== 'mouse') {
          const mesmo = previaToque && previaToque[0] === tile[0] && previaToque[1] === tile[1];
          if (!mesmo) { mostrarPrevia(tile); return; }
        }
        previaToque = null;
        if (cb.colocar) cb.colocar(tile[0], tile[1]);
        return;
      }
      const id = idNoPonto(e);
      if (id && cb.click) cb.click(id, e.clientX, e.clientY);
    });
    cv.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (st.fantasma && !arrastou) cb.cancelar && cb.cancelar();
    });
    aplicarQualidade();
    requestAnimationFrame(quadro);
  }

  // O que muda a cena estática (o resto é animado a cada quadro)
  const CHAVES_ESTATICAS = ['terreno', 'sujeira', 'reparos', 'corParede', 'piso', 'porta', 'moveis', 'tema', 'letreiro', 'cartaz', 'mapa', 'medalhas', 'poca', 'jogador', 'entregas', 'carro'];
  // v2.04: 'construcao' saiu da lista: abrir/fechar a Reforma refazia a sala inteira (~0,7 s de travada) só para mostrar a grade, que já liga e desliga no quadro
  function set(valores) {
    if ('fantasma' in valores && !valores.fantasma) { previaToque = null; if (foraDaCena) st.tileHover = null; }
    for (const k in valores) {
      if (k === 'escuro') st.escuroAlvo = valores[k];
      else if (k === 'escuroJa') st.escuro = st.escuroAlvo = valores[k];   // sem transição (capturas de tela)
      else if (k === 'tamanho') {
        const [w, d] = valores[k];
        if (w !== W || d !== D) { W = w; D = d; sujo = true; if (renderer) ajustar(); }
      }
      else if (k === 'terreno') {   // v1.37
        const t = valores[k] || { dims: [W, D], lotes: [] };
        lotesR = t.lotes || [];
        const jl = JSON.stringify(lotesR); if (jl !== lotesJ) { lotesJ = jl; sujo = true; }
        st.terreno = t;
        if (t.dims[0] !== TWd || t.dims[1] !== TDd) { TWd = t.dims[0]; TDd = t.dims[1]; sujo = true; if (renderer) ajustar(); }
      }
      else st[k] = valores[k];
    }
    // v1.96: mudança só nos móveis não refaz a sala inteira (a mesa do tio conta como "sala": o notebook e o celular vão junto)
    const sig = JSON.stringify(CHAVES_ESTATICAS.map(k => k === 'moveis' ? mesaTioAtual() || null : st[k])) + W + 'x' + D;
    const sigMov = JSON.stringify(st.moveis || []);
    if (sig !== assinatura) { assinatura = sig; assinaturaMoveis = sigMov; sujo = true; }
    else if (sigMov !== assinaturaMoveis) { assinaturaMoveis = sigMov; moveisSujos = true; }
  }

  // ---------- controle da câmera (botões, roda, toque) ----------
  let arrastou = false;
  function controleCamera(op, valor, imediato) {
    if (op === 'zoom') cam.alvoZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.alvoZoom * valor));
    else if (op === "girar") cam.alvoAng += valor;   // volta completa: as paredes da frente somem sozinhas
    else if (op === "centro") { cam.alvoAng = VOLTA * Math.round(cam.alvoAng / VOLTA); cam.alvoZoom = 1; cam.panX = cam.panY = 0; }
    // imediato: só o que mudou (girar não pode "puxar" um zoom que ainda está animando)
    if (imediato && op === 'girar') cam.ang = cam.alvoAng;
    if (imediato && op === 'zoom') cam.zoom = cam.alvoZoom;
    camSuja = true;
  }

  // ---------- desempenho: avisa o jogo quando o aparelho não está dando conta ----------
  // mede janelas de 5 s com o jogo visível e em movimento; FPS médio baixo duas vezes seguidas = lento
  const DESEMP = { janela: 5000, minimo: 38, grave: 20 };
  let desempIni = 0, desempQuadros = 0, desempRuins = 0;
  function medirDesempenho(ts) {
    if (document.hidden || st.orbita) { desempIni = 0; return; }
    if (!desempIni) { desempIni = ts; desempQuadros = 0; return; }
    desempQuadros++;
    const passou = ts - desempIni;
    if (passou < DESEMP.janela) return;
    const fps = desempQuadros * 1000 / passou;
    desempIni = ts; desempQuadros = 0;
    desempRuins = fps < DESEMP.grave ? 2 : fps < DESEMP.minimo ? desempRuins + 1 : 0;   // v2.60: travando muito, não espera a segunda medida
    if (desempRuins >= 2) { desempRuins = 0; window.dispatchEvent(new CustomEvent('dzi-lento', { detail: { fps: Math.round(fps), qualidade } })); }
  }

  // ---------- v1.65: penumbra entre os objetos (oclusão de ambiente em tempo real) ----------
  // Depois do quadro normal: (1) desenha só a profundidade da cena, em meia resolução; (2) calcula, para cada
  // ponto, quanto ele está "fechado" pelos vizinhos (embaixo da mesa, entre cadeiras, no vão da estante);
  // (3) escurece a tela multiplicando por esse valor, com um desfoque que respeita as bordas.
  // Só na qualidade Alta em computador: no celular o custo não compensa.
  const PEN = { raio: 0.8, forca: 2.3, amostras: 12 };
  let pen = null;
  const QUAD_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const PEN_COMUM = `
    uniform sampler2D tProf; uniform vec4 uCam; uniform vec2 uPerto; uniform vec2 uTam;
    float prof(vec2 uv) { return texture2D(tProf, uv).x; }
    // câmera ortográfica: a posição no espaço da câmera sai direto do uv e da profundidade
    vec3 posVista(vec2 uv, float d) { return vec3(mix(uCam.x, uCam.y, uv.x), mix(uCam.z, uCam.w, uv.y), -(uPerto.x + d * (uPerto.y - uPerto.x))); }
  `;
  function criarPenumbra() {
    const rtProf = new T3.WebGLRenderTarget(1, 1, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter, depthBuffer: true });
    rtProf.depthTexture = new T3.DepthTexture(1, 1, T3.UnsignedIntType);
    const rtAO = new T3.WebGLRenderTarget(1, 1, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: false });
    const uniComuns = () => ({ tProf: { value: rtProf.depthTexture }, uCam: { value: new T3.Vector4() }, uPerto: { value: new T3.Vector2() }, uTam: { value: new T3.Vector2() } });
    const matAO = new T3.ShaderMaterial({
      uniforms: { ...uniComuns(), uRaio: { value: PEN.raio }, uForca: { value: PEN.forca }, uPx: { value: 1 } },
      vertexShader: QUAD_VS, depthTest: false, depthWrite: false,
      fragmentShader: PEN_COMUM + `
        uniform float uRaio, uForca, uPx; varying vec2 vUv;
        const int N = ${PEN.amostras};
        void main() {
          float d = prof(vUv);
          if (d >= 0.9999) { gl_FragColor = vec4(1.0); return; }
          vec3 p = posVista(vUv, d);
          // normal pelos vizinhos (o lado mais parecido, para não "vazar" nas bordas)
          vec2 tx = 1.0 / uTam;
          vec3 pr = posVista(vUv + vec2(tx.x, 0.0), prof(vUv + vec2(tx.x, 0.0))), pl = posVista(vUv - vec2(tx.x, 0.0), prof(vUv - vec2(tx.x, 0.0)));
          vec3 pu = posVista(vUv + vec2(0.0, tx.y), prof(vUv + vec2(0.0, tx.y))), pd = posVista(vUv - vec2(0.0, tx.y), prof(vUv - vec2(0.0, tx.y)));
          vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl;
          vec3 dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;
          vec3 n = normalize(cross(dx, dy));
          // espiral de amostras, girada por pixel num padrão 4x4 (o desfoque depois apaga o padrão)
          vec2 f = mod(floor(gl_FragCoord.xy), 4.0);
          float giro = (f.x * 4.0 + f.y) * 0.3927 + fract(sin(dot(f, vec2(12.9898, 78.233))) * 43758.5453) * 0.4;
          float r2 = uRaio * uRaio, oc = 0.0;
          for (int i = 0; i < N; i++) {
            float a = (float(i) + 0.5) / float(N);
            float ang = a * 2.3999632 * float(N) + giro;
            vec2 off = vec2(cos(ang), sin(ang)) * a * uRaio * uPx;
            vec2 uv2 = vUv + off * tx;
            vec3 v = posVista(uv2, prof(uv2)) - p;
            float vv = dot(v, v), vn = dot(v, n);
            float cai = max(0.0, 1.0 - vv / r2);
            oc += max(0.0, vn / sqrt(vv + 1e-4) - 0.2) * cai;
          }
          float ao = clamp(1.0 - uForca * oc / float(N), 0.0, 1.0);
          gl_FragColor = vec4(vec3(ao), 1.0);
        }`,
    });
    // desfoque que respeita as bordas, ainda em meia resolução (em tela cheia custava caro)
    const rtBlur = new T3.WebGLRenderTarget(1, 1, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: false });
    const matBlur = new T3.ShaderMaterial({
      uniforms: { ...uniComuns(), tAO: { value: rtAO.texture } },
      vertexShader: QUAD_VS, depthTest: false, depthWrite: false,
      fragmentShader: PEN_COMUM + `
        uniform sampler2D tAO; varying vec2 vUv;
        void main() {
          vec2 tx = 1.0 / uTam;
          float d0 = prof(vUv), soma = 0.0, peso = 0.0;
          if (d0 >= 0.9999) { gl_FragColor = vec4(1.0); return; }
          float z0 = uPerto.x + d0 * (uPerto.y - uPerto.x);
          for (int x = -2; x <= 1; x++) for (int y = -2; y <= 1; y++) {
            vec2 uv2 = vUv + (vec2(float(x), float(y)) + 0.5) * tx;
            float z = uPerto.x + prof(uv2) * (uPerto.y - uPerto.x);
            float w = 1.0 / (0.02 + abs(z - z0) * 8.0);
            soma += texture2D(tAO, uv2).x * w; peso += w;
          }
          float ao = soma / peso;
          gl_FragColor = vec4(vec3(ao), 1.0);
        }`,
    });
    // multiplica a cor que já está na tela; o alfa (fundo transparente) fica como está
    const matMisturar = new T3.ShaderMaterial({
      uniforms: { tAO: { value: rtBlur.texture } },
      vertexShader: QUAD_VS, depthTest: false, depthWrite: false, transparent: true,
      blending: T3.CustomBlending, blendEquation: T3.AddEquation, blendSrc: T3.DstColorFactor, blendDst: T3.ZeroFactor,
      blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor,
      fragmentShader: 'uniform sampler2D tAO; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(0.33, 0.3, 0.28), vec3(1.0), texture2D(tAO, vUv).x), 1.0); }',   // v2.64: sombra quente no lugar do cinza, que parecia sujeira
    });
    const quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), matAO); quad.frustumCulled = false;
    const cenaQuad = new T3.Scene(); cenaQuad.add(quad);
    const camQuad = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const matProf = new T3.MeshBasicMaterial({ colorWrite: false });
    return { rtProf, rtAO, rtBlur, matAO, matBlur, matMisturar, quad, cenaQuad, camQuad, matProf, w: 0, h: 0, vez: 0, assin: '' };
  }
  // o que não deve entrar na profundidade: transparentes (vidro, sombras falsas, poeira) e linhas da grade
  const foraDaPenumbra = o => !o.isMesh || (o.material && (Array.isArray(o.material) ? o.material[0] : o.material).transparent);
  function desenharPenumbra(forcar) {
    if (!pen) pen = criarPenumbra();
    // resolução pelo tamanho da tela em pontos (não pelos pixels físicos): numa tela retina custaria 4x mais
    const w = Math.max(1, Math.round(cw * 0.6)), h = Math.max(1, Math.round(ch * 0.6));
    let mudou = !!forcar;
    if (w !== pen.w || h !== pen.h) { pen.w = w; pen.h = h; pen.rtProf.setSize(w, h); pen.rtAO.setSize(w, h); pen.rtBlur.setSize(w, h); mudou = true; }
    // quase tudo fica parado: recalcula a cada 3 quadros, ou já, se a câmera mexeu (girar, zoom, arrastar)
    const assin = [camera.left, camera.right, camera.top, camera.bottom, camera.position.x, camera.position.z].map(v => v.toFixed(4)).join();
    if (assin !== pen.assin) { pen.assin = assin; mudou = true; }
    if (mudou || ++pen.vez % 3 === 0) calcularPenumbra(w, h);
    // 3) escurece a tela (barato: uma leitura por pixel)
    pen.quad.material = pen.matMisturar; renderer.setRenderTarget(null);
    const auto = renderer.autoClear; renderer.autoClear = false;
    renderer.render(pen.cenaQuad, pen.camQuad);
    try { desenharReflexoEBrilho(w, h); } finally { renderer.autoClear = auto; }
  }
  // ---------- v2.71: reflexo no piso polido e brilho em volta das luzes (qualidade Alta, computador) ----------
  // Usa a imagem que já está na tela e a profundidade da penumbra: não desenha a cena outra vez.
  let pos = null;
  const tamPos = new T3.Vector2();
  function criarPos() {
    const alvo = () => new T3.WebGLRenderTarget(1, 1, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: false });
    const mat = (uniforms, fragmentShader, extra) => new T3.ShaderMaterial({ uniforms, vertexShader: QUAD_VS, depthTest: false, depthWrite: false, fragmentShader, ...extra });
    const r = { refl: alvo(), b1: alvo(), b2: alvo(), cor: null, w: 0, h: 0 };
    r.matRefl = mat({ tProf: { value: pen.rtProf.depthTexture }, uCam: { value: new T3.Vector4() }, uPerto: { value: new T3.Vector2() }, uTam: { value: new T3.Vector2() }, tCor: { value: null }, uMundo: { value: new T3.Matrix4() }, uRaio: { value: new T3.Vector3() }, uSala: { value: new T3.Vector4() } }, PEN_COMUM + `
      uniform sampler2D tCor; uniform mat4 uMundo; uniform vec3 uRaio; uniform vec4 uSala; varying vec2 vUv;
      const int N = 22;
      void main() {
        gl_FragColor = vec4(0.0);
        float d = prof(vUv); if (d >= 0.9999) return;
        vec3 p = posVista(vUv, d); vec3 m = (uMundo * vec4(p, 1.0)).xyz;
        if (abs(m.y) > 0.012 || m.x < uSala.x || m.x > uSala.y || m.z < uSala.z || m.z > uSala.w) return;   // só o piso da sala
        float giro = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        for (int i = 0; i < N; i++) {
          float k = (float(i) + 0.3 + giro) / float(N), dist = k * k * 2.2 + 0.02;
          vec3 q = p + uRaio * dist; vec2 uv = vec2((q.x - uCam.x) / (uCam.y - uCam.x), (q.y - uCam.z) / (uCam.w - uCam.z));
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return;
          float atras = posVista(uv, prof(uv)).z - q.z;   // > 0: o raio passou para trás de alguma coisa
          if (atras > 0.0 && atras < 0.12 + dist * 0.16) { float a = pow(1.0 - k, 1.1); gl_FragColor = vec4(texture2D(tCor, uv).rgb * a, a); return; }
        }
      }`);
    r.matPorRefl = mat({ tR: { value: r.refl.texture }, uPx: { value: new T3.Vector2() }, uForca: { value: 0 } }, `
      uniform sampler2D tR; uniform vec2 uPx; uniform float uForca; varying vec2 vUv;
      void main() { vec4 c = vec4(0.0); for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) c += texture2D(tR, vUv + vec2(float(x), float(y)) * uPx); gl_FragColor = c / 25.0 * uForca; }`,
    { transparent: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor });
    r.matClaro = mat({ tCor: { value: null }, uPx: { value: new T3.Vector2() }, uLim: { value: 0.8 } }, `
      uniform sampler2D tCor; uniform vec2 uPx; uniform float uLim; varying vec2 vUv;
      void main() { vec3 c = vec3(0.0); for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) c += texture2D(tCor, vUv + (vec2(float(x), float(y)) - 0.5) * 2.0 * uPx).rgb; c *= 0.25;
        gl_FragColor = vec4(c * smoothstep(uLim, 1.0, max(c.r, max(c.g, c.b))), 1.0); }`);
    r.matBorra = mat({ tR: { value: null }, uDir: { value: new T3.Vector2() } }, `
      uniform sampler2D tR; uniform vec2 uDir; varying vec2 vUv;
      void main() { vec3 c = vec3(0.0); float s = 0.0; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 22.0); c += texture2D(tR, vUv + uDir * float(i)).rgb * w; s += w; } gl_FragColor = vec4(c / s, 1.0); }`);
    r.matPorBrilho = mat({ tR: { value: r.b1.texture }, uForca: { value: 0 } }, 'uniform sampler2D tR; uniform float uForca; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tR, vUv).rgb * vec3(1.0, 0.86, 0.66) * uForca, 0.0); }',
      { transparent: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor });
    return r;
  }
  function desenharReflexoEBrilho(w, h) {
    const polido = Math.max(0, Math.min(1, (0.78 - brilhoPiso(st.piso)) / 0.46)), reflexo = rep('piso') || st.piso ? polido * LUZ.reflexo : 0;
    const noite = Math.max(0, Math.min(1, (horaSuave - 0.6) / 0.3)), brilho = noite * LUZ.brilho;
    if (reflexo < 0.03 && brilho < 0.02) return;
    if (!pos) pos = criarPos();
    renderer.getDrawingBufferSize(tamPos);
    if (!pos.cor || pos.cor.image.width !== tamPos.x || pos.cor.image.height !== tamPos.y) { if (pos.cor) pos.cor.dispose(); pos.cor = new T3.FramebufferTexture(tamPos.x, tamPos.y, T3.RGBAFormat); pos.cor.minFilter = pos.cor.magFilter = T3.LinearFilter; }
    if (pos.w !== w || pos.h !== h) { pos.w = w; pos.h = h; pos.refl.setSize(w, h); [pos.b1, pos.b2].forEach(r => r.setSize(Math.ceil(w / 2), Math.ceil(h / 2))); }
    renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(new T3.Vector2(0, 0), pos.cor);
    const passa = (m, alvo) => { pen.quad.material = m; renderer.setRenderTarget(alvo); renderer.render(pen.cenaQuad, pen.camQuad); };
    if (reflexo >= 0.03) {
      const u = pos.matRefl.uniforms, a = pen.matAO.uniforms;
      u.tCor.value = pos.cor; u.uCam.value.copy(a.uCam.value); u.uPerto.value.copy(a.uPerto.value); u.uTam.value.copy(a.uTam.value); u.uMundo.value.copy(camera.matrixWorld);
      camera.getWorldDirection(u.uRaio.value); u.uRaio.value.y *= -1; u.uRaio.value.transformDirection(camera.matrixWorldInverse);
      const c0 = V(0, 0, 0), c1 = V(tw(), td(), 0); u.uSala.value.set(Math.min(c0.x, c1.x), Math.max(c0.x, c1.x), Math.min(c0.z, c1.z), Math.max(c0.z, c1.z));
      passa(pos.matRefl, pos.refl);
      pos.matPorRefl.uniforms.uPx.value.set(1 / w, 1 / h); pos.matPorRefl.uniforms.uForca.value = reflexo; passa(pos.matPorRefl, null);
    }
    if (brilho >= 0.02) {
      const bw = pos.b1.width, bh = pos.b1.height;
      pos.matClaro.uniforms.tCor.value = pos.cor; pos.matClaro.uniforms.uPx.value.set(1 / bw / 2, 1 / bh / 2); pos.matClaro.uniforms.uLim.value = LUZ.limiar; passa(pos.matClaro, pos.b1);
      [1, 2.2].forEach(k => { const b = pos.matBorra.uniforms; b.tR.value = pos.b1.texture; b.uDir.value.set(k / bw, 0); passa(pos.matBorra, pos.b2); b.tR.value = pos.b2.texture; b.uDir.value.set(0, k / bh); passa(pos.matBorra, pos.b1); });
      pos.matPorBrilho.uniforms.uForca.value = brilho; passa(pos.matPorBrilho, null);
    }
    renderer.setRenderTarget(null);
  }
  function calcularPenumbra(w, h) {
    // 1) profundidade, sem refazer o mapa de sombras e sem os objetos transparentes
    const escondidos = [];
    scene.traverseVisible(o => { if (o !== scene && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && foraDaPenumbra(o)) escondidos.push(o); });
    escondidos.forEach(o => { o.visible = false; });
    const autoSombra = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = pen.matProf;
    renderer.setRenderTarget(pen.rtProf); renderer.clear(); renderer.render(scene, camera);
    scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = autoSombra;
    escondidos.forEach(o => { o.visible = true; });
    // uniformes da câmera (ortográfica, com o zoom já aplicado em left/right/top/bottom)
    const cam4 = [camera.left / camera.zoom, camera.right / camera.zoom, camera.bottom / camera.zoom, camera.top / camera.zoom];
    [pen.matAO, pen.matBlur].forEach(m => {
      m.uniforms.uCam.value.set(...cam4); m.uniforms.uPerto.value.set(camera.near, camera.far); m.uniforms.uTam.value.set(w, h);
    });
    pen.matAO.uniforms.uPx.value = w / (cam4[1] - cam4[0]);   // pixels por metro
    pen.matAO.uniforms.uForca.value = PEN.forca; pen.matAO.uniforms.uRaio.value = PEN.raio;
    const verCru = !!PEN.ver;   // teste: mostra só a penumbra, em cinza
    if (pen.matMisturar.userData.cru !== verCru) { pen.matMisturar.userData.cru = verCru; pen.matMisturar.blending = verCru ? T3.NoBlending : T3.CustomBlending; pen.matMisturar.needsUpdate = true; }
    // 2) quanto cada ponto está fechado
    pen.quad.material = pen.matAO; renderer.setRenderTarget(pen.rtAO); renderer.render(pen.cenaQuad, pen.camQuad);
    pen.quad.material = pen.matBlur; renderer.setRenderTarget(pen.rtBlur); renderer.render(pen.cenaQuad, pen.camQuad);
  }

  // ---------- qualidade gráfica ----------

  let penumbraOff = (() => { try { return new URLSearchParams(location.search).get('penumbra') === '0'; } catch (e) { return false; } })();   // ?penumbra=0 desliga (para comparar)
  const QUALIDADES = {
    alta: { sombra: window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096, dpr: 2, sombras: true, penumbra: !window.matchMedia('(pointer: coarse)').matches, sombraAlterna: window.matchMedia('(pointer: coarse)').matches },   // celular: sombra mais leve, quase igual na tela pequena
    media: { sombra: 2048, dpr: 1.25, sombras: true, sombraAlterna: true },
    baixa: { sombra: 1024, dpr: 1, sombras: false },
  };
  function aplicarQualidade(q) {
    const antes = qualidade;
    if (q) qualidade = QUALIDADES[q] ? q : 'alta';
    if (!renderer) return;
    if ((antes === 'baixa') !== (qualidade === 'baixa')) { sujo = true; assinaturaEquipe = ''; }   // v2.60: a Baixa monta a sala com menos peças
    const c = QUALIDADES[qualidade];
    renderer.shadowMap.enabled = c.sombras;
    sol.castShadow = c.sombras;
    if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
    sol.shadow.mapSize.set(c.sombra, c.sombra);
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    CONTORNO.visivel = qualidade !== 'baixa';   // v1.82: contorno sai na qualidade baixa
    scene.traverse(o => { if (o.userData.casca) o.visible = CONTORNO.visivel; });
    ajustar();
  }

  // Prévia girando do personagem (tela de criação e home)
  const JOGADOR_PADRAO = { pele: '#f1c27d', cabelo: '#3d2817', estilo: 'curto', camisa: '#e8833a', calca: '#2f3b52', roupa: 'camiseta' };
  function retrato(canvas) {
    const r = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.outputEncoding = T3.sRGBEncoding; r.toneMapping = tomDeCor(); r.toneMappingExposure = 1;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const cena = new T3.Scene();
    cena.add(new T3.HemisphereLight(0xfff1dc, 0x6b5a48, 0.7));
    const luz = new T3.DirectionalLight(0xffe7c4, 1.4); luz.position.set(2, 4, 3); cena.add(luz);
    const recorte = new T3.DirectionalLight(0xcfe4ff, 0.6); recorte.position.set(-3, 2, -2); cena.add(recorte);
    const cam = new T3.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.3, 3.5); cam.lookAt(0, 1.02, 0);
    cam.layers.enable(CAMADA_DETALHE);   // o retrato sempre mostra o rosto completo
    const pedestal = new T3.Mesh(new T3.CylinderGeometry(0.55, 0.6, 0.08, 40), new T3.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.7 }));
    pedestal.position.y = -0.04; cena.add(pedestal);
    let p = null, vivo = true, ang = -0.5, arrasto = null;
    const tam = () => { const w = canvas.clientWidth || 260, h = canvas.clientHeight || 320; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    tam();
    canvas.addEventListener('pointerdown', e => { arrasto = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (arrasto !== null) { ang += (e.clientX - arrasto) * 0.012; arrasto = e.clientX; } });
    canvas.addEventListener('pointerup', () => { arrasto = null; });
    const loop = ts => {
      if (!vivo || !canvas.isConnected) { r.dispose(); return; }
      const tt = ts / 1000;
      if (p) { if (arrasto === null) ang += 0.008; p.g.rotation.y = ang; p.parado(tt, 0); p.piscar(tt, 0.3); }
      r.render(cena, cam);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return {
      atualizar(o) {
        if (p) { cena.remove(p.g); descartar(p.g); }
        p = criarPessoa({ ...JOGADOR_PADRAO, ...o, corpo: 1.05, jaqueta: true });
        p.humor('feliz'); cena.add(p.g);
      },
      parar() { vivo = false; },
    };
  }

  // v1.88: miniatura de cada móvel (o próprio modelo 3D visto de cima, no ângulo do jogo) para o catálogo
  const MINI = { r: null, cena: null, cam: null, cache: {}, peso: {}, programas: new Set() };
  // v2.04: prepara o desenhista das miniaturas no carregamento; antes a demora caía na primeira vez que a pessoa abria Móveis
  const aquecerMini = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (!MINI.r) miniatura('estacao'); }), 1200);
  function miniatura(tipo) {
    if (MINI.cache[tipo] !== undefined) return MINI.cache[tipo];
    try {
      if (!MINI.r) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 160;
        MINI.r = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
        MINI.r.outputEncoding = T3.sRGBEncoding; MINI.r.toneMapping = tomDeCor(); MINI.r.toneMappingExposure = 1.05;
        MINI.r.setSize(160, 160, false); MINI.r.setClearColor(0x000000, 0);
        MINI.cena = new T3.Scene();
        MINI.cena.add(new T3.HemisphereLight(0xfff6ea, 0xc9b598, 0.85));
        const luz = new T3.DirectionalLight(0xfff0dc, 1.25); luz.position.set(3, 6, 4); MINI.cena.add(luz);
        const rec = new T3.DirectionalLight(0xdbe9ff, 0.45); rec.position.set(-4, 3, -2); MINI.cena.add(rec);
        MINI.cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      }
      const a0 = animar.length;   // v1.99: animações do modelo da miniatura não ficam rodando na sala
      const g = construirMovel(tipo, 0, { mv: {} });
      animar.length = a0;
      if (!g) return (MINI.cache[tipo] = null);
      MINI.cena.add(g);
      let malhas = 0, tri = 0;   // v1.99: peso do modelo (para a vitrine interna)
      g.traverse(o => { if (o.isMesh && o.visible) { malhas++; const gg = o.geometry; tri += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
      MINI.peso[tipo] = { malhas, tri: Math.round(tri) };
      const caixaB = new T3.Box3().setFromObject(g), centro = caixaB.getCenter(new T3.Vector3()), tam = caixaB.getSize(new T3.Vector3());
      const dir = new T3.Vector3(1, 0.85, 1).normalize();   // mesmo jeito de olhar da câmera do jogo
      MINI.cam.position.copy(centro).addScaledVector(dir, 20); MINI.cam.lookAt(centro);
      const meio = Math.max(tam.x, tam.y, tam.z) * 0.62 + 0.05;
      Object.assign(MINI.cam, { left: -meio, right: meio, top: meio, bottom: -meio }); MINI.cam.updateProjectionMatrix();
      MINI.r.render(MINI.cena, MINI.cam);
      // v2.04: segura os programas gráficos (são poucos); sem isso eles sumiam no descarte e cada móvel recompilava tudo
      (MINI.r.info.programs || []).forEach(p => { if (!MINI.programas.has(p)) { MINI.programas.add(p); p.usedTimes++; } });
      const url = MINI.r.domElement.toDataURL('image/png');
      MINI.cena.remove(g); descartar(g);
      return (MINI.cache[tipo] = url);
    } catch (e) { return (MINI.cache[tipo] = null); }
  }
  // v1.89: pede a miniatura sem travar a tela: gera poucas por vez e troca o ícone provisório quando fica pronta
  const filaMini = [];
  let filaMiniAtiva = false;
  function pedirMiniatura(tipo) {
    if (MINI.cache[tipo] !== undefined) return MINI.cache[tipo];
    if (!filaMini.includes(tipo)) filaMini.push(tipo);
    if (!filaMiniAtiva) { filaMiniAtiva = true; setTimeout(processarMini, 320); }   // v2.04: deixa a tela trocar primeiro
    return null;
  }
  // v2.04: só gera as que estão à vista (cada uma ocupa o aparelho por ~0,1 s; os 140 móveis seguidos deixavam a Reforma engasgada).
  // As outras esperam a lista rolar. A vitrine interna ordena por peso e precisa de todas.
  function proximaMini() {
    const lista = document.getElementById('obra-lista'), lr = lista && lista.getBoundingClientRect();
    const topo = lr ? lr.top : 0, pe = lr ? Math.min(lr.bottom, innerHeight) : innerHeight;
    const el = [...document.querySelectorAll('[data-mini]')].find(x => {
      if (!filaMini.includes(x.dataset.mini)) return false;
      const r = (x.closest('.item-movel') || x).getBoundingClientRect(); return r.width && r.bottom > topo && r.top < pe + 40;
    });
    const i = el ? filaMini.indexOf(el.dataset.mini) : document.querySelector('.vt-img') ? 0 : -1;
    return i < 0 ? null : filaMini.splice(i, 1)[0];
  }
  const acordarMini = () => { if (filaMini.length && !filaMiniAtiva) { filaMiniAtiva = true; setTimeout(processarMini, 120); } };
  document.addEventListener('scroll', acordarMini, true);
  document.addEventListener('input', acordarMini, true);
  function processarMini() {
    const t0 = performance.now();
    while (filaMini.length && performance.now() - t0 < 12) {   // no máximo ~12 ms por vez
      const tipo = proximaMini();
      if (!tipo) { filaMiniAtiva = false; return; }
      const url = miniatura(tipo);
      if (url) document.querySelectorAll(`[data-mini="${tipo}"]`).forEach(el => {
        const img = new Image(); img.className = "item-mini"; img.alt = ""; img.src = url; el.replaceWith(img);
      });
      document.dispatchEvent(new CustomEvent('miniatura-pronta', { detail: { tipo } }));   // v1.99: avisa a vitrine
    }
    if (filaMini.length) setTimeout(processarMini, 50); else filaMiniAtiva = false;
  }

  // estatística do último quadro (chamadas de desenho, triângulos), para medir o peso da cena
  const estatisticas = () => renderer ? { ...renderer.info.render, geometrias: renderer.info.memory.geometries, malhas: (() => { const conta = g => { let n = 0, s = 0; g.traverse(o => { if (o.isMesh && o.visible) { n++; if (o.castShadow) s++; } }); return n + "/" + s; }; return { sala: conta(grupoSala), equipe: conta(grupoEquipe), clientes: conta(grupoClientes), resto: conta(scene) }; })() } : null;
  // v2.00: confirma a prévia do toque (botão ✓ do jogo)
  function mostrarPrevia(tile) { previaToque = tile; st.tileHover = tile; cb.previa && cb.previa(tile); }
  const confirmarPrevia = () => { if (!st.fantasma || !previaToque || !cb.colocar) return false; const [x, y] = previaToque; previaToque = null; cb.colocar(x, y); return true; };
  // v2.39: trecho livre de parede na faixa dos itens de parede (1,15 a 2,2 de altura)
  const paredeLivre = (lado, a0, a1) => !(paredesFixas[lado] || []).some(([b0, b1, z0, z1]) => a0 < b1 && a1 > b0 && z0 < 2.2 && z1 > 1.15);
  // v2.44: modo foto — desenha um quadro limpo agora (sem nomes e balões de ícone) e devolve o canvas do 3D
  // v2.51: com largura e altura, desenha nesse tamanho (nítido e enquadrado) sem mudar a tela
  function foto(larg, alt) {
    const muda = larg && alt;
    if (muda) {
      cw = larg / 2; ch = alt / 2;
      renderer.setPixelRatio(2); renderer.setSize(cw, ch, false); ajustarCamera(); posicionarSol(Math.max(0, Math.min(1, horaSuave)));
    }
    desenharCena();
    if (QUALIDADES[qualidade].penumbra && !penumbraOff) try { desenharPenumbra(); } catch (e) {}
    if (!muda) return renderer.domElement;
    const c = document.createElement('canvas'); c.width = larg; c.height = alt; c.getContext('2d').drawImage(renderer.domElement, 0, 0, larg, alt);
    ajustar(); posicionarSol(Math.max(0, Math.min(1, horaSuave)));
    desenharCena();   // a troca de tamanho apaga a tela: redesenha já, sem piscar
    return c;
  }
  // de frente e sem zoom, para o "antes" e o "depois" ficarem iguais; com "valores", monta a sala desse jeito só para a foto
  function fotoFrente(larg, alt, valores, ponto) {
    const camAntes = { ...cam }, horaAntes = horaSuave, guarda = {}, vis = [grupoClientes.visible, grupoEquipe.visible];
    Object.assign(cam, { ang: 0, alvoAng: 0, zoom: 1, alvoZoom: 1, panX: 0, panY: 0 });
    let c, xy = null;
    try {
      if (valores) {
        for (const k in valores) guarda[k] = k === 'tamanho' ? [W, D] : st[k];
        set(valores); grupoClientes.visible = grupoEquipe.visible = false; if (visita) visita.grupo.visible = false;
        horaSuave = st.hora = valores.hora ?? 0.35; reconstruir(); animar.forEach(f => f()); iluminar();   // animar: coloca quem passa na rua no lugar
        if (voce) voce.g.position.set(CASA_VOCE[0], 0, CASA_VOCE[1]);
      }
      else if (sujo) reconstruir();
      if (ponto) { cw = larg / 2; ch = alt / 2; ajustarCamera(); const p = V(...ponto).project(camera); xy = [(p.x + 1) / 2, (1 - p.y) / 2]; }
      c = foto(larg, alt);
    } finally {
      Object.assign(cam, camAntes); horaSuave = horaAntes; camSuja = true;
      if (valores) { set(guarda); sujo = true; [grupoClientes.visible, grupoEquipe.visible] = vis; if (visita) visita.grupo.visible = true; }
      ajustar();
    }
    return { c, xy };
  }
  return { init, set, festejar, foto, fotoFrente, visita: comecarVisita, visitaAtual: () => visita && visita.tipo, carinho: () => { if (visita) visita.carinho = t + 3; }, retrato, paredeLivre, miniatura: pedirMiniatura, previa: () => previaToque, mostrarPrevia, encostos: () => contagemEncostos, voceLevantar: () => { vocePos.espera = 0; vocePos.forcaVolta = true; }, voceSentar: () => { vocePos.espera = 0; }, ondeVoce: () => voce && !vocePos.pts ? Math.floor(vocePos.x) + ',' + Math.floor(vocePos.y) : null, confirmarPrevia, pesoMiniatura: tipo => MINI.peso[tipo] || null, estatisticas, camera: controleCamera, hora(h) { st.hora = h; }, qualidade: aplicarQualidade, penumbra: { PEN, ativa: () => !!pen && QUALIDADES[qualidade].penumbra && !penumbraOff, desligar(v) { penumbraOff = !!v; }, medir(n = 20) { const gl = renderer.getContext(), um = f => { gl.finish(); const t0 = performance.now(); for (let i = 0; i < n; i++) f(); gl.finish(); return (performance.now() - t0) / n; }; const cena = um(() => renderer.render(scene, camera)), comPen = um(() => { renderer.render(scene, camera); desenharPenumbra(); }), pior = um(() => { renderer.render(scene, camera); desenharPenumbra(true); }); return { msCena: +cena.toFixed(2), msComPenumbra: +comPen.toFixed(2), msPiorQuadro: +pior.toFixed(2), msSoEscurecer: +um(() => { renderer.render(scene, camera); pen.quad.material = pen.matMisturar; renderer.setRenderTarget(null); renderer.autoClear = false; renderer.render(pen.cenaQuad, pen.camQuad); renderer.autoClear = true; }).toFixed(2), msSoCalculo: +um(() => { renderer.render(scene, camera); calcularPenumbra(pen.w, pen.h); renderer.setRenderTarget(null); }).toFixed(2) }; } }, get W() { return W; }, get D() { return D; }, motor: '3d' };
})();

// Usa o 3D quando a biblioteca carregou e o navegador tem WebGL; senão, o motor 2D
const Iso = (() => {
  try {
    const teste = document.createElement('canvas');
    if (Iso3D && (teste.getContext('webgl2') || teste.getContext('webgl'))) return Iso3D;
  } catch (e) {}
  return Iso2D;
})();
