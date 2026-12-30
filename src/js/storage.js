/**
 * Persistência local offline via localStorage com fallback em memória
 * para compatibilidade total com Android WebView restrito.
 */

const CHAVE_STORAGE = 'harmonia_numerica_estado_v2';
const CHAVE_PROGRESSOS = 'harmonia_numerica_progressos_v1';

const PAGINAS_VALIDAS = new Set(['editor', 'identificador', 'partitura']);
const TEMAS_VALIDOS = new Set(['claro', 'escuro', 'minimalista', 'futurista', 'liquid-glass']);
const DURACOES_VALIDAS = new Set(['w', 'h', 'q', 'e', 's']);
const MODOS_ENTRADA_VALIDOS = new Set(['graus', 'acordes']);
const PASSOS_DEDILHADO_VALIDOS = new Set([12, 16, 24, 32]);

export function normalizarModoEntradaEditor(valor) {
  return MODOS_ENTRADA_VALIDOS.has(valor) ? valor : 'graus';
}

export function criarDedilhadoPadrao(passos = 16) {
  const n = PASSOS_DEDILHADO_VALIDOS.has(Number(passos)) ? Number(passos) : 16;
  const notas = Array.from({ length: 4 }, () => Array(n).fill(false));
  // Padrão inicial musical estilo Bossa/Folk com 16 cliques/ciclo
  for (let s = 0; s < n; s += 1) {
    if (n === 12) {
      if (s % 6 === 0) notas[0][s] = true;
      if (s === 2 || s === 5 || s === 8 || s === 11) notas[1][s] = true;
      if (s === 3 || s === 9) notas[2][s] = true;
      if (s === 4 || s === 10) notas[3][s] = true;
    } else if (n === 16) {
      if (s === 0 || s === 6 || s === 8 || s === 14) notas[0][s] = true;
      if (s === 2 || s === 7 || s === 10 || s === 15) notas[1][s] = true;
      if (s === 4 || s === 9 || s === 12) notas[2][s] = true;
      if (s === 3 || s === 6 || s === 11 || s === 14) notas[3][s] = true;
    } else {
      const passoBase = Math.max(1, Math.round(n / 8));
      if (s % (passoBase * 2) === 0) notas[0][s] = true;
      if (s % passoBase === Math.max(1, Math.floor(passoBase / 2))) notas[1][s] = true;
      if (s % (passoBase * 2) === passoBase) notas[2][s] = true;
      if (s % (passoBase * 3) === 0 && s > 0) notas[3][s] = true;
    }
  }
  return { passosPorCiclo: n, notas };
}

export function normalizarDedilhadoStorage(valor) {
  if (!valor || typeof valor !== 'object') {
    return criarDedilhadoPadrao(16);
  }
  const n = PASSOS_DEDILHADO_VALIDOS.has(Number(valor.passosPorCiclo))
    ? Number(valor.passosPorCiclo)
    : 16;
  const orig = Array.isArray(valor.notas) ? valor.notas : [];
  const notas = Array.from({ length: 4 }, (_, row) => {
    const linha = Array.isArray(orig[row]) ? orig[row] : [];
    return Array.from({ length: n }, (_, col) => Boolean(linha[col]));
  });
  return { passosPorCiclo: n, notas };
}

export function normalizarTema(valor) {
  return TEMAS_VALIDOS.has(valor) ? valor : 'claro';
}

export function normalizarTempoAcorde(valor) {
  if (!valor || typeof valor !== 'object') {
    return { duration: 'q', dotted: false };
  }
  const duration = DURACOES_VALIDAS.has(valor.duration) ? valor.duration : 'q';
  return { duration, dotted: Boolean(valor.dotted) };
}

const COMPASSOS_VALIDOS = new Set([2, 3, 4, 6]);

export function normalizarBpmEditor(valor) {
  const num = Number(valor);
  if (!Number.isFinite(num)) return 104;
  return Math.max(40, Math.min(220, Math.round(num)));
}

export function normalizarCompassoEditor(valor) {
  const num = Number(valor);
  return COMPASSOS_VALIDOS.has(num) ? num : 4;
}

export function normalizarRitorneloAcorde(valor) {
  if (!valor || typeof valor !== 'object') {
    return { inicio: false, fim: false, repeticoes: 2 };
  }
  const repNum = Number(valor.repeticoes);
  const repeticoes = Number.isFinite(repNum) ? Math.max(2, Math.min(8, Math.round(repNum))) : 2;
  return {
    inicio: Boolean(valor.inicio),
    fim: Boolean(valor.fim),
    repeticoes
  };
}

