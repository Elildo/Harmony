/**
 * Motor algorítmico de harmonização diatônica da escala maior,
 * círculo das quintas, armadura de clave e arquitetura de extensões harmônicas.
 * JavaScript puro (ES6+), sem dependências externas.
 */

export const TONALIDADES_PRINCIPAIS = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

export const ENARMONIAS = ['Db', 'Eb', 'Gb', 'Ab', 'Bb'];

export const TODAS_TONALIDADES = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F',
  'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'
];

export const PREFERENCIAS_ACIDENTES = ['automatico', 'sustenidos', 'bemois'];

export const OITAVAS_DISPONIVEIS = [2, 3, 4, 5, 6];
export const OITAVA_PADRAO = 4;

export function normalizarOitava(valor) {
  const num = Number(valor);
  if (Number.isInteger(num) && OITAVAS_DISPONIVEIS.includes(num)) {
    return num;
  }
  return OITAVA_PADRAO;
}

export function normalizarDeltaOitavaNota(valor) {
  const num = Number(valor);
  if (!Number.isInteger(num)) return 0;
  return Math.max(-3, Math.min(3, num));
}

export function normalizarListaOitavasNotas(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map((v) => normalizarDeltaOitavaNota(v));
}

const LETRAS_NATURAIS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

const SEMITONS_NATURAIS = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11
};

const SEMITONS_TONALIDADE = {
  'C': 0,
  'C#': 1,
  'Db': 1,
  'D': 2,
  'D#': 3,
  'Eb': 3,
  'E': 4,
  'F': 5,
  'F#': 6,
  'Gb': 6,
  'G': 7,
  'G#': 8,
  'Ab': 8,
  'A': 9,
  'A#': 10,
  'Bb': 10,
  'B': 11
};

// Intervalos em semitons da escala maior natural (T - T - S - T - T - T - S)
const INTERVALOS_ESCALA_MAIOR = [0, 2, 4, 5, 7, 9, 11];

// Estrutura diatônica natural dos 7 graus da escala maior (referência do campo harmônico)
const ESTRUTURA_GRAUS_MAIOR = [
  { grauBase: 1, romano: 'I', qualidade: 'maior', sufixo: '', tokenDiatonico: '1', funcao: 'Tônica' },
  { grauBase: 2, romano: 'ii', qualidade: 'menor', sufixo: 'm', tokenDiatonico: '2m', funcao: 'Supertônica' },
  { grauBase: 3, romano: 'iii', qualidade: 'menor', sufixo: 'm', tokenDiatonico: '3m', funcao: 'Mediante' },
  { grauBase: 4, romano: 'IV', qualidade: 'maior', sufixo: '', tokenDiatonico: '4', funcao: 'Subdominante' },
  { grauBase: 5, romano: 'V', qualidade: 'maior', sufixo: '', tokenDiatonico: '5', funcao: 'Dominante' },
  { grauBase: 6, romano: 'vi', qualidade: 'menor', sufixo: 'm', tokenDiatonico: '6m', funcao: 'Superdominante' },
  { grauBase: 7, romano: 'vii°', qualidade: 'diminuto', sufixo: '°', tokenDiatonico: '7°', funcao: 'Sensível' }
];

const ESCALA_CROMATICA_SUSTENIDOS = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

const ESCALA_CROMATICA_BEMOIS = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'
];

const ENARMONIA_CIRCULO_QUINTAS = {
  'D#': 'Eb',
  'G#': 'Ab',
  'A#': 'Bb'
};

const MAPA_PARA_SUSTENIDOS = {
  'Db': 'C#',
  'Eb': 'D#',
  'Gb': 'F#',
  'Ab': 'G#',
  'Bb': 'A#'
};

const MAPA_PARA_BEMOIS = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb'
};

const ORDEM_SUSTENIDOS = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'];
const ORDEM_BEMOIS = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'];

const ARMADURAS_CIRCULO_QUINTAS = {
  'C':  { tipo: 'natural', quantidade: 0, acidentes: [] },
  'G':  { tipo: 'sustenidos', quantidade: 1, acidentes: ORDEM_SUSTENIDOS.slice(0, 1) },
  'D':  { tipo: 'sustenidos', quantidade: 2, acidentes: ORDEM_SUSTENIDOS.slice(0, 2) },
  'A':  { tipo: 'sustenidos', quantidade: 3, acidentes: ORDEM_SUSTENIDOS.slice(0, 3) },
  'E':  { tipo: 'sustenidos', quantidade: 4, acidentes: ORDEM_SUSTENIDOS.slice(0, 4) },
  'B':  { tipo: 'sustenidos', quantidade: 5, acidentes: ORDEM_SUSTENIDOS.slice(0, 5) },
  'F#': { tipo: 'sustenidos', quantidade: 6, acidentes: ORDEM_SUSTENIDOS.slice(0, 6) },
  'C#': { tipo: 'sustenidos', quantidade: 7, acidentes: ORDEM_SUSTENIDOS.slice(0, 7) },
  'F':  { tipo: 'bemois', quantidade: 1, acidentes: ORDEM_BEMOIS.slice(0, 1) },
  'Bb': { tipo: 'bemois', quantidade: 2, acidentes: ORDEM_BEMOIS.slice(0, 2) },
  'Eb': { tipo: 'bemois', quantidade: 3, acidentes: ORDEM_BEMOIS.slice(0, 3) },
  'Ab': { tipo: 'bemois', quantidade: 4, acidentes: ORDEM_BEMOIS.slice(0, 4) },
  'Db': { tipo: 'bemois', quantidade: 5, acidentes: ORDEM_BEMOIS.slice(0, 5) },
  'Gb': { tipo: 'bemois', quantidade: 6, acidentes: ORDEM_BEMOIS.slice(0, 6) }
};

const CARACTERES_SOBRESCRITOS = {
  '0': '\u2070',
  '1': '\u00B9',
  '2': '\u00B2',
  '3': '\u00B3',
  '4': '\u2074',
  '5': '\u2075',
  '6': '\u2076',
  '7': '\u2077',
  '8': '\u2078',
  '9': '\u2079',
  '+': '\u207A',
  '-': '\u207B',
  '(': '\u207D',
  ')': '\u207E'
};

/**
 * Converte números e sinais simples da extensão em sobrescrito Unicode para cópia em texto puro.
 */
export function textoParaSobrescritoUnicode(texto) {
  if (!texto) return '';
  return String(texto)
    .split('')
    .map((char) => CARACTERES_SOBRESCRITOS[char] || char)
    .join('');
}

/**
 * Normaliza entrada textual de tonalidade.
 */
export function normalizarTonalidade(valor) {
  if (typeof valor !== 'string') {
    return null;
  }
  const limpo = valor.trim()
    .replace(/\u266F/g, '#')
    .replace(/\u266D/g, 'b');
  if (!limpo) {
    return null;
  }
  const formatado = limpo.charAt(0).toUpperCase() + limpo.slice(1);
  return TODAS_TONALIDADES.includes(formatado) ? formatado : null;
}

function gerarEscalaDiatonicaEstrita(tonica) {
  const letraInicial = tonica.charAt(0);
  const indiceInicial = LETRAS_NATURAIS.indexOf(letraInicial);
  const semitomTonica = SEMITONS_TONALIDADE[tonica];

  return INTERVALOS_ESCALA_MAIOR.map((intervalo, i) => {
    const letra = LETRAS_NATURAIS[(indiceInicial + i) % 7];
    const semitomNatural = SEMITONS_NATURAIS[letra];
    const semitomAlvo = (semitomTonica + intervalo) % 12;

    let diferenca = semitomAlvo - semitomNatural;
    if (diferenca > 6) diferenca -= 12;
    if (diferenca < -6) diferenca += 12;

    let acidente = '';
    if (diferenca === 1) acidente = '#';
    else if (diferenca === 2) acidente = '##';
    else if (diferenca === -1) acidente = 'b';
    else if (diferenca === -2) acidente = 'bb';

    return {
      nota: `${letra}${acidente}`,
      semitom: semitomAlvo
    };
  });
}

function gerarEscalaOrientada(semitomTonica, listaCromatica) {
  return INTERVALOS_ESCALA_MAIOR.map((intervalo) => {
    const semitomAlvo = (semitomTonica + intervalo) % 12;
    return {
      nota: listaCromatica[semitomAlvo],
      semitom: semitomAlvo
    };
  });
}

/**
 * Resolve tonalidade efetiva, armadura de clave e as 7 notas da escala maior.
 */
