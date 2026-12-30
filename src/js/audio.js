/**
 * Sintetizador de áudio polifônico usando Web Audio API pura (ES6+).
 * Calcula frequências exatas (afinação temperada A4 = 440 Hz), gera múltiplos timbres
 * e oferece modos de reprodução (junto, dedilhado, nota a nota, 1-3-5, 5-3-1, 3-1-5, etc.)
 * compatíveis com navegadores modernos, Android e Android WebView offline.
 */

export const TIMBRES_DISPONIVEIS = [
  { id: 'piano', nome: 'Suave' },
  { id: 'handpan', nome: 'Handpan' },
  { id: 'trombone', nome: 'Trombone' },
  { id: 'banjo', nome: 'Banjo' },
  { id: 'citara', nome: 'Cítara' },
  { id: 'baixo', nome: 'Baixo' },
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
  { id: 'personalizado', nome: 'Dedilhado editável (grade)', curto: 'Editável' },
  { id: 'nota-a-nota', nome: 'Nota a nota (1 3 5...)', curto: 'Nota a nota' },
  { id: '1-3-5', nome: '1 · 3 · 5', curto: '1-3-5' },
  { id: '5-3-1', nome: '5 · 3 · 1', curto: '5-3-1' },
  { id: '3-1-5', nome: '3 · 1 · 5', curto: '3-1-5' },
  { id: '5-1-3', nome: '5 · 1 · 3', curto: '5-1-3' },
  { id: '1-5-3', nome: '1 · 5 · 3', curto: '1-5-3' },
  { id: '3-5-1', nome: '3 · 5 · 1', curto: '3-5-1' },
  { id: 'vai-e-volta', nome: 'Vai e volta (1 3 5 3)', curto: '1-3-5-3' }
];

export const PASSOS_DEDILHADO_OPCOES = [12, 16, 24, 32];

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
let timersDedilhado = [];
let dedilhadoPersonalizado = {
  passosPorCiclo: 16,
  notas: Array.from({ length: 4 }, () => Array(16).fill(false))
};
let cacheAudioCtxExtras = null;
let bufferRuidoToque = null;
let busReverbHandpan = null;

function normalizarPadraoDedilhadoInterno(valor) {
  const validos = new Set(PASSOS_DEDILHADO_OPCOES);
  const n = valor && validos.has(Number(valor.passosPorCiclo)) ? Number(valor.passosPorCiclo) : 16;
  const orig = valor && Array.isArray(valor.notas) ? valor.notas : [];
  const notas = Array.from({ length: 4 }, (_, row) => {
    const linha = Array.isArray(orig[row]) ? orig[row] : [];
    return Array.from({ length: n }, (_, col) => Boolean(linha[col]));
  });
  return { passosPorCiclo: n, notas };
}

export function definirDedilhadoPersonalizado(padrao) {
  dedilhadoPersonalizado = normalizarPadraoDedilhadoInterno(padrao);
  return dedilhadoPersonalizado;
}

export function obterDedilhadoPersonalizado() {
  return dedilhadoPersonalizado;
}

function limparTimersDedilhado() {
  timersDedilhado.forEach((id) => clearTimeout(id));
  timersDedilhado = [];
}

/**
 * Gera e armazena em cache um buffer curto de ruído para o ataque orgânico de dedo no aço.
 */
function obterBufferRuidoToque(ctx) {
  if (cacheAudioCtxExtras !== ctx) {
    cacheAudioCtxExtras = ctx;
    bufferRuidoToque = null;
    busReverbHandpan = null;
  }
  if (!bufferRuidoToque) {
    const duracaoSeg = 0.06;
    const tamanho = Math.max(1, Math.floor(ctx.sampleRate * duracaoSeg));
    const buffer = ctx.createBuffer(1, tamanho, ctx.sampleRate);
    const dados = buffer.getChannelData(0);
    for (let i = 0; i < tamanho; i += 1) {
      const env = Math.exp(-i / (tamanho * 0.28));
      dados[i] = (Math.random() * 2 - 1) * env;
    }
    bufferRuidoToque = buffer;
  }
  return bufferRuidoToque;
}

