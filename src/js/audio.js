/**
 * Sintetizador de áudio polifônico usando Web Audio API pura (ES6+).
 * Calcula frequências exatas (afinação temperada A4 = 440 Hz), gera múltiplos timbres
 * e oferece modos de reprodução (junto, dedilhado, nota a nota, 1-3-5, 5-3-1, 3-1-5, etc.)
 * compatíveis com navegadores modernos, Android e Android WebView offline.
 */

export const TIMBRES_DISPONIVEIS = [
  { id: 'piano', nome: 'Suave' },
  { id: 'sino', nome: 'Sino' },
  { id: 'quadrado', nome: 'Quadrado' },
  { id: 'serrilhado', nome: 'Serrilhado' },
  { id: 'senoidal', nome: 'Senoidal' },
  { id: 'orgao', nome: 'Órgão' },
  { id: 'cordas', nome: 'Cordas' }
];

export const MODOS_TOQUE_ACORDE = [
  { id: 'junto', nome: 'Junto (simultâneo)', curto: 'Junto' },
  { id: 'dedilhado', nome: 'Dedilhado suave', curto: 'Dedilhado' },
  { id: 'nota-a-nota', nome: 'Nota a nota (1 3 5...)', curto: 'Nota a nota' },
  { id: '1-3-5', nome: '1 · 3 · 5', curto: '1-3-5' },
  { id: '5-3-1', nome: '5 · 3 · 1', curto: '5-3-1' },
  { id: '3-1-5', nome: '3 · 1 · 5', curto: '3-1-5' },
  { id: '5-1-3', nome: '5 · 1 · 3', curto: '5-1-3' },
  { id: '1-5-3', nome: '1 · 5 · 3', curto: '1-5-3' },
  { id: '3-5-1', nome: '3 · 5 · 1', curto: '3-5-1' },
  { id: 'vai-e-volta', nome: 'Vai e volta (1 3 5 3)', curto: '1-3-5-3' }
];

export const MODO_TOQUE_PADRAO = 'junto';

const IDS_TIMBRES_VALIDOS = new Set(TIMBRES_DISPONIVEIS.map((t) => t.id));
const IDS_MODOS_VALIDOS = new Set(MODOS_TOQUE_ACORDE.map((m) => m.id));

let contextoAudio = null;
let nosAtivos = [];
let timersSequencia = [];
let sequenciaEmExecucao = false;
let metronomoLivreLigado = false;
let timerMetronomoLivre = null;
let configMetronomoLivre = {
  bpm: 104,
  beatsPorCompasso: 4,
  beatAtual: 0,
  onBeat: null,
  onStop: null
};
let timbreAtual = 'piano';
let modoToquePadrao = MODO_TOQUE_PADRAO;

export function definirTimbre(id) {
  timbreAtual = IDS_TIMBRES_VALIDOS.has(id) ? id : 'piano';
  return timbreAtual;
}

export function obterTimbreAtual() {
  return timbreAtual;
}

export function normalizarModoToque(id) {
  return IDS_MODOS_VALIDOS.has(id) ? id : MODO_TOQUE_PADRAO;
}

export function definirModoToquePadrao(id) {
  modoToquePadrao = normalizarModoToque(id);
  return modoToquePadrao;
}

export function obterModoToquePadrao() {
  return modoToquePadrao;
}

export function obterRotuloModoToque(id) {
  const encontrado = MODOS_TOQUE_ACORDE.find((m) => m.id === id);
  return encontrado ? encontrado.curto : 'Junto';
}

/**
 * Ordena as frequências de um acorde e define o espaçamento temporal conforme o padrão escolhido.
 */
