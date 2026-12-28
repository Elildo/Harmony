/**
 * Motor de Partitura Musical e Gravador Vetorial SVG (ES6+ puro).
 * Suporta Clave de Sol, Clave de Fá, Clave de Dó (Alto) e Grade de Piano (Sol + Fá),
 * fórmulas de compasso, armaduras de clave, figuras rítmicas, acordes cifrados,
 * pausas, ligaduras, dinâmicas e articulações com renderização 100% offline.
 */

import { midiParaFrequencia } from './audio.js';
import {
  OITAVA_PADRAO,
  calcularNotasDetalhadasDoAcorde,
  normalizarOitava,
  resolverContextoTonal
} from './musicTheory.js';

export const CLAVES_PARTITURA = [
  { id: 'treble', nome: 'Clave de Sol', curto: 'Sol' },
  { id: 'bass', nome: 'Clave de Fá', curto: 'Fá' },
  { id: 'alto', nome: 'Clave de Dó (Alto)', curto: 'Dó' },
  { id: 'grand', nome: 'Grade Piano (Sol + Fá)', curto: 'Piano' }
];

export const COMPASSOS_PARTITURA = [
  { id: '4/4', num: 4, den: 4, temposSeminima: 4 },
  { id: '3/4', num: 3, den: 4, temposSeminima: 3 },
  { id: '2/4', num: 2, den: 4, temposSeminima: 2 },
  { id: '6/8', num: 6, den: 8, temposSeminima: 3 },
  { id: '12/8', num: 12, den: 8, temposSeminima: 6 },
  { id: '5/4', num: 5, den: 4, temposSeminima: 5 },
  { id: '7/8', num: 7, den: 8, temposSeminima: 3.5 }
];

export const DURACOES_PARTITURA = [
  { id: 'w', nome: 'Semibreve (4t)', curto: 'Semibreve', tempos: 4 },
  { id: 'h', nome: 'Mínima (2t)', curto: 'Mínima', tempos: 2 },
  { id: 'q', nome: 'Semínima (1t)', curto: 'Semínima', tempos: 1 },
  { id: 'e', nome: 'Colcheia (½t)', curto: 'Colcheia', tempos: 0.5 },
  { id: 's', nome: 'Semicolcheia (¼t)', curto: 'Semicol.', tempos: 0.25 }
];

export const DINAMICAS_PARTITURA = ['', 'pp', 'p', 'mp', 'mf', 'f', 'ff'];

export const ARTICULACOES_PARTITURA = [
  { id: '', nome: 'Normal' },
  { id: 'staccato', nome: 'Staccato (·)' },
  { id: 'accent', nome: 'Acento (>)' },
  { id: 'tenuto', nome: 'Tenuto (—)' },
  { id: 'fermata', nome: 'Fermata (𝄐)' }
];

export const ANDAMENTOS_SUGERIDOS = [
  { nome: 'Largo', bpm: 50 },
  { nome: 'Adagio', bpm: 68 },
  { nome: 'Andante', bpm: 88 },
  { nome: 'Moderato', bpm: 112 },
  { nome: 'Allegro', bpm: 132 },
  { nome: 'Presto', bpm: 168 }
];

const LETRAS_DIATONICAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONS_POR_LETRA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ESCALA_SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ESCALA_BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const INFO_CLAVE = {
  treble: { bottomStep: 30, middleStep: 34, topStep: 38 }, // E4 .. F5
  bass:   { bottomStep: 18, middleStep: 22, topStep: 26 }, // G2 .. A3
  alto:   { bottomStep: 24, middleStep: 28, topStep: 32 }  // F3 .. G4
};

const POSICOES_ARMADURA = {
  treble: {
    sustenidos: [38, 35, 39, 36, 33, 37, 34], // F5 C5 G5 D5 A4 E5 B4
    bemois:     [34, 37, 33, 36, 32, 35, 31]  // B4 E5 A4 D5 G4 C5 F4
  },
  bass: {
    sustenidos: [24, 21, 25, 22, 19, 23, 20], // F3 C3 G3 D3 A2 E3 B2
    bemois:     [20, 23, 19, 22, 18, 21, 17]  // B2 E3 A2 D3 G2 C3 F2
  },
  alto: {
    sustenidos: [31, 28, 32, 29, 26, 30, 27], // F4 C4 G4 D4 A3 E4 B3
    bemois:     [27, 30, 26, 29, 25, 28, 24]  // B3 E4 A3 D4 G3 C4 F3
  }
};

export function normalizarClave(valor) {
  return CLAVES_PARTITURA.some((c) => c.id === valor) ? valor : 'treble';
}

export function normalizarCompasso(valor) {
  return COMPASSOS_PARTITURA.some((c) => c.id === valor) ? valor : '4/4';
}

export function obterCompassoInfo(valor) {
  return COMPASSOS_PARTITURA.find((c) => c.id === valor) || COMPASSOS_PARTITURA[0];
}

export function normalizarBpm(valor) {
  const num = Number(valor);
  if (!Number.isFinite(num)) return 112;
  return Math.max(40, Math.min(220, Math.round(num)));
}

export function obterNomeAndamento(bpm) {
  const b = normalizarBpm(bpm);
  if (b < 60) return 'Largo';
  if (b < 76) return 'Adagio';
  if (b < 104) return 'Andante';
  if (b < 124) return 'Moderato';
  if (b < 156) return 'Allegro';
  return 'Presto';
}

export function calcularDuracaoEvento(evento) {
  if (!evento) return 1;
  const info = DURACOES_PARTITURA.find((d) => d.id === evento.duration) || DURACOES_PARTITURA[2];
  return evento.dotted ? info.tempos * 1.5 : info.tempos;
}

export function calcularTemposCompasso(compasso, timeSignature) {
  const info = obterCompassoInfo(timeSignature);
  const eventos = Array.isArray(compasso && compasso.events) ? compasso.events : [];
  const soma = eventos.reduce((acc, ev) => acc + calcularDuracaoEvento(ev), 0);
  return {
    usado: Math.round(soma * 100) / 100,
    capacidade: info.temposSeminima,
    completo: Math.abs(soma - info.temposSeminima) < 0.001,
    excedido: soma - info.temposSeminima > 0.001
  };
}

