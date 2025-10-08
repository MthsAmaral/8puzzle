import React, { useState, useEffect } from 'react';

import './App.css';

/* ============================================================
   Constantes de estado padrão
   ------------------------------------------------------------
   ESTADO_INICIAL_BASE  → configuração canônica para embaralhar
   ESTADO_OBJETIVO_PADRAO → objetivo clássico (1..8, vazio)
   ============================================================ */
const ESTADO_INICIAL_BASE = [1, 2, 3, 4, 5, 6, 7, 8, null];

const ESTADO_OBJETIVO_PADRAO = [1, 2, 3, 4, 5, 6, 7, 8, null];

/* ============================================================
   Fisher–Yates: embaralha um array in-place de forma uniforme
   ============================================================ */
const embaralharFisherYates = (array) => {
  const copia = [...array];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
};

/* ============================================================
   verificaSolucionavel: checa paridade de inversões (8-puzzle)
   Para 3x3, número de inversões deve ser par.
   ============================================================ */
const verificaSolucionavel = (blocos) => {
  let inversoes = 0;
  const arr = blocos.filter((v) => v !== null);
  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] > arr[j]) inversoes++;
    }
  }
  return inversoes % 2 === 0;
};

/* ============================================================
   Componente Tabuleiro:
   - Renderiza os 9 blocos (3x3)
   - Permite mover peça adjacente ao vazio, se habilitado
   ============================================================ */
const Tabuleiro = ({ blocos, setBlocos, habilitarMovimento }) => {
  // aoClicarPeca: tenta mover a peça clicada para a posição do vazio
  const aoClicarPeca = (indice) => {
    const indiceVazio = blocos.indexOf(null);

    // Impedir wrap horizontal (ex.: 2↔3)
    const mesmaLinha = Math.floor(indice / 3) === Math.floor(indiceVazio / 3);
    const adjHorizontal =
      (indice === indiceVazio - 1 || indice === indiceVazio + 1) && mesmaLinha;
    const adjVertical = indice === indiceVazio - 3 || indice === indiceVazio + 3;

    if ((adjHorizontal || adjVertical) && habilitarMovimento) {
      const novos = [...blocos];
      novos[indiceVazio] = novos[indice];
      novos[indice] = null;
      setBlocos(novos);
    }
  };

  return (
    <div className="puzzle-container">
      {blocos.map((valor, i) => (
        <div
          key={i}
          className={`tile ${valor === null ? 'empty' : ''}`}
          onClick={() => aoClicarPeca(i)}
        >
          {valor}
        </div>
      ))}
    </div>
  );
};

/* ============================================================
   MOVIMENTOS possíveis (dx, dy) relativos ao vazio
   ============================================================ */
const MOVIMENTOS = [
  { dx: 1, dy: 0 },  // Baixo
  { dx: -1, dy: 0 }, // Cima
  { dx: 0, dy: 1 },  // Direita
  { dx: 0, dy: -1 }, // Esquerda
];

/* ============================================================
   trocarPosicoes: retorna novo array com duas posições trocadas
   ============================================================ */
const trocarPosicoes = (blocos, i, j) => {
  const copia = [...blocos];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
};

/* ============================================================
   heuristicaManhattan:
   Soma das distâncias Manhattan de cada peça até sua posição
   final (ignora o vazio).
   ============================================================ */
const heuristicaManhattan = (estadoAtual, estadoFinal) => {
  let soma = 0;
  for (let i = 0; i < estadoAtual.length; i++) {
    const bloco = estadoAtual[i];
    if (bloco !== null) {
      const destino = estadoFinal.indexOf(bloco);
      const ax = i % 3;
      const ay = Math.floor(i / 3);
      const bx = destino % 3;
      const by = Math.floor(destino / 3);
      soma += Math.abs(ax - bx) + Math.abs(ay - by);
    }
  }
  return soma;
};

/* ============================================================
   pecasForaDoLugar:
   Conta quantas peças estão fora da posição final (ignora o vazio)
   ============================================================ */
const pecasForaDoLugar = (estadoAtual, estadoFinal) => {
  let cont = 0;
  for (let i = 0; i < estadoAtual.length; i++) {
    const bloco = estadoAtual[i];
    if (bloco !== null && bloco !== estadoFinal[i]) {
      cont++;
    }
  }
  return cont;
};

/* ============================================================
   gerarVizinhos:
   - Retorna todos os estados obtidos movendo o vazio (null)
   - Útil para expansão nos algoritmos de busca
   ============================================================ */