export function ordenarFrequenciasParaModo(frequencias, modo = modoToquePadrao, opcoes = {}) {
  const ordenadas = [...(frequencias || [])]
    .filter((f) => Number.isFinite(f) && f > 0)
    .sort((a, b) => a - b);

  const modoEfetivo = normalizarModoToque(modo);
  const {
    duracao = 1.15,
    atrasoNota = 0.175
  } = opcoes;

  if (ordenadas.length <= 1) {
    return {
      modo: modoEfetivo,
      sequencia: ordenadas,
      atrasoSeg: 0,
      duracaoNota: duracao
    };
  }

  if (modoEfetivo === 'junto') {
    return {
      modo: modoEfetivo,
      sequencia: ordenadas,
      atrasoSeg: 0.01,
      duracaoNota: duracao
    };
  }

  if (modoEfetivo === 'dedilhado') {
    return {
      modo: modoEfetivo,
      sequencia: ordenadas,
      atrasoSeg: 0.055,
      duracaoNota: duracao
    };
  }

  const duracaoArpejo = Math.max(0.62, duracao * 0.62);
  let sequencia = ordenadas;

  if (modoEfetivo === '5-3-1') {
    sequencia = [...ordenadas].reverse();
  } else if (modoEfetivo === '3-1-5') {
    sequencia = ordenadas.length >= 3
      ? [ordenadas[1], ordenadas[0], ordenadas[2], ...ordenadas.slice(3)]
      : [...ordenadas].reverse();
  } else if (modoEfetivo === '5-1-3') {
    sequencia = ordenadas.length >= 3
      ? [ordenadas[2], ordenadas[0], ordenadas[1], ...ordenadas.slice(3)]
      : [...ordenadas].reverse();
  } else if (modoEfetivo === '1-5-3') {
    sequencia = ordenadas.length >= 3
      ? [ordenadas[0], ordenadas[2], ordenadas[1], ...ordenadas.slice(3)]
      : ordenadas;
  } else if (modoEfetivo === '3-5-1') {
    sequencia = ordenadas.length >= 3
      ? [ordenadas[1], ordenadas[2], ordenadas[0], ...ordenadas.slice(3)]
      : [...ordenadas].reverse();
  } else if (modoEfetivo === 'vai-e-volta') {
    const retorno = ordenadas.length > 2 ? ordenadas.slice(1, -1).reverse() : [];
    sequencia = [...ordenadas, ...retorno];
  }

  return {
    modo: modoEfetivo,
    sequencia,
    atrasoSeg: atrasoNota,
    duracaoNota: duracaoArpejo
  };
}

function obterAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!contextoAudio) {
    contextoAudio = new AudioCtx();
  }
  if (contextoAudio.state === 'suspended') {
    contextoAudio.resume().catch(() => {});
  }
  return contextoAudio;
}

/**
 * Converte número de nota MIDI (ex.: 60 = C4, 69 = A4) em frequência exata em Hertz.
 */