/**
 * Gera e armazena em cache um reverb estéreo curto e quente (sala íntima) para o Handpan e Cítara.
 */
function obterBusReverbHandpan(ctx) {
  if (cacheAudioCtxExtras !== ctx) {
    cacheAudioCtxExtras = ctx;
    bufferRuidoToque = null;
    busReverbHandpan = null;
  }
  if (busReverbHandpan) return busReverbHandpan;
  try {
    if (typeof ctx.createConvolver !== 'function') return null;
    const duracaoSeg = 1.45;
    const tamanho = Math.max(1, Math.floor(ctx.sampleRate * duracaoSeg));
    const impulse = ctx.createBuffer(2, tamanho, ctx.sampleRate);

    for (let canal = 0; canal < 2; canal += 1) {
      const dados = impulse.getChannelData(canal);
      let ultimo = 0;
      for (let i = 0; i < tamanho; i += 1) {
        const t = i / tamanho;
        const decaimento = Math.pow(1 - t, 2.7);
        const branco = (Math.random() * 2 - 1) * decaimento;
        // Filtro passa-baixas simples embutido para uma cauda quente, sem chiado metálico
        ultimo = ultimo * 0.62 + branco * 0.38;
        dados[i] = ultimo;
      }
    }

    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;

    const filtroCauda = ctx.createBiquadFilter();
    filtroCauda.type = 'lowpass';
    filtroCauda.frequency.setValueAtTime(3200, ctx.currentTime);
    filtroCauda.Q.setValueAtTime(0.5, ctx.currentTime);

    const ganhoWet = ctx.createGain();
    ganhoWet.gain.setValueAtTime(0.24, ctx.currentTime);

    convolver.connect(filtroCauda);
    filtroCauda.connect(ganhoWet);
    ganhoWet.connect(ctx.destination);

    busReverbHandpan = convolver;
    return busReverbHandpan;
  } catch {
    return null;
  }
}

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
  limparTimersDedilhado();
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

  if (timbre === 'handpan') {
    // Registro mais grave ressoa naturalmente mais tempo no aço nitretado
    const fatorRegistro = Math.max(0.7, Math.min(1.3, 290 / Math.max(95, freq)));
    const duracaoResonancia = Math.max(duracao * 1.4, 1.95) * fatorRegistro;
    const fim = inicio + duracaoResonancia;

    // Filtro dinâmico suave que amacia os harmônicos à medida que a nota floresce
    const filtroCorpo = ctx.createBiquadFilter();
    filtroCorpo.type = 'lowpass';
    filtroCorpo.frequency.setValueAtTime(Math.min(4400, freq * 6.8), inicio);
    filtroCorpo.frequency.exponentialRampToValueAtTime(Math.max(420, Math.min(2000, freq * 3.0)), fim);
    filtroCorpo.Q.setValueAtTime(0.55, inicio);
    filtroCorpo.connect(env);

    // Envia uma parcela sutil ao reverb quente de sala íntima
    const reverbHandpan = obterBusReverbHandpan(ctx);
    if (reverbHandpan) {
      env.connect(reverbHandpan);
    }

    // Envelope geral: ataque macio de mão + decaimento longo e cantado
    const pico = ganhoPorVoz * 0.78;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.008);
    env.gain.exponentialRampToValueAtTime(pico * 0.56, inicio + Math.min(0.42, duracaoResonancia * 0.24));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    // Modos clássicos 1 : 2 : 3 do Handpan + leve batimento de eixo duplo + brilho sutil
    const ganhoOitava = freq > 520 ? 0.3 : 0.42;
    const ganhoQuintaComposta = freq > 520 ? 0.14 : 0.23;
    const parciais = [
      // Fundamental principal com discreto rebote elástico de ataque
      { ratio: 1, detune: 0, ganho: 0.84, decay: duracaoResonancia * 0.96, bend: 1.0045 },
      // Gêmea levemente desafinada para o pulso orgânico típico do Handpan
      { ratio: 1, detune: 3.1, ganho: 0.19, decay: duracaoResonancia * 0.88, bend: 1 },
      // Harmônico de oitava (2f)
      { ratio: 2, detune: 2.3, ganho: ganhoOitava, decay: duracaoResonancia * 0.62, bend: 1.002 },
      // Quinta composta / décima segunda (3f) — assinatura cristalina do instrumento
      { ratio: 3, detune: -3.0, ganho: ganhoQuintaComposta, decay: duracaoResonancia * 0.42, bend: 1 },
      // Sobretons metálicos altos bem sutis
      { ratio: 4.01, detune: 4.5, ganho: 0.072, decay: duracaoResonancia * 0.19, bend: 1 },
      { ratio: 5.04, detune: -4.0, ganho: 0.032, decay: duracaoResonancia * 0.11, bend: 1 }
    ];

    parciais.forEach((p) => {
      const f = freq * p.ratio;
      if (f > 11500) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      if (p.bend > 1) {
        osc.frequency.setValueAtTime(f * p.bend, inicio);
        osc.frequency.exponentialRampToValueAtTime(f, inicio + 0.024);
      } else {
        osc.frequency.setValueAtTime(f, inicio);
      }
      if (p.detune) {
        osc.detune.setValueAtTime(p.detune, inicio);
      }

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, inicio);
      g.gain.linearRampToValueAtTime(p.ganho, inicio + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + Math.max(0.14, p.decay));

      osc.connect(g);
      g.connect(filtroCorpo);
      osc.start(inicio);
      osc.stop(fim + 0.05);
      oscs.push(osc);
    });

    // Pequeno golpe percussivo quente de dedo (Helmholtz / contato pele-aço)
    try {
      const ruido = ctx.createBufferSource();
      ruido.buffer = obterBufferRuidoToque(ctx);

      const filtroToque = ctx.createBiquadFilter();
      filtroToque.type = 'bandpass';
      filtroToque.frequency.setValueAtTime(Math.max(460, Math.min(2300, freq * 3.5)), inicio);
      filtroToque.Q.setValueAtTime(1.3, inicio);

      const gToque = ctx.createGain();
      gToque.gain.setValueAtTime(0.0001, inicio);
      gToque.gain.linearRampToValueAtTime(0.32, inicio + 0.002);
      gToque.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.036);

      ruido.connect(filtroToque);
      filtroToque.connect(gToque);
      gToque.connect(env);
      ruido.start(inicio);
      ruido.stop(inicio + 0.055);
      oscs.push(ruido);
    } catch {
      // Silenciosamente ignora o transiente de ruído se não suportado
    }

    // Corpo curto de ressonância grave sem alterar a afinação harmônica do acorde
    if (freq < 480) {
      const oscCorpo = ctx.createOscillator();
      oscCorpo.type = 'sine';
      oscCorpo.frequency.setValueAtTime(freq * 1.16, inicio);
      oscCorpo.frequency.exponentialRampToValueAtTime(freq, inicio + 0.02);

      const gCorpo = ctx.createGain();
      gCorpo.gain.setValueAtTime(0.0001, inicio);
      gCorpo.gain.linearRampToValueAtTime(0.14, inicio + 0.003);
      gCorpo.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.09);

      oscCorpo.connect(gCorpo);
      gCorpo.connect(env);
      oscCorpo.start(inicio);
      oscCorpo.stop(inicio + 0.11);
      oscs.push(oscCorpo);
    }

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'trombone') {
    // Registro encorpado de metal grave/médio
    const fBase = freq > 520 ? freq * 0.5 : freq;
    const fim = inicio + Math.max(duracao, 0.72);

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.setValueAtTime(1.55, inicio);
    filtro.frequency.setValueAtTime(Math.min(620, fBase * 2.1), inicio);
    filtro.frequency.exponentialRampToValueAtTime(Math.min(2700, fBase * 6.8), inicio + Math.min(0.095, duracao * 0.28));
    filtro.frequency.exponentialRampToValueAtTime(Math.max(480, Math.min(1850, fBase * 4.2)), fim);
    filtro.connect(env);

    // Calor de corpo metálico (sutil reforço de médio-grave)
    const filtroCorpo = ctx.createBiquadFilter();
    filtroCorpo.type = 'peaking';
    filtroCorpo.frequency.setValueAtTime(Math.max(180, Math.min(540, fBase * 1.5)), inicio);
    filtroCorpo.Q.setValueAtTime(1.1, inicio);
    filtroCorpo.gain.setValueAtTime(3.2, inicio);
    filtroCorpo.connect(filtro);

    const pico = ganhoPorVoz * 0.64;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.052);
    env.gain.setValueAtTime(pico * 0.88, Math.max(inicio + 0.08, fim - Math.min(0.16, duracao * 0.25)));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    // Vibrato expressivo suave que entra após a sustentação inicial
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.2, inicio);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0, inicio);
    lfoGain.gain.linearRampToValueAtTime(5.5, inicio + Math.min(0.45, duracao * 0.5));
    lfo.connect(lfoGain);

    [-2.5, 2.5].forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fBase, inicio);
      osc.detune.setValueAtTime(detune, inicio);
      lfoGain.connect(osc.detune);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.46, inicio);
      osc.connect(g);
      g.connect(filtroCorpo);
      osc.start(inicio);
      osc.stop(fim + 0.05);
      oscs.push(osc);
    });

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(fBase, inicio);
    const gSub = ctx.createGain();
    gSub.gain.setValueAtTime(0.32, inicio);
    oscSub.connect(gSub);
    gSub.connect(filtroCorpo);
    oscSub.start(inicio);
    oscSub.stop(fim + 0.05);
    oscs.push(oscSub);

    lfo.start(inicio);
    lfo.stop(fim + 0.05);
    oscs.push(lfo);

    // Leve sopro de ataque no bocal
    try {
      const sopro = ctx.createBufferSource();
      sopro.buffer = obterBufferRuidoToque(ctx);
      const fSopro = ctx.createBiquadFilter();
      fSopro.type = 'bandpass';
      fSopro.frequency.setValueAtTime(Math.max(380, Math.min(1300, fBase * 3.1)), inicio);
      fSopro.Q.setValueAtTime(1.4, inicio);
      const gSopro = ctx.createGain();
      gSopro.gain.setValueAtTime(0.0001, inicio);
      gSopro.gain.linearRampToValueAtTime(0.16, inicio + 0.008);
      gSopro.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.055);
      sopro.connect(fSopro);
      fSopro.connect(gSopro);
      gSopro.connect(env);
      sopro.start(inicio);
      sopro.stop(inicio + 0.06);
      oscs.push(sopro);
    } catch {
      // Ignora se ruído não disponível
    }

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'banjo') {
    // Twang percussivo e seco característico do banjo com pele tensionada
    const durBanjo = Math.max(0.42, Math.min(duracao, 0.95));
    const fim = inicio + durBanjo;

    const filtroLP = ctx.createBiquadFilter();
    filtroLP.type = 'lowpass';
    filtroLP.Q.setValueAtTime(1.2, inicio);
    filtroLP.frequency.setValueAtTime(Math.min(6800, freq * 11.5), inicio);
    filtroLP.frequency.exponentialRampToValueAtTime(Math.max(700, Math.min(1900, freq * 3.3)), fim);
    filtroLP.connect(env);

    // Ressonância nasal da pele do banjo (~1.2–1.6 kHz)
    const corpoTwang = ctx.createBiquadFilter();
    corpoTwang.type = 'peaking';
    corpoTwang.frequency.setValueAtTime(Math.max(900, Math.min(1800, freq * 3.4)), inicio);
    corpoTwang.Q.setValueAtTime(2.6, inicio);
    corpoTwang.gain.setValueAtTime(7.5, inicio);
    corpoTwang.connect(filtroLP);

    const pico = ganhoPorVoz * 0.72;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.003);
    env.gain.exponentialRampToValueAtTime(pico * 0.34, inicio + Math.min(0.14, durBanjo * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    // Queda rápida de afinação pelo rebote da pele
    const oscSaw = ctx.createOscillator();
    oscSaw.type = 'sawtooth';
    oscSaw.frequency.setValueAtTime(freq * 1.016, inicio);
    oscSaw.frequency.exponentialRampToValueAtTime(freq, inicio + 0.015);
    const gSaw = ctx.createGain();
    gSaw.gain.setValueAtTime(0.54, inicio);
    oscSaw.connect(gSaw);
    gSaw.connect(corpoTwang);

    const oscTri = ctx.createOscillator();
    oscTri.type = 'triangle';
    oscTri.frequency.setValueAtTime(freq * 1.012, inicio);
    oscTri.frequency.exponentialRampToValueAtTime(freq, inicio + 0.012);
    const gTri = ctx.createGain();
    gTri.gain.setValueAtTime(0.58, inicio);
    oscTri.connect(gTri);
    gTri.connect(corpoTwang);

    oscSaw.start(inicio);
    oscTri.start(inicio);
    oscSaw.stop(fim + 0.04);
    oscTri.stop(fim + 0.04);
    oscs.push(oscSaw, oscTri);

    // Estalo agudo da palheta na corda metálica
    try {
      const snap = ctx.createBufferSource();
      snap.buffer = obterBufferRuidoToque(ctx);
      const fSnap = ctx.createBiquadFilter();
      fSnap.type = 'bandpass';
      fSnap.frequency.setValueAtTime(Math.max(1600, Math.min(4200, freq * 6.2)), inicio);
      fSnap.Q.setValueAtTime(1.5, inicio);
      const gSnap = ctx.createGain();
      gSnap.gain.setValueAtTime(0.0001, inicio);
      gSnap.gain.linearRampToValueAtTime(0.45, inicio + 0.0015);
      gSnap.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.022);
      snap.connect(fSnap);
      fSnap.connect(gSnap);
      gSnap.connect(env);
      snap.start(inicio);
      snap.stop(inicio + 0.032);
      oscs.push(snap);
    } catch {
      // Ignora se ruído não disponível
    }

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'citara') {
    // Cítara cristalina com cordas simpáticas em coro e leve reverberação acústica
    const durCitara = Math.max(duracao * 1.25, 1.35);
    const fim = inicio + durCitara;

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.setValueAtTime(0.75, inicio);
    filtro.frequency.setValueAtTime(Math.min(7200, freq * 12), inicio);
    filtro.frequency.exponentialRampToValueAtTime(Math.max(1100, Math.min(3100, freq * 4.5)), fim);
    filtro.connect(env);

    const reverb = obterBusReverbHandpan(ctx);
    if (reverb) {
      env.connect(reverb);
    }

    const pico = ganhoPorVoz * 0.68;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.004);
    env.gain.exponentialRampToValueAtTime(pico * 0.42, inicio + Math.min(0.28, durCitara * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    // Dupla de cordas com batimento suave + harmônicos metálicos brilhantes
    const camadas = [
      { tipo: 'triangle', ratio: 1, detune: -4.2, ganho: 0.56, decay: durCitara * 0.96 },
      { tipo: 'triangle', ratio: 1, detune: 4.4, ganho: 0.52, decay: durCitara * 0.92 },
      { tipo: 'sine', ratio: 2, detune: 2.5, ganho: 0.28, decay: durCitara * 0.65 },
      { tipo: 'sine', ratio: 3.005, detune: -3.2, ganho: 0.14, decay: durCitara * 0.38 },
      { tipo: 'sine', ratio: 4.01, detune: 4.0, ganho: 0.06, decay: durCitara * 0.22 }
    ];

    camadas.forEach((c) => {
      const f = freq * c.ratio;
      if (f > 13500) return;
      const osc = ctx.createOscillator();
      osc.type = c.tipo;
      osc.frequency.setValueAtTime(f, inicio);
      osc.detune.setValueAtTime(c.detune, inicio);

      const g = ctx.createGain();
      g.gain.setValueAtTime(c.ganho, inicio);
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + Math.max(0.12, c.decay));

      osc.connect(g);
      g.connect(filtro);
      osc.start(inicio);
      osc.stop(fim + 0.05);
      oscs.push(osc);
    });

    // Dedilhado delicado de unha/palheta
    try {
      const plic = ctx.createBufferSource();
      plic.buffer = obterBufferRuidoToque(ctx);
      const fPlic = ctx.createBiquadFilter();
      fPlic.type = 'bandpass';
      fPlic.frequency.setValueAtTime(Math.max(2200, Math.min(4800, freq * 7)), inicio);
      fPlic.Q.setValueAtTime(1.8, inicio);
      const gPlic = ctx.createGain();
      gPlic.gain.setValueAtTime(0.0001, inicio);
      gPlic.gain.linearRampToValueAtTime(0.24, inicio + 0.0015);
      gPlic.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.02);
      plic.connect(fPlic);
      fPlic.connect(gPlic);
      gPlic.connect(env);
      plic.start(inicio);
      plic.stop(inicio + 0.028);
      oscs.push(plic);
    } catch {
      // Ignora se ruído não disponível
    }

    nosAtivos.push({ gain: env, oscs });
    return;
  }

  if (timbre === 'baixo') {
    // Posiciona automaticamente na região grave (uma oitava abaixo) mantendo definição em celulares
    const fBase = Math.max(41.2, freq >= 145 ? freq * 0.5 : freq);
    const durBaixo = Math.max(0.45, Math.min(duracao, 1.35));
    const fim = inicio + durBaixo;

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.setValueAtTime(1.2, inicio);
    filtro.frequency.setValueAtTime(Math.min(1900, fBase * 8.6), inicio);
    filtro.frequency.exponentialRampToValueAtTime(Math.max(240, Math.min(520, fBase * 2.5)), inicio + Math.min(0.24, durBaixo * 0.55));
    filtro.connect(env);

    const pico = ganhoPorVoz * 1.15;
    env.gain.setValueAtTime(0.0001, inicio);
    env.gain.linearRampToValueAtTime(pico, inicio + 0.006);
    env.gain.exponentialRampToValueAtTime(pico * 0.58, inicio + Math.min(0.2, durBaixo * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, fim);

    // Fundamental encorpada + sawtooth filtrada para presença no traste
    const oscFund = ctx.createOscillator();
    oscFund.type = 'sine';
    oscFund.frequency.setValueAtTime(fBase, inicio);
    const gFund = ctx.createGain();
    gFund.gain.setValueAtTime(0.82, inicio);
    oscFund.connect(gFund);
    gFund.connect(env);

    const oscCorpo = ctx.createOscillator();
    oscCorpo.type = 'sawtooth';
    oscCorpo.frequency.setValueAtTime(fBase, inicio);
    const gCorpo = ctx.createGain();
    gCorpo.gain.setValueAtTime(0.56, inicio);
    oscCorpo.connect(gCorpo);
    gCorpo.connect(filtro);

    const oscOitava = ctx.createOscillator();
    oscOitava.type = 'triangle';
    oscOitava.frequency.setValueAtTime(fBase * 2, inicio);
    const gOitava = ctx.createGain();
    gOitava.gain.setValueAtTime(0.18, inicio);
    oscOitava.connect(gOitava);
    gOitava.connect(filtro);

    oscFund.start(inicio);
    oscCorpo.start(inicio);
    oscOitava.start(inicio);
    oscFund.stop(fim + 0.04);
    oscCorpo.stop(fim + 0.04);
    oscOitava.stop(fim + 0.04);
    oscs.push(oscFund, oscCorpo, oscOitava);

    // Toque sutil de dedo na corda grave
    try {
      const dedo = ctx.createBufferSource();
      dedo.buffer = obterBufferRuidoToque(ctx);
      const fDedo = ctx.createBiquadFilter();
      fDedo.type = 'bandpass';
      fDedo.frequency.setValueAtTime(680, inicio);
      fDedo.Q.setValueAtTime(1.1, inicio);
      const gDedo = ctx.createGain();
      gDedo.gain.setValueAtTime(0.0001, inicio);
      gDedo.gain.linearRampToValueAtTime(0.18, inicio + 0.002);
      gDedo.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.025);
      dedo.connect(fDedo);
      fDedo.connect(gDedo);
      gDedo.connect(env);
      dedo.start(inicio);
      dedo.stop(inicio + 0.032);
      oscs.push(dedo);
    } catch {
      // Ignora se ruído não disponível
    }

    nosAtivos.push({ gain: env, oscs });
    return;
  }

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