const gerarVizinhos = (estado) => {
  const saidas = [];
  const zero = estado.indexOf(null);
  const rz = Math.floor(zero / 3);
  const cz = zero % 3;
  const candidatos = [
    [rz - 1, cz],
    [rz + 1, cz],
    [rz, cz - 1],
    [rz, cz + 1],
  ];
  for (const [r, c] of candidatos) {
    if (r >= 0 && r < 3 && c >= 0 && c < 3) {
      const idx = r * 3 + c;
      saidas.push(trocarPosicoes(estado, zero, idx));
    }
  }
  return saidas;
};

/* ============================================================
   avaliarHeuristicaPorNivel:
   - nível 1: h = Manhattan do próprio estado
   - nível 2: h = menor Manhattan entre os vizinhos (look-ahead)
   ============================================================ */
const avaliarHeuristicaPorNivel = (estado, objetivo, nivel, tipoHeuristica) => {
  const h1 =
    tipoHeuristica === 'manhattan' ? heuristicaManhattan(estado, objetivo) : pecasForaDoLugar(estado, objetivo);

  if (nivel === 1) return h1;

  // nível 2: melhor h entre sucessores + custo do passo
  let melhor = Infinity;
  for (const viz of gerarVizinhos(estado)) {
    const h = 1 + heuristicaManhattan(viz, objetivo);
    if (h < melhor) melhor = h;
  }

  // pathmax: mantém a monotonicidade (consistência) aproximada
  return Math.max(h1, melhor);
};


// Função auxiliar para criar uma chave única preservando null
const gerarChave = (estado) => estado.map(v => (v === null ? 'N' : String(v))).join(',');

// Função auxiliar para decodificar uma chave de volta em array (N -> null)
const decodificarChave = (chave) => chave.split(',').map(tok => (tok === 'N' ? null : Number(tok)));

// Fila de prioridade (min-heap) com desempate: prefere maior g
class FilaPrioridade {
  constructor(funcaoF, funcaoG) {
    this.dados = [];
    this.funcaoF = funcaoF;
    this.funcaoG = funcaoG;
  }

  comparar(i, j) {
    const fi = this.funcaoF(this.dados[i]);
    const fj = this.funcaoF(this.dados[j]);
    if (fi !== fj) return fi < fj;
    const gi = this.funcaoG(this.dados[i]);
    const gj = this.funcaoG(this.dados[j]);
    return gi > gj;
  }

  trocar(i, j) {
    const temp = this.dados[i];
    this.dados[i] = this.dados[j];
    this.dados[j] = temp;
  }

  inserir(elemento) {
    this.dados.push(elemento);
    let i = this.dados.length - 1;
    let pai = Math.floor((i - 1) / 2);
    let deveSubir = true;
    while (deveSubir) {
      if (i <= 0) {
        deveSubir = false;
      } else if (!this.comparar(i, pai)) {
        deveSubir = false;
      } else {
        this.trocar(i, pai);
        i = pai;
        pai = Math.floor((i - 1) / 2);
      }
    }
  }

  remover() {
    const n = this.dados.length;
    if (n === 0) return null;

    this.trocar(0, n - 1);
    const elemento = this.dados.pop();

    let i = 0;
    let trocou = true;

    while (trocou) {
      let menor = i;
      const esq = 2 * i + 1;
      const dir = esq + 1;

      if (esq < this.dados.length && this.comparar(esq, menor)) menor = esq;
      if (dir < this.dados.length && this.comparar(dir, menor)) menor = dir;

      if (menor === i) {
        trocou = false;
      } else {
        this.trocar(i, menor);
        i = menor;
      }
    }

    return elemento;
  }

  tamanho() {
    return this.dados.length;
  }
}

/* ============================================================
   buscarAEstrela (A*):
   - f(n) = g(n) + h(n)
   - g = custo do caminho (passos)
   - h = avaliarHeuristicaPorNivel (nível 1 ou 2)
   Retorna: { caminho, qtdeNosVisitados }
   ============================================================ */
