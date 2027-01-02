// v1.91: plural de verdade nos textos ("1 cliente", "3 clientes") no lugar de "cliente(s)". Fica no primeiro script: os dados já usam.
const pl = (n, palavra, plural = palavra + 's') => `${typeof n === 'number' && Math.abs(n) >= 1000 ? n.toLocaleString('pt-BR') : n}\u00A0${Number(String(n).replace(/\./g, '').replace(',', '.')) === 1 ? palavra : plural}`;

// =============================================================
//  ÍCONES (v1.79): um traço só, desenhados para o jogo (24×24).
//  Os emojis da interface (botões, títulos, abas, números do topo)
//  viram estes ícones; diálogos, celular e retratos continuam com emoji.
// =============================================================

const ICONES = {
  martelo: 'M14 4l6 6-2 2-6-6zM12 6l-8 8v0l2 2 8-8M6 16l-2 4 4-2',
  grafico: 'M4 20h16M7 17v-5M12 17V7M17 17v-8',
  sobe: 'M4 17l6-6 4 4 6-7M15 8h5v5',
  desce: 'M4 7l6 6 4-4 6 7M15 16h5v-5',
  banco: 'M3 9l9-5 9 5M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18',
  lua: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  pessoas: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.5-3.5 3.2-6 6.5-6s6 2.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 14.3c1.8.8 3 2.9 3 5.7',
  acordo: 'M3 12l4-4 4 2 3-2 4 1 3 3-6 6-3-1-3 1-6-6zM11 10l3 3M9 14l2 2',
  megafone: 'M4 10v4h3l8 4V6L7 10zM18 9a4 4 0 0 1 0 6M7 14l1 5h2.5l-.8-4.6',
  predios: 'M3 21V9l6-3v15M9 21V4l8 3v14M17 21v-9l4 2v7M2 21h20M12 9h2M12 12h2M12 15h2M5 12h2M5 15h2',
  globo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  espadas: 'M4 4l10 10M4 4v3l9 9M4 4h3l9 9M20 4L10 14M20 4v3l-9 9M20 4h-3l-9 9M14 17l3 3M10 17l-3 3',
  foguete: 'M12 3c3.5 2 5 5.5 5 9l-2 4H9l-2-4c0-3.5 1.5-7 5-9zM12 10a1.5 1.5 0 1 0 0-.1M9 16l-2 4 3-1M15 16l2 4-3-1',
  trofeu: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8 20h8M9.5 17h5',
  medalha: 'M8 3l2.5 6M16 3l-2.5 6M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12 13.5v4',
  coroa: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5zM5 21h14',
  estrela: 'M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z',
  brilho: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18',
  raio: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  diamante: 'M3 18h18l-3-7H6zM6 11l2-4h8l2 4M8.5 14.5h4',   // v1.87: barra de ouro (moeda premium)
  gema: 'M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16',
  cadeado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  aberto: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2M12 15v2',
  presente: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z',
  arvore: 'M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4',
  alerta: 'M12 4l9.5 16h-19zM12 10v4.5M12 17.2v.1',
  vassoura: 'M14 3l-3.5 9M7 12h7l2 9H4.5zM8 16v5M11 16v5',
  etiqueta: 'M3 12V4h8l10 10-8 8zM7.5 8.5a1 1 0 1 0 0-.1',
  notebook: 'M5 5h14v10H5zM2 18h20l-1.5 2h-17z',
  dinheiro: 'M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 10v4M18 10v4',
  festa: 'M4 20l5-13 8 8zM9 7l1.5 6.5M13 10.5l-6 3.5M15 4v2M19 8h2M17.5 5.5L19 4M18 12l2 .5',
  check: 'M4 12.5l5 5L20 6.5',
  fechar: 'M6 6l12 12M18 6L6 18',
  ponto: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  prancheta: 'M6 5h12v16H6zM9 3h6v4H9zM9 11h6M9 15h4',
  casa: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-5h4v5',
  cima: 'M12 20V5M5.5 11.5L12 5l6.5 6.5',
  baixo: 'M12 4v15M5.5 12.5L12 19l6.5-6.5',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
  coracao: 'M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 8 2.3C20 15.4 12 20 12 20z',
  cafe: 'M5 9h11v6a5 5 0 0 1-10 0zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.8 1 .8 2 0 3M11.5 3.5c-.8 1 .8 2 0 3M4 21h14',
  celular: 'M7 3h10v18H7zM11 18h2',
  caixa: 'M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9',
  caminhao: 'M2 6h12v10H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-.1M17.5 19a2 2 0 1 0 0-.1',
  lampada: 'M9 17h6M10 20h4M12 3a6 6 0 0 0-3.5 10.9c.4.4.5.9.5 1.4V17h6v-1.7c0-.5.1-1 .5-1.4A6 6 0 0 0 12 3z',
  alvo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.5a.5.5 0 1 0 0-1M14.5 9.5L21 3M17.5 3H21v3.5',
  capelo: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
  escudo: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z',
  peixe: 'M3 12c3-5 9-6 13-2l4-3v10l-4-3c-4 4-10 3-13-2zM8 11.5h.01',
  tapete: 'M4 6h16v12H4zM7 9h10v6H7zM4 8H2M4 12H2M4 16H2M20 8h2M20 12h2M20 16h2',
  estatua: 'M12 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8 14c0-3 1.8-5 4-5s4 2 4 5zM7 14h10v3H7zM5 17h14v4H5z',
  sofa: 'M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 12a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v6H2zM5 18v2M19 18v2',
  porta: 'M6 3h12v18H6zM3 21h18M14.5 12.5v.1',
  fogo: 'M12 21c-4 0-6.5-2.8-6.5-6.2 0-4 3.5-6 3.5-10 2.5 1.5 4 3.5 4.5 6 1-1 1.5-2.2 1.5-3.5 2.5 2 3.5 4.7 3.5 7.5 0 3.4-2.5 6.2-6.5 6.2z',
  tv: 'M3 6h18v12H3zM8 21h8M12 18v3',
  camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  engrenagem: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.5v3M12 18.5v3M4.2 6.5l2.6 1.5M17.2 16l2.6 1.5M4.2 17.5L6.8 16M17.2 8l2.6-1.5M5.5 12a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0',
  pausa: 'M8 5v14M16 5v14',
  play: 'M7 4.5v15L19 12z',
  relogio: 'M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 8v4.5l3 2M9.5 2.5h5',
  planta: 'M12 21v-9M12 12C12 7 8 5 4 5c0 4 3 7 8 7zM12 14c0-4 3-6.5 8-6.5 0 4-3 6.5-8 6.5zM7 21h10',
  chat: 'M4 5h16v11H9l-5 4z',
  salvar: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  pino: 'M12 21s6.5-6.3 6.5-11a6.5 6.5 0 0 0-13 0c0 4.7 6.5 11 6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  lupa: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21',
  olho: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  atualizar: 'M20 11A8 8 0 0 0 5.5 6.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4',
  enviar: 'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
  lapis: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  balanca: 'M12 4v16M7 20h10M4 7h16M6.5 7L3.5 14a3 3 0 0 0 6 0zM17.5 7l-3 7a3 3 0 0 0 6 0z',
  nuvem: 'M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17.5 18z',
  sol: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  sino: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  lixo: 'M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6',
  maleta: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18',
  bandeira: 'M5 21V4M5 4h12l-2 4 2 4H5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8v.1',
  livro: 'M4 5c3-1.5 5.5-1 8 1 2.5-2 5-2.5 8-1v14c-3-1.5-5.5-1-8 1-2.5-2-5-2.5-8-1zM12 6v14',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  mascara: 'M3 8c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0v3c0 4-3 7-6 7-1.5 0-2.3-1.3-3-3-.7 1.7-1.5 3-3 3-3 0-6-3-6-7zM7 11h2.5M14.5 11H17',
  pessoa: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21c.6-4.2 3.7-7 7.5-7s6.9 2.8 7.5 7',
  peso: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  carrinho: 'M3 4h2.5l2.2 11h10.8L21 7H6.3M9 20a1.3 1.3 0 1 0 0-.1M17 20a1.3 1.3 0 1 0 0-.1',
  sacola: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
  mapa: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  editar: 'M4 20l1-5L16 4l4 4L9 19z',
  ferramenta: 'M14.5 6.5a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8M14.5 6.5L13 5a4 4 0 0 0-5 5l-5 5 3 3 5-5',
  moedas: 'M3.5 7a5 2.2 0 1 0 10 0a5 2.2 0 1 0-10 0M3.5 7v4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2V7M10.5 12.6c1-.3 2.4-.4 4-.4 2.8 0 5 1 5 2.2s-2.2 2.2-5 2.2-5-1-5-2.2M9.5 14.4v3.4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-3.4',   // v1.90
  boneco: 'M9 6.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M6.5 15a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M9 3.6h6M6.6 12.5L3 10.5M17.4 12.5l3.6-2M12 13.5v.01M12 16.5v.01',   // v1.88
  guirlanda: 'M4 10.5a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8 10.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 18.5l-4 2.5v-4.5zM12 18.5l4 2.5v-4.5z',   // v2.26
  treno: 'M4 6c1.5 2 1 5 2.5 7.5H17c2 0 3-2 2.5-4.5-2.5 1.5-5.5.5-8.5-.5C9 7.800 7 6 4 6zM8 13.500V18M15.500 13.500V18M2.500 18H18c2 0 3.500-1 3.500-3',
  taca: 'M5 4l5 1.3-.9 4.200a2.400 2.400 0 0 1-4.700-1zM6.200 11.800L4.800 19M2.800 18.500l4 .9M14 5.300L19 4l.6 4.500a2.400 2.400 0 0 1-4.700 1zM17.800 11.800L19.200 19M17.200 19.400l4-.9M12 2v2',   // v2.27
  garrafa: 'M10 3h4v4.500c0 1.500 2 2.500 2 5V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-7.500c0-2.500 2-3.500 2-5zM8 13.500h8M8 17.500h8M10 5.500h4',
  fogos: 'M12 9V3.500M12 15v5.500M9 12H3.500M15 12h5.500M9.900 9.900L6 6M14.100 9.900L18 6M9.900 14.100L6 18M14.100 14.100L18 18M12 12v.01',
  aviao: 'M12 2.500c1 0 1.600 1.200 1.600 2.800V9l7 4.500v2l-7-2v4l2.400 1.800v1.500L12 20l-4 .8v-1.500l2.400-1.800v-4l-7 2v-2l7-4.500V5.300c0-1.600.6-2.800 1.600-2.800z',   // v2.28
  balao: 'M12 2.500c3.300 0 5.500 2.600 5.500 5.800 0 3.600-2.700 7-5.500 7s-5.500-3.400-5.500-7c0-3.200 2.200-5.800 5.500-5.800zM12 15.300l-1.500 2h3zM12 17.300c0 2-2 2-1.500 4.200M9.200 7.500c.2-1.300 1-2.100 2.200-2.400',   // v2.29
  tesoura: 'M6 15.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM18 15.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM7.500 16L16 3M16.500 16L8 3',
  rena: 'M8 11.5a4 4 0 0 0 8 0v2.5a4 4 0 0 1-8 0zM8.5 10L6 6.5M6 6.5L3.5 7M6 6.5V3.5M15.5 10L18 6.5M18 6.5l2.5.5M18 6.5V3.5M12 17v.01',
  som: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',   // v2.25
  mudo: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  aovivo: 'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.7 5.7a9 9 0 0 0 0 12.6M18.3 5.7a9 9 0 0 1 0 12.6',
  cartola: 'M7.5 16V5h9v11M3 16.5c2.5 1.7 5.5 2.5 9 2.5s6.5-.8 9-2.5M7.5 12.5h9',
  jornal: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 8.5h7M7 12h3M7 15.5h3M12.5 12H14v3.5h-1.5z',
  barbatana: 'M4 17C6 10 10 5.5 17 4c-2 4-1.500 9 1.500 13M2.500 20c1.600 0 1.600-1.200 3.200-1.200S7.300 20 8.900 20s1.600-1.200 3.200-1.200 1.600 1.200 3.200 1.200 1.600-1.200 3.200-1.200 1.600 1.200 3 1.200',
  salada: 'M3 11.500h18c0 4.500-3.500 8-9 8s-9-3.500-9-8zM8 21.500h8M5.500 11.500c-.8-3 1.500-5 4-4 .5-2.500 4-3 5-.5 2.500-.8 4.500 1.500 3.500 4.500',   // v2.64
  pata: 'M12 12.500c2.500 0 4.800 2.200 4.800 4.600 0 1.800-1.400 2.700-2.800 2.400-1.300-.3-2.700-.3-4 0-1.400.3-2.800-.6-2.800-2.400 0-2.400 2.300-4.600 4.800-4.600zM5 11.500a1.400 1.900 0 1 0 0-.1M9 6.800a1.500 2 0 1 0 0-.1M13.500 6.800a1.500 2 0 1 0 0-.1M17 11.500a1.400 1.900 0 1 0 0-.1',
  microfone: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M8.500 21h7',
  cesto: 'M3 10h18l-2 10.500H5zM7 10l3.500-6M17 10l-3.500-6M9 13.500v3.500M12 13.500v3.500M15 13.500v3.500',
  cracha: 'M3 6h18v13H3zM8.500 12.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16c.4-1.500 1.500-2.300 3-2.300s2.600.8 3 2.300M14.500 10h4M14.500 13.500h4',
  // v2.67: botões que estavam sem ícone
  musica: 'M9 18V5l11-2v13M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0zM20 16a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0zM9 9l11-2',
  camisa: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-.8 1.500-2.200 2.300-4 2.300S8.800 5.500 8 4z',
  paleta: 'M12 3a9 9 0 0 0 0 18c1.600 0 2.200-1 1.800-2.200-.5-1.500.4-2.800 2-2.800H18a3 3 0 0 0 3-3C21 7 17 3 12 3zM7.500 12v.1M9.500 8v.1M14 7.500v.1M17.500 10.500v.1',
  pasta: 'M3 6h6l2 2.500h10V19H3z',
  mais: 'M12 5v14M5 12h14', menos: 'M5 12h14',
  mover: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4',
  dado: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1',
  carta: 'M3 6h18v13H3zM3 7l9 6.500L21 7',
  joia: 'M7 10.500V20H4v-9.500zM7 11l4-7.500c1.600 0 2.500 1.200 2.200 2.800L12.500 9.500H19a1.500 1.500 0 0 1 1.500 1.800l-1.400 7A2 2 0 0 1 17 20H7',
  gorro: 'M4 17.5h14v3H4zM6 17.5C6 11 9 6.5 14.5 6.5l4 4.5M19.5 12.5a1.5 1.5 0 1 0 0-.01',
};