export function resolverContextoTonal(tonalidadeSelecionada, preferenciaAcidentes = 'automatico') {
  const tonicaBase = normalizarTonalidade(tonalidadeSelecionada) || 'C';
  const preferencia = PREFERENCIAS_ACIDENTES.includes(preferenciaAcidentes)
    ? preferenciaAcidentes
    : 'automatico';

  let tonicaEfetiva = tonicaBase;
  let observacao = '';
  let notasEscala = [];
  let armadura = null;

  if (preferencia === 'automatico') {
    if (ENARMONIA_CIRCULO_QUINTAS[tonicaBase]) {
      tonicaEfetiva = ENARMONIA_CIRCULO_QUINTAS[tonicaBase];
      observacao = `${tonicaBase} equivale a ${tonicaEfetiva} no Círculo das Quintas`;
    }
    notasEscala = gerarEscalaDiatonicaEstrita(tonicaEfetiva);
    armadura = ARMADURAS_CIRCULO_QUINTAS[tonicaEfetiva] || {
      tipo: 'natural',
      quantidade: 0,
      acidentes: []
    };
  } else if (preferencia === 'sustenidos') {
    if (MAPA_PARA_SUSTENIDOS[tonicaBase]) {
      tonicaEfetiva = MAPA_PARA_SUSTENIDOS[tonicaBase];
      observacao = `${tonicaBase} exibido como ${tonicaEfetiva} (preferência sustenidos)`;
    }
    const semitomTonica = SEMITONS_TONALIDADE[tonicaEfetiva];
    const armaduraPadrao = ARMADURAS_CIRCULO_QUINTAS[tonicaEfetiva];
    if (armaduraPadrao && armaduraPadrao.tipo !== 'bemois') {
      notasEscala = gerarEscalaDiatonicaEstrita(tonicaEfetiva);
      armadura = armaduraPadrao;
    } else {
      notasEscala = gerarEscalaOrientada(semitomTonica, ESCALA_CROMATICA_SUSTENIDOS);
      const acidentes = notasEscala
        .map((n) => n.nota)
        .filter((nota) => nota.includes('#'));
      armadura = {
        tipo: acidentes.length > 0 ? 'sustenidos' : 'natural',
        quantidade: acidentes.length,
        acidentes
      };
      if (!observacao) {
        observacao = `Notação forçada em sustenidos para ${tonicaEfetiva}`;
      }
    }
  } else {
    if (MAPA_PARA_BEMOIS[tonicaBase]) {
      tonicaEfetiva = MAPA_PARA_BEMOIS[tonicaBase];
      observacao = `${tonicaBase} exibido como ${tonicaEfetiva} (preferência bemóis)`;
    }
    const semitomTonica = SEMITONS_TONALIDADE[tonicaEfetiva];
    const armaduraPadrao = ARMADURAS_CIRCULO_QUINTAS[tonicaEfetiva];
    if (armaduraPadrao && armaduraPadrao.tipo !== 'sustenidos') {
      notasEscala = gerarEscalaDiatonicaEstrita(tonicaEfetiva);
      armadura = armaduraPadrao;
    } else {
      notasEscala = gerarEscalaOrientada(semitomTonica, ESCALA_CROMATICA_BEMOIS);
      const acidentes = notasEscala
        .map((n) => n.nota)
        .filter((nota) => nota.includes('b'));
      armadura = {
        tipo: acidentes.length > 0 ? 'bemois' : 'natural',
        quantidade: acidentes.length,
        acidentes
      };
      if (!observacao) {
        observacao = `Notação forçada em bemóis para ${tonicaEfetiva}`;
      }
    }
  }

  return {
    tonalidadeSelecionada: tonicaBase,
    tonalidadeEfetiva: tonicaEfetiva,
    preferencia,
    observacao,
    armadura,
    escalaNotas: notasEscala
  };
}

/**
 * Aplica alteração cromática (# ou b) a uma nota da escala (ex.: b7 em C -> Bb).
 */
export function alterarNotaCromaticamente(notaInfo, alteracao, preferencia) {
  if (!alteracao) {
    return notaInfo.nota;
  }
  const delta = alteracao === '#' ? 1 : -1;
  const semitomAlterado = (notaInfo.semitom + delta + 12) % 12;

  if (alteracao === 'b') {
    if (notaInfo.nota.endsWith('#')) {
      return notaInfo.nota.slice(0, -1);
    }
    if (!notaInfo.nota.includes('b')) {
      return `${notaInfo.nota}b`;
    }
    return ESCALA_CROMATICA_BEMOIS[semitomAlterado];
  }

  if (alteracao === '#') {
    if (notaInfo.nota.endsWith('b')) {
      return notaInfo.nota.slice(0, -1);
    }
    if (!notaInfo.nota.includes('#')) {
      return `${notaInfo.nota}#`;
    }
    return ESCALA_CROMATICA_SUSTENIDOS[semitomAlterado];
  }

  const lista = preferencia === 'bemois' ? ESCALA_CROMATICA_BEMOIS : ESCALA_CROMATICA_SUSTENIDOS;
  return lista[semitomAlterado];
}

export function obterEstruturaDiatonicaDoGrau(grau) {
  const idx = ((Math.max(1, Number(grau) || 1) - 1) % 7 + 7) % 7;
  return ESTRUTURA_GRAUS_MAIOR[idx];
}

/**
 * Calcula tríade e extensões diatônicas disponíveis para o inspetor harmônico.
 */
function calcularDetalhesHarmonicos(escalaNotas, indiceGrau) {
  const fundamental = escalaNotas[indiceGrau];
  const terca = escalaNotas[(indiceGrau + 2) % 7];
  const quinta = escalaNotas[(indiceGrau + 4) % 7];
  const setima = escalaNotas[(indiceGrau + 6) % 7];
  const nona = escalaNotas[(indiceGrau + 1) % 7];
  const decimaPrimeira = escalaNotas[(indiceGrau + 3) % 7];
  const decimaTerceira = escalaNotas[(indiceGrau + 5) % 7];

  const distSemitons = (alvo) => (alvo.semitom - fundamental.semitom + 12) % 12;

  const intervalo7 = distSemitons(setima) === 11 ? '7M' : '7';
  const intervalo9 = distSemitons(nona) === 1 ? 'b9' : '9';
  const intervalo11 = distSemitons(decimaPrimeira) === 6 ? '#11' : '11';
  const intervalo13 = distSemitons(decimaTerceira) === 8 ? 'b13' : '13';

  return {
    triade: [fundamental.nota, terca.nota, quinta.nota],
    extensoes: {
      '7a': { intervalo: intervalo7, nota: setima.nota },
      '9a': { intervalo: intervalo9, nota: nona.nota },
      '11a': { intervalo: intervalo11, nota: decimaPrimeira.nota },
      '13a': { intervalo: intervalo13, nota: decimaTerceira.nota }
    }
  };
}

/**
 * Calcula notas da tríade conforme a qualidade solicitada no token (maior, menor, diminuto, etc.).
 */
function calcularTriadePorQualidade(fundamental, semitomFundamental, qualidade, preferencia) {
  const lista = preferencia === 'bemois' ? ESCALA_CROMATICA_BEMOIS : ESCALA_CROMATICA_SUSTENIDOS;
  const notaEm = (offset) => lista[(semitomFundamental + offset) % 12];

  if (qualidade === 'menor') {
    return [fundamental, notaEm(3), notaEm(7)];
  }
  if (qualidade === 'diminuto' || qualidade === 'meio-diminuto') {
    return [fundamental, notaEm(3), notaEm(6)];
  }
  if (qualidade === 'aumentado') {
    return [fundamental, notaEm(4), notaEm(8)];
  }
  // maior
  return [fundamental, notaEm(4), notaEm(7)];
}

export function aplicarExtensaoAoAcorde(acordeBase, qualidade, detalhes, extensao = 'triade') {
  if (!extensao || extensao === 'triade') {
    return acordeBase;
  }

  const { extensoes } = detalhes;
  const fundamental = detalhes.triade[0];

  if (qualidade === 'diminuto' || qualidade === 'meio-diminuto') {
    const base = `${fundamental}m7(b5)`;
    if (extensao === '7a') return base;
    if (extensao === '9a') return `${fundamental}m7(b5,${extensoes['9a'].intervalo})`;
    if (extensao === '11a') return `${fundamental}m7(b5,${extensoes['11a'].intervalo})`;
    if (extensao === '13a') return `${fundamental}m7(b5,${extensoes['13a'].intervalo})`;
  }

  const base7 = `${acordeBase}${extensoes['7a'].intervalo}`;
  if (extensao === '7a') return base7;
  if (extensao === '9a') return `${base7}(${extensoes['9a'].intervalo})`;
  if (extensao === '11a') return `${base7}(${extensoes['9a'].intervalo},${extensoes['11a'].intervalo})`;
  if (extensao === '13a') return `${base7}(${extensoes['9a'].intervalo},${extensoes['11a'].intervalo},${extensoes['13a'].intervalo})`;
  return acordeBase;
}