function mapearFrequenciasParaLinhasDedilhado(frequencias) {
  const ordenadas = [...(frequencias || [])]
    .filter((f) => Number.isFinite(f) && f > 0)
    .sort((a, b) => a - b);
  if (ordenadas.length === 0) return [];
  // Garante sempre 4 linhas musicais: 1ª, 3ª, 5ª, 7ª/8ª
  return [
    ordenadas[0],
    ordenadas[1] || ordenadas[0] * 1.25,
    ordenadas[2] || ordenadas[0] * 1.5,
    ordenadas[3] || ordenadas[0] * 2
  ];
}

function agendarPassosDedilhado(ctx, frequencias, opcoes = {}) {
  const {
    padrao = dedilhadoPersonalizado,
    duracaoCicloMs = 2000,
    timbre = timbreAtual,
    ganhoMultiplicador = 1,
    registrarEmSequencia = false,
    onStep,
    onDone
  } = opcoes;

  const p = normalizarPadraoDedilhadoInterno(padrao);
  const linhasFreq = mapearFrequenciasParaLinhasDedilhado(frequencias);
  if (linhasFreq.length === 0) return false;

  const passos = p.passosPorCiclo;
  const passoMs = Math.max(45, duracaoCicloMs / passos);
  const duracaoNotaSeg = Math.max(0.22, Math.min(1.15, (passoMs / 1000) * 2.1));
  const timbreEfetivo = IDS_TIMBRES_VALIDOS.has(timbre) ? timbre : timbreAtual;
  const destinoTimers = registrarEmSequencia ? timersSequencia : timersDedilhado;

  for (let s = 0; s < passos; s += 1) {
    const notasAtivas = [];
    for (let row = 0; row < 4; row += 1) {
      if (p.notas[row] && p.notas[row][s]) {
        notasAtivas.push(linhasFreq[row]);
      }
    }

    const id = setTimeout(() => {
      if (registrarEmSequencia && !sequenciaEmExecucao) return;
      if (typeof onStep === 'function') {
        onStep(s, passos);
      }
      if (notasAtivas.length > 0) {
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.9, ctx.currentTime);
        master.connect(ctx.destination);
        const ganho = Math.max(
          0.06,
          Math.min(0.32, (0.36 / Math.sqrt(Math.max(1, notasAtivas.length))) * ganhoMultiplicador)
        );
        notasAtivas.forEach((f) => {
          criarVozTimbre(ctx, master, f, ctx.currentTime + 0.004, duracaoNotaSeg, ganho, timbreEfetivo);
        });
      }
    }, s * passoMs);
    destinoTimers.push(id);
  }

  if (typeof onDone === 'function') {
    const fimId = setTimeout(() => {
      if (registrarEmSequencia && !sequenciaEmExecucao) return;
      onDone();
    }, passos * passoMs + 60);
    destinoTimers.push(fimId);
  }

  return true;
}

