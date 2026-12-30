/**
 * Controlador de Interface (DOM) em JavaScript puro (ES6+).
 * Editor rico com sobrescrito automático para todo texto após o número do grau,
 * suporte a quebras de linha, modificadores de acorde e sincronização bidirecional com JSON.
 */

import {
  OITAVA_PADRAO,
  TODAS_TONALIDADES,
  alterarNotaCromaticamente,
  analisarNotasEntrada,
  aplicarExtensaoAoAcorde,
  calcularFrequenciasDoAcorde,
  converterCifraAcordeParaTokenGrau,
  converterLinhasTokens,
  encontrarCamposHarmonicosPorNotas,
  gerarCampoHarmonicoCompleto,
  normalizarDeltaOitavaNota,
  normalizarListaOitavasNotas,
  normalizarOitava,
  obterEstruturaDiatonicaDoGrau,
  obterFrequenciasExtensaoInspetor,
  obterFrequenciasNotasEntrada,
  resolverContextoTonal,
  textoParaSobrescritoUnicode
} from './musicTheory.js';
import {
  MODOS_TOQUE_ACORDE,
  TIMBRES_DISPONIVEIS,
  atualizarMetronomoLivre,
  audioSequenciaAtiva,
  definirDedilhadoPersonalizado,
  definirModoToquePadrao,
  definirTimbre,
  expandirItensComRitornelo,
  iniciarMetronomoLivre,
  metronomoLivreAtivo,
  normalizarModoToque,
  obterRotuloModoToque,
  pararAudio,
  pararMetronomoLivre,
  tocarCicloDedilhado,
  tocarFrequencias,
  tocarSequenciaAcordes
} from './audio.js';
import {
  construirObjetoJson,
  exportarArquivoJson,
  exportarArquivoTxt,
  formatarObjetoJson,
  validarEInterpretarJson
} from './jsonSync.js';
import {
  alternarPrefixoAcidenteNoUltimoToken,
  analisarEntradaMultilinha,
  analisarToken,
  anexarModificadorAoUltimoToken,
  apagarUltimoCaractere,
  aplicarPrefixoAcidenteAoToken,
  dividirTokenParaEditor,
  duplicarTokenPorIndice,
  inserirGrauNoTexto,
  inserirSeparadorNoTexto,
  montarTokenAcorde,
  moverToken,
  moverTokenParaPosicao,
  removerTokenPorIndice,
  substituirTokenPorIndice
} from './parser.js';
import {
  DURACOES_PARTITURA,
  calcularDuracaoEvento
} from './score.js';
import {
  carregarProgressosSalvos,
  criarDedilhadoPadrao,
  normalizarBpmEditor,
  normalizarCompassoEditor,
  normalizarDedilhadoStorage,
  normalizarModoEntradaEditor,
  normalizarRitorneloAcorde,
  normalizarTema,
  normalizarTempoAcorde,
  removerProgressoDoNavegador,
  salvarEstadoLocal,
  salvarProgressoNoNavegador
} from './storage.js';
import { iniciarEditorPartitura } from './scoreUi.js';

const NOTAS_NATURAIS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NOTAS_ACIDENTES = ['C#', 'D#', 'F#', 'G#', 'A#', 'Db', 'Eb', 'Gb', 'Ab', 'Bb'];
const DURACOES_CICLO = ['q', 'h', 'w', 'e', 's'];

function obterRotuloCurtoTempo(tempoObj) {
  const t = normalizarTempoAcorde(tempoObj);
  const mapa = { w: '4t', h: '2t', q: '1t', e: '½t', s: '¼t' };
  return `${mapa[t.duration] || '1t'}${t.dotted ? '.' : ''}`;
}

function obterRotuloCompletoTempo(tempoObj) {
  const t = normalizarTempoAcorde(tempoObj);
  const info = DURACOES_PARTITURA.find((d) => d.id === t.duration) || DURACOES_PARTITURA[2];
  const tempos = calcularDuracaoEvento(t);
  const temposStr = tempos === 0.5 ? '½' : tempos === 0.25 ? '¼' : tempos === 0.75 ? '¾' : String(tempos).replace('.', ',');
  return t.dotted
    ? `${info.curto} pontuada · ${temposStr}t`
    : `${info.curto} · ${temposStr}t`;
}

function criarSvgFiguraRitmica(duration, dotted) {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 18 18');
  svg.setAttribute('class', 'chord-beat-svg');
  svg.setAttribute('aria-hidden', 'true');

  if (duration === 'w') {
    const el = document.createElementNS(svgNs, 'ellipse');
    el.setAttribute('cx', '7.5');
    el.setAttribute('cy', '11');
    el.setAttribute('rx', '4.3');
    el.setAttribute('ry', '3');
    el.setAttribute('fill', 'none');
    el.setAttribute('stroke', 'currentColor');
    el.setAttribute('stroke-width', '1.8');
    svg.appendChild(el);
  } else {
    const oca = duration === 'h';
    const head = document.createElementNS(svgNs, 'ellipse');
    head.setAttribute('cx', '6.2');
    head.setAttribute('cy', '13');
    head.setAttribute('rx', '3.6');
    head.setAttribute('ry', '2.5');
    head.setAttribute('transform', 'rotate(-18 6.2 13)');
    if (oca) {
      head.setAttribute('fill', 'none');
      head.setAttribute('stroke', 'currentColor');
      head.setAttribute('stroke-width', '1.7');
    } else {
      head.setAttribute('fill', 'currentColor');
    }
    svg.appendChild(head);

    const stem = document.createElementNS(svgNs, 'line');
    stem.setAttribute('x1', '9.3');
    stem.setAttribute('y1', '12.5');
    stem.setAttribute('x2', '9.3');
    stem.setAttribute('y2', '2.5');
    stem.setAttribute('stroke', 'currentColor');
    stem.setAttribute('stroke-width', '1.6');
    stem.setAttribute('stroke-linecap', 'round');
    svg.appendChild(stem);

    if (duration === 'e' || duration === 's') {
      const f1 = document.createElementNS(svgNs, 'path');
      f1.setAttribute('d', 'M9.3 2.5 C13 4.2, 14.2 7.2, 11.8 9.8');
      f1.setAttribute('fill', 'none');
      f1.setAttribute('stroke', 'currentColor');
      f1.setAttribute('stroke-width', '1.6');
      f1.setAttribute('stroke-linecap', 'round');
      svg.appendChild(f1);
    }
    if (duration === 's') {
      const f2 = document.createElementNS(svgNs, 'path');
      f2.setAttribute('d', 'M9.3 6.0 C13 7.7, 14.2 10.7, 11.8 13.0');
      f2.setAttribute('fill', 'none');
      f2.setAttribute('stroke', 'currentColor');
      f2.setAttribute('stroke-width', '1.6');
      f2.setAttribute('stroke-linecap', 'round');
      svg.appendChild(f2);
    }
  }

  if (dotted) {
    const dot = document.createElementNS(svgNs, 'circle');
    dot.setAttribute('cx', '14.5');
    dot.setAttribute('cy', '13.2');
    dot.setAttribute('r', '1.5');
    dot.setAttribute('fill', 'currentColor');
    svg.appendChild(dot);
  }
  return svg;
}

function criarSvgRitornelo(tipo) {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 12 28');
  svg.setAttribute('class', 'chord-rit-svg');
  svg.setAttribute('aria-hidden', 'true');

  const ehInicio = tipo === 'inicio';

  const linhaGrossa = document.createElementNS(svgNs, 'line');
  linhaGrossa.setAttribute('x1', ehInicio ? '2' : '10');
  linhaGrossa.setAttribute('y1', '2');
  linhaGrossa.setAttribute('x2', ehInicio ? '2' : '10');
  linhaGrossa.setAttribute('y2', '26');
  linhaGrossa.setAttribute('stroke', 'currentColor');
  linhaGrossa.setAttribute('stroke-width', '2.5');
  linhaGrossa.setAttribute('stroke-linecap', 'square');
  svg.appendChild(linhaGrossa);

  const linhaFina = document.createElementNS(svgNs, 'line');
  linhaFina.setAttribute('x1', ehInicio ? '5.5' : '6.5');
  linhaFina.setAttribute('y1', '2');
  linhaFina.setAttribute('x2', ehInicio ? '5.5' : '6.5');
  linhaFina.setAttribute('y2', '26');
  linhaFina.setAttribute('stroke', 'currentColor');
  linhaFina.setAttribute('stroke-width', '1.15');
  svg.appendChild(linhaFina);

  [10, 18].forEach((cy) => {
    const dot = document.createElementNS(svgNs, 'circle');
    dot.setAttribute('cx', ehInicio ? '9.5' : '2.5');
    dot.setAttribute('cy', String(cy));
    dot.setAttribute('r', '1.45');
    dot.setAttribute('fill', 'currentColor');
    svg.appendChild(dot);
  });

  return svg;
}

function obterResumoRitornelo(rit) {
  const norm = normalizarRitorneloAcorde(rit);
  if (norm.inicio && norm.fim) return `||: ... :|| (${norm.repeticoes}×)`;
  if (norm.inicio) return '||: Início';
  if (norm.fim) return `:|| Fim (${norm.repeticoes}×)`;
  return 'Sem ritornelo';
}

function reordenarArrayPorPosicao(lista, origem, destino) {
  const copia = Array.isArray(lista) ? [...lista] : [];
  if (origem < 0 || origem >= copia.length || destino < 0 || destino >= copia.length || origem === destino) {
    return copia;
  }
  const [item] = copia.splice(origem, 1);
  copia.splice(destino, 0, item);
  return copia;
}

async function copiarTextoSeguro(texto) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Fallback para Android WebView
    }
  }

  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    const sucesso = document.execCommand('copy');
    document.body.removeChild(area);
    return sucesso;
  } catch {
    return false;
  }
}

/**
 * Extrai texto puro (com \n) e posição exata do cursor no editor contenteditable.
 */
function extrairTextoECursor(editorEl) {
  const sel = window.getSelection();
  const temSelecaoNoEditor = Boolean(
    sel &&
    sel.rangeCount > 0 &&
    editorEl.contains(sel.focusNode)
  );

  let texto = '';
  let caretOffset = null;

  function registrarSeFocoNoContainer(node, offsetAlvo) {
    if (!temSelecaoNoEditor) return;
    if (sel.focusNode === node && sel.focusOffset === offsetAlvo) {
      caretOffset = texto.length;
    }
  }

  function percorrerInline(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const valor = (node.nodeValue || '').replace(/\u00A0/g, ' ');
      if (temSelecaoNoEditor && sel.focusNode === node) {
        caretOffset = texto.length + Math.min(sel.focusOffset, valor.length);
      }
      texto += valor;
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    if (node.tagName === 'BR') {
      if (node.dataset.placeholder !== 'true') {
        texto += '\n';
      }
      return;
    }

    const filhos = node.childNodes;
    for (let i = 0; i < filhos.length; i += 1) {
      registrarSeFocoNoContainer(node, i);
      percorrerInline(filhos[i]);
    }
    registrarSeFocoNoContainer(node, filhos.length);
  }

  const blocos = editorEl.childNodes;
  if (blocos.length === 0) {
    return { texto: '', caretOffset: temSelecaoNoEditor ? 0 : null };
  }

  let linhaIniciada = false;
  for (let i = 0; i < blocos.length; i += 1) {
    const filho = blocos[i];
    registrarSeFocoNoContainer(editorEl, i);

    const ehBloco =
      filho.nodeType === Node.ELEMENT_NODE &&
      (filho.tagName === 'DIV' || filho.tagName === 'P');

    if (ehBloco) {
      if (linhaIniciada) {
        texto += '\n';
      }
      linhaIniciada = true;
      percorrerInline(filho);
    } else if (filho.nodeType === Node.ELEMENT_NODE && filho.tagName === 'BR') {
      if (linhaIniciada && filho.dataset.placeholder !== 'true') {
        texto += '\n';
      }
      linhaIniciada = true;
    } else {
      linhaIniciada = true;
      percorrerInline(filho);
    }
  }
  registrarSeFocoNoContainer(editorEl, blocos.length);

  return {
    texto: texto.replace(/\r\n/g, '\n').replace(/\u00A0/g, ' '),
    caretOffset
  };
}

/**
 * Posiciona o cursor no deslocamento exato de caracteres dentro do editor formatado.
 */