/**
 * Converte um token já analisado (ex.: 3, 3m, 37, 3m7, 1/3) para o acorde no contexto tonal.
 * Regra explícita:
 * - Apenas número (ex.: 3) => tríade com terça maior (E em Dó maior)
 * - Com "m" (ex.: 3m) => tríade menor (Em em Dó maior)
 * - Com extensão (ex.: 37) => extensão em sobrescrito (E⁷ em Dó maior)
 */
export function harmonizarToken(
  tokenAnalisado,
  contextoTonal,
  oitavaAudio = OITAVA_PADRAO,
  oitavasNotas = []
) {
  const indice = (tokenAnalisado.grau - 1) % 7;
  const estrutura = ESTRUTURA_GRAUS_MAIOR[indice];
  const notaInfo = contextoTonal.escalaNotas[indice];
  const oitavaEfetiva = normalizarOitava(oitavaAudio);
  const deltasNotas = normalizarListaOitavasNotas(oitavasNotas);

  const fundamental = tokenAnalisado.alteracaoGrau
    ? alterarNotaCromaticamente(notaInfo, tokenAnalisado.alteracaoGrau, contextoTonal.preferencia)
    : notaInfo.nota;

  const semitomFundamental = tokenAnalisado.alteracaoGrau
    ? (notaInfo.semitom + (tokenAnalisado.alteracaoGrau === '#' ? 1 : -1) + 12) % 12
    : notaInfo.semitom;

  const acordeSemExtensao = `${fundamental}${tokenAnalisado.sufixoQualidade}`;
  const extSobrescrito = textoParaSobrescritoUnicode(tokenAnalisado.extensao);

  // Baixo invertido (ex.: 1/3 -> C/E ou 1/G -> C/G)
  let baixoResolvido = '';
  let baixoSemitom = null;
  if (tokenAnalisado.baixo) {
    if (tokenAnalisado.baixo.tipo === 'grau') {
      const idxBaixo = (tokenAnalisado.baixo.grau - 1) % 7;
      const notaBaixoInfo = contextoTonal.escalaNotas[idxBaixo];
      baixoResolvido = tokenAnalisado.baixo.alteracao
        ? alterarNotaCromaticamente(notaBaixoInfo, tokenAnalisado.baixo.alteracao, contextoTonal.preferencia)
        : notaBaixoInfo.nota;
      const deltaBaixo = tokenAnalisado.baixo.alteracao
        ? (tokenAnalisado.baixo.alteracao === '#' ? 1 : -1)
        : 0;
      baixoSemitom = (notaBaixoInfo.semitom + deltaBaixo + 12) % 12;
    } else {
      baixoResolvido = tokenAnalisado.baixo.nota;
      if (baixoResolvido in SEMITONS_NOTA_ENTRADA) {
        baixoSemitom = SEMITONS_NOTA_ENTRADA[baixoResolvido];
      }
    }
  }

  const sufixoBaixo = baixoResolvido ? `/${baixoResolvido}` : '';
  const acordeTextoComSobrescrito = `${acordeSemExtensao}${extSobrescrito}${sufixoBaixo}`;
  const acordeTextoSimples = `${acordeSemExtensao}${tokenAnalisado.extensao}${sufixoBaixo}`;

  const detalhesDiatonicos = calcularDetalhesHarmonicos(contextoTonal.escalaNotas, indice);
  const triadeEfetiva = calcularTriadePorQualidade(
    fundamental,
    semitomFundamental,
    tokenAnalisado.qualidade,
    contextoTonal.preferencia
  );

  const notasDetalhadas = calcularNotasDetalhadasDoAcorde({
    semitomFundamental,
    qualidade: tokenAnalisado.qualidade,
    extensao: tokenAnalisado.extensao,
    baixoSemitom,
    baixoNome: baixoResolvido,
    oitava: oitavaEfetiva,
    oitavasNotas: deltasNotas,
    preferencia: contextoTonal.preferencia,
    triadeReferencia: triadeEfetiva
  });

  const frequencias = [...new Set(notasDetalhadas.map((n) => n.midi))]
    .sort((a, b) => a - b)
    .map((m) => midiParaHz(m));

  return {
    token: tokenAnalisado.bruto,
    grau: tokenAnalisado.grau,
    grauBase: estrutura.grauBase,
    oitava: tokenAnalisado.grau > 7 ? 2 : 1,
    oitavaAudio: oitavaEfetiva,
    oitavasNotas: notasDetalhadas.map((n) => n.deltaOitava),
    notasDetalhadas,
    romano: estrutura.romano,
    funcao: estrutura.funcao,
    fundamental,
    semitomFundamental,
    sufixoQualidade: tokenAnalisado.sufixoQualidade,
    qualidade: tokenAnalisado.qualidade,
    extensao: tokenAnalisado.extensao,
    extensaoSobrescrito: extSobrescrito,
    baixo: baixoResolvido,
    baixoSemitom,
    acordeBase: acordeSemExtensao,
    acorde: acordeTextoComSobrescrito,
    acordeSimples: acordeTextoSimples,
    frequencias,
    ehDiatonicoNatural:
      !tokenAnalisado.alteracaoGrau &&
      tokenAnalisado.qualidade === estrutura.qualidade,
    detalhes: {
      ...detalhesDiatonicos,
      triade: triadeEfetiva
    }
  };
}

/**
 * Gera o campo harmônico diatônico padrão (graus 1..7) com os tokens equivalentes
 * na nova notação (1, 2m, 3m, 4, 5, 6m, 7°).
 */
export function gerarCampoHarmonicoCompleto(tonalidadeSelecionada, preferenciaAcidentes = 'automatico') {
  const contexto = resolverContextoTonal(tonalidadeSelecionada, preferenciaAcidentes);
  const graus = ESTRUTURA_GRAUS_MAIOR.map((item, idx) => {
    const nota = contexto.escalaNotas[idx].nota;
    const semitom = contexto.escalaNotas[idx].semitom;
    return {
      grau: item.grauBase,
      tokenDiatonico: item.tokenDiatonico,
      romano: item.romano,
      funcao: item.funcao,
      qualidade: item.qualidade,
      semitom,
      acorde: `${nota}${item.sufixo}`
    };
  });
  return { contexto, graus };
}

/**
 * Converte linhas de tokens analisados preservando exatamente as quebras de linha.
 */
function formatarAcordeComRitornelo(textoAcorde, rit) {
  if (!rit || (!rit.inicio && !rit.fim)) return textoAcorde;
  const pref = rit.inicio ? '||: ' : '';
  const sufRep = rit.fim && rit.repeticoes > 2 ? ` (${rit.repeticoes}×)` : '';
  const suf = rit.fim ? ` :||${sufRep}` : '';
  return `${pref}${textoAcorde}${suf}`;
}