// emoji → ícone (as variações de cor de um mesmo símbolo dividem o desenho)
const EMOJI_ICONE = {};
[
  ['martelo', '🔨 🧱 🚧 🪜 🪵'], ['ferramenta', '🛠️ 🔧 🧑‍🔧'], ['grafico', '📊 🧮'], ['sobe', '📈 ⬆️'], ['desce', '📉 ⬇️'],
  ['banco', '🏦 🏛️'], ['lua', '😴 💤 🌙'], ['pessoas', '👥 🧑‍🤝‍🧑'], ['acordo', '🤝'], ['megafone', '📣 📢'],
  ['predios', '🏙️ 🏢 🏬 🏪 🏘️ 🌆 🏗️'], ['globo', '🌎 🌍 🌐 🗺️'], ['espadas', '🥊 ⚔️'], ['foguete', '🚀'],
  ['trofeu', '🏆 🏅 🎖️'], ['medalha', '🥇 🥈 🥉'], ['coroa', '👑'], ['estrela', '⭐ ★ 🌟'], ['brilho', '✨'],
  ['raio', '⚡ 🔋'], ['diamante', '💎'], ['gema', '💠'], ['cadeado', '🔒 🔐'], ['aberto', '🔓'], ['presente', '🎁'], ['gorro', '🎅 🤶'], ['boneco', '⛄ ☃️'], ['guirlanda', '🎀'], ['treno', '🛷'], ['taca', '🥂'], ['tesoura', '✂️ 💇'], ['salada', '🥗'], ['pata', '🐶 🐾'], ['microfone', '🎙️ 🎤'], ['cesto', '🧺'], ['cracha', '🪪'], ['aviao', '✈️ 🛩️'], ['garrafa', '🍾'], ['fogos', '🎆 🎇'], ['rena', '🦌'], ['brilho', '❄️'], ['arvore', '🎄'],
  ['alerta', '⚠️ 🚨'], ['vassoura', '🧹 🧽'], ['etiqueta', '🏷️ 🪧'], ['notebook', '💻 🖥️ 🧑‍💻'], ['moedas', '💰'], ['dinheiro', '💵 💸 💳'],
  ['festa', '🎉 🥳'], ['balao', '🎈'], ['check', '✅ ✔️'], ['fechar', '✕ ❌ 🚫'], ['ponto', '🔴 🟢 🟠 🟡'], ['prancheta', '📋 📝 📄 📑 🧾 📒 📘 📜'],
  ['casa', '🏠 🏡'], ['calendario', '📅 🗓️'], ['coracao', '❤️ 💛 💚 💜 🩷'], ['cafe', '☕'], ['celular', '📱 📲 📳 🤳'],
  ['caixa', '📦'], ['caminhao', '🚚'], ['lampada', '💡'], ['alvo', '🎯'], ['capelo', '🎓'], ['escudo', '🛡️ 💂 🚔'],
  ['sofa', '🛋️'], ['peixe', '🐠 🐟'], ['tapete', '🟥'], ['estatua', '🗿'], ['porta', '🚪'], ['fogo', '🔥'], ['tv', '📺 🎥 📹'], ['camera', '📸 📷'], ['musica', '🎵 🎶'], ['camisa', '👕'], ['paleta', '🎨'], ['pasta', '📂 📁'], ['mais', '➕'], ['menos', '➖'], ['mover', '↔️'], ['dado', '🎲'], ['carta', '✉️'], ['joia', '👍'], ['engrenagem', '⚙️'],
  ['pausa', '⏸'], ['play', '▶ ⏩ ⏭'], ['relogio', '⏱️ ⏰ ⏳ 🕰️ 🕛'], ['planta', '🪴 🌿 🌱 🌳'], ['chat', '💬 🗣️ 🧪'],
  ['salvar', '💾'], ['pino', '📍 📌'], ['lupa', '🔎 🕵️'], ['olho', '👀'], ['atualizar', '🔄 🔁'], ['enviar', '📤'],
  ['lapis', '✏️'], ['balanca', '⚖️'], ['nuvem', '☁️'], ['sol', '☀️'], ['sino', '🔔 🛎️'], ['lixo', '🗑️'],
  ['maleta', '💼 👔 🤵 🧑‍💼'], ['bandeira', '🏁 🏳️ 🚩'], ['som', '🔊 🔉'], ['mudo', '🔇'], ['aovivo', '📡 🎬'], ['cartola', '🎩'], ['jornal', '📰'], ['barbatana', '🦈'], ['menu', '☰'], ['info', 'ℹ️'], ['livro', '📚 🧑‍🏫'], ['link', '🔗'],
  ['mascara', '🦹 🎭 🤡 😈 🥷 🕶️'], ['pessoa', '👤 🙋'], ['peso', '🏋️'], ['carrinho', '🛒'], ['sacola', '🛍️'], ['mapa', '🗺 🧭'],
].forEach(([nome, lista]) => lista.split(' ').forEach(e => { EMOJI_ICONE[e] = nome; EMOJI_ICONE[e.replace(/️/g, '')] = nome; }));