export function midiParaFrequencia(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Converte uma lista de notas MIDI em suas frequências (Hz).
 */
export function midisParaFrequencias(midis) {
  return (midis || []).map((midi) => midiParaFrequencia(midi));
}

function limparVozesAnteriores(ctx) {
  const agora = ctx ? ctx.currentTime : 0;
  nosAtivos.forEach(({ gain, oscs }) => {
    try {
      gain.gain.cancelScheduledValues(agora);
      gain.gain.setTargetAtTime(0.0001, agora, 0.02);
      (oscs || []).forEach((osc) => {
        try {
          osc.stop(agora + 0.08);
        } catch {
          // Ignora oscilador já encerrado
        }
      });
    } catch {
      // Ignora nós já encerrados
    }
  });
  nosAtivos = [];
}

/**
 * Interrompe o metrônomo livre (prática isolada).
 */
export function pararMetronomoLivre() {
  if (timerMetronomoLivre) {
    clearTimeout(timerMetronomoLivre);
    timerMetronomoLivre = null;
  }
  const estavaAtivo = metronomoLivreLigado;
  metronomoLivreLigado = false;
  const cb = configMetronomoLivre.onStop;
  configMetronomoLivre.onStop = null;
  configMetronomoLivre.onBeat = null;
  if (estavaAtivo && typeof cb === 'function') {
    cb();
  }
}

export function metronomoLivreAtivo() {
  return metronomoLivreLigado;
}

export function atualizarMetronomoLivre({ bpm, beatsPorCompasso } = {}) {
  if (bpm !== undefined) {
    configMetronomoLivre.bpm = Math.max(40, Math.min(220, Number(bpm) || 104));
  }
  if (beatsPorCompasso !== undefined) {
    const b = Number(beatsPorCompasso);
    configMetronomoLivre.beatsPorCompasso = [2, 3, 4, 6].includes(b) ? b : 4;
    if (configMetronomoLivre.beatAtual >= configMetronomoLivre.beatsPorCompasso) {
      configMetronomoLivre.beatAtual = 0;
    }
  }
}

export function iniciarMetronomoLivre({ bpm = 104, beatsPorCompasso = 4, onBeat, onStop } = {}) {
  const ctx = obterAudioContext();
  if (!ctx) return false;

  pararAudio();
  metronomoLivreLigado = true;
  configMetronomoLivre = {
    bpm: Math.max(40, Math.min(220, Number(bpm) || 104)),
    beatsPorCompasso: [2, 3, 4, 6].includes(Number(beatsPorCompasso)) ? Number(beatsPorCompasso) : 4,
    beatAtual: 0,
    onBeat: typeof onBeat === 'function' ? onBeat : null,
    onStop: typeof onStop === 'function' ? onStop : null
  };

  let proximoPulsoMs = performance.now();

  const agendarProximo = () => {
    if (!metronomoLivreLigado) return;
    const totalBeats = configMetronomoLivre.beatsPorCompasso;
    const beatIdx = configMetronomoLivre.beatAtual % totalBeats;
    const acentuado = beatIdx === 0;
    tocarClickMetronomo(acentuado);
    if (typeof configMetronomoLivre.onBeat === 'function') {
      configMetronomoLivre.onBeat(beatIdx, acentuado);
    }
    configMetronomoLivre.beatAtual = (beatIdx + 1) % totalBeats;

    const intervaloMs = 60000 / configMetronomoLivre.bpm;
    proximoPulsoMs += intervaloMs;
    const agora = performance.now();
    const esperaMs = Math.max(16, Math.round(proximoPulsoMs - agora));
    if (agora - proximoPulsoMs > intervaloMs) {
      proximoPulsoMs = agora + intervaloMs;
    }
    timerMetronomoLivre = setTimeout(agendarProximo, esperaMs);
  };

  agendarProximo();
  return true;
}

/**
 * Interrompe qualquer sequência, metrônomo livre ou acorde em reprodução.
 */
export function pararAudio(onFinish) {
  pararMetronomoLivre();
  timersSequencia.forEach((id) => clearTimeout(id));
  timersSequencia = [];
  sequenciaEmExecucao = false;
  if (contextoAudio) {
    limparVozesAnteriores(contextoAudio);
  }
  if (typeof onFinish === 'function') {
    onFinish();
  }
}

export function audioSequenciaAtiva() {
  return sequenciaEmExecucao;
}

function criarVozTimbre(ctx, master, freq, inicio, duracao, ganhoPorVoz, timbre) {
  const oscs = [];
  const env = ctx.createGain();
  env.connect(master);

  if (timbre === 'sino') {
    const fimSino = inicio + Math.max(duracao, 1.15);
    const parciais = [
      { ratio: 1, ganho: 0.72, decay: duracao * 1.1 },
      { ratio: 2, ganho: 0.34, decay: duracao * 0.7 },
      { ratio: 2.756, ganho: 0.24, decay: duracao * 0.5 },
      { ratio: 5.404, ganho: 0.11, decay: duracao * 0.28 }
    ];

    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(ganhoPorVoz, inicio + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, fimSino);

    parciais.forEach((p) => {
      const f = freq * p.ratio;
      if (f > 14000) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, inicio);

      const g = ctx.createGain();
      g.gain.setValueAtTime(p.ganho, inicio);
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + Math.max(0.18, p.decay));

      osc.connect(g);
      g.connect(env);
      osc.start(inicio);
      osc.stop(fimSino + 0.04);
      oscs.push(osc);
    });

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'senoidal') {
    const fim = inicio + duracao;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, inicio);

    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(ganhoPorVoz * 1.08, inicio + 0.022);
    env.gain.exponentialRampToValueAtTime(ganhoPorVoz * 0.62, inicio + Math.min(0.35, duracao * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    osc.connect(env);
    osc.start(inicio);
    osc.stop(fim + 0.04);
    oscs.push(osc);
    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'quadrado') {
    const fim = inicio + duracao;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, inicio);

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(Math.min(2500, freq * 4.4), inicio);
    filtro.Q.setValueAtTime(0.9, inicio);

    const pico = ganhoPorVoz * 0.62;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.015);
    env.gain.exponentialRampToValueAtTime(pico * 0.55, inicio + Math.min(0.28, duracao * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    osc.connect(filtro);
    filtro.connect(env);
    osc.start(inicio);
    osc.stop(fim + 0.04);
    oscs.push(osc);
    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'serrilhado') {
    const fim = inicio + duracao;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, inicio);

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(Math.min(3600, freq * 6.2), inicio);
    filtro.frequency.exponentialRampToValueAtTime(Math.min(1800, freq * 3.1), fim);
    filtro.Q.setValueAtTime(1.1, inicio);

    const pico = ganhoPorVoz * 0.66;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.018);
    env.gain.exponentialRampToValueAtTime(pico * 0.52, inicio + Math.min(0.32, duracao * 0.38));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    osc.connect(filtro);
    filtro.connect(env);
    osc.start(inicio);
    osc.stop(fim + 0.04);
    oscs.push(osc);
    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'orgao') {
    const fim = inicio + duracao;
    const harmonicos = [
      { mult: 1, amp: 0.65 },
      { mult: 2, amp: 0.38 },
      { mult: 3, amp: 0.2 }
    ];

    const pico = ganhoPorVoz * 0.72;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.025);
    env.gain.setValueAtTime(pico * 0.85, Math.max(inicio + 0.04, fim - 0.16));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    harmonicos.forEach((h) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * h.mult, inicio);

      const g = ctx.createGain();
      g.gain.setValueAtTime(h.amp, inicio);

      osc.connect(g);
      g.connect(env);
      osc.start(inicio);
      osc.stop(fim + 0.04);
      oscs.push(osc);
    });

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'cordas') {
    const fim = inicio + Math.max(duracao, 1.05);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(Math.min(2400, freq * 4.2), inicio);
    filtro.Q.setValueAtTime(0.6, inicio);
    filtro.connect(env);

    const pico = ganhoPorVoz * 0.68;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.14);
    env.gain.setValueAtTime(pico * 0.82, Math.max(inicio + 0.18, fim - 0.28));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    [-7, 7].forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, inicio);
      osc.detune.setValueAtTime(detune, inicio);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, inicio);

      osc.connect(g);
      g.connect(filtro);
      osc.start(inicio);
      osc.stop(fim + 0.04);
      oscs.push(osc);
    });

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  // Padrão: Suave ('piano') — triângulo + leve harmônico de oitava filtrado
  const fim = inicio + duracao;
  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, inicio);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, inicio);

  const gainHarm = ctx.createGain();
  gainHarm.gain.setValueAtTime(0.14, inicio);

  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(Math.min(3400, freq * 5.2), inicio);
  filtro.Q.setValueAtTime(0.7, inicio);

  env.gain.setValueAtTime(0.0001, inicio);
  env.gain.linearRampToValueAtTime(ganhoPorVoz, inicio + 0.018);
  env.gain.exponentialRampToValueAtTime(ganhoPorVoz * 0.45, inicio + Math.min(0.32, duracao * 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, fim);

  osc1.connect(filtro);
  osc2.connect(gainHarm);
  gainHarm.connect(filtro);
  filtro.connect(env);

  osc1.start(inicio);
  osc2.start(inicio);
  osc1.stop(fim + 0.04);
  osc2.stop(fim + 0.04);

  oscs.push(osc1, osc2);
  nosAtivos.push({ gain: env, oscs });
}