export function parsearNomeNota(notaTexto) {
  if (typeof notaTexto !== 'string') return null;
  const limpo = notaTexto.trim().replace(/\u266F/g, '#').replace(/\u266D/g, 'b');
  const m = limpo.match(/^([A-Ga-g])(#|b|##|bb)?$/);
  if (!m) return null;
  const letra = m[1].toUpperCase();
  const acidente = m[2] || '';
  return { letra, acidente, nota: `${letra}${acidente}` };
}

export function notaParaMidi(notaObj) {
  if (!notaObj) return 60;
  const parsed = parsearNomeNota(notaObj.nota);
  if (!parsed) return 60;
  const oitava = Number.isInteger(Number(notaObj.oitava)) ? Number(notaObj.oitava) : 4;
  let offset = 0;
  if (parsed.acidente === '#') offset = 1;
  else if (parsed.acidente === '##') offset = 2;
  else if (parsed.acidente === 'b') offset = -1;
  else if (parsed.acidente === 'bb') offset = -2;
  const midi = (oitava + 1) * 12 + SEMITONS_POR_LETRA[parsed.letra] + offset;
  return Math.max(24, Math.min(108, midi));
}

export function notaParaPassoDiatonico(notaObj) {
  const parsed = parsearNomeNota(notaObj && notaObj.nota);
  const letra = parsed ? parsed.letra : 'C';
  const oitava = Number.isInteger(Number(notaObj && notaObj.oitava)) ? Number(notaObj.oitava) : 4;
  return oitava * 7 + LETRAS_DIATONICAS.indexOf(letra);
}

export function midiParaNotaObj(midi, preferencia = 'automatico') {
  const clamp = Math.max(24, Math.min(108, Math.round(midi)));
  const oitava = Math.floor(clamp / 12) - 1;
  const semitom = ((clamp % 12) + 12) % 12;
  const lista = preferencia === 'bemois' ? ESCALA_BEMOIS : ESCALA_SUST;
  return {
    nota: lista[semitom],
    oitava,
    midi: clamp
  };
}

export function normalizarNotaEvento(n, preferencia = 'automatico') {
  if (!n || typeof n !== 'object') {
    return { nota: 'C', oitava: 4, midi: 60 };
  }
  const parsed = parsearNomeNota(n.nota);
  const oitava = Math.max(1, Math.min(7, Number.isInteger(Number(n.oitava)) ? Number(n.oitava) : 4));
  if (!parsed) {
    return midiParaNotaObj(Number(n.midi) || 60, preferencia);
  }
  const base = { nota: parsed.nota, oitava };
  return {
    nota: parsed.nota,
    oitava,
    midi: notaParaMidi(base)
  };
}

/**
 * Move uma nota para cima ou para baixo na pauta por passos diatônicos,
 * respeitando a armadura da tonalidade atual.
 */
export function moverNotaDiatonica(notaObj, deltaPasso = 1, keySignature = 'C') {
  const passoAtual = notaParaPassoDiatonico(notaObj);
  const novoPasso = Math.max(7, Math.min(55, passoAtual + deltaPasso)); // C1 .. B7
  const oitava = Math.floor(novoPasso / 7);
  const idxLetra = ((novoPasso % 7) + 7) % 7;
  const letra = LETRAS_DIATONICAS[idxLetra];

  const contexto = resolverContextoTonal(keySignature || 'C', 'automatico');
  const mapaArmadura = inicializarMapaArmadura(contexto.armadura);
  const acidente = mapaArmadura[letra] || '';

  return normalizarNotaEvento({
    nota: `${letra}${acidente}`,
    oitava
  });
}

/**
 * Converte uma cifra textual (ex.: C, Am7, F7M, G7(9), Bdim, C/E, Bb) em lista de notas na pauta.
 */
export function parsearCifraParaNotas(cifraBruta, oitavaBase = 4, preferencia = 'automatico') {
  if (typeof cifraBruta !== 'string') return null;
  const limpo = cifraBruta
    .trim()
    .replace(/\u266F/g, '#')
    .replace(/\u266D/g, 'b')
    .replace(/dim7/gi, '°7')
    .replace(/dim/gi, '°');
  if (!limpo) return null;

  const [principal, baixoBruto] = limpo.split('/');
  const mFund = principal.match(/^([A-Ga-g])(#|b)?(.*)$/);
  if (!mFund) return null;

  const letra = mFund[1].toUpperCase();
  const acidente = mFund[2] ? mFund[2].toLowerCase() : '';
  const resto = (mFund[3] || '').trim();
  const fundamental = `${letra}${acidente}`;

  const semitomFund = ((SEMITONS_POR_LETRA[letra] + (acidente === '#' ? 1 : acidente === 'b' ? -1 : 0)) % 12 + 12) % 12;

  let qualidade = 'maior';
  let extensao = '';

  if (resto === 'M' || resto === 'maj') {
    qualidade = 'maior';
  } else if (resto === '°' || resto === '°7') {
    qualidade = 'diminuto';
    extensao = resto === '°7' ? '7' : '';
  } else if (resto === '+' || resto === 'aug') {
    qualidade = 'aumentado';
  } else if (/^m7\(b5\)|^m7b5|^ø/i.test(resto)) {
    qualidade = 'meio-diminuto';
    extensao = '';
  } else if (/^m(?!aj)/i.test(resto)) {
    qualidade = 'menor';
    extensao = resto.slice(1);
  } else {
    qualidade = 'maior';
    extensao = resto;
  }

  let baixoSemitom = null;
  let baixoNome = '';
  if (baixoBruto) {
    const parsedBaixo = parsearNomeNota(baixoBruto);
    if (parsedBaixo) {
      baixoNome = parsedBaixo.nota;
      baixoSemitom = ((SEMITONS_POR_LETRA[parsedBaixo.letra] +
        (parsedBaixo.acidente === '#' ? 1 : parsedBaixo.acidente === 'b' ? -1 : 0)) % 12 + 12) % 12;
    }
  }

  const prefEfetiva = preferencia === 'automatico' && acidente === 'b' ? 'bemois' : preferencia;
  const detalhadas = calcularNotasDetalhadasDoAcorde({
    semitomFundamental: semitomFund,
    qualidade,
    extensao,
    baixoSemitom,
    baixoNome,
    oitava: normalizarOitava(oitavaBase),
    preferencia: prefEfetiva === 'automatico' ? 'sustenidos' : prefEfetiva
  });

  const notas = detalhadas.map((d) => ({
    nota: d.nota,
    oitava: d.oitava,
    midi: d.midi
  }));

  return {
    cifra: `${fundamental}${qualidade === 'menor' ? 'm' : qualidade === 'diminuto' ? '°' : qualidade === 'meio-diminuto' ? 'm7(b5)' : qualidade === 'aumentado' ? '+' : ''}${extensao}${baixoNome ? `/${baixoNome}` : ''}`,
    fundamental,
    qualidade,
    extensao,
    notas
  };
}

let contadorIdScore = 1;
export function gerarIdEventoScore(prefixo = 'ev') {
  contadorIdScore += 1;
  return `${prefixo}_${Date.now().toString(36)}_${contadorIdScore}`;
}

export function criarEventoPadrao(overrides = {}) {
  const tipo = overrides.type === 'rest' ? 'rest' : overrides.type === 'chord' ? 'chord' : 'note';
  const duration = DURACOES_PARTITURA.some((d) => d.id === overrides.duration) ? overrides.duration : 'q';
  const notes = tipo === 'rest'
    ? []
    : (Array.isArray(overrides.notes) && overrides.notes.length > 0
      ? overrides.notes.map((n) => normalizarNotaEvento(n))
      : [{ nota: 'C', oitava: 4, midi: 60 }]);

  return {
    id: overrides.id || gerarIdEventoScore('ev'),
    type: tipo,
    duration,
    dotted: Boolean(overrides.dotted),
    tie: Boolean(overrides.tie),
    notes,
    chordSymbol: typeof overrides.chordSymbol === 'string' ? overrides.chordSymbol : '',
    dynamic: DINAMICAS_PARTITURA.includes(overrides.dynamic) ? overrides.dynamic : '',
    articulation: ARTICULACOES_PARTITURA.some((a) => a.id === overrides.articulation)
      ? overrides.articulation
      : ''
  };
}

export function criarCompassoPadrao(eventos = []) {
  return {
    id: gerarIdEventoScore('m'),
    events: eventos.map((e) => criarEventoPadrao(e))
  };
}

export function criarPartituraPadrao() {
  return {
    title: 'Estudo Harmônico em Dó Maior',
    composer: 'Harmonia Numérica',
    clef: 'treble',
    timeSignature: '4/4',
    keySignature: 'C',
    bpm: 104,
    metronome: false,
    measures: [
      criarCompassoPadrao([
        {
          type: 'chord',
          duration: 'h',
          chordSymbol: 'C',
          dynamic: 'mf',
          notes: [
            { nota: 'C', oitava: 4, midi: 60 },
            { nota: 'E', oitava: 4, midi: 64 },
            { nota: 'G', oitava: 4, midi: 67 }
          ]
        },
        {
          type: 'note',
          duration: 'q',
          notes: [{ nota: 'E', oitava: 5, midi: 76 }]
        },
        {
          type: 'note',
          duration: 'q',
          notes: [{ nota: 'D', oitava: 5, midi: 74 }]
        }
      ]),
      criarCompassoPadrao([
        {
          type: 'chord',
          duration: 'h',
          chordSymbol: 'Am7',
          notes: [
            { nota: 'A', oitava: 3, midi: 57 },
            { nota: 'C', oitava: 4, midi: 60 },
            { nota: 'E', oitava: 4, midi: 64 },
            { nota: 'G', oitava: 4, midi: 67 }
          ]
        },
        {
          type: 'note',
          duration: 'q',
          notes: [{ nota: 'C', oitava: 5, midi: 72 }]
        },
        {
          type: 'note',
          duration: 'q',
          notes: [{ nota: 'B', oitava: 4, midi: 71 }]
        }
      ]),
      criarCompassoPadrao([
        {
          type: 'chord',
          duration: 'h',
          chordSymbol: 'F7M',
          notes: [
            { nota: 'F', oitava: 3, midi: 53 },
            { nota: 'A', oitava: 3, midi: 57 },
            { nota: 'C', oitava: 4, midi: 60 },
            { nota: 'E', oitava: 4, midi: 64 }
          ]
        },
        {
          type: 'chord',
          duration: 'h',
          chordSymbol: 'G7',
          notes: [
            { nota: 'G', oitava: 3, midi: 55 },
            { nota: 'B', oitava: 3, midi: 59 },
            { nota: 'D', oitava: 4, midi: 62 },
            { nota: 'F', oitava: 4, midi: 65 }
          ]
        }
      ]),
      criarCompassoPadrao([
        {
          type: 'chord',
          duration: 'w',
          chordSymbol: 'C7M',
          articulation: 'fermata',
          notes: [
            { nota: 'C', oitava: 4, midi: 60 },
            { nota: 'E', oitava: 4, midi: 64 },
            { nota: 'G', oitava: 4, midi: 67 },
            { nota: 'B', oitava: 4, midi: 71 }
          ]
        }
      ])
    ]
  };
}

export function normalizarPartitura(bruto) {
  if (!bruto || typeof bruto !== 'object') {
    return criarPartituraPadrao();
  }
  const clef = normalizarClave(bruto.clef);
  const timeSignature = normalizarCompasso(bruto.timeSignature);
  const contexto = resolverContextoTonal(bruto.keySignature || 'C', 'automatico');
  const bpm = normalizarBpm(bruto.bpm);
  const measuresRaw = Array.isArray(bruto.measures) && bruto.measures.length > 0
    ? bruto.measures
    : criarPartituraPadrao().measures;

  const measures = measuresRaw.map((m) => ({
    id: (m && m.id) || gerarIdEventoScore('m'),
    repeatStart: Boolean(m && m.repeatStart),
    repeatEnd: Boolean(m && m.repeatEnd),
    repeatCount: m && Number.isFinite(Number(m.repeatCount))
      ? Math.max(2, Math.min(8, Math.round(Number(m.repeatCount))))
      : 2,
    events: Array.isArray(m && m.events)
      ? m.events.map((ev) => criarEventoPadrao(ev))
      : []
  }));

  return {
    title: typeof bruto.title === 'string' && bruto.title.trim() ? bruto.title : 'Partitura Sem Título',
    composer: typeof bruto.composer === 'string' ? bruto.composer : 'Harmonia Numérica',
    clef,
    timeSignature,
    keySignature: contexto.tonalidadeEfetiva,
    bpm,
    metronome: Boolean(bruto.metronome),
    measures
  };
}

/**
 * Importa os acordes convertidos do Editor Numérico para compassos na partitura.
 */
export function converterAcordesDoEditorParaPartitura(acordesConvertidos, configAtual = {}) {
  const timeSignature = normalizarCompasso(configAtual.timeSignature || '4/4');
  const infoCompasso = obterCompassoInfo(timeSignature);
  const capacidade = infoCompasso.temposSeminima;
  const duracaoPadrao = capacidade >= 4 ? 'h' : capacidade >= 3 ? 'h' : 'q';

  const measures = [];
  let compassoAtual = criarCompassoPadrao([]);
  let usadoAtual = 0;

  (acordesConvertidos || []).forEach((item) => {
    const duracaoItem = item.tempo && DURACOES_PARTITURA.some((d) => d.id === item.tempo.duration)
      ? item.tempo.duration
      : duracaoPadrao;
    const pontuadoItem = item.tempo
      ? Boolean(item.tempo.dotted)
      : (capacidade === 3 && compassoAtual.events.length === 0 && acordesConvertidos.length <= 4);
    const temposPorAcorde = calcularDuracaoEvento({ duration: duracaoItem, dotted: pontuadoItem });

    if (
      compassoAtual.events.length > 0 &&
      (usadoAtual + temposPorAcorde > capacidade + 0.001 || (item.ritornelo && item.ritornelo.inicio))
    ) {
      measures.push(compassoAtual);
      compassoAtual = criarCompassoPadrao([]);
      usadoAtual = 0;
    }

    if (item.ritornelo && item.ritornelo.inicio) {
      compassoAtual.repeatStart = true;
    }

    const notasEvento = Array.isArray(item.notasDetalhadas) && item.notasDetalhadas.length > 0
      ? item.notasDetalhadas.map((nd) => ({
          nota: nd.nota,
          oitava: nd.oitava,
          midi: nd.midi
        }))
      : parsearCifraParaNotas(item.acordeSimples || item.acorde, item.oitavaAudio || OITAVA_PADRAO)?.notas || [
          { nota: 'C', oitava: 4, midi: 60 }
        ];

    compassoAtual.events.push(
      criarEventoPadrao({
        type: 'chord',
        duration: duracaoItem,
        dotted: pontuadoItem,
        chordSymbol: item.acordeSimples || item.acorde,
        notes: notasEvento
      })
    );
    usadoAtual += temposPorAcorde;

    if (item.ritornelo && item.ritornelo.fim) {
      compassoAtual.repeatEnd = true;
      compassoAtual.repeatCount = item.ritornelo.repeticoes || 2;
      measures.push(compassoAtual);
      compassoAtual = criarCompassoPadrao([]);
      usadoAtual = 0;
    }
  });

  if (compassoAtual.events.length > 0 || measures.length === 0) {
    measures.push(compassoAtual);
  }

  return normalizarPartitura({
    ...configAtual,
    timeSignature,
    measures
  });
}

export function obterFrequenciasEventoScore(evento) {
  if (!evento || evento.type === 'rest' || !Array.isArray(evento.notes)) return [];
  const midis = [...new Set(evento.notes.map((n) => notaParaMidi(n)))].sort((a, b) => a - b);
  return midis.map((m) => midiParaFrequencia(m));
}

// ============================================================================
// Gravador Vetorial SVG (Music Engraver)
// ============================================================================

const SVG_NS = 'http://www.w3.org/2000/svg';

function criarSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      el.setAttribute(k, String(v));
    }
  });
  return el;
}

