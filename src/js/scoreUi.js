/**
 * Controlador de Interface da Página de Partitura (ES6+ puro).
 * Gerencia editor de clave, fórmula de compasso, andamento (BPM + metrônomo + Tap Tempo),
 * armadura, duração rítmica, cifras/acordes, notas individuais, pausas, dinâmicas e exportação.
 */

import {
  audioSequenciaAtiva,
  pararAudio,
  tocarFrequencias,
  tocarPartitura
} from './audio.js';
import { TODAS_TONALIDADES } from './musicTheory.js';
import {
  ARTICULACOES_PARTITURA,
  CLAVES_PARTITURA,
  COMPASSOS_PARTITURA,
  DINAMICAS_PARTITURA,
  DURACOES_PARTITURA,
  calcularDuracaoEvento,
  calcularTemposCompasso,
  converterAcordesDoEditorParaPartitura,
  criarCompassoPadrao,
  criarEventoPadrao,
  criarPartituraPadrao,
  exportarPartituraSvg,
  gerarIdEventoScore,
  midiParaNotaObj,
  moverNotaDiatonica,
  normalizarBpm,
  normalizarClave,
  normalizarCompasso,
  normalizarNotaEvento,
  normalizarPartitura,
  notaParaMidi,
  obterCompassoInfo,
  obterFrequenciasEventoScore,
  obterNomeAndamento,
  parsearCifraParaNotas,
  renderizarPartituraSvg
} from './score.js';

const NOTAS_RAPIDAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const QUALIDADES_RAPIDAS_ACORDE = [
  { label: 'Maior', sufixo: '' },
  { label: 'm', sufixo: 'm' },
  { label: '7', sufixo: '7' },
  { label: '7M', sufixo: '7M' },
  { label: 'm7', sufixo: 'm7' },
  { label: '°', sufixo: '°' },
  { label: 'sus4', sufixo: 'sus4' }
];