/**
 * Toca um conjunto de frequências em Hz respeitando o padrão de toque escolhido (junto, 1-3-5, 5-3-1, etc.).
 */
export function tocarFrequencias(frequencias, opcoes = {}) {
  if (!Array.isArray(frequencias) || frequencias.length === 0) return false;
  const ctx = obterAudioContext();
  if (!ctx) return false;

  const {
    duracao = 1.15,
    atrasoNota = 0.175,
    interromperAnteriores = true,
    timbre = timbreAtual,
    modoToque = modoToquePadrao,
    ganhoMultiplicador = 1
  } = opcoes;

  if (interromperAnteriores) {
    limparVozesAnteriores(ctx);
  }

  const plano = ordenarFrequenciasParaModo(frequencias, modoToque, { duracao, atrasoNota });
  if (plano.sequencia.length === 0) return false;

  const agora = ctx.currentTime + 0.01;
  const notasDistintas = Math.max(1, new Set(plano.sequencia).size);
  const ganhoBase = plano.atrasoSeg >= 0.1
    ? Math.min(0.28, 0.42 / Math.sqrt(Math.min(3, notasDistintas)))
    : Math.min(0.24, 0.44 / Math.sqrt(notasDistintas));
  const ganhoPorVoz = Math.max(0.04, Math.min(0.36, ganhoBase * ganhoMultiplicador));
  const timbreEfetivo = IDS_TIMBRES_VALIDOS.has(timbre) ? timbre : timbreAtual;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.9, agora);
  master.connect(ctx.destination);

  plano.sequencia.forEach((freq, idx) => {
    const inicio = agora + idx * plano.atrasoSeg;
    criarVozTimbre(ctx, master, freq, inicio, plano.duracaoNota, ganhoPorVoz, timbreEfetivo);
  });

  return true;
}

