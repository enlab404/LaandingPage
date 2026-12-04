import { create } from 'zustand';
import { produce } from 'immer';
import { novaSecao, novoBloco } from './sectionPresets.js';

const MAX_HISTORICO = 100;

function acharBloco(secoes, blocoId) {
  for (const secao of secoes) {
    for (const coluna of secao.colunas) {
      const bloco = coluna.blocos.find((b) => b.id === blocoId);
      if (bloco) return { secao, coluna, bloco };
    }
  }
  return {};
}

export const useEditorStore = create((set, get) => ({
  secoes: [],
  selecaoId: null,
  dispositivo: 'desktop',
  passado: [],
  futuro: [],
  sujo: false,

  carregar(rascunho) {
    set({ secoes: rascunho?.secoes || [], passado: [], futuro: [], selecaoId: null, sujo: false });
  },

  _commit(fn) {
    set(produce((state) => {
      state.passado.push(JSON.stringify(state.secoes));
      if (state.passado.length > MAX_HISTORICO) state.passado.shift();
      state.futuro = [];
      fn(state);
      state.sujo = true;
    }));
  },

  selecionar(id) { set({ selecaoId: id }); },
  setDispositivo(d) { set({ dispositivo: d }); },

  adicionarSecao(tipo, posicao) {
    const secao = novaSecao(tipo);
    get()._commit((s) => {
      if (posicao == null) s.secoes.push(secao); else s.secoes.splice(posicao, 0, secao);
    });
    set({ selecaoId: secao.id });
  },

  removerSecao(secaoId) {
    get()._commit((s) => { s.secoes = s.secoes.filter((sec) => sec.id !== secaoId); });
  },

  reordenarSecoes(deId, paraId) {
    get()._commit((s) => {
      const de = s.secoes.findIndex((x) => x.id === deId);
      const para = s.secoes.findIndex((x) => x.id === paraId);
      if (de === -1 || para === -1) return;
      const [mov] = s.secoes.splice(de, 1);
      s.secoes.splice(para, 0, mov);
    });
  },

  atualizarSecao(secaoId, alteracoes) {
    get()._commit((s) => {
      const secao = s.secoes.find((x) => x.id === secaoId);
      if (secao) Object.assign(secao, alteracoes);
    });
  },

  adicionarBloco(secaoId, colunaIndex, tipo) {
    const bloco = novoBloco(tipo);
    get()._commit((s) => {
      const secao = s.secoes.find((x) => x.id === secaoId);
      secao?.colunas[colunaIndex]?.blocos.push(bloco);
    });
    set({ selecaoId: bloco.id });
  },

  atualizarBloco(blocoId, alteracoes) {
    get()._commit((s) => {
      const { bloco } = acharBloco(s.secoes, blocoId);
      if (bloco) Object.assign(bloco, alteracoes);
    });
  },

  removerBloco(blocoId) {
    get()._commit((s) => {
      for (const secao of s.secoes) for (const coluna of secao.colunas) coluna.blocos = coluna.blocos.filter((b) => b.id !== blocoId);
    });
    set({ selecaoId: null });
  },

  moverBloco(blocoId, direcao) {
    get()._commit((s) => {
      for (const secao of s.secoes) for (const coluna of secao.colunas) {
        const i = coluna.blocos.findIndex((b) => b.id === blocoId);
        if (i === -1) continue;
        const j = i + direcao;
        if (j < 0 || j >= coluna.blocos.length) return;
        [coluna.blocos[i], coluna.blocos[j]] = [coluna.blocos[j], coluna.blocos[i]];
      }
    });
  },

  desfazer() {
    set(produce((state) => {
      const anterior = state.passado.pop();
      if (!anterior) return;
      state.futuro.push(JSON.stringify(state.secoes));
      state.secoes = JSON.parse(anterior);
      state.sujo = true;
    }));
  },
  refazer() {
    set(produce((state) => {
      const proximo = state.futuro.pop();
      if (!proximo) return;
      state.passado.push(JSON.stringify(state.secoes));
      state.secoes = JSON.parse(proximo);
      state.sujo = true;
    }));
  },

  marcarSalvo() { set({ sujo: false }); },
  rascunhoAtual: () => ({ secoes: get().secoes }),
}));