export function iniciarEditorPartitura({
  partituraInicial,
  obterAcordesDoEditor,
  onSalvarPartitura
}) {
  const state = {
    partitura: normalizarPartitura(partituraInicial),
    selectedMeasureIndex: 0,
    selectedEventIndex: 0,
    playingMeasureIndex: null,
    playingEventIndex: null,
    notaSelecionadaIdx: 0,
    oitavaInsercao: 4,
    tapTempos: []
  };

  const el = {
    inputTitulo: document.getElementById('input-partitura-titulo'),
    inputCompositor: document.getElementById('input-partitura-compositor'),
    grupoClave: document.getElementById('grupo-partitura-clave'),
    grupoCompasso: document.getElementById('grupo-partitura-compasso'),
    selectTonalidade: document.getElementById('select-partitura-tonalidade'),
    rangeBpm: document.getElementById('range-partitura-bpm'),
    inputBpm: document.getElementById('input-partitura-bpm'),
    btnBpmMenos: document.getElementById('btn-bpm-menos'),
    btnBpmMais: document.getElementById('btn-bpm-mais'),
    btnTapTempo: document.getElementById('btn-tap-tempo'),
    labelAndamento: document.getElementById('label-partitura-andamento'),
    btnMetronomo: document.getElementById('btn-metronomo-partitura'),

    infoCompassoEvento: document.getElementById('info-partitura-selecao'),
    grupoTipo: document.getElementById('grupo-evento-tipo'),
    grupoDuracao: document.getElementById('grupo-evento-duracao'),
    btnPonto: document.getElementById('btn-evento-ponto'),
    btnLigadura: document.getElementById('btn-evento-ligadura'),

    blocoNotasAcorde: document.getElementById('bloco-partitura-notas-acorde'),
    inputCifra: document.getElementById('input-evento-cifra'),
    btnAplicarCifra: document.getElementById('btn-aplicar-cifra'),
    qualidadesRapidas: document.getElementById('grupo-cifra-rapida'),
    listaNotasEvento: document.getElementById('lista-notas-evento'),
    btnAddNotaEvento: document.getElementById('btn-add-nota-evento'),
    tecladoNotasRapido: document.getElementById('teclado-partitura-notas'),
    grupoOitavaInsercao: document.getElementById('grupo-partitura-oitava'),

    grupoDinamica: document.getElementById('grupo-evento-dinamica'),
    selectArticulacao: document.getElementById('select-evento-articulacao'),

    btnAddEvento: document.getElementById('btn-partitura-add-evento'),
    btnDuplicarEvento: document.getElementById('btn-partitura-duplicar-evento'),
    btnMoverEsq: document.getElementById('btn-partitura-mover-esq'),
    btnMoverDir: document.getElementById('btn-partitura-mover-dir'),
    btnExcluirEvento: document.getElementById('btn-partitura-excluir-evento'),

    barraCompassos: document.getElementById('barra-compassos-partitura'),
    btnAddCompasso: document.getElementById('btn-partitura-add-compasso'),
    btnExcluirCompasso: document.getElementById('btn-partitura-excluir-compasso'),

    statusNotaDireta: document.getElementById('status-nota-direta-partitura'),
    grupoDiretaNotaAcorde: document.getElementById('grupo-direta-nota-acorde'),
    btnDiretaNotaAnt: document.getElementById('btn-direta-nota-ant'),
    btnDiretaNotaProx: document.getElementById('btn-direta-nota-prox'),
    btnDiretaTras: document.getElementById('btn-direta-tras'),
    btnDiretaCima: document.getElementById('btn-direta-cima'),
    btnDiretaBaixo: document.getElementById('btn-direta-baixo'),
    btnDiretaFrente: document.getElementById('btn-direta-frente'),
    btnDiretaBemol: document.getElementById('btn-direta-bemol'),
    btnDiretaSust: document.getElementById('btn-direta-sust'),
    btnDiretaAddNota: document.getElementById('btn-direta-add-nota'),
    btnDiretaAddEvento: document.getElementById('btn-direta-add-evento'),
    btnDiretaExcluir: document.getElementById('btn-direta-excluir'),

    metaPartitura: document.getElementById('meta-partitura-resumo'),
    btnTocarPartitura: document.getElementById('btn-tocar-partitura'),
    labelTocarPartitura: document.getElementById('label-tocar-partitura'),
    btnImportarEditor: document.getElementById('btn-importar-do-editor'),
    btnExemploPartitura: document.getElementById('btn-exemplo-partitura'),
    btnLimparPartitura: document.getElementById('btn-limpar-partitura'),
    btnExportarSvg: document.getElementById('btn-exportar-svg'),
    btnImprimirPartitura: document.getElementById('btn-imprimir-partitura'),
    containerSvg: document.getElementById('container-partitura-svg')
  };

  let ultimoSvgRenderizado = null;

  function persistir() {
    if (typeof onSalvarPartitura === 'function') {
      onSalvarPartitura(state.partitura);
    }
  }

  function garantirSelecaoValida() {
    const measures = state.partitura.measures;
    if (measures.length === 0) {
      measures.push(criarCompassoPadrao([]));
    }
    if (state.selectedMeasureIndex >= measures.length || state.selectedMeasureIndex < 0) {
      state.selectedMeasureIndex = measures.length - 1;
    }
    const compasso = measures[state.selectedMeasureIndex];
    if (!compasso.events || compasso.events.length === 0) {
      state.selectedEventIndex = null;
      state.notaSelecionadaIdx = 0;
      return;
    }
    if (state.selectedEventIndex === null || state.selectedEventIndex < 0) {
      state.selectedEventIndex = 0;
    } else if (state.selectedEventIndex >= compasso.events.length) {
      state.selectedEventIndex = compasso.events.length - 1;
    }
    const ev = compasso.events[state.selectedEventIndex];
    if (ev && Array.isArray(ev.notes) && state.notaSelecionadaIdx >= ev.notes.length) {
      state.notaSelecionadaIdx = Math.max(0, ev.notes.length - 1);
    }
  }

  function obterCompassoSelecionado() {
    garantirSelecaoValida();
    return state.partitura.measures[state.selectedMeasureIndex];
  }

  function obterEventoSelecionado() {
    const compasso = obterCompassoSelecionado();
    if (!compasso || state.selectedEventIndex === null) return null;
    return compasso.events[state.selectedEventIndex] || null;
  }

  function tocarEvento(evento) {
    if (!evento || evento.type === 'rest') return;
    const freqs = obterFrequenciasEventoScore(evento);
    if (freqs.length > 0) {
      tocarFrequencias(freqs, {
        duracao: Math.max(0.45, Math.min(1.4, calcularDuracaoEvento(evento) * 0.55)),
        modoToque: 'junto'
      });
    }
  }

  function tocarNotaUnica(notaObj, evento) {
    if (!notaObj) return;
    const freq = 440 * Math.pow(2, (notaParaMidi(notaObj) - 69) / 12);
    const dur = evento ? Math.max(0.4, Math.min(1.2, calcularDuracaoEvento(evento) * 0.5)) : 0.65;
    tocarFrequencias([freq], { duracao: dur, modoToque: 'junto' });
  }

  function podeMoverEvento(direcao) {
    const compasso = obterCompassoSelecionado();
    const ev = obterEventoSelecionado();
    if (!ev || state.selectedEventIndex === null) return false;
    if (direcao < 0) {
      return state.selectedEventIndex > 0 || state.selectedMeasureIndex > 0;
    }
    return (
      state.selectedEventIndex < compasso.events.length - 1 ||
      state.selectedMeasureIndex < state.partitura.measures.length - 1
    );
  }

  function moverEventoNaPartitura(direcao) {
    const measures = state.partitura.measures;
    const compasso = obterCompassoSelecionado();
    const ev = obterEventoSelecionado();
    if (!ev || state.selectedEventIndex === null) return false;
    const i = state.selectedEventIndex;

    if (direcao < 0) {
      if (i > 0) {
        const temp = compasso.events[i - 1];
        compasso.events[i - 1] = compasso.events[i];
        compasso.events[i] = temp;
        state.selectedEventIndex = i - 1;
        atualizarTudoPartitura();
        return true;
      }
      if (state.selectedMeasureIndex > 0) {
        const [removido] = compasso.events.splice(i, 1);
        state.selectedMeasureIndex -= 1;
        const destino = measures[state.selectedMeasureIndex];
        destino.events.push(removido);
        state.selectedEventIndex = destino.events.length - 1;
        atualizarTudoPartitura();
        return true;
      }
      return false;
    }

    if (i < compasso.events.length - 1) {
      const temp = compasso.events[i + 1];
      compasso.events[i + 1] = compasso.events[i];
      compasso.events[i] = temp;
      state.selectedEventIndex = i + 1;
      atualizarTudoPartitura();
      return true;
    }
    if (state.selectedMeasureIndex < measures.length - 1) {
      const [removido] = compasso.events.splice(i, 1);
      state.selectedMeasureIndex += 1;
      const destino = measures[state.selectedMeasureIndex];
      destino.events.unshift(removido);
      state.selectedEventIndex = 0;
      atualizarTudoPartitura();
      return true;
    }
    return false;
  }

  function moverNotaVertical(deltaPasso) {
    const compasso = obterCompassoSelecionado();
    let ev = obterEventoSelecionado();
    if (!ev) {
      ev = criarEventoPadrao({
        type: 'note',
        duration: 'q',
        notes: [{ nota: 'C', oitava: state.oitavaInsercao }]
      });
      compasso.events.push(ev);
      state.selectedEventIndex = compasso.events.length - 1;
      state.notaSelecionadaIdx = 0;
    } else if (ev.type === 'rest') {
      ev.type = 'note';
      ev.notes = [normalizarNotaEvento({ nota: 'C', oitava: state.oitavaInsercao })];
      state.notaSelecionadaIdx = 0;
    }

    const idxN = Math.min(state.notaSelecionadaIdx, Math.max(0, ev.notes.length - 1));
    const movida = moverNotaDiatonica(ev.notes[idxN], deltaPasso, state.partitura.keySignature);
    ev.notes[idxN] = movida;
    state.notaSelecionadaIdx = idxN;
    state.oitavaInsercao = movida.oitava;

    if (ev.notes.length > 1) {
      tocarNotaUnica(movida, ev);
    } else {
      tocarEvento(ev);
    }
    atualizarTudoPartitura();
  }

  function moverSemitomSelecionado(deltaSemitom) {
    const ev = obterEventoSelecionado();
    if (!ev || ev.type === 'rest' || !ev.notes || ev.notes.length === 0) return;
    const idxN = Math.min(state.notaSelecionadaIdx, ev.notes.length - 1);
    const notaAtual = ev.notes[idxN];
    const novoMidi = Math.max(24, Math.min(108, notaParaMidi(notaAtual) + deltaSemitom));
    const preferencia = deltaSemitom < 0 ? 'bemois' : 'sustenidos';
    ev.notes[idxN] = midiParaNotaObj(novoMidi, preferencia);
    state.notaSelecionadaIdx = idxN;
    state.oitavaInsercao = ev.notes[idxN].oitava;

    if (ev.notes.length > 1) {
      tocarNotaUnica(ev.notes[idxN], ev);
    } else {
      tocarEvento(ev);
    }
    atualizarTudoPartitura();
  }

  function adicionarEventoNaPauta() {
    let compasso = obterCompassoSelecionado();
    const compassoOriginal = compasso;
    const status = calcularTemposCompasso(compasso, state.partitura.timeSignature);
    const evAtual = obterEventoSelecionado();
    const duracaoNovo = evAtual ? evAtual.duration : 'q';
    const temposNovo = calcularDuracaoEvento({ duration: duracaoNovo, dotted: false });

    if (status.usado + temposNovo > status.capacidade + 0.001) {
      if (state.selectedMeasureIndex < state.partitura.measures.length - 1) {
        state.selectedMeasureIndex += 1;
        compasso = state.partitura.measures[state.selectedMeasureIndex];
      } else {
        compasso = criarCompassoPadrao([]);
        state.partitura.measures.push(compasso);
        state.selectedMeasureIndex = state.partitura.measures.length - 1;
      }
    }

    const baseNota = evAtual && evAtual.type !== 'rest' && evAtual.notes && evAtual.notes[0]
      ? { nota: evAtual.notes[0].nota, oitava: evAtual.notes[0].oitava }
      : { nota: 'C', oitava: state.oitavaInsercao };

    const novoEv = criarEventoPadrao({
      type: 'note',
      duration: duracaoNovo,
      notes: [normalizarNotaEvento(baseNota)]
    });
    const mudouCompasso = compasso !== compassoOriginal;
    const inserirEm = !mudouCompasso && state.selectedEventIndex !== null
      ? Math.min(compasso.events.length, state.selectedEventIndex + 1)
      : compasso.events.length;
    compasso.events.splice(inserirEm, 0, novoEv);
    state.selectedEventIndex = inserirEm;
    state.notaSelecionadaIdx = 0;
    tocarEvento(novoEv);
    atualizarTudoPartitura();
  }

  function calcularCompassosPorSistema() {
    const w = window.innerWidth || 390;
    if (w >= 900) return 4;
    if (w >= 640) return 3;
    return 2;
  }

  function renderizarControlesFixos() {
    if (el.grupoClave) {
      el.grupoClave.innerHTML = '';
      CLAVES_PARTITURA.forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'seg-btn';
        btn.dataset.clef = c.id;
        btn.textContent = c.curto;
        btn.title = c.nome;
        btn.addEventListener('click', () => {
          state.partitura.clef = normalizarClave(c.id);
          atualizarTudoPartitura();
        });
        el.grupoClave.appendChild(btn);
      });
    }

    if (el.grupoCompasso) {
      el.grupoCompasso.innerHTML = '';
      COMPASSOS_PARTITURA.forEach((ts) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ext-btn tabular';
        btn.dataset.timeSig = ts.id;
        btn.textContent = ts.id;
        btn.addEventListener('click', () => {
          state.partitura.timeSignature = normalizarCompasso(ts.id);
          atualizarTudoPartitura();
        });
        el.grupoCompasso.appendChild(btn);
      });
    }

    if (el.selectTonalidade) {
      el.selectTonalidade.innerHTML = '';
      const armadurasUnicas = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
      armadurasUnicas.forEach((k) => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = `${k} maior`;
        el.selectTonalidade.appendChild(opt);
      });
      // Garante TODAS_TONALIDADES caso usuário importe do editor
      TODAS_TONALIDADES.forEach((k) => {
        if (!armadurasUnicas.includes(k)) {
          const opt = document.createElement('option');
          opt.value = k;
          opt.textContent = `${k} maior`;
          el.selectTonalidade.appendChild(opt);
        }
      });
    }

    if (el.grupoDuracao) {
      el.grupoDuracao.innerHTML = '';
      DURACOES_PARTITURA.forEach((d) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ext-btn';
        btn.dataset.duration = d.id;
        btn.textContent = d.curto;
        btn.title = d.nome;
        btn.addEventListener('click', () => {
          const ev = obterEventoSelecionado();
          if (!ev) return;
          ev.duration = d.id;
          tocarEvento(ev);
          atualizarTudoPartitura();
        });
        el.grupoDuracao.appendChild(btn);
      });
    }

    if (el.qualidadesRapidas) {
      el.qualidadesRapidas.innerHTML = '';
      QUALIDADES_RAPIDAS_ACORDE.forEach((q) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mod-btn';
        btn.textContent = q.label;
        btn.addEventListener('click', () => {
          const ev = obterEventoSelecionado();
          if (!ev) return;
          const baseNota = ev.notes && ev.notes[0] ? ev.notes[0].nota : 'C';
          const oit = ev.notes && ev.notes[0] ? ev.notes[0].oitava : state.oitavaInsercao;
          const cifra = `${baseNota}${q.sufixo}`;
          const parsed = parsearCifraParaNotas(cifra, oit);
          if (!parsed) return;
          ev.type = 'chord';
          ev.chordSymbol = parsed.cifra;
          ev.notes = parsed.notas;
          state.notaSelecionadaIdx = 0;
          tocarEvento(ev);
          atualizarTudoPartitura();
        });
        el.qualidadesRapidas.appendChild(btn);
      });
    }

    if (el.tecladoNotasRapido) {
      el.tecladoNotasRapido.innerHTML = '';
      NOTAS_RAPIDAS.forEach((letra) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pad-btn';
        btn.textContent = letra;
        btn.setAttribute('aria-label', `Nota ${letra}`);
        btn.addEventListener('click', () => {
          const compasso = obterCompassoSelecionado();
          let ev = obterEventoSelecionado();
          if (!ev) {
            ev = criarEventoPadrao({
              type: 'note',
              duration: 'q',
              notes: [{ nota: letra, oitava: state.oitavaInsercao }]
            });
            compasso.events.push(ev);
            state.selectedEventIndex = compasso.events.length - 1;
            state.notaSelecionadaIdx = 0;
          } else if (ev.type === 'rest') {
            ev.type = 'note';
            ev.notes = [normalizarNotaEvento({ nota: letra, oitava: state.oitavaInsercao })];
            state.notaSelecionadaIdx = 0;
          } else if (ev.type === 'note') {
            ev.notes = [normalizarNotaEvento({ nota: letra, oitava: state.oitavaInsercao })];
            state.notaSelecionadaIdx = 0;
          } else {
            // Em acorde: substitui nota selecionada
            const idxN = Math.min(state.notaSelecionadaIdx, Math.max(0, ev.notes.length - 1));
            ev.notes[idxN] = normalizarNotaEvento({ nota: letra, oitava: state.oitavaInsercao });
          }
          tocarEvento(ev);
          atualizarTudoPartitura();
        });
        el.tecladoNotasRapido.appendChild(btn);
      });
    }

    if (el.grupoDinamica) {
      el.grupoDinamica.innerHTML = '';
      DINAMICAS_PARTITURA.forEach((dyn) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ext-btn';
        btn.dataset.dynamic = dyn;
        btn.textContent = dyn || 'Normal';
        btn.addEventListener('click', () => {
          const ev = obterEventoSelecionado();
          if (!ev) return;
          ev.dynamic = dyn;
          atualizarTudoPartitura();
        });
        el.grupoDinamica.appendChild(btn);
      });
    }

    if (el.selectArticulacao) {
      el.selectArticulacao.innerHTML = '';
      ARTICULACOES_PARTITURA.forEach((art) => {
        const opt = document.createElement('option');
        opt.value = art.id;
        opt.textContent = art.nome;
        el.selectArticulacao.appendChild(opt);
      });
    }
  }

  function renderizarNotasDoEvento(ev) {
    if (!el.listaNotasEvento) return;
    el.listaNotasEvento.innerHTML = '';

    if (!ev || ev.type === 'rest') {
      return;
    }

    ev.notes.forEach((n, idx) => {
      const card = document.createElement('div');
      card.className = `score-note-chip${idx === state.notaSelecionadaIdx ? ' is-active' : ''}`;

      const btnPlay = document.createElement('button');
      btnPlay.type = 'button';
      btnPlay.className = 'score-note-chip-btn';
      btnPlay.textContent = `${n.nota}${n.oitava}`;
      btnPlay.addEventListener('click', () => {
        state.notaSelecionadaIdx = idx;
        state.oitavaInsercao = n.oitava;
        tocarFrequencias([440 * Math.pow(2, (notaParaMidi(n) - 69) / 12)], { duracao: 0.7 });
        atualizarPainelEditorEvento();
      });

      const ctrlRow = document.createElement('div');
      ctrlRow.className = 'score-note-chip-ctrls';

      const btnBemol = document.createElement('button');
      btnBemol.type = 'button';
      btnBemol.className = 'score-mini-btn';
      btnBemol.textContent = '♭';
      btnBemol.title = 'Descer 1 semitom';
      btnBemol.addEventListener('click', () => {
        const novoMidi = Math.max(24, notaParaMidi(n) - 1);
        ev.notes[idx] = midiParaNotaObj(novoMidi, 'bemois');
        state.notaSelecionadaIdx = idx;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });

      const btnSust = document.createElement('button');
      btnSust.type = 'button';
      btnSust.className = 'score-mini-btn';
      btnSust.textContent = '♯';
      btnSust.title = 'Subir 1 semitom';
      btnSust.addEventListener('click', () => {
        const novoMidi = Math.min(108, notaParaMidi(n) + 1);
        ev.notes[idx] = midiParaNotaObj(novoMidi, 'sustenidos');
        state.notaSelecionadaIdx = idx;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });

      const btnOitDown = document.createElement('button');
      btnOitDown.type = 'button';
      btnOitDown.className = 'score-mini-btn';
      btnOitDown.textContent = '−8ª';
      btnOitDown.title = 'Descer uma oitava';
      btnOitDown.disabled = n.oitava <= 1;
      btnOitDown.addEventListener('click', () => {
        ev.notes[idx] = normalizarNotaEvento({ nota: n.nota, oitava: n.oitava - 1 });
        state.notaSelecionadaIdx = idx;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });

      const btnOitUp = document.createElement('button');
      btnOitUp.type = 'button';
      btnOitUp.className = 'score-mini-btn';
      btnOitUp.textContent = '+8ª';
      btnOitUp.title = 'Subir uma oitava';
      btnOitUp.disabled = n.oitava >= 7;
      btnOitUp.addEventListener('click', () => {
        ev.notes[idx] = normalizarNotaEvento({ nota: n.nota, oitava: n.oitava + 1 });
        state.notaSelecionadaIdx = idx;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });

      ctrlRow.appendChild(btnBemol);
      ctrlRow.appendChild(btnSust);
      ctrlRow.appendChild(btnOitDown);
      ctrlRow.appendChild(btnOitUp);

      if (ev.notes.length > 1) {
        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'score-mini-btn score-mini-btn-del';
        btnDel.textContent = '×';
        btnDel.title = 'Remover nota do acorde';
        btnDel.addEventListener('click', () => {
          ev.notes.splice(idx, 1);
          if (ev.notes.length === 1) ev.type = 'note';
          state.notaSelecionadaIdx = Math.max(0, Math.min(state.notaSelecionadaIdx, ev.notes.length - 1));
          tocarEvento(ev);
          atualizarTudoPartitura();
        });
        ctrlRow.appendChild(btnDel);
      }

      card.appendChild(btnPlay);
      card.appendChild(ctrlRow);
      el.listaNotasEvento.appendChild(card);
    });
  }

  function atualizarPainelEditorEvento() {
    const p = state.partitura;
    garantirSelecaoValida();
    const compasso = obterCompassoSelecionado();
    const ev = obterEventoSelecionado();
    const statusCompasso = calcularTemposCompasso(compasso, p.timeSignature);

    if (el.inputTitulo && document.activeElement !== el.inputTitulo) {
      el.inputTitulo.value = p.title;
    }
    if (el.inputCompositor && document.activeElement !== el.inputCompositor) {
      el.inputCompositor.value = p.composer;
    }
    if (el.grupoClave) {
      el.grupoClave.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.clef === p.clef);
      });
    }
    if (el.grupoCompasso) {
      el.grupoCompasso.querySelectorAll('.ext-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.timeSig === p.timeSignature);
      });
    }
    if (el.selectTonalidade) {
      el.selectTonalidade.value = p.keySignature;
    }
    if (el.rangeBpm) el.rangeBpm.value = String(p.bpm);
    if (el.inputBpm && document.activeElement !== el.inputBpm) el.inputBpm.value = String(p.bpm);
    if (el.labelAndamento) {
      el.labelAndamento.textContent = `${obterNomeAndamento(p.bpm)} · ${p.bpm} BPM`;
    }
    if (el.btnMetronomo) {
      el.btnMetronomo.classList.toggle('active', Boolean(p.metronome));
      el.btnMetronomo.textContent = p.metronome ? 'Metrônomo: Ligado' : 'Metrônomo: Desligado';
    }

    if (el.infoCompassoEvento) {
      if (ev) {
        el.infoCompassoEvento.textContent = `Compasso ${state.selectedMeasureIndex + 1} · Evento ${state.selectedEventIndex + 1} · ${statusCompasso.usado}/${statusCompasso.capacidade}t`;
      } else {
        el.infoCompassoEvento.textContent = `Compasso ${state.selectedMeasureIndex + 1} (vazio · 0/${statusCompasso.capacidade}t)`;
      }
    }

    const tipoAtual = ev ? ev.type : 'note';
    if (el.grupoTipo) {
      el.grupoTipo.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.evType === tipoAtual);
        btn.disabled = !ev;
      });
    }
    if (el.grupoDuracao) {
      el.grupoDuracao.querySelectorAll('.ext-btn').forEach((btn) => {
        btn.classList.toggle('active', Boolean(ev && btn.dataset.duration === ev.duration));
        btn.disabled = !ev;
      });
    }
    if (el.btnPonto) {
      el.btnPonto.classList.toggle('active', Boolean(ev && ev.dotted));
      el.btnPonto.disabled = !ev;
    }
    if (el.btnLigadura) {
      el.btnLigadura.classList.toggle('active', Boolean(ev && ev.tie));
      el.btnLigadura.disabled = !ev || ev.type === 'rest';
    }

    if (el.blocoNotasAcorde) {
      el.blocoNotasAcorde.classList.toggle('hidden', Boolean(ev && ev.type === 'rest'));
    }

    if (el.inputCifra && document.activeElement !== el.inputCifra) {
      el.inputCifra.value = ev ? (ev.chordSymbol || '') : '';
      el.inputCifra.disabled = !ev;
    }
    if (el.btnAplicarCifra) el.btnAplicarCifra.disabled = !ev;

    if (el.grupoOitavaInsercao) {
      el.grupoOitavaInsercao.querySelectorAll('.ext-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.insOct) === state.oitavaInsercao);
      });
    }

    if (el.grupoDinamica) {
      el.grupoDinamica.querySelectorAll('.ext-btn').forEach((btn) => {
        btn.classList.toggle('active', Boolean(ev && btn.dataset.dynamic === (ev.dynamic || '')));
        btn.disabled = !ev;
      });
    }
    if (el.selectArticulacao) {
      el.selectArticulacao.value = ev ? (ev.articulation || '') : '';
      el.selectArticulacao.disabled = !ev;
    }

    if (el.btnDuplicarEvento) el.btnDuplicarEvento.disabled = !ev;
    if (el.btnExcluirEvento) el.btnExcluirEvento.disabled = !ev;
    if (el.btnMoverEsq) {
      el.btnMoverEsq.disabled = !podeMoverEvento(-1);
    }
    if (el.btnMoverDir) {
      el.btnMoverDir.disabled = !podeMoverEvento(1);
    }
    if (el.btnExcluirCompasso) {
      el.btnExcluirCompasso.disabled = state.partitura.measures.length <= 1;
    }

    const durInfo = ev ? DURACOES_PARTITURA.find((d) => d.id === ev.duration) : null;
    const nomeDur = durInfo ? durInfo.nome : '';
    const temNotas = Boolean(ev && ev.type !== 'rest' && ev.notes && ev.notes.length > 0);
    const notaAtiva = temNotas
      ? ev.notes[Math.min(state.notaSelecionadaIdx, ev.notes.length - 1)]
      : null;

    if (el.statusNotaDireta) {
      if (!ev) {
        el.statusNotaDireta.textContent = `Compasso ${state.selectedMeasureIndex + 1} vazio · use Cima/Baixo ou + Na pauta`;
      } else if (ev.type === 'rest') {
        el.statusNotaDireta.textContent = `Compasso ${state.selectedMeasureIndex + 1} · Pausa (${nomeDur}) · toque Cima/Baixo para virar nota`;
      } else if (ev.notes.length > 1 && notaAtiva) {
        el.statusNotaDireta.textContent = `C${state.selectedMeasureIndex + 1} · Nota ${state.notaSelecionadaIdx + 1}/${ev.notes.length}: ${notaAtiva.nota}${notaAtiva.oitava} · ${nomeDur}`;
      } else if (notaAtiva) {
        el.statusNotaDireta.textContent = `C${state.selectedMeasureIndex + 1} · Nota ${notaAtiva.nota}${notaAtiva.oitava} · ${nomeDur}`;
      }
    }

    const ehAcordeMultiplo = Boolean(ev && ev.type !== 'rest' && ev.notes && ev.notes.length > 1);
    if (el.grupoDiretaNotaAcorde) {
      el.grupoDiretaNotaAcorde.classList.toggle('hidden', !ehAcordeMultiplo);
    }
    if (el.btnDiretaNotaAnt) el.btnDiretaNotaAnt.disabled = !ehAcordeMultiplo;
    if (el.btnDiretaNotaProx) el.btnDiretaNotaProx.disabled = !ehAcordeMultiplo;

    if (el.btnDiretaTras) el.btnDiretaTras.disabled = !podeMoverEvento(-1);
    if (el.btnDiretaFrente) el.btnDiretaFrente.disabled = !podeMoverEvento(1);
    if (el.btnDiretaCima) el.btnDiretaCima.disabled = false;
    if (el.btnDiretaBaixo) el.btnDiretaBaixo.disabled = false;
    if (el.btnDiretaBemol) el.btnDiretaBemol.disabled = !temNotas;
    if (el.btnDiretaSust) el.btnDiretaSust.disabled = !temNotas;
    if (el.btnDiretaAddNota) el.btnDiretaAddNota.disabled = !ev;
    if (el.btnDiretaExcluir) {
      el.btnDiretaExcluir.disabled = !ev;
      el.btnDiretaExcluir.title = ehAcordeMultiplo
        ? 'Remover apenas a nota selecionada do acorde'
        : 'Excluir nota ou pausa selecionada';
    }

    renderizarNotasDoEvento(ev);
  }

  function renderizarBarraCompassos() {
    if (!el.barraCompassos) return;
    el.barraCompassos.innerHTML = '';

    state.partitura.measures.forEach((m, idx) => {
      const info = calcularTemposCompasso(m, state.partitura.timeSignature);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'measure-pill tabular';
      if (idx === state.selectedMeasureIndex) btn.classList.add('active');
      if (info.excedido) btn.classList.add('is-over');
      else if (info.completo) btn.classList.add('is-full');
      btn.textContent = `C${idx + 1} (${info.usado}/${info.capacidade})`;
      btn.addEventListener('click', () => {
        state.selectedMeasureIndex = idx;
        state.selectedEventIndex = m.events.length > 0 ? 0 : null;
        state.notaSelecionadaIdx = 0;
        atualizarTudoPartitura();
      });
      el.barraCompassos.appendChild(btn);
    });
  }

  function renderizarSvgPartitura() {
    if (!el.containerSvg) return;
    const p = state.partitura;
    const claveInfo = CLAVES_PARTITURA.find((c) => c.id === p.clef) || CLAVES_PARTITURA[0];
    if (el.metaPartitura) {
      const qtd = p.measures.length;
      el.metaPartitura.textContent = `${qtd} ${qtd === 1 ? 'compasso' : 'compassos'} · ${p.timeSignature} · ${claveInfo.nome} · ${p.bpm} BPM`;
    }

    const svg = renderizarPartituraSvg(p, {
      selectedMeasureIndex: state.selectedMeasureIndex,
      selectedEventIndex: state.selectedEventIndex,
      selectedNoteIndex: state.notaSelecionadaIdx,
      playingMeasureIndex: state.playingMeasureIndex,
      playingEventIndex: state.playingEventIndex,
      measuresPerSystem: calcularCompassosPorSistema()
    });

    svg.querySelectorAll('.score-event-group').forEach((g) => {
      const selecionar = (evento) => {
        const mIdx = Number(g.dataset.measureIndex);
        const eIdx = Number(g.dataset.eventIndex);
        const noteTarget = evento && evento.target ? evento.target.closest('[data-note-index]') : null;
        const noteIdx = noteTarget ? Number(noteTarget.dataset.noteIndex) : null;

        state.selectedMeasureIndex = mIdx;
        state.selectedEventIndex = eIdx;
        const ev = obterEventoSelecionado();
        if (ev && Array.isArray(ev.notes) && noteIdx !== null && Number.isInteger(noteIdx) && noteIdx >= 0 && noteIdx < ev.notes.length) {
          state.notaSelecionadaIdx = noteIdx;
          state.oitavaInsercao = ev.notes[noteIdx].oitava;
          tocarNotaUnica(ev.notes[noteIdx], ev);
        } else {
          state.notaSelecionadaIdx = 0;
          if (ev && ev.notes && ev.notes[0]) {
            state.oitavaInsercao = ev.notes[0].oitava;
          }
          tocarEvento(ev);
        }
        atualizarPainelEditorEvento();
        renderizarBarraCompassos();
        renderizarSvgPartitura();
      };
      g.addEventListener('click', (evento) => selecionar(evento));
      g.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          selecionar(evento);
        } else if (evento.key === 'ArrowUp') {
          evento.preventDefault();
          moverNotaVertical(1);
        } else if (evento.key === 'ArrowDown') {
          evento.preventDefault();
          moverNotaVertical(-1);
        } else if (evento.key === 'ArrowLeft') {
          evento.preventDefault();
          moverEventoNaPartitura(-1);
        } else if (evento.key === 'ArrowRight') {
          evento.preventDefault();
          moverEventoNaPartitura(1);
        }
      });
    });

    ultimoSvgRenderizado = svg;
    el.containerSvg.replaceChildren(svg);
  }

  function atualizarTudoPartitura(opcoes = {}) {
    const { salvar = true } = opcoes;
    garantirSelecaoValida();
    atualizarPainelEditorEvento();
    renderizarBarraCompassos();
    renderizarSvgPartitura();
    if (salvar) persistir();
  }

  function vincularEventos() {
    if (el.inputTitulo) {
      el.inputTitulo.addEventListener('input', (e) => {
        state.partitura.title = e.target.value || 'Partitura Sem Título';
        renderizarSvgPartitura();
        persistir();
      });
    }

    if (el.inputCompositor) {
      el.inputCompositor.addEventListener('input', (e) => {
        state.partitura.composer = e.target.value;
        renderizarSvgPartitura();
        persistir();
      });
    }

    if (el.selectTonalidade) {
      el.selectTonalidade.addEventListener('change', (e) => {
        state.partitura.keySignature = e.target.value;
        atualizarTudoPartitura();
      });
    }

    const atualizarBpm = (novo) => {
      state.partitura.bpm = normalizarBpm(novo);
      atualizarPainelEditorEvento();
      renderizarSvgPartitura();
      persistir();
    };

    if (el.rangeBpm) {
      el.rangeBpm.addEventListener('input', (e) => atualizarBpm(e.target.value));
    }
    if (el.inputBpm) {
      el.inputBpm.addEventListener('change', (e) => atualizarBpm(e.target.value));
    }
    if (el.btnBpmMenos) {
      el.btnBpmMenos.addEventListener('click', () => atualizarBpm(state.partitura.bpm - 4));
    }
    if (el.btnBpmMais) {
      el.btnBpmMais.addEventListener('click', () => atualizarBpm(state.partitura.bpm + 4));
    }

    if (el.btnTapTempo) {
      el.btnTapTempo.addEventListener('click', () => {
        const agora = Date.now();
        state.tapTempos = state.tapTempos.filter((t) => agora - t < 2400);
        state.tapTempos.push(agora);
        if (state.tapTempos.length >= 2) {
          let soma = 0;
          for (let i = 1; i < state.tapTempos.length; i += 1) {
            soma += state.tapTempos[i] - state.tapTempos[i - 1];
          }
          const mediaMs = soma / (state.tapTempos.length - 1);
          if (mediaMs > 150) {
            atualizarBpm(Math.round(60000 / mediaMs));
          }
        }
      });
    }

    if (el.btnMetronomo) {
      el.btnMetronomo.addEventListener('click', () => {
        state.partitura.metronome = !state.partitura.metronome;
        atualizarTudoPartitura();
      });
    }

    if (el.grupoTipo) {
      el.grupoTipo.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ev = obterEventoSelecionado();
          if (!ev) return;
          const novoTipo = btn.dataset.evType;
          ev.type = novoTipo;
          if (novoTipo !== 'rest' && (!ev.notes || ev.notes.length === 0)) {
            ev.notes = [{ nota: 'C', oitava: state.oitavaInsercao, midi: notaParaMidi({ nota: 'C', oitava: state.oitavaInsercao }) }];
          }
          if (novoTipo === 'chord' && ev.notes.length < 2) {
            const fund = ev.notes[0] || { nota: 'C', oitava: 4 };
            const parsed = parsearCifraParaNotas(ev.chordSymbol || fund.nota, fund.oitava);
            if (parsed) {
              ev.notes = parsed.notas;
              ev.chordSymbol = ev.chordSymbol || parsed.cifra;
            }
          }
          tocarEvento(ev);
          atualizarTudoPartitura();
        });
      });
    }

    if (el.btnPonto) {
      el.btnPonto.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev) return;
        ev.dotted = !ev.dotted;
        atualizarTudoPartitura();
      });
    }

    if (el.btnLigadura) {
      el.btnLigadura.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev || ev.type === 'rest') return;
        ev.tie = !ev.tie;
        atualizarTudoPartitura();
      });
    }

    if (el.inputCifra) {
      el.inputCifra.addEventListener('input', (e) => {
        const ev = obterEventoSelecionado();
        if (!ev) return;
        ev.chordSymbol = e.target.value;
        renderizarSvgPartitura();
        persistir();
      });
      el.inputCifra.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && el.btnAplicarCifra) {
          e.preventDefault();
          el.btnAplicarCifra.click();
        }
      });
    }

    if (el.btnAplicarCifra) {
      el.btnAplicarCifra.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev) return;
        const texto = (el.inputCifra ? el.inputCifra.value : '').trim();
        if (!texto) {
          ev.chordSymbol = '';
          atualizarTudoPartitura();
          return;
        }
        const parsed = parsearCifraParaNotas(texto, state.oitavaInsercao);
        if (!parsed) return;
        ev.type = 'chord';
        ev.chordSymbol = parsed.cifra;
        ev.notes = parsed.notas;
        state.notaSelecionadaIdx = 0;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });
    }

    if (el.btnAddNotaEvento) {
      el.btnAddNotaEvento.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev) return;
        ev.type = 'chord';
        const ultima = ev.notes[ev.notes.length - 1] || { nota: 'C', oitava: 4, midi: 60 };
        const novoMidi = Math.min(108, notaParaMidi(ultima) + 4);
        ev.notes.push(midiParaNotaObj(novoMidi));
        state.notaSelecionadaIdx = ev.notes.length - 1;
        tocarEvento(ev);
        atualizarTudoPartitura();
      });
    }

    if (el.grupoOitavaInsercao) {
      el.grupoOitavaInsercao.querySelectorAll('.ext-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.oitavaInsercao = Number(btn.dataset.insOct) || 4;
          atualizarPainelEditorEvento();
        });
      });
    }

    if (el.selectArticulacao) {
      el.selectArticulacao.addEventListener('change', (e) => {
        const ev = obterEventoSelecionado();
        if (!ev) return;
        ev.articulation = e.target.value;
        atualizarTudoPartitura();
      });
    }

    if (el.btnAddEvento) {
      el.btnAddEvento.addEventListener('click', () => {
        adicionarEventoNaPauta();
      });
    }

    if (el.btnDuplicarEvento) {
      el.btnDuplicarEvento.addEventListener('click', () => {
        const compasso = obterCompassoSelecionado();
        const ev = obterEventoSelecionado();
        if (!ev) return;
        const copia = {
          ...ev,
          id: gerarIdEventoScore('ev'),
          notes: (ev.notes || []).map((n) => ({ ...n }))
        };
        compasso.events.splice(state.selectedEventIndex + 1, 0, copia);
        state.selectedEventIndex += 1;
        tocarEvento(copia);
        atualizarTudoPartitura();
      });
    }

    if (el.btnMoverEsq) {
      el.btnMoverEsq.addEventListener('click', () => {
        moverEventoNaPartitura(-1);
      });
    }

    if (el.btnMoverDir) {
      el.btnMoverDir.addEventListener('click', () => {
        moverEventoNaPartitura(1);
      });
    }

    if (el.btnDiretaCima) {
      el.btnDiretaCima.addEventListener('click', () => moverNotaVertical(1));
    }

    if (el.btnDiretaBaixo) {
      el.btnDiretaBaixo.addEventListener('click', () => moverNotaVertical(-1));
    }

    if (el.btnDiretaTras) {
      el.btnDiretaTras.addEventListener('click', () => moverEventoNaPartitura(-1));
    }

    if (el.btnDiretaFrente) {
      el.btnDiretaFrente.addEventListener('click', () => moverEventoNaPartitura(1));
    }

    if (el.btnDiretaBemol) {
      el.btnDiretaBemol.addEventListener('click', () => moverSemitomSelecionado(-1));
    }

    if (el.btnDiretaSust) {
      el.btnDiretaSust.addEventListener('click', () => moverSemitomSelecionado(1));
    }

    if (el.btnDiretaNotaAnt) {
      el.btnDiretaNotaAnt.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev || !ev.notes || ev.notes.length <= 1) return;
        state.notaSelecionadaIdx = (state.notaSelecionadaIdx - 1 + ev.notes.length) % ev.notes.length;
        tocarNotaUnica(ev.notes[state.notaSelecionadaIdx], ev);
        atualizarTudoPartitura({ salvar: false });
      });
    }

    if (el.btnDiretaNotaProx) {
      el.btnDiretaNotaProx.addEventListener('click', () => {
        const ev = obterEventoSelecionado();
        if (!ev || !ev.notes || ev.notes.length <= 1) return;
        state.notaSelecionadaIdx = (state.notaSelecionadaIdx + 1) % ev.notes.length;
        tocarNotaUnica(ev.notes[state.notaSelecionadaIdx], ev);
        atualizarTudoPartitura({ salvar: false });
      });
    }

    if (el.btnDiretaAddNota) {
      el.btnDiretaAddNota.addEventListener('click', () => {
        if (el.btnAddNotaEvento) el.btnAddNotaEvento.click();
      });
    }

    if (el.btnDiretaAddEvento) {
      el.btnDiretaAddEvento.addEventListener('click', () => {
        adicionarEventoNaPauta();
      });
    }

    if (el.btnDiretaExcluir) {
      el.btnDiretaExcluir.addEventListener('click', () => {
        const compasso = obterCompassoSelecionado();
        const ev = obterEventoSelecionado();
        if (!ev) return;
        if (ev.type !== 'rest' && ev.notes && ev.notes.length > 1) {
          const idxN = Math.min(state.notaSelecionadaIdx, ev.notes.length - 1);
          ev.notes.splice(idxN, 1);
          if (ev.notes.length === 1) ev.type = 'note';
          state.notaSelecionadaIdx = Math.max(0, Math.min(idxN, ev.notes.length - 1));
          tocarEvento(ev);
          atualizarTudoPartitura();
          return;
        }
        compasso.events.splice(state.selectedEventIndex, 1);
        state.selectedEventIndex = compasso.events.length > 0
          ? Math.min(state.selectedEventIndex, compasso.events.length - 1)
          : null;
        state.notaSelecionadaIdx = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnExcluirEvento) {
      el.btnExcluirEvento.addEventListener('click', () => {
        const compasso = obterCompassoSelecionado();
        if (state.selectedEventIndex === null) return;
        compasso.events.splice(state.selectedEventIndex, 1);
        state.selectedEventIndex = compasso.events.length > 0
          ? Math.min(state.selectedEventIndex, compasso.events.length - 1)
          : null;
        state.notaSelecionadaIdx = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnAddCompasso) {
      el.btnAddCompasso.addEventListener('click', () => {
        state.partitura.measures.push(
          criarCompassoPadrao([
            {
              type: 'note',
              duration: 'q',
              notes: [{ nota: 'C', oitava: state.oitavaInsercao, midi: notaParaMidi({ nota: 'C', oitava: state.oitavaInsercao }) }]
            }
          ])
        );
        state.selectedMeasureIndex = state.partitura.measures.length - 1;
        state.selectedEventIndex = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnExcluirCompasso) {
      el.btnExcluirCompasso.addEventListener('click', () => {
        if (state.partitura.measures.length <= 1) return;
        state.partitura.measures.splice(state.selectedMeasureIndex, 1);
        state.selectedMeasureIndex = Math.max(0, Math.min(state.selectedMeasureIndex, state.partitura.measures.length - 1));
        const comp = state.partitura.measures[state.selectedMeasureIndex];
        state.selectedEventIndex = comp && comp.events.length > 0 ? 0 : null;
        atualizarTudoPartitura();
      });
    }

    if (el.btnTocarPartitura) {
      el.btnTocarPartitura.addEventListener('click', () => {
        if (audioSequenciaAtiva()) {
          pararAudio(() => {
            state.playingMeasureIndex = null;
            state.playingEventIndex = null;
            if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Ouvir';
            renderizarSvgPartitura();
          });
          return;
        }

        if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Parar';
        const info = obterCompassoInfo(state.partitura.timeSignature);
        tocarPartitura(state.partitura, {
          obterFrequencias: obterFrequenciasEventoScore,
          obterDuracaoTempos: calcularDuracaoEvento,
          capacidadeCompasso: info.temposSeminima,
          onStep: ({ measureIndex, eventIndex }) => {
            state.playingMeasureIndex = measureIndex;
            state.playingEventIndex = eventIndex;
            renderizarSvgPartitura();
          },
          onDone: () => {
            state.playingMeasureIndex = null;
            state.playingEventIndex = null;
            if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Ouvir';
            renderizarSvgPartitura();
          }
        });
      });
    }

    if (el.btnImportarEditor) {
      el.btnImportarEditor.addEventListener('click', () => {
        const dados = typeof obterAcordesDoEditor === 'function' ? obterAcordesDoEditor() : null;
        if (!dados || !Array.isArray(dados.acordes) || dados.acordes.length === 0) return;
        state.partitura = converterAcordesDoEditorParaPartitura(dados.acordes, {
          title: dados.titulo || `Progressão em ${dados.tonalidadeEfetiva || 'C'} maior`,
          composer: state.partitura.composer || 'Harmonia Numérica',
          clef: state.partitura.clef,
          timeSignature: dados.timeSignature || state.partitura.timeSignature,
          keySignature: dados.tonalidadeEfetiva || 'C',
          bpm: Number.isFinite(Number(dados.bpm)) ? Number(dados.bpm) : state.partitura.bpm,
          metronome: typeof dados.metronome === 'boolean' ? dados.metronome : state.partitura.metronome
        });
        state.selectedMeasureIndex = 0;
        state.selectedEventIndex = 0;
        state.notaSelecionadaIdx = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnExemploPartitura) {
      el.btnExemploPartitura.addEventListener('click', () => {
        pararAudio();
        state.playingMeasureIndex = null;
        state.playingEventIndex = null;
        if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Ouvir';
        state.partitura = criarPartituraPadrao();
        state.selectedMeasureIndex = 0;
        state.selectedEventIndex = 0;
        state.notaSelecionadaIdx = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnLimparPartitura) {
      el.btnLimparPartitura.addEventListener('click', () => {
        pararAudio();
        state.playingMeasureIndex = null;
        state.playingEventIndex = null;
        if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Ouvir';
        state.partitura = normalizarPartitura({
          ...state.partitura,
          measures: [
            criarCompassoPadrao([
              { type: 'rest', duration: 'w' }
            ])
          ]
        });
        state.selectedMeasureIndex = 0;
        state.selectedEventIndex = 0;
        atualizarTudoPartitura();
      });
    }

    if (el.btnExportarSvg) {
      el.btnExportarSvg.addEventListener('click', () => {
        exportarPartituraSvg(ultimoSvgRenderizado, state.partitura.title);
      });
    }

    if (el.btnImprimirPartitura) {
      el.btnImprimirPartitura.addEventListener('click', () => {
        if (typeof window.print === 'function') {
          window.print();
        }
      });
    }

    let ultimoModoSistema = calcularCompassosPorSistema();
    window.addEventListener('resize', () => {
      const atual = calcularCompassosPorSistema();
      if (atual !== ultimoModoSistema) {
        ultimoModoSistema = atual;
        renderizarSvgPartitura();
      }
    });
  }

  renderizarControlesFixos();
  vincularEventos();
  atualizarTudoPartitura({ salvar: false });

  return {
    obterPartitura: () => state.partitura,
    reRenderizar: () => atualizarTudoPartitura({ salvar: false }),
    pararReproducao: () => {
      state.playingMeasureIndex = null;
      state.playingEventIndex = null;
      if (el.labelTocarPartitura) el.labelTocarPartitura.textContent = 'Ouvir';
      renderizarSvgPartitura();
    }
  };
}