const buscarAEstrela = (estadoInicial, estadoObjetivo, nivel, tipoHeuristica) => {
  // Normaliza entradas
  const normalizar = (arr) => arr.map(v => (v === 0 ? null : v));
  estadoInicial = normalizar(estadoInicial);
  estadoObjetivo = normalizar(estadoObjetivo);

  const chaveInicial = gerarChave(estadoInicial);
  const chaveFinal = gerarChave(estadoObjetivo);

  const pontuacaoG = new Map([[chaveInicial, 0]]);
  const veioDe = new Map();

  const mapaAbertos = new Map();
  const hInicial = avaliarHeuristicaPorNivel(estadoInicial, estadoObjetivo, nivel, tipoHeuristica);
  mapaAbertos.set(chaveInicial, { chave: chaveInicial, estado: estadoInicial, g: 0, h: hInicial, f: hInicial });

  const fila = new FilaPrioridade((n) => n.f, (n) => n.g);
  fila.inserir(mapaAbertos.get(chaveInicial));

  const fechados = new Set();
  let nosVisitados = 0;

  let encontrou = false;
  let noAtual = null;
  let executando = true;

  while (fila.tamanho() > 0 && executando && !encontrou) {
    let elemento = fila.remover();

    // Pula elementos desatualizados
    let valido = false;
    while (!valido && elemento !== null) {
      const aindaExiste = mapaAbertos.has(elemento.chave) && mapaAbertos.get(elemento.chave) === elemento;
      if (aindaExiste) {
        valido = true;
      } else {
        elemento = fila.remover();
      }
    }

    // Caso a fila esteja vazia
    if (elemento === null) {
      executando = false;
    } else {
      nosVisitados++;
      mapaAbertos.delete(elemento.chave);

      if (elemento.chave === chaveFinal) {
        encontrou = true;
        noAtual = elemento;
      } else {
        fechados.add(elemento.chave);
        const vizinhos = gerarVizinhos(elemento.estado);
        let i = 0;

        while (i < vizinhos.length) {
          const viz = vizinhos[i];
          const chaveVizinho = gerarChave(viz);

          const jaFechado = fechados.has(chaveVizinho);
          if (!jaFechado) {
            const novoG = elemento.g + 1;
            const antigoG = pontuacaoG.has(chaveVizinho) ? pontuacaoG.get(chaveVizinho) : Infinity;

            if (novoG < antigoG) {
              pontuacaoG.set(chaveVizinho, novoG);
              veioDe.set(chaveVizinho, elemento.chave);

              const h = avaliarHeuristicaPorNivel(viz, estadoObjetivo, nivel, tipoHeuristica);
              const f = novoG + h;

              const registroAntigo = mapaAbertos.get(chaveVizinho);
              const precisaAtualizar =
                !registroAntigo || f < registroAntigo.f || (f === registroAntigo.f && novoG > registroAntigo.g);

              if (precisaAtualizar) {
                const registro = { chave: chaveVizinho, estado: viz, g: novoG, h, f };
                mapaAbertos.set(chaveVizinho, registro);
                fila.inserir(registro);
              }
            }
          }
          i++;
        }
      }
    }
  }
  if (encontrou && noAtual !== null) {
    // Reconstrói caminho
    const chavesCaminho = [];
    let chave = noAtual.chave;
    let continuar = true;

    while (continuar) {
      chavesCaminho.push(chave);
      const anterior = veioDe.get(chave);
      if (anterior) {
        chave = anterior;
      } else {
        continuar = false;
      }
    }

    const caminho = chavesCaminho.reverse().slice(1).map(decodificarChave);
    return { caminho, qtdeNosVisitados: nosVisitados };
  }

  return { caminho: [], qtdeNosVisitados: nosVisitados };
};

/* ============================================================
   buscarBestFirst (Greedy Best-First):
   - Seleciona por menor h(n) (ignora g)
   Retorna: { caminho, qtdeNosVisitados }
   ============================================================ */
const buscarBestFirst = (estadoInicial, estadoObjetivo, nivel, tipoHeuristica) => {
  // Cada item: [estado, idxVazio, caminhoAteAqui[]]
  const abertos = [[estadoInicial, estadoInicial.indexOf(null), []]];
  const visitados = new Set();
  let nosVisitados = 0;

  while (abertos.length > 0) {
    // Ordena por h(n)
    abertos.sort(
      (a, b) =>
        avaliarHeuristicaPorNivel(a[0], estadoObjetivo, nivel, tipoHeuristica) -
        avaliarHeuristicaPorNivel(b[0], estadoObjetivo, nivel, tipoHeuristica)
    );

    const [atual, idxVazio, caminho] = abertos.shift();
    nosVisitados++;

    if (JSON.stringify(atual) === JSON.stringify(estadoObjetivo)) {
      return { caminho, qtdeNosVisitados: nosVisitados };
    }

    for (const { dx, dy } of MOVIMENTOS) {
      const novaPos = idxVazio + dx * 3 + dy;
      if (novaPos >= 0 && novaPos < 9) {
        const mesmaLinha = Math.floor(idxVazio / 3) === Math.floor(novaPos / 3);
        const pode =
          (Math.abs(idxVazio - novaPos) === 1 && mesmaLinha) ||
          Math.abs(idxVazio - novaPos) === 3;

        if (pode) {
          const proximo = trocarPosicoes(atual, idxVazio, novaPos);
          const chave = JSON.stringify(proximo);
          if (!visitados.has(chave)) {
            visitados.add(chave);
            abertos.push([proximo, novaPos, [...caminho, proximo]]);
          }
        }
      }
    }
  }
  return { caminho: [], qtdeNosVisitados: nosVisitados };
};