function desenharClaveSvg(parent, tipoClave, x, topY) {
  const g = criarSvgEl('g', { class: 'score-clef', fill: 'currentColor' });
  if (tipoClave === 'treble') {
    // Clave de Sol centralizada com caracol na linha 2 (G4 = topY + 30)
    const scale = 0.86;
    const tx = x;
    const ty = topY - 8;
    const path = criarSvgEl('path', {
      transform: `translate(${tx}, ${ty}) scale(${scale})`,
      d: 'M16.2 58.2c-4.5 0-8.1-2.8-8.1-7.2 0-3.5 2.5-6.1 5.8-6.1 2.4 0 4.3 1.7 4.3 4 0 2.1-1.5 3.6-3.4 3.6-1 0-1.9-.4-2.5-1 .8 2.4 2.7 3.7 5 3.7 4.4 0 7-3.4 6.2-9.5l-1.9-14.2c-6.2 3.2-10.3 8.1-10.3 14.3 0 6.1 4.6 10.6 10.8 10.6 5.2 0 9.4-3.7 9.4-9.1 0-5-3.6-8.4-8.1-8.4-3.1 0-5.4 1.8-6.2 4.3-.3 1.1.3 2.5 1.3 3.1.3.2.2.7-.2.7-1.9-.2-3.5-2.1-3.5-4.7 0-4.4 3.8-7.9 8.7-7.9 6.2 0 11 4.8 11 11.4 0 6.9-5.3 12-12.6 12-7.8 0-13.8-5.7-13.8-13.5 0-8.4 6.2-14.9 14.1-19.2L19.4 16c-.8-5.2-.1-11.2 3-14.6C24.2-.5 26.8.1 28 2.4c1.3 2.6 1.2 7.5-.7 12.1-1.4 3.4-3.6 6.2-6 8.3l1.4 10c1-.2 2-.3 2.9-.3 6.2 0 10.9 4.5 10.9 10.6 0 6.3-4.6 11-10.5 11.7l1.3 9.7c.9 7-2.6 11.7-8.7 11.7z M25.4 5.7c-1.8 2.2-2.6 6.3-2 10.5l1.2 8.2c2.1-2.1 3.7-4.8 4.4-7.9.9-3.9.4-8.6-1.3-10.6-.7-.8-1.6-.9-2.3-.2z'
    });
    g.appendChild(path);
  } else if (tipoClave === 'bass') {
    // Clave de Fá com cabeça na linha 4 (F3 = topY + 10) e dois pontos nos espaços 3 e 4
    const g4y = topY + 10;
    g.appendChild(criarSvgEl('circle', { cx: x + 7, cy: g4y, r: 4.1 }));
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 3.4,
      'stroke-linecap': 'round',
      d: `M${x + 6} ${g4y} C${x + 8} ${topY - 2}, ${x + 22} ${topY - 1}, ${x + 22} ${topY + 12} C${x + 22} ${topY + 24}, ${x + 12} ${topY + 32}, ${x + 3} ${topY + 36}`
    }));
    g.appendChild(criarSvgEl('circle', { cx: x + 28, cy: topY + 5, r: 2.3 }));
    g.appendChild(criarSvgEl('circle', { cx: x + 28, cy: topY + 15, r: 2.3 }));
  } else {
    // Clave de Dó (Alto) centralizada na linha 3 (C4 = topY + 20)
    const midY = topY + 20;
    g.appendChild(criarSvgEl('rect', { x: x + 2, y: topY, width: 3.5, height: 40 }));
    g.appendChild(criarSvgEl('rect', { x: x + 8, y: topY, width: 1.6, height: 40 }));
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2.6,
      'stroke-linecap': 'round',
      d: `M${x + 11} ${midY} C${x + 16} ${midY - 2}, ${x + 18} ${topY + 12}, ${x + 23} ${topY + 8} C${x + 27} ${topY + 4}, ${x + 23} ${topY}, ${x + 18} ${topY + 2} M${x + 11} ${midY} C${x + 16} ${midY + 2}, ${x + 18} ${topY + 28}, ${x + 23} ${topY + 32} C${x + 27} ${topY + 36}, ${x + 23} ${topY + 40}, ${x + 18} ${topY + 38}`
    }));
  }
  parent.appendChild(g);
}