const ESTADO_PADRAO = {
  tonalidade: 'C',
  preferenciaAcidentes: 'automatico',
  entradaTexto: '1 3m 3 37\n4 6m 2m7 57',
  oitavasPorIndice: [],
  oitavasNotasPorIndice: [],
  modosToquePorIndice: [],
  temposPorIndice: [],
  ritornelosPorIndice: [],
  bpmEditor: 104,
  metronomoEditor: false,
  compassoEditor: 4,
  loopInfinitoEditor: false,
  modoEntradaEditor: 'graus',
  nomeProgresso: '',
  painelJsonAberto: false,
  tema: 'claro',
  timbre: 'piano',
  modoToquePadrao: 'junto',
  dedilhadoPersonalizado: criarDedilhadoPadrao(16),
  paginaAtiva: 'editor',
  notasEntrada: 'C E G',
  partitura: null
};

export function carregarEstadoSalvo() {
  try {
    const bruto = window.localStorage.getItem(CHAVE_STORAGE);
    if (!bruto) {
      return { ...ESTADO_PADRAO };
    }
    const analisado = JSON.parse(bruto);
    return {
      tonalidade: typeof analisado.tonalidade === 'string' ? analisado.tonalidade : ESTADO_PADRAO.tonalidade,
      preferenciaAcidentes: typeof analisado.preferenciaAcidentes === 'string'
        ? analisado.preferenciaAcidentes
        : ESTADO_PADRAO.preferenciaAcidentes,
      entradaTexto: typeof analisado.entradaTexto === 'string'
        ? analisado.entradaTexto
        : ESTADO_PADRAO.entradaTexto,
      oitavasPorIndice: Array.isArray(analisado.oitavasPorIndice)
        ? analisado.oitavasPorIndice.map((o) => Number(o))
        : [],
      oitavasNotasPorIndice: Array.isArray(analisado.oitavasNotasPorIndice)
        ? analisado.oitavasNotasPorIndice.map((arr) => (Array.isArray(arr) ? arr.map((n) => Number(n) || 0) : []))
        : [],
      modosToquePorIndice: Array.isArray(analisado.modosToquePorIndice)
        ? analisado.modosToquePorIndice.map((m) => (typeof m === 'string' ? m : ''))
        : [],
      temposPorIndice: Array.isArray(analisado.temposPorIndice)
        ? analisado.temposPorIndice.map((t) => normalizarTempoAcorde(t))
        : [],
      ritornelosPorIndice: Array.isArray(analisado.ritornelosPorIndice)
        ? analisado.ritornelosPorIndice.map((r) => normalizarRitorneloAcorde(r))
        : [],
      bpmEditor: normalizarBpmEditor(analisado.bpmEditor),
      metronomoEditor: Boolean(analisado.metronomoEditor),
      compassoEditor: normalizarCompassoEditor(analisado.compassoEditor),
      loopInfinitoEditor: Boolean(analisado.loopInfinitoEditor),
      modoEntradaEditor: normalizarModoEntradaEditor(analisado.modoEntradaEditor),
      nomeProgresso: typeof analisado.nomeProgresso === 'string'
        ? analisado.nomeProgresso
        : ESTADO_PADRAO.nomeProgresso,
      painelJsonAberto: Boolean(analisado.painelJsonAberto),
      tema: normalizarTema(analisado.tema),
      timbre: typeof analisado.timbre === 'string' ? analisado.timbre : ESTADO_PADRAO.timbre,
      modoToquePadrao: typeof analisado.modoToquePadrao === 'string'
        ? analisado.modoToquePadrao
        : ESTADO_PADRAO.modoToquePadrao,
      dedilhadoPersonalizado: normalizarDedilhadoStorage(analisado.dedilhadoPersonalizado),
      paginaAtiva: PAGINAS_VALIDAS.has(analisado.paginaAtiva) ? analisado.paginaAtiva : 'editor',
      notasEntrada: typeof analisado.notasEntrada === 'string'
        ? analisado.notasEntrada
        : ESTADO_PADRAO.notasEntrada,
      partitura: analisado.partitura && typeof analisado.partitura === 'object'
        ? analisado.partitura
        : null
    };
  } catch {
    return { ...ESTADO_PADRAO };
  }
}