/**
 * Toca um acorde a partir da lista de notas MIDI.
 */
export function tocarMidis(midis, opcoes = {}) {
  return tocarFrequencias(midisParaFrequencias(midis), opcoes);
}

/**
 * Gera um clique curto de metrônomo (tempo forte acentuado e tempos fracos suaves).
 */
export function tocarClickMetronomo(acentuado = false) {
  const ctx = obterAudioContext();
  if (!ctx) return;

  const agora = ctx.currentTime;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(acentuado ? 1320 : 880, agora);
  osc.frequency.exponentialRampToValueAtTime(acentuado ? 660 : 440, agora + 0.035);

  env.gain.setValueAtTime(0.0001, agora);
  env.gain.linearRampToValueAtTime(acentuado ? 0.22 : 0.13, agora + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, agora + 0.055);

  osc.connect(env);
  env.connect(ctx.destination);
  osc.start(agora);
  osc.stop(agora + 0.065);
}

const GANHO_DINAMICA = {
  pp: 0.45,
  p: 0.62,
  mp: 0.8,
  mf: 1,
  f: 1.2,
  ff: 1.38
};

/**
 * Reproduz a partitura compasso por compasso respeitando BPM, duração das figuras,
 * dinâmicas, pausas e metrônomo opcional.
 */
export function tocarPartitura(partitura, opcoes = {}) {
  if (!partitura || !Array.isArray(partitura.measures) || partitura.measures.length === 0) {
    return false;
  }
  const ctx = obterAudioContext();
  if (!ctx) return false;

  pararAudio();
  sequenciaEmExecucao = true;

  const {
    obterFrequencias,
    obterDuracaoTempos,
    capacidadeCompasso = 4,
    onStep,
    onDone
  } = opcoes;

  const bpm = Math.max(40, Math.min(220, Number(partitura.bpm) || 104));
  const msPorSeminima = 60000 / bpm;
  const usarMetronomo = Boolean(partitura.metronome);

  // Expande compassos respeitando ritornelos (repeatStart / repeatEnd)
  const compassosOriginais = partitura.measures;
  const voltasRestantesCompasso = compassosOriginais.map((m) =>
    m && m.repeatEnd ? Math.max(1, Math.min(7, (Number(m.repeatCount) || 2) - 1)) : 0
  );
  const sequenciaCompassos = [];
  const maxCompassosExec = Math.max(128, compassosOriginais.length * 12);
  let cursorComp = 0;
  while (cursorComp < compassosOriginais.length && sequenciaCompassos.length < maxCompassosExec) {
    sequenciaCompassos.push({ compasso: compassosOriginais[cursorComp], idxCompasso: cursorComp });
    if (voltasRestantesCompasso[cursorComp] > 0) {
      voltasRestantesCompasso[cursorComp] -= 1;
      let destino = 0;
      for (let k = cursorComp; k >= 0; k -= 1) {
        if (compassosOriginais[k] && compassosOriginais[k].repeatStart) {
          destino = k;
          break;
        }
      }
      cursorComp = destino;
    } else {
      cursorComp += 1;
    }
  }

  let tempoAcumuladoMs = 0;
  let dinamicaAtual = 'mf';

  sequenciaCompassos.forEach(({ compasso, idxCompasso }) => {
    const eventos = Array.isArray(compasso.events) ? compasso.events : [];
    const totalTemposCompasso = eventos.reduce(
      (acc, ev) => acc + (typeof obterDuracaoTempos === 'function' ? obterDuracaoTempos(ev) : 1),
      0
    );
    const duracaoCompassoTempos = Math.max(totalTemposCompasso, Number(capacidadeCompasso) || 4);

    if (usarMetronomo) {
      const qtdClicks = Math.max(1, Math.floor(duracaoCompassoTempos + 0.001));
      for (let b = 0; b < qtdClicks; b += 1) {
        const clickId = setTimeout(() => {
          if (!sequenciaEmExecucao) return;
          tocarClickMetronomo(b === 0);
        }, tempoAcumuladoMs + b * msPorSeminima);
        timersSequencia.push(clickId);
      }
    }

    if (eventos.length === 0) {
      const idVazio = setTimeout(() => {
        if (!sequenciaEmExecucao) return;
        if (typeof onStep === 'function') {
          onStep({ measureIndex: idxCompasso, eventIndex: null });
        }
      }, tempoAcumuladoMs);
      timersSequencia.push(idVazio);
      tempoAcumuladoMs += duracaoCompassoTempos * msPorSeminima;
      return;
    }

    let cursorCompassoMs = 0;
    eventos.forEach((evento, idxEvento) => {
      if (evento.dynamic && GANHO_DINAMICA[evento.dynamic]) {
        dinamicaAtual = evento.dynamic;
      }
      const tempos = typeof obterDuracaoTempos === 'function' ? obterDuracaoTempos(evento) : 1;
      const duracaoEventoMs = Math.max(120, tempos * msPorSeminima);
      const multiplicadorArtic = evento.articulation === 'staccato'
        ? 0.45
        : evento.articulation === 'fermata'
          ? 1.55
          : 0.94;
      const ganhoDin = (GANHO_DINAMICA[dinamicaAtual] || 1) * (evento.articulation === 'accent' ? 1.18 : 1);
      const freqs = typeof obterFrequencias === 'function' ? obterFrequencias(evento) : [];

      const evTimer = setTimeout(() => {
        if (!sequenciaEmExecucao) return;
        if (typeof onStep === 'function') {
          onStep({ measureIndex: idxCompasso, eventIndex: idxEvento });
        }
        if (freqs.length > 0 && evento.type !== 'rest') {
          tocarFrequencias(freqs, {
            duracao: Math.max(0.18, (duracaoEventoMs * multiplicadorArtic) / 1000),
            atrasoNota: 0.015,
            interromperAnteriores: true,
            modoToque: 'junto',
            ganhoMultiplicador: ganhoDin
          });
        } else if (evento.type === 'rest') {
          limparVozesAnteriores(ctx);
        }
      }, tempoAcumuladoMs + cursorCompassoMs);
      timersSequencia.push(evTimer);

      cursorCompassoMs += evento.articulation === 'fermata' ? duracaoEventoMs * 1.45 : duracaoEventoMs;
    });

    tempoAcumuladoMs += cursorCompassoMs;
  });

  const fimId = setTimeout(() => {
    sequenciaEmExecucao = false;
    timersSequencia = [];
    if (typeof onDone === 'function') onDone();
  }, tempoAcumuladoMs + 220);
  timersSequencia.push(fimId);

  return true;
}