// v2.25: ouro, prata e bronze com a cor de cada um (antes as três medalhas eram iguais)
const COR_MEDALHA = { '🥇': 'med-ouro', '🥈': 'med-prata', '🥉': 'med-bronze' };
const svgIcone = (nome, classe = '') => ICONES[nome]
  ? `<svg class="ic ${classe}" data-ic="${nome}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[nome]}"/></svg>` : '';

// ---------- troca automática na interface ----------
// fica de fora: diálogo da história, celular, retratos, campos de texto e a cena
const ICONES_FORA = '.dialogo, .retrato, .celular-ui, .cel-msgs, textarea, input, select, script, style, svg, canvas, [data-emoji]';
const RE_EMOJI = /(\p{Extended_Pictographic}|[★✕☰▶⏸])(️|‍\p{Extended_Pictographic}️?|\p{Emoji_Modifier})*/gu;
// onde um emoji sem ícone some (botões, abas, títulos, rótulos): o texto já diz o que é
const ICONES_CROMO = 'button, h1, h2, h3, h4, label, summary, th, .aba, .bolha, .ferramenta, .hud, .abas, .obra-topo, .chip-ef, .toast > span:first-child';

const TEM_EMOJI = new RegExp(RE_EMOJI.source, 'u');
const escIcone = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function trocarEmojisNo(no) {
  const texto = no.nodeValue;
  if (!texto || !TEM_EMOJI.test(texto)) return;
  const pai = no.parentElement;
  if (!pai || pai.closest(ICONES_FORA)) return;
  const cromo = !!pai.closest(ICONES_CROMO);
  // v1.80: emoji que abre a linha (a fórmula "emoji + frase") vira ícone ou sai; no meio do texto ele fica
  const abreLinha = !no.previousSibling && /^\s*$/.test(pai.textContent.slice(0, pai.textContent.indexOf(texto)));
  let mudou = false;
  // v2.02: quando o emoji é tudo o que a caixa mostra (ícone de campanha, de item...), ele fica; sumir deixava a caixa vazia
  const soEmoji = !texto.replace(RE_EMOJI, '').trim() && !(pai.textContent.replace(RE_EMOJI, '').trim());
  let html = escIcone(texto).replace(RE_EMOJI, (e, _a, _b, off) => {
    const noInicio = abreLinha && !escIcone(texto).slice(0, off).trim();
    const nome = EMOJI_ICONE[e] || EMOJI_ICONE[e.replace(/️/g, '')];
    if (nome) { mudou = true; return svgIcone(nome, COR_MEDALHA[e] || ''); }
    if ((cromo || noInicio) && !soEmoji) { mudou = true; return ''; }
    return e;
  });
  if (!mudou) return;
  // v2.13: palavra + ícone + pontuação ("com ♡).") não se separam; sem isso o ícone ia sozinho para a última linha
  html = html.replace(/([^\s<>]+)[ \u00A0](<svg [^>]*>(?:(?!<\/svg>).)*<\/svg>)([).,!?:;]+)/g, '<span class="ic-cola">$1\u00A0$2$3</span>');
  // v2.70: ícone no meio da frase não se separa da palavra seguinte ("📣 1 campanha" quebrava logo depois do ícone)
  // v2.72: o parêntese que abre antes do ícone vai junto ("(🌱 Micro…" deixava o parêntese sozinho no fim da linha)
  html = html.replace(/([(“]?)(<svg [^>]*>(?:(?!<\/svg>).)*<\/svg>)[ \u00A0]([^\s<>]{1,16})/g, (tudo, abre, svg, palavra, pos) => abre || (pos && html.slice(0, pos).trim()) ? `<span class="ic-cola">${abre}${svg}\u00A0${palavra}</span>` : tudo);
  const span = document.createElement('span');
  span.className = 'ic-txt';
  span.innerHTML = cromo || abreLinha ? html.replace(/^\s+/, '') : html;
  no.replaceWith(span);
}
// v2.13: espaços que não quebram. "US$ 1.700" nunca se separa no fim da linha,
// e o separador "·" fica preso à palavra de antes (a linha nunca começa com "·").
// Frase com 6+ palavras: as duas últimas ficam juntas quando a última é curta, para não sobrar uma palavra sozinha na linha.
function colarEspacos(no) {
  const v = no.nodeValue;
  if (!v || v.length < 4) return;
  let n = v;
  if (n.indexOf('$ ') >= 0 || n.indexOf(' ·') >= 0) n = n.replace(/(US\$|R\$) (?=[\d≈~−-])/g, '$1\u00A0').replace(/ ·(?= )/g, '\u00A0·');
  if (n.indexOf('≈ ') >= 0) n = n.replace(/≈ /g, '≈\u00A0');
  if (n.length > 30 && (n.match(/ /g) || []).length >= 5) n = n.replace(/ (\S{1,14}\s*)$/, '\u00A0$1');
  if (n !== v) no.nodeValue = n;
}
function iconizar(raiz) {
  if (!raiz || raiz.nodeType !== 1) { if (raiz && raiz.nodeType === 3) { colarEspacos(raiz); trocarEmojisNo(raiz); } return; }
  if (raiz.closest && raiz.closest(ICONES_FORA)) return;
  const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const nos = [];
  while (andar.nextNode()) nos.push(andar.currentNode);
  nos.forEach(n => { colarEspacos(n); trocarEmojisNo(n); });
}
let pendentesIcone = new Set(), agendadoIcone = false;
function ligarIcones() {
  iconizar(document.body);
  new MutationObserver(lista => {
    lista.forEach(m => {
      if (m.type === 'characterData') pendentesIcone.add(m.target);
      else m.addedNodes.forEach(n => pendentesIcone.add(n));
    });
    if (agendadoIcone) return;
    agendadoIcone = true;
    requestAnimationFrame(() => {
      agendadoIcone = false;
      const nos = [...pendentesIcone]; pendentesIcone = new Set();
      nos.forEach(n => { if (n.isConnected) iconizar(n); });
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', ligarIcones); else ligarIcones();
