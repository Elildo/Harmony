/**
 * Gerenciador de estrutura JSON, validação, formatação automática,
 * importação e exportação de arquivos .json com suporte a quebras de linha e extensões.
 */

import { normalizarModoToque } from './audio.js';
import {
  PREFERENCIAS_ACIDENTES,
  normalizarListaOitavasNotas,
  normalizarOitava,
  normalizarTonalidade
} from './musicTheory.js';
import { analisarToken } from './parser.js';
import { DURACOES_PARTITURA, calcularDuracaoEvento } from './score.js';
import {
  normalizarBpmEditor,
  normalizarCompassoEditor,
  normalizarRitorneloAcorde,
  normalizarTempoAcorde
} from './storage.js';

function codificarTempoJson(tempoObj) {
  const t = normalizarTempoAcorde(tempoObj);
  return `${t.duration}${t.dotted ? '.' : ''}`;
}

function interpretarTempoJson(valor) {
  if (!valor) return { duration: 'q', dotted: false };
  if (typeof valor === 'object') {
    return normalizarTempoAcorde(valor);
  }
  const texto = String(valor).trim().toLowerCase();
  const dotted = texto.endsWith('.');
  const codigo = dotted ? texto.slice(0, -1) : texto;
  if (['w', 'h', 'q', 'e', 's'].includes(codigo)) {
    return { duration: codigo, dotted };
  }
  return { duration: 'q', dotted: false };
}

/**
 * Constrói o objeto JSON padronizado preservando a estrutura por linha quando houver quebras de linha.
 */
export function construirObjetoJson(estado, resultadoConversao) {
  const linhas = resultadoConversao.linhas || [];
  const temQuebraDeLinha = linhas.length > 1;

  const entrada = temQuebraDeLinha
    ? linhas.map((l) => l.acordes.map((a) => a.token))
    : (linhas[0] ? linhas[0].acordes.map((a) => a.token) : []);

  const modosLista = Array.isArray(estado.modosToquePorIndice) ? estado.modosToquePorIndice : [];
  const temposLista = Array.isArray(estado.temposPorIndice) ? estado.temposPorIndice : [];
  const ritornelosLista = Array.isArray(estado.ritornelosPorIndice) ? estado.ritornelosPorIndice : [];
  const modoPadrao = estado.modoToquePadrao ? normalizarModoToque(estado.modoToquePadrao) : 'junto';
  const bpm = normalizarBpmEditor(estado.bpmEditor);
  const metronomo = Boolean(estado.metronomoEditor);
  const compassoTempos = normalizarCompassoEditor(estado.compassoEditor);
  const loopInfinito = Boolean(estado.loopInfinitoEditor);
  const oitavasNotasLista = resultadoConversao.acordes.map((item) =>
    normalizarListaOitavasNotas(item.oitavasNotas)
  );
  const temOitavaNotaPersonalizada = oitavasNotasLista.some((arr) => arr.some((d) => d !== 0));
  const ritornelosNormalizados = resultadoConversao.acordes.map((_, idx) =>
    normalizarRitorneloAcorde(ritornelosLista[idx])
  );
  const temRitornelo = ritornelosNormalizados.some((r) => r.inicio || r.fim);
  const nomeLimpo = typeof estado.nomeProgresso === 'string'
    ? estado.nomeProgresso.trim().slice(0, 60)
    : '';

  const objeto = {
    ...(nomeLimpo ? { nome: nomeLimpo } : {}),
    tonalidade: resultadoConversao.contexto.tonalidadeSelecionada,
    escala: 'maior',
    preferencia_acidentes: estado.preferenciaAcidentes,
    modo_toque_padrao: modoPadrao,
    bpm,
    metronomo,
    compasso_tempos: compassoTempos,
    loop_infinito: loopInfinito,
    entrada,
    oitavas: resultadoConversao.acordes.map((item) => normalizarOitava(item.oitavaAudio)),
    tempos: resultadoConversao.acordes.map((_, idx) => codificarTempoJson(temposLista[idx])),
    modos_toque: resultadoConversao.acordes.map((_, idx) => (modosLista[idx] ? normalizarModoToque(modosLista[idx]) : '')),
    resultado: resultadoConversao.acordes.map((item, idx) => {
      const tempoNormalizado = normalizarTempoAcorde(temposLista[idx]);
      const infoDur = DURACOES_PARTITURA.find((d) => d.id === tempoNormalizado.duration) || DURACOES_PARTITURA[2];
      const ritNormalizado = ritornelosNormalizados[idx];
      const registro = {
        linha: item.linha,
        token: item.token,
        grau: item.grau,
        acorde: item.acorde,
        qualidade: item.qualidade,
        oitava: normalizarOitava(item.oitavaAudio),
        tempo: codificarTempoJson(tempoNormalizado),
        duracao_tempos: calcularDuracaoEvento(tempoNormalizado),
        figura: tempoNormalizado.dotted ? `${infoDur.curto}.` : infoDur.curto
      };
      if (oitavasNotasLista[idx] && oitavasNotasLista[idx].some((d) => d !== 0)) {
        registro.oitavas_notas = oitavasNotasLista[idx];
      }
      if (modosLista[idx]) {
        registro.modo_toque = normalizarModoToque(modosLista[idx]);
      }
      if (ritNormalizado.inicio || ritNormalizado.fim) {
        registro.ritornelo = ritNormalizado;
      }
      if (item.extensao) {
        registro.extensao = item.extensao;
      }
      return registro;
    })
  };

  if (temOitavaNotaPersonalizada) {
    objeto.oitavas_notas = oitavasNotasLista;
  }
  if (temRitornelo) {
    objeto.ritornelos = ritornelosNormalizados;
  }

  return objeto;
}