/**
 * Reproduz um ciclo do padrão de dedilhado editável sincronizado ao BPM/compasso (com metrônomo opcional).
 */
export function tocarCicloDedilhado(frequencias, opcoes = {}) {
  const ctx = obterAudioContext();
  if (!ctx || !Array.isArray(frequencias) || frequencias.length === 0) return false;

  pararAudio();
  sequenciaEmExecucao = true;

  const {
    padrao = dedilhadoPersonalizado,
    bpm = 104,
    beatsPorCompasso = 4,
    metronomo = true,
    loop = false,
    obterLoopAtivo,
    onStep,
    onBeat,
    onDone
  } = opcoes;

  const bpmEfetivo = Math.max(40, Math.min(220, Number(bpm) || 104));
  const beatsComp = [2, 3, 4, 6].includes(Number(beatsPorCompasso)) ? Number(beatsPorCompasso) : 4;
  const msPorTempo = 60000 / bpmEfetivo;
  const duracaoCicloMs = Math.max(800, beatsComp * msPorTempo);

  const executarCiclo = () => {
    if (!sequenciaEmExecucao) return;
    timersSequencia = [];

    if (metronomo || typeof onBeat === 'function') {
      for (let b = 0; b < beatsComp; b += 1) {
        const beatId = setTimeout(() => {
          if (!sequenciaEmExecucao) return;
          if (metronomo) tocarClickMetronomo(b === 0);
          if (typeof onBeat === 'function') onBeat(b, b === 0);
        }, b * msPorTempo);
        timersSequencia.push(beatId);
      }
    }

    agendarPassosDedilhado(ctx, frequencias, {
      padrao,
      duracaoCicloMs,
      registrarEmSequencia: true,
      onStep,
      onDone: () => {
        if (!sequenciaEmExecucao) return;
        const continuar = typeof obterLoopAtivo === 'function' ? Boolean(obterLoopAtivo()) : Boolean(loop);
        if (continuar) {
          executarCiclo();
          return;
        }
        sequenciaEmExecucao = false;
        timersSequencia = [];
        if (typeof onDone === 'function') onDone();
      }
    });
  };

  executarCiclo();
  return true;
}