function desenharAcidenteSvg(parent, tipo, x, y, scale = 1) {
  const g = criarSvgEl('g', {
    transform: `translate(${x}, ${y}) scale(${scale})`,
    class: 'score-accidental'
  });

  if (tipo === '#') {
    g.appendChild(criarSvgEl('line', { x1: -2.2, y1: -8.5, x2: -2.2, y2: 8.5, stroke: 'currentColor', 'stroke-width': 1.3 }));
    g.appendChild(criarSvgEl('line', { x1: 2.2, y1: -9.5, x2: 2.2, y2: 7.5, stroke: 'currentColor', 'stroke-width': 1.3 }));
    g.appendChild(criarSvgEl('line', { x1: -5, y1: -2, x2: 5, y2: -4, stroke: 'currentColor', 'stroke-width': 2.2 }));
    g.appendChild(criarSvgEl('line', { x1: -5, y1: 4, x2: 5, y2: 2, stroke: 'currentColor', 'stroke-width': 2.2 }));
  } else if (tipo === 'b') {
    g.appendChild(criarSvgEl('line', { x1: -2.5, y1: -11, x2: -2.5, y2: 6, stroke: 'currentColor', 'stroke-width': 1.4 }));
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      d: 'M-2.5 -0.5 C3 -3.5, 4.5 1.5, -2.5 5.5'
    }));
  } else if (tipo === 'n') {
    g.appendChild(criarSvgEl('line', { x1: -2.5, y1: -9, x2: -2.5, y2: 5, stroke: 'currentColor', 'stroke-width': 1.3 }));
    g.appendChild(criarSvgEl('line', { x1: 2.5, y1: -5, x2: 2.5, y2: 9, stroke: 'currentColor', 'stroke-width': 1.3 }));
    g.appendChild(criarSvgEl('line', { x1: -2.5, y1: -2.5, x2: 2.5, y2: -4, stroke: 'currentColor', 'stroke-width': 2.1 }));
    g.appendChild(criarSvgEl('line', { x1: -2.5, y1: 4, x2: 2.5, y2: 2.5, stroke: 'currentColor', 'stroke-width': 2.1 }));
  } else if (tipo === '##' || tipo === 'bb') {
    const txt = criarSvgEl('text', {
      x: 0,
      y: 4,
      'text-anchor': 'middle',
      'font-size': 12,
      'font-weight': 700,
      fill: 'currentColor'
    });
    txt.textContent = tipo === '##' ? '×' : 'bb';
    g.appendChild(txt);
  }

  parent.appendChild(g);
}

function desenharPausaSvg(parent, duration, x, topY) {
  const g = criarSvgEl('g', { class: 'score-rest', fill: 'currentColor' });
  const midY = topY + 20;

  if (duration === 'w') {
    // Semibreve: pendurada na 4ª linha (topY + 10)
    g.appendChild(criarSvgEl('rect', { x: x - 6, y: topY + 10, width: 12, height: 5 }));
  } else if (duration === 'h') {
    // Mínima: apoiada na 3ª linha (topY + 20)
    g.appendChild(criarSvgEl('rect', { x: x - 6, y: topY + 15, width: 12, height: 5 }));
  } else if (duration === 'q') {
    // Pausa de semínima estilizada
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2.3,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      d: `M${x - 2} ${topY + 7} L${x + 3} ${topY + 14} L${x - 3} ${topY + 21} L${x + 3} ${topY + 27} C${x - 3} ${topY + 26}, ${x - 4} ${topY + 32}, ${x + 1} ${topY + 35}`
    }));
  } else if (duration === 'e') {
    g.appendChild(criarSvgEl('circle', { cx: x - 2.5, cy: midY - 3, r: 2.6 }));
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      d: `M${x - 2} ${midY - 2} Q${x + 3} ${midY - 1} ${x + 4} ${midY - 6} L${x - 2} ${midY + 12}`
    }));
  } else {
    // Semicolcheia
    g.appendChild(criarSvgEl('circle', { cx: x - 2, cy: midY - 6, r: 2.3 }));
    g.appendChild(criarSvgEl('circle', { cx: x - 3.5, cy: midY + 1, r: 2.3 }));
    g.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      d: `M${x - 1.5} ${midY - 5} Q${x + 3} ${midY - 4} ${x + 4.5} ${midY - 9} L${x - 2.5} ${midY + 14}`
    }));
  }

  parent.appendChild(g);
}

