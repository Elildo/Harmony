/**
 * Ponto de entrada da aplicação Harmonia Numérica.
 * JavaScript puro (ES6+), offline-first.
 */

import { carregarEstadoSalvo } from './storage.js';
import { iniciarInterface } from './ui.js';

async function limparCacheDesatualizadoERecarregar() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // Ignora caso storage/caches sejam bloqueados
  }
  window.location.reload();
}

function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.location.protocol.startsWith('http')) {
    return;
  }
  navigator.serviceWorker.register('/sw.js').then((reg) => {
    reg.update().catch(() => {});
  }).catch(() => {});
}

function inicializar() {
  const editorEl = document.getElementById('input-graus');
  const domAtualizado = Boolean(
    document.getElementById('barra-modificadores') &&
    document.getElementById('btn-exportar-txt') &&
    document.getElementById('btn-salvar-progresso') &&
    document.getElementById('nav-paginas-dock') &&
    document.getElementById('page-identificador') &&
    document.getElementById('page-partitura') &&
    document.getElementById('barra-modificadores-notas') &&
    document.getElementById('btn-tocar-sequencia') &&
    document.getElementById('seletor-tema') &&
    document.getElementById('inspetor-tempo-botoes') &&
    document.getElementById('btn-ritornelo-sequencia') &&
    document.getElementById('btn-loop-sequencia') &&
    document.getElementById('btn-inspetor-metronomo') &&
    document.getElementById('inspetor-acidente-botoes') &&
    document.getElementById('switch-modo-entrada') &&
    document.getElementById('painel-editor-dedilhado') &&
    document.querySelector('.deg-legend') &&
    editorEl &&
    editorEl.classList.contains('degree-rich-editor')
  );
  if (!domAtualizado && !window.sessionStorage.getItem('harmonia_sw_reload')) {
    try {
      window.sessionStorage.setItem('harmonia_sw_reload', '1');
    } catch {
      // Ignora erro de sessionStorage
    }
    limparCacheDesatualizadoERecarregar();
    return;
  }

  registrarServiceWorker();
  const estadoInicial = carregarEstadoSalvo();
  iniciarInterface(estadoInicial);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', inicializar);
} else {
  inicializar();
}
