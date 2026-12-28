/**
 * Parser e validador de sequência de graus harmônicos com suporte a:
 * - Espaço como delimitador de fim da nota/acorde
 * - Quebras de linha (\n) preservadas na conversão
 * - Modificadores de qualidade e extensão:
 *   - Apenas número (ex.: 3) => terça maior (E em C maior)
 *   - Com "m" (ex.: 3m) => menor (Em em C maior)
 *   - Com extensão (ex.: 37, 3m7, 17M, 513) => E⁷, Em⁷, C⁷ᴹ, G¹³
 *   - Diminuto (7° / 7dim), meio-diminuto (7ø / 7m7b5), aumentado (5+), inversões (1/3)
 */

export const GRAU_MINIMO = 1;
export const GRAU_MAXIMO = 13;

const EXTENSOES_NUMERICAS_CURTAS = new Set(['2', '4', '5', '6', '7', '9']);
const EXTENSOES_NUMERICAS_DUPLAS = new Set(['11', '13']);

const REGEX_EXTENSAO_VALIDA = /^(7M|7maj|maj7|M7|7|9|11|13|6\/9|6|4|5|2|sus4|sus2|add9|add11|add13|m7M)?(\((b5|#5|b9|#9|9|11|#11|13|b13|add9|,)+\)|b5|#5|b9|#9|#11|b13)*$/;
const REGEX_BAIXO = /^\/(?:(#|b)?(\d+)|([A-G][#b]?))$/;

/**
 * Separa os dígitos iniciais em { grau (1..13), extDigits } respeitando:
 * - 1..9 => grau 1..9
 * - 10..13 => grau 10..13 (quando não for extensão composta)
 * - 37 => grau 3 + extensão 7
 * - 113 / 513 => grau 1/5 + extensão 13
 */
function extrairGrauEExtensaoNumerica(digitos) {
  if (!digitos || !/^\d+$/.test(digitos)) {
    return null;
  }

  if (digitos.length === 1) {
    const grau = Number.parseInt(digitos, 10);
    if (grau < GRAU_MINIMO || grau > 9) return null;
    return { grau, extDigits: '' };
  }

  if (digitos.length === 2) {
    const inteiro = Number.parseInt(digitos, 10);
    if (inteiro >= 10 && inteiro <= 13) {
      return { grau: inteiro, extDigits: '' };
    }
    const grau = Number.parseInt(digitos.charAt(0), 10);
    const ext = digitos.charAt(1);
    if (grau < 1 || grau > 9 || !EXTENSOES_NUMERICAS_CURTAS.has(ext)) {
      return null;
    }
    return { grau, extDigits: ext };
  }

  if (digitos.length === 3) {
    const grau1 = Number.parseInt(digitos.charAt(0), 10);
    const tail2 = digitos.slice(1);
    if (grau1 >= 1 && grau1 <= 9 && EXTENSOES_NUMERICAS_DUPLAS.has(tail2)) {
      return { grau: grau1, extDigits: tail2 };
    }
    const head2 = Number.parseInt(digitos.slice(0, 2), 10);
    const tail1 = digitos.charAt(2);
    if (head2 >= 10 && head2 <= 13 && EXTENSOES_NUMERICAS_CURTAS.has(tail1)) {
      return { grau: head2, extDigits: tail1 };
    }
    return null;
  }

  if (digitos.length === 4) {
    const head2 = Number.parseInt(digitos.slice(0, 2), 10);
    const tail2 = digitos.slice(2);
    if (head2 >= 10 && head2 <= 13 && EXTENSOES_NUMERICAS_DUPLAS.has(tail2)) {
      return { grau: head2, extDigits: tail2 };
    }
    return null;
  }

  return null;
}

/**
 * Divide qualquer token digitado no editor em:
 * - parte do grau (número 1..13 com eventual #/b inicial)
 * - todo texto após o número do grau (para exibição automática em sobrescrito no editor)
 */
export function dividirTokenParaEditor(bruto) {
  if (!bruto) {
    return { ehGrau: false, grauTexto: '', sobrescritoTexto: '' };
  }

  const match = bruto.match(/^(#|b)?(\d+)(.*)$/);
  if (!match) {
    return { ehGrau: false, grauTexto: bruto, sobrescritoTexto: '' };
  }

  const alteracao = match[1] || '';
  const digitos = match[2];
  const resto = match[3] || '';

  if (digitos.charAt(0) === '0') {
    return { ehGrau: false, grauTexto: bruto, sobrescritoTexto: '' };
  }

  const extraido = extrairGrauEExtensaoNumerica(digitos);
  if (extraido) {
    const grauStr = String(extraido.grau);
    return {
      ehGrau: true,
      grauTexto: `${alteracao}${grauStr}`,
      sobrescritoTexto: `${extraido.extDigits}${resto}`
    };
  }

  // Fallback para digitação em andamento (ex.: 38 -> grau 3, sobrescrito 8)
  let qtdDigitosGrau = 1;
  if (digitos.length >= 2) {
    const dois = Number.parseInt(digitos.slice(0, 2), 10);
    if (dois >= 10 && dois <= 13 && digitos !== '111' && digitos !== '113') {
      qtdDigitosGrau = 2;
    }
  }

  return {
    ehGrau: true,
    grauTexto: `${alteracao}${digitos.slice(0, qtdDigitosGrau)}`,
    sobrescritoTexto: `${digitos.slice(qtdDigitosGrau)}${resto}`
  };
}

/**
 * Analisa um token individual (delimitado por espaço ou quebra de linha).
 */
export function analisarToken(bruto) {
  if (typeof bruto !== 'string' || !bruto.trim()) {
    return null;
  }

  const texto = bruto
    .trim()
    .replace(/\u266F/g, '#')
    .replace(/\u266D/g, 'b');

  // Separa eventual baixo invertido (/3, /E, /G#), preservando 6/9 como extensão
  let corpo = texto;
  let baixo = null;
  if (texto.includes('/') && !/6\/9$/.test(texto)) {
    const idxBarra = texto.lastIndexOf('/');
    const parteBaixo = texto.slice(idxBarra);
    const matchBaixo = parteBaixo.match(REGEX_BAIXO);
    if (!matchBaixo) {
      return { bruto: texto, valido: false };
    }
    if (matchBaixo[2]) {
      const grauBaixo = Number.parseInt(matchBaixo[2], 10);
      if (grauBaixo < GRAU_MINIMO || grauBaixo > GRAU_MAXIMO) {
        return { bruto: texto, valido: false };
      }
      baixo = { tipo: 'grau', alteracao: matchBaixo[1] || '', grau: grauBaixo };
    } else if (matchBaixo[3]) {
      baixo = { tipo: 'nota', nota: matchBaixo[3] };
    }
    corpo = texto.slice(0, idxBarra);
  }

  const matchPrincipal = corpo.match(/^(#|b)?(\d+)(.*)$/);
  if (!matchPrincipal) {
    return { bruto: texto, valido: false };
  }

  const alteracaoGrau = matchPrincipal[1] || '';
  const digitos = matchPrincipal[2];
  const resto = matchPrincipal[3] || '';

  const extraido = extrairGrauEExtensaoNumerica(digitos);
  if (!extraido) {
    return { bruto: texto, valido: false };
  }

  const { grau, extDigits } = extraido;

  // Se houver dígitos de extensão já colados ao grau (ex.: 37, 513), não aceita 'm' depois dos números
  if (extDigits && resto.startsWith('m') && !resto.startsWith('maj')) {
    return { bruto: texto, valido: false };
  }

  let qualidade = 'maior';
  let sufixoQualidade = '';
  let restoExtensao = resto;

  if (!extDigits) {
    if (resto.startsWith('maj')) {
      qualidade = 'maior';
      sufixoQualidade = '';
      restoExtensao = resto;
    } else if (resto.startsWith('m')) {
      qualidade = 'menor';
      sufixoQualidade = 'm';
      restoExtensao = resto.slice(1);
    } else if (resto.startsWith('dim')) {
      qualidade = 'diminuto';
      sufixoQualidade = '°';
      restoExtensao = resto.slice(3);
    } else if (resto.startsWith('°')) {
      qualidade = 'diminuto';
      sufixoQualidade = '°';
      restoExtensao = resto.slice(1);
    } else if (resto.startsWith('ø')) {
      qualidade = 'meio-diminuto';
      sufixoQualidade = 'ø';
      restoExtensao = resto.slice(1);
    } else if (resto.startsWith('aug')) {
      qualidade = 'aumentado';
      sufixoQualidade = '+';
      restoExtensao = resto.slice(3);
    } else if (resto.startsWith('+')) {
      qualidade = 'aumentado';
      sufixoQualidade = '+';
      restoExtensao = resto.slice(1);
    }
  }

  const extensaoBruta = `${extDigits}${restoExtensao}`;
  if (extensaoBruta && !REGEX_EXTENSAO_VALIDA.test(extensaoBruta)) {
    return { bruto: texto, valido: false };
  }

  return {
    bruto: texto,
    valido: true,
    alteracaoGrau,
    grau,
    qualidade,
    sufixoQualidade,
    extensao: extensaoBruta,
    baixo
  };
}

/**
 * Analisa o texto completo preservando quebras de linha (\n).
 * Espaços representam o fim de cada nota/acorde dentro da linha.
 */
export function analisarEntradaMultilinha(textoEntrada) {
  if (typeof textoEntrada !== 'string') {
    return {
      linhas: [{ numeroLinha: 1, tokens: [], tokensValidos: [] }],
      tokensPlanos: [],
      tokensValidosPlanos: [],
      invalidos: [],
      valido: true
    };
  }

  const textoNormalizado = textoEntrada.replace(/\r\n/g, '\n');
  const linhasBrutas = textoNormalizado.split('\n');
  const tokensPlanos = [];
  const tokensValidosPlanos = [];
  const invalidos = [];

  const linhas = linhasBrutas.map((conteudoLinha, idxLinha) => {
    const partes = conteudoLinha.trim().split(/\s+/).filter(Boolean);
    const tokens = [];
    const tokensValidos = [];

    partes.forEach((bruto) => {
      const indiceGlobal = tokensPlanos.length;
      const analisado = analisarToken(bruto);
      const tokenComPosicao = {
        ...analisado,
        indiceGlobal,
        numeroLinha: idxLinha + 1
      };
      tokens.push(tokenComPosicao);
      tokensPlanos.push(tokenComPosicao);

      if (tokenComPosicao.valido) {
        tokensValidos.push(tokenComPosicao);
        tokensValidosPlanos.push(tokenComPosicao);
      } else {
        invalidos.push(tokenComPosicao);
      }
    });

    return {
      numeroLinha: idxLinha + 1,
      tokens,
      tokensValidos
    };
  });

  return {
    linhas,
    tokensPlanos,
    tokensValidosPlanos,
    invalidos,
    valido: invalidos.length === 0
  };
}

/**
 * Insere um grau numérico (1..13) como novo acorde (com espaço se necessário).
 */
export function inserirGrauNoTexto(textoAtual, grau) {
  const atual = textoAtual || '';
  if (!atual.trim()) {
    return String(grau);
  }
  const terminaComSeparador = /[\s\n]$/.test(atual);
  return terminaComSeparador ? `${atual}${grau}` : `${atual} ${grau}`;
}

/**
 * Anexa um modificador ou extensão (ex.: m, 7, 7M, °) diretamente ao último token sem espaço.
 */
export function anexarModificadorAoUltimoToken(textoAtual, modificador) {
  const atual = textoAtual || '';
  if (!atual.trim()) {
    return '';
  }
  if (/[\s\n]$/.test(atual)) {
    const semEspacoFinal = atual.replace(/[ \t]+$/, '');
    if (semEspacoFinal.endsWith('\n') || !semEspacoFinal) {
      return atual;
    }
    return `${semEspacoFinal}${modificador}`;
  }
  return `${atual}${modificador}`;
}

/**
 * Insere espaço (fim da nota) ou quebra de linha (\n) no final do texto atual.
 */
export function inserirSeparadorNoTexto(textoAtual, separador) {
  const atual = textoAtual || '';
  if (separador === '\n') {
    return `${atual.replace(/[ \t]+$/, '')}\n`;
  }
  if (!atual || /[\s\n]$/.test(atual)) {
    return atual;
  }
  return `${atual} `;
}

/**
 * Remove o último caractere do texto (ideal para compor 3 -> 3m -> 3m7).
 */
export function apagarUltimoCaractere(textoAtual) {
  if (!textoAtual) return '';
  return textoAtual.slice(0, -1);
}

/**
 * Localiza e manipula um token pelo índice global preservando as quebras de linha.
 */
function obterReferenciasDeTokens(textoAtual) {
  const texto = (textoAtual || '').replace(/\r\n/g, '\n');
  const linhas = texto.split('\n').map((linha) =>
    linha.trim().split(/\s+/).filter(Boolean)
  );
  const mapa = [];
  linhas.forEach((tokensLinha, idxLinha) => {
    tokensLinha.forEach((_, idxNaLinha) => {
      mapa.push({ idxLinha, idxNaLinha });
    });
  });
  return { linhas, mapa };
}

function serializarLinhas(linhas) {
  return linhas.map((l) => l.join(' ')).join('\n');
}

export function removerTokenPorIndice(textoAtual, indiceGlobal) {
  const { linhas, mapa } = obterReferenciasDeTokens(textoAtual);
  const ref = mapa[indiceGlobal];
  if (!ref) return textoAtual;
  linhas[ref.idxLinha].splice(ref.idxNaLinha, 1);
  return serializarLinhas(linhas);
}

export function substituirTokenPorIndice(textoAtual, indiceGlobal, novoToken) {
  const { linhas, mapa } = obterReferenciasDeTokens(textoAtual);
  const ref = mapa[indiceGlobal];
  if (!ref) return textoAtual;
  linhas[ref.idxLinha][ref.idxNaLinha] = String(novoToken);
  return serializarLinhas(linhas);
}

export function moverToken(textoAtual, indiceGlobal, direcao) {
  const { linhas, mapa } = obterReferenciasDeTokens(textoAtual);
  const destinoGlobal = indiceGlobal + direcao;
  const refOrigem = mapa[indiceGlobal];
  const refDestino = mapa[destinoGlobal];
  if (!refOrigem || !refDestino) return textoAtual;

  const temp = linhas[refOrigem.idxLinha][refOrigem.idxNaLinha];
  linhas[refOrigem.idxLinha][refOrigem.idxNaLinha] =
    linhas[refDestino.idxLinha][refDestino.idxNaLinha];
  linhas[refDestino.idxLinha][refDestino.idxNaLinha] = temp;
  return serializarLinhas(linhas);
}

export function moverTokenParaPosicao(textoAtual, origemGlobal, destinoGlobal) {
  if (origemGlobal === destinoGlobal) return textoAtual;
  if (Math.abs(destinoGlobal - origemGlobal) === 1) {
    return moverToken(textoAtual, origemGlobal, destinoGlobal - origemGlobal);
  }
  const { linhas, mapa } = obterReferenciasDeTokens(textoAtual);
  const refOrigem = mapa[origemGlobal];
  const refDestino = mapa[destinoGlobal];
  if (!refOrigem || !refDestino) return textoAtual;

  const [token] = linhas[refOrigem.idxLinha].splice(refOrigem.idxNaLinha, 1);
  let idxInserir = refDestino.idxNaLinha;
  if (refOrigem.idxLinha !== refDestino.idxLinha && origemGlobal < destinoGlobal) {
    idxInserir += 1;
  }
  linhas[refDestino.idxLinha].splice(idxInserir, 0, token);
  return serializarLinhas(linhas);
}