function restaurarCursorNoEditor(editorEl, targetOffset) {
  if (targetOffset === null || targetOffset === undefined) {
    return;
  }

  const sel = window.getSelection();
  if (!sel) return;

  const linhas = editorEl.querySelectorAll('.ed-line');
  if (linhas.length === 0) return;

  let pos = 0;
  for (let i = 0; i < linhas.length; i += 1) {
    const linhaEl = linhas[i];
    if (i > 0) {
      pos += 1; // Conta o \n entre linhas
    }

    const walker = document.createTreeWalker(linhaEl, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    let encontrouTexto = false;

    while (textNode) {
      encontrouTexto = true;
      const len = (textNode.nodeValue || '').length;
      if (targetOffset <= pos + len) {
        const range = document.createRange();
        const localOffset = Math.max(0, Math.min(len, targetOffset - pos));
        range.setStart(textNode, localOffset);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      pos += len;
      textNode = walker.nextNode();
    }

    if (!encontrouTexto && targetOffset <= pos) {
      const range = document.createRange();
      range.setStart(linhaEl, 0);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
  }

  // Fallback: fim da última linha
  const ultimaLinha = linhas[linhas.length - 1];
  const range = document.createRange();
  range.selectNodeContents(ultimaLinha);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Renderiza o conteúdo do editor transformando automaticamente em sobrescrito (<sup>)
 * todo texto que vier depois do número que indica o grau.
 */
function renderizarEditorRico(editorEl, texto, caretOffset = null, forcarFoco = false) {
  const textoNormalizado = (texto || '').replace(/\r\n/g, '\n').replace(/\u00A0/g, ' ');
  editorEl.dataset.empty = textoNormalizado.length === 0 ? 'true' : 'false';

  const fragment = document.createDocumentFragment();
  const linhas = textoNormalizado.split('\n');

  linhas.forEach((conteudoLinha) => {
    const lineDiv = document.createElement('div');
    lineDiv.className = 'ed-line';

    if (conteudoLinha.length === 0) {
      const br = document.createElement('br');
      br.dataset.placeholder = 'true';
      lineDiv.appendChild(br);
      fragment.appendChild(lineDiv);
      return;
    }

    const partes = conteudoLinha.split(/([ \t]+)/);
    partes.forEach((parte) => {
      if (!parte) return;
      if (/^[ \t]+$/.test(parte)) {
        lineDiv.appendChild(document.createTextNode(parte));
        return;
      }

      const dividido = dividirTokenParaEditor(parte);
      if (dividido.ehGrau) {
        const spanDeg = document.createElement('span');
        spanDeg.className = 'ed-deg';
        spanDeg.textContent = dividido.grauTexto;
        lineDiv.appendChild(spanDeg);

        if (dividido.sobrescritoTexto) {
          const sup = document.createElement('sup');
          sup.className = 'ed-sup';
          sup.textContent = dividido.sobrescritoTexto;
          lineDiv.appendChild(sup);
        }
      } else {
        const spanInv = document.createElement('span');
        spanInv.className = 'ed-invalid';
        spanInv.textContent = parte;
        lineDiv.appendChild(spanInv);
      }
    });

    fragment.appendChild(lineDiv);
  });

  editorEl.replaceChildren(fragment);

  if (forcarFoco || document.activeElement === editorEl) {
    if (forcarFoco && document.activeElement !== editorEl) {
      editorEl.focus();
    }
    const alvo = caretOffset !== null ? caretOffset : textoNormalizado.length;
    restaurarCursorNoEditor(editorEl, alvo);
  }
}

/**
 * Monta visualmente um token com grau normal e texto posterior em <sup> (para chips).
 */
function preencherTokenComSobrescrito(elemento, textoToken) {
  elemento.textContent = '';
  const dividido = dividirTokenParaEditor(textoToken);
  if (!dividido.ehGrau) {
    elemento.textContent = textoToken;
    return;
  }
  elemento.appendChild(document.createTextNode(dividido.grauTexto));
  if (dividido.sobrescritoTexto) {
    const sup = document.createElement('sup');
    sup.className = 'ed-sup';
    sup.textContent = dividido.sobrescritoTexto;
    elemento.appendChild(sup);
  }
}

/**
 * Monta visualmente a cifra do acorde convertido com extensão em sobrescrito real (<sup>).
 */
function criarElementoSimboloAcorde(item) {
  const span = document.createElement('span');
  span.className = `chord-symbol qual-${item.qualidade}`;

  const nota = item.fundamental;
  const letra = nota.charAt(0);
  const acidente = nota.slice(1);

  span.appendChild(document.createTextNode(letra));

  if (acidente) {
    const spanAcidente = document.createElement('span');
    spanAcidente.className = 'chord-accidental';
    spanAcidente.textContent = acidente;
    span.appendChild(spanAcidente);
  }

  if (item.sufixoQualidade) {
    const spanSufixo = document.createElement('span');
    spanSufixo.className = 'chord-quality-suffix';
    spanSufixo.textContent = item.sufixoQualidade;
    span.appendChild(spanSufixo);
  }

  if (item.extensao) {
    const sup = document.createElement('sup');
    sup.className = 'chord-degree';
    sup.textContent = item.extensao;
    span.appendChild(sup);
  }

  if (item.baixo) {
    const spanBaixo = document.createElement('span');
    spanBaixo.className = 'chord-bass';
    spanBaixo.textContent = `/${item.baixo}`;
    span.appendChild(spanBaixo);
  }

  return span;
}

export function iniciarInterface(estadoInicial) {
  const state = {
    tonalidade: estadoInicial.tonalidade,
    preferenciaAcidentes: estadoInicial.preferenciaAcidentes,
    modoEntradaEditor: normalizarModoEntradaEditor(estadoInicial.modoEntradaEditor),
    entradaTexto: estadoInicial.entradaTexto,
    oitavasPorIndice: Array.isArray(estadoInicial.oitavasPorIndice)
      ? estadoInicial.oitavasPorIndice.map((o) => normalizarOitava(o))
      : [],
    oitavasNotasPorIndice: Array.isArray(estadoInicial.oitavasNotasPorIndice)
      ? estadoInicial.oitavasNotasPorIndice.map((arr) => normalizarListaOitavasNotas(arr))
      : [],
    modosToquePorIndice: Array.isArray(estadoInicial.modosToquePorIndice)
      ? estadoInicial.modosToquePorIndice.map((m) => (m ? normalizarModoToque(m) : ''))
      : [],
    temposPorIndice: Array.isArray(estadoInicial.temposPorIndice)
      ? estadoInicial.temposPorIndice.map((t) => normalizarTempoAcorde(t))
      : [],
    ritornelosPorIndice: Array.isArray(estadoInicial.ritornelosPorIndice)
      ? estadoInicial.ritornelosPorIndice.map((r) => normalizarRitorneloAcorde(r))
      : [],
    bpmEditor: normalizarBpmEditor(estadoInicial.bpmEditor),
    metronomoEditor: Boolean(estadoInicial.metronomoEditor),
    compassoEditor: normalizarCompassoEditor(estadoInicial.compassoEditor),
    loopInfinitoEditor: Boolean(estadoInicial.loopInfinitoEditor),
    nomeProgresso: estadoInicial.nomeProgresso || '',
    painelJsonAberto: estadoInicial.painelJsonAberto,
    tema: normalizarTema(estadoInicial.tema),
    timbre: estadoInicial.timbre || 'piano',
    modoToquePadrao: estadoInicial.modoToquePadrao || 'junto',
    dedilhadoPersonalizado: normalizarDedilhadoStorage(estadoInicial.dedilhadoPersonalizado),
    dedilhadoEditorAberto: estadoInicial.modoToquePadrao === 'personalizado',
    dedilhadoTestando: false,
    paginaAtiva: estadoInicial.paginaAtiva || 'editor',
    notasEntrada: estadoInicial.notasEntrada ?? 'C E G',
    partitura: estadoInicial.partitura || null,
    tokenSelecionadoIndex: null,
    acordeInspecionadoIndex: null,
    extensaoInspecionada: 'triade',
    compondoIme: false
  };

  const el = {
    seletorTimbre: document.getElementById('seletor-timbre'),
    seletorModoToque: document.getElementById('seletor-modo-toque'),
    inputEditorBpm: document.getElementById('input-editor-bpm'),
    seletorTema: document.getElementById('seletor-tema'),
    metaThemeColor: document.querySelector('meta[name="theme-color"]'),

    pageEditor: document.getElementById('page-editor'),
    pageIdentificador: document.getElementById('page-identificador'),
    pagePartitura: document.getElementById('page-partitura'),
    navPaginasDock: document.getElementById('nav-paginas-dock'),

    inputNotasAcorde: document.getElementById('input-notas-acorde'),
    btnExemploNotas: document.getElementById('btn-exemplo-notas'),
    btnLimparNotas: document.getElementById('btn-limpar-notas'),
    alertaNotas: document.getElementById('alerta-notas'),
    textoAlertaNotas: document.getElementById('texto-alerta-notas'),
    tecladoNotas: document.getElementById('teclado-notas'),
    barraModificadoresNotas: document.getElementById('barra-modificadores-notas'),
    btnEspacoNotas: document.getElementById('btn-espaco-notas'),
    contagemNotasDigitadas: document.getElementById('contagem-notas-digitadas'),
    resumoAcordeIdentificado: document.getElementById('resumo-acorde-identificado'),
    btnOuvirNotas: document.getElementById('btn-ouvir-notas'),
    contagemCamposEncontrados: document.getElementById('contagem-campos-encontrados'),
    listaCamposEncontrados: document.getElementById('lista-campos-encontrados'),

    gridNaturais: document.getElementById('grid-tonalidades-naturais'),
    gridAcidentes: document.getElementById('grid-tonalidades-acidentes'),
    grupoPreferencia: document.getElementById('grupo-preferencia'),
    resumoArmadura: document.getElementById('resumo-armadura'),
    textoEscalaNotas: document.getElementById('texto-escala-notas'),
    avisoEnarmonia: document.getElementById('aviso-enarmonia'),

    switchModoEntrada: document.getElementById('switch-modo-entrada'),
    editorInputCaption: document.getElementById('editor-input-caption'),
    inputGraus: document.getElementById('input-graus'),
    btnExemplo: document.getElementById('btn-exemplo'),
    btnLimpar: document.getElementById('btn-limpar'),
    alertaEntrada: document.getElementById('alerta-entrada'),
    textoAlertaEntrada: document.getElementById('texto-alerta-entrada'),
    tecladoGraus: document.getElementById('teclado-graus'),
    barraModificadores: document.getElementById('barra-modificadores'),
    btnEspaco: document.getElementById('btn-espaco'),
    btnQuebraLinha: document.getElementById('btn-quebra-linha'),
    modoInsercaoLabel: document.getElementById('modo-insercao-label'),
    contagemTokens: document.getElementById('contagem-tokens'),
    listaTokens: document.getElementById('lista-tokens-editaveis'),
    barraAcoesToken: document.getElementById('barra-acoes-token'),
    tokenSelecionadoInfo: document.getElementById('token-selecionado-info'),
    btnMoverEsq: document.getElementById('btn-mover-esq'),
    btnMoverDir: document.getElementById('btn-mover-dir'),
    btnExcluirToken: document.getElementById('btn-excluir-token'),
    btnConcluirEdicao: document.getElementById('btn-concluir-edicao'),

    metaResultado: document.getElementById('meta-resultado'),
    areaAcordes: document.getElementById('area-acordes'),
    btnTocarSequencia: document.getElementById('btn-tocar-sequencia'),
    labelTocarSequencia: document.getElementById('label-tocar-sequencia'),
    btnRitorneloSequencia: document.getElementById('btn-ritornelo-sequencia'),
    btnLoopSequencia: document.getElementById('btn-loop-sequencia'),
    btnCopiar: document.getElementById('btn-copiar'),
    labelCopiar: document.getElementById('label-copiar'),
    btnCopiarSimples: document.getElementById('btn-copiar-simples'),
    btnExportarTxt: document.getElementById('btn-exportar-txt'),

    inputNomeProgresso: document.getElementById('input-nome-progresso'),
    btnSalvarProgresso: document.getElementById('btn-salvar-progresso'),
    statusSalvamento: document.getElementById('status-salvamento'),
    listaProgressosSalvos: document.getElementById('lista-progressos-salvos'),

    painelEditorDedilhado: document.getElementById('painel-editor-dedilhado'),
    dedilhadoResumo: document.getElementById('dedilhado-resumo'),
    btnDedilhadoToggle: document.getElementById('btn-dedilhado-toggle'),
    dedilhadoCorpo: document.getElementById('dedilhado-corpo'),
    dedilhadoPassosBotoes: document.getElementById('dedilhado-passos-botoes'),
    dedilhadoPresetsBotoes: document.getElementById('dedilhado-presets-botoes'),
    btnDedilhadoTestar: document.getElementById('btn-dedilhado-testar'),
    labelDedilhadoTestar: document.getElementById('label-dedilhado-testar'),
    btnDedilhadoUsarPadrao: document.getElementById('btn-dedilhado-usar-padrao'),
    dedilhadoAcordeRef: document.getElementById('dedilhado-acorde-ref'),
    dedilhadoGrade: document.getElementById('dedilhado-grade'),

    inspetor: document.getElementById('inspetor-acorde'),
    inspetorTitulo: document.getElementById('inspetor-titulo'),
    inspetorFuncao: document.getElementById('inspetor-funcao'),
    inspetorTriade: document.getElementById('inspetor-triade'),
    inspetorAlteracaoInfo: document.getElementById('inspetor-alteracao-info'),
    btnRestaurarGrau: document.getElementById('btn-restaurar-grau'),
    inspetorAcidenteBotoes: document.getElementById('inspetor-acidente-botoes'),
    inspetorQualidadeBotoes: document.getElementById('inspetor-qualidade-botoes'),
    inspetorTempoInfo: document.getElementById('inspetor-tempo-info'),
    inspetorTempoBotoes: document.getElementById('inspetor-tempo-botoes'),
    btnInspetorPonto: document.getElementById('btn-inspetor-ponto'),
    inspetorRitorneloInfo: document.getElementById('inspetor-ritornelo-info'),
    inspetorRitorneloBotoes: document.getElementById('inspetor-ritornelo-botoes'),
    btnRitorneloInicio: document.getElementById('btn-ritornelo-inicio'),
    btnRitorneloFim: document.getElementById('btn-ritornelo-fim'),
    btnRitorneloLimpar: document.getElementById('btn-ritornelo-limpar'),
    inspetorMetronomoInfo: document.getElementById('inspetor-metronomo-info'),
    btnInspetorTapTempo: document.getElementById('btn-inspetor-tap-tempo'),
    inspetorMetronomoBeats: document.getElementById('inspetor-metronomo-beats'),
    btnInspetorMetronomo: document.getElementById('btn-inspetor-metronomo'),
    btnInspetorMetronomoOuvir: document.getElementById('btn-inspetor-metronomo-ouvir'),
    inspetorMetronomoCompasso: document.getElementById('inspetor-metronomo-compasso'),
    btnInspetorBpmMenos: document.getElementById('btn-inspetor-bpm-menos'),
    btnInspetorBpmMais: document.getElementById('btn-inspetor-bpm-mais'),
    sliderInspetorBpm: document.getElementById('slider-inspetor-bpm'),
    inputInspetorBpm: document.getElementById('input-inspetor-bpm'),
    btnAcordeMoverEsq: document.getElementById('btn-acorde-mover-esq'),
    btnAcordeMoverDir: document.getElementById('btn-acorde-mover-dir'),
    btnAcordeDuplicar: document.getElementById('btn-acorde-duplicar'),
    btnAcordeExcluir: document.getElementById('btn-acorde-excluir'),
    inspetorOitavaBotoes: document.getElementById('inspetor-oitava-botoes'),
    inspetorOitavaInfo: document.getElementById('inspetor-oitava-info'),
    inspetorNotasOitavas: document.getElementById('inspetor-notas-oitavas'),
    btnResetarOitavasNotas: document.getElementById('btn-resetar-oitavas-notas'),
    inspetorModoToqueBotoes: document.getElementById('inspetor-modo-toque-botoes'),
    inspetorModoToqueInfo: document.getElementById('inspetor-modo-toque-info'),
    inspetorExtBotoes: document.getElementById('inspetor-ext-botoes'),
    inspetorExtResultado: document.getElementById('inspetor-ext-resultado'),
    btnOuvirInspetor: document.getElementById('btn-ouvir-inspetor'),
    btnFecharInspetor: document.getElementById('btn-fechar-inspetor'),

    faixaCampoHarmonico: document.getElementById('faixa-campo-harmonico'),

    btnToggleJson: document.getElementById('btn-toggle-json'),
    conteudoJson: document.getElementById('conteudo-json'),
    statusJson: document.getElementById('status-json'),
    btnFormatarJson: document.getElementById('btn-formatar-json'),
    btnCopiarJson: document.getElementById('btn-copiar-json'),
    btnImportarJson: document.getElementById('btn-importar-json'),
    btnExportarJson: document.getElementById('btn-exportar-json'),
    inputArquivoJson: document.getElementById('input-arquivo-json'),
    alertaJson: document.getElementById('alerta-json'),
    textoAlertaJson: document.getElementById('texto-alerta-json'),
    editorJsonTextarea: document.getElementById('editor-json-textarea')
  };

  let ultimaAnalise = null;
  let ultimoResultadoConversao = null;
  let timerFeedbackCopia = null;
  let controladorPartitura = null;
  let dragAcordeOrigemIndex = null;
  let tapTemposEditor = [];
  let ultimoBeatAtivo = -1;

  function obterNomeAndamento(bpm) {
    if (bpm < 60) return 'Largo';
    if (bpm < 76) return 'Adagio';
    if (bpm < 100) return 'Andante';
    if (bpm < 120) return 'Moderato';
    if (bpm < 160) return 'Allegro';
    return 'Presto';
  }

  function limparDestaqueBeatsMetronomo() {
    ultimoBeatAtivo = -1;
    if (!el.inspetorMetronomoBeats) return;
    el.inspetorMetronomoBeats.querySelectorAll('.metro-beat-cell.is-active').forEach((cell) => {
      cell.classList.remove('is-active');
    });
  }

  function destacarBeatMetronomo(beatIdx) {
    ultimoBeatAtivo = beatIdx;
    if (!el.inspetorMetronomoBeats) return;
    const cells = el.inspetorMetronomoBeats.querySelectorAll('.metro-beat-cell');
    cells.forEach((cell, idx) => {
      cell.classList.toggle('is-active', idx === beatIdx);
    });
  }

  function renderizarCelulasBeatMetronomo() {
    if (!el.inspetorMetronomoBeats) return;
    const total = normalizarCompassoEditor(state.compassoEditor);
    const atuais = el.inspetorMetronomoBeats.querySelectorAll('.metro-beat-cell');
    if (atuais.length === total) return;
    el.inspetorMetronomoBeats.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const cell = document.createElement('div');
      cell.className = `metro-beat-cell tabular${i === 0 ? ' is-accent' : ''}${i === ultimoBeatAtivo ? ' is-active' : ''}`;
      cell.textContent = String(i + 1);
      cell.setAttribute('aria-hidden', 'true');
      el.inspetorMetronomoBeats.appendChild(cell);
    }
  }

  function atualizarUiMetronomoInspetor() {
    const bpm = normalizarBpmEditor(state.bpmEditor);
    const compasso = normalizarCompassoEditor(state.compassoEditor);
    const ativoNaSeq = Boolean(state.metronomoEditor);
    const pulsoAtivo = metronomoLivreAtivo();

    if (el.inspetorMetronomoInfo) {
      el.inspetorMetronomoInfo.textContent = `${obterNomeAndamento(bpm)} · ${bpm} BPM`;
    }
    if (el.inputEditorBpm && document.activeElement !== el.inputEditorBpm) {
      el.inputEditorBpm.value = String(bpm);
    }
    if (el.sliderInspetorBpm && document.activeElement !== el.sliderInspetorBpm) {
      el.sliderInspetorBpm.value = String(bpm);
    }
    if (el.inputInspetorBpm && document.activeElement !== el.inputInspetorBpm) {
      el.inputInspetorBpm.value = String(bpm);
    }
    if (el.btnInspetorMetronomo) {
      el.btnInspetorMetronomo.classList.toggle('active', ativoNaSeq);
      el.btnInspetorMetronomo.setAttribute('aria-pressed', String(ativoNaSeq));
      el.btnInspetorMetronomo.textContent = ativoNaSeq ? 'Clique na sequência: On' : 'Clique na sequência: Off';
    }
    if (el.btnInspetorMetronomoOuvir) {
      el.btnInspetorMetronomoOuvir.classList.toggle('active', pulsoAtivo);
      el.btnInspetorMetronomoOuvir.setAttribute('aria-pressed', String(pulsoAtivo));
      el.btnInspetorMetronomoOuvir.textContent = pulsoAtivo ? 'Parar pulso' : 'Tocar pulso';
    }
    if (el.inspetorMetronomoCompasso) {
      el.inspetorMetronomoCompasso.querySelectorAll('.ext-btn[data-metro-beats]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.metroBeats) === compasso);
      });
    }
    renderizarCelulasBeatMetronomo();
  }

  function definirBpmEditorSincronizado(valor, { atualizarJson = true } = {}) {
    const novoBpm = normalizarBpmEditor(valor);
    state.bpmEditor = novoBpm;
    if (metronomoLivreAtivo()) {
      atualizarMetronomoLivre({ bpm: novoBpm });
    }
    atualizarUiMetronomoInspetor();
    if (atualizarJson) {
      salvarEstadoLocal(state);
      if (ultimaAnalise && ultimoResultadoConversao) {
        atualizarPainelJson(ultimaAnalise, ultimoResultadoConversao, false);
      }
    }
  }

  function atualizarCorBarraSistema() {
    if (!el.metaThemeColor) return;
    if (state.tema === 'minimalista') {
      el.metaThemeColor.setAttribute('content', '#FAFAFA');
      return;
    }
    if (state.tema === 'futurista') {
      el.metaThemeColor.setAttribute('content', '#060A13');
      return;
    }
    if (state.tema === 'liquid-glass') {
      el.metaThemeColor.setAttribute('content', '#E6EFFA');
      return;
    }
    if (state.paginaAtiva === 'identificador') {
      el.metaThemeColor.setAttribute('content', state.tema === 'escuro' ? '#12263A' : '#DFF0FD');
    } else {
      el.metaThemeColor.setAttribute('content', state.tema === 'escuro' ? '#0F1217' : '#F6F5F0');
    }
  }

  function aplicarTema(tema) {
    state.tema = normalizarTema(tema);
    if (state.tema === 'escuro') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else if (state.tema === 'minimalista') {
      document.documentElement.setAttribute('data-theme', 'minimalist');
    } else if (state.tema === 'futurista') {
      document.documentElement.setAttribute('data-theme', 'futuristic');
    } else if (state.tema === 'liquid-glass') {
      document.documentElement.setAttribute('data-theme', 'liquid-glass');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (el.seletorTema) {
      el.seletorTema.value = state.tema;
    }
    atualizarCorBarraSistema();
  }

  function renderizarEditorSemTecladoVirtual(texto) {
    if (el.inputGraus && document.activeElement === el.inputGraus) {
      el.inputGraus.blur();
    }
    renderizarEditorRico(el.inputGraus, texto, null, false);
  }

  function construirBotoesTonalidade() {
    el.gridNaturais.innerHTML = '';
    NOTAS_NATURAIS.forEach((nota) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-btn';
      btn.dataset.key = nota;
      btn.textContent = nota;
      btn.addEventListener('click', () => selecionarTonalidade(nota));
      el.gridNaturais.appendChild(btn);
    });

    el.gridAcidentes.innerHTML = '';
    NOTAS_ACIDENTES.forEach((nota) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-btn key-btn-enharmonic';
      btn.dataset.key = nota;
      btn.textContent = nota;
      btn.addEventListener('click', () => selecionarTonalidade(nota));
      el.gridAcidentes.appendChild(btn);
    });
  }

  function obterContextoTonalAtivo() {
    return resolverContextoTonal(state.tonalidade, state.preferenciaAcidentes);
  }

  /**
   * Converte cifras de acordes/notas (ex.: E7 em A -> 57) para tokens de grau no texto.
   * Quando apenasFinalizados = true, só converte tokens seguidos por separador
   * (ou somente por espaço/tab quando somenteEspaco = true).
   */
  function converterTextoAcordesEmGraus(texto, opcoes = {}) {
    const {
      apenasFinalizados = true,
      somenteEspaco = false,
      caretOffset = null
    } = opcoes;
    const original = typeof texto === 'string' ? texto : '';
    if (!original) {
      return { texto: original, caretOffset, alterou: false };
    }

    const contexto = obterContextoTonalAtivo();
    let novoTexto = '';
    let cursorNovo = caretOffset;
    let deltaAcumulado = 0;
    let alterou = false;
    let ultimoFim = 0;

    const regex = /(\S+)(\s*)/g;
    let match = regex.exec(original);
    while (match !== null) {
      const inicioToken = match.index;
      if (inicioToken > ultimoFim) {
        novoTexto += original.slice(ultimoFim, inicioToken);
      }

      const bruto = match[1];
      const espacos = match[2] || '';
      const fimToken = inicioToken + bruto.length;
      const finalizado = somenteEspaco
        ? /[ \t\u00A0]/.test(espacos)
        : espacos.length > 0;

      let substituido = bruto;
      if (!apenasFinalizados || finalizado) {
        const grauConvertido = state.modoEntradaEditor === 'acordes'
          ? converterCifraAcordeParaTokenGrau(bruto, contexto)
          : null;
        if (grauConvertido) {
          const analisado = analisarToken(grauConvertido);
          if (analisado && analisado.valido) {
            substituido = grauConvertido;
            alterou = true;
          }
        } else {
          // Normaliza '#' antes do número (ex.: #6m -> 6#m, #4 -> 4#, 1/#4 -> 1/4#)
          const analisadoGrau = analisarToken(bruto);
          if (
            analisadoGrau &&
            analisadoGrau.valido &&
            (analisadoGrau.alteracaoGrau === '#' ||
              (analisadoGrau.baixo && analisadoGrau.baixo.tipo === 'grau' && analisadoGrau.baixo.alteracao === '#'))
          ) {
            const normalizado = montarTokenAcorde({
              alteracaoGrau: analisadoGrau.alteracaoGrau,
              grau: analisadoGrau.grau,
              sufixoQualidade: analisadoGrau.sufixoQualidade,
              extensao: analisadoGrau.extensao,
              baixo: analisadoGrau.baixo
            });
            if (normalizado !== bruto) {
              substituido = normalizado;
              alterou = true;
            }
          }
        }
      }

      if (cursorNovo !== null && substituido !== bruto) {
        const diff = substituido.length - bruto.length;
        if (caretOffset >= fimToken) {
          deltaAcumulado += diff;
        } else if (caretOffset > inicioToken) {
          const relativo = Math.min(caretOffset - inicioToken, substituido.length);
          cursorNovo = inicioToken + deltaAcumulado + relativo;
        }
      }

      novoTexto += substituido + espacos;
      ultimoFim = fimToken + espacos.length;
      match = regex.exec(original);
    }

    if (ultimoFim < original.length) {
      novoTexto += original.slice(ultimoFim);
    }

    if (caretOffset !== null && alterou) {
      const ajustado = cursorNovo === caretOffset ? caretOffset + deltaAcumulado : cursorNovo;
      cursorNovo = Math.max(0, Math.min(novoTexto.length, ajustado));
    }

    return { texto: novoTexto, caretOffset: cursorNovo, alterou };
  }

  function aplicarModoEntradaEditor() {
    const ehAcordes = state.modoEntradaEditor === 'acordes';

    if (el.switchModoEntrada) {
      el.switchModoEntrada.querySelectorAll('.seg-btn[data-input-mode]').forEach((btn) => {
        const ativo = btn.dataset.inputMode === state.modoEntradaEditor;
        btn.classList.toggle('active', ativo);
        btn.setAttribute('aria-pressed', String(ativo));
      });
    }

    if (el.inputGraus) {
      el.inputGraus.dataset.placeholder = ehAcordes
        ? 'Ex.: C Dm Em F ou E7'
        : 'Ex.: 1 3m 3 37';
    }

    if (el.editorInputCaption) {
      el.editorInputCaption.textContent = ehAcordes
        ? 'Digite acordes/notas (ex.: E7 em A) · Ao dar espaço, converte para graus (5⁷) no editor'
        : 'Espaço encerra o acorde · Enter quebra a linha · Texto após o grau fica em sobrescrito automático';
    }

    construirTecladoGraus();
  }

  function construirTecladoGraus() {
    if (!el.tecladoGraus) return;
    const ehAcordes = state.modoEntradaEditor === 'acordes';
    el.tecladoGraus.classList.toggle('is-chords-mode', ehAcordes);
    el.tecladoGraus.setAttribute(
      'aria-label',
      ehAcordes
        ? 'Teclado de notas fundamentais de C a B'
        : 'Teclado numérico de graus 1 a 13'
    );
    el.tecladoGraus.innerHTML = '';

    if (ehAcordes) {
      const notas = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
      notas.forEach((nota) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pad-btn pad-btn-note';
        btn.textContent = nota;
        btn.setAttribute('aria-label', `Nota ou acorde ${nota}`);
        btn.addEventListener('click', () => {
          if (state.tokenSelecionadoIndex !== null) {
            state.entradaTexto = substituirTokenPorIndice(
              state.entradaTexto,
              state.tokenSelecionadoIndex,
              nota
            );
            state.tokenSelecionadoIndex = null;
          } else {
            state.entradaTexto = inserirGrauNoTexto(state.entradaTexto, nota);
          }
          renderizarEditorSemTecladoVirtual(state.entradaTexto);
          sincronizarTudo();
        });
        el.tecladoGraus.appendChild(btn);
      });
    } else {
      for (let g = 1; g <= 13; g += 1) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = g > 7 ? 'pad-btn pad-btn-ext' : 'pad-btn';
        btn.textContent = String(g);
        btn.setAttribute('aria-label', `Grau ${g}`);
        btn.addEventListener('click', () => {
          if (state.tokenSelecionadoIndex !== null) {
            state.entradaTexto = substituirTokenPorIndice(
              state.entradaTexto,
              state.tokenSelecionadoIndex,
              g
            );
            state.tokenSelecionadoIndex = null;
          } else {
            state.entradaTexto = inserirGrauNoTexto(state.entradaTexto, g);
          }
          renderizarEditorSemTecladoVirtual(state.entradaTexto);
          sincronizarTudo();
        });
        el.tecladoGraus.appendChild(btn);
      }
    }

    const btnApagar = document.createElement('button');
    btnApagar.type = 'button';
    btnApagar.className = 'pad-btn pad-btn-back';
    btnApagar.textContent = '⌫';
    btnApagar.setAttribute('aria-label', 'Apagar último caractere');
    btnApagar.addEventListener('click', () => {
      state.tokenSelecionadoIndex = null;
      state.entradaTexto = apagarUltimoCaractere(state.entradaTexto);
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
    });
    el.tecladoGraus.appendChild(btnApagar);
  }

  function selecionarTonalidade(novaTonalidade) {
    state.tonalidade = novaTonalidade;
    sincronizarTudo();
  }

  function formatarTextoArmadura(contexto) {
    const { armadura, tonalidadeEfetiva } = contexto;
    if (armadura.quantidade === 0) {
      return `${tonalidadeEfetiva} maior · 0 acidentes`;
    }
    const tipoTexto = armadura.tipo === 'sustenidos'
      ? (armadura.quantidade === 1 ? 'sustenido' : 'sustenidos')
      : (armadura.quantidade === 1 ? 'bemol' : 'bemóis');
    return `${tonalidadeEfetiva} maior · ${armadura.quantidade} ${tipoTexto} (${armadura.acidentes.join(', ')})`;
  }

  function atualizarPainelJson(analise, resultadoConversao, preservarTextoManual) {
    const objeto = construirObjetoJson(
      {
        nomeProgresso: state.nomeProgresso,
        tonalidade: state.tonalidade,
        preferenciaAcidentes: state.preferenciaAcidentes,
        modoToquePadrao: state.modoToquePadrao,
        modosToquePorIndice: state.modosToquePorIndice,
        temposPorIndice: state.temposPorIndice,
        ritornelosPorIndice: state.ritornelosPorIndice,
        bpmEditor: state.bpmEditor,
        metronomoEditor: state.metronomoEditor,
        compassoEditor: state.compassoEditor,
        loopInfinitoEditor: state.loopInfinitoEditor
      },
      resultadoConversao
    );

    if (!preservarTextoManual) {
      el.editorJsonTextarea.value = formatarObjetoJson(objeto);
      el.alertaJson.classList.add('hidden');
      const total = analise.tokensValidosPlanos.length;
      el.statusJson.textContent = `Sincronizado · ${total} ${total === 1 ? 'acorde' : 'acordes'}`;
      el.statusJson.className = 'meta-inline status-ok';
    }
  }

  function renderizarInspetor(acordes) {
    if (
      state.acordeInspecionadoIndex === null ||
      state.acordeInspecionadoIndex < 0 ||
      state.acordeInspecionadoIndex >= acordes.length
    ) {
      state.acordeInspecionadoIndex = null;
      el.inspetor.classList.add('hidden');
      if (el.btnAcordeDuplicar) {
        el.btnAcordeDuplicar.disabled = true;
        el.btnAcordeDuplicar.title = 'Selecione um acorde para duplicar';
      }
      if (el.btnAcordeExcluir) {
        el.btnAcordeExcluir.disabled = true;
        el.btnAcordeExcluir.title = 'Selecione um acorde para excluir';
      }
      return;
    }

    const idx = state.acordeInspecionadoIndex;
    const item = acordes[idx];
    el.inspetor.classList.remove('hidden');

    if (el.btnAcordeDuplicar) {
      el.btnAcordeDuplicar.disabled = false;
      el.btnAcordeDuplicar.title = `Duplicar ${item.acorde} logo após`;
    }
    if (el.btnAcordeExcluir) {
      el.btnAcordeExcluir.disabled = false;
      el.btnAcordeExcluir.title = `Excluir ${item.acorde}`;
    }

    const oitavaAcorde = normalizarOitava(item.oitavaAudio);
    el.inspetorTitulo.textContent = `${item.acorde} (entrada: "${item.token}")`;
    el.inspetorFuncao.textContent = `${item.grau}º grau (${item.romano} · ${item.funcao} · Oitava ${oitavaAcorde} · linha ${item.linha})`;
    el.inspetorTriade.textContent = item.detalhes.triade.join(' · ');

    if (el.btnAcordeMoverEsq) {
      el.btnAcordeMoverEsq.disabled = idx <= 0;
    }
    if (el.btnAcordeMoverDir) {
      el.btnAcordeMoverDir.disabled = idx >= acordes.length - 1;
    }

    const tokValido = ultimaAnalise && ultimaAnalise.tokensValidosPlanos
      ? ultimaAnalise.tokensValidosPlanos[idx]
      : null;
    const ctxTonal = ultimoResultadoConversao ? ultimoResultadoConversao.contexto : null;
    const estruturaDiat = obterEstruturaDiatonicaDoGrau(item.grau);
    const accAtual = tokValido ? (tokValido.alteracaoGrau || '') : '';
    const qualSufixoAtual = tokValido ? (tokValido.sufixoQualidade || '') : (item.sufixoQualidade || '');
    const estaAlterado = Boolean(accAtual) || item.qualidade !== estruturaDiat.qualidade;
    const notaNaturalEscala = ctxTonal ? ctxTonal.escalaNotas[(item.grau - 1) % 7] : null;
    const extSob = item.extensaoSobrescrito || '';

    if (el.inspetorAlteracaoInfo) {
      if (!estaAlterado) {
        el.inspetorAlteracaoInfo.textContent = 'Diatônico';
      } else {
        const partes = [];
        if (accAtual === '#') partes.push('Sustenido (#)');
        else if (accAtual === 'b') partes.push('Bemolizado (b)');
        if (item.qualidade !== estruturaDiat.qualidade) {
          partes.push(item.qualidade.charAt(0).toUpperCase() + item.qualidade.slice(1));
        }
        el.inspetorAlteracaoInfo.textContent = `Fora do campo · ${partes.join(' · ')}`;
      }
    }
    if (el.btnRestaurarGrau) {
      el.btnRestaurarGrau.classList.toggle('hidden', !estaAlterado);
    }
    if (el.inspetorAcidenteBotoes && notaNaturalEscala && ctxTonal) {
      const simbolosAcc = { b: '♭', '': '♮', '#': '♯' };
      el.inspetorAcidenteBotoes.querySelectorAll('.ext-btn[data-acc]').forEach((btn) => {
        const acc = btn.dataset.acc || '';
        btn.classList.toggle('active', acc === accAtual);
        const notaPrev = acc
          ? alterarNotaCromaticamente(notaNaturalEscala, acc, ctxTonal.preferencia)
          : notaNaturalEscala.nota;
        btn.textContent = `${simbolosAcc[acc]} ${notaPrev}${qualSufixoAtual}${extSob}`;
      });
    }
    if (el.inspetorQualidadeBotoes) {
      const rotulosQual = { '': 'Maior', m: 'Menor', '°': 'Dim', '+': 'Aum' };
      el.inspetorQualidadeBotoes.querySelectorAll('.ext-btn[data-qual-suffix]').forEach((btn) => {
        const suf = btn.dataset.qualSuffix || '';
        const ativo = suf === qualSufixoAtual || (suf === '°' && qualSufixoAtual === 'ø');
        btn.classList.toggle('active', ativo);
        btn.textContent = `${rotulosQual[suf]} · ${item.fundamental}${suf}`;
      });
    }

    const tempoAtual = normalizarTempoAcorde(state.temposPorIndice[idx]);
    if (el.inspetorTempoInfo) {
      el.inspetorTempoInfo.textContent = obterRotuloCompletoTempo(tempoAtual);
    }
    if (el.inspetorTempoBotoes) {
      el.inspetorTempoBotoes.querySelectorAll('.ext-btn[data-tempo-dur]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tempoDur === tempoAtual.duration);
      });
    }
    if (el.btnInspetorPonto) {
      el.btnInspetorPonto.classList.toggle('active', Boolean(tempoAtual.dotted));
    }

    const ritAtual = normalizarRitorneloAcorde(state.ritornelosPorIndice[idx]);
    const temAlgumRitornelo = state.ritornelosPorIndice.some((r) => r && (r.inicio || r.fim));
    if (el.inspetorRitorneloInfo) {
      el.inspetorRitorneloInfo.textContent = obterResumoRitornelo(ritAtual);
    }
    if (el.btnRitorneloInicio) {
      el.btnRitorneloInicio.classList.toggle('active', ritAtual.inicio);
      el.btnRitorneloInicio.setAttribute('aria-pressed', String(ritAtual.inicio));
    }
    if (el.btnRitorneloFim) {
      el.btnRitorneloFim.classList.toggle('active', ritAtual.fim);
      el.btnRitorneloFim.setAttribute('aria-pressed', String(ritAtual.fim));
    }
    if (el.inspetorRitorneloBotoes) {
      el.inspetorRitorneloBotoes.querySelectorAll('.ext-btn[data-rit-reps]').forEach((btn) => {
        const ativo = ritAtual.fim && ritAtual.repeticoes === Number(btn.dataset.ritReps);
        btn.classList.toggle('active', ativo);
      });
    }
    if (el.btnRitorneloLimpar) {
      el.btnRitorneloLimpar.classList.toggle('hidden', !temAlgumRitornelo);
    }

    atualizarUiMetronomoInspetor();

    if (el.inspetorOitavaInfo) {
      el.inspetorOitavaInfo.textContent = `${item.fundamental}${oitavaAcorde}`;
    }
    if (el.inspetorOitavaBotoes) {
      el.inspetorOitavaBotoes.querySelectorAll('.ext-btn[data-octave]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.octave) === oitavaAcorde);
      });
    }

    if (el.inspetorNotasOitavas) {
      el.inspetorNotasOitavas.innerHTML = '';
      const notasDetalhadas = Array.isArray(item.notasDetalhadas) ? item.notasDetalhadas : [];
      const temNotaAlterada = notasDetalhadas.some((n) => n.deltaOitava !== 0);

      if (el.btnResetarOitavasNotas) {
        el.btnResetarOitavasNotas.classList.toggle('hidden', !temNotaAlterada);
      }

      notasDetalhadas.forEach((notaItem, idxNota) => {
        const chip = document.createElement('div');
        chip.className = 'note-octave-chip';
        if (notaItem.deltaOitava !== 0) {
          chip.classList.add('is-shifted');
        }

        const btnNota = document.createElement('button');
        btnNota.type = 'button';
        btnNota.className = 'note-octave-play';
        btnNota.setAttribute('aria-label', `Ouvir nota ${notaItem.nota}${notaItem.oitava} (${notaItem.papel})`);
        btnNota.addEventListener('click', () => {
          tocarFrequencias([notaItem.frequencia], {
            duracao: 0.75,
            modoToque: 'junto'
          });
        });

        const nomeEl = document.createElement('span');
        nomeEl.className = 'note-octave-name';
        nomeEl.textContent = `${notaItem.nota}${notaItem.oitava}`;

        const papelEl = document.createElement('span');
        papelEl.className = 'note-octave-role';
        papelEl.textContent = notaItem.papel;

        btnNota.appendChild(nomeEl);
        btnNota.appendChild(papelEl);

        const stepper = document.createElement('div');
        stepper.className = 'note-octave-stepper';

        const btnMenos = document.createElement('button');
        btnMenos.type = 'button';
        btnMenos.className = 'note-octave-step-btn';
        btnMenos.textContent = '−';
        btnMenos.setAttribute('aria-label', `Descer uma oitava na nota ${notaItem.nota}`);
        btnMenos.disabled = notaItem.midi - 12 < 24 || notaItem.deltaOitava <= -3;

        const valEl = document.createElement('span');
        valEl.className = 'note-octave-val tabular';
        valEl.textContent = `${notaItem.oitava}ª`;

        const btnMais = document.createElement('button');
        btnMais.type = 'button';
        btnMais.className = 'note-octave-step-btn';
        btnMais.textContent = '+';
        btnMais.setAttribute('aria-label', `Subir uma oitava na nota ${notaItem.nota}`);
        btnMais.disabled = notaItem.midi + 12 > 108 || notaItem.deltaOitava >= 3;

        const alterarNotaOitava = (passo) => {
          const idxAcorde = state.acordeInspecionadoIndex;
          if (idxAcorde === null || !ultimoResultadoConversao) return;
          const listaAtual = normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idxAcorde]);
          while (listaAtual.length <= idxNota) {
            listaAtual.push(0);
          }
          listaAtual[idxNota] = normalizarDeltaOitavaNota(notaItem.deltaOitava + passo);
          state.oitavasNotasPorIndice[idxAcorde] = listaAtual;
          sincronizarTudo();
          const atualizado = ultimoResultadoConversao.acordes[idxAcorde];
          if (atualizado) {
            const freqs = state.extensaoInspecionada === 'triade'
              ? atualizado.frequencias
              : obterFrequenciasExtensaoInspetor(atualizado, state.extensaoInspecionada);
            tocarFrequencias(freqs, {
              modoToque: obterModoToqueDoIndice(idxAcorde)
            });
          }
        };

        btnMenos.addEventListener('click', () => alterarNotaOitava(-1));
        btnMais.addEventListener('click', () => alterarNotaOitava(1));

        stepper.appendChild(btnMenos);
        stepper.appendChild(valEl);
        stepper.appendChild(btnMais);

        chip.appendChild(btnNota);
        chip.appendChild(stepper);
        el.inspetorNotasOitavas.appendChild(chip);
      });
    }

    const modoIndividual = state.modosToquePorIndice[state.acordeInspecionadoIndex] || '';
    if (el.inspetorModoToqueInfo) {
      el.inspetorModoToqueInfo.textContent = modoIndividual
        ? obterRotuloModoToque(modoIndividual)
        : `Padrão (${obterRotuloModoToque(state.modoToquePadrao)})`;
    }
    if (el.inspetorModoToqueBotoes) {
      el.inspetorModoToqueBotoes.querySelectorAll('.ext-btn[data-play-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.playMode === modoIndividual);
      });
    }

    const botoesExt = el.inspetorExtBotoes.querySelectorAll('.ext-btn');
    botoesExt.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ext === state.extensaoInspecionada);
    });

    const cifraExtendida = aplicarExtensaoAoAcorde(
      item.acordeBase,
      item.qualidade,
      item.detalhes,
      state.extensaoInspecionada
    );

    if (state.extensaoInspecionada === 'triade') {
      const notaModo = item.qualidade === 'maior' && !item.ehDiatonicoNatural
        ? ` Terça maior aplicada sobre o ${item.grau}º grau.`
        : item.extensao
          ? ` Extensão "${item.extensao}" aplicada sobre ${item.acordeBase}.`
          : '';
      el.inspetorExtResultado.textContent = `Tríade base: ${item.acordeBase}.${notaModo}`;
    } else {
      const mapaRotulo = {
        '7a': `7ª (${item.detalhes.extensoes['7a'].nota})`,
        '9a': `9ª (${item.detalhes.extensoes['9a'].nota})`,
        '11a': `11ª (${item.detalhes.extensoes['11a'].nota})`,
        '13a': `13ª (${item.detalhes.extensoes['13a'].nota})`
      };
      el.inspetorExtResultado.textContent = `Extensão diatônica de ${mapaRotulo[state.extensaoInspecionada]}: ${cifraExtendida}`;
    }
  }

  function renderizarTokensEditaveis(analise) {
    const { linhas, tokensPlanos, tokensValidosPlanos } = analise;
    el.listaTokens.innerHTML = '';

    if (
      state.tokenSelecionadoIndex !== null &&
      state.tokenSelecionadoIndex >= tokensPlanos.length
    ) {
      state.tokenSelecionadoIndex = null;
    }

    const total = tokensValidosPlanos.length;
    el.contagemTokens.textContent = `${total} ${total === 1 ? 'acorde válido' : 'acordes válidos'}`;

    if (tokensPlanos.length === 0) {
      const vazio = document.createElement('span');
      vazio.className = 'meta-inline';
      vazio.textContent = 'Nenhum acorde inserido ainda.';
      el.listaTokens.appendChild(vazio);
      el.barraAcoesToken.classList.add('hidden');
      el.modoInsercaoLabel.textContent = 'Toque para adicionar';
      return;
    }

    linhas.forEach((linha, idxLinha) => {
      if (idxLinha > 0) {
        const quebra = document.createElement('div');
        quebra.className = 'seq-line-break';
        quebra.setAttribute('aria-hidden', 'true');
        el.listaTokens.appendChild(quebra);
      }

      linha.tokens.forEach((tok) => {
        const ehPreviaAcordeValido = Boolean(tok.previaAcordeValido);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'seq-chip';
        if (!tok.valido && !ehPreviaAcordeValido) chip.classList.add('invalid');
        if (state.tokenSelecionadoIndex === tok.indiceGlobal) chip.classList.add('selected');
        preencherTokenComSobrescrito(chip, tok.bruto);
        chip.setAttribute('aria-label', `Linha ${tok.numeroLinha}, acorde ${tok.bruto}`);
        chip.addEventListener('click', () => {
          state.tokenSelecionadoIndex = state.tokenSelecionadoIndex === tok.indiceGlobal
            ? null
            : tok.indiceGlobal;
          renderizarTokensEditaveis(analise);
        });
        el.listaTokens.appendChild(chip);
      });
    });

    const ehAcordes = state.modoEntradaEditor === 'acordes';
    if (state.tokenSelecionadoIndex !== null) {
      const sel = tokensPlanos[state.tokenSelecionadoIndex];
      el.barraAcoesToken.classList.remove('hidden');
      el.tokenSelecionadoInfo.textContent = `Linha ${sel.numeroLinha} · "${sel.bruto}"`;
      el.modoInsercaoLabel.textContent = ehAcordes
        ? `Toque em C–B para substituir "${sel.bruto}"`
        : `Toque em 1–13 para substituir "${sel.bruto}"`;
      el.btnMoverEsq.disabled = state.tokenSelecionadoIndex === 0;
      el.btnMoverDir.disabled = state.tokenSelecionadoIndex === tokensPlanos.length - 1;
    } else {
      el.barraAcoesToken.classList.add('hidden');
      el.modoInsercaoLabel.textContent = ehAcordes
        ? 'Modo acordes · espaço converte'
        : 'Toque para adicionar';
    }
  }

  function sincronizarTudo(opcoes = {}) {
    const { preservarJsonManual = false } = opcoes;

    document.querySelectorAll('.key-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.key === state.tonalidade);
    });

    el.grupoPreferencia.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pref === state.preferenciaAcidentes);
    });

    const analiseBruta = analisarEntradaMultilinha(state.entradaTexto);
    const ehModoAcordes = state.modoEntradaEditor === 'acordes';
    const contextoPreview = ehModoAcordes ? obterContextoTonalAtivo() : null;

    let analise = analiseBruta;
    let linhasParaConversao = analiseBruta.linhas;

    if (ehModoAcordes) {
      const tokensValidosPlanosPreview = [];
      const invalidosPreview = [];
      const tokensPlanosPreview = [];

      const linhasPreview = analiseBruta.linhas.map((linha) => {
        const tokensLinha = [];
        const tokensValidosLinha = [];

        linha.tokens.forEach((tok) => {
          if (tok.valido) {
            tokensLinha.push(tok);
            tokensValidosLinha.push(tok);
            tokensPlanosPreview.push(tok);
            tokensValidosPlanosPreview.push(tok);
            return;
          }

          const tokenGrau = converterCifraAcordeParaTokenGrau(tok.bruto, contextoPreview);
          const convertido = tokenGrau ? analisarToken(tokenGrau) : null;
          if (convertido && convertido.valido) {
            const tokChip = { ...tok, previaAcordeValido: true };
            const tokConv = {
              ...convertido,
              indiceGlobal: tok.indiceGlobal,
              numeroLinha: tok.numeroLinha
            };
            tokensLinha.push(tokChip);
            tokensValidosLinha.push(tokConv);
            tokensPlanosPreview.push(tokChip);
            tokensValidosPlanosPreview.push(tokConv);
            return;
          }

          tokensLinha.push(tok);
          tokensPlanosPreview.push(tok);
          invalidosPreview.push(tok);
        });

        return {
          numeroLinha: linha.numeroLinha,
          tokens: tokensLinha,
          tokensValidos: tokensValidosLinha
        };
      });

      linhasParaConversao = linhasPreview;
      analise = {
        linhas: linhasPreview,
        tokensPlanos: tokensPlanosPreview,
        tokensValidosPlanos: tokensValidosPlanosPreview,
        invalidos: invalidosPreview,
        valido: invalidosPreview.length === 0
      };
    }

    ultimaAnalise = analise;
    const totalValidos = analise.tokensValidosPlanos.length;
    state.oitavasPorIndice = Array.from({ length: totalValidos }, (_, idx) =>
      normalizarOitava(state.oitavasPorIndice[idx])
    );
    state.oitavasNotasPorIndice = Array.from({ length: totalValidos }, (_, idx) =>
      normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idx])
    );
    state.modosToquePorIndice = Array.from({ length: totalValidos }, (_, idx) => {
      const m = state.modosToquePorIndice[idx];
      return m ? normalizarModoToque(m) : '';
    });
    state.temposPorIndice = Array.from({ length: totalValidos }, (_, idx) =>
      normalizarTempoAcorde(state.temposPorIndice[idx])
    );
    state.ritornelosPorIndice = Array.from({ length: totalValidos }, (_, idx) =>
      normalizarRitorneloAcorde(state.ritornelosPorIndice[idx])
    );
    state.bpmEditor = normalizarBpmEditor(state.bpmEditor);
    state.compassoEditor = normalizarCompassoEditor(state.compassoEditor);
    atualizarUiMetronomoInspetor();

    const conversao = converterLinhasTokens(
      linhasParaConversao,
      state.tonalidade,
      state.preferenciaAcidentes,
      state.oitavasPorIndice,
      state.oitavasNotasPorIndice,
      state.ritornelosPorIndice
    );
    ultimoResultadoConversao = conversao;
    renderizarEditorDedilhado();

    el.resumoArmadura.textContent = formatarTextoArmadura(conversao.contexto);
    el.textoEscalaNotas.textContent = `Escala: ${conversao.contexto.escalaNotas.map((n) => n.nota).join(' · ')}`;
    if (conversao.contexto.observacao) {
      el.avisoEnarmonia.textContent = conversao.contexto.observacao;
      el.avisoEnarmonia.classList.remove('hidden');
    } else {
      el.avisoEnarmonia.classList.add('hidden');
    }

    if (!analise.valido) {
      const listaInvalidos = analise.invalidos.map((item) => item.bruto).join(', ');
      el.textoAlertaEntrada.textContent = ehModoAcordes
        ? `Tokens inválidos ignorados: ${listaInvalidos}. Use acordes/notas (ex.: C, Dm, Em, F, E7, F#m7, Bb) ou graus de 1 a 13.`
        : `Tokens inválidos ignorados: ${listaInvalidos}. Use grau de 1 a 13 com modificadores opcionais (ex.: 3, 3m, 37, 17M, 7°) separados por espaços.`;
      el.alertaEntrada.classList.remove('hidden');
      el.inputGraus.classList.add('has-error');
    } else {
      el.alertaEntrada.classList.add('hidden');
      el.inputGraus.classList.remove('has-error');
    }

    renderizarTokensEditaveis(analise);

    el.areaAcordes.innerHTML = '';
    const qtd = conversao.acordes.length;
    const qtdLinhas = conversao.linhas.length;
    const temRitorneloAtivo = state.ritornelosPorIndice.some((r) => r && (r.inicio || r.fim));
    if (el.btnRitorneloSequencia) {
      el.btnRitorneloSequencia.classList.toggle('active', temRitorneloAtivo);
      el.btnRitorneloSequencia.disabled = qtd === 0;
      el.btnRitorneloSequencia.setAttribute('aria-pressed', String(temRitorneloAtivo));
    }
    if (el.btnLoopSequencia) {
      const loopAtivo = Boolean(state.loopInfinitoEditor);
      el.btnLoopSequencia.classList.toggle('active', loopAtivo);
      el.btnLoopSequencia.disabled = qtd === 0;
      el.btnLoopSequencia.setAttribute('aria-pressed', String(loopAtivo));
      el.btnLoopSequencia.textContent = loopAtivo ? '∞ Loop: On' : '∞ Loop';
    }
    const seqExpandida = temRitorneloAtivo
      ? expandirItensComRitornelo(
          conversao.acordes.map((a, idx) => ({
            ...a,
            duracaoTempos: calcularDuracaoEvento(state.temposPorIndice[idx])
          }))
        )
      : null;
    const totalTemposSeq = state.temposPorIndice.reduce((acc, t) => acc + calcularDuracaoEvento(t), 0);
    const totalTemposStr = Number.isInteger(totalTemposSeq)
      ? String(totalTemposSeq)
      : totalTemposSeq.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    const infoRitornelo = seqExpandida && seqExpandida.length > qtd
      ? ` · ${seqExpandida.length} execuções c/ ritornelo`
      : '';
    el.metaResultado.textContent = `${qtd} ${qtd === 1 ? 'acorde' : 'acordes'} · ${totalTemposStr}t${infoRitornelo} · ${qtdLinhas} ${qtdLinhas === 1 ? 'linha' : 'linhas'} · ${conversao.contexto.tonalidadeEfetiva} maior`;

    if (qtd === 0) {
      const vazio = document.createElement('div');
      vazio.className = 'chords-empty';
      vazio.textContent = 'Digite graus (ex.: 3, 3m, 37) separados por espaços e quebras de linha.';
      el.areaAcordes.appendChild(vazio);
    } else {
      let indicePlano = 0;
      conversao.linhas.forEach((linha) => {
        const linhaEl = document.createElement('div');
        linhaEl.className = 'chord-line';

        if (linha.acordes.length === 0) {
          linhaEl.classList.add('chord-line-empty');
        } else {
          linha.acordes.forEach((item) => {
            const indiceAtual = indicePlano;
            indicePlano += 1;

            const modoIndividual = state.modosToquePorIndice[indiceAtual] || '';
            const modoEfetivo = modoIndividual || state.modoToquePadrao;
            const temNotaEditada = Array.isArray(item.oitavasNotas) && item.oitavasNotas.some((d) => d !== 0);
            const tempoAcorde = normalizarTempoAcorde(state.temposPorIndice[indiceAtual]);
            const ritAcorde = normalizarRitorneloAcorde(state.ritornelosPorIndice[indiceAtual]);

            const cardWrap = document.createElement('div');
            cardWrap.className = 'chord-token';
            cardWrap.draggable = true;
            if (state.acordeInspecionadoIndex === indiceAtual) {
              cardWrap.classList.add('active');
            }
            if (item.oitavaAudio !== OITAVA_PADRAO || modoIndividual || temNotaEditada) {
              cardWrap.classList.add('has-custom-octave');
            }
            if (!item.ehDiatonicoNatural) {
              cardWrap.classList.add('is-altered');
            }
            if (ritAcorde.inicio) {
              cardWrap.classList.add('has-ritornelo-start');
            }
            if (ritAcorde.fim) {
              cardWrap.classList.add('has-ritornelo-end');
            }
            cardWrap.dataset.chordIndex = String(indiceAtual);

            const mainBtn = document.createElement('button');
            mainBtn.type = 'button';
            mainBtn.className = 'chord-token-main';
            const ritAria = ritAcorde.inicio || ritAcorde.fim
              ? `, ${obterResumoRitornelo(ritAcorde)}`
              : '';
            const altAria = !item.ehDiatonicoNatural ? ', fora do campo harmônico' : '';
            mainBtn.setAttribute('aria-label', `${item.acorde}, tempo ${obterRotuloCompletoTempo(tempoAcorde)}, oitava ${item.oitavaAudio}, grau ${item.grau}${altAria}${ritAria}. Clique para ouvir, mover ou editar`);
            mainBtn.appendChild(criarElementoSimboloAcorde(item));

            const legenda = document.createElement('span');
            legenda.className = 'chord-quality-caption';
            const partesLegenda = [`${item.grau}º`, `Oit.${item.oitavaAudio}`];
            if (!item.ehDiatonicoNatural) {
              partesLegenda.push('Alt.');
            }
            if (temNotaEditada) {
              partesLegenda.push('Voicing');
            }
            if (modoIndividual) {
              partesLegenda.push(obterRotuloModoToque(modoIndividual));
            }
            legenda.textContent = partesLegenda.join(' · ');
            mainBtn.appendChild(legenda);

            mainBtn.addEventListener('click', () => {
              pararAudio(() => {
                if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
              });
              tocarFrequencias(item.frequencias, { modoToque: modoEfetivo });
              state.acordeInspecionadoIndex = state.acordeInspecionadoIndex === indiceAtual
                ? null
                : indiceAtual;
              sincronizarTudo({ preservarJsonManual: true });
            });

            const beatBtn = document.createElement('button');
            beatBtn.type = 'button';
            beatBtn.className = 'chord-beat-btn';
            beatBtn.title = `Tempo na partitura: ${obterRotuloCompletoTempo(tempoAcorde)}. Clique para alternar`;
            beatBtn.setAttribute('aria-label', `Alterar tempo de ${item.acorde}, atual ${obterRotuloCompletoTempo(tempoAcorde)}`);
            beatBtn.appendChild(criarSvgFiguraRitmica(tempoAcorde.duration, tempoAcorde.dotted));

            const beatTxt = document.createElement('span');
            beatTxt.className = 'chord-beat-text tabular';
            beatTxt.textContent = obterRotuloCurtoTempo(tempoAcorde);
            beatBtn.appendChild(beatTxt);

            beatBtn.addEventListener('click', (evento) => {
              evento.stopPropagation();
              const atualPos = DURACOES_CICLO.indexOf(tempoAcorde.duration);
              const proxDur = DURACOES_CICLO[(atualPos + 1) % DURACOES_CICLO.length];
              state.temposPorIndice[indiceAtual] = {
                duration: proxDur,
                dotted: tempoAcorde.dotted
              };
              state.acordeInspecionadoIndex = indiceAtual;
              pararAudio(() => {
                if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
              });
              const durSeg = Math.max(0.28, (calcularDuracaoEvento(state.temposPorIndice[indiceAtual]) * (60 / state.bpmEditor)) * 0.9);
              tocarFrequencias(item.frequencias, { duracao: durSeg, modoToque: modoEfetivo });
              sincronizarTudo();
            });

            cardWrap.addEventListener('dragstart', (evento) => {
              dragAcordeOrigemIndex = indiceAtual;
              cardWrap.classList.add('is-dragging');
              if (evento.dataTransfer) {
                evento.dataTransfer.effectAllowed = 'move';
                evento.dataTransfer.setData('text/plain', String(indiceAtual));
              }
            });

            cardWrap.addEventListener('dragover', (evento) => {
              if (dragAcordeOrigemIndex === null || dragAcordeOrigemIndex === indiceAtual) return;
              evento.preventDefault();
              if (evento.dataTransfer) {
                evento.dataTransfer.dropEffect = 'move';
              }
              cardWrap.classList.add('is-drag-over');
            });

            cardWrap.addEventListener('dragleave', () => {
              cardWrap.classList.remove('is-drag-over');
            });

            cardWrap.addEventListener('drop', (evento) => {
              evento.preventDefault();
              cardWrap.classList.remove('is-drag-over');
              if (dragAcordeOrigemIndex !== null && dragAcordeOrigemIndex !== indiceAtual) {
                const origem = dragAcordeOrigemIndex;
                dragAcordeOrigemIndex = null;
                moverAcordeConvertido(origem, indiceAtual);
              }
            });

            cardWrap.addEventListener('dragend', () => {
              dragAcordeOrigemIndex = null;
              el.areaAcordes.querySelectorAll('.chord-token').forEach((elCard) => {
                elCard.classList.remove('is-dragging', 'is-drag-over');
              });
            });

            if (ritAcorde.inicio) {
              const ritStart = document.createElement('span');
              ritStart.className = 'chord-rit-bar is-start';
              ritStart.title = 'Início de ritornelo (||:)';
              ritStart.setAttribute('aria-label', 'Início de ritornelo');
              ritStart.appendChild(criarSvgRitornelo('inicio'));
              cardWrap.appendChild(ritStart);
            }

            const bodyWrap = document.createElement('div');
            bodyWrap.className = 'chord-token-body';
            bodyWrap.appendChild(mainBtn);
            bodyWrap.appendChild(beatBtn);
            cardWrap.appendChild(bodyWrap);

            if (ritAcorde.fim) {
              const ritEndBtn = document.createElement('button');
              ritEndBtn.type = 'button';
              ritEndBtn.className = 'chord-rit-bar is-end';
              ritEndBtn.title = `Fim de ritornelo (:|| ${ritAcorde.repeticoes}×). Clique para alternar repetições`;
              ritEndBtn.setAttribute('aria-label', `Fim de ritornelo com ${ritAcorde.repeticoes} repetições. Clique para alterar`);
              ritEndBtn.appendChild(criarSvgRitornelo('fim'));
              const repSpan = document.createElement('span');
              repSpan.className = 'chord-rit-rep tabular';
              repSpan.textContent = `${ritAcorde.repeticoes}×`;
              ritEndBtn.appendChild(repSpan);
              ritEndBtn.addEventListener('click', (evento) => {
                evento.stopPropagation();
                const atual = normalizarRitorneloAcorde(state.ritornelosPorIndice[indiceAtual]);
                const cicloReps = [2, 3, 4];
                const idxCiclo = cicloReps.indexOf(atual.repeticoes);
                const proxReps = idxCiclo >= 0 ? cicloReps[(idxCiclo + 1) % cicloReps.length] : 2;
                state.ritornelosPorIndice[indiceAtual] = {
                  inicio: atual.inicio,
                  fim: true,
                  repeticoes: proxReps
                };
                state.acordeInspecionadoIndex = indiceAtual;
                sincronizarTudo();
              });
              cardWrap.appendChild(ritEndBtn);
            }

            linhaEl.appendChild(cardWrap);
          });
        }

        el.areaAcordes.appendChild(linhaEl);
      });
    }

    renderizarInspetor(conversao.acordes);

    const campo = gerarCampoHarmonicoCompleto(state.tonalidade, state.preferenciaAcidentes);
    el.faixaCampoHarmonico.innerHTML = '';
    campo.graus.forEach((g) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'diatonic-cell';
      cell.title = `Ouvir e inserir ${g.tokenDiatonico} (${g.acorde})`;
      cell.addEventListener('click', () => {
        tocarFrequencias(
          calcularFrequenciasDoAcorde({
            semitomFundamental: g.semitom,
            qualidade: g.qualidade
          })
        );
        state.entradaTexto = inserirGrauNoTexto(state.entradaTexto, g.tokenDiatonico);
        renderizarEditorSemTecladoVirtual(state.entradaTexto);
        sincronizarTudo();
      });

      const degSpan = document.createElement('span');
      degSpan.className = 'diatonic-deg';
      preencherTokenComSobrescrito(degSpan, g.tokenDiatonico);

      const chordSpan = document.createElement('span');
      chordSpan.className = 'diatonic-chord';
      chordSpan.textContent = g.acorde;

      cell.appendChild(degSpan);
      cell.appendChild(chordSpan);
      el.faixaCampoHarmonico.appendChild(cell);
    });

    atualizarPainelJson(analise, conversao, preservarJsonManual);
    salvarEstadoLocal(state);
  }

  function formatarDataHoraCurta(iso) {
    try {
      const d = new Date(iso);
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const hora = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dia}/${mes} ${hora}:${min}`;
    } catch {
      return '';
    }
  }

  function renderizarListaProgressos(lista) {
    if (!el.listaProgressosSalvos) return;
    el.listaProgressosSalvos.innerHTML = '';

    if (!lista || lista.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'saved-empty';
      vazio.textContent = 'Nenhum progresso salvo manualmente ainda. Suas alterações atuais já ficam gravadas automaticamente.';
      el.listaProgressosSalvos.appendChild(vazio);
      return;
    }

    lista.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'saved-row';

      const info = document.createElement('div');
      info.className = 'saved-info';

      const titulo = document.createElement('span');
      titulo.className = 'saved-title';
      titulo.textContent = item.nome;

      const meta = document.createElement('span');
      meta.className = 'saved-meta';
      const dataStr = formatarDataHoraCurta(item.atualizadoEm);
      const preview = item.resumoAcordes ? ` · ${item.resumoAcordes}` : '';
      meta.textContent = `${item.tonalidade} maior · ${item.totalAcordes} acordes${dataStr ? ` · ${dataStr}` : ''}${preview}`;

      info.appendChild(titulo);
      info.appendChild(meta);

      const acoes = document.createElement('div');
      acoes.className = 'saved-actions';

      const btnCarregar = document.createElement('button');
      btnCarregar.type = 'button';
      btnCarregar.className = 'btn-sm';
      btnCarregar.textContent = 'Carregar';
      btnCarregar.addEventListener('click', () => {
        state.tonalidade = item.tonalidade || 'C';
        state.preferenciaAcidentes = item.preferenciaAcidentes || 'automatico';
        state.entradaTexto = item.entradaTexto || '';
        state.oitavasPorIndice = Array.isArray(item.oitavas)
          ? item.oitavas.map((o) => normalizarOitava(o))
          : [];
        state.oitavasNotasPorIndice = Array.isArray(item.oitavasNotas)
          ? item.oitavasNotas.map((arr) => normalizarListaOitavasNotas(arr))
          : [];
        state.modosToquePorIndice = Array.isArray(item.modosToque)
          ? item.modosToque.map((m) => (m ? normalizarModoToque(m) : ''))
          : [];
        state.temposPorIndice = Array.isArray(item.tempos)
          ? item.tempos.map((t) => normalizarTempoAcorde(t))
          : [];
        state.ritornelosPorIndice = Array.isArray(item.ritornelos)
          ? item.ritornelos.map((r) => normalizarRitorneloAcorde(r))
          : [];
        if (item.bpmEditor) {
          state.bpmEditor = normalizarBpmEditor(item.bpmEditor);
        }
        if (typeof item.metronomoEditor === 'boolean') {
          state.metronomoEditor = item.metronomoEditor;
        }
        if (item.compassoEditor !== undefined) {
          state.compassoEditor = normalizarCompassoEditor(item.compassoEditor);
        }
        if (typeof item.loopInfinitoEditor === 'boolean') {
          state.loopInfinitoEditor = item.loopInfinitoEditor;
        }
        if (metronomoLivreAtivo()) {
          atualizarMetronomoLivre({ bpm: state.bpmEditor, beatsPorCompasso: state.compassoEditor });
        }
        state.nomeProgresso = item.nome || '';
        state.tokenSelecionadoIndex = null;
        state.acordeInspecionadoIndex = null;
        if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
        renderizarEditorSemTecladoVirtual(state.entradaTexto);
        sincronizarTudo();
        if (el.statusSalvamento) {
          el.statusSalvamento.textContent = `Carregado: ${item.nome}`;
        }
      });

      const btnExportarSalvo = document.createElement('button');
      btnExportarSalvo.type = 'button';
      btnExportarSalvo.className = 'btn-sm';
      btnExportarSalvo.textContent = 'Exportar';
      btnExportarSalvo.setAttribute('aria-label', `Exportar ${item.nome}`);
      btnExportarSalvo.addEventListener('click', () => {
        const analiseItem = analisarEntradaMultilinha(item.entradaTexto || '');
        const convItem = converterLinhasTokens(
          analiseItem.linhas,
          item.tonalidade || 'C',
          item.preferenciaAcidentes || 'automatico',
          Array.isArray(item.oitavas) ? item.oitavas : [],
          Array.isArray(item.oitavasNotas) ? item.oitavasNotas : [],
          Array.isArray(item.ritornelos) ? item.ritornelos : []
        );
        exportarArquivoTxt({
          titulo: item.nome || '',
          tonalidadeEfetiva: convItem.contexto.tonalidadeEfetiva,
          textoAcordes: convItem.textoComSobrescrito
        });
      });

      const btnRemover = document.createElement('button');
      btnRemover.type = 'button';
      btnRemover.className = 'btn-sm btn-danger-outline';
      btnRemover.textContent = 'Excluir';
      btnRemover.setAttribute('aria-label', `Excluir ${item.nome}`);
      btnRemover.addEventListener('click', () => {
        const atualizada = removerProgressoDoNavegador(item.id);
        renderizarListaProgressos(atualizada);
      });

      acoes.appendChild(btnCarregar);
      acoes.appendChild(btnExportarSalvo);
      acoes.appendChild(btnRemover);

      row.appendChild(info);
      row.appendChild(acoes);
      el.listaProgressosSalvos.appendChild(row);
    });
  }

  function atualizarVisibilidadePainelJson() {
    el.btnToggleJson.setAttribute('aria-expanded', String(state.painelJsonAberto));
    el.conteudoJson.classList.toggle('hidden', !state.painelJsonAberto);
  }

  function aplicarPaginaAtiva(pagina) {
    const validas = new Set(['editor', 'identificador', 'partitura']);
    state.paginaAtiva = validas.has(pagina) ? pagina : 'editor';
    const mostrarEditor = state.paginaAtiva === 'editor';
    const mostrarIdentificador = state.paginaAtiva === 'identificador';
    const mostrarPartitura = state.paginaAtiva === 'partitura';

    document.documentElement.setAttribute('data-page', state.paginaAtiva);
    if (el.pageEditor) el.pageEditor.classList.toggle('hidden', !mostrarEditor);
    if (el.pageIdentificador) el.pageIdentificador.classList.toggle('hidden', !mostrarIdentificador);
    if (el.pagePartitura) el.pagePartitura.classList.toggle('hidden', !mostrarPartitura);

    if (el.navPaginasDock) {
      el.navPaginasDock.querySelectorAll('.fab-tab[data-page-target]').forEach((btn) => {
        const ativo = btn.dataset.pageTarget === state.paginaAtiva;
        btn.classList.toggle('active', ativo);
        btn.setAttribute('aria-current', ativo ? 'page' : 'false');
      });
    }

    if (mostrarPartitura && controladorPartitura) {
      controladorPartitura.reRenderizar();
    }

    atualizarCorBarraSistema();
    salvarEstadoLocal(state);
  }

  function construirTecladoNotas() {
    if (!el.tecladoNotas) return;
    el.tecladoNotas.innerHTML = '';
    TODAS_TONALIDADES.forEach((nota) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = nota.length > 1 ? 'pad-btn pad-btn-ext' : 'pad-btn';
      btn.textContent = nota;
      btn.setAttribute('aria-label', `Nota ${nota}`);
      btn.addEventListener('click', () => {
        const atual = (state.notasEntrada || '').trim();
        const partes = atual ? atual.split(/[\s,;]+/).filter(Boolean) : [];
        if (partes.length >= 10) return;
        partes.push(nota);
        state.notasEntrada = partes.join(' ');
        if (el.inputNotasAcorde) el.inputNotasAcorde.value = state.notasEntrada;
        atualizarAnalisadorDeNotas();
      });
      el.tecladoNotas.appendChild(btn);
    });

    const btnApagarNota = document.createElement('button');
    btnApagarNota.type = 'button';
    btnApagarNota.className = 'pad-btn pad-btn-back';
    btnApagarNota.textContent = '⌫';
    btnApagarNota.setAttribute('aria-label', 'Apagar último caractere');
    btnApagarNota.addEventListener('click', () => {
      const atual = (state.notasEntrada || '').replace(/\s+$/, '');
      if (!atual) return;
      state.notasEntrada = atual.slice(0, -1).replace(/\s+$/, '');
      if (el.inputNotasAcorde) el.inputNotasAcorde.value = state.notasEntrada;
      atualizarAnalisadorDeNotas();
    });
    el.tecladoNotas.appendChild(btnApagarNota);
  }

  function atualizarAnalisadorDeNotas() {
    if (!el.listaCamposEncontrados) return;
    const analise = analisarNotasEntrada(state.notasEntrada);

    if (el.contagemNotasDigitadas) {
      el.contagemNotasDigitadas.textContent = `${analise.itensEntrada.length} de 1–10`;
    }

    el.listaCamposEncontrados.innerHTML = '';

    if (!analise.valido) {
      if (el.textoAlertaNotas && el.alertaNotas) {
        if ((state.notasEntrada || '').trim().length > 0) {
          el.textoAlertaNotas.textContent = analise.motivoErro;
          el.alertaNotas.classList.remove('hidden');
        } else {
          el.alertaNotas.classList.add('hidden');
        }
      }
      if (el.inputNotasAcorde) {
        el.inputNotasAcorde.classList.toggle('has-error', (state.notasEntrada || '').trim().length > 0);
      }
      if (el.resumoAcordeIdentificado) {
        el.resumoAcordeIdentificado.textContent = 'Aguardando de 1 a 10 notas ou acorde válido (ex.: C E G, Bb, Bdim).';
      }
      if (el.contagemCamposEncontrados) {
        el.contagemCamposEncontrados.textContent = 'Digite de 1 a 10 notas (ou acorde como Bdim) para consultar os campos';
      }
      if (el.btnOuvirNotas) {
        el.btnOuvirNotas.classList.add('hidden');
      }
      salvarEstadoLocal(state);
      return;
    }

    if (el.alertaNotas) el.alertaNotas.classList.add('hidden');
    if (el.inputNotasAcorde) el.inputNotasAcorde.classList.remove('has-error');
    if (el.btnOuvirNotas) el.btnOuvirNotas.classList.remove('hidden');

    const acordesExplicitos = analise.itensEntrada.filter((item) => item.tipo === 'acorde');
    const { acordesIdentificados, campos } = encontrarCamposHarmonicosPorNotas(
      analise.notas,
      acordesExplicitos
    );

    if (el.resumoAcordeIdentificado) {
      const listaNotas = analise.notas.map((n) => n.nota).join(' · ');
      if (acordesExplicitos.length > 0) {
        const resumoAcordes = acordesExplicitos
          .map((c) => `${c.cifra} (${c.descricao}: ${c.notas.map((n) => n.nota).join('-')})`)
          .join(' + ');
        el.resumoAcordeIdentificado.textContent = `Acorde: ${resumoAcordes}`;
      } else if (acordesIdentificados.length > 0) {
        const principais = acordesIdentificados
          .slice(0, 2)
          .map((c) => `${c.cifra} (${c.descricao})`)
          .join(' ou ');
        el.resumoAcordeIdentificado.textContent = `Notas: ${listaNotas} · Acorde: ${principais}`;
      } else if (analise.itensEntrada.length === 1) {
        el.resumoAcordeIdentificado.textContent = `Nota: ${analise.itensEntrada[0].nota} · 1ª, 3ª ou 5ª em ${campos.length} campos harmônicos`;
      } else {
        el.resumoAcordeIdentificado.textContent = `Notas analisadas (${analise.semitonsUnicos.length} distintas): ${listaNotas}`;
      }
    }

    if (el.contagemCamposEncontrados) {
      const qtd = campos.length;
      el.contagemCamposEncontrados.textContent = qtd === 1
        ? '1 campo harmônico compatível encontrado'
        : `${qtd} campos harmônicos compatíveis encontrados`;
    }

    if (campos.length === 0) {
      const vazio = document.createElement('div');
      vazio.className = 'chords-empty';
      vazio.textContent = 'Nenhum dos 12 campos harmônicos maiores contém todas essas notas simultaneamente.';
      el.listaCamposEncontrados.appendChild(vazio);
      salvarEstadoLocal(state);
      return;
    }

    campos.forEach((campo) => {
      const card = document.createElement('article');
      card.className = 'field-card';

      const top = document.createElement('div');
      top.className = 'field-card-top';

      const tituloWrap = document.createElement('div');
      const titulo = document.createElement('h3');
      titulo.className = 'field-card-title';
      titulo.textContent = campo.enarmoniaExtra
        ? `Campo harmônico de ${campo.tonalidade} maior (enarmonia: ${campo.enarmoniaExtra})`
        : `Campo harmônico de ${campo.tonalidade} maior`;
      tituloWrap.appendChild(titulo);

      if (campo.encaixes.length === 7) {
        const encaixeSpan = document.createElement('span');
        encaixeSpan.className = 'field-card-match';
        encaixeSpan.textContent = 'Escala completa (todos os 7 graus)';
        tituloWrap.appendChild(encaixeSpan);
      } else if (campo.encaixes.length > 0) {
        const encaixeSpan = document.createElement('span');
        encaixeSpan.className = 'field-card-match';
        encaixeSpan.appendChild(document.createTextNode('Encaixe: '));
        const rotulosFuncao = { '1': '1ª', '3': '3ª', '5': '5ª' };
        campo.encaixes.forEach((e, idxEnc) => {
          if (idxEnc > 0) {
            encaixeSpan.appendChild(document.createTextNode(' · '));
          }
          const sup = textoParaSobrescritoUnicode(e.sobrescritoFuncao || '');
          const papel = e.sobrescritoFuncao && rotulosFuncao[e.sobrescritoFuncao]
            ? ` · ${rotulosFuncao[e.sobrescritoFuncao]}`
            : e.sobrescritoFuncao
              ? ` · ${e.sobrescritoFuncao.replace(/·/g, 'ª, ')}ª`
              : '';
          const rolePrincipal = Array.isArray(e.funcoesNaTriade) && e.funcoesNaTriade.length > 0
            ? e.funcoesNaTriade[0]
            : null;
          const itemSpan = document.createElement('span');
          itemSpan.className = rolePrincipal ? `field-match-item is-role-${rolePrincipal}` : 'field-match-item';
          itemSpan.textContent = `${e.romano} (${e.acorde}${sup}${papel})`;
          encaixeSpan.appendChild(itemSpan);
        });
        tituloWrap.appendChild(encaixeSpan);
      } else {
        const encaixeSpan = document.createElement('span');
        encaixeSpan.className = 'field-card-match';
        encaixeSpan.textContent = 'Todas as notas presentes na escala';
        tituloWrap.appendChild(encaixeSpan);
      }

      const btnAbrir = document.createElement('button');
      btnAbrir.type = 'button';
      btnAbrir.className = 'btn-text';
      btnAbrir.textContent = 'Usar no editor';
      btnAbrir.addEventListener('click', () => {
        state.tonalidade = campo.tonalidade;
        aplicarPaginaAtiva('editor');
        sincronizarTudo();
      });

      top.appendChild(tituloWrap);
      top.appendChild(btnAbrir);
      card.appendChild(top);

      // Todos os 7 acordes do campo harmônico (clicáveis para ouvir o acorde)
      const grid = document.createElement('div');
      grid.className = 'field-chords-grid';
      const idsDestacados = new Set(campo.encaixes.map((e) => e.grau));

      campo.graus.forEach((g) => {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'field-chord-cell';
        const destacado = idsDestacados.has(g.grau);
        const funcoes = Array.isArray(g.funcoesNaTriade) ? g.funcoesNaTriade : [];
        if (destacado) {
          cell.classList.add('is-match');
          if (funcoes.length > 0) {
            cell.classList.add(`is-role-${funcoes[0]}`);
            if (funcoes.length === 2) {
              cell.classList.add(`is-role-pair-${funcoes[0]}-${funcoes[1]}`);
            }
          }
        }
        cell.setAttribute('aria-label', `Ouvir acorde ${g.acorde} (${g.romano})`);

        cell.addEventListener('click', () => {
          el.listaCamposEncontrados.querySelectorAll('.field-chord-cell.is-playing').forEach((c) => {
            c.classList.remove('is-playing');
          });
          cell.classList.add('is-playing');
          tocarFrequencias(
            calcularFrequenciasDoAcorde({
              semitomFundamental: g.semitom,
              qualidade: g.qualidade
            })
          );
          setTimeout(() => cell.classList.remove('is-playing'), 650);
        });

        const romanEl = document.createElement('span');
        romanEl.className = 'field-chord-roman';
        romanEl.textContent = `${g.grau} · ${g.romano}`;

        const chordEl = document.createElement('span');
        chordEl.className = 'field-chord-name';
        chordEl.textContent = g.acorde;

        if (destacado && g.sobrescritoFuncao) {
          const sup = document.createElement('sup');
          sup.className = 'field-chord-sup';
          const partesSup = String(g.sobrescritoFuncao).split('·');
          partesSup.forEach((parte, idxSup) => {
            if (idxSup > 0) {
              sup.appendChild(document.createTextNode('·'));
            }
            const digitSpan = document.createElement('span');
            if (parte === '1' || parte === '3' || parte === '5') {
              digitSpan.className = `role-digit-${parte}`;
            }
            digitSpan.textContent = parte;
            sup.appendChild(digitSpan);
          });
          chordEl.appendChild(sup);
        }

        cell.appendChild(romanEl);
        cell.appendChild(chordEl);
        grid.appendChild(cell);
      });

      card.appendChild(grid);

      const escalaP = document.createElement('p');
      escalaP.className = 'field-card-scale';
      escalaP.textContent = `Escala: ${campo.escalaNotas.join(' · ')}`;
      card.appendChild(escalaP);

      el.listaCamposEncontrados.appendChild(card);
    });

    salvarEstadoLocal(state);
  }

  function processarEntradaDoEditorRico(evento = null) {
    const { texto, caretOffset } = extrairTextoECursor(el.inputGraus);
    let textoFinal = texto;
    let cursorFinal = caretOffset;

    const digitouEspaco = Boolean(
      evento &&
      evento.inputType === 'insertText' &&
      typeof evento.data === 'string' &&
      /[ \t\u00A0]$/.test(evento.data)
    );

    if (digitouEspaco) {
      const convertido = converterTextoAcordesEmGraus(texto, {
        apenasFinalizados: true,
        somenteEspaco: true,
        caretOffset
      });
      if (convertido.alterou) {
        textoFinal = convertido.texto;
        cursorFinal = convertido.caretOffset;
      }
    }

    state.entradaTexto = textoFinal;
    renderizarEditorRico(el.inputGraus, textoFinal, cursorFinal);
    sincronizarTudo();
  }

  function construirSeletorTimbre() {
    if (!el.seletorTimbre) return;
    el.seletorTimbre.innerHTML = '';
    TIMBRES_DISPONIVEIS.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.nome;
      el.seletorTimbre.appendChild(opt);
    });
    state.timbre = definirTimbre(state.timbre);
    el.seletorTimbre.value = state.timbre;
  }

  function construirSeletorModoToque() {
    if (!el.seletorModoToque) return;
    el.seletorModoToque.innerHTML = '';
    MODOS_TOQUE_ACORDE.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.nome;
      el.seletorModoToque.appendChild(opt);
    });
    state.modoToquePadrao = definirModoToquePadrao(state.modoToquePadrao);
    el.seletorModoToque.value = state.modoToquePadrao;
  }

  function obterAcordeReferenciaDedilhado() {
    if (ultimoResultadoConversao && ultimoResultadoConversao.acordes.length > 0) {
      const idx = state.acordeInspecionadoIndex !== null &&
        ultimoResultadoConversao.acordes[state.acordeInspecionadoIndex]
        ? state.acordeInspecionadoIndex
        : 0;
      return ultimoResultadoConversao.acordes[idx];
    }
    return {
      acordeSimples: 'C',
      frequencias: [261.63, 329.63, 392.0, 523.25],
      notasDetalhadas: [
        { nota: 'C', oitava: 4, papel: '1ª', frequencia: 261.63 },
        { nota: 'E', oitava: 4, papel: '3ª', frequencia: 329.63 },
        { nota: 'G', oitava: 4, papel: '5ª', frequencia: 392.0 },
        { nota: 'C', oitava: 5, papel: '8ª', frequencia: 523.25 }
      ]
    };
  }

  function obterLinhasNotasDedilhado(acordeRef) {
    const baseFreqs = [...(acordeRef && acordeRef.frequencias ? acordeRef.frequencias : [261.63, 329.63, 392.0])]
      .filter((f) => Number.isFinite(f) && f > 0)
      .sort((a, b) => a - b);
    const f0 = baseFreqs[0] || 261.63;
    const detalhes = Array.isArray(acordeRef && acordeRef.notasDetalhadas)
      ? acordeRef.notasDetalhadas
      : [];
    const papeisFallback = ['1ª', '3ª', '5ª', '8ª'];
    const freqsFallback = [f0, baseFreqs[1] || f0 * 1.25, baseFreqs[2] || f0 * 1.5, baseFreqs[3] || f0 * 2];

    return [0, 1, 2, 3].map((row) => {
      const det = detalhes[row];
      if (det && det.nota) {
        return {
          nome: `${papeisFallback[row]} · ${det.nota}${det.oitava ?? ''}`,
          frequencia: Number(det.frequencia) || freqsFallback[row]
        };
      }
      if (row === 3 && detalhes[0] && detalhes[0].nota) {
        const oit = Number.isFinite(Number(detalhes[0].oitava)) ? Number(detalhes[0].oitava) + 1 : '';
        return {
          nome: `8ª · ${detalhes[0].nota}${oit}`,
          frequencia: freqsFallback[row]
        };
      }
      return {
        nome: `${papeisFallback[row]} grau`,
        frequencia: freqsFallback[row]
      };
    });
  }

  function gerarPresetDedilhado(preset, passos) {
    const n = [12, 16, 24, 32].includes(Number(passos)) ? Number(passos) : 16;
    const notas = Array.from({ length: 4 }, () => Array(n).fill(false));
    if (preset === 'bossa') {
      return criarDedilhadoPadrao(n);
    }
    if (preset === 'arpejo') {
      const seq = [0, 1, 2, 3, 2, 1];
      for (let s = 0; s < n; s += 1) {
        notas[seq[s % seq.length]][s] = true;
      }
      return { passosPorCiclo: n, notas };
    }
    if (preset === 'alternado') {
      for (let s = 0; s < n; s += 1) {
        if (s % 4 === 0) notas[0][s] = true;
        else if (s % 4 === 2) notas[2][s] = true;
        else {
          notas[1][s] = true;
          notas[3][s] = true;
        }
      }
      return { passosPorCiclo: n, notas };
    }
    if (preset === 'preencher') {
      return {
        passosPorCiclo: n,
        notas: Array.from({ length: 4 }, () => Array(n).fill(true))
      };
    }
    // limpar
    return { passosPorCiclo: n, notas };
  }

  function limparPlayheadDedilhado() {
    if (!el.dedilhadoGrade) return;
    el.dedilhadoGrade.querySelectorAll('.is-playhead').forEach((node) => {
      node.classList.remove('is-playhead');
    });
  }

  function destacarPlayheadDedilhado(stepIdx) {
    if (!el.dedilhadoGrade) return;
    limparPlayheadDedilhado();
    el.dedilhadoGrade.querySelectorAll(`[data-ded-col="${stepIdx}"]`).forEach((node) => {
      node.classList.add('is-playhead');
    });
  }

  function atualizarBotaoTesteDedilhado() {
    if (!el.btnDedilhadoTestar || !el.labelDedilhadoTestar) return;
    const ativo = Boolean(state.dedilhadoTestando);
    el.btnDedilhadoTestar.classList.toggle('is-playing', ativo);
    el.btnDedilhadoTestar.setAttribute('aria-pressed', String(ativo));
    el.labelDedilhadoTestar.textContent = ativo ? '■ Parar teste' : '▶ Testar ciclo';
  }

  function renderizarEditorDedilhado() {
    if (!el.dedilhadoGrade) return;
    state.dedilhadoPersonalizado = normalizarDedilhadoStorage(state.dedilhadoPersonalizado);
    definirDedilhadoPersonalizado(state.dedilhadoPersonalizado);

    const { passosPorCiclo, notas } = state.dedilhadoPersonalizado;
    const compassoNum = normalizarCompassoEditor(state.compassoEditor);
    const sigTxt = compassoNum === 6 ? '6/8' : `${compassoNum}/4`;
    const passoPorTempo = passosPorCiclo / compassoNum;

    if (el.dedilhadoResumo) {
      const modoTxt = state.modoToquePadrao === 'personalizado' ? ' · Ativo no Ouvir' : '';
      el.dedilhadoResumo.textContent = `${passosPorCiclo} cliques/ciclo · ${sigTxt} · ${state.bpmEditor} BPM${modoTxt}`;
    }

    if (el.dedilhadoCorpo && el.btnDedilhadoToggle) {
      el.dedilhadoCorpo.classList.toggle('hidden', !state.dedilhadoEditorAberto);
      el.btnDedilhadoToggle.setAttribute('aria-expanded', String(Boolean(state.dedilhadoEditorAberto)));
      el.btnDedilhadoToggle.textContent = state.dedilhadoEditorAberto ? 'Recolher' : 'Abrir grade';
    }

    if (el.btnDedilhadoUsarPadrao) {
      const ativo = state.modoToquePadrao === 'personalizado';
      el.btnDedilhadoUsarPadrao.textContent = ativo ? 'Ativo no Ouvir ✓' : 'Usar no Ouvir';
      el.btnDedilhadoUsarPadrao.classList.toggle('active', ativo);
    }

    if (el.dedilhadoPassosBotoes) {
      el.dedilhadoPassosBotoes.querySelectorAll('.ext-btn[data-ded-steps]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.dedSteps) === passosPorCiclo);
      });
    }

    const acordeRef = obterAcordeReferenciaDedilhado();
    if (el.dedilhadoAcordeRef) {
      el.dedilhadoAcordeRef.textContent = `Referência: ${acordeRef.acordeSimples || acordeRef.acorde || 'C'}`;
    }

    atualizarBotaoTesteDedilhado();

    // Se recolhido, evita reconstruir dezenas de nós desnecessários
    if (!state.dedilhadoEditorAberto) return;

    const linhasNotas = obterLinhasNotasDedilhado(acordeRef);
    el.dedilhadoGrade.innerHTML = '';

    // Cabeçalho numérico de cliques
    const headRow = document.createElement('div');
    headRow.className = 'ded-row ded-row-head';

    const headLabel = document.createElement('div');
    headLabel.className = 'ded-label-cell ded-label-head';
    headLabel.textContent = 'Nota / Clique';
    headRow.appendChild(headLabel);

    for (let s = 0; s < passosPorCiclo; s += 1) {
      const ehInicioTempo = s > 0 && Math.abs((s / passoPorTempo) - Math.round(s / passoPorTempo)) < 0.01;
      const ehTempo = Math.abs((s / passoPorTempo) - Math.round(s / passoPorTempo)) < 0.01;
      const cell = document.createElement('div');
      cell.className = 'ded-step-head tabular';
      if (ehTempo) cell.classList.add('is-beat');
      if (ehInicioTempo) cell.classList.add('is-beat-start');
      cell.dataset.dedCol = String(s);
      cell.textContent = String(s + 1);
      headRow.appendChild(cell);
    }
    el.dedilhadoGrade.appendChild(headRow);

    // 4 linhas de notas editáveis
    linhasNotas.forEach((notaInfo, rowIdx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'ded-row';

      const ativosNaLinha = (notas[rowIdx] || []).filter(Boolean).length;
      const labelBtn = document.createElement('button');
      labelBtn.type = 'button';
      labelBtn.className = 'ded-label-cell ded-label-btn';
      labelBtn.title = `Ouvir ${notaInfo.nome}`;
      labelBtn.setAttribute('aria-label', `Ouvir nota ${notaInfo.nome} (${ativosNaLinha} cliques ativos)`);
      labelBtn.addEventListener('click', () => {
        tocarFrequencias([notaInfo.frequencia], {
          duracao: 0.65,
          modoToque: 'junto',
          interromperAnteriores: true
        });
      });

      const nomeSpan = document.createElement('span');
      nomeSpan.className = 'ded-note-main';
      nomeSpan.textContent = notaInfo.nome;

      const countSpan = document.createElement('span');
      countSpan.className = 'ded-note-count tabular';
      countSpan.textContent = `${ativosNaLinha}/${passosPorCiclo}`;

      labelBtn.appendChild(nomeSpan);
      labelBtn.appendChild(countSpan);
      rowEl.appendChild(labelBtn);

      for (let s = 0; s < passosPorCiclo; s += 1) {
        const ativo = Boolean(notas[rowIdx] && notas[rowIdx][s]);
        const ehInicioTempo = s > 0 && Math.abs((s / passoPorTempo) - Math.round(s / passoPorTempo)) < 0.01;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ded-cell';
        if (ativo) btn.classList.add('is-on');
        if (ehInicioTempo) btn.classList.add('is-beat-start');
        btn.dataset.dedCol = String(s);
        btn.setAttribute('aria-pressed', String(ativo));
        btn.setAttribute('aria-label', `${notaInfo.nome}, clique ${s + 1}`);
        btn.addEventListener('click', () => {
          const prox = !Boolean(state.dedilhadoPersonalizado.notas[rowIdx][s]);
          state.dedilhadoPersonalizado.notas[rowIdx][s] = prox;
          definirDedilhadoPersonalizado(state.dedilhadoPersonalizado);
          btn.classList.toggle('is-on', prox);
          btn.setAttribute('aria-pressed', String(prox));
          const novaContagem = state.dedilhadoPersonalizado.notas[rowIdx].filter(Boolean).length;
          countSpan.textContent = `${novaContagem}/${passosPorCiclo}`;
          if (prox) {
            tocarFrequencias([notaInfo.frequencia], {
              duracao: 0.42,
              modoToque: 'junto',
              interromperAnteriores: false
            });
          }
          salvarEstadoLocal(state);
        });
        rowEl.appendChild(btn);
      }

      el.dedilhadoGrade.appendChild(rowEl);
    });
  }

  function construirBotoesModoInspetor() {
    if (!el.inspetorModoToqueBotoes) return;
    el.inspetorModoToqueBotoes.innerHTML = '';

    const btnPadrao = document.createElement('button');
    btnPadrao.type = 'button';
    btnPadrao.className = 'ext-btn active';
    btnPadrao.dataset.playMode = '';
    btnPadrao.textContent = 'Padrão';
    el.inspetorModoToqueBotoes.appendChild(btnPadrao);

    MODOS_TOQUE_ACORDE.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ext-btn';
      btn.dataset.playMode = item.id;
      btn.textContent = item.curto;
      btn.title = item.nome;
      el.inspetorModoToqueBotoes.appendChild(btn);
    });
  }

  function construirBotoesTempoInspetor() {
    if (!el.inspetorTempoBotoes) return;
    el.inspetorTempoBotoes.innerHTML = '';
    DURACOES_PARTITURA.forEach((d) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ext-btn tempo-btn';
      btn.dataset.tempoDur = d.id;
      btn.title = d.nome;
      btn.appendChild(criarSvgFiguraRitmica(d.id, false));
      const span = document.createElement('span');
      span.textContent = d.nome;
      btn.appendChild(span);
      el.inspetorTempoBotoes.appendChild(btn);
    });
  }

  function mapearIndiceValidoParaGlobal(tokensPlanos, indiceValido) {
    let cont = 0;
    for (let i = 0; i < tokensPlanos.length; i += 1) {
      if (tokensPlanos[i].valido) {
        if (cont === indiceValido) return i;
        cont += 1;
      }
    }
    return -1;
  }

  function moverAcordeConvertido(origemValida, destinoValida) {
    if (origemValida === destinoValida || origemValida === null || destinoValida === null) return;
    const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
    const totalValidos = analiseAtual.tokensValidosPlanos.length;
    if (
      origemValida < 0 || origemValida >= totalValidos ||
      destinoValida < 0 || destinoValida >= totalValidos
    ) {
      return;
    }

    const origemGlobal = mapearIndiceValidoParaGlobal(analiseAtual.tokensPlanos, origemValida);
    const destinoGlobal = mapearIndiceValidoParaGlobal(analiseAtual.tokensPlanos, destinoValida);
    if (origemGlobal < 0 || destinoGlobal < 0) return;

    state.entradaTexto = moverTokenParaPosicao(state.entradaTexto, origemGlobal, destinoGlobal);
    state.oitavasPorIndice = reordenarArrayPorPosicao(state.oitavasPorIndice, origemValida, destinoValida);
    state.oitavasNotasPorIndice = reordenarArrayPorPosicao(state.oitavasNotasPorIndice, origemValida, destinoValida);
    state.modosToquePorIndice = reordenarArrayPorPosicao(state.modosToquePorIndice, origemValida, destinoValida);
    state.temposPorIndice = reordenarArrayPorPosicao(state.temposPorIndice, origemValida, destinoValida);
    state.ritornelosPorIndice = reordenarArrayPorPosicao(state.ritornelosPorIndice, origemValida, destinoValida);
    state.tokenSelecionadoIndex = null;
    state.acordeInspecionadoIndex = destinoValida;

    renderizarEditorSemTecladoVirtual(state.entradaTexto);
    sincronizarTudo();
  }

  function duplicarAcordeConvertido(indiceValido) {
    if (indiceValido === null || indiceValido === undefined) return;
    const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
    const totalValidos = analiseAtual.tokensValidosPlanos.length;
    if (indiceValido < 0 || indiceValido >= totalValidos) return;

    const indiceGlobal = mapearIndiceValidoParaGlobal(analiseAtual.tokensPlanos, indiceValido);
    if (indiceGlobal < 0) return;

    const inserirEm = indiceValido + 1;
    state.entradaTexto = duplicarTokenPorIndice(state.entradaTexto, indiceGlobal);

    const oitavas = Array.from({ length: totalValidos }, (_, i) => normalizarOitava(state.oitavasPorIndice[i]));
    oitavas.splice(inserirEm, 0, oitavas[indiceValido]);
    state.oitavasPorIndice = oitavas;

    const oitavasNotas = Array.from({ length: totalValidos }, (_, i) =>
      normalizarListaOitavasNotas(state.oitavasNotasPorIndice[i])
    );
    oitavasNotas.splice(inserirEm, 0, [...oitavasNotas[indiceValido]]);
    state.oitavasNotasPorIndice = oitavasNotas;

    const modos = Array.from({ length: totalValidos }, (_, i) =>
      state.modosToquePorIndice[i] ? normalizarModoToque(state.modosToquePorIndice[i]) : ''
    );
    modos.splice(inserirEm, 0, modos[indiceValido]);
    state.modosToquePorIndice = modos;

    const tempos = Array.from({ length: totalValidos }, (_, i) => normalizarTempoAcorde(state.temposPorIndice[i]));
    tempos.splice(inserirEm, 0, { ...tempos[indiceValido] });
    state.temposPorIndice = tempos;

    // Não copia marcadores de ritornelo para evitar barras de repetição duplicadas
    const ritornelos = Array.from({ length: totalValidos }, (_, i) =>
      normalizarRitorneloAcorde(state.ritornelosPorIndice[i])
    );
    ritornelos.splice(inserirEm, 0, normalizarRitorneloAcorde(null));
    state.ritornelosPorIndice = ritornelos;

    state.tokenSelecionadoIndex = null;
    state.acordeInspecionadoIndex = inserirEm;

    renderizarEditorSemTecladoVirtual(state.entradaTexto);
    sincronizarTudo();
  }

  function excluirAcordeConvertido(indiceValido) {
    if (indiceValido === null || indiceValido === undefined) return;
    const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
    const totalValidos = analiseAtual.tokensValidosPlanos.length;
    if (indiceValido < 0 || indiceValido >= totalValidos) return;

    const indiceGlobal = mapearIndiceValidoParaGlobal(analiseAtual.tokensPlanos, indiceValido);
    if (indiceGlobal < 0) return;

    state.entradaTexto = removerTokenPorIndice(state.entradaTexto, indiceGlobal);
    state.oitavasPorIndice.splice(indiceValido, 1);
    state.oitavasNotasPorIndice.splice(indiceValido, 1);
    state.modosToquePorIndice.splice(indiceValido, 1);
    state.temposPorIndice.splice(indiceValido, 1);
    state.ritornelosPorIndice.splice(indiceValido, 1);
    state.tokenSelecionadoIndex = null;

    const novoTotal = totalValidos - 1;
    if (novoTotal <= 0) {
      state.acordeInspecionadoIndex = null;
    } else if (indiceValido >= novoTotal) {
      state.acordeInspecionadoIndex = novoTotal - 1;
    } else {
      state.acordeInspecionadoIndex = indiceValido;
    }

    renderizarEditorSemTecladoVirtual(state.entradaTexto);
    sincronizarTudo();
  }

  function obterModoToqueDoIndice(idx) {
    if (idx === null || idx === undefined) return state.modoToquePadrao;
    return state.modosToquePorIndice[idx] || state.modoToquePadrao;
  }

  function vincularEventos() {
    if (el.seletorTimbre) {
      el.seletorTimbre.addEventListener('change', (evento) => {
        state.timbre = definirTimbre(evento.target.value);
        salvarEstadoLocal(state);
        tocarFrequencias([261.63, 329.63, 392.0], {
          duracao: 0.72,
          interromperAnteriores: true
        });
      });
    }

    if (el.seletorModoToque) {
      el.seletorModoToque.addEventListener('change', (evento) => {
        state.modoToquePadrao = definirModoToquePadrao(evento.target.value);
        if (state.modoToquePadrao === 'personalizado') {
          state.dedilhadoEditorAberto = true;
        }
        sincronizarTudo();
        tocarFrequencias([261.63, 329.63, 392.0], {
          duracao: state.modoToquePadrao === 'personalizado' ? 1.8 : 0.9,
          interromperAnteriores: true,
          modoToque: state.modoToquePadrao
        });
      });
    }

    if (el.btnDedilhadoToggle) {
      el.btnDedilhadoToggle.addEventListener('click', () => {
        state.dedilhadoEditorAberto = !state.dedilhadoEditorAberto;
        renderizarEditorDedilhado();
      });
    }

    if (el.dedilhadoPassosBotoes) {
      el.dedilhadoPassosBotoes.querySelectorAll('.ext-btn[data-ded-steps]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const novosPassos = Number(btn.dataset.dedSteps);
          if (![12, 16, 24, 32].includes(novosPassos)) return;
          const antigo = state.dedilhadoPersonalizado;
          const novasNotas = Array.from({ length: 4 }, (_, row) => {
            const orig = Array.isArray(antigo.notas && antigo.notas[row]) ? antigo.notas[row] : [];
            return Array.from({ length: novosPassos }, (_, col) => {
              const idxOrig = Math.floor((col / novosPassos) * (orig.length || novosPassos));
              return Boolean(orig[idxOrig]);
            });
          });
          state.dedilhadoPersonalizado = { passosPorCiclo: novosPassos, notas: novasNotas };
          definirDedilhadoPersonalizado(state.dedilhadoPersonalizado);
          renderizarEditorDedilhado();
          salvarEstadoLocal(state);
        });
      });
    }

    if (el.dedilhadoPresetsBotoes) {
      el.dedilhadoPresetsBotoes.querySelectorAll('.ext-btn[data-ded-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.dedPreset;
          state.dedilhadoPersonalizado = gerarPresetDedilhado(preset, state.dedilhadoPersonalizado.passosPorCiclo);
          definirDedilhadoPersonalizado(state.dedilhadoPersonalizado);
          renderizarEditorDedilhado();
          salvarEstadoLocal(state);
        });
      });
    }

    if (el.btnDedilhadoUsarPadrao) {
      el.btnDedilhadoUsarPadrao.addEventListener('click', () => {
        state.modoToquePadrao = definirModoToquePadrao('personalizado');
        if (el.seletorModoToque) el.seletorModoToque.value = 'personalizado';
        state.dedilhadoEditorAberto = true;
        sincronizarTudo();
      });
    }

    if (el.btnDedilhadoTestar) {
      el.btnDedilhadoTestar.addEventListener('click', () => {
        if (state.dedilhadoTestando) {
          state.dedilhadoTestando = false;
          pararAudio(() => {
            limparPlayheadDedilhado();
            limparDestaqueBeatsMetronomo();
            atualizarBotaoTesteDedilhado();
            if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
          });
          return;
        }
        const acordeRef = obterAcordeReferenciaDedilhado();
        state.dedilhadoTestando = true;
        if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
        atualizarBotaoTesteDedilhado();
        tocarCicloDedilhado(acordeRef.frequencias, {
          padrao: state.dedilhadoPersonalizado,
          bpm: state.bpmEditor,
          beatsPorCompasso: state.compassoEditor,
          metronomo: state.metronomoEditor,
          loop: true,
          obterLoopAtivo: () => state.dedilhadoTestando,
          onStep: (stepIdx) => {
            destacarPlayheadDedilhado(stepIdx);
          },
          onBeat: (beatIdx) => {
            destacarBeatMetronomo(beatIdx);
          },
          onDone: () => {
            state.dedilhadoTestando = false;
            limparPlayheadDedilhado();
            limparDestaqueBeatsMetronomo();
            atualizarBotaoTesteDedilhado();
          }
        });
      });
    }

    if (el.inputEditorBpm) {
      el.inputEditorBpm.addEventListener('input', (evento) => {
        const bruto = Number(evento.target.value);
        if (Number.isFinite(bruto) && bruto >= 40 && bruto <= 220) {
          definirBpmEditorSincronizado(bruto, { atualizarJson: true });
        }
      });
      el.inputEditorBpm.addEventListener('change', (evento) => {
        definirBpmEditorSincronizado(evento.target.value, { atualizarJson: true });
        el.inputEditorBpm.value = String(state.bpmEditor);
      });
    }

    if (el.seletorTema) {
      el.seletorTema.addEventListener('change', (evento) => {
        aplicarTema(evento.target.value);
        salvarEstadoLocal(state);
      });
    }

    el.grupoPreferencia.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.preferenciaAcidentes = btn.dataset.pref;
        sincronizarTudo();
      });
    });

    if (el.switchModoEntrada) {
      el.switchModoEntrada.querySelectorAll('.seg-btn[data-input-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const novoModo = normalizarModoEntradaEditor(btn.dataset.inputMode);
          if (novoModo === state.modoEntradaEditor) return;
          state.modoEntradaEditor = novoModo;
          state.tokenSelecionadoIndex = null;

          aplicarModoEntradaEditor();
          sincronizarTudo();
          salvarEstadoLocal(state);
        });
      });
    }

    // Eventos do editor contenteditable com sobrescrito automático
    el.inputGraus.addEventListener('compositionstart', () => {
      state.compondoIme = true;
    });

    el.inputGraus.addEventListener('compositionend', () => {
      state.compondoIme = false;
      processarEntradaDoEditorRico();
    });

    el.inputGraus.addEventListener('input', (evento) => {
      if (evento.isComposing || state.compondoIme) {
        const { texto } = extrairTextoECursor(el.inputGraus);
        state.entradaTexto = texto;
        sincronizarTudo();
        return;
      }
      processarEntradaDoEditorRico(evento);
    });

    el.inputGraus.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' && !evento.isComposing && !state.compondoIme) {
        evento.preventDefault();
        const { texto, caretOffset } = extrairTextoECursor(el.inputGraus);
        const pos = caretOffset !== null ? caretOffset : texto.length;
        const novoTexto = `${texto.slice(0, pos)}\n${texto.slice(pos)}`;
        state.entradaTexto = novoTexto;
        renderizarEditorRico(el.inputGraus, novoTexto, pos + 1, true);
        sincronizarTudo();
      }
    });

    el.inputGraus.addEventListener('paste', (evento) => {
      evento.preventDefault();
      const colado = (evento.clipboardData || window.clipboardData).getData('text/plain') || '';
      const coladoLimpo = colado.replace(/\r\n/g, '\n');
      const { texto, caretOffset } = extrairTextoECursor(el.inputGraus);
      const pos = caretOffset !== null ? caretOffset : texto.length;
      const novoTexto = `${texto.slice(0, pos)}${coladoLimpo}${texto.slice(pos)}`;
      state.entradaTexto = novoTexto;
      renderizarEditorRico(el.inputGraus, novoTexto, pos + coladoLimpo.length, true);
      sincronizarTudo();
    });

    // Modificadores de acidente inicial (♭, ♯) e extensão/qualidade (m, 7, 7M, 9, °, sus4)
    if (el.barraModificadores) {
      el.barraModificadores.querySelectorAll('.mod-btn[data-prefix]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pref = btn.dataset.prefix;
          if (state.tokenSelecionadoIndex !== null) {
            const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
            const tok = analiseAtual.tokensPlanos[state.tokenSelecionadoIndex];
            if (tok) {
              state.entradaTexto = substituirTokenPorIndice(
                state.entradaTexto,
                state.tokenSelecionadoIndex,
                aplicarPrefixoAcidenteAoToken(tok.bruto, pref)
              );
            }
          } else {
            state.entradaTexto = alternarPrefixoAcidenteNoUltimoToken(state.entradaTexto, pref);
          }
          renderizarEditorSemTecladoVirtual(state.entradaTexto);
          sincronizarTudo();
        });
      });

      el.barraModificadores.querySelectorAll('.mod-btn[data-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mod = btn.dataset.mod;
          if (state.tokenSelecionadoIndex !== null) {
            const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
            const tok = analiseAtual.tokensPlanos[state.tokenSelecionadoIndex];
            if (tok) {
              state.entradaTexto = substituirTokenPorIndice(
                state.entradaTexto,
                state.tokenSelecionadoIndex,
                `${tok.bruto}${mod}`
              );
            }
          } else {
            state.entradaTexto = anexarModificadorAoUltimoToken(state.entradaTexto, mod);
          }
          renderizarEditorSemTecladoVirtual(state.entradaTexto);
          sincronizarTudo();
        });
      });
    }

    if (el.btnEspaco) {
      el.btnEspaco.addEventListener('click', () => {
        state.tokenSelecionadoIndex = null;
        const comEspaco = inserirSeparadorNoTexto(state.entradaTexto, ' ');
        state.entradaTexto = converterTextoAcordesEmGraus(comEspaco, {
          apenasFinalizados: true,
          somenteEspaco: true
        }).texto;
        renderizarEditorSemTecladoVirtual(state.entradaTexto);
        sincronizarTudo();
      });
    }

    if (el.btnQuebraLinha) {
      el.btnQuebraLinha.addEventListener('click', () => {
        state.tokenSelecionadoIndex = null;
        state.entradaTexto = inserirSeparadorNoTexto(state.entradaTexto, '\n');
        renderizarEditorSemTecladoVirtual(state.entradaTexto);
        sincronizarTudo();
      });
    }

    el.btnExemplo.addEventListener('click', () => {
      state.tokenSelecionadoIndex = null;
      state.acordeInspecionadoIndex = null;
      state.oitavasPorIndice = [];
      state.oitavasNotasPorIndice = [];
      state.modosToquePorIndice = [];
      state.temposPorIndice = [];
      state.ritornelosPorIndice = [];
      state.entradaTexto = '1 3m 3 37\n4 6m 2m7 57';
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
    });

    el.btnLimpar.addEventListener('click', () => {
      state.tokenSelecionadoIndex = null;
      state.acordeInspecionadoIndex = null;
      state.oitavasPorIndice = [];
      state.oitavasNotasPorIndice = [];
      state.modosToquePorIndice = [];
      state.temposPorIndice = [];
      state.ritornelosPorIndice = [];
      state.entradaTexto = '';
      renderizarEditorSemTecladoVirtual('');
      sincronizarTudo();
    });

    function mapearTokenParaIndiceValido(tokensPlanos, idxToken) {
      if (!tokensPlanos[idxToken] || !tokensPlanos[idxToken].valido) return -1;
      let validosAntes = 0;
      for (let i = 0; i < idxToken; i += 1) {
        if (tokensPlanos[i].valido) validosAntes += 1;
      }
      return validosAntes;
    }

    el.btnMoverEsq.addEventListener('click', () => {
      if (state.tokenSelecionadoIndex === null || state.tokenSelecionadoIndex <= 0) return;
      const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
      const idxV1 = mapearTokenParaIndiceValido(analiseAtual.tokensPlanos, state.tokenSelecionadoIndex);
      const idxV2 = mapearTokenParaIndiceValido(analiseAtual.tokensPlanos, state.tokenSelecionadoIndex - 1);
      if (idxV1 >= 0 && idxV2 >= 0) {
        const tempOit = normalizarOitava(state.oitavasPorIndice[idxV1]);
        state.oitavasPorIndice[idxV1] = normalizarOitava(state.oitavasPorIndice[idxV2]);
        state.oitavasPorIndice[idxV2] = tempOit;

        const tempNotasOit = normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idxV1]);
        state.oitavasNotasPorIndice[idxV1] = normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idxV2]);
        state.oitavasNotasPorIndice[idxV2] = tempNotasOit;

        const tempModo = state.modosToquePorIndice[idxV1] || '';
        state.modosToquePorIndice[idxV1] = state.modosToquePorIndice[idxV2] || '';
        state.modosToquePorIndice[idxV2] = tempModo;

        const tempTempo = normalizarTempoAcorde(state.temposPorIndice[idxV1]);
        state.temposPorIndice[idxV1] = normalizarTempoAcorde(state.temposPorIndice[idxV2]);
        state.temposPorIndice[idxV2] = tempTempo;

        const tempRit = normalizarRitorneloAcorde(state.ritornelosPorIndice[idxV1]);
        state.ritornelosPorIndice[idxV1] = normalizarRitorneloAcorde(state.ritornelosPorIndice[idxV2]);
        state.ritornelosPorIndice[idxV2] = tempRit;
      }
      state.entradaTexto = moverToken(state.entradaTexto, state.tokenSelecionadoIndex, -1);
      state.tokenSelecionadoIndex -= 1;
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
    });

    el.btnMoverDir.addEventListener('click', () => {
      if (state.tokenSelecionadoIndex === null) return;
      const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
      if (state.tokenSelecionadoIndex >= analiseAtual.tokensPlanos.length - 1) return;
      const idxV1 = mapearTokenParaIndiceValido(analiseAtual.tokensPlanos, state.tokenSelecionadoIndex);
      const idxV2 = mapearTokenParaIndiceValido(analiseAtual.tokensPlanos, state.tokenSelecionadoIndex + 1);
      if (idxV1 >= 0 && idxV2 >= 0) {
        const tempOit = normalizarOitava(state.oitavasPorIndice[idxV1]);
        state.oitavasPorIndice[idxV1] = normalizarOitava(state.oitavasPorIndice[idxV2]);
        state.oitavasPorIndice[idxV2] = tempOit;

        const tempNotasOit = normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idxV1]);
        state.oitavasNotasPorIndice[idxV1] = normalizarListaOitavasNotas(state.oitavasNotasPorIndice[idxV2]);
        state.oitavasNotasPorIndice[idxV2] = tempNotasOit;

        const tempModo = state.modosToquePorIndice[idxV1] || '';
        state.modosToquePorIndice[idxV1] = state.modosToquePorIndice[idxV2] || '';
        state.modosToquePorIndice[idxV2] = tempModo;

        const tempTempo = normalizarTempoAcorde(state.temposPorIndice[idxV1]);
        state.temposPorIndice[idxV1] = normalizarTempoAcorde(state.temposPorIndice[idxV2]);
        state.temposPorIndice[idxV2] = tempTempo;

        const tempRit = normalizarRitorneloAcorde(state.ritornelosPorIndice[idxV1]);
        state.ritornelosPorIndice[idxV1] = normalizarRitorneloAcorde(state.ritornelosPorIndice[idxV2]);
        state.ritornelosPorIndice[idxV2] = tempRit;
      }
      state.entradaTexto = moverToken(state.entradaTexto, state.tokenSelecionadoIndex, 1);
      state.tokenSelecionadoIndex += 1;
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
    });

    el.btnExcluirToken.addEventListener('click', () => {
      if (state.tokenSelecionadoIndex === null) return;
      const analiseAtual = analisarEntradaMultilinha(state.entradaTexto);
      const idxV = mapearTokenParaIndiceValido(analiseAtual.tokensPlanos, state.tokenSelecionadoIndex);
      if (idxV >= 0) {
        state.oitavasPorIndice.splice(idxV, 1);
        state.oitavasNotasPorIndice.splice(idxV, 1);
        state.modosToquePorIndice.splice(idxV, 1);
        state.temposPorIndice.splice(idxV, 1);
        state.ritornelosPorIndice.splice(idxV, 1);
      }
      state.entradaTexto = removerTokenPorIndice(state.entradaTexto, state.tokenSelecionadoIndex);
      state.tokenSelecionadoIndex = null;
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
    });

    el.btnConcluirEdicao.addEventListener('click', () => {
      state.tokenSelecionadoIndex = null;
      sincronizarTudo({ preservarJsonManual: true });
    });

    el.btnCopiar.addEventListener('click', async () => {
      if (!ultimoResultadoConversao || !ultimoResultadoConversao.textoComSobrescrito) return;
      const ok = await copiarTextoSeguro(ultimoResultadoConversao.textoComSobrescrito);
      if (ok) {
        el.labelCopiar.textContent = 'Copiado!';
        clearTimeout(timerFeedbackCopia);
        timerFeedbackCopia = setTimeout(() => {
          el.labelCopiar.textContent = 'Copiar';
        }, 1800);
      }
    });

    el.btnCopiarSimples.addEventListener('click', async () => {
      if (!ultimoResultadoConversao || !ultimoResultadoConversao.textoSemSobrescrito) return;
      const ok = await copiarTextoSeguro(ultimoResultadoConversao.textoSemSobrescrito);
      if (ok) {
        const anterior = el.btnCopiarSimples.textContent;
        el.btnCopiarSimples.textContent = 'Copiado!';
        setTimeout(() => {
          el.btnCopiarSimples.textContent = anterior;
        }, 1600);
      }
    });

    if (el.btnExportarTxt) {
      el.btnExportarTxt.addEventListener('click', () => {
        if (!ultimoResultadoConversao) return;
        const tituloExport = state.nomeProgresso || (el.inputNomeProgresso ? el.inputNomeProgresso.value : '');
        exportarArquivoTxt({
          titulo: tituloExport,
          tonalidadeEfetiva: ultimoResultadoConversao.contexto.tonalidadeEfetiva,
          textoAcordes: ultimoResultadoConversao.textoComSobrescrito
        });
      });
    }

    if (el.inputNomeProgresso) {
      el.inputNomeProgresso.addEventListener('input', (evento) => {
        state.nomeProgresso = evento.target.value;
        salvarEstadoLocal(state);
        if (ultimaAnalise && ultimoResultadoConversao) {
          atualizarPainelJson(ultimaAnalise, ultimoResultadoConversao, false);
        }
      });
    }

    if (el.btnSalvarProgresso) {
      el.btnSalvarProgresso.addEventListener('click', () => {
        const resumo = ultimoResultadoConversao
          ? ultimoResultadoConversao.textoComSobrescrito.replace(/\n+/g, ' / ').slice(0, 48)
          : '';
        const total = ultimoResultadoConversao ? ultimoResultadoConversao.acordes.length : 0;
        const res = salvarProgressoNoNavegador({
          nome: el.inputNomeProgresso ? el.inputNomeProgresso.value : '',
          tonalidade: state.tonalidade,
          preferenciaAcidentes: state.preferenciaAcidentes,
          entradaTexto: state.entradaTexto,
          oitavasPorIndice: state.oitavasPorIndice,
          oitavasNotasPorIndice: state.oitavasNotasPorIndice,
          modosToquePorIndice: state.modosToquePorIndice,
          temposPorIndice: state.temposPorIndice,
          ritornelosPorIndice: state.ritornelosPorIndice,
          bpmEditor: state.bpmEditor,
          metronomoEditor: state.metronomoEditor,
          compassoEditor: state.compassoEditor,
          loopInfinitoEditor: state.loopInfinitoEditor,
          resumoAcordes: resumo,
          totalAcordes: total
        });
        state.nomeProgresso = res.registro.nome;
        if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
        salvarEstadoLocal(state);
        renderizarListaProgressos(res.lista);
        if (el.statusSalvamento) {
          el.statusSalvamento.textContent = res.gravou ? 'Progresso salvo no navegador!' : 'Armazenamento indisponível';
          el.statusSalvamento.className = res.gravou ? 'meta-inline status-ok' : 'meta-inline status-err';
        }
      });
    }

    if (el.btnTocarSequencia) {
      el.btnTocarSequencia.addEventListener('click', () => {
        if (audioSequenciaAtiva()) {
          state.dedilhadoTestando = false;
          pararAudio(() => {
            if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
            el.areaAcordes.querySelectorAll('.chord-token.is-playing').forEach((c) => {
              c.classList.remove('is-playing');
            });
            limparDestaqueBeatsMetronomo();
            limparPlayheadDedilhado();
            atualizarBotaoTesteDedilhado();
            atualizarUiMetronomoInspetor();
          });
          return;
        }

        if (!ultimoResultadoConversao || ultimoResultadoConversao.acordes.length === 0) return;
        state.dedilhadoTestando = false;
        atualizarBotaoTesteDedilhado();
        if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Parar';

        const itensParaTocar = ultimoResultadoConversao.acordes.map((a, idx) => ({
          ...a,
          modoToque: obterModoToqueDoIndice(idx),
          duracaoTempos: calcularDuracaoEvento(normalizarTempoAcorde(state.temposPorIndice[idx])),
          ritornelo: normalizarRitorneloAcorde(state.ritornelosPorIndice[idx])
        }));

        tocarSequenciaAcordes(itensParaTocar, {
          bpm: state.bpmEditor,
          metronomo: state.metronomoEditor,
          beatsPorCompasso: state.compassoEditor,
          loop: state.loopInfinitoEditor,
          obterLoopAtivo: () => state.loopInfinitoEditor,
          onStep: (idx) => {
            el.areaAcordes.querySelectorAll('.chord-token.is-playing').forEach((c) => {
              c.classList.remove('is-playing');
            });
            const alvo = el.areaAcordes.querySelector(`.chord-token[data-chord-index="${idx}"]`);
            if (alvo) alvo.classList.add('is-playing');
          },
          onBeat: (beatIdx) => {
            destacarBeatMetronomo(beatIdx);
          },
          onDedilhadoStep: (stepIdx) => {
            destacarPlayheadDedilhado(stepIdx);
          },
          onDone: () => {
            if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
            el.areaAcordes.querySelectorAll('.chord-token.is-playing').forEach((c) => {
              c.classList.remove('is-playing');
            });
            limparDestaqueBeatsMetronomo();
            limparPlayheadDedilhado();
            atualizarUiMetronomoInspetor();
          }
        });
        atualizarUiMetronomoInspetor();
      });
    }

    if (el.btnAcordeMoverEsq) {
      el.btnAcordeMoverEsq.addEventListener('click', () => {
        if (state.acordeInspecionadoIndex === null || state.acordeInspecionadoIndex <= 0) return;
        moverAcordeConvertido(state.acordeInspecionadoIndex, state.acordeInspecionadoIndex - 1);
      });
    }

    if (el.btnAcordeMoverDir) {
      el.btnAcordeMoverDir.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        if (state.acordeInspecionadoIndex >= ultimoResultadoConversao.acordes.length - 1) return;
        moverAcordeConvertido(state.acordeInspecionadoIndex, state.acordeInspecionadoIndex + 1);
      });
    }

    if (el.btnAcordeDuplicar) {
      el.btnAcordeDuplicar.addEventListener('click', () => {
        if (state.acordeInspecionadoIndex === null) return;
        duplicarAcordeConvertido(state.acordeInspecionadoIndex);
      });
    }

    if (el.btnAcordeExcluir) {
      el.btnAcordeExcluir.addEventListener('click', () => {
        if (state.acordeInspecionadoIndex === null) return;
        excluirAcordeConvertido(state.acordeInspecionadoIndex);
      });
    }

    const aplicarAlteracaoNoAcordeInspecionado = (overrides = {}) => {
      if (!ultimaAnalise || !ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
      const idx = state.acordeInspecionadoIndex;
      const tokValido = ultimaAnalise.tokensValidosPlanos[idx];
      if (!tokValido) return;
      const novoToken = montarTokenAcorde({
        alteracaoGrau: overrides.alteracaoGrau !== undefined ? overrides.alteracaoGrau : tokValido.alteracaoGrau,
        grau: tokValido.grau,
        sufixoQualidade: overrides.sufixoQualidade !== undefined ? overrides.sufixoQualidade : tokValido.sufixoQualidade,
        extensao: overrides.extensao !== undefined ? overrides.extensao : tokValido.extensao,
        baixo: tokValido.baixo
      });
      state.entradaTexto = substituirTokenPorIndice(
        state.entradaTexto,
        tokValido.indiceGlobal,
        novoToken
      );
      renderizarEditorSemTecladoVirtual(state.entradaTexto);
      sincronizarTudo();
      const atualizado = ultimoResultadoConversao.acordes[idx];
      if (atualizado) {
        const freqs = state.extensaoInspecionada === 'triade'
          ? atualizado.frequencias
          : obterFrequenciasExtensaoInspetor(atualizado, state.extensaoInspecionada);
        tocarFrequencias(freqs, { modoToque: obterModoToqueDoIndice(idx) });
      }
    };

    if (el.inspetorAcidenteBotoes) {
      el.inspetorAcidenteBotoes.querySelectorAll('.ext-btn[data-acc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          aplicarAlteracaoNoAcordeInspecionado({ alteracaoGrau: btn.dataset.acc || '' });
        });
      });
    }

    if (el.inspetorQualidadeBotoes) {
      el.inspetorQualidadeBotoes.querySelectorAll('.ext-btn[data-qual-suffix]').forEach((btn) => {
        btn.addEventListener('click', () => {
          aplicarAlteracaoNoAcordeInspecionado({ sufixoQualidade: btn.dataset.qualSuffix || '' });
        });
      });
    }

    if (el.btnRestaurarGrau) {
      el.btnRestaurarGrau.addEventListener('click', () => {
        if (!ultimaAnalise || state.acordeInspecionadoIndex === null) return;
        const tokValido = ultimaAnalise.tokensValidosPlanos[state.acordeInspecionadoIndex];
        if (!tokValido) return;
        const diat = obterEstruturaDiatonicaDoGrau(tokValido.grau);
        aplicarAlteracaoNoAcordeInspecionado({
          alteracaoGrau: '',
          sufixoQualidade: diat.sufixo
        });
      });
    }

    if (el.inspetorTempoBotoes) {
      el.inspetorTempoBotoes.querySelectorAll('.ext-btn[data-tempo-dur]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
          const idx = state.acordeInspecionadoIndex;
          const atual = normalizarTempoAcorde(state.temposPorIndice[idx]);
          state.temposPorIndice[idx] = {
            duration: btn.dataset.tempoDur,
            dotted: atual.dotted
          };
          sincronizarTudo();
          const item = ultimoResultadoConversao.acordes[idx];
          if (item) {
            const durSeg = Math.max(0.28, (calcularDuracaoEvento(state.temposPorIndice[idx]) * (60 / state.bpmEditor)) * 0.9);
            tocarFrequencias(item.frequencias, {
              duracao: durSeg,
              modoToque: obterModoToqueDoIndice(idx)
            });
          }
        });
      });
    }

    if (el.btnInspetorPonto) {
      el.btnInspetorPonto.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        const idx = state.acordeInspecionadoIndex;
        const atual = normalizarTempoAcorde(state.temposPorIndice[idx]);
        state.temposPorIndice[idx] = {
          duration: atual.duration,
          dotted: !atual.dotted
        };
        sincronizarTudo();
      });
    }

    if (el.btnRitorneloSequencia) {
      el.btnRitorneloSequencia.addEventListener('click', () => {
        if (!ultimoResultadoConversao || ultimoResultadoConversao.acordes.length === 0) return;
        const qtd = ultimoResultadoConversao.acordes.length;
        const jaTem = state.ritornelosPorIndice.some((r) => r && (r.inicio || r.fim));
        if (jaTem) {
          state.ritornelosPorIndice = Array.from({ length: qtd }, () => normalizarRitorneloAcorde(null));
        } else {
          state.ritornelosPorIndice = Array.from({ length: qtd }, (_, idx) => ({
            inicio: idx === 0,
            fim: idx === qtd - 1,
            repeticoes: 2
          }));
        }
        sincronizarTudo();
      });
    }

    if (el.btnLoopSequencia) {
      el.btnLoopSequencia.addEventListener('click', () => {
        state.loopInfinitoEditor = !state.loopInfinitoEditor;
        const loopAtivo = Boolean(state.loopInfinitoEditor);
        el.btnLoopSequencia.classList.toggle('active', loopAtivo);
        el.btnLoopSequencia.setAttribute('aria-pressed', String(loopAtivo));
        el.btnLoopSequencia.textContent = loopAtivo ? '∞ Loop: On' : '∞ Loop';
        salvarEstadoLocal(state);
        if (ultimaAnalise && ultimoResultadoConversao) {
          atualizarPainelJson(ultimaAnalise, ultimoResultadoConversao, false);
        }
      });
    }

    if (el.btnRitorneloInicio) {
      el.btnRitorneloInicio.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        const idx = state.acordeInspecionadoIndex;
        const atual = normalizarRitorneloAcorde(state.ritornelosPorIndice[idx]);
        state.ritornelosPorIndice[idx] = {
          inicio: !atual.inicio,
          fim: atual.fim,
          repeticoes: atual.repeticoes
        };
        sincronizarTudo();
      });
    }

    if (el.btnRitorneloFim) {
      el.btnRitorneloFim.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        const idx = state.acordeInspecionadoIndex;
        const atual = normalizarRitorneloAcorde(state.ritornelosPorIndice[idx]);
        state.ritornelosPorIndice[idx] = {
          inicio: atual.inicio,
          fim: !atual.fim,
          repeticoes: atual.repeticoes
        };
        sincronizarTudo();
      });
    }

    if (el.inspetorRitorneloBotoes) {
      el.inspetorRitorneloBotoes.querySelectorAll('.ext-btn[data-rit-reps]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
          const idx = state.acordeInspecionadoIndex;
          const atual = normalizarRitorneloAcorde(state.ritornelosPorIndice[idx]);
          state.ritornelosPorIndice[idx] = {
            inicio: atual.inicio,
            fim: true,
            repeticoes: Number(btn.dataset.ritReps) || 2
          };
          sincronizarTudo();
        });
      });
    }

    if (el.btnRitorneloLimpar) {
      el.btnRitorneloLimpar.addEventListener('click', () => {
        if (!ultimoResultadoConversao) return;
        const qtd = ultimoResultadoConversao.acordes.length;
        state.ritornelosPorIndice = Array.from({ length: qtd }, () => normalizarRitorneloAcorde(null));
        sincronizarTudo();
      });
    }

    if (el.btnInspetorMetronomo) {
      el.btnInspetorMetronomo.addEventListener('click', () => {
        state.metronomoEditor = !state.metronomoEditor;
        sincronizarTudo();
      });
    }

    if (el.btnInspetorMetronomoOuvir) {
      el.btnInspetorMetronomoOuvir.addEventListener('click', () => {
        if (metronomoLivreAtivo()) {
          pararMetronomoLivre();
          limparDestaqueBeatsMetronomo();
          atualizarUiMetronomoInspetor();
          return;
        }
        if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
        el.areaAcordes.querySelectorAll('.chord-token.is-playing').forEach((c) => {
          c.classList.remove('is-playing');
        });
        iniciarMetronomoLivre({
          bpm: state.bpmEditor,
          beatsPorCompasso: state.compassoEditor,
          onBeat: (beatIdx) => {
            destacarBeatMetronomo(beatIdx);
          },
          onStop: () => {
            limparDestaqueBeatsMetronomo();
            if (el.btnInspetorMetronomoOuvir) {
              el.btnInspetorMetronomoOuvir.classList.remove('active');
              el.btnInspetorMetronomoOuvir.setAttribute('aria-pressed', 'false');
              el.btnInspetorMetronomoOuvir.textContent = 'Tocar pulso';
            }
          }
        });
        atualizarUiMetronomoInspetor();
      });
    }

    if (el.inspetorMetronomoCompasso) {
      el.inspetorMetronomoCompasso.querySelectorAll('.ext-btn[data-metro-beats]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.compassoEditor = normalizarCompassoEditor(btn.dataset.metroBeats);
          if (metronomoLivreAtivo()) {
            atualizarMetronomoLivre({ beatsPorCompasso: state.compassoEditor });
          }
          sincronizarTudo();
        });
      });
    }

    if (el.sliderInspetorBpm) {
      el.sliderInspetorBpm.addEventListener('input', (evento) => {
        definirBpmEditorSincronizado(evento.target.value, { atualizarJson: false });
      });
      el.sliderInspetorBpm.addEventListener('change', (evento) => {
        definirBpmEditorSincronizado(evento.target.value, { atualizarJson: true });
      });
    }

    if (el.inputInspetorBpm) {
      el.inputInspetorBpm.addEventListener('input', (evento) => {
        const bruto = Number(evento.target.value);
        if (Number.isFinite(bruto) && bruto >= 40 && bruto <= 220) {
          definirBpmEditorSincronizado(bruto, { atualizarJson: true });
        }
      });
      el.inputInspetorBpm.addEventListener('change', (evento) => {
        definirBpmEditorSincronizado(evento.target.value, { atualizarJson: true });
        el.inputInspetorBpm.value = String(state.bpmEditor);
      });
    }

    if (el.btnInspetorBpmMenos) {
      el.btnInspetorBpmMenos.addEventListener('click', () => {
        definirBpmEditorSincronizado(state.bpmEditor - 4, { atualizarJson: true });
      });
    }

    if (el.btnInspetorBpmMais) {
      el.btnInspetorBpmMais.addEventListener('click', () => {
        definirBpmEditorSincronizado(state.bpmEditor + 4, { atualizarJson: true });
      });
    }

    if (el.btnInspetorTapTempo) {
      el.btnInspetorTapTempo.addEventListener('click', () => {
        const agora = performance.now();
        if (tapTemposEditor.length > 0 && agora - tapTemposEditor[tapTemposEditor.length - 1] > 2200) {
          tapTemposEditor = [];
        }
        tapTemposEditor.push(agora);
        if (tapTemposEditor.length > 6) {
          tapTemposEditor.shift();
        }
        if (tapTemposEditor.length >= 2) {
          let soma = 0;
          for (let i = 1; i < tapTemposEditor.length; i += 1) {
            soma += tapTemposEditor[i] - tapTemposEditor[i - 1];
          }
          const mediaMs = soma / (tapTemposEditor.length - 1);
          if (mediaMs > 0) {
            definirBpmEditorSincronizado(60000 / mediaMs, { atualizarJson: true });
          }
        }
      });
    }

    if (el.btnOuvirInspetor) {
      el.btnOuvirInspetor.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        const item = ultimoResultadoConversao.acordes[state.acordeInspecionadoIndex];
        if (!item) return;
        const frequencias = state.extensaoInspecionada === 'triade'
          ? item.frequencias
          : obterFrequenciasExtensaoInspetor(item, state.extensaoInspecionada);
        tocarFrequencias(frequencias, {
          modoToque: obterModoToqueDoIndice(state.acordeInspecionadoIndex)
        });
      });
    }

    el.btnFecharInspetor.addEventListener('click', () => {
      state.acordeInspecionadoIndex = null;
      sincronizarTudo({ preservarJsonManual: true });
    });

    if (el.inspetorOitavaBotoes) {
      el.inspetorOitavaBotoes.querySelectorAll('.ext-btn[data-octave]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
          const novaOitava = normalizarOitava(Number(btn.dataset.octave));
          state.oitavasPorIndice[state.acordeInspecionadoIndex] = novaOitava;
          sincronizarTudo();
          const itemAtualizado = ultimoResultadoConversao.acordes[state.acordeInspecionadoIndex];
          if (itemAtualizado) {
            const frequencias = state.extensaoInspecionada === 'triade'
              ? itemAtualizado.frequencias
              : obterFrequenciasExtensaoInspetor(itemAtualizado, state.extensaoInspecionada);
            tocarFrequencias(frequencias, {
              modoToque: obterModoToqueDoIndice(state.acordeInspecionadoIndex)
            });
          }
        });
      });
    }

    if (el.btnResetarOitavasNotas) {
      el.btnResetarOitavasNotas.addEventListener('click', () => {
        if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
        const idxAcorde = state.acordeInspecionadoIndex;
        state.oitavasNotasPorIndice[idxAcorde] = [];
        sincronizarTudo();
        const itemAtualizado = ultimoResultadoConversao.acordes[idxAcorde];
        if (itemAtualizado) {
          const frequencias = state.extensaoInspecionada === 'triade'
            ? itemAtualizado.frequencias
            : obterFrequenciasExtensaoInspetor(itemAtualizado, state.extensaoInspecionada);
          tocarFrequencias(frequencias, {
            modoToque: obterModoToqueDoIndice(idxAcorde)
          });
        }
      });
    }

    if (el.inspetorModoToqueBotoes) {
      el.inspetorModoToqueBotoes.querySelectorAll('.ext-btn[data-play-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!ultimoResultadoConversao || state.acordeInspecionadoIndex === null) return;
          const modoEscolhido = btn.dataset.playMode ? normalizarModoToque(btn.dataset.playMode) : '';
          state.modosToquePorIndice[state.acordeInspecionadoIndex] = modoEscolhido;
          sincronizarTudo();
          const itemAtualizado = ultimoResultadoConversao.acordes[state.acordeInspecionadoIndex];
          if (itemAtualizado) {
            const frequencias = state.extensaoInspecionada === 'triade'
              ? itemAtualizado.frequencias
              : obterFrequenciasExtensaoInspetor(itemAtualizado, state.extensaoInspecionada);
            tocarFrequencias(frequencias, {
              modoToque: modoEscolhido || state.modoToquePadrao
            });
          }
        });
      });
    }

    el.inspetorExtBotoes.querySelectorAll('.ext-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.extensaoInspecionada = btn.dataset.ext;
        if (ultimoResultadoConversao) {
          renderizarInspetor(ultimoResultadoConversao.acordes);
          const item = ultimoResultadoConversao.acordes[state.acordeInspecionadoIndex];
          if (item) {
            tocarFrequencias(obterFrequenciasExtensaoInspetor(item, state.extensaoInspecionada), {
              modoToque: obterModoToqueDoIndice(state.acordeInspecionadoIndex)
            });
          }
        }
      });
    });

    el.btnToggleJson.addEventListener('click', () => {
      state.painelJsonAberto = !state.painelJsonAberto;
      atualizarVisibilidadePainelJson();
      salvarEstadoLocal(state);
    });

    el.editorJsonTextarea.addEventListener('input', () => {
      const validacao = validarEInterpretarJson(el.editorJsonTextarea.value);
      if (!validacao.valido) {
        el.textoAlertaJson.textContent = validacao.erro;
        el.alertaJson.classList.remove('hidden');
        el.statusJson.textContent = 'Erro de validação';
        el.statusJson.className = 'meta-inline status-err';
        return;
      }

      el.alertaJson.classList.add('hidden');
      state.nomeProgresso = validacao.dados.nome !== null ? validacao.dados.nome : '';
      if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
      state.tonalidade = validacao.dados.tonalidade;
      state.preferenciaAcidentes = validacao.dados.preferenciaAcidentes;
      state.entradaTexto = validacao.dados.entradaTexto;
      if (validacao.dados.modoToquePadrao) {
        state.modoToquePadrao = definirModoToquePadrao(validacao.dados.modoToquePadrao);
        if (el.seletorModoToque) el.seletorModoToque.value = state.modoToquePadrao;
      }
      if (validacao.dados.bpmEditor) {
        state.bpmEditor = normalizarBpmEditor(validacao.dados.bpmEditor);
      }
      if (validacao.dados.metronomoEditor !== null) {
        state.metronomoEditor = Boolean(validacao.dados.metronomoEditor);
      }
      if (validacao.dados.compassoEditor !== null) {
        state.compassoEditor = normalizarCompassoEditor(validacao.dados.compassoEditor);
      }
      if (validacao.dados.loopInfinitoEditor !== null) {
        state.loopInfinitoEditor = Boolean(validacao.dados.loopInfinitoEditor);
      }
      if (metronomoLivreAtivo()) {
        atualizarMetronomoLivre({ bpm: state.bpmEditor, beatsPorCompasso: state.compassoEditor });
      }
      if (validacao.dados.oitavasPorIndice && validacao.dados.oitavasPorIndice.length > 0) {
        state.oitavasPorIndice = validacao.dados.oitavasPorIndice;
      }
      if (validacao.dados.oitavasNotasPorIndice && validacao.dados.oitavasNotasPorIndice.length > 0) {
        state.oitavasNotasPorIndice = validacao.dados.oitavasNotasPorIndice;
      }
      if (validacao.dados.modosToquePorIndice && validacao.dados.modosToquePorIndice.length > 0) {
        state.modosToquePorIndice = validacao.dados.modosToquePorIndice;
      }
      if (validacao.dados.temposPorIndice && validacao.dados.temposPorIndice.length > 0) {
        state.temposPorIndice = validacao.dados.temposPorIndice;
      }
      if (validacao.dados.ritornelosPorIndice) {
        state.ritornelosPorIndice = validacao.dados.ritornelosPorIndice;
      }
      state.tokenSelecionadoIndex = null;
      renderizarEditorRico(el.inputGraus, state.entradaTexto);

      sincronizarTudo({ preservarJsonManual: true });
      const analise = analisarEntradaMultilinha(state.entradaTexto);
      const total = analise.tokensValidosPlanos.length;
      el.statusJson.textContent = `Sincronizado · ${total} ${total === 1 ? 'acorde' : 'acordes'}`;
      el.statusJson.className = 'meta-inline status-ok';
    });

    el.btnFormatarJson.addEventListener('click', () => {
      const validacao = validarEInterpretarJson(el.editorJsonTextarea.value);
      if (!validacao.valido) {
        el.textoAlertaJson.textContent = validacao.erro;
        el.alertaJson.classList.remove('hidden');
        el.statusJson.textContent = 'Erro de validação';
        el.statusJson.className = 'meta-inline status-err';
        return;
      }

      state.nomeProgresso = validacao.dados.nome !== null ? validacao.dados.nome : '';
      if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
      state.tonalidade = validacao.dados.tonalidade;
      state.preferenciaAcidentes = validacao.dados.preferenciaAcidentes;
      state.entradaTexto = validacao.dados.entradaTexto;
      if (validacao.dados.modoToquePadrao) {
        state.modoToquePadrao = definirModoToquePadrao(validacao.dados.modoToquePadrao);
        if (el.seletorModoToque) el.seletorModoToque.value = state.modoToquePadrao;
      }
      if (validacao.dados.bpmEditor) {
        state.bpmEditor = normalizarBpmEditor(validacao.dados.bpmEditor);
      }
      if (validacao.dados.metronomoEditor !== null) {
        state.metronomoEditor = Boolean(validacao.dados.metronomoEditor);
      }
      if (validacao.dados.compassoEditor !== null) {
        state.compassoEditor = normalizarCompassoEditor(validacao.dados.compassoEditor);
      }
      if (validacao.dados.loopInfinitoEditor !== null) {
        state.loopInfinitoEditor = Boolean(validacao.dados.loopInfinitoEditor);
      }
      if (metronomoLivreAtivo()) {
        atualizarMetronomoLivre({ bpm: state.bpmEditor, beatsPorCompasso: state.compassoEditor });
      }
      if (validacao.dados.oitavasPorIndice && validacao.dados.oitavasPorIndice.length > 0) {
        state.oitavasPorIndice = validacao.dados.oitavasPorIndice;
      }
      if (validacao.dados.oitavasNotasPorIndice && validacao.dados.oitavasNotasPorIndice.length > 0) {
        state.oitavasNotasPorIndice = validacao.dados.oitavasNotasPorIndice;
      }
      if (validacao.dados.modosToquePorIndice && validacao.dados.modosToquePorIndice.length > 0) {
        state.modosToquePorIndice = validacao.dados.modosToquePorIndice;
      }
      if (validacao.dados.temposPorIndice && validacao.dados.temposPorIndice.length > 0) {
        state.temposPorIndice = validacao.dados.temposPorIndice;
      }
      if (validacao.dados.ritornelosPorIndice) {
        state.ritornelosPorIndice = validacao.dados.ritornelosPorIndice;
      }
      renderizarEditorRico(el.inputGraus, state.entradaTexto);
      sincronizarTudo({ preservarJsonManual: false });
    });

    el.btnCopiarJson.addEventListener('click', async () => {
      const ok = await copiarTextoSeguro(el.editorJsonTextarea.value);
      if (ok) {
        const anterior = el.btnCopiarJson.textContent;
        el.btnCopiarJson.textContent = 'Copiado!';
        setTimeout(() => {
          el.btnCopiarJson.textContent = anterior;
        }, 1600);
      }
    });

    el.btnExportarJson.addEventListener('click', () => {
      const validacao = validarEInterpretarJson(el.editorJsonTextarea.value);
      let conteudo = el.editorJsonTextarea.value;
      const nomeExport = validacao.valido && validacao.dados.nome !== null
        ? validacao.dados.nome
        : (state.nomeProgresso || (el.inputNomeProgresso ? el.inputNomeProgresso.value : ''));
      if (validacao.valido) {
        const analise = analisarEntradaMultilinha(validacao.dados.entradaTexto);
        const oitavasExport = validacao.dados.oitavasPorIndice && validacao.dados.oitavasPorIndice.length > 0
          ? validacao.dados.oitavasPorIndice
          : state.oitavasPorIndice;
        const oitavasNotasExport = validacao.dados.oitavasNotasPorIndice && validacao.dados.oitavasNotasPorIndice.length > 0
          ? validacao.dados.oitavasNotasPorIndice
          : state.oitavasNotasPorIndice;
        const modosExport = validacao.dados.modosToquePorIndice && validacao.dados.modosToquePorIndice.length > 0
          ? validacao.dados.modosToquePorIndice
          : state.modosToquePorIndice;
        const temposExport = validacao.dados.temposPorIndice && validacao.dados.temposPorIndice.length > 0
          ? validacao.dados.temposPorIndice
          : state.temposPorIndice;
        const ritornelosExport = validacao.dados.ritornelosPorIndice && validacao.dados.ritornelosPorIndice.length > 0
          ? validacao.dados.ritornelosPorIndice
          : state.ritornelosPorIndice;
        const conversao = converterLinhasTokens(
          analise.linhas,
          validacao.dados.tonalidade,
          validacao.dados.preferenciaAcidentes,
          oitavasExport,
          oitavasNotasExport,
          ritornelosExport
        );
        conteudo = formatarObjetoJson(
          construirObjetoJson(
            {
              nomeProgresso: nomeExport,
              tonalidade: validacao.dados.tonalidade,
              preferenciaAcidentes: validacao.dados.preferenciaAcidentes,
              modoToquePadrao: validacao.dados.modoToquePadrao || state.modoToquePadrao,
              modosToquePorIndice: modosExport,
              temposPorIndice: temposExport,
              ritornelosPorIndice: ritornelosExport,
              bpmEditor: validacao.dados.bpmEditor || state.bpmEditor,
              metronomoEditor: validacao.dados.metronomoEditor !== null
                ? validacao.dados.metronomoEditor
                : state.metronomoEditor,
              compassoEditor: validacao.dados.compassoEditor !== null
                ? validacao.dados.compassoEditor
                : state.compassoEditor,
              loopInfinitoEditor: validacao.dados.loopInfinitoEditor !== null
                ? validacao.dados.loopInfinitoEditor
                : state.loopInfinitoEditor
            },
            conversao
          )
        );
      }
      exportarArquivoJson(conteudo, state.tonalidade, nomeExport);
    });

    el.btnImportarJson.addEventListener('click', () => {
      el.inputArquivoJson.value = '';
      el.inputArquivoJson.click();
    });

    el.inputArquivoJson.addEventListener('change', (evento) => {
      const arquivo = evento.target.files && evento.target.files[0];
      if (!arquivo) return;

      const leitor = new FileReader();
      leitor.onload = () => {
        const conteudo = typeof leitor.result === 'string' ? leitor.result : '';
        const validacao = validarEInterpretarJson(conteudo);
        if (!validacao.valido) {
          el.editorJsonTextarea.value = conteudo;
          el.textoAlertaJson.textContent = `Arquivo inválido: ${validacao.erro}`;
          el.alertaJson.classList.remove('hidden');
          el.statusJson.textContent = 'Erro de importação';
          el.statusJson.className = 'meta-inline status-err';
          state.painelJsonAberto = true;
          atualizarVisibilidadePainelJson();
          return;
        }

        state.nomeProgresso = validacao.dados.nome !== null ? validacao.dados.nome : '';
        if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
        state.tonalidade = validacao.dados.tonalidade;
        state.preferenciaAcidentes = validacao.dados.preferenciaAcidentes;
        state.entradaTexto = validacao.dados.entradaTexto;
        if (validacao.dados.modoToquePadrao) {
          state.modoToquePadrao = definirModoToquePadrao(validacao.dados.modoToquePadrao);
          if (el.seletorModoToque) el.seletorModoToque.value = state.modoToquePadrao;
        }
        if (validacao.dados.bpmEditor) {
          state.bpmEditor = normalizarBpmEditor(validacao.dados.bpmEditor);
        }
        if (validacao.dados.metronomoEditor !== null) {
          state.metronomoEditor = Boolean(validacao.dados.metronomoEditor);
        }
        if (validacao.dados.compassoEditor !== null) {
          state.compassoEditor = normalizarCompassoEditor(validacao.dados.compassoEditor);
        }
        if (validacao.dados.loopInfinitoEditor !== null) {
          state.loopInfinitoEditor = Boolean(validacao.dados.loopInfinitoEditor);
        }
        if (metronomoLivreAtivo()) {
          atualizarMetronomoLivre({ bpm: state.bpmEditor, beatsPorCompasso: state.compassoEditor });
        }
        state.oitavasPorIndice = validacao.dados.oitavasPorIndice || [];
        state.oitavasNotasPorIndice = validacao.dados.oitavasNotasPorIndice || [];
        state.modosToquePorIndice = validacao.dados.modosToquePorIndice || [];
        state.temposPorIndice = validacao.dados.temposPorIndice || [];
        state.ritornelosPorIndice = validacao.dados.ritornelosPorIndice || [];
        state.tokenSelecionadoIndex = null;
        state.acordeInspecionadoIndex = null;
        renderizarEditorRico(el.inputGraus, state.entradaTexto);
        sincronizarTudo({ preservarJsonManual: false });
      };
      leitor.onerror = () => {
        el.textoAlertaJson.textContent = 'Não foi possível ler o arquivo selecionado.';
        el.alertaJson.classList.remove('hidden');
      };
      leitor.readAsText(arquivo, 'utf-8');
    });

    // Alternância entre as páginas (Editor, Notas e Partitura)
    if (el.navPaginasDock) {
      el.navPaginasDock.querySelectorAll('.fab-tab[data-page-target]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const destino = btn.dataset.pageTarget;
          if (!destino || destino === state.paginaAtiva) return;
          pararAudio(() => {
            if (el.labelTocarSequencia) el.labelTocarSequencia.textContent = 'Ouvir';
            limparDestaqueBeatsMetronomo();
            atualizarUiMetronomoInspetor();
            if (controladorPartitura) controladorPartitura.pararReproducao();
          });
          aplicarPaginaAtiva(destino);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    }

    if (el.btnOuvirNotas) {
      el.btnOuvirNotas.addEventListener('click', () => {
        const analise = analisarNotasEntrada(state.notasEntrada);
        if (!analise.valido) return;
        const acordesExp = analise.itensEntrada.filter((i) => i.tipo === 'acorde');
        tocarFrequencias(obterFrequenciasNotasEntrada(analise.notas, acordesExp));
      });
    }

    if (el.inputNotasAcorde) {
      el.inputNotasAcorde.addEventListener('input', (evento) => {
        state.notasEntrada = evento.target.value;
        atualizarAnalisadorDeNotas();
      });
    }

    if (el.barraModificadoresNotas) {
      el.barraModificadoresNotas.querySelectorAll('.mod-btn[data-note-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mod = btn.dataset.noteMod;
          const partes = (state.notasEntrada || '').trim().split(/[\s,;]+/).filter(Boolean);
          if (partes.length === 0) return;

          const ultimo = partes[partes.length - 1];
          if (mod === 'b' || mod === '#') {
            const m = ultimo.match(/^(D[OÓ]|R[EÉ]|MI|F[AÁ]|SOL|L[AÁ]|SI|[A-G])(#|b)?(.*)$/i);
            if (!m) return;
            const raiz = m[1];
            const acidenteAtual = m[2] || '';
            const sufixo = m[3] || '';
            const novoAcidente = acidenteAtual === mod ? '' : mod;
            partes[partes.length - 1] = `${raiz}${novoAcidente}${sufixo}`;
          } else {
            partes[partes.length - 1] = `${ultimo}${mod}`;
          }

          state.notasEntrada = partes.join(' ');
          if (el.inputNotasAcorde) el.inputNotasAcorde.value = state.notasEntrada;
          atualizarAnalisadorDeNotas();
        });
      });
    }

    if (el.btnEspacoNotas) {
      el.btnEspacoNotas.addEventListener('click', () => {
        const atual = state.notasEntrada || '';
        if (atual && !/\s$/.test(atual)) {
          state.notasEntrada = `${atual} `;
          if (el.inputNotasAcorde) {
            el.inputNotasAcorde.value = state.notasEntrada;
          }
        }
      });
    }

    if (el.btnExemploNotas) {
      el.btnExemploNotas.addEventListener('click', () => {
        state.notasEntrada = 'Bdim';
        if (el.inputNotasAcorde) el.inputNotasAcorde.value = state.notasEntrada;
        atualizarAnalisadorDeNotas();
      });
    }

    if (el.btnLimparNotas) {
      el.btnLimparNotas.addEventListener('click', () => {
        state.notasEntrada = '';
        if (el.inputNotasAcorde) {
          el.inputNotasAcorde.value = '';
        }
        atualizarAnalisadorDeNotas();
      });
    }
  }

  aplicarTema(state.tema);
  construirSeletorTimbre();
  definirDedilhadoPersonalizado(state.dedilhadoPersonalizado);
  construirSeletorModoToque();
  construirBotoesTempoInspetor();
  construirBotoesModoInspetor();
  construirBotoesTonalidade();
  aplicarModoEntradaEditor();
  construirTecladoNotas();
  if (el.inputNomeProgresso) el.inputNomeProgresso.value = state.nomeProgresso;
  if (el.inputNotasAcorde) el.inputNotasAcorde.value = state.notasEntrada;
  if (el.inputEditorBpm) el.inputEditorBpm.value = String(state.bpmEditor);
  renderizarEditorRico(el.inputGraus, state.entradaTexto);
  atualizarVisibilidadePainelJson();
  renderizarListaProgressos(carregarProgressosSalvos());
  controladorPartitura = iniciarEditorPartitura({
    partituraInicial: state.partitura,
    obterAcordesDoEditor: () => {
      if (!ultimoResultadoConversao) return null;
      const compassoNum = normalizarCompassoEditor(state.compassoEditor);
      const timeSignature = compassoNum === 6 ? '6/8' : `${compassoNum}/4`;
      return {
        titulo: state.nomeProgresso || (el.inputNomeProgresso ? el.inputNomeProgresso.value : ''),
        tonalidadeEfetiva: ultimoResultadoConversao.contexto.tonalidadeEfetiva,
        bpm: state.bpmEditor,
        metronome: state.metronomoEditor,
        timeSignature,
        acordes: ultimoResultadoConversao.acordes.map((a, idx) => ({
          ...a,
          tempo: normalizarTempoAcorde(state.temposPorIndice[idx])
        }))
      };
    },
    onSalvarPartitura: (novaPartitura) => {
      state.partitura = novaPartitura;
      salvarEstadoLocal(state);
    }
  });
  aplicarPaginaAtiva(state.paginaAtiva);
  vincularEventos();
  sincronizarTudo();
  atualizarAnalisadorDeNotas();
}