/**
 * Toca um conjunto de frequências em Hz respeitando o padrão de toque escolhido (junto, 1-3-5, personalizado, etc.).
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
    ganhoMultiplicador = 1,
    duracaoExataMs,
    dedilhado,
    onDedilhadoStep
  } = opcoes;

  if (interromperAnteriores) {
    limparTimersDedilhado();
    limparVozesAnteriores(ctx);
  }

  if (normalizarModoToque(modoToque) === 'personalizado') {
    const padraoEfetivo = dedilhado || dedilhadoPersonalizado;
    const cicloMs = Number.isFinite(Number(duracaoExataMs)) && Number(duracaoExataMs) > 0
      ? Math.max(360, Math.round(Number(duracaoExataMs)))
      : Math.max(850, Math.round(duracao * 1000));
    return agendarPassosDedilhado(ctx, frequencias, {
      padrao: padraoEfetivo,
      duracaoCicloMs: cicloMs,
      timbre,
      ganhoMultiplicador,
      registrarEmSequencia: false,
      onStep: onDedilhadoStep
    });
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
    onDedilhadoStep,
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
          duracaoExataMs: etapa.modoItem === 'personalizado' ? etapa.duracaoEtapaMs : undefined,
          atrasoNota: etapa.atrasoArpejo,
          interromperAnteriores: true,
          modoToque: etapa.modoItem,
          onDedilhadoStep: etapa.modoItem === 'personalizado' ? onDedilhadoStep : undefined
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