/**
 * Expande uma lista de acordes respeitando marcações de ritornelo (início ||:, fim :|| e repetições).
 */
export function expandirItensComRitornelo(itens) {
  if (!Array.isArray(itens) || itens.length === 0) return [];
  const voltasRestantes = itens.map((item) => {
    const rit = item && item.ritornelo;
    if (!rit || !rit.fim) return 0;
    const rep = Number(rit.repeticoes);
    return Number.isFinite(rep) ? Math.max(1, Math.min(7, Math.round(rep) - 1)) : 1;
  });

  const passos = [];
  const maxPassos = Math.max(256, itens.length * 16);
  let cursor = 0;

  while (cursor < itens.length && passos.length < maxPassos) {
    passos.push({
      ...itens[cursor],
      indiceOriginal: cursor
    });

    if (voltasRestantes[cursor] > 0) {
      voltasRestantes[cursor] -= 1;
      let inicioRitornelo = 0;
      for (let k = cursor; k >= 0; k -= 1) {
        if (itens[k] && itens[k].ritornelo && itens[k].ritornelo.inicio) {
          inicioRitornelo = k;
          break;
        }
      }
      cursor = inicioRitornelo;
    } else {
      cursor += 1;
    }
  }

  return passos;
}

/**
 * Toca uma sequência de acordes (cada item com { frequencias, modoToque?, duracaoTempos?, ritornelo? })
 * respeitando o modo individual, duração rítmica e ritornelos de cada acorde.
 */