/* ============================================================
   ListaCaminho:
   - Renderiza a sequência de estados (mini-tabuleiros) da solução
   ============================================================ */
const ListaCaminho = ({ estados }) => (
  <div className="caminho-container">
    {estados.map((estado, i) => (
      <div key={i} className="puzzle-state">
        <Tabuleiro blocos={estado} setBlocos={() => { }} habilitarMovimento={false} />
      </div>
    ))}
  </div>
);

/* ============================================================
   AppPuzzle8:
   - Estado, UI e integração com as buscas
   - Nível de heurística (1 ou 2)
   - Embaralhamento válido por movimentos do vazio
   ============================================================ */
const AppPuzzle8 = () => {
  // estadoAtual: configuração corrente do tabuleiro à esquerda
  const [estadoAtual, setEstadoAtual] = useState(() => {
    let e = embaralharFisherYates(ESTADO_INICIAL_BASE);
    while (!verificaSolucionavel(e)) e = embaralharFisherYates(ESTADO_INICIAL_BASE);
    return e;
  });

  useEffect(() => {
    setValorManhattan(-1);
    setQtdForaDoLugar(-1);
  }, [estadoAtual]);

  // estadoObjetivo: configuração do tabuleiro à direita (alvo)
  const [estadoObjetivo, setEstadoObjetivo] = useState(ESTADO_OBJETIVO_PADRAO);

  // nível da heurística (1 = estado, 2 = olhar 1 passo)
  const [nivelHeuristica, setNivelHeuristica] = useState(1);

  // caminhoSolucao: sequência de estados; indicePasso controla avanço
  const [caminhoSolucao, setCaminhoSolucao] = useState([]);
  const [indicePasso, setIndicePasso] = useState(0);
  const [emExecucao, setEmExecucao] = useState(false);

  // métricas e informações auxiliares
  const [tipoHeuristica, setTipoHeuristica] = useState('manhattan');
  const [qtdForaDoLugar, setQtdForaDoLugar] = useState(-1);
  const [valorManhattan, setValorManhattan] = useState(-1);

  const [tempoMs, setTempoMs] = useState(0);
  const [totalVisitados, setTotalVisitados] = useState(0);

  // estaResolvido: compara estado atual e objetivo
  const estaResolvido = () =>
    JSON.stringify(estadoAtual) === JSON.stringify(estadoObjetivo);

  // definirPuzzleInvertido: atalho para um estado inicial específico
  const definirPuzzleInvertido = () => {
    setEstadoAtual([8, 7, 6, 5, 4, 3, 2, 1, null]);
  };

  /* ------------------------------------------------------------
     embaralharValido:
     - Executa N movimentações aleatórias válidas do vazio
     - Mantém paridade, garantindo estado solucionável
     ------------------------------------------------------------ */
  const embaralharValido = (passos = 300) => {
    let novo = [...estadoAtual];
    for (let i = 0; i < passos; i++) {
      const idxZero = novo.indexOf(null);
      const viz = [];

      const candidatos = [idxZero - 3, idxZero + 3, idxZero - 1, idxZero + 1];
      for (const m of candidatos) {
        const mesmaLinha = Math.floor(m / 3) === Math.floor(idxZero / 3);
        const validoHorizontal = Math.abs(m - idxZero) === 1 && mesmaLinha;
        const validoVertical = Math.abs(m - idxZero) === 3;
        if (m >= 0 && m < 9 && (validoHorizontal || validoVertical)) viz.push(m);
      }

      const escolha = viz[Math.floor(Math.random() * viz.length)];
      novo = trocarPosicoes(novo, idxZero, escolha);
    }
    setEstadoAtual(novo);
  };

  // resolverAEstrela: executa A* e atualiza métricas/estado
  const resolverAEstrela = () => {
    const inicio = performance.now();
    const { caminho, qtdeNosVisitados } = buscarAEstrela(
      estadoAtual,
      estadoObjetivo,
      nivelHeuristica,
      tipoHeuristica
    );
    const fim = performance.now();

    setTempoMs(fim - inicio);
    setCaminhoSolucao(caminho);
    setTotalVisitados(qtdeNosVisitados);
    setIndicePasso(0);
    setEmExecucao(true);
  };

  // resolverBestFirst: executa Greedy Best-First
  const resolverBestFirst = () => {
    const inicio = performance.now();
    const { caminho, qtdeNosVisitados } = buscarBestFirst(
      estadoAtual,
      estadoObjetivo,
      nivelHeuristica,
      tipoHeuristica
    );
    const fim = performance.now();

    setTempoMs(fim - inicio);
    setCaminhoSolucao(caminho);
    setTotalVisitados(qtdeNosVisitados);
    setIndicePasso(0);
    setEmExecucao(true);
  };

  // avancarPasso: aplica próximo estado do caminho encontrado
  const avancarPasso = () => {
    if (indicePasso < caminhoSolucao.length) {
      setEstadoAtual(caminhoSolucao[indicePasso]);
      setIndicePasso(indicePasso + 1);
    }
    if (indicePasso === caminhoSolucao.length - 1) setEmExecucao(false);
  };

  // calcularManhattanAtual: mostra h(estadoAtual) para o objetivo
  const calcularManhattanAtual = () => {
    setValorManhattan(heuristicaManhattan(estadoAtual, estadoObjetivo));
  };

  // calcularPecasFora: mostra quantas peças estão fora do lugar
  const calcularPecasFora = () => {
    setQtdForaDoLugar(pecasForaDoLugar(estadoAtual, estadoObjetivo));
  };


  return (
    <div className="App">
      <h1>Puzzle 8</h1>

      <div className="puzzles-container">
        <div>
          <h2>Estado Inicial</h2>
          <Tabuleiro
            blocos={estadoAtual}
            setBlocos={setEstadoAtual}
            habilitarMovimento={true}
          />
        </div>

        <div>
          <h2>Estado Final</h2>
          <Tabuleiro
            blocos={estadoObjetivo}
            setBlocos={setEstadoObjetivo}
            habilitarMovimento={true}
          />
        </div>
      </div>

      <button onClick={avancarPasso} disabled={!emExecucao || indicePasso >= caminhoSolucao.length}>
        Próximo Passo
      </button>

      {/* Nível da heurística */}
      <div
        className="div-botoes"
        style={{ gap: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <label>Nível da heurística:&nbsp;</label>
        <select
          value={nivelHeuristica}
          onChange={(e) => setNivelHeuristica(parseInt(e.target.value, 10))}
        >
          <option value={1}>1º nível (h do estado atual)</option>
          <option value={2}>2º nível (mín. h dos sucessores)</option>
        </select>
      </div>

      {/* Botões de busca */}
      <div className="div-botoes">
        <button onClick={resolverAEstrela} disabled={estaResolvido()}>
          Resolver com A*
        </button>
        <button onClick={resolverBestFirst} disabled={estaResolvido()}>
          Resolver Best-First
        </button>
      </div>

      {/* Heurísticas */}
      <div
        className="div-botoes"
        style={{ gap: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <label>Tipo de heurística:&nbsp;</label>
        <select
          value={tipoHeuristica}
          onChange={(e) => setTipoHeuristica(e.target.value)}
        >
          <option value="manhattan">Distância Manhattan</option>
          <option value="fora">Peças fora do lugar</option>
        </select>
      </div>

      {/* Utilidades */}
      <div className="div-botoes">
        <button onClick={calcularManhattanAtual} disabled={tipoHeuristica !== 'manhattan'}>Calcular Manhattan</button>
        <button onClick={calcularPecasFora} disabled={tipoHeuristica === 'manhattan'}>Calcular Fora do Lugar</button>
      </div>

      <div className="div-botoes">
        <button onClick={definirPuzzleInvertido}>Puzzle Invertido</button>
        <button onClick={() => embaralharValido(300)}>Embaralhar</button>
      </div>


      {valorManhattan >= 0 && (
        <div className="mensagem">Distância de Manhattan: {valorManhattan}</div>
      )}

      {qtdForaDoLugar >= 0 && (
        <div className="mensagem">Peças fora do lugar: {qtdForaDoLugar}</div>
      )}

      {tempoMs >= 0 && (
        <div className="mensagem">
          Tempo gasto na resolução: {tempoMs.toFixed(2)} ms
          {totalVisitados > 0 && (
            <div className="mensagem">Nós visitados: {totalVisitados}</div>
          )}
        </div>
      )}

      {estaResolvido() && <div className="mensagem">Você atingiu o estado final!</div>}

      {caminhoSolucao.length > 0 && (
        <div className="caminho">
          <h2>Caminho para solução: {caminhoSolucao.length} Movimentos</h2>
          <ListaCaminho estados={caminhoSolucao} />
        </div>
      )}
    </div>
  );
};

export default AppPuzzle8;
