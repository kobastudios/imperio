// =============================================================
//  DADOS DA REFORMA — reparos, cores, pisos e móveis
// =============================================================

// Reparos: cada um aumenta a conservação da sala (5% + soma = 100%)
//  opcoes: custo em US$, energia gasta (fazer sozinho) e dias que leva
//  requer: outro reparo que precisa estar pronto antes
//  variantes: 'parede' ou 'piso' → o jogador escolhe cor / tipo
const REPAROS = [
  { id: 'faxina', icone: '🧹', nome: 'Faxina geral', ganho: 15,
    desc: 'Tirar o pó, as teias de aranha, os papéis e as manchas do chão.',
    opcoes: [
      { rotulo: 'Fazer você mesmo', custo: 0, energia: 40, dias: 2 },
      { rotulo: 'Contratar diarista', custo: 250, energia: 0, dias: 1 },
    ] },
  { id: 'tralhas', icone: '🗑️', nome: 'Jogar fora as tralhas', ganho: 10,
    desc: 'Caixas velhas, cadeira quebrada, lixeira e a planta que já se foi.',
    opcoes: [{ rotulo: 'Alugar caçamba', custo: 150, energia: 20, dias: 1 }] },
  { id: 'janelas', icone: '🪟', nome: 'Consertar janelas', ganho: 10,
    desc: 'Tirar as tábuas pregadas e trocar os vidros trincados.',
    opcoes: [{ rotulo: 'Chamar vidraceiro', custo: 600, energia: 0, dias: 1 }] },
  { id: 'paredes', icone: '🧱', nome: 'Reparar paredes', ganho: 15,
    desc: 'Fechar rachaduras, tratar o mofo e refazer o reboco.',
    opcoes: [{ rotulo: 'Contratar pedreiro', custo: 900, energia: 0, dias: 3 }] },
  { id: 'pintura', icone: '🎨', nome: 'Pintura nova', ganho: 15, requer: 'paredes', variantes: 'parede',
    desc: 'Escolha a cor que combina com o seu negócio.',
    opcoes: [
      { rotulo: 'Pintar você mesmo', custo: 250, energia: 50, dias: 3 },
      { rotulo: 'Pintor profissional', custo: 700, energia: 0, dias: 1 },
    ] },
  { id: 'piso', icone: '🪵', nome: 'Piso novo', ganho: 20, requer: 'tralhas', variantes: 'piso',
    desc: 'Trocar o piso gasto e rachado por um novinho.',
    opcoes: [{ rotulo: 'Contratar instalador', custo: 1500, energia: 0, dias: 3 }] },
  { id: 'eletrica', icone: '💡', nome: 'Elétrica e iluminação', ganho: 10,
    desc: 'Fiação nova e chega de lâmpada piscando.',
    opcoes: [{ rotulo: 'Chamar eletricista', custo: 800, energia: 0, dias: 1 }] },
];

const CORES_PAREDE = [
  { id: 'gelo', nome: 'Branco gelo', dir: '#f2efe8', esq: '#dcd7cc' },
  { id: 'azul', nome: 'Azul calmo', dir: '#c4dcef', esq: '#a5c4de' },
  { id: 'salvia', nome: 'Verde sálvia', dir: '#cddcc6', esq: '#afc5a7' },
  { id: 'terracota', nome: 'Terracota', dir: '#efc9ad', esq: '#dbad8d' },
  { id: 'sol', nome: 'Amarelo sol', dir: '#f7e4a8', esq: '#e8cf86' },
  { id: 'grafite', nome: 'Grafite', dir: '#6d7380', esq: '#575d69' },
  // v1.32 · Pack Estilo (padrao: desenho por cima da cor)
  { id: 'rosa', nome: 'Rosa queimado', dir: '#e8c4bf', esq: '#d3a8a2' },
  { id: 'petroleo', nome: 'Azul petróleo', dir: '#3f6b74', esq: '#32565e' },
  { id: 'oliva', nome: 'Verde oliva', dir: '#a3a46e', esq: '#8a8b58' },
  { id: 'lavanda', nome: 'Lavanda', dir: '#d6cce8', esq: '#bdb0d6' },
  { id: 'tijolo', nome: 'Tijolinho aparente', dir: '#b8664a', esq: '#9e553c', padrao: 'tijolo' },
  { id: 'boiserie', nome: 'Boiserie (meia parede de madeira)', dir: '#eee6d6', esq: '#d9cfbc', padrao: 'boiserie' },
  { id: 'listras', nome: 'Listrado clássico', dir: '#e9e2d0', esq: '#d4ccb8', padrao: 'listras' },
  // v1.35: mais cores e acabamentos
  { id: 'menta', nome: 'Verde menta', dir: '#c9e6d6', esq: '#aed1bd' },
  { id: 'coral', nome: 'Coral', dir: '#f2a48e', esq: '#de8b74' },
  { id: 'mostarda', nome: 'Mostarda', dir: '#e0b84a', esq: '#c9a23a' },
  { id: 'marinho', nome: 'Azul marinho', dir: '#46597a', esq: '#374863' },
  { id: 'bordo', nome: 'Bordô', dir: '#93404e', esq: '#7a3440' },
  { id: 'preto', nome: 'Preto fosco', dir: '#45454b', esq: '#36363b' },
  { id: 'ripado', nome: 'Ripado de madeira', dir: '#b98a5a', esq: '#a07548', padrao: 'ripado' },
  { id: 'bicolor', nome: 'Meia parede azul e branca', dir: '#f1f2f4', esq: '#dcdfe4', padrao: 'bicolor', base: '#4f6d8f' },
];