export function tocarSequenciaAcordes(itens, opcoes = {}) {
  if (!Array.isArray(itens) || itens.length === 0) return false;
  const ctx = obterAudioContext();
  if (!ctx) return false;

  pararAudio();
  sequenciaEmExecucao = true;

  const {
    intervaloMs = 780,
    bpm = 104,
    metronomo = false,
    beatsPorCompasso = 4,
    loop = false,
    obterLoopAtivo,
    onStep,
    onBeat,
    onDone
  } = opcoes;

  const bpmEfetivo = Math.max(40, Math.min(220, Number(bpm) || 104));
  const msPorSeminima = 60000 / bpmEfetivo;
  const beatsComp = [2, 3, 4, 6].includes(Number(beatsPorCompasso)) ? Number(beatsPorCompasso) : 4;
  const usarMetronomo = Boolean(metronomo);
  const sequenciaExpandida = expandirItensComRitornelo(itens);

  const etapas = [];
  let duracaoCicloMs = 0;
  sequenciaExpandida.forEach((item, idx) => {
    const indiceOriginal = item.indiceOriginal !== undefined ? item.indiceOriginal : idx;
    const modoItem = item && item.modoToque ? item.modoToque : modoToquePadrao;
    const temTempo = item && Number.isFinite(Number(item.duracaoTempos)) && Number(item.duracaoTempos) > 0;
    const baseMs = temTempo
      ? Math.max(180, Math.round(Number(item.duracaoTempos) * msPorSeminima))
      : intervaloMs;

    const atrasoArpejo = Math.min(0.145, Math.max(0.045, (baseMs / 1000) * 0.16));
    const plano = ordenarFrequenciasParaModo(item.frequencias, modoItem, {
      duracao: Math.max(0.32, (baseMs / 1000) * 0.94),
      atrasoNota: atrasoArpejo
    });
    const duracaoEtapaMs = !temTempo && plano.atrasoSeg >= 0.1
      ? Math.max(baseMs, Math.round((plano.sequencia.length - 1) * plano.atrasoSeg * 1000 + 420))
      : baseMs;

    etapas.push({
      inicioMs: duracaoCicloMs,
      duracaoEtapaMs,
      atrasoArpejo,
      modoItem,
      frequencias: item.frequencias,
      indiceOriginal,
      idx
    });
    duracaoCicloMs += duracaoEtapaMs;
  });

  if (duracaoCicloMs <= 0) {
    sequenciaEmExecucao = false;
    return false;
  }

  let beatAcumulado = 0;

  const agendarCiclo = () => {
    if (!sequenciaEmExecucao) return;
    timersSequencia = [];

    etapas.forEach((etapa) => {
      const id = setTimeout(() => {
        if (!sequenciaEmExecucao) return;
        if (typeof onStep === 'function') onStep(etapa.indiceOriginal, etapa.idx);
        tocarFrequencias(etapa.frequencias, {
          duracao: Math.max(0.24, (etapa.duracaoEtapaMs / 1000) * 0.95),
          atrasoNota: etapa.atrasoArpejo,
          interromperAnteriores: true,
          modoToque: etapa.modoItem
        });
      }, etapa.inicioMs);
      timersSequencia.push(id);
    });

    if (usarMetronomo || typeof onBeat === 'function') {
      let beatNoCiclo = 0;
      while (beatNoCiclo * msPorSeminima < duracaoCicloMs - 20) {
        const beatNoCompasso = beatAcumulado % beatsComp;
        const acentuado = beatNoCompasso === 0;
        const beatTimer = setTimeout(() => {
          if (!sequenciaEmExecucao) return;
          if (usarMetronomo) {
            tocarClickMetronomo(acentuado);
          }
          if (typeof onBeat === 'function') {
            onBeat(beatNoCompasso, acentuado);
          }
        }, beatNoCiclo * msPorSeminima);
        timersSequencia.push(beatTimer);
        beatNoCiclo += 1;
        beatAcumulado += 1;
      }
    }

    const fimId = setTimeout(() => {
      if (!sequenciaEmExecucao) return;
      const continuarEmLoop = typeof obterLoopAtivo === 'function'
        ? Boolean(obterLoopAtivo())
        : Boolean(loop);
      if (continuarEmLoop) {
        agendarCiclo();
        return;
      }
      const encerrarId = setTimeout(() => {
        if (!sequenciaEmExecucao) return;
        sequenciaEmExecucao = false;
        timersSequencia = [];
        if (typeof onDone === 'function') onDone();
      }, 240);
      timersSequencia.push(encerrarId);
    }, duracaoCicloMs);
    timersSequencia.push(fimId);
  };

  agendarCiclo();
  return true;
}