function inicializarMapaArmadura(armadura) {
  const mapa = {};
  LETRAS_DIATONICAS.forEach((l) => {
    mapa[l] = '';
  });
  if (armadura && Array.isArray(armadura.acidentes)) {
    armadura.acidentes.forEach((acc) => {
      const parsed = parsearNomeNota(acc);
      if (parsed) {
        mapa[parsed.letra] = parsed.acidente;
      }
    });
  }
  return mapa;
}

function desenharNotasEmPauta({
  grupoEl,
  notas,
  evento,
  x,
  topY,
  tipoClave,
  estadoAcidentesCompasso,
  corNota = null,
  selectedNoteIndex = null
}) {
  const infoClave = INFO_CLAVE[tipoClave] || INFO_CLAVE.treble;
  const bottomLineY = topY + 40;
  const yParaPasso = (passo) => bottomLineY - (passo - infoClave.bottomStep) * 5;

  const ordenadas = [...notas]
    .map((n, idxOriginal) => {
      const parsed = parsearNomeNota(n.nota) || { letra: 'C', acidente: '', nota: 'C' };
      const passo = notaParaPassoDiatonico(n);
      return {
        ...n,
        origIdx: n.origIdx !== undefined ? n.origIdx : idxOriginal,
        letra: parsed.letra,
        acidente: parsed.acidente,
        passo,
        y: yParaPasso(passo)
      };
    })
    .sort((a, b) => a.passo - b.passo);

  if (ordenadas.length === 0) return null;

  const somaPassos = ordenadas.reduce((acc, n) => acc + n.passo, 0);
  const mediaPassos = somaPassos / ordenadas.length;
  const hasteParaCima = mediaPassos <= infoClave.middleStep;
  const temHaste = evento.duration !== 'w';
  const ehOca = evento.duration === 'w' || evento.duration === 'h';

  // Posição X de cada cabeça (deslocamento para intervalos de 2ª)
  const deslocamentosX = [];
  for (let i = 0; i < ordenadas.length; i += 1) {
    if (i > 0 && ordenadas[i].passo - ordenadas[i - 1].passo === 1 && deslocamentosX[i - 1] === 0) {
      deslocamentosX.push(hasteParaCima ? 10.5 : -10.5);
    } else {
      deslocamentosX.push(0);
    }
  }

  // Linhas suplementares (ledger lines)
  const passoMin = ordenadas[0].passo;
  const passoMax = ordenadas[ordenadas.length - 1].passo;
  const topLineStep = infoClave.bottomStep + 8;

  for (let p = infoClave.bottomStep - 2; p >= passoMin; p -= 2) {
    const ly = yParaPasso(p);
    grupoEl.appendChild(criarSvgEl('line', {
      x1: x - 11,
      y1: ly,
      x2: x + 11,
      y2: ly,
      class: 'score-ledger-line',
      stroke: 'currentColor',
      'stroke-width': 1.25
    }));
  }
  for (let p = topLineStep + 2; p <= passoMax; p += 2) {
    const ly = yParaPasso(p);
    grupoEl.appendChild(criarSvgEl('line', {
      x1: x - 11,
      y1: ly,
      x2: x + 11,
      y2: ly,
      class: 'score-ledger-line',
      stroke: 'currentColor',
      'stroke-width': 1.25
    }));
  }

  // Acidentes do compasso (deslocando em colunas caso haja colisão vertical)
  let colunasAcidentes = [];
  ordenadas.forEach((n, idx) => {
    const chavePasso = `${n.letra}${n.oitava}`;
    const acidenteEsperado = estadoAcidentesCompasso[chavePasso] !== undefined
      ? estadoAcidentesCompasso[chavePasso]
      : (estadoAcidentesCompasso[n.letra] || '');

    let simboloDesenhar = null;
    if (n.acidente !== acidenteEsperado) {
      simboloDesenhar = n.acidente === '' ? 'n' : n.acidente;
      estadoAcidentesCompasso[chavePasso] = n.acidente;
    }

    if (simboloDesenhar) {
      let col = 0;
      while (colunasAcidentes[col] !== undefined && Math.abs(colunasAcidentes[col] - n.y) < 16) {
        col += 1;
      }
      colunasAcidentes[col] = n.y;
      const ax = x - 14 - col * 10 + (deslocamentosX[idx] < 0 ? -9 : 0);
      desenharAcidenteSvg(grupoEl, simboloDesenhar, ax, n.y, 0.92);
    }
  });

  // Cabeças de nota, pontos de aumento e seleção individual na pauta
  ordenadas.forEach((n, idx) => {
    const nx = x + deslocamentosX[idx];
    const ehNotaSelecionada = selectedNoteIndex !== null && n.origIdx === selectedNoteIndex;

    if (ehNotaSelecionada) {
      grupoEl.appendChild(criarSvgEl('circle', {
        cx: nx,
        cy: n.y,
        r: 9.5,
        class: 'score-note-ring'
      }));
    }

    const attrs = {
      cx: nx,
      cy: n.y,
      rx: 5.7,
      ry: 4.1,
      transform: `rotate(-18 ${nx} ${n.y})`,
      class: `score-notehead${ehNotaSelecionada ? ' is-note-selected' : ''}`,
      'data-note-index': n.origIdx
    };
    if (ehOca) {
      attrs.fill = 'var(--score-paper, #fffdf8)';
      attrs.stroke = ehNotaSelecionada ? 'var(--accent, #1e4282)' : (corNota || 'currentColor');
      attrs['stroke-width'] = ehNotaSelecionada ? 2.3 : 1.9;
    } else {
      attrs.fill = ehNotaSelecionada ? 'var(--accent, #1e4282)' : (corNota || 'currentColor');
    }
    grupoEl.appendChild(criarSvgEl('ellipse', attrs));

    grupoEl.appendChild(criarSvgEl('circle', {
      cx: nx,
      cy: n.y,
      r: 11.5,
      class: 'score-note-hit',
      'data-note-index': n.origIdx
    }));

    if (evento.dotted) {
      // Se estiver exatamente sobre uma linha, desloca o ponto para cima no espaço
      const naLinha = (n.passo - infoClave.bottomStep) % 2 === 0;
      const dotY = naLinha ? n.y - 4.5 : n.y;
      grupoEl.appendChild(criarSvgEl('circle', {
        cx: nx + 10.5,
        cy: dotY,
        r: 2.1,
        fill: ehNotaSelecionada ? 'var(--accent, #1e4282)' : (corNota || 'currentColor')
      }));
    }
  });

  // Haste e bandeirolas
  let stemMeta = null;
  if (temHaste) {
    const stemX = hasteParaCima ? x + 5.2 : x - 5.2;
    const yBase = hasteParaCima ? ordenadas[0].y : ordenadas[ordenadas.length - 1].y;
    const yExtremoNotas = hasteParaCima ? ordenadas[ordenadas.length - 1].y : ordenadas[0].y;
    const stemTipDefault = hasteParaCima
      ? Math.min(topY + 20, yExtremoNotas - 28)
      : Math.max(topY + 20, yExtremoNotas + 28);

    stemMeta = {
      stemX,
      yBase,
      yTip: stemTipDefault,
      hasteParaCima,
      yMinNota: ordenadas[ordenadas.length - 1].y,
      yMaxNota: ordenadas[0].y
    };
  }

  // Articulações
  if (evento.articulation) {
    const yArtic = hasteParaCima
      ? ordenadas[0].y + 11
      : ordenadas[ordenadas.length - 1].y - 11;

    if (evento.articulation === 'staccato') {
      grupoEl.appendChild(criarSvgEl('circle', {
        cx: x,
        cy: yArtic,
        r: 2.1,
        fill: 'currentColor'
      }));
    } else if (evento.articulation === 'accent') {
      grupoEl.appendChild(criarSvgEl('path', {
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        d: `M${x - 5} ${yArtic - 3} L${x + 5} ${yArtic} L${x - 5} ${yArtic + 3}`
      }));
    } else if (evento.articulation === 'tenuto') {
      grupoEl.appendChild(criarSvgEl('line', {
        x1: x - 5.5,
        y1: yArtic,
        x2: x + 5.5,
        y2: yArtic,
        stroke: 'currentColor',
        'stroke-width': 1.8,
        'stroke-linecap': 'round'
      }));
    } else if (evento.articulation === 'fermata') {
      const fy = Math.min(topY - 12, ordenadas[ordenadas.length - 1].y - 14);
      grupoEl.appendChild(criarSvgEl('path', {
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.7,
        'stroke-linecap': 'round',
        d: `M${x - 8} ${fy + 3} A8 7 0 0 1 ${x + 8} ${fy + 3}`
      }));
      grupoEl.appendChild(criarSvgEl('circle', {
        cx: x,
        cy: fy + 2,
        r: 1.7,
        fill: 'currentColor'
      }));
    }
  }

  return stemMeta;
}