export function converterLinhasTokens(
  linhasAnalisadas,
  tonalidadeSelecionada,
  preferenciaAcidentes = 'automatico',
  oitavasPorIndice = [],
  oitavasNotasPorIndice = [],
  ritornelosPorIndice = []
) {
  const contexto = resolverContextoTonal(tonalidadeSelecionada, preferenciaAcidentes);
  const acordesPlanos = [];
  const listaOitavas = Array.isArray(oitavasPorIndice) ? oitavasPorIndice : [];
  const listaOitavasNotas = Array.isArray(oitavasNotasPorIndice) ? oitavasNotasPorIndice : [];
  const listaRitornelos = Array.isArray(ritornelosPorIndice) ? ritornelosPorIndice : [];
  let indiceGlobal = 0;

  const linhasConvertidas = linhasAnalisadas.map((linha) => {
    const acordesLinha = linha.tokensValidos.map((tok) => {
      const oitavaAcorde = normalizarOitava(listaOitavas[indiceGlobal]);
      const notasAcordeOitavas = listaOitavasNotas[indiceGlobal] || [];
      const ritBruto = listaRitornelos[indiceGlobal];
      const repNum = Number(ritBruto && ritBruto.repeticoes);
      const ritornelo = {
        inicio: Boolean(ritBruto && ritBruto.inicio),
        fim: Boolean(ritBruto && ritBruto.fim),
        repeticoes: Number.isFinite(repNum) ? Math.max(2, Math.min(8, Math.round(repNum))) : 2
      };
      const item = harmonizarToken(tok, contexto, oitavaAcorde, notasAcordeOitavas);
      const comLinha = { ...item, linha: linha.numeroLinha, ritornelo };
      acordesPlanos.push(comLinha);
      indiceGlobal += 1;
      return comLinha;
    });

    return {
      numeroLinha: linha.numeroLinha,
      acordes: acordesLinha,
      textoComSobrescrito: acordesLinha.map((a) => formatarAcordeComRitornelo(a.acorde, a.ritornelo)).join(' '),
      textoSemSobrescrito: acordesLinha.map((a) => formatarAcordeComRitornelo(a.acordeSimples, a.ritornelo)).join(' ')
    };
  });

  return {
    contexto,
    linhas: linhasConvertidas,
    acordes: acordesPlanos,
    textoComSobrescrito: linhasConvertidas.map((l) => l.textoComSobrescrito).join('\n'),
    textoSemSobrescrito: linhasConvertidas.map((l) => l.textoSemSobrescrito).join('\n')
  };
}

/**
 * Converte uma nota/fundamental (ex.: E, F#, Bb, G#) em { alteracao, grau } relativa ao contexto tonal.
 */
function resolverNotaParaGrauToken(letra, acidente, contextoTonal) {
  const escala = contextoTonal && Array.isArray(contextoTonal.escalaNotas)
    ? contextoTonal.escalaNotas
    : null;
  if (!escala || escala.length !== 7) return null;

  const nomeNota = `${letra}${acidente}`;
  if (!(nomeNota in SEMITONS_NOTA_ENTRADA)) return null;
  const semitomAlvo = SEMITONS_NOTA_ENTRADA[nomeNota];

  // 1. Encaixe exato com grau diatônico da escala atual (ex.: E em A maior -> grau 5)
  const idxExato = escala.findIndex((n) => n.semitom === semitomAlvo);
  if (idxExato >= 0) {
    return { alteracao: '', grau: idxExato + 1 };
  }

  // 2. Mesma letra natural com acidente alterado (ex.: F em G maior -> b7, F# em C maior -> #4, Bb em C -> b7)
  const idxMesmaLetra = escala.findIndex((n) => n.nota && n.nota.charAt(0).toUpperCase() === letra);
  if (idxMesmaLetra >= 0) {
    let diff = semitomAlvo - escala[idxMesmaLetra].semitom;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (diff === 1) return { alteracao: '#', grau: idxMesmaLetra + 1 };
    if (diff === -1) return { alteracao: 'b', grau: idxMesmaLetra + 1 };
  }

  // 3. Fallback cromático respeitando preferência de bemol ou sustenido escrita pelo usuário
  const usarBemol = acidente === 'b' || (!acidente && contextoTonal.preferencia === 'bemois');
  const deltaBusca = usarBemol ? 1 : -1;
  const semitomRef = (semitomAlvo + deltaBusca + 12) % 12;
  const idxRef = escala.findIndex((n) => n.semitom === semitomRef);
  if (idxRef >= 0) {
    return { alteracao: usarBemol ? 'b' : '#', grau: idxRef + 1 };
  }

  return null;
}

/**
 * Converte uma cifra de acorde ou nota (ex.: C, Dm, Em, F, E7, F#m7, B°, Bb, C/E)
 * em token de grau numérico no contexto tonal ativo (ex.: em A maior, E7 -> 57).
 * Retorna null quando o texto não for uma cifra reconhecida.
 */