const PISOS = [
  { id: 'madeira', nome: 'Madeira', a: '#c99a66', b: '#bd8d58', tipo: 'madeira' },
  { id: 'porcelanato', nome: 'Porcelanato', a: '#ece9e3', b: '#e0dcd4' },
  { id: 'cimento', nome: 'Cimento queimado', a: '#bdbdb8', b: '#b3b3ae' },
  { id: 'xadrez', nome: 'Xadrez retrô', a: '#f3eee4', b: '#3f3c48' },
  // v1.32 · Pack Estilo
  { id: 'espinha', nome: 'Taco espinha de peixe', a: '#b9824d', b: '#a06a3a', tipo: 'espinha' },
  { id: 'ladrilho', nome: 'Ladrilho hidráulico', a: '#f1e6d0', b: '#2f7f8a', c: '#d9663f', tipo: 'ladrilho' },
  { id: 'marmore', nome: 'Mármore', a: '#f3f1ed', b: '#e4e1db', tipo: 'marmore' },
  { id: 'carpete', nome: 'Carpete corporativo', a: '#56627a', b: '#4a556b', tipo: 'carpete' },
  { id: 'lajota', nome: 'Lajota de barro', a: '#c8744b', b: '#b8663f', tipo: 'lajota' },
];

// Catálogo de móveis. w x d = tamanho em quadrados do piso.
//  segs: segmentos para os quais o móvel é "Recomendado"
//  piso: true → fica no chão e não bloqueia outros móveis (ex.: tapete)
const MOVEIS = [
  // fixa: já vem na sala e não aparece na loja. revenda: dá para vender por esse valor; troca: dá para trocar por uma versão nova
  { id: 'mesaTio', nome: 'Mesa do tio', icone: '🗄️', preco: 0, w: 3, d: 2, segs: [], fixa: true, troca: { nome: 'Mesa executiva', icone: '🪵', preco: 900 } },
  { id: 'estanteVelha', nome: 'Estante velha do tio', icone: '📚', preco: 0, w: 2, d: 1, segs: [], fixa: true, revenda: 40 },
  { id: 'mesa', nome: 'Mesa de escritório', icone: '🗄️', preco: 350, w: 2, d: 1, segs: ['marketing', 'software', 'consultoria', 'educacao', 'ecommerce', 'solar'] },
  { id: 'cadeira', nome: 'Cadeira giratória', icone: '💺', preco: 180, w: 1, d: 1, segs: ['marketing', 'software', 'consultoria', 'educacao', 'ecommerce', 'solar', 'coworking'] },
  { id: 'estacao', nome: 'Estação com computador', icone: '🖥️', preco: 1200, w: 2, d: 1, segs: ['marketing', 'software', 'estudio', 'educacao', 'ecommerce', 'coworking'] },
  { id: 'reuniao', nome: 'Mesa de reunião', icone: '🤝', preco: 700, w: 2, d: 2, segs: ['consultoria', 'marketing', 'coworking', 'solar'] },
  { id: 'sofa', nome: 'Sofá de espera', icone: '🛋️', preco: 600, w: 2, d: 1, segs: ['coworking', 'estetica', 'estudio', 'cafeteria', 'petshop'] },
  { id: 'estante', nome: 'Estante', icone: '📚', preco: 250, w: 1, d: 1, segs: ['consultoria', 'educacao'] },
  { id: 'balcao', nome: 'Balcão de atendimento', icone: '🛎️', preco: 500, w: 2, d: 1, segs: ['cafeteria', 'petshop', 'estetica', 'assistencia', 'marmitas', 'lavanderia', 'academia'] },
  { id: 'gondola', nome: 'Prateleira de produtos', icone: '🧴', preco: 400, w: 2, d: 1, segs: ['ecommerce', 'petshop', 'assistencia'] },
  { id: 'mesinha', nome: 'Mesinha de café', icone: '🍰', preco: 300, w: 1, d: 1, segs: ['cafeteria', 'coworking', 'marmitas'] },
  { id: 'cafeteira', nome: 'Máquina de café', icone: '☕', preco: 900, w: 1, d: 1, segs: ['cafeteria', 'coworking'] },
  { id: 'geladeira', nome: 'Geladeira', icone: '🧊', preco: 800, w: 1, d: 1, segs: ['marmitas', 'cafeteria'] },
  { id: 'treino', nome: 'Estação de treino', icone: '🏋️', preco: 1100, w: 2, d: 1, segs: ['academia'] },
  { id: 'cadeira_salao', nome: 'Cadeira de salão', icone: '💈', preco: 850, w: 1, d: 1, segs: ['estetica'] },
  { id: 'lavadora', nome: 'Lavadora industrial', icone: '🧺', preco: 2500, w: 1, d: 1, segs: ['lavanderia'] },
  { id: 'banheira', nome: 'Banheira pet', icone: '🛁', preco: 700, w: 2, d: 1, segs: ['petshop'] },
  { id: 'bancada', nome: 'Bancada técnica', icone: '🔧', preco: 450, w: 2, d: 1, segs: ['assistencia', 'solar', 'marmitas'] },
  { id: 'podcast', nome: 'Mesa de podcast', icone: '🎙️', preco: 950, w: 1, d: 1, segs: ['estudio', 'educacao'] },
  { id: 'planta', nome: 'Planta decorativa', icone: '🪴', preco: 60, w: 1, d: 1, segs: [] },
  { id: 'luminaria', nome: 'Luminária de pé', icone: '💡', preco: 90, w: 1, d: 1, segs: [] },
  { id: 'bebedouro', nome: 'Bebedouro', icone: '🚰', preco: 120, w: 1, d: 1, segs: [] },
  // bem-estar da equipe (descanso, copa, lazer, armários)
  { id: 'puff', nome: 'Puff de descanso', icone: '🟠', preco: 150, w: 1, d: 1, segs: [] },
  { id: 'frigobar', nome: 'Frigobar da equipe', icone: '🧃', preco: 380, w: 1, d: 1, segs: [] },
  { id: 'armario', nome: 'Armário da equipe', icone: '🗄️', preco: 320, w: 1, d: 1, segs: [] },
  { id: 'videogame', nome: 'Canto do videogame', icone: '🎮', preco: 650, w: 1, d: 1, segs: [] },
  { id: 'pingpong', nome: 'Mesa de pingue-pongue', icone: '🏓', preco: 800, w: 2, d: 1, segs: [] },
  { id: 'tapete', nome: 'Tapete', icone: '🟥', preco: 120, w: 2, d: 2, piso: true, segs: [] },
  // v1.32 · Pack Estilo
  { id: 'poltrona', nome: 'Poltrona de leitura', icone: '🪑', preco: 420, w: 1, d: 1, segs: [] },
  { id: 'cabideiro', nome: 'Cabideiro', icone: '🧥', preco: 110, w: 1, d: 1, segs: [] },
  { id: 'costela', nome: 'Palmeira de vaso', icone: '🌴', preco: 180, w: 1, d: 1, segs: [] },
  { id: 'arco', nome: 'Luminária de arco', icone: '🛋️', preco: 260, w: 1, d: 1, segs: [] },
  { id: 'snacks', nome: 'Máquina de lanches', icone: '🍫', preco: 700, w: 1, d: 1, segs: [] },
  { id: 'relogio', nome: 'Relógio de pé', icone: '🕰️', preco: 380, w: 1, d: 1, segs: [] },
  { id: 'lousa', nome: 'Quadro de recados', icone: '📋', preco: 160, w: 1, d: 1, segs: [] },
  { id: 'nichos', nome: 'Estante de nichos', icone: '🧺', preco: 480, w: 2, d: 1, segs: [] },
  // v1.33: copa de verdade (mesa de almoço), mais verde e itens de escritório
  { id: 'mesaAlmoco', nome: 'Mesa de refeitório', icone: '🍽️', preco: 650, w: 3, d: 2, segs: [] },
  { id: 'microondas', nome: 'Bancada da copa com micro-ondas', icone: '🍲', preco: 520, w: 2, d: 1, segs: [] },
  { id: 'bistro', nome: 'Mesa bistrô com banquetas', icone: '🥐', preco: 300, w: 1, d: 1, segs: [] },
  { id: 'jardim', nome: 'Jardim vertical', icone: '🌿', preco: 640, w: 2, d: 1, segs: [] },
  { id: 'impressora', nome: 'Impressora multifuncional', icone: '🖨️', preco: 450, w: 1, d: 1, segs: [] },
  { id: 'reciclagem', nome: 'Lixeiras de reciclagem', icone: '♻️', preco: 95, w: 1, d: 1, segs: [] },
  // v1.34 · Pack Escritório Completo (30 itens): trabalho, copa e lazer, móveis de ramo e decoração
  { id: 'quadroBranco', nome: 'Quadro branco com rodinhas', icone: '📝', preco: 260, w: 2, d: 1, segs: ['consultoria', 'educacao', 'marketing', 'software', 'coworking'] },
  { id: 'arquivo', nome: 'Arquivo de aço', icone: '🗃️', preco: 220, w: 1, d: 1, segs: ['consultoria', 'solar'] },
  { id: 'cabineFoco', nome: 'Cabine de foco', icone: '📞', preco: 1400, w: 1, d: 1, segs: ['coworking'] },
  { id: 'mesaEmPe', nome: 'Mesa em pé (standing desk)', icone: '🧍', preco: 520, w: 2, d: 1, segs: ['marketing', 'consultoria', 'solar', 'coworking'] },
  { id: 'rack', nome: 'Rack de servidores', icone: '💾', preco: 1600, w: 1, d: 1, segs: ['software', 'ecommerce'] },
  { id: 'telao', nome: 'TV de apresentação', icone: '📺', preco: 900, w: 2, d: 1, segs: ['consultoria', 'educacao', 'marketing'] },
  { id: 'pia', nome: 'Pia da copa', icone: '🚰', preco: 450, w: 2, d: 1, segs: [] },
  { id: 'fruteira', nome: 'Fruteira da equipe', icone: '🍎', preco: 70, w: 1, d: 1, segs: [] },
  { id: 'rede', nome: 'Rede de descanso', icone: '🏝️', preco: 340, w: 2, d: 1, segs: [] },
  { id: 'pebolim', nome: 'Mesa de pebolim', icone: '⚽', preco: 700, w: 2, d: 1, segs: [] },
  { id: 'dardos', nome: 'Alvo de dardos', icone: '🎯', preco: 160, w: 1, d: 1, segs: [] },
  { id: 'esteira', nome: 'Esteira ergométrica', icone: '🏃', preco: 1300, w: 2, d: 1, segs: ['academia'] },
  { id: 'bicicleta', nome: 'Bicicleta ergométrica', icone: '🚴', preco: 900, w: 1, d: 1, segs: ['academia'] },
  { id: 'caixa', nome: 'Caixa registradora', icone: '🧾', preco: 600, w: 1, d: 1, segs: ['cafeteria', 'petshop', 'marmitas'] },
  { id: 'arara', nome: 'Arara de roupas passadas', icone: '👔', preco: 280, w: 2, d: 1, segs: ['lavanderia'] },
  { id: 'fogao', nome: 'Fogão industrial', icone: '🍳', preco: 1500, w: 2, d: 1, segs: ['marmitas', 'cafeteria'] },
  { id: 'maca', nome: 'Maca de estética', icone: '💆', preco: 1100, w: 2, d: 1, segs: ['estetica'] },
  { id: 'vitrine', nome: 'Vitrine refrigerada', icone: '🍰', preco: 1300, w: 2, d: 1, segs: ['cafeteria', 'marmitas'] },
  { id: 'biombo', nome: 'Biombo', icone: '🎏', preco: 260, w: 2, d: 1, segs: [] },
  { id: 'escultura', nome: 'Escultura moderna', icone: '🌀', preco: 1200, w: 1, d: 1, segs: [] },
  { id: 'vitrola', nome: 'Vitrola com discos', icone: '🎶', preco: 650, w: 1, d: 1, segs: [] },
  { id: 'piano', nome: 'Piano de cauda', icone: '🎹', preco: 4500, w: 2, d: 2, segs: [] },
  { id: 'sofaL', nome: 'Sofá de canto (L)', icone: '🛋️', preco: 1100, w: 2, d: 2, segs: [] },
  { id: 'lareira', nome: 'Lareira elétrica', icone: '🔥', preco: 1500, w: 2, d: 1, segs: [] },
  { id: 'extintor', nome: 'Extintor', icone: '🧯', preco: 80, w: 1, d: 1, segs: [] },
  { id: 'mesaCentro', nome: 'Mesa de centro com revistas', icone: '📰', preco: 240, w: 1, d: 1, segs: [] },
  { id: 'globo', nome: 'Globo terrestre', icone: '🌍', preco: 340, w: 1, d: 1, segs: [] },
  { id: 'massagem', nome: 'Poltrona de massagem', icone: '💺', preco: 2200, w: 1, d: 1, segs: [] },
  { id: 'bonsai', nome: 'Bonsai', icone: '🌳', preco: 260, w: 1, d: 1, segs: [] },
  { id: 'sinuca', nome: 'Mesa de sinuca', icone: '🎱', preco: 2400, w: 3, d: 2, segs: [] },
  // v1.30: recomendado para todo mundo (as lives valem em qualquer ramo)
  { id: 'kitLive', nome: 'Kit de live (ring light + tripé)', icone: '📱', preco: 450, w: 1, d: 1, segs: ['marketing', 'ecommerce', 'software', 'cafeteria', 'marmitas', 'petshop', 'estetica', 'academia', 'assistencia', 'educacao', 'consultoria', 'estudio', 'solar', 'coworking', 'lavanderia'] },
  // divisórias: paredes internas para separar ambientes (vao: o quadrado do meio fica livre para passar).
  // v1.31: a parede fica na borda de trás do quadrado (gire para escolher o lado) e emenda com as outras;
  // as peças em L fecham um canto e deixam o quadrado de dentro livre (ocupa: quadrados usados, locais)
  { id: 'divisoria', nome: 'Divisória de alvenaria', icone: '🧱', preco: 280, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_porta', nome: 'Divisória com passagem', icone: '🚪', preco: 420, w: 3, d: 1, segs: [], divisoria: true, vao: true },
  { id: 'divisoria_vidro', nome: 'Divisória de vidro', icone: '🪟', preco: 520, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_canto', nome: 'Divisória de canto (L)', icone: '📐', preco: 380, w: 2, d: 2, segs: [], divisoria: true, ocupa: [[0, 0], [1, 0], [0, 1]] },
  { id: 'divisoria_vidro_canto', nome: 'Divisória de vidro de canto (L)', icone: '🪟', preco: 700, w: 2, d: 2, segs: [], divisoria: true, ocupa: [[0, 0], [1, 0], [0, 1]] },
  { id: 'mureta', nome: 'Mureta com floreira', icone: '🌿', preco: 240, w: 2, d: 1, segs: [], divisoria: true },
  // v1.35: peças de 1 quadrado (fecham qualquer tamanho de sala) e novos acabamentos
  { id: 'divisoria_curta', nome: 'Divisória de alvenaria curta', icone: '🧱', preco: 150, w: 1, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_vidro_curta', nome: 'Divisória de vidro curta', icone: '🪟', preco: 280, w: 1, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_ripado', nome: 'Divisória ripada de madeira', icone: '🪵', preco: 560, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_ripado_curta', nome: 'Divisória ripada curta', icone: '🪵', preco: 300, w: 1, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_madeira', nome: 'Divisória de madeira', icone: '🚪', preco: 420, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_led', nome: 'Parede com painel de LED', icone: '🌈', preco: 2200, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'divisoria_neon', nome: 'Parede com neon', icone: '⚡', preco: 950, w: 2, d: 1, segs: [], divisoria: true },
  { id: 'cozinhaEquipe', nome: 'Cozinha da equipe', icone: '🧑‍🍳', preco: 1800, w: 3, d: 1, segs: [] },
  // v1.38 · Pack Variado (12 itens): copa, área externa, tecnologia e games, luxo
  { id: 'ilhaCozinha', nome: 'Ilha de cozinha com banquetas', icone: '🍳', preco: 1500, w: 2, d: 1, segs: [] },
  { id: 'mesaRefeitorio', nome: 'Mesa de refeitório (6 lugares)', icone: '🍽️', preco: 1100, w: 3, d: 2, segs: [] },
  { id: 'cafeBarista', nome: 'Bancada de café barista', icone: '☕', preco: 2400, w: 2, d: 1, segs: [] },
  { id: 'oliveira', nome: 'Oliveira em vaso grande', icone: '🌳', preco: 480, w: 1, d: 1, segs: [] },
  { id: 'bancoJardim', nome: 'Banco de jardim', icone: '🪑', preco: 380, w: 2, d: 1, segs: [] },
  { id: 'posteJardim', nome: 'Poste de luz de jardim', icone: '🏮', preco: 320, w: 1, d: 1, segs: [] },
  { id: 'setupGamer', nome: 'Setup gamer (3 monitores)', icone: '🖥️', preco: 2800, w: 2, d: 1, segs: [] },
  { id: 'arcade', nome: 'Fliperama', icone: '🕹️', preco: 1900, w: 1, d: 1, segs: [] },
  { id: 'robo', nome: 'Robô recepcionista', icone: '🤖', preco: 4500, w: 1, d: 1, segs: [] },
  { id: 'adega', nome: 'Adega climatizada', icone: '🍷', preco: 3200, w: 1, d: 1, segs: [] },
  { id: 'chesterfield', nome: 'Sofá Chesterfield de couro', icone: '🛋️', preco: 3600, w: 3, d: 1, segs: [] },
  { id: 'mesaMarmore', nome: 'Mesa de centro de mármore', icone: '🪨', preco: 2100, w: 2, d: 1, segs: [] },
  // v1.45 · Pack Retrô (5 itens): copa colorida e troféu
  { id: 'microRetro', nome: 'Micro-ondas retrô', icone: '🍿', preco: 450, w: 1, d: 1, segs: [] },
  { id: 'geladeiraRetro', nome: 'Geladeira retrô rosa', icone: '🩷', preco: 1200, w: 1, d: 1, segs: [] },
  { id: 'snacksBebidas', nome: 'Máquina de snacks e latinhas', icone: '🥤', preco: 1400, w: 1, d: 1, segs: [] },
  { id: 'espresso', nome: 'Cafeteira espresso com moedor', icone: '☕', preco: 1500, w: 1, d: 1, segs: [] },
  { id: 'trofeuEstrela', nome: 'Troféu Estrela de Ouro', icone: '⭐', preco: 1800, w: 1, d: 1, segs: [] },
  // exclusivos do Pacote Fundador (decoração comum, sem vantagem extra)
  { id: 'trofeu', nome: 'Troféu dourado', icone: '🏆', preco: 300, w: 1, d: 1, segs: [], fundador: true },
  { id: 'neon', nome: 'Letreiro neon', icone: '🌈', preco: 450, w: 2, d: 1, segs: [], fundador: true },
  { id: 'aquario', nome: 'Aquário', icone: '🐠', preco: 600, w: 2, d: 1, segs: [], fundador: true },
  // prêmios de nível da carreira (liberados ao alcançar o nível)
  { id: 'placa', nome: 'Placa de honra', icone: '🎖️', preco: 250, w: 1, d: 1, segs: [], nivel: 10 },
  { id: 'estatua', nome: 'Estátua de magnata', icone: '🗿', preco: 500, w: 1, d: 1, segs: [], nivel: 15 },
  { id: 'coroa', nome: 'Coroa do império', icone: '👑', preco: 800, w: 1, d: 1, segs: [], nivel: 50 },
];
