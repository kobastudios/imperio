// =============================================================
//  TIPOS DE CLIENTE — cada perfil reage de um jeito à sua loja
//  peso(): chance relativa de aparecer
//  atender(c): c = { pressao, nota, equipe } → resultado
//    gorjeta: fração do ticket · extra: venda adicional (fração)
//    rep: reputação · saiu: desistiu sem comprar · humor · fala
//  nota (0 a 1) = conservação da sala + ambiente (decoração)
// =============================================================

const TIPOS_CLIENTE = {
  comum: {
    nome: 'Cliente comum', icone: '🙂', cor: '#64748b',
    desc: 'Compra, paga e vai embora. A base de qualquer negócio.',
    peso: () => 40,
    atender: () => ({ humor: 'neutro', fala: sorteia(['Valeu!', 'Obrigado!', 'Até a próxima.', 'Tudo certo, tchau!']) }),
  },
  simpatico: {
    nome: 'Simpático', icone: '😊', cor: '#2fb36d',
    desc: 'Puxa conversa, elogia e costuma deixar gorjeta de 10%.',
    peso: () => 16,
    atender: () => ({ gorjeta: 0.1, rep: 0.03, humor: 'feliz',
      fala: sorteia(['Que lugar gostoso!', 'Vocês são demais!', 'Fica com o troco 😉', 'Vou indicar pros amigos!']) }),
  },
  apressado: {
    nome: 'Apressado', icone: '⏱️', cor: '#e8890c',
    desc: 'Odeia esperar. Em dia lotado, metade desiste e vai embora.',
    peso: () => 14,
    atender: c => c.pressao >= 1 && Math.random() < 0.5
      ? { saiu: true, rep: -0.05, humor: 'bravo', fala: sorteia(['Fila? Tô fora!', 'Não tenho o dia todo!', 'Demora demais...']) }
      : { gorjeta: 0.05, humor: 'feliz', fala: sorteia(['Rapidinho, adorei!', 'Isso que é agilidade!', 'Corre que tô atrasado!']) },
  },
  exigente: {
    nome: 'Exigente', icone: '🧐', cor: '#7b61ff',
    desc: 'Repara em tudo. Sala impecável e bem decorada rende elogio e gorjeta; bagunça rende crítica.',
    peso: () => 10 + estado.reputacao / 10,
    atender: c => c.nota >= 0.7
      ? { gorjeta: 0.15, rep: 0.1, humor: 'feliz', fala: sorteia(['Impecável. Voltarei.', 'Nota dez no capricho.', 'Finalmente um lugar decente!']) }
      : c.nota < 0.45
        ? { rep: -0.08, humor: 'bravo', fala: sorteia(['Esperava mais...', 'Que ambiente sem graça.', 'Isso aqui precisa de reforma.']) }
        : { humor: 'neutro', fala: sorteia(['Razoável.', 'Hmm, ok.', 'Dá pro gasto.']) },
  },
  indeciso: {
    nome: 'Indeciso', icone: '🤔', cor: '#2ea8e6',
    desc: 'Demora para escolher. Com um funcionário para ajudar, às vezes leva mais coisa.',
    peso: () => 12,
    atender: c => c.equipe > 0 && Math.random() < 0.5
      ? { extra: 0.4, humor: 'feliz', fala: sorteia(['Me convenceram: levo dois!', 'Boa dica, vou levar mais!', 'Já que tô aqui...']) }
      : { humor: 'neutro', fala: sorteia(['Acho que só isso mesmo...', 'Será que fiz a escolha certa?', 'Hmm... tá, pode ser.']) },
  },
  fiel: {
    nome: 'Cliente fiel', icone: '❤️', cor: '#e84a5f',
    desc: 'Já é de casa. Aparece mais com reputação alta e programa de fidelidade.',
    peso: () => estado.reputacao / 5 + (typeof temMelhoria === 'function' && temMelhoria('fidelidade') ? 10 : 0),
    atender: () => ({ gorjeta: 0.05, rep: 0.02, humor: 'feliz', fala: sorteia(['O de sempre!', 'Sempre volto aqui!', 'Minha segunda casa ❤️']) }),
  },
  influencer: {
    nome: 'Influenciador', icone: '📸', cor: '#f472b6',
    desc: 'Raro. Posta tudo: um lugar caprichado vira hype, um lugar largado vira crítica pública.',
    // no máximo um por semana (senão, com muito movimento, viria quase todo dia)
    peso: () => (diaAtual && diaAtual.teveViral) || estado.dia - (estado.negocio.ultimoViral ?? -99) < 7 ? 0 : 0.4 + (estado.reputacao > 60 ? 0.4 : 0),
    viral: true,   // o efeito dele não é diluído pelos outros clientes do dia
    atender: c => c.nota >= 0.6
      ? { rep: 0.35, gorjeta: 0.1, humor: 'feliz', aviso: 'Um influenciador postou elogios sobre a loja!', fala: 'Esse lugar vai bombar! 📸' }
      : c.nota < 0.4
        ? { rep: -0.35, humor: 'bravo', aviso: 'Um influenciador detonou a loja nas redes...', fala: 'Meus seguidores vão saber disso.' }
        : { rep: 0.2, humor: 'neutro', fala: 'Rendeu uns stories legais.' },
  },
};

// Aparência variada para os clientes andando na sala
const ESTILOS_CABELO = ['curto', 'curto', 'longo', 'coque', 'cacheado', 'careca', 'moicano', 'cachosLongos', 'rabo', 'trancas', 'afro', 'chanel', 'espetado', 'topete', 'meioPreso', 'raspado'];   // v1.94: +3 estilos
const CORPOS = [0.9, 1, 1, 1.1, 1.2];
const ALTURAS = [0.93, 0.96, 1, 1, 1.03, 1.06];   // v1.94: gente mais alta e mais baixa
const BARBAS = ['cheia', 'bigode', 'cavanhaque'];
const CALCAS = ['#2f3b52', '#3d3d46', '#5b4a3a', '#2b4c7e', '#6b6f78'];
// detalhes que deixam cada cliente diferente (metade sai sem nada)
const EXTRAS_CLIENTE = ['mochila', 'bolsa', 'chapeu', 'oculosSol', 'sacola', 'fones'];
const CORES_EXTRA = ['#c0392b', '#2c3e50', '#8e6c4a', '#16a085', '#d35400', '#7d3c98', '#f1c40f'];

// v1.50: o que o cliente traz, de acordo com o ramo (cerca de 6 em cada 10 trazem algo)
const ITENS_CLIENTE_RAMO = {
  cafeteria:   ['copo', 'copo', 'notebook'],
  petshop:     ['cachorro', 'cachorro', 'cachorro'],
  estetica:    ['bolsa', 'oculosSol'],
  academia:    ['garrafa', 'garrafa', 'toalha'],
  assistencia: ['notebook', 'notebook', 'celular'],
  consultoria: ['pasta', 'pasta', 'notebook'],
  solar:       ['pasta', 'pasta'],
  estudio:     ['violao', 'violao', 'fones'],
  coworking:   ['notebook', 'notebook', 'copo', 'mochila'],
  lavanderia:  ['cesto', 'cesto', 'sacola'],
};
const ROUPA_CLIENTE_RAMO = { academia: { regata: true, calca: '#1f2937' }, consultoria: { camisa: '#f7f4ee' }, solar: { camisa: '#f7f4ee' } };
const CORES_CACHORRO = ['#c98a4f', '#f2e6d0', '#3a2a20', '#e0b070', '#8b6b4a'];