export function salvarEstadoLocal(estado) {
  try {
    const pacote = {
      tonalidade: estado.tonalidade,
      preferenciaAcidentes: estado.preferenciaAcidentes,
      entradaTexto: estado.entradaTexto,
      oitavasPorIndice: Array.isArray(estado.oitavasPorIndice) ? estado.oitavasPorIndice : [],
      oitavasNotasPorIndice: Array.isArray(estado.oitavasNotasPorIndice) ? estado.oitavasNotasPorIndice : [],
      modosToquePorIndice: Array.isArray(estado.modosToquePorIndice) ? estado.modosToquePorIndice : [],
      temposPorIndice: Array.isArray(estado.temposPorIndice)
        ? estado.temposPorIndice.map((t) => normalizarTempoAcorde(t))
        : [],
      ritornelosPorIndice: Array.isArray(estado.ritornelosPorIndice)
        ? estado.ritornelosPorIndice.map((r) => normalizarRitorneloAcorde(r))
        : [],
      bpmEditor: normalizarBpmEditor(estado.bpmEditor),
      metronomoEditor: Boolean(estado.metronomoEditor),
      compassoEditor: normalizarCompassoEditor(estado.compassoEditor),
      loopInfinitoEditor: Boolean(estado.loopInfinitoEditor),
      modoEntradaEditor: normalizarModoEntradaEditor(estado.modoEntradaEditor),
      nomeProgresso: typeof estado.nomeProgresso === 'string' ? estado.nomeProgresso : '',
      painelJsonAberto: Boolean(estado.painelJsonAberto),
      tema: normalizarTema(estado.tema),
      timbre: typeof estado.timbre === 'string' ? estado.timbre : ESTADO_PADRAO.timbre,
      modoToquePadrao: typeof estado.modoToquePadrao === 'string'
        ? estado.modoToquePadrao
        : ESTADO_PADRAO.modoToquePadrao,
      dedilhadoPersonalizado: normalizarDedilhadoStorage(estado.dedilhadoPersonalizado),
      paginaAtiva: PAGINAS_VALIDAS.has(estado.paginaAtiva) ? estado.paginaAtiva : 'editor',
      notasEntrada: typeof estado.notasEntrada === 'string' ? estado.notasEntrada : 'C E G',
      partitura: estado.partitura && typeof estado.partitura === 'object' ? estado.partitura : null
    };
    window.localStorage.setItem(CHAVE_STORAGE, JSON.stringify(pacote));
  } catch {
    // Silencioso em WebViews com storage desativado; estado permanece em memória.
  }
}

export function carregarProgressosSalvos() {
  try {
    const bruto = window.localStorage.getItem(CHAVE_PROGRESSOS);
    if (!bruto) return [];
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function gravarProgressosSalvos(lista) {
  try {
    window.localStorage.setItem(CHAVE_PROGRESSOS, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

export function salvarProgressoNoNavegador({
  nome,
  tonalidade,
  preferenciaAcidentes,
  entradaTexto,
  oitavasPorIndice,
  oitavasNotasPorIndice,
  modosToquePorIndice,
  temposPorIndice,
  ritornelosPorIndice,
  bpmEditor,
  metronomoEditor,
  compassoEditor,
  loopInfinitoEditor,
  resumoAcordes,
  totalAcordes
}) {
  const lista = carregarProgressosSalvos();
  const agora = new Date();
  const id = `prog_${agora.getTime()}`;
  const nomeFinal = (nome || '').trim() || `Cifra em ${tonalidade} maior`;

  const registro = {
    id,
    nome: nomeFinal,
    tonalidade,
    preferenciaAcidentes,
    entradaTexto,
    oitavas: Array.isArray(oitavasPorIndice) ? [...oitavasPorIndice] : [],
    oitavasNotas: Array.isArray(oitavasNotasPorIndice)
      ? oitavasNotasPorIndice.map((arr) => (Array.isArray(arr) ? [...arr] : []))
      : [],
    modosToque: Array.isArray(modosToquePorIndice) ? [...modosToquePorIndice] : [],
    tempos: Array.isArray(temposPorIndice)
      ? temposPorIndice.map((t) => normalizarTempoAcorde(t))
      : [],
    ritornelos: Array.isArray(ritornelosPorIndice)
      ? ritornelosPorIndice.map((r) => normalizarRitorneloAcorde(r))
      : [],
    bpmEditor: normalizarBpmEditor(bpmEditor),
    metronomoEditor: Boolean(metronomoEditor),
    compassoEditor: normalizarCompassoEditor(compassoEditor),
    loopInfinitoEditor: Boolean(loopInfinitoEditor),
    resumoAcordes: resumoAcordes || '',
    totalAcordes: Number(totalAcordes) || 0,
    atualizadoEm: agora.toISOString()
  };

  const atualizada = [registro, ...lista].slice(0, 30);
  const gravou = gravarProgressosSalvos(atualizada);
  return { gravou, registro, lista: atualizada };
}

export function removerProgressoDoNavegador(id) {
  const lista = carregarProgressosSalvos();
  const filtrada = lista.filter((item) => item.id !== id);
  gravarProgressosSalvos(filtrada);
  return filtrada;
}