export function formatarObjetoJson(objeto) {
  return JSON.stringify(objeto, null, 2);
}

/**
 * Valida e interpreta JSON manual ou importado.
 * Aceita tanto arrays simples (["1", "3m", "37"] ou [1, 3, 5]) quanto matrizes por linha ([["1", "3m"], ["37", "57"]]).
 */
export function validarEInterpretarJson(textoJson) {
  if (typeof textoJson !== 'string' || !textoJson.trim()) {
    return { valido: false, erro: 'O editor JSON está vazio.' };
  }

  let dados;
  try {
    dados = JSON.parse(textoJson);
  } catch (err) {
    const detalhe = err && err.message ? err.message : 'Sintaxe inválida';
    return { valido: false, erro: `Erro de sintaxe JSON: ${detalhe}` };
  }

  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return { valido: false, erro: 'O JSON deve ser um objeto { ... }.' };
  }

  const tonalidade = normalizarTonalidade(dados.tonalidade);
  if (!tonalidade) {
    return {
      valido: false,
      erro: 'Campo "tonalidade" inválido. Use C, C#, Db, D, D#, Eb, E, F, F#, Gb, G, G#, Ab, A, A#, Bb ou B.'
    };
  }

  if (dados.escala !== undefined && String(dados.escala).toLowerCase() !== 'maior') {
    return {
      valido: false,
      erro: 'Apenas "escala": "maior" é suportada neste editor.'
    };
  }

  const preferenciaRaw = dados.preferencia_acidentes ?? 'automatico';
  if (!PREFERENCIAS_ACIDENTES.includes(preferenciaRaw)) {
    return {
      valido: false,
      erro: 'Campo "preferencia_acidentes" deve ser "automatico", "sustenidos" ou "bemois".'
    };
  }

  if (!Array.isArray(dados.entrada)) {
    return {
      valido: false,
      erro: 'Campo "entrada" deve ser uma lista de graus/cifras ou uma lista de linhas.'
    };
  }

  const ehMultilinha = dados.entrada.some((item) => Array.isArray(item));
  const linhasTexto = [];

  if (ehMultilinha) {
    for (let l = 0; l < dados.entrada.length; l += 1) {
      const linha = dados.entrada[l];
      if (!Array.isArray(linha)) {
        return {
          valido: false,
          erro: `Linha ${l + 1} em "entrada" deve ser um array de tokens.`
        };
      }
      const tokensLinha = [];
      for (let i = 0; i < linha.length; i += 1) {
        const bruto = String(linha[i] ?? '').trim();
        const analisado = analisarToken(bruto);
        if (!analisado || !analisado.valido) {
          return {
            valido: false,
            erro: `Token inválido em "entrada"[${l}][${i}]: ${JSON.stringify(linha[i])}.`
          };
        }
        tokensLinha.push(analisado.bruto);
      }
      linhasTexto.push(tokensLinha.join(' '));
    }
  } else {
    const tokensLinha = [];
    for (let i = 0; i < dados.entrada.length; i += 1) {
      const item = dados.entrada[i];
      if (typeof item === 'string' && /\s/.test(item.trim())) {
        // Permite string de linha completa caso editado manualmente
        const partes = item.trim().split(/\s+/);
        for (const p of partes) {
          const analisado = analisarToken(p);
          if (!analisado || !analisado.valido) {
            return {
              valido: false,
              erro: `Token inválido em "entrada"[${i}]: "${p}".`
            };
          }
        }
        linhasTexto.push(partes.join(' '));
      } else {
        const bruto = String(item ?? '').trim();
        const analisado = analisarToken(bruto);
        if (!analisado || !analisado.valido) {
          return {
            valido: false,
            erro: `Token inválido em "entrada"[${i}]: ${JSON.stringify(item)}.`
          };
        }
        tokensLinha.push(analisado.bruto);
      }
    }
    if (tokensLinha.length > 0 && linhasTexto.length === 0) {
      linhasTexto.push(tokensLinha.join(' '));
    }
  }

  let oitavasPorIndice = [];
  if (Array.isArray(dados.oitavas)) {
    oitavasPorIndice = dados.oitavas.map((o) => normalizarOitava(o));
  } else if (Array.isArray(dados.resultado)) {
    oitavasPorIndice = dados.resultado.map((r) => normalizarOitava(r && r.oitava));
  }

  let modosToquePorIndice = [];
  if (Array.isArray(dados.modos_toque)) {
    modosToquePorIndice = dados.modos_toque.map((m) => (m ? normalizarModoToque(m) : ''));
  } else if (Array.isArray(dados.resultado)) {
    modosToquePorIndice = dados.resultado.map((r) => (r && r.modo_toque ? normalizarModoToque(r.modo_toque) : ''));
  }

  let oitavasNotasPorIndice = [];
  if (Array.isArray(dados.oitavas_notas)) {
    oitavasNotasPorIndice = dados.oitavas_notas.map((arr) => normalizarListaOitavasNotas(arr));
  } else if (Array.isArray(dados.resultado)) {
    oitavasNotasPorIndice = dados.resultado.map((r) => normalizarListaOitavasNotas(r && r.oitavas_notas));
  }

  let temposPorIndice = [];
  if (Array.isArray(dados.tempos)) {
    temposPorIndice = dados.tempos.map((t) => interpretarTempoJson(t));
  } else if (Array.isArray(dados.resultado)) {
    temposPorIndice = dados.resultado.map((r) => interpretarTempoJson(r && r.tempo));
  }

  let ritornelosPorIndice = [];
  if (Array.isArray(dados.ritornelos)) {
    ritornelosPorIndice = dados.ritornelos.map((r) => normalizarRitorneloAcorde(r));
  } else if (Array.isArray(dados.resultado)) {
    ritornelosPorIndice = dados.resultado.map((r) => normalizarRitorneloAcorde(r && r.ritornelo));
  }

  let nomeProgresso = null;
  const nomeBruto = dados.nome ?? dados.nome_progresso ?? dados.nomeProgresso ?? dados.titulo;
  if (typeof nomeBruto === 'string') {
    nomeProgresso = nomeBruto.trim().slice(0, 60);
  }

  return {
    valido: true,
    dados: {
      nome: nomeProgresso,
      tonalidade,
      preferenciaAcidentes: preferenciaRaw,
      modoToquePadrao: dados.modo_toque_padrao ? normalizarModoToque(dados.modo_toque_padrao) : null,
      bpmEditor: dados.bpm !== undefined ? normalizarBpmEditor(dados.bpm) : null,
      metronomoEditor: typeof dados.metronomo === 'boolean' ? dados.metronomo : null,
      compassoEditor: dados.compasso_tempos !== undefined ? normalizarCompassoEditor(dados.compasso_tempos) : null,
      loopInfinitoEditor: typeof dados.loop_infinito === 'boolean' ? dados.loop_infinito : null,
      entradaTexto: linhasTexto.join('\n'),
      oitavasPorIndice,
      oitavasNotasPorIndice,
      modosToquePorIndice,
      temposPorIndice,
      ritornelosPorIndice
    }
  };
}

function gerarSlugArquivo(titulo) {
  return (titulo || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function exportarArquivoJson(conteudoJson, tonalidade, titulo = '') {
  const nomeSeguro = (tonalidade || 'C').replace('#', 's');
  const slug = gerarSlugArquivo(titulo);
  const nomeArquivo = slug ? `${slug}.json` : `harmonia-${nomeSeguro}.json`;
  const blob = new Blob([conteudoJson], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return nomeArquivo;
}

export function exportarArquivoTxt({ titulo, tonalidadeEfetiva, textoAcordes }) {
  const cabecalhoTitulo = (titulo || '').trim() || 'Harmonia Numérica';
  const linhas = [
    `${cabecalhoTitulo} — Tonalidade: ${tonalidadeEfetiva || 'C'} maior`,
    '',
    textoAcordes || ''
  ];
  const conteudo = linhas.join('\n');

  const slug = gerarSlugArquivo(titulo);
  const tomSeguro = (tonalidadeEfetiva || 'C').replace('#', 's');
  const nomeArquivo = slug ? `${slug}.txt` : `harmonia-${tomSeguro}.txt`;

  const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return nomeArquivo;
}