function desenharBandeirolaSvg(parent, stemX, yTip, hasteParaCima, quantidade) {
  for (let f = 0; f < quantidade; f += 1) {
    const offset = f * (hasteParaCima ? 6.5 : -6.5);
    const y0 = yTip + offset;
    const d = hasteParaCima
      ? `M${stemX} ${y0} C${stemX + 6} ${y0 + 4}, ${stemX + 10} ${y0 + 10}, ${stemX + 5} ${y0 + 17}`
      : `M${stemX} ${y0} C${stemX + 6} ${y0 - 4}, ${stemX + 10} ${y0 - 10}, ${stemX + 5} ${y0 - 17}`;
    parent.appendChild(criarSvgEl('path', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
      d
    }));
  }
}

/**
 * Renderiza toda a partitura em um elemento <svg> responsivo e clicável.
 */
export function renderizarPartituraSvg(partituraBruta, opcoes = {}) {
  const partitura = normalizarPartitura(partituraBruta);
  const {
    selectedMeasureIndex = null,
    selectedEventIndex = null,
    selectedNoteIndex = null,
    playingMeasureIndex = null,
    playingEventIndex = null,
    measuresPerSystem = 2
  } = opcoes;

  const ehGradePiano = partitura.clef === 'grand';
  const contextoTonal = resolverContextoTonal(partitura.keySignature, 'automatico');
  const compassoInfo = obterCompassoInfo(partitura.timeSignature);
  const numAcidentes = contextoTonal.armadura.quantidade;

  const marginX = 22;
  const headerHeight = 68;
  const staffGapGrand = 72; // distância entre topo da pauta Sol e topo da pauta Fá
  const systemHeight = ehGradePiano ? 198 : 122;
  const larguraSistema = 760;
  const totalLargura = larguraSistema + marginX * 2;

  const totalCompassos = Math.max(1, partitura.measures.length);
  const porSistema = Math.max(1, Math.min(4, Number(measuresPerSystem) || 2));
  const totalSistemas = Math.ceil(totalCompassos / porSistema);
  const totalAltura = headerHeight + totalSistemas * systemHeight + 28;

  const svg = criarSvgEl('svg', {
    xmlns: SVG_NS,
    viewBox: `0 0 ${totalLargura} ${totalAltura}`,
    class: 'score-svg',
    role: 'img',
    'aria-label': `Partitura: ${partitura.title}`
  });

  // Cabeçalho da partitura
  const titleEl = criarSvgEl('text', {
    x: totalLargura / 2,
    y: 28,
    'text-anchor': 'middle',
    class: 'score-svg-title',
    fill: 'currentColor'
  });
  titleEl.textContent = partitura.title;
  svg.appendChild(titleEl);

  const subParts = [];
  if (partitura.composer && partitura.composer.trim()) {
    subParts.push(partitura.composer.trim());
  }
  subParts.push(`${obterNomeAndamento(partitura.bpm)} (♩ = ${partitura.bpm})`);
  subParts.push(`${contextoTonal.tonalidadeEfetiva} maior`);

  const subtitleEl = criarSvgEl('text', {
    x: totalLargura / 2,
    y: 47,
    'text-anchor': 'middle',
    class: 'score-svg-subtitle',
    fill: 'currentColor'
  });
  subtitleEl.textContent = subParts.join('  ·  ');
  svg.appendChild(subtitleEl);

  const sistemas = [];
  for (let i = 0; i < totalCompassos; i += porSistema) {
    sistemas.push(partitura.measures.slice(i, i + porSistema));
  }

  sistemas.forEach((compassosSistema, idxSistema) => {
    const sysTopY = headerHeight + idxSistema * systemHeight + 28;
    const trebleTopY = sysTopY;
    const bassTopY = sysTopY + staffGapGrand;
    const pautas = ehGradePiano
      ? [
          { tipo: 'treble', topY: trebleTopY },
          { tipo: 'bass', topY: bassTopY }
        ]
      : [{ tipo: partitura.clef, topY: trebleTopY }];

    // Linhas das pautas
    pautas.forEach((pauta) => {
      for (let l = 0; l < 5; l += 1) {
        const y = pauta.topY + l * 10;
        svg.appendChild(criarSvgEl('line', {
          x1: marginX,
          y1: y,
          x2: marginX + larguraSistema,
          y2: y,
          class: 'score-staff-line',
          stroke: 'currentColor',
          'stroke-width': 1
        }));
      }
    });

    // Barra inicial e chave de piano se for Grade
    const barraTopoY = pautas[0].topY;
    const barraBaseY = pautas[pautas.length - 1].topY + 40;
    svg.appendChild(criarSvgEl('line', {
      x1: marginX,
      y1: barraTopoY,
      x2: marginX,
      y2: barraBaseY,
      stroke: 'currentColor',
      'stroke-width': ehGradePiano ? 2.2 : 1.4
    }));

    if (ehGradePiano) {
      const midBrace = (barraTopoY + barraBaseY) / 2;
      svg.appendChild(criarSvgEl('path', {
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 2.2,
        d: `M${marginX - 4} ${barraTopoY} C${marginX - 15} ${barraTopoY + 18}, ${marginX - 6} ${midBrace - 8}, ${marginX - 14} ${midBrace} C${marginX - 6} ${midBrace + 8}, ${marginX - 15} ${barraBaseY - 18}, ${marginX - 4} ${barraBaseY}`
      }));
    }

    // Clave, armadura e fórmula de compasso (apenas fórmula no 1º sistema)
    const temFormula = idxSistema === 0;
    const larguraIntro = 46 + numAcidentes * 11 + (temFormula ? 30 : 8);

    pautas.forEach((pauta) => {
      desenharClaveSvg(svg, pauta.tipo, marginX + 6, pauta.topY);

      if (numAcidentes > 0) {
        const ehSust = contextoTonal.armadura.tipo === 'sustenidos';
        const passos = ehSust
          ? POSICOES_ARMADURA[pauta.tipo].sustenidos
          : POSICOES_ARMADURA[pauta.tipo].bemois;
        const infoClave = INFO_CLAVE[pauta.tipo];
        const bottomY = pauta.topY + 40;

        for (let a = 0; a < numAcidentes; a += 1) {
          const ay = bottomY - (passos[a] - infoClave.bottomStep) * 5;
          desenharAcidenteSvg(svg, ehSust ? '#' : 'b', marginX + 46 + a * 11, ay, 0.88);
        }
      }

      if (temFormula) {
        const tx = marginX + 46 + numAcidentes * 11 + 12;
        const tNum = criarSvgEl('text', {
          x: tx,
          y: pauta.topY + 17,
          'text-anchor': 'middle',
          class: 'score-time-sig',
          fill: 'currentColor'
        });
        tNum.textContent = String(compassoInfo.num);

        const tDen = criarSvgEl('text', {
          x: tx,
          y: pauta.topY + 36,
          'text-anchor': 'middle',
          class: 'score-time-sig',
          fill: 'currentColor'
        });
        tDen.textContent = String(compassoInfo.den);
        svg.appendChild(tNum);
        svg.appendChild(tDen);
      }
    });

    const larguraDisponivelCompassos = larguraSistema - larguraIntro;
    const larguraCompasso = larguraDisponivelCompassos / compassosSistema.length;

    compassosSistema.forEach((compasso, idxNoSistema) => {
      const idxCompasso = idxSistema * porSistema + idxNoSistema;
      const mX = marginX + larguraIntro + idxNoSistema * larguraCompasso;
      const mFimX = mX + larguraCompasso;
      const ehUltimoCompasso = idxCompasso === totalCompassos - 1;

      // Número do compasso
      const numCompEl = criarSvgEl('text', {
        x: mX + 4,
        y: barraTopoY - 16,
        class: 'score-measure-num',
        fill: 'currentColor'
      });
      numCompEl.textContent = String(idxCompasso + 1);
      svg.appendChild(numCompEl);

      // Barra de início de ritornelo (||:)
      if (compasso.repeatStart) {
        const repX = mX + 2;
        svg.appendChild(criarSvgEl('line', {
          x1: repX,
          y1: barraTopoY,
          x2: repX,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 3.2
        }));
        svg.appendChild(criarSvgEl('line', {
          x1: repX + 5,
          y1: barraTopoY,
          x2: repX + 5,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 1.2
        }));
        pautas.forEach((pauta) => {
          svg.appendChild(criarSvgEl('circle', { cx: repX + 9.5, cy: pauta.topY + 15, r: 2.1, fill: 'currentColor' }));
          svg.appendChild(criarSvgEl('circle', { cx: repX + 9.5, cy: pauta.topY + 25, r: 2.1, fill: 'currentColor' }));
        });
      }

      // Linha divisória do compasso (barline ou fim de ritornelo :||)
      if (compasso.repeatEnd) {
        pautas.forEach((pauta) => {
          svg.appendChild(criarSvgEl('circle', { cx: mFimX - 9.5, cy: pauta.topY + 15, r: 2.1, fill: 'currentColor' }));
          svg.appendChild(criarSvgEl('circle', { cx: mFimX - 9.5, cy: pauta.topY + 25, r: 2.1, fill: 'currentColor' }));
        });
        svg.appendChild(criarSvgEl('line', {
          x1: mFimX - 5,
          y1: barraTopoY,
          x2: mFimX - 5,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 1.2
        }));
        svg.appendChild(criarSvgEl('line', {
          x1: mFimX,
          y1: barraTopoY,
          x2: mFimX,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 3.2
        }));
        if ((compasso.repeatCount || 2) > 2) {
          const repLabel = criarSvgEl('text', {
            x: mFimX - 4,
            y: barraTopoY - 6,
            'text-anchor': 'end',
            class: 'score-measure-num',
            fill: 'currentColor'
          });
          repLabel.textContent = `${compasso.repeatCount}×`;
          svg.appendChild(repLabel);
        }
      } else if (ehUltimoCompasso) {
        svg.appendChild(criarSvgEl('line', {
          x1: mFimX - 5,
          y1: barraTopoY,
          x2: mFimX - 5,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 1.2
        }));
        svg.appendChild(criarSvgEl('line', {
          x1: mFimX,
          y1: barraTopoY,
          x2: mFimX,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 3.2
        }));
      } else {
        svg.appendChild(criarSvgEl('line', {
          x1: mFimX,
          y1: barraTopoY,
          x2: mFimX,
          y2: barraBaseY,
          stroke: 'currentColor',
          'stroke-width': 1.25
        }));
      }

      const eventos = Array.isArray(compasso.events) ? compasso.events : [];
      if (eventos.length === 0) {
        pautas.forEach((pauta) => {
          desenharPausaSvg(svg, 'w', (mX + mFimX) / 2, pauta.topY);
        });
        return;
      }

      const estadoAcidentesPorPauta = pautas.map(() => inicializarMapaArmadura(contextoTonal.armadura));
      const pesos = eventos.map((e) => Math.max(0.45, Math.sqrt(calcularDuracaoEvento(e))));
      const somaPesos = pesos.reduce((a, b) => a + b, 0);
      const padEsquerda = 22;
      const padDireita = 18;
      const areaUtil = Math.max(40, larguraCompasso - padEsquerda - padDireita);

      let cursorPeso = 0;
      const registroHastesPorPauta = pautas.map(() => []);

      eventos.forEach((evento, idxEvento) => {
        const pesoAtual = pesos[idxEvento];
        const centroFracao = (cursorPeso + pesoAtual * 0.45) / somaPesos;
        cursorPeso += pesoAtual;
        const evX = mX + padEsquerda + centroFracao * areaUtil;

        const estaSelecionado = idxCompasso === selectedMeasureIndex && idxEvento === selectedEventIndex;
        const estaTocando = idxCompasso === playingMeasureIndex && idxEvento === playingEventIndex;

        const evGroup = criarSvgEl('g', {
          class: `score-event-group${estaSelecionado ? ' is-selected' : ''}${estaTocando ? ' is-playing' : ''}`,
          'data-measure-index': idxCompasso,
          'data-event-index': idxEvento,
          tabindex: '0',
          role: 'button',
          'aria-label': `Compasso ${idxCompasso + 1}, evento ${idxEvento + 1}${evento.chordSymbol ? `, acorde ${evento.chordSymbol}` : ''}`
        });

        // Área clicável invisível generosa + destaque quando selecionado/tocando
        const larguraHit = Math.max(26, (pesoAtual / somaPesos) * areaUtil);
        evGroup.appendChild(criarSvgEl('rect', {
          x: evX - larguraHit / 2,
          y: barraTopoY - 12,
          width: larguraHit,
          height: barraBaseY - barraTopoY + 28,
          rx: 6,
          class: 'score-event-hitbox'
        }));

        // Cifra acima da pauta
        if (evento.chordSymbol && evento.chordSymbol.trim()) {
          const cifraEl = criarSvgEl('text', {
            x: evX,
            y: barraTopoY - 17,
            'text-anchor': 'middle',
            class: 'score-chord-symbol',
            fill: 'currentColor'
          });
          cifraEl.textContent = evento.chordSymbol.trim();
          evGroup.appendChild(cifraEl);
        }

        // Dinâmica abaixo da pauta
        if (evento.dynamic) {
          const dynEl = criarSvgEl('text', {
            x: evX,
            y: barraBaseY + 20,
            'text-anchor': 'middle',
            class: 'score-dynamic',
            fill: 'currentColor'
          });
          dynEl.textContent = evento.dynamic;
          evGroup.appendChild(dynEl);
        }

        if (evento.type === 'rest') {
          pautas.forEach((pauta, idxPauta) => {
            if (!ehGradePiano || idxPauta === 0) {
              desenharPausaSvg(evGroup, evento.duration, evX, pauta.topY);
            }
          });
        } else {
          const notasEv = (Array.isArray(evento.notes) ? evento.notes : []).map((n, origIdx) => ({
            ...n,
            origIdx
          }));
          const notaSelParaEvento = estaSelecionado ? selectedNoteIndex : null;
          if (ehGradePiano) {
            const notasSol = notasEv.filter((n) => notaParaMidi(n) >= 60);
            const notasFa = notasEv.filter((n) => notaParaMidi(n) < 60);

            if (notasSol.length > 0) {
              const stem = desenharNotasEmPauta({
                grupoEl: evGroup,
                notas: notasSol,
                evento,
                x: evX,
                topY: pautas[0].topY,
                tipoClave: 'treble',
                estadoAcidentesCompasso: estadoAcidentesPorPauta[0],
                selectedNoteIndex: notaSelParaEvento
              });
              if (stem) registroHastesPorPauta[0].push({ idxEvento, evento, stem, evGroup });
            } else {
              desenharPausaSvg(evGroup, evento.duration, evX, pautas[0].topY);
            }

            if (notasFa.length > 0) {
              const stem = desenharNotasEmPauta({
                grupoEl: evGroup,
                notas: notasFa,
                evento,
                x: evX,
                topY: pautas[1].topY,
                tipoClave: 'bass',
                estadoAcidentesCompasso: estadoAcidentesPorPauta[1],
                selectedNoteIndex: notaSelParaEvento
              });
              if (stem) registroHastesPorPauta[1].push({ idxEvento, evento, stem, evGroup });
            } else {
              desenharPausaSvg(evGroup, evento.duration, evX, pautas[1].topY);
            }
          } else {
            const stem = desenharNotasEmPauta({
              grupoEl: evGroup,
              notas: notasEv,
              evento,
              x: evX,
              topY: pautas[0].topY,
              tipoClave: pautas[0].tipo,
              estadoAcidentesCompasso: estadoAcidentesPorPauta[0],
              selectedNoteIndex: notaSelParaEvento
            });
            if (stem) registroHastesPorPauta[0].push({ idxEvento, evento, stem, evGroup });
          }
        }

        // Ligadura (tie) simples para próximo evento
        if (evento.tie && idxEvento < eventos.length - 1 && evento.type !== 'rest') {
          const nextX = evX + larguraHit * 0.9;
          const tieY = barraBaseY - 6;
          evGroup.appendChild(criarSvgEl('path', {
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': 1.5,
            d: `M${evX + 4} ${tieY} Q${(evX + nextX) / 2} ${tieY + 10} ${nextX - 4} ${tieY}`
          }));
        }

        svg.appendChild(evGroup);
      });

      // Hastes, colchetes (beams) e bandeirolas por pauta dentro do compasso
      registroHastesPorPauta.forEach((itensHaste) => {
        let i = 0;
        while (i < itensHaste.length) {
          const atual = itensHaste[i];
          const ehColcheiaOuMenor = atual.evento.duration === 'e' || atual.evento.duration === 's';

          if (ehColcheiaOuMenor) {
            const grupoBeam = [atual];
            let j = i + 1;
            while (
              j < itensHaste.length &&
              grupoBeam.length < 4 &&
              itensHaste[j].idxEvento === itensHaste[j - 1].idxEvento + 1 &&
              (itensHaste[j].evento.duration === 'e' || itensHaste[j].evento.duration === 's') &&
              itensHaste[j].stem.hasteParaCima === atual.stem.hasteParaCima
            ) {
              grupoBeam.push(itensHaste[j]);
              j += 1;
            }

            if (grupoBeam.length >= 2) {
              const paraCima = atual.stem.hasteParaCima;
              const yBeam = paraCima
                ? Math.min(...grupoBeam.map((g) => g.stem.yTip))
                : Math.max(...grupoBeam.map((g) => g.stem.yTip));

              grupoBeam.forEach((gItem) => {
                gItem.evGroup.appendChild(criarSvgEl('line', {
                  x1: gItem.stem.stemX,
                  y1: gItem.stem.yBase,
                  x2: gItem.stem.stemX,
                  y2: yBeam,
                  stroke: 'currentColor',
                  'stroke-width': 1.6
                }));
              });

              const primeiro = grupoBeam[0];
              const ultimo = grupoBeam[grupoBeam.length - 1];
              svg.appendChild(criarSvgEl('line', {
                x1: primeiro.stem.stemX - 0.8,
                y1: yBeam,
                x2: ultimo.stem.stemX + 0.8,
                y2: yBeam,
                stroke: 'currentColor',
                'stroke-width': 4.2
              }));

              // Segunda barra para semicolcheias
              for (let k = 0; k < grupoBeam.length; k += 1) {
                if (grupoBeam[k].evento.duration === 's') {
                  const yBeam2 = yBeam + (paraCima ? 6.5 : -6.5);
                  const proxEhS = k + 1 < grupoBeam.length && grupoBeam[k + 1].evento.duration === 's';
                  const xIni = grupoBeam[k].stem.stemX;
                  const xFim = proxEhS
                    ? grupoBeam[k + 1].stem.stemX
                    : (k > 0 ? grupoBeam[k].stem.stemX - 10 : grupoBeam[k].stem.stemX + 10);
                  svg.appendChild(criarSvgEl('line', {
                    x1: xIni,
                    y1: yBeam2,
                    x2: xFim,
                    y2: yBeam2,
                    stroke: 'currentColor',
                    'stroke-width': 3.5
                  }));
                }
              }

              i = j;
              continue;
            }
          }

          // Haste individual + bandeirola se colcheia/semicolcheia isolada
          atual.evGroup.appendChild(criarSvgEl('line', {
            x1: atual.stem.stemX,
            y1: atual.stem.yBase,
            x2: atual.stem.stemX,
            y2: atual.stem.yTip,
            stroke: 'currentColor',
            'stroke-width': 1.6
          }));

          if (atual.evento.duration === 'e') {
            desenharBandeirolaSvg(atual.evGroup, atual.stem.stemX, atual.stem.yTip, atual.stem.hasteParaCima, 1);
          } else if (atual.evento.duration === 's') {
            desenharBandeirolaSvg(atual.evGroup, atual.stem.stemX, atual.stem.yTip, atual.stem.hasteParaCima, 2);
          }

          i += 1;
        }
      });
    });
  });

  return svg;
}

export function exportarPartituraSvg(svgElement, titulo = 'partitura') {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true);
  clone.setAttribute('style', 'background-color: #fffdf8; color: #16171b; font-family: system-ui, sans-serif;');
  const styleEl = document.createElementNS(SVG_NS, 'style');
  styleEl.textContent = `
    .score-svg-title { font-size: 20px; font-weight: 700; }
    .score-svg-subtitle { font-size: 12px; opacity: 0.72; }
    .score-time-sig { font-size: 19px; font-weight: 800; }
    .score-chord-symbol { font-size: 14px; font-weight: 700; fill: #1e4282; }
    .score-measure-num { font-size: 10px; opacity: 0.55; }
    .score-dynamic { font-size: 12px; font-style: italic; font-weight: 700; }
    .score-event-hitbox { fill: transparent; }
  `;
  clone.insertBefore(styleEl, clone.firstChild);

  const serializer = new XMLSerializer();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  const slug = (titulo || 'partitura')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'partitura';

  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.svg`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