export function converterCifraAcordeParaTokenGrau(bruto, contextoTonal) {
  if (typeof bruto !== 'string' || !contextoTonal) return null;
  const limpo = bruto.trim()
    .replace(/\u266F/g, '#')
    .replace(/\u266D/g, 'b');
  if (!limpo) return null;

  // Já é um token de grau numérico (#/b opcional + dígitos)
  if (/^(#|b)?\d/.test(limpo)) {
    return null;
  }

  // Separa eventual baixo invertido (/E, /G#, /Bb), preservando 6/9
  let corpo = limpo;
  let baixoToken = '';
  if (limpo.includes('/') && !/6\/9$/.test(limpo)) {
    const idxBarra = limpo.lastIndexOf('/');
    const parteBaixo = limpo.slice(idxBarra + 1).trim();
    const mBaixoSolfejo = parteBaixo.match(/^(D[OÓ]|R[EÉ]|MI|F[AÁ]|SOL|L[AÁ]|SI)(#|b)?$/i);
    const mBaixoLetra = parteBaixo.match(/^([A-G])(#|b)?$/i);
    let bLetra = null;
    let bAcc = '';
    if (mBaixoSolfejo) {
      bLetra = MAPA_NOTAS_SOLFEJO[mBaixoSolfejo[1].toUpperCase()];
      bAcc = mBaixoSolfejo[2] ? mBaixoSolfejo[2].toLowerCase() : '';
    } else if (mBaixoLetra) {
      bLetra = mBaixoLetra[1].toUpperCase();
      bAcc = mBaixoLetra[2] ? mBaixoLetra[2].toLowerCase() : '';
    } else {
      return null;
    }
    const bResolvido = resolverNotaParaGrauToken(bLetra, bAcc, contextoTonal);
    if (!bResolvido) return null;
    const bToken = bResolvido.alteracao === '#'
      ? `${bResolvido.grau}#`
      : `${bResolvido.alteracao}${bResolvido.grau}`;
    baixoToken = `/${bToken}`;
    corpo = limpo.slice(0, idxBarra).trim();
  }

  let letra = null;
  let acidente = '';
  let resto = '';

  const mSolfejo = corpo.match(/^(D[OÓ]|R[EÉ]|MI|F[AÁ]|SOL|L[AÁ]|SI)(#|b)?(.*)$/i);
  if (mSolfejo) {
    letra = MAPA_NOTAS_SOLFEJO[mSolfejo[1].toUpperCase()];
    acidente = mSolfejo[2] ? mSolfejo[2].toLowerCase() : '';
    resto = (mSolfejo[3] || '').trim();
  } else {
    const mLetra = corpo.match(/^([A-G])(#|b)?(.*)$/i);
    if (!mLetra) return null;
    // Evita confundir letras soltas minúsculas estranhas enquanto o usuário digita algo inválido
    const rawLetra = mLetra[1];
    const rawAcc = mLetra[2] ? mLetra[2].toLowerCase() : '';
    const rawResto = (mLetra[3] || '').trim();
    if (
      rawLetra !== rawLetra.toUpperCase() &&
      !rawAcc &&
      rawResto &&
      !/^(m|min|dim|aug|maj|sus|add|°|ø|\+|\d)/i.test(rawResto)
    ) {
      return null;
    }
    letra = rawLetra.toUpperCase();
    acidente = rawAcc;
    resto = rawResto;
  }

  const resolvido = resolverNotaParaGrauToken(letra, acidente, contextoTonal);
  if (!resolvido) return null;

  let qual = '';
  let ext = resto;

  if (ext) {
    if (/^maj7/i.test(ext)) {
      qual = '';
      ext = `7M${ext.slice(4)}`;
    } else if (/^maj9/i.test(ext)) {
      qual = '';
      ext = `7M(9)${ext.slice(4)}`;
    } else if (/^M7/.test(ext)) {
      qual = '';
      ext = `7M${ext.slice(2)}`;
    } else if (/^maj/i.test(ext)) {
      qual = '';
      ext = ext.slice(3);
    } else if (ext === 'M') {
      qual = '';
      ext = '';
    } else if (/^m7\(b5\)/i.test(ext)) {
      qual = 'ø';
      ext = ext.slice(7);
    } else if (/^m7b5/i.test(ext)) {
      qual = 'ø';
      ext = ext.slice(4);
    } else if (/^min/i.test(ext)) {
      qual = 'm';
      ext = ext.slice(3);
    } else if (/^m(?!aj)/i.test(ext)) {
      // Cuidado com "7M" vs "m": aqui estamos no início da extensão, então "m" é menor (ex.: Am, Em7, Dm7M)
      qual = 'm';
      ext = ext.slice(1);
    } else if (/^dim/i.test(ext)) {
      qual = '°';
      ext = ext.slice(3);
    } else if (ext.startsWith('°')) {
      qual = '°';
      ext = ext.slice(1);
    } else if (ext.startsWith('ø')) {
      qual = 'ø';
      ext = ext.slice(1);
    } else if (/^aug/i.test(ext)) {
      qual = '+';
      ext = ext.slice(3);
    } else if (ext.startsWith('+')) {
      qual = '+';
      ext = ext.slice(1);
    }
  }

  // Validação leve de extensão para não converter lixo (ex.: "Cxyz")
  if (ext && !/^(7M|7maj|maj7|M7|7|9|11|13|6\/9|6|4|5|2|sus4|sus2|add9|add11|add13|m7M)?(\((b5|#5|b9|#9|9|11|#11|13|b13|add9|,)+\)|b5|#5|b9|#9|#11|b13)*$/.test(ext)) {
    return null;
  }

  const grauToken = resolvido.alteracao === '#'
    ? `${resolvido.grau}#`
    : `${resolvido.alteracao}${resolvido.grau}`;
  return `${grauToken}${qual}${ext}${baixoToken}`;
}

// ============================================================================
// Analisador de 1 a 10 notas (com bemóis e acordes como dim/°) e localizador de Campos Harmônicos
// ============================================================================

const MAPA_NOTAS_SOLFEJO = {
  'DO': 'C',
  'DÓ': 'C',
  'RE': 'D',
  'RÉ': 'D',
  'MI': 'E',
  'FA': 'F',
  'FÁ': 'F',
  'SOL': 'G',
  'LA': 'A',
  'LÁ': 'A',
  'SI': 'B'
};

const SEMITONS_NOTA_ENTRADA = {
  'C': 0, 'B#': 0,
  'C#': 1, 'Db': 1,
  'D': 2,
  'D#': 3, 'Eb': 3,
  'E': 4, 'Fb': 4,
  'F': 5, 'E#': 5,
  'F#': 6, 'Gb': 6,
  'G': 7,
  'G#': 8, 'Ab': 8,
  'A': 9,
  'A#': 10, 'Bb': 10,
  'B': 11, 'Cb': 11
};

const PADROES_ACORDE = [
  { intervalos: [0, 4, 7], sufixo: '', descricao: 'maior' },
  { intervalos: [0, 3, 7], sufixo: 'm', descricao: 'menor' },
  { intervalos: [0, 3, 6], sufixo: '°', descricao: 'diminuto' },
  { intervalos: [0, 4, 8], sufixo: '+', descricao: 'aumentado' },
  { intervalos: [0, 5, 7], sufixo: 'sus4', descricao: 'suspenso (4ª)' },
  { intervalos: [0, 2, 7], sufixo: 'sus2', descricao: 'suspenso (2ª)' },
  { intervalos: [0, 4, 7, 11], sufixo: '7M', descricao: 'maior com 7ª maior' },
  { intervalos: [0, 4, 7, 10], sufixo: '7', descricao: 'dominante (7ª menor)' },
  { intervalos: [0, 3, 7, 10], sufixo: 'm7', descricao: 'menor com 7ª' },
  { intervalos: [0, 3, 7, 11], sufixo: 'm7M', descricao: 'menor com 7ª maior' },
  { intervalos: [0, 3, 6, 10], sufixo: 'm7(b5)', descricao: 'meio-diminuto' },
  { intervalos: [0, 3, 6, 9], sufixo: '°7', descricao: 'diminuto com 7ª' },
  { intervalos: [0, 4, 7, 9], sufixo: '6', descricao: 'maior com 6ª' },
  { intervalos: [0, 3, 7, 9], sufixo: 'm6', descricao: 'menor com 6ª' },
  { intervalos: [0, 2, 4, 7], sufixo: 'add9', descricao: 'maior com 9ª adicionada' },
  { intervalos: [0, 2, 3, 7], sufixo: 'm(add9)', descricao: 'menor com 9ª adicionada' },
  { intervalos: [0, 5, 7, 10], sufixo: '7sus4', descricao: 'dominante sus4' },
  { intervalos: [0, 2, 4, 7, 11], sufixo: '7M(9)', descricao: 'maior com 7M e 9ª' },
  { intervalos: [0, 2, 4, 7, 10], sufixo: '7(9)', descricao: 'dominante com 9ª' },
  { intervalos: [0, 2, 3, 7, 10], sufixo: 'm7(9)', descricao: 'menor com 7ª e 9ª' },
  { intervalos: [0, 2, 4, 7, 9], sufixo: '6/9', descricao: 'maior com 6ª e 9ª' },
  { intervalos: [0, 4, 5, 7, 10], sufixo: '7(11)', descricao: 'dominante com 11ª' },
  { intervalos: [0, 4, 7, 9, 10], sufixo: '7(13)', descricao: 'dominante com 13ª' },
  { intervalos: [0, 3, 5, 7, 10], sufixo: 'm7(11)', descricao: 'menor com 7ª e 11ª' },
  { intervalos: [0, 4, 6, 7, 11], sufixo: '7M(#11)', descricao: 'maior com 7M e #11' },
  { intervalos: [0, 1, 4, 7, 10], sufixo: '7(b9)', descricao: 'dominante com b9' },
  { intervalos: [0, 4, 7, 8, 10], sufixo: '7(b13)', descricao: 'dominante com b13' }
];

const SUFIXOS_ACORDE_ENTRADA = {
  'dim': { intervalos: [0, 3, 6], sufixo: '°', descricao: 'diminuto', prefBemol: true },
  '°': { intervalos: [0, 3, 6], sufixo: '°', descricao: 'diminuto', prefBemol: true },
  'dim7': { intervalos: [0, 3, 6, 9], sufixo: '°7', descricao: 'diminuto com 7ª', prefBemol: true },
  '°7': { intervalos: [0, 3, 6, 9], sufixo: '°7', descricao: 'diminuto com 7ª', prefBemol: true },
  'm7(b5)': { intervalos: [0, 3, 6, 10], sufixo: 'm7(b5)', descricao: 'meio-diminuto', prefBemol: true },
  'm7b5': { intervalos: [0, 3, 6, 10], sufixo: 'm7(b5)', descricao: 'meio-diminuto', prefBemol: true },
  'ø': { intervalos: [0, 3, 6, 10], sufixo: 'm7(b5)', descricao: 'meio-diminuto', prefBemol: true },
  'm': { intervalos: [0, 3, 7], sufixo: 'm', descricao: 'menor', prefBemol: false },
  'min': { intervalos: [0, 3, 7], sufixo: 'm', descricao: 'menor', prefBemol: false },
  'm7': { intervalos: [0, 3, 7, 10], sufixo: 'm7', descricao: 'menor com 7ª', prefBemol: false },
  'm6': { intervalos: [0, 3, 7, 9], sufixo: 'm6', descricao: 'menor com 6ª', prefBemol: false },
  'm7m': { intervalos: [0, 3, 7, 11], sufixo: 'm7M', descricao: 'menor com 7ª maior', prefBemol: false },
  'mmaj7': { intervalos: [0, 3, 7, 11], sufixo: 'm7M', descricao: 'menor com 7ª maior', prefBemol: false },
  'm9': { intervalos: [0, 3, 7, 10, 2], sufixo: 'm7(9)', descricao: 'menor com 7ª e 9ª', prefBemol: false },
  'm7(9)': { intervalos: [0, 3, 7, 10, 2], sufixo: 'm7(9)', descricao: 'menor com 7ª e 9ª', prefBemol: false },
  'm(add9)': { intervalos: [0, 3, 7, 2], sufixo: 'm(add9)', descricao: 'menor com 9ª adicionada', prefBemol: false },
  'madd9': { intervalos: [0, 3, 7, 2], sufixo: 'm(add9)', descricao: 'menor com 9ª adicionada', prefBemol: false },
  'maj': { intervalos: [0, 4, 7], sufixo: '', descricao: 'maior', prefBemol: false },
  '7': { intervalos: [0, 4, 7, 10], sufixo: '7', descricao: 'dominante (7ª menor)', prefBemol: false },
  '7m_maj': { intervalos: [0, 4, 7, 11], sufixo: '7M', descricao: 'maior com 7ª maior', prefBemol: false },
  'maj7': { intervalos: [0, 4, 7, 11], sufixo: '7M', descricao: 'maior com 7ª maior', prefBemol: false },
  '6': { intervalos: [0, 4, 7, 9], sufixo: '6', descricao: 'maior com 6ª', prefBemol: false },
  '6/9': { intervalos: [0, 4, 7, 9, 2], sufixo: '6/9', descricao: 'maior com 6ª e 9ª', prefBemol: false },
  '9': { intervalos: [0, 4, 7, 10, 2], sufixo: '7(9)', descricao: 'dominante com 9ª', prefBemol: false },
  '7(9)': { intervalos: [0, 4, 7, 10, 2], sufixo: '7(9)', descricao: 'dominante com 9ª', prefBemol: false },
  '7m(9)_maj': { intervalos: [0, 4, 7, 11, 2], sufixo: '7M(9)', descricao: 'maior com 7M e 9ª', prefBemol: false },
  'maj9': { intervalos: [0, 4, 7, 11, 2], sufixo: '7M(9)', descricao: 'maior com 7M e 9ª', prefBemol: false },
  'add9': { intervalos: [0, 4, 7, 2], sufixo: 'add9', descricao: 'maior com 9ª adicionada', prefBemol: false },
  'sus4': { intervalos: [0, 5, 7], sufixo: 'sus4', descricao: 'suspenso (4ª)', prefBemol: false },
  'sus2': { intervalos: [0, 2, 7], sufixo: 'sus2', descricao: 'suspenso (2ª)', prefBemol: false },
  '7sus4': { intervalos: [0, 5, 7, 10], sufixo: '7sus4', descricao: 'dominante sus4', prefBemol: false },
  '+': { intervalos: [0, 4, 8], sufixo: '+', descricao: 'aumentado', prefBemol: false },
  'aug': { intervalos: [0, 4, 8], sufixo: '+', descricao: 'aumentado', prefBemol: false },
  '5': { intervalos: [0, 7], sufixo: '5', descricao: 'power chord', prefBemol: false }
};

function buscarSufixoAcorde(restoBruto) {
  if (!restoBruto) return null;
  if (restoBruto === 'M') {
    return { intervalos: [0, 4, 7], sufixo: '', descricao: 'maior', prefBemol: false };
  }
  if (restoBruto === '7M' || restoBruto === 'M7') {
    return SUFIXOS_ACORDE_ENTRADA['7m_maj'];
  }
  if (restoBruto === '7M(9)') {
    return SUFIXOS_ACORDE_ENTRADA['7m(9)_maj'];
  }
  const lower = restoBruto.toLowerCase();
  if (lower === '7m') {
    return SUFIXOS_ACORDE_ENTRADA.m7;
  }
  return SUFIXOS_ACORDE_ENTRADA[lower] || null;
}

function normalizarTokenNotaOuAcorde(bruto) {
  if (typeof bruto !== 'string') return null;
  const limpo = bruto.trim()
    .replace(/\u266F/g, '#')
    .replace(/\u266D/g, 'b');
  if (!limpo) return null;

  let letra = null;
  let acidente = '';
  let resto = '';

  const matchSolfejo = limpo.match(/^(D[OÓ]|R[EÉ]|MI|F[AÁ]|SOL|L[AÁ]|SI)(#|b)?(.*)$/i);
  if (matchSolfejo) {
    letra = MAPA_NOTAS_SOLFEJO[matchSolfejo[1].toUpperCase()];
    acidente = matchSolfejo[2] ? matchSolfejo[2].toLowerCase() : '';
    resto = matchSolfejo[3] || '';
  } else {
    const matchLetra = limpo.match(/^([A-G])(#|b)?(.*)$/i);
    if (!matchLetra) return null;
    letra = matchLetra[1].toUpperCase();
    acidente = matchLetra[2] ? matchLetra[2].toLowerCase() : '';
    resto = matchLetra[3] || '';
  }

  const notaBase = `${letra}${acidente}`;
  if (!(notaBase in SEMITONS_NOTA_ENTRADA)) return null;
  const semitomBase = SEMITONS_NOTA_ENTRADA[notaBase];

  // Sem sufixo: nota individual (ex.: C, Bb, Eb, F#, Sib)
  if (!resto) {
    return {
      tipo: 'nota',
      bruto: limpo,
      nota: notaBase,
      semitom: semitomBase,
      notas: [{ nota: notaBase, semitom: semitomBase }]
    };
  }

  // Com sufixo de acorde (ex.: Bdim, B°, Bbdim, Am, G7, Bm7b5)
  const padrao = buscarSufixoAcorde(resto);
  if (!padrao) return null;

  const usarBemois =
    acidente === 'b' ||
    (!acidente && (padrao.prefBemol || notaBase === 'F'));
  const listaCromatica = usarBemois ? ESCALA_CROMATICA_BEMOIS : ESCALA_CROMATICA_SUSTENIDOS;

  const notasExpandidas = padrao.intervalos.map((offset, idx) => {
    const s = (semitomBase + offset) % 12;
    return {
      nota: idx === 0 ? notaBase : listaCromatica[s],
      semitom: s
    };
  });

  return {
    tipo: 'acorde',
    bruto: limpo,
    cifra: `${notaBase}${padrao.sufixo}`,
    fundamental: notaBase,
    semitomFundamental: semitomBase,
    sufixo: padrao.sufixo,
    descricao: padrao.descricao,
    notas: notasExpandidas
  };
}

/**
 * Analisa texto contendo de 1 a 10 notas (ou acordes como Bdim, B°, Bb, Eb).
 */
export function analisarNotasEntrada(textoNotas) {
  if (typeof textoNotas !== 'string' || !textoNotas.trim()) {
    return {
      valido: false,
      notas: [],
      itensEntrada: [],
      semitonsUnicos: [],
      invalidos: [],
      motivoErro: 'Digite de 1 a 10 notas ou um acorde (ex.: C E G, Bb, Bdim).'
    };
  }

  const partesBrutas = textoNotas.trim().split(/[\s,;]+/).filter(Boolean);
  const partes = [];
  partesBrutas.forEach((p) => {
    const pNorm = p.replace(/\u266F/g, '#').replace(/\u266D/g, 'b');
    if (
      partes.length > 0 &&
      /^(dim|dim7|°|°7)$/i.test(pNorm) &&
      /^(D[OÓ]|R[EÉ]|MI|F[AÁ]|SOL|L[AÁ]|SI|[A-G])(#|b)?$/i.test(partes[partes.length - 1])
    ) {
      partes[partes.length - 1] = `${partes[partes.length - 1]}${pNorm}`;
    } else {
      partes.push(p);
    }
  });

  const itensEntrada = [];
  const notas = [];
  const invalidos = [];

  partes.forEach((p) => {
    const parsed = normalizarTokenNotaOuAcorde(p);
    if (parsed) {
      itensEntrada.push(parsed);
      parsed.notas.forEach((n) => notas.push(n));
    } else {
      invalidos.push(p);
    }
  });

  if (invalidos.length > 0) {
    return {
      valido: false,
      notas,
      itensEntrada,
      semitonsUnicos: [...new Set(notas.map((n) => n.semitom))],
      invalidos,
      motivoErro: `Entradas inválidas: ${invalidos.join(', ')}. Use notas (C, Bb, F#...) ou acordes como Bdim, Am, G7.`
    };
  }

  const semitonsUnicos = [...new Set(notas.map((n) => n.semitom))];

  if (itensEntrada.length < 1 || itensEntrada.length > 10) {
    return {
      valido: false,
      notas,
      itensEntrada,
      semitonsUnicos,
      invalidos: [],
      motivoErro: `Você informou ${itensEntrada.length} itens. Digite de 1 a 10 notas ou acordes.`
    };
  }

  return {
    valido: true,
    notas,
    itensEntrada,
    semitonsUnicos,
    invalidos: [],
    motivoErro: ''
  };
}

/**
 * Tenta identificar o acorde formado pelas notas informadas.
 */
export function identificarAcordePorNotas(notas) {
  const mapaUnicos = [];
  const vistos = new Set();
  notas.forEach((n) => {
    if (!vistos.has(n.semitom)) {
      vistos.add(n.semitom);
      mapaUnicos.push(n);
    }
  });

  if (mapaUnicos.length < 3) {
    return [];
  }

  const candidatos = [];
  mapaUnicos.forEach((candidatoRoot, idxRoot) => {
    const intervalos = mapaUnicos
      .map((n) => (n.semitom - candidatoRoot.semitom + 12) % 12)
      .sort((a, b) => a - b);

    const chave = intervalos.join(',');
    PADROES_ACORDE.forEach((padrao) => {
      if (padrao.intervalos.join(',') === chave) {
        candidatos.push({
          cifra: `${candidatoRoot.nota}${padrao.sufixo}`,
          fundamental: candidatoRoot.nota,
          semitomFundamental: candidatoRoot.semitom,
          sufixo: padrao.sufixo,
          descricao: padrao.descricao,
          primeiraNotaComoTonica: idxRoot === 0
        });
      }
    });
  });

  return candidatos;
}

/**
 * Encontra todos os campos harmônicos maiores (entre os 12 do Círculo das Quintas)
 * em que de 1 a 10 notas (ou acordes como Bdim) se encaixam, retornando todos os 7 acordes.
 */
export function encontrarCamposHarmonicosPorNotas(notas, acordesExplicitos = []) {
  const semitonsAlvo = [...new Set(notas.map((n) => n.semitom))];
  const setAlvo = new Set(semitonsAlvo);
  const temBemolNaEntrada = notas.some((n) => n.nota.includes('b'));
  const temSustenidoNaEntrada = notas.some((n) => n.nota.includes('#'));

  // As 12 tonalidades únicas do Círculo das Quintas
  const chavesCirculo = [
    'C',
    'G',
    'D',
    'A',
    'E',
    'B',
    temBemolNaEntrada && !temSustenidoNaEntrada ? 'Gb' : 'F#',
    temSustenidoNaEntrada && !temBemolNaEntrada ? 'C#' : 'Db',
    'Ab',
    'Eb',
    'Bb',
    'F'
  ];

  const acordesIdentificados = acordesExplicitos.length > 0
    ? acordesExplicitos
    : identificarAcordePorNotas(notas);
  const semitonsIdentificados = new Set(acordesIdentificados.map((c) => c.semitomFundamental));
  const primeiraNotaSemitom = notas[0] ? notas[0].semitom : null;

  const camposCompativeis = [];

  chavesCirculo.forEach((chave) => {
    const campo = gerarCampoHarmonicoCompleto(chave, 'automatico');
    const escalaSemitons = campo.contexto.escalaNotas.map((n) => n.semitom);
    const setEscala = new Set(escalaSemitons);

    const encaixa = semitonsAlvo.every((s) => setEscala.has(s));
    if (!encaixa) return;

    const grausComEncaixe = campo.graus.map((g, idx) => {
      const sRoot = escalaSemitons[idx];
      const sTerca = escalaSemitons[(idx + 2) % 7];
      const sQuinta = escalaSemitons[(idx + 4) % 7];
      const sSetima = escalaSemitons[(idx + 6) % 7];
      const triadeSemitons = [sRoot, sTerca, sQuinta];
      const tetradeSemitons = [sRoot, sTerca, sQuinta, sSetima];

      const funcoesNaTriade = [];
      if (setAlvo.has(sRoot)) funcoesNaTriade.push(1);
      if (setAlvo.has(sTerca)) funcoesNaTriade.push(3);
      if (setAlvo.has(sQuinta)) funcoesNaTriade.push(5);

      let encaixeDireto = false;
      let sobrescritoFuncao = '';

      if (semitonsAlvo.length === 1) {
        encaixeDireto = funcoesNaTriade.length > 0;
        if (encaixeDireto) {
          sobrescritoFuncao = funcoesNaTriade.join('');
        }
      } else if (semitonsAlvo.length === 2) {
        encaixeDireto = semitonsAlvo.every((s) => triadeSemitons.includes(s));
        if (encaixeDireto) {
          sobrescritoFuncao = funcoesNaTriade.join('·');
        }
      } else {
        const triadePresente = triadeSemitons.every((s) => setAlvo.has(s));
        encaixeDireto = triadePresente && (
          semitonsIdentificados.size === 0 || semitonsIdentificados.has(sRoot)
        );
      }

      const contemNaTetrade =
        semitonsAlvo.length >= 2 &&
        semitonsAlvo.length <= 4 &&
        semitonsAlvo.every((s) => tetradeSemitons.includes(s));

      return {
        ...g,
        semitom: sRoot,
        funcoesNaTriade,
        sobrescritoFuncao,
        encaixeDireto,
        contemNaTetrade,
        ehPrimeiraNota: sRoot === primeiraNotaSemitom
      };
    });

    let encaixes = grausComEncaixe.filter((g) => g.encaixeDireto);
    if (encaixes.length === 0) {
      encaixes = grausComEncaixe.filter((g) => g.contemNaTetrade);
    }

    if (semitonsAlvo.length === 1) {
      encaixes.sort((a, b) => a.grau - b.grau);
    } else {
      encaixes.sort((a, b) => Number(b.ehPrimeiraNota) - Number(a.ehPrimeiraNota));
    }

    const enarmoniaExtra = chave === 'F#'
      ? 'Gb'
      : chave === 'Gb'
        ? 'F#'
        : chave === 'Db'
          ? 'C#'
          : chave === 'C#'
            ? 'Db'
            : (chave === 'B' && temBemolNaEntrada)
              ? 'Cb'
              : null;

    camposCompativeis.push({
      tonalidade: campo.contexto.tonalidadeEfetiva,
      enarmoniaExtra,
      armadura: campo.contexto.armadura,
      escalaNotas: campo.contexto.escalaNotas.map((n) => n.nota),
      graus: grausComEncaixe,
      encaixes
    });
  });

  return {
    acordesIdentificados,
    campos: camposCompativeis
  };
}

// ============================================================================
// Cálculo de notas MIDI e frequências (Hz) para síntese de tríades e acordes completos
// ============================================================================

function midiParaHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function obterRootMidiAudivel(semitom) {
  const s = ((semitom % 12) + 12) % 12;
  // Mantém a fundamental entre A3 (220 Hz) e G#4 (415.3 Hz) para boa audição em smartphones
  return s >= 9 ? 57 + (s - 9) : 60 + s;
}

function rotularPapelIntervalo(offset, qualidade, ext) {
  if (offset === 0) return '1ª';
  if (offset === 2) return '2ª';
  if (offset === 3 || offset === 4) return '3ª';
  if (offset === 5) return '4ª';
  if (offset === 6) return /#11/.test(ext) ? '#11' : '5ª';
  if (offset === 7 || offset === 8) return '5ª';
  if (offset === 9) return qualidade === 'diminuto' ? '7ª' : '6ª';
  if (offset === 10 || offset === 11) return '7ª';
  if (offset === 13 || offset === 14 || offset === 15) return '9ª';
  if (offset === 17 || offset === 18) return '11ª';
  if (offset === 20 || offset === 21) return '13ª';
  return `${offset}st`;
}

/**
 * Calcula cada nota do acorde (nome, função intervalar, MIDI e frequência)
 * permitindo ajustar individualmente a oitava de cada nota.
 */
export function calcularNotasDetalhadasDoAcorde({
  semitomFundamental,
  qualidade = 'maior',
  extensao = '',
  baixoSemitom = null,
  baixoNome = '',
  oitava = null,
  oitavasNotas = [],
  preferencia = 'automatico',
  triadeReferencia = null
}) {
  const semitomNorm = ((semitomFundamental % 12) + 12) % 12;
  const oitavaNum = Number(oitava);
  const rootMidi = Number.isInteger(oitavaNum) && OITAVAS_DISPONIVEIS.includes(oitavaNum)
    ? (oitavaNum + 1) * 12 + semitomNorm
    : obterRootMidiAudivel(semitomNorm);
  const ext = typeof extensao === 'string' ? extensao.trim() : '';

  const intervalos = new Set([0]);

  if (qualidade === 'menor') {
    intervalos.add(3);
    intervalos.add(7);
  } else if (qualidade === 'diminuto') {
    intervalos.add(3);
    intervalos.add(6);
  } else if (qualidade === 'meio-diminuto') {
    intervalos.add(3);
    intervalos.add(6);
    intervalos.add(10);
  } else if (qualidade === 'aumentado') {
    intervalos.add(4);
    intervalos.add(8);
  } else {
    intervalos.add(4);
    intervalos.add(7);
  }

  if (ext) {
    // Power chord (5)
    if (/^5(?:\(|$)/.test(ext)) {
      intervalos.delete(3);
      intervalos.delete(4);
      intervalos.add(7);
    }

    // Acordes suspensos (sus4 / 4 / sus2 / 2)
    if (/^(sus4|4)(?:\(|$|b|#)/.test(ext) || ext === '4') {
      intervalos.delete(3);
      intervalos.delete(4);
      intervalos.add(5);
    } else if (/^(sus2|2)(?:\(|$|b|#)/.test(ext) || ext === '2') {
      intervalos.delete(3);
      intervalos.delete(4);
      intervalos.add(2);
    }

    // Alterações de quinta (b5 / #5)
    if (/b5/.test(ext)) {
      intervalos.delete(7);
      intervalos.add(6);
    } else if (/#5/.test(ext)) {
      intervalos.delete(7);
      intervalos.add(8);
    }

    // Sétimas e extensões principais
    const tem7M = /^(7M|7maj|maj7|M7|m7M)/.test(ext);
    const tem7 = /^(7)(?!M|maj)/.test(ext);
    const tem9Principal = /^9(?:\(|$|b|#)/.test(ext) || ext === '9';
    const tem11Principal = /^11(?:\(|$|b|#)/.test(ext) || ext === '11';
    const tem13Principal = /^13(?:\(|$|b|#)/.test(ext) || ext === '13';

    if (tem7M) {
      intervalos.add(11);
    } else if (tem7) {
      intervalos.add(qualidade === 'diminuto' ? 9 : 10);
    }

    if (ext.startsWith('6/9')) {
      intervalos.add(9);
      intervalos.add(14);
    } else if (/^6(?:\(|$|b|#)/.test(ext) || ext === '6') {
      intervalos.add(9);
    }

    if (tem9Principal) {
      intervalos.add(qualidade === 'diminuto' ? 9 : 10);
      intervalos.add(14);
    }
    if (tem11Principal) {
      intervalos.add(qualidade === 'diminuto' ? 9 : 10);
      intervalos.add(14);
      intervalos.add(17);
    }
    if (tem13Principal) {
      intervalos.add(qualidade === 'diminuto' ? 9 : 10);
      intervalos.add(14);
      if (qualidade === 'menor') intervalos.add(17);
      intervalos.add(21);
    }

    // Extensões adicionadas ou entre parênteses
    if (/add9/.test(ext) || /(?:^|[(,])9(?=[),]|$)/.test(ext)) {
      intervalos.add(14);
    }
    if (/add11/.test(ext) || /(?:^|[(,])11(?=[),]|$)/.test(ext)) {
      intervalos.add(17);
    }
    if (/add13/.test(ext) || /(?:^|[(,])13(?=[),]|$)/.test(ext)) {
      intervalos.add(21);
    }

    if (/b9/.test(ext)) {
      intervalos.delete(14);
      intervalos.add(13);
    }
    if (/#9/.test(ext)) {
      intervalos.delete(14);
      intervalos.add(15);
    }
    if (/#11/.test(ext)) {
      intervalos.delete(17);
      intervalos.add(18);
    }
    if (/b13/.test(ext)) {
      intervalos.delete(21);
      intervalos.add(20);
    }
  }

  const listaCromatica = preferencia === 'bemois' ? ESCALA_CROMATICA_BEMOIS : ESCALA_CROMATICA_SUSTENIDOS;
  const baseNotas = [];

  if (baixoSemitom !== null && baixoSemitom !== undefined) {
    const baixoNorm = ((baixoSemitom % 12) + 12) % 12;
    const delta = (baixoNorm - semitomNorm + 12) % 12;
    if (delta !== 0) {
      baseNotas.push({
        midiBase: rootMidi - 12 + delta,
        nota: baixoNome || listaCromatica[baixoNorm],
        papel: 'Baixo'
      });
    }
  }

  const offsetsOrdenados = [...intervalos].sort((a, b) => a - b);
  offsetsOrdenados.forEach((offset) => {
    const semitomNota = (semitomNorm + offset) % 12;
    let nomeNota = listaCromatica[semitomNota];
    if (Array.isArray(triadeReferencia)) {
      if (offset === 0 && triadeReferencia[0]) nomeNota = triadeReferencia[0];
      else if ((offset === 3 || offset === 4) && triadeReferencia[1]) nomeNota = triadeReferencia[1];
      else if ((offset === 6 || offset === 7 || offset === 8) && !/#11/.test(ext) && triadeReferencia[2]) {
        nomeNota = triadeReferencia[2];
      }
    }
    baseNotas.push({
      midiBase: rootMidi + offset,
      nota: nomeNota,
      papel: rotularPapelIntervalo(offset, qualidade, ext)
    });
  });

  const deltas = normalizarListaOitavasNotas(oitavasNotas);
  return baseNotas.map((item, idx) => {
    const deltaOitava = normalizarDeltaOitavaNota(deltas[idx]);
    const midi = Math.max(24, Math.min(108, item.midiBase + deltaOitava * 12));
    const oitavaNota = Math.floor(midi / 12) - 1;
    return {
      indice: idx,
      nota: item.nota,
      papel: item.papel,
      midiBase: item.midiBase,
      midi,
      deltaOitava,
      oitava: oitavaNota,
      frequencia: midiParaHz(midi)
    };
  });
}

/**
 * Calcula todas as notas MIDI de um acorde:
 * - Acorde simples: tríade fundamental (1 - 3 - 5)
 * - Com sétima, extensões, suspensões, diminuto, meio-diminuto ou baixo invertido: acorde completo.
 */
export function calcularMidisDoAcorde(config) {
  const notas = calcularNotasDetalhadasDoAcorde(config);
  return [...new Set(notas.map((n) => n.midi))].sort((a, b) => a - b);
}

/**
 * Converte um acorde completo (ou tríade) em lista de frequências exatas (Hz).
 */
export function calcularFrequenciasDoAcorde(config) {
  return calcularMidisDoAcorde(config).map((m) => midiParaHz(m));
}

/**
 * Calcula as frequências para o modo selecionado no Inspetor Harmônico (Tríade, 7ª, 9ª, 11ª, 13ª).
 */
export function obterFrequenciasExtensaoInspetor(item, extensaoInspecionada = 'triade') {
  if (!item) return [];
  const oitavaAcorde = normalizarOitava(item.oitavaAudio);
  const oitavasNotas = normalizarListaOitavasNotas(item.oitavasNotas);
  if (!extensaoInspecionada || extensaoInspecionada === 'triade') {
    return calcularFrequenciasDoAcorde({
      semitomFundamental: item.semitomFundamental,
      qualidade: item.qualidade,
      extensao: '',
      baixoSemitom: item.baixoSemitom,
      oitava: oitavaAcorde,
      oitavasNotas
    });
  }

  const { extensoes } = item.detalhes;
  const partes = [extensoes['7a'].intervalo];
  if (extensaoInspecionada === '9a' || extensaoInspecionada === '11a' || extensaoInspecionada === '13a') {
    partes.push(extensoes['9a'].intervalo);
  }
  if (extensaoInspecionada === '11a' || extensaoInspecionada === '13a') {
    partes.push(extensoes['11a'].intervalo);
  }
  if (extensaoInspecionada === '13a') {
    partes.push(extensoes['13a'].intervalo);
  }

  const extStr = partes.length === 1
    ? partes[0]
    : `${partes[0]}(${partes.slice(1).join(',')})`;

  return calcularFrequenciasDoAcorde({
    semitomFundamental: item.semitomFundamental,
    qualidade: item.qualidade,
    extensao: extStr,
    baixoSemitom: item.baixoSemitom,
    oitava: oitavaAcorde,
    oitavasNotas
  });
}

/**
 * Calcula frequências ascendentes para notas ou acorde digitados na Página 2.
 */
export function obterFrequenciasNotasEntrada(notas, acordesExplicitos = []) {
  if (!Array.isArray(notas) || notas.length === 0) return [];

  if (acordesExplicitos.length === 1 && notas.length === acordesExplicitos[0].notas.length) {
    const ac = acordesExplicitos[0];
    const rootMidi = obterRootMidiAudivel(ac.semitomFundamental);
    const midis = ac.notas.map((n, idx) => {
      if (idx === 0) return rootMidi;
      let delta = (n.semitom - ac.semitomFundamental + 12) % 12;
      if (delta === 0) delta = 12;
      return rootMidi + delta;
    });
    return [...new Set(midis)].sort((a, b) => a - b).map((m) => midiParaHz(m));
  }

  const primeiroMidi = obterRootMidiAudivel(notas[0].semitom);
  const midis = [primeiroMidi];
  for (let i = 1; i < notas.length; i += 1) {
    const anterior = midis[midis.length - 1];
    const passo = (notas[i].semitom - (anterior % 12) + 12) % 12;
    midis.push(anterior + (passo === 0 ? 12 : passo));
  }
  return midis.map((m) => midiParaHz(m));
}
