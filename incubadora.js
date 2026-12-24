// GERADO a partir das abas do painel Money Generator (maquina/tracker_abas.js e .css): a Incubadora inteira, só leitura.
window.Incubadora = (() => {
const $ = id => document.getElementById(id);
let _rastreio = null, _lido = 0, _buscando = false;
const load = (chave, padrao) => _rastreio || padrao;
const fmtBRL = v => 'R$ ' + Math.abs(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const _alEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// TRADING (28/10/2026) — chave 'trading_estrategias', escrita toda noite pelo rastreio (backtest/incubadora.py):
// { atualizado, dados_ate, inicio, banca_inicial, estrategias: [{ id, nome, origem, descricao, alavancagem, banca,
//   lucro_total, lucro_hoje, lucro_mes, ops, acerto, pts_op, backtest_ultimo_ano: {ops, pts_op, acerto},
//   curva: [[dia, banca]], ultimas: [{dia, lado, entrada, saida, motivo, pts, contratos, rs}] }] }. Só leitura.
//   29/10/2026: regua {cdi_aa, cdi_data, spread_aa, minimo_aa, min_dias, min_ops} e, por estratégia, inicio, quebrou,
//   dias, rent_aa (null antes de 1 mês e 30 ops) e pronta (selo "Pronta": rentabilidade >= CDI + 10% a.a.).
//   29/10/2026 (histórico congelado): pronta_desde, queda_max, banca_min, pior_seq, payoff, fator_lucro, ops_mes,
//   curva: [[dia, banca, banca_da_regua]] (todo pregão), meses: [[AAAA-MM, rs, ops]], operacoes (todas), avisos.
// ──────────────────────────────────
// 31/10/2026 (Incubadora estilo AlgoMaker; Desenho no projeto Trading): por estratégia aviso, ativo, grupo, n_pregoes,
//   esperado {ops, ops_mes, acerto, pts_op, rs_op, queda_max, banca_min, pior_seq, payoff, fator_lucro} (backtest do ano
//   antes da incubadora), faixa [[n, p5, p25, p50, p75, p95]] e percentil; no topo grupos {nome: {inicio, n_pregoes, ids,
//   faixa, percentil}} e eventos [{data, tipo, id, grupo, motivo}]. A aba é um painel com 7 sub-abas + a ficha da estratégia.
let _trCharts = [];
const TR_ABAS = [['visao', 'Visão geral'], ['estrategias', 'Estratégias'], ['aderencia', 'Aderência'], ['ativos', 'Ativos'],
                 ['trades', 'Trades'], ['geometria', 'Geometria'], ['linha', 'Linha do tempo']];
const _TR_PADRAO = { grupo: 'Tudo', aba: 'visao', busca: '', ordem: 'banca', dir: -1, filtro: {} };
const _trUI = (() => { try { return { ..._TR_PADRAO, ...JSON.parse(localStorage.getItem('tr_ui') || '{}') }; } catch { return { ..._TR_PADRAO }; } })();
let _trFichaId = null;
function _trSalvar() { try { localStorage.setItem('tr_ui', JSON.stringify(_trUI)); } catch {} }
function _trSet(k, v) { _trUI[k] = v; _trFichaId = null; _trSalvar(); renderTrading(); }
function _trAbrir(id) { _trFichaId = id; renderTrading(); const p = $('page-trading'); if (p) p.scrollIntoView({ block: 'start' }); }
const _tr = {
  fmt: d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? d.slice(8, 10) + '/' + d.slice(5, 7) : '',
  rs: v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtBRL(Math.abs(v || 0)),
  brl: v => (v < 0 ? '−' : '') + fmtBRL(Math.abs(v || 0)),
  cl: v => v > 0 ? 'tr-pos' : v < 0 ? 'tr-neg' : '',
  pc: v => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v * 100).toFixed(1).replace('.', ',') + '%',
  num: (v, n = 2) => v == null ? '—' : Number(v).toFixed(n).replace('.', ','),
  pct: v => v == null ? '—' : Math.round(v * 100) + '%',
  cor: n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(),
  soma: a => a.reduce((s, v) => s + (v || 0), 0),
};
const _trMot = m => ({ horario: 'horário' })[m] || m || '';  // motivo da saída como vem do rastreio
// checagem de entrada na carteira (Mandato R33): a "Pronta" fora da carteira melhora ou piora a % de janelas de 12 meses no prejuízo da soma?
const _trEntSelo = { melhora: ['Melhora a carteira', ''], piora: ['Piora a carteira', 'piora'], neutra: ['Neutra na carteira', 'neutra'], primeira: ['Primeira da carteira', 'neutra'] };
const _trEntTxt = en => {
  if (!en) return '';
  if (en.selo === 'sem_base') return `Checagem de entrada: poucos dados em comum (${en.depois.janelas} janelas de 12 meses, mínimo 12) pra dizer se melhora a carteira.`;
  const a = en.antes, d = en.depois, p = v => _tr.pct(v);
  const neg = a ? `${p(a.neg)} → <b>${p(d.neg)}</b>` : `<b>${p(d.neg)}</b> (carteira ainda vazia)`;
  const qd = a ? `${_tr.rs(a.queda_max)} → ${_tr.rs(d.queda_max)}` : _tr.rs(d.queda_max);
  return `Checagem de entrada (backtest desde ${_tr.fmt(en.desde)}, ${d.janelas} janelas de 12 meses): janelas no prejuízo ${neg} · queda máxima ${qd}`
    + (en.corr_soma == null ? '' : ` · correlação com a carteira ${_tr.num(en.corr_soma)} (${en.dias_juntas} dias juntas)`)
    + `. Backtest escolhido no mesmo histórico: tende a ser otimista.`;
};
const _trSelo = e => (e.quebrou ? '<span class="tr-selo zerou">Zerou</span>' : e.pronta ? '<span class="tr-selo">Pronta</span>' : '')
  + (e.alocada ? '<span class="tr-selo carteira">Na carteira</span>' : '')
  + (e.entrada && _trEntSelo[e.entrada.selo] ? `<span class="tr-selo ${_trEntSelo[e.entrada.selo][1]}" title="${_alEsc(_trEntTxt(e.entrada).replace(/<[^>]+>/g, ''))}">${_trEntSelo[e.entrada.selo][0]}</span>` : '')
  + (e.aviso ? `<span class="tr-selo regua" title="${_alEsc(e.aviso)}">Régua antiga</span>` : '');
// percentil na faixa do esperado: amarelo abaixo do p25, vermelho abaixo do p5
const _trPc = p => p == null ? '<span class="tr-pc">—</span>'
  : `<span class="tr-pc${p < 0.05 ? ' verm' : p < 0.25 ? ' amar' : ''}">p${Math.round(p * 100)}</span>`;
const _trLeitura = p => { if (p == null) return ''; const q = Math.round(p * 100);  // a leitura segue o número mostrado
  return q < 5 ? 'abaixo do p5: atenção' : q < 25 ? 'abaixo do p25: pior que 3 em 4 janelas' : q <= 75 ? 'dentro do normal' : 'acima do p75'; };
const _trDesvio = (vivo, esp) => vivo == null || esp == null || !esp ? '—' : _tr.pc((vivo - esp) / Math.abs(esp));
function _trStats(ops) {
  const rs = ops.map(o => o.rs), g = rs.filter(v => v > 0), p = rs.filter(v => v < 0).map(v => -v);
  return { ops: rs.length, res: _tr.soma(rs), acerto: rs.length ? g.length / rs.length : null,
    payoff: g.length && p.length ? (_tr.soma(g) / g.length) / (_tr.soma(p) / p.length) : null,
    fator: p.length ? _tr.soma(g) / _tr.soma(p) : null, rsOp: rs.length ? _tr.soma(rs) / rs.length : null };
}
const _trSeguidas = ops => { let n = 0; for (let i = ops.length - 1; i >= 0 && ops[i].rs < 0; i--) n++; return n; };
// resultado somado por pregão: cada estratégia conta a banca do fim do dia; antes de entrar, 0
function _trCurvaGrupo(est, b0, desde) {
  const datas = [...new Set(est.flatMap(e => (e.curva || []).map(c => c[0])))].filter(d => !desde || d >= desde).sort();
  const pos = est.map(() => -1);
  return datas.map(d => [d, est.reduce((s, e, k) => {
    const c = e.curva || [];
    while (pos[k] + 1 < c.length && c[pos[k] + 1][0] <= d) pos[k]++;
    return s + (pos[k] >= 0 ? c[pos[k]][1] - b0 : 0);
  }, 0)]);
}
const _trEixos = (fy, tinta, linha) => ({
  x: { grid: { display: false }, ticks: { color: tinta, font: { size: 10 }, maxRotation: 0, maxTicksLimit: 7 } },
  y: { grid: { color: linha }, border: { display: false }, afterFit: s => { s.width = 70; }, ticks: { color: tinta, font: { size: 10 }, maxTicksLimit: 5, callback: fy } } });
const _trRsEixo = v => (v < 0 ? '−' : '') + 'R$ ' + Math.abs(Math.round(v)).toLocaleString('pt-BR');
// curva do resultado ao vivo (serie começa em ['início', 0]) dentro da faixa do esperado (faixa[n-1] = depois de n pregões)
function _trFaixaGrafico(cv, serie, faixa) {
  if (!cv || typeof Chart === 'undefined') return null;
  faixa = faixa || [];
  // à frente do hoje, só o tanto já vivido (mín. 5, máx. 20): com 2 pregões e 20 de faixa a linha ao vivo some no canto
  const L = Math.max(serie.length, Math.min(faixa.length + 1, serie.length + Math.min(20, Math.max(5, serie.length - 1))));
  const lab = Array.from({ length: L }, (_, i) => i < serie.length ? serie[i][0] : '+' + (i - serie.length + 1));
  const f = j => Array.from({ length: L }, (_, i) => i === 0 ? 0 : (faixa[i - 1] || [])[j] ?? null);
  const azul = _tr.cor('--blue') || '#60a5fa', tinta = _tr.cor('--text3') || '#50586a', linha = _tr.cor('--border') || 'rgba(255,255,255,.08)';
  const sem = { borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: false };
  const ds = faixa.length ? [
    { label: 'p5', data: f(1), ...sem }, { label: 'p95', data: f(5), ...sem, backgroundColor: azul + '18', fill: '-1' },
    { label: 'p25', data: f(2), ...sem }, { label: 'p75', data: f(4), ...sem, backgroundColor: azul + '30', fill: '-1' },
    { label: 'Mediana', data: f(3), borderColor: tinta, borderDash: [4, 4], borderWidth: 1.2, pointRadius: 0, pointHoverRadius: 0, fill: false }] : [];
  ds.push({ label: 'Ao vivo', data: serie.map(x => x[1]), borderColor: _tr.cor('--accent') || '#22d3a0', borderWidth: 2,
    pointRadius: serie.length < 4 ? 3 : 0, pointHoverRadius: 4, tension: .15, fill: false });
  const ch = new Chart(cv, { type: 'line', data: { labels: lab, datasets: ds },
    options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { filter: t => ['Ao vivo', 'Mediana', 'p5', 'p95'].includes(t.dataset.label) && t.parsed.y != null,
        bodyFont: { size: 11 }, titleFont: { size: 11 }, callbacks: { label: t => ' ' + t.dataset.label + ': ' + _tr.rs(t.parsed.y) } } },
      scales: _trEixos(_trRsEixo, tinta, linha) } });
  _trCharts.push(ch);
  return ch;
}
// arrastar no gráfico mede o trecho (R$ e % do capital no começo do trecho)
function _trMedir(ch, serie, capital, saida) {
  if (!ch || !saida) return;
  let i0 = null;
  const idx = ev => { const p = ch.getElementsAtEventForMode(ev, 'index', { intersect: false }, false); return p.length ? p[0].index : null; };
  const mostra = (a, b) => {
    if (a == null || b == null) return;
    const [x, y] = a <= b ? [a, b] : [b, a];
    if (y >= serie.length || x === y) return;
    const d = serie[y][1] - serie[x][1], base = capital + serie[x][1];
    saida.innerHTML = `Trecho ${serie[x][0]} → ${serie[y][0]}: <b class="${_tr.cl(d)}">${_tr.rs(d)}</b> (${base ? _tr.pc(d / base) : '—'})`;
  };
  ch.canvas.onpointerdown = ev => { i0 = idx(ev); };
  ch.canvas.onpointermove = ev => { if (i0 != null) mostra(i0, idx(ev)); };
  ch.canvas.onpointerup = ch.canvas.onpointerleave = () => { i0 = null; };
}
const _trNotaFaixa = '<details class="tr-como"><summary>Como ler a faixa</summary><div class="tr-nota">A faixa vem do backtest do ano antes da incubadora (janelas de N pregões seguidos) e tende a ser otimista: toda estratégia só entrou porque deu lucro nesse período. Abaixo da mediana é normal; o alerta é ficar perto ou abaixo do p5 por tempo seguido. Arraste no gráfico pra medir um trecho.</div></details>';

function renderTrading() {
  const corpo = $('tr-corpo');
  if (!corpo) return;
  const dados = load('trading_estrategias', null) || {};
  _trCharts.forEach(c => c.destroy()); _trCharts = [];
  const todas = Array.isArray(dados.estrategias) ? dados.estrategias : [];
  $('tr-data').innerHTML = dados.dados_ate ? `<i class="tr-dot${dados.atualizado === today() ? ' on' : ''}"></i>rastreio de ${_tr.fmt(dados.atualizado)} · pregões até ${_tr.fmt(dados.dados_ate)}` : '';
  if (!todas.length) {
    $('tr-grupos').innerHTML = $('tr-abas').innerHTML = '';
    corpo.innerHTML = '<div class="card"><div class="empty"><div class="ei">📈</div>Aguardando o primeiro rastreio noturno</div></div>';
    return;
  }
  const grupos = dados.grupos && Object.keys(dados.grupos).length ? dados.grupos : { Tudo: { ids: todas.map(e => e.id) } };
  if (!grupos[_trUI.grupo]) _trUI.grupo = 'Tudo';
  if (!TR_ABAS.some(a => a[0] === _trUI.aba)) _trUI.aba = 'visao';
  const pilulas = (alvo, itens, atual, k) => {
    $(alvo).innerHTML = itens.map(([v, n]) => `<button type="button" class="tr-pill${v === atual ? ' on' : ''}" data-v="${_alEsc(v)}" role="tab" aria-selected="${v === atual}">${_alEsc(n)}</button>`).join('');
    $(alvo).onclick = ev => { const b = ev.target.closest('[data-v]'); if (b) _trSet(k, b.dataset.v); };
  };
  pilulas('tr-grupos', Object.entries(grupos).map(([g, v]) => [g, `${g} · ${(v.ids || []).length}`]), _trUI.grupo, 'grupo');
  pilulas('tr-abas', TR_ABAS, _trFichaId ? 'estrategias' : _trUI.aba, 'aba');
  const g = grupos[_trUI.grupo], ids = new Set(g.ids || todas.map(e => e.id));
  const c = { dados, todas, grupos, g, est: todas.filter(e => ids.has(e.id)), b0: dados.banca_inicial || 1500, rg: dados.regua || {} };
  c.min = c.rg.min_ops || 20;
  if (_trFichaId) {
    const e = todas.find(x => x.id === _trFichaId);
    if (e) return _trFicha(corpo, c, e);
    _trFichaId = null;
  }
  ({ visao: _trVisao, estrategias: _trEstrategias, aderencia: _trAderencia, ativos: _trAtivos, trades: _trTrades,
     geometria: _trGeometria, linha: _trLinha }[_trUI.aba])(corpo, c);
}

function _trVisao(corpo, c) {
  const { est, b0, g } = c;
  const ops = est.flatMap(e => (e.operacoes || []).map(o => ({ ...o, nome: e.nome })));
  const st = _trStats(ops), cap = b0 * est.length, res = _tr.soma(est.map(e => e.banca - b0));
  const curva = _trCurvaGrupo(est, b0, g.inicio);
  const serie = [['início', 0], ...curva.map(x => [_tr.fmt(x[0]), x[1]])];
  const diario = curva.map((x, i) => [x[0], x[1] - (i ? curva[i - 1][1] : 0)]);
  let pico = 0, queda = 0;
  serie.forEach(x => { pico = Math.max(pico, x[1]); queda = Math.max(queda, pico - x[1]); });
  const dv = diario.map(d => d[1]), melhor = dv.length ? Math.max(...dv) : 0, pior = dv.length ? Math.min(...dv) : 0;
  const rsOps = ops.map(o => o.rs);
  // listas em vez de tabelas: no celular a rolagem lateral escondia justamente o R$ e a faixa
  const linhaGrupo = Object.entries(c.grupos).map(([nome, gg]) => {
    const m = c.todas.filter(e => (gg.ids || []).includes(e.id)), s = _trStats(m.flatMap(e => e.operacoes || []));
    const r = _tr.soma(m.map(e => e.banca - b0));
    return `<button type="button" class="tr-li2${nome === _trUI.grupo ? ' tr-atual' : ''}" data-g="${_alEsc(nome)}">
      <span class="tr-l1"><b>${_alEsc(nome)}</b><span class="${_tr.cl(r)}">${_tr.rs(r)} <small>${m.length ? _tr.pc(r / (b0 * m.length)) : ''}</small></span></span>
      <span class="tr-l2">desde ${_tr.fmt(gg.inicio)} · ${gg.n_pregoes ?? 0} ${gg.n_pregoes === 1 ? 'pregão' : 'pregões'} · ${m.length} estratégias · ${s.ops} ops · acerto ${_tr.pct(s.acerto)} · F. lucro ${_tr.num(s.fator)} ${_trPc(gg.percentil)}</span></button>`;
  }).join('');
  const ult = ops.slice().sort((a, b) => (b.dia + b.entrada).localeCompare(a.dia + a.entrada)).slice(0, 10);
  const porEst = est.map(e => [e, e.banca - b0]).sort((a, b) => b[1] - a[1]);
  const mostra = porEst.length > 10 ? [...porEst.slice(0, 5), null, ...porEst.slice(-5)] : porEst;
  const mx = Math.max(1, ...porEst.map(x => Math.abs(x[1])));
  corpo.innerHTML = `
    <div class="tr-big">
      <div class="tr-bc"><span>Resultado</span><b class="${_tr.cl(res)}">${_tr.rs(res)}</b><small>${cap ? _tr.pc(res / cap) : '—'}</small><small>sobre ${_tr.brl(cap)}</small></div>
      <div class="tr-bc"><span>Operações</span><b>${st.ops}</b><small>acerto ${_tr.pct(st.acerto)}</small><small>${est.length} estratégias</small></div>
      <div class="tr-bc"><span>Fator de lucro</span><b>${_tr.num(st.fator)}</b><small>payoff ${_tr.num(st.payoff)}</small><small>${st.rsOp == null ? '—' : _tr.rs(st.rsOp)} por op.</small></div>
      <div class="tr-bc"><span>Queda máxima</span><b class="${queda ? 'tr-neg' : ''}">${queda ? '−' + fmtBRL(queda) : fmtBRL(0)}</b><small>${cap ? _tr.pc(-queda / cap) : '—'}</small><small>do capital</small></div>
    </div>
    <div class="card gap" style="margin-top:14px"><div class="sh"><h2>Curva do grupo</h2></div>
      <div class="tr-pcl">${g.percentil == null ? '<span class="tr-nota">Percentil na faixa depois do 1º pregão</span>' : `${_trPc(g.percentil)}<span>${_trLeitura(g.percentil)}</span>`}</div>
      <div class="tr-leg"><span><i class="tr-li" style="border-color:var(--accent)"></i>Ao vivo</span><span><i class="tr-li tr-li-reg"></i>Mediana</span><span><i class="tr-faixa1"></i>p25–p75</span><span><i class="tr-faixa2"></i>p5–p95</span></div>
      <div class="tr-curva"><canvas id="tr-cv-grupo" role="img" aria-label="Resultado somado do grupo dentro da faixa do esperado"></canvas></div>
      <div class="tr-barras"><canvas id="tr-cv-dias" role="img" aria-label="Resultado do grupo por pregão"></canvas></div>
      <div class="tr-medida" id="tr-medida"></div>${_trNotaFaixa}</div>
    <div class="tr-2col">
      <div class="card gap"><div class="sh"><h2>Números do período</h2></div><table class="tr-ops tr-cmp"><tbody>
        <tr><td>Resultado por pregão</td><td class="${_tr.cl(res)}">${diario.length ? _tr.rs(res / diario.length) : '—'}</td></tr>
        <tr><td>Pregões no lucro</td><td>${dv.filter(v => v > 0).length} de ${dv.length}</td></tr>
        <tr><td>Ganhos × perdas</td><td>${rsOps.filter(v => v > 0).length} × ${rsOps.filter(v => v < 0).length}</td></tr>
        <tr><td>Melhor pregão</td><td class="${_tr.cl(melhor)}">${_tr.rs(melhor)}</td></tr>
        <tr><td>Pior pregão</td><td class="${_tr.cl(pior)}">${_tr.rs(pior)}</td></tr>
        <tr><td>Maior ganho</td><td class="tr-pos">${rsOps.length ? _tr.rs(Math.max(0, ...rsOps)) : '—'}</td></tr>
        <tr><td>Maior perda</td><td class="tr-neg">${rsOps.length ? _tr.rs(Math.min(0, ...rsOps)) : '—'}</td></tr></tbody></table></div>
      <div class="card gap"><div class="sh"><h2>Resultado por estratégia</h2></div>
        ${mostra.map(x => x ? `<div class="tr-bar"><span class="tr-bn">${_alEsc(x[0].nome)}</span><span class="tr-trilho"><i class="${x[1] >= 0 ? 'p' : 'n'}" style="width:${Math.abs(x[1]) / mx * 100}%"></i></span><b class="${_tr.cl(x[1])}">${_tr.rs(x[1])}</b></div>` : '<div class="tr-nota">⋯</div>').join('')}</div>
    </div>
    <div class="card gap"><div class="sh"><h2>Grupo a grupo</h2><span class="pj-data">toque pra filtrar</span></div><div id="tr-grupos-lista">${linhaGrupo}</div></div>
    <div class="card gap"><div class="sh"><h2>Últimas operações</h2></div>
      ${ult.length ? ult.map(o => `<div class="tr-li2 tr-semclique"><span class="tr-l1"><span class="tr-bn">${_alEsc(o.nome)}</span><b class="${_tr.cl(o.rs)}">${_tr.rs(o.rs)}</b></span>
        <span class="tr-l2">${_tr.fmt(o.dia)} · ${o.lado === 'compra' ? 'compra' : 'venda'} ${_alEsc(o.entrada)}→${_alEsc(o.saida)} · ${_alEsc(_trMot(o.motivo))}</span></div>`).join('') : '<div class="pj-data">Sem operações ainda</div>'}</div>`;
  $('tr-grupos-lista').onclick = ev => { const r = ev.target.closest('[data-g]'); if (r) _trSet('grupo', r.dataset.g); };
  const ch = _trFaixaGrafico($('tr-cv-grupo'), serie, g.faixa);
  _trMedir(ch, serie, cap, $('tr-medida'));
  if (ch && diario.length) {  // barras por pregão nas mesmas colunas e com o mesmo eixo da curva de cima
    const tinta = _tr.cor('--text3'), linha = _tr.cor('--border'), lab = ch.data.labels;
    const barras = lab.map((_, i) => i && i <= dv.length ? dv[i - 1] : null);
    _trCharts.push(new Chart($('tr-cv-dias'), { type: 'bar',
      data: { labels: lab, datasets: [{ data: barras, borderRadius: 2, categoryPercentage: .7,
        backgroundColor: barras.map(v => v >= 0 ? (_tr.cor('--green') || '#4ade80') : (_tr.cor('--red') || '#f87171')) }] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false },
        tooltip: { filter: t => t.parsed.y != null, callbacks: { label: t => ' ' + _tr.rs(t.parsed.y) } } },
        scales: { x: { display: false, offset: false }, y: { grid: { color: linha }, border: { display: false }, afterFit: s => { s.width = 70; },
          ticks: { color: tinta, font: { size: 9 }, maxTicksLimit: 3, callback: _trRsEixo } } } } }));
  }
}

function _trEstrategias(corpo, c) {
  corpo.innerHTML = `<div class="card gap"><div class="sh"><h2>Estratégias</h2><span class="pj-data">${c.est.length} no grupo · toque pra abrir a ficha</span></div>
    <input class="tr-busca" id="tr-busca" type="search" placeholder="Buscar por nome ou chave" aria-label="Buscar estratégia" value="${_alEsc(_trUI.busca || '')}">
    <div class="tr-wrap"><table class="tr-tab" id="tr-tab"></table></div>
    <div class="tr-nota">Ao vivo / esperado (backtest do ano antes da incubadora). Números ao vivo ficam apagados antes de ${c.min} operações.</div></div>`;
  const cols = [['nome', 'Estratégia'], ['grupo', 'Grupo'], ['banca', 'Banca'], ['var', '%'], ['ops', 'Ops'], ['acerto', 'Acerto'],
                ['fator', 'F. lucro'], ['queda', 'Queda'], ['percentil', 'Faixa']];
  const val = (e, k) => ({ nome: e.nome || '', grupo: e.grupo || 'Avulsas', banca: e.banca, var: e.banca - c.b0, ops: e.ops || 0,
    acerto: e.acerto ?? -1, fator: e.fator_lucro ?? -1, queda: e.queda_max || 0, percentil: e.percentil ?? -1 })[k];
  const pouco = e => (e.ops || 0) < c.min ? ' class="tr-poucas"' : '';
  const desenha = () => {
    const q = (_trUI.busca || '').trim().toLowerCase();
    const lin = c.est.filter(e => !q || ((e.nome || '') + ' ' + e.id).toLowerCase().includes(q)).sort((a, b) => {
      const x = val(a, _trUI.ordem), y = val(b, _trUI.ordem);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * _trUI.dir;
    });
    $('tr-tab').innerHTML = `<thead><tr>${cols.map(([k, n]) => `<th data-o="${k}" aria-sort="${_trUI.ordem === k ? (_trUI.dir > 0 ? 'ascending' : 'descending') : 'none'}">${n}${_trUI.ordem === k ? (_trUI.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>` +
      (lin.length ? lin.map(e => { const x = e.esperado || {}; return `<tr data-id="${_alEsc(e.id)}" tabindex="0">
        <td class="tr-tn">${_alEsc(e.nome || e.id)}${_trSelo(e)}</td><td>${_alEsc(e.grupo || 'Avulsas')}</td><td>${_tr.brl(e.banca)}</td>
        <td class="${_tr.cl(e.banca - c.b0)}">${_tr.pc((e.banca - c.b0) / c.b0)}</td><td>${e.ops || 0}</td>
        <td><span${pouco(e)}>${_tr.pct(e.acerto)}</span> / ${_tr.pct(x.acerto)}</td>
        <td><span${pouco(e)}>${_tr.num(e.fator_lucro)}</span> / ${_tr.num(x.fator_lucro)}</td>
        <td>${_tr.brl(e.queda_max || 0)}</td><td>${_trPc(e.percentil)}</td></tr>`; }).join('')
        : `<tr class="tr-semclique"><td colspan="${cols.length}">Nenhuma estratégia com "${_alEsc(q)}"</td></tr>`) + '</tbody>';
  };
  desenha();
  $('tr-busca').oninput = ev => { _trUI.busca = ev.target.value; _trSalvar(); desenha(); };
  const tab = $('tr-tab');
  tab.onclick = ev => {
    const th = ev.target.closest('th[data-o]');
    if (th) { _trUI.dir = _trUI.ordem === th.dataset.o ? -_trUI.dir : (th.dataset.o === 'nome' || th.dataset.o === 'grupo' ? 1 : -1); _trUI.ordem = th.dataset.o; _trSalvar(); return desenha(); }
    const tr = ev.target.closest('tr[data-id]');
    if (tr) _trAbrir(tr.dataset.id);
  };
  tab.onkeydown = ev => { const tr = ev.target.closest('tr[data-id]'); if (tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); _trAbrir(tr.dataset.id); } };
}

function _trFicha(corpo, c, e) {
  const b0 = c.b0, rg = c.rg, x = e.esperado || {}, pv = (e.banca - b0) / b0;
  const regua = rg.minimo_aa ? `${_tr.pc(rg.minimo_aa).slice(1)} (CDI + ${Math.round((rg.spread_aa || 0) * 100)}%)` : '';
  const faltam = [Math.max(0, (rg.min_dias || 30) - (e.dias || 0)) && `${Math.max(0, (rg.min_dias || 30) - (e.dias || 0))} dias`,
                  Math.max(0, c.min - (e.ops || 0)) && `${Math.max(0, c.min - (e.ops || 0))} operações`].filter(Boolean).join(' e ');
  const rent = e.quebrou ? `Zerou a banca em ${_tr.fmt(e.quebrou)}: reprovada.`
    : e.rent_aa == null ? (regua ? `Rentabilidade ao ano: calcula depois de mais ${faltam}. Mínimo pro selo: ${regua}.` : '')
    : `Rentabilidade: <b class="${_tr.cl(e.rent_aa)}">${_tr.pc(e.rent_aa)} ao ano</b> · mínimo ${regua}${e.pronta && e.pronta_desde ? ` · Pronta desde ${_tr.fmt(e.pronta_desde)}` : ''}.`;
  const serie = [['início', 0], ...(e.curva || []).map(k => [_tr.fmt(k[0]), k[1] - b0])];
  const lin = (n, vivo, esp, f) => `<tr><td>${n}</td><td>${f(vivo)}</td><td>${f(esp)}</td><td>${_trDesvio(vivo, esp)}</td></tr>`;
  const pts = v => v == null ? '—' : _tr.num(v, 1), rsf = v => v == null ? '—' : _tr.rs(v), brl = v => v == null ? '—' : _tr.brl(v);
  const meses = (e.meses || []).slice().reverse().map(m => `<tr><td>${m[0].slice(5, 7)}/${m[0].slice(0, 4)}</td><td>${m[2]}</td><td class="${_tr.cl(m[1])}">${_tr.rs(m[1])}</td></tr>`).join('');
  const ops = (e.operacoes || e.ultimas || []).slice().reverse().map(o => `<tr><td>${_tr.fmt(o.dia)}</td><td>${o.lado === 'compra' ? 'C' : 'V'} ${_alEsc(o.entrada)}→${_alEsc(o.saida)}</td>
    <td>${_alEsc(_trMot(o.motivo))}</td><td>${o.contratos}x</td><td class="${_tr.cl(o.rs)}">${_tr.rs(o.rs)}</td></tr>`).join('');
  corpo.innerHTML = `<button type="button" class="tr-voltar" id="tr-voltar">← Estratégias</button>
    <div class="card gap">
      <div class="tr-top"><span class="tr-nome">${_alEsc(e.nome || e.id)}</span><span><span class="tr-org">${_alEsc(e.grupo || 'Avulsas')} · ${_alEsc(e.ativo || 'WIN')}</span>${_trSelo(e)}</span></div>
      <div class="tr-meta">Na incubadora desde ${_tr.fmt(e.inicio)} · ${Math.max(0, e.dias || 0)} dias · ${e.n_pregoes ?? '—'} pregões</div>
      <div class="tr-banca">${_tr.brl(e.banca)} <span class="tr-var ${_tr.cl(pv)}">${_tr.pc(pv)}</span></div>
      ${rent ? `<div class="tr-rent">${rent}</div>` : ''}
      ${e.entrada ? `<div class="tr-rent">${_trEntTxt(e.entrada)}</div>` : ''}
      ${e.aviso ? `<div class="tr-aviso">⚠ ${_alEsc(e.aviso)}</div>` : ''}
      <div class="tr-sec">Resultado dentro da faixa do esperado · ${e.percentil == null ? 'percentil depois do 1º pregão' : `percentil ${Math.round(e.percentil * 100)}: ${_trLeitura(e.percentil)}`}</div>
      <div class="tr-curva"><canvas id="tr-cv-ficha" role="img" aria-label="Resultado de ${_alEsc(e.nome || '')} dentro da faixa do esperado"></canvas></div>
      <div class="tr-medida" id="tr-medida"></div>${_trNotaFaixa}
      <div class="tr-kpis">
        <div class="tr-kpi"><b class="${_tr.cl(e.lucro_hoje)}">${_tr.rs(e.lucro_hoje)}</b><span>Último pregão</span></div>
        <div class="tr-kpi"><b class="${_tr.cl(e.lucro_mes)}">${_tr.rs(e.lucro_mes)}</b><span>Mês</span></div>
        <div class="tr-kpi"><b>${e.ops || 0}</b><span>Operações</span></div>
        <div class="tr-kpi"><b>${_tr.pct(e.acerto)}</b><span>Acerto</span></div></div>
      <div class="tr-sec">Risco ao vivo</div>
      <div class="tr-kpis tr-k3">
        <div class="tr-kpi"><b>${_tr.brl(e.queda_max || 0)}</b><span>Queda máxima</span></div>
        <div class="tr-kpi"><b>${_tr.brl(e.banca_min ?? b0)}</b><span>Menor banca</span></div>
        <div class="tr-kpi"><b>${e.pior_seq || 0} ${(e.pior_seq || 0) === 1 ? 'perda' : 'perdas'}</b><span>Pior sequência</span></div></div>
      <div class="tr-sec">Ao vivo × esperado${(e.ops || 0) < c.min ? ` (ao vivo ainda com menos de ${c.min} operações)` : ''}</div>
      <div class="tr-wrap"><table class="tr-ops tr-cmp"><thead><tr><th>Medida</th><th>Ao vivo</th><th>Esperado</th><th>Desvio</th></tr></thead><tbody>
        ${lin('Operações por mês', (e.dias || 0) >= (rg.min_dias || 30) ? e.ops_mes : null, x.ops_mes, v => _tr.num(v, 1))}
        ${lin('Acerto', e.acerto, x.acerto, _tr.pct)}
        ${lin('Pontos por operação', e.pts_op, x.pts_op, pts)}
        ${lin('R$ por operação', e.ops ? (e.banca - b0) / e.ops : null, x.rs_op, rsf)}
        ${lin('Ganho ÷ perda (payoff)', e.payoff, x.payoff, v => _tr.num(v))}
        ${lin('Fator de lucro', e.fator_lucro, x.fator_lucro, v => _tr.num(v))}
        ${lin('Queda máxima', e.queda_max, x.queda_max, brl)}
        ${lin('Pior sequência', e.pior_seq, x.pior_seq, v => v == null ? '—' : v)}</tbody></table></div>
      ${(e.avisos || []).length ? `<div class="tr-aviso">⚠ ${e.avisos.length} aviso(s) do histórico: ${_alEsc(e.avisos[e.avisos.length - 1])}</div>` : ''}
      <div class="tr-desc">${_alEsc(e.descricao || '').replace(/\n/g, '<br>')}<br>Contratos: ${_alEsc(e.alavancagem || '')}. Origem: ${_alEsc(e.origem || '')}.</div>
      <details class="tr-hist"><summary>Histórico completo (${(e.operacoes || e.ultimas || []).length} operações)</summary>
        ${meses ? `<table class="tr-ops"><thead><tr><th>Mês</th><th>Ops</th><th>R$</th></tr></thead><tbody>${meses}</tbody></table>` : ''}
        ${ops ? `<div class="tr-wrap"><table class="tr-ops"><thead><tr><th>Dia</th><th>Operação</th><th>Motivo</th><th>Ctr</th><th>R$</th></tr></thead><tbody>${ops}</tbody></table></div>` : '<div class="pj-data">Sem operações ainda</div>'}
      </details></div>`;
  $('tr-voltar').onclick = () => { _trFichaId = null; _trUI.aba = 'estrategias'; _trSalvar(); renderTrading(); };
  _trMedir(_trFaixaGrafico($('tr-cv-ficha'), serie, e.faixa), serie, b0, $('tr-medida'));
}

function _trAderencia(corpo, c) {
  const E = c.est.map(e => e.esperado || {}), opsE = _tr.soma(E.map(x => x.ops));
  const esp = { ops_mes: _tr.soma(E.map(x => x.ops_mes)), acerto: opsE ? _tr.soma(E.map(x => (x.acerto || 0) * (x.ops || 0))) / opsE : null,
                rs_op: opsE ? _tr.soma(E.map(x => (x.rs_op || 0) * (x.ops || 0))) / opsE : null };
  const st = _trStats(c.est.flatMap(e => e.operacoes || []));
  // ritmo mensal com poucos dias engana (4 ops em 1 dia = 120/mês): só depois de min_dias
  const vivoMes = c.est.every(e => (e.dias || 0) >= (c.rg.min_dias || 30)) ? _tr.soma(c.est.map(e => e.ops_mes)) : null;
  const n = c.g.n_pregoes || 0, med = n && (c.g.faixa || [])[n - 1] ? c.g.faixa[n - 1][3] : null;
  const pouco = st.ops < c.min ? ' class="tr-poucas"' : '';
  const lin = (nome, v, x, f) => `<tr><td>${nome}</td><td>${f(x)}</td><td><span${pouco}>${f(v)}</span></td><td>${_trDesvio(v, x)}</td></tr>`;
  const linhas = c.est.slice().sort((a, b) => (a.percentil ?? 2) - (b.percentil ?? 2)).map(e => {
    const x = e.esperado || {}, dpp = e.acerto == null || x.acerto == null ? null : (e.acerto - x.acerto) * 100, seg = _trSeguidas(e.operacoes || []);
    return `<div class="tr-ad${(e.ops || 0) < c.min ? ' tr-poucas' : ''}" data-id="${_alEsc(e.id)}" tabindex="0" role="button">
      <div class="tr-adn"><span class="tr-bn">${_alEsc(e.nome || e.id)}</span>${_trPc(e.percentil)}</div>
      <div class="tr-adb"><span>ao vivo</span><i style="width:${(e.acerto || 0) * 100}%"></i><b>${_tr.pct(e.acerto)}</b></div>
      <div class="tr-adb esp"><span>esperado</span><i style="width:${(x.acerto || 0) * 100}%"></i><b>${_tr.pct(x.acerto)}</b></div>
      <div class="tr-adm">${e.ops || 0} ops · ${seg} ${seg === 1 ? 'perda seguida' : 'perdas seguidas'} agora (pior no backtest: ${x.pior_seq ?? '—'}) · desvio ${dpp == null ? '—' : (dpp >= 0 ? '+' : '−') + Math.abs(dpp).toFixed(1).replace('.', ',') + ' p.p.'}</div></div>`;
  }).join('');
  corpo.innerHTML = `
    <div class="tr-big">
      <div class="tr-bc"><span>Operações</span><b>${st.ops}</b><small>${vivoMes == null ? `ritmo mensal depois de ${c.rg.min_dias || 30} dias` : _tr.num(vivoMes, 1) + '/mês'} · esperado ${_tr.num(esp.ops_mes, 1)}</small></div>
      <div class="tr-bc"><span>Acerto</span><b${pouco}>${_tr.pct(st.acerto)}</b><small>esperado ${_tr.pct(esp.acerto)}</small></div>
      <div class="tr-bc"><span>R$ por operação</span><b${pouco} class="${_tr.cl(st.rsOp)}">${st.rsOp == null ? '—' : _tr.rs(st.rsOp)}</b><small>esperado ${esp.rs_op == null ? '—' : _tr.rs(esp.rs_op)}</small></div>
      <div class="tr-bc"><span>Faixa do grupo</span><b>${c.g.percentil == null ? '—' : 'p' + Math.round(c.g.percentil * 100)}</b><small>${_trLeitura(c.g.percentil) || 'depois do 1º pregão'}</small></div>
    </div>
    <div class="card gap" style="margin-top:14px"><div class="sh"><h2>Esperado → ao vivo</h2><span class="pj-data">grupo ${_alEsc(_trUI.grupo)}</span></div>
      <div class="tr-wrap"><table class="tr-ops tr-cmp"><thead><tr><th>Medida</th><th>Esperado</th><th>Ao vivo</th><th>Desvio</th></tr></thead><tbody>
        ${lin('Operações por mês', vivoMes, esp.ops_mes, v => _tr.num(v, 1))}
        ${lin('Acerto', st.acerto, esp.acerto, _tr.pct)}
        ${lin('R$ por operação', st.rsOp, esp.rs_op, v => v == null ? '—' : _tr.rs(v))}
        ${lin(`Resultado em ${n} ${n === 1 ? 'pregão' : 'pregões'} (mediana)`, st.res, med, v => v == null ? '—' : _tr.rs(v))}</tbody></table></div>
      <div class="tr-nota">No grupo, o esperado soma as operações por mês e pondera acerto e R$ por operação pelo número de operações de cada estratégia. Payoff, fator de lucro e queda ficam por estratégia (na ficha), porque não somam. Ao vivo apagado = menos de ${c.min} operações.</div></div>
    <div class="card gap"><div class="sh"><h2>Por estratégia</h2><span class="pj-data">pior faixa primeiro · toque pra abrir</span></div><div id="tr-ads">${linhas}</div></div>`;
  $('tr-ads').onclick = ev => { const d = ev.target.closest('[data-id]'); if (d) _trAbrir(d.dataset.id); };
  $('tr-ads').onkeydown = ev => { const d = ev.target.closest('[data-id]'); if (d && ev.key === 'Enter') _trAbrir(d.dataset.id); };
}

const _trSpark = v => {
  if (v.length < 2) return '<span class="tr-nota">—</span>';
  const mn = Math.min(0, ...v), mx = Math.max(0, ...v), w = 120, h = 32;
  const sy = y => (h - 2 - (mx === mn ? (h - 4) / 2 : (y - mn) / (mx - mn) * (h - 4))).toFixed(1);
  return `<svg class="tr-sp" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="1.5" points="${v.map((y, i) => (i * w / (v.length - 1)).toFixed(1) + ',' + sy(y)).join(' ')}"/></svg>`;
};
function _trAtivos(corpo, c) {
  const por = {};
  c.est.forEach(e => (por[e.ativo || 'WIN'] = por[e.ativo || 'WIN'] || []).push(e));
  const linhas = Object.entries(por).map(([at, m]) => {
    const st = _trStats(m.flatMap(e => e.operacoes || [])), cur = _trCurvaGrupo(m, c.b0, c.g.inicio);
    const dia = cur.map((x, i) => x[1] - (i ? cur[i - 1][1] : 0)).slice(-14), pre = Array(Math.max(0, 14 - dia.length)).fill(null);
    return `<tr class="tr-semclique"><td><b>${_alEsc(at)}</b></td><td class="${_tr.cl(st.res)}">${_tr.rs(st.res)}</td><td>${st.ops}</td><td>${_tr.pct(st.acerto)}</td><td>${m.length}</td>
      <td><span class="tr-sq" aria-label="últimos 14 pregões">${[...pre, ...dia].map(v => `<i class="${v == null ? '' : v > 0 ? 'p' : v < 0 ? 'n' : ''}"${v == null ? '' : ` title="${_tr.rs(v)}"`}></i>`).join('')}</span></td>
      <td>${_trSpark([0, ...cur.map(x => x[1])])}</td></tr>`;
  }).join('');
  corpo.innerHTML = `<div class="card gap"><div class="sh"><h2>Ativos</h2><span class="pj-data">grupo ${_alEsc(_trUI.grupo)}</span></div>
    <div class="tr-wrap"><table class="tr-tab"><thead><tr><th>Ativo</th><th>Resultado</th><th>Ops</th><th>Acerto</th><th>Estrat.</th><th>Últimos 14 pregões</th><th>Curva</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <div class="tr-nota">Hoje todas as estratégias operam o mini índice (WIN). O mini dólar (WDO) aparece aqui sozinho quando entrar uma estratégia com ativo WDO. Quadradinho verde = pregão no lucro, vermelho = no prejuízo, vazio = sem operação.</div></div>`;
}

function _trTrades(corpo, c) {
  const f = _trUI.filtro || {}, todos = c.est.flatMap(e => (e.operacoes || []).map(o => ({ ...o, nome: e.nome, eid: e.id, ativo: e.ativo || 'WIN' })));
  const ops = todos.filter(o => (!f.est || o.eid === f.est) && (!f.lado || o.lado === f.lado) && (!f.motivo || o.motivo === f.motivo) && (!f.ativo || o.ativo === f.ativo));
  const sel = (k, rot, itens) => `<select data-f="${k}" aria-label="${rot}"><option value="">${rot}: todos</option>${itens.map(([v, n]) => `<option value="${_alEsc(v)}"${f[k] === v ? ' selected' : ''}>${_alEsc(n)}</option>`).join('')}</select>`;
  const motivos = [...new Set(todos.map(o => o.motivo).filter(Boolean))].sort(), ativos = [...new Set(todos.map(o => o.ativo))];
  const dias = {};
  ops.forEach(o => (dias[o.dia] = dias[o.dia] || []).push(o));
  const hist = Object.keys(dias).sort().reverse().map(d => { const l = dias[d].sort((a, b) => b.entrada.localeCompare(a.entrada)), t = _tr.soma(l.map(o => o.rs));
    return `<div class="tr-dia"><h3><span>${_tr.fmt(d)} · ${l.length} ${l.length === 1 ? 'operação' : 'operações'}</span><span class="${_tr.cl(t)}">${_tr.rs(t)}</span></h3>
      <div class="tr-wrap"><table class="tr-tab"><tbody>${l.map(o => `<tr class="tr-semclique"><td>${_alEsc(o.entrada)}→${_alEsc(o.saida)}</td><td class="tr-tn">${_alEsc(o.nome)}</td><td>${o.lado}</td><td>${_alEsc(_trMot(o.motivo))}</td><td>${o.contratos}x</td><td class="${_tr.cl(o.rs)}">${_tr.rs(o.rs)}</td></tr>`).join('')}</tbody></table></div></div>`; }).join('');
  corpo.innerHTML = `<div class="card gap"><div class="sh"><h2>Mapa das operações</h2><span class="pj-data">${ops.length} de ${todos.length}</span></div>
    <div class="tr-filtros" id="tr-filtros">${sel('est', 'Estratégia', c.est.map(e => [e.id, e.nome || e.id]))}${sel('lado', 'Lado', [['compra', 'compra'], ['venda', 'venda']])}${sel('motivo', 'Saída', motivos.map(m => [m, _trMot(m)]))}${ativos.length > 1 ? sel('ativo', 'Ativo', ativos.map(a => [a, a])) : ''}</div>
    ${ops.length ? `<div class="tr-mapa"><canvas id="tr-cv-mapa" role="img" aria-label="Cada ponto é uma operação: dia no eixo horizontal, hora da entrada no vertical"></canvas></div>
    <div class="tr-leg"><span><i class="tr-bola p"></i>ganho</span><span><i class="tr-bola n"></i>perda</span><span><i class="tr-bola anel"></i>venda (anel)</span><span>tamanho = R$</span></div>` : '<div class="pj-data">Nenhuma operação com esses filtros</div>'}</div>
    <div class="card gap"><div class="sh"><h2>Histórico por dia</h2></div>${hist || '<div class="pj-data">Sem operações</div>'}</div>`;
  $('tr-filtros').onchange = ev => { const s = ev.target.closest('[data-f]'); if (!s) return; _trUI.filtro = { ...f, [s.dataset.f]: s.value }; _trSalvar(); renderTrading(); };
  if (!ops.length || typeof Chart === 'undefined') return;
  const ds = [...new Set(ops.map(o => o.dia))].sort(), mx = Math.max(1, ...ops.map(o => Math.abs(o.rs)));
  const verde = _tr.cor('--green') || '#4ade80', verm = _tr.cor('--red') || '#f87171', tinta = _tr.cor('--text3'), linha = _tr.cor('--border');
  const hora = h => +h.slice(0, 2) + h.slice(3, 5) / 60;
  const pts = ops.map(o => ({ x: ds.indexOf(o.dia), y: hora(o.entrada), r: 3 + 9 * Math.sqrt(Math.abs(o.rs) / mx), o }));
  _trCharts.push(new Chart($('tr-cv-mapa'), { type: 'bubble',
    data: { datasets: [{ data: pts, borderWidth: 2,
      backgroundColor: pts.map(p => p.o.lado === 'venda' ? 'transparent' : (p.o.rs >= 0 ? verde : verm) + 'b0'),
      borderColor: pts.map(p => p.o.rs >= 0 ? verde : verm) }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false },
      tooltip: { callbacks: { label: t => { const o = t.raw.o; return ` ${o.nome} · ${o.lado} ${o.entrada}→${o.saida} · ${_trMot(o.motivo)} · ${_tr.rs(o.rs)}`; } } } },
      scales: { x: { min: -0.5, max: ds.length - 0.5, grid: { display: false }, afterBuildTicks: ax => { ax.ticks = ds.map((_, i) => ({ value: i })); },
                     ticks: { color: tinta, font: { size: 10 }, autoSkip: true, maxRotation: 0, callback: v => _tr.fmt(ds[v]) || '' } },
                y: { min: 9, max: 18, reverse: true, grid: { color: linha }, border: { display: false }, ticks: { color: tinta, font: { size: 10 }, stepSize: 1, callback: v => v + 'h' } } } } }));
}

function _trGeometria(corpo, c) {
  const margem = (a, p) => a == null || p == null ? null : a * p - (1 - a);          // em R (perda média) por operação
  const dist = (a, p) => a == null || p == null ? null : (a - 1 / (1 + p)) * 100;    // p.p. acima da linha de empate
  const st = _trStats(c.est.flatMap(e => e.operacoes || []));
  const fx = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',');
  const leitura = st.ops >= c.min && st.payoff != null
    ? `Grupo ao vivo: acerto ${_tr.pct(st.acerto)} com payoff ${_tr.num(st.payoff)}, margem de ${fx(margem(st.acerto, st.payoff))} R por operação, ${fx(dist(st.acerto, st.payoff))} p.p. ${dist(st.acerto, st.payoff) >= 0 ? 'acima' : 'abaixo'} da linha de empate.`
    : `Grupo ao vivo: ${st.ops} ${st.ops === 1 ? 'operação' : 'operações'}; a leitura ao vivo só vale com ${c.min} ou mais. Os pontos vazados (esperado) já dizem onde cada estratégia deveria ficar.`;
  const linhas = c.est.slice().sort((a, b) => (margem(b.esperado?.acerto, b.esperado?.payoff) ?? -9) - (margem(a.esperado?.acerto, a.esperado?.payoff) ?? -9)).map(e => {
    const x = e.esperado || {}, pouco = (e.ops || 0) < c.min ? ' class="tr-poucas"' : '';
    return `<tr data-id="${_alEsc(e.id)}" tabindex="0"><td class="tr-tn">${_alEsc(e.nome || e.id)}</td><td>${_tr.pct(x.acerto)} · ${_tr.num(x.payoff)}</td><td>${fx(margem(x.acerto, x.payoff))}</td><td>${fx(dist(x.acerto, x.payoff))}</td>
      <td><span${pouco}>${_tr.pct(e.acerto)} · ${_tr.num(e.payoff)}</span></td><td><span${pouco}>${fx(margem(e.acerto, e.payoff))}</span></td></tr>`;
  }).join('');
  corpo.innerHTML = `<div class="card gap"><div class="sh"><h2>Payoff × acerto</h2><span class="pj-data">acima da linha = ganha no longo prazo</span></div>
    <div class="tr-geo"><canvas id="tr-cv-geo" role="img" aria-label="Plano payoff por acerto com a linha de empate e um ponto por estratégia"></canvas></div>
    <div class="tr-leg"><span><i class="tr-li tr-li-reg"></i>Linha de empate (acerto = 1 ÷ (1 + payoff))</span><span><i class="tr-bola anel"></i>esperado</span><span><i class="tr-bola cheia"></i>ao vivo (apagado antes de ${c.min} ops)</span></div>
    <div class="tr-rent">${leitura}</div></div>
    <div class="card gap"><div class="sh"><h2>De onde vem cada ponto</h2><span class="pj-data">maior margem esperada primeiro</span></div>
      <div class="tr-wrap"><table class="tr-tab" id="tr-tab-geo"><thead><tr><th>Estratégia</th><th>Esperado (acerto · payoff)</th><th>Margem R/op</th><th>p.p. da linha</th><th>Ao vivo</th><th>Margem R/op</th></tr></thead><tbody>${linhas}</tbody></table></div></div>`;
  $('tr-tab-geo').onclick = ev => { const r = ev.target.closest('tr[data-id]'); if (r) _trAbrir(r.dataset.id); };
  if (typeof Chart === 'undefined') return;
  const azul = _tr.cor('--blue') || '#60a5fa', acc = _tr.cor('--accent') || '#22d3a0', tinta = _tr.cor('--text3'), linha = _tr.cor('--border');
  const pE = c.est.filter(e => e.esperado?.payoff != null).map(e => ({ x: e.esperado.payoff, y: e.esperado.acerto, n: e.nome }));
  const pV = c.est.filter(e => e.payoff != null && e.acerto != null).map(e => ({ x: e.payoff, y: e.acerto, n: e.nome, poucas: (e.ops || 0) < c.min }));
  const xmax = Math.max(3, ...pE.map(p => p.x), ...pV.map(p => p.x)) * 1.1;
  const emp = Array.from({ length: 60 }, (_, i) => { const x = 0.1 + i * (xmax - 0.1) / 59; return { x, y: 1 / (1 + x) }; });
  _trCharts.push(new Chart($('tr-cv-geo'), { type: 'scatter',
    data: { datasets: [
      { label: 'Empate', data: emp, showLine: true, borderColor: tinta, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 0 },
      { label: 'Esperado', data: pE, pointRadius: 5, pointHoverRadius: 7, borderColor: azul, borderWidth: 2, backgroundColor: 'transparent' },
      { label: 'Ao vivo', data: pV, pointRadius: 5, pointHoverRadius: 7, borderWidth: 0, backgroundColor: pV.map(p => acc + (p.poucas ? '55' : 'ff')) },
      ...(st.ops && st.payoff != null ? [{ label: 'Grupo', data: [{ x: st.payoff, y: st.acerto, n: 'Grupo ' + _trUI.grupo }], pointStyle: 'rectRot', pointRadius: 8, backgroundColor: acc + (st.ops < c.min ? '55' : 'ff'), borderWidth: 0 }] : [])] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false },
      tooltip: { filter: t => t.datasetIndex > 0, callbacks: { label: t => ` ${t.raw.n} (${t.dataset.label}): acerto ${_tr.pct(t.raw.y)}, payoff ${_tr.num(t.raw.x)}` } } },
      scales: { x: { min: 0, max: xmax, title: { display: true, text: 'payoff (ganho médio ÷ perda média)', color: tinta, font: { size: 10 } }, grid: { color: linha }, ticks: { color: tinta, font: { size: 10 } } },
                y: { min: 0, max: 1, title: { display: true, text: 'acerto', color: tinta, font: { size: 10 } }, grid: { color: linha }, ticks: { color: tinta, font: { size: 10 }, callback: v => Math.round(v * 100) + '%' } } } } }));
}

function _trLinha(corpo, c) {
  const nome = id => (c.todas.find(e => e.id === id) || {}).nome || id;
  const rot = { entrou: 'Entrou', saiu: 'Saiu', marcacao: 'Marcação', alocada: 'Alocada' };
  const ev = (c.dados.eventos || []).filter(x => _trUI.grupo === 'Tudo' || x.grupo === _trUI.grupo).slice().reverse();
  corpo.innerHTML = `<div class="card gap"><div class="sh"><h2>Linha do tempo</h2><span class="pj-data">quem entrou, saiu ou ganhou marcação, e por quê</span></div>
    ${ev.length ? ev.map(x => `<div class="tr-ev"><span class="tr-evd">${_tr.fmt(x.data)}</span><span class="tr-tipo ${_alEsc(x.tipo)}">${rot[x.tipo] || _alEsc(x.tipo)}</span>
      <div><b>${_alEsc(nome(x.id))}</b>${x.grupo ? ` <span class="tr-org">${_alEsc(x.grupo)}</span>` : ''}<p>${_alEsc(x.motivo || '')}</p></div></div>`).join('')
      : '<div class="pj-data">Nenhum evento registrado neste grupo</div>'}</div>`;
}

_tr.cor = n => getComputedStyle($('page-trading')).getPropertyValue(n).trim();
{
  const pct = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  const blocoDD = linhas => {
    const d = document.createElement('div');
    d.className = 'card gap';
    d.style.marginTop = '14px';
    const t = document.createElement('table');
    t.className = 'tr-ops';
    t.innerHTML = '<thead><tr><th>Estratégia</th><th>Drawdown máximo</th><th>Drawdown médio</th></tr></thead>';
    const tb = t.appendChild(document.createElement('tbody'));
    linhas.slice().sort((a, b) => (b.esperado?.dd_max_pct ?? -1) - (a.esperado?.dd_max_pct ?? -1)).forEach(e => {
      const tr = tb.insertRow();
      [e.nome, pct(e.esperado?.dd_max_pct), pct(e.esperado?.dd_medio_pct)].forEach(v => { tr.insertCell().textContent = v; });
    });
    const h2 = document.createElement('h2');
    h2.textContent = 'Drawdown no backtest';
    const nota = document.createElement('div');
    nota.className = 'tr-nota';
    nota.textContent = linhas.some(e => e.esperado?.dd_max_pct != null)
      ? 'Backtest do ano antes da incubadora, em % da banca sobre o pico, operação a operação. O médio é a média do fundo de cada queda. Esse período serviu para escolher a estratégia, então tende a ser otimista.'
      : 'Aparece depois do próximo rastreio (rodada das 19h, ou Rodar o rastreio).';
    d.append(h2, t, nota);
    return d;
  };
  const fe = _trEstrategias;
  _trEstrategias = (corpo, c) => { fe(corpo, c); corpo.append(blocoDD(c.est || [])); };
  const ff = _trFicha;
  _trFicha = (corpo, c, e) => { ff(corpo, c, e); corpo.append(blocoDD([e])); };
}
const css = document.createElement('style');
css.textContent = "#page-trading{--bg:#f4f5f9;--bg2:#fff;--bg3:#f4f5f9;--card-glass:#fff;--ev-card:#fff;--border:#e6e8f0;--border-strong:#cfd3e0;--text:#141828;--text2:#4a5270;--text3:#687089;--accent:#2b46e0;--adim:#2b46e01a;--blue:#2b46e0;--green:#13794a;--gdim:#13794a1a;--red:#c42b41;--orange:#a85a08;--r:16px;--rs:10px;--f-mono:inherit;--f-serif:inherit;--f-sans:inherit;--ease:ease;--ease-out:ease-out}\n#page-trading{\n\n.gap{margin-bottom:22px}\n.card{\n  background:var(--card-glass);\n  backdrop-filter:blur(20px) saturate(140%);\n  -webkit-backdrop-filter:blur(20px) saturate(140%);\n  border:1px solid var(--border);\n  border-radius:var(--r);\n  padding:22px;\n  position:relative;\n  box-shadow:inset 0 1px 0 rgba(255,255,255,.035), 0 1px 2px rgba(0,0,0,.2);\n  transition:border-color .2s var(--ease-out), box-shadow .2s var(--ease-out), transform .2s var(--ease-out);\n}\n.card::before{\n  content:\"\";\n  position:absolute;inset:0;\n  border-radius:inherit;\n  background:linear-gradient(165deg,rgba(255,255,255,.05) 0%,transparent 35%);\n  pointer-events:none;\n}\n.card:hover{border-color:var(--border-strong);box-shadow:inset 0 1px 0 rgba(255,255,255,.05), 0 8px 28px rgba(0,0,0,.3), 0 0 0 1px var(--border-strong)}\n#page-evolucao .card{background:var(--ev-card);border-color:var(--ev-line);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:none}\n#page-evolucao .card::before{display:none}\n#page-evolucao .card:hover{box-shadow:none;border-color:var(--ev-line)}\n.sh{\n  display:flex;align-items:center;justify-content:space-between;\n  margin-bottom:14px;\n}\n.sh h2{margin-bottom:0}\n.empty{\n  text-align:center;\n  padding:40px 24px;\n  color:var(--text3);\n  font-size:13.5px;\n  font-family:var(--f-serif);\n  font-style:italic;\n}\n.empty .ei{width:56px;height:56px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;font-size:24px;font-style:normal;border-radius:16px;\n  background:var(--bg3);border:1px solid var(--border-strong);box-shadow:0 0 0 6px rgba(255,255,255,.018),inset 0 1px 0 rgba(255,255,255,.04);filter:grayscale(.3)}\n.card[style*=\"border-left\"]:hover{\n  box-shadow:inset 3px 0 12px -4px var(--adim),0 4px 20px rgba(0,0,0,.3);\n}\nbody.dens-airy .card{padding:28px}\nbody.dens-airy .gap{margin-bottom:28px}\nbody.dens-compact .card{padding:16px}\nbody.dens-compact .gap{margin-bottom:14px}\n@media(max-width:640px){:root{--sb:0px}.card,.stat{padding:16px}.sh{flex-wrap:wrap;gap:8px}.gap{margin-bottom:14px}.sh .btn{white-space:nowrap}.sh>div{flex-wrap:wrap;max-width:100%}.card>.btn-p{width:100%;justify-content:center}}\n.page.on .card{animation:slideUp .4s var(--ease-out) both}\n.page.on > .g2 > .card,\n.page.on > .g3 > .stat,\n.page.on > .g3 > .card,\n.page.on > .g4 > .stat{animation:slideUp .45s var(--ease-out) both}\n.page.on > .gap{animation:slideUp .5s var(--ease) both;animation-delay:.06s}\n.card[style*=\"border-left\"]{position:relative;overflow:hidden}\n.card[style*=\"border-left\"]::before{\n  content:\"\";position:absolute;\n  inset:0;\n  background:radial-gradient(circle at 0% 0%,var(--adim) 0%,transparent 40%);\n  opacity:0;transition:opacity .4s;\n  pointer-events:none;\n}\n.card[style*=\"border-left\"]:hover::before{opacity:1}\n@media (hover:hover) and (pointer:fine){.card::after{content:\"\";position:absolute;inset:-1px;border-radius:inherit;padding:1px;pointer-events:none;opacity:0;transition:opacity .35s var(--ease-out);\n    background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--glow,var(--accent)) 70%,transparent),transparent 70%);\n    -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}.card:hover::after{opacity:1}.card:hover,.stat:hover{background-image:radial-gradient(420px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--glow,var(--accent)) 6%,transparent),transparent 60%)}}\n.pj-data{font-size:10px;color:var(--text3);font-family:var(--f-mono);margin-top:8px}\n.tr-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}\n.tr-nome{font-size:14px;font-weight:700;color:var(--text)}\n.tr-org{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--text3);white-space:nowrap}\n.tr-selo{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;padding:3px 9px;border-radius:999px;border:1px solid var(--green);color:var(--green);white-space:nowrap;margin-left:8px}\n.tr-selo.zerou{border-color:var(--red);color:var(--red)}\n.tr-selo.regua{border-color:var(--orange);color:var(--orange)}\n.tr-selo.carteira{border-color:var(--blue);color:var(--blue)}\n.tr-selo.piora{border-color:var(--red);color:var(--red)}\n.tr-selo.neutra{border-color:var(--text2);color:var(--text2)}\n.tr-head{display:flex;align-items:center;margin:-6px 0 12px;font-size:11.5px;color:var(--text3);font-family:var(--f-mono);min-height:16px}\n.tr-dot{width:8px;height:8px;border-radius:50%;background:var(--text3);display:inline-block;margin-right:7px}\n.tr-dot.on{background:var(--green);box-shadow:0 0 0 3px var(--gdim)}\n.tr-pills{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:8px;scrollbar-width:none}\n.tr-pills::-webkit-scrollbar{display:none}\n.tr-pill{flex:none;min-height:36px;padding:7px 14px;border-radius:999px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;transition:border-color .15s,color .15s}\n.tr-pill:hover{color:var(--text)}\n.tr-pill.on{border-color:var(--accent);color:var(--accent);background:var(--adim)}\n.tr-pill:focus-visible,.tr-voltar:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.tr-abas{margin-bottom:14px}\n.tr-big{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}\n.tr-bc{background:var(--bg2,var(--bg3));border:1px solid var(--border);border-radius:var(--r,10px);padding:14px}\n.tr-bc span{display:block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text3)}\n.tr-bc b{display:block;font-family:var(--f-mono);font-size:22px;margin:6px 0 3px;color:var(--text)}\n.tr-bc b.tr-pos{color:var(--green)}\n.tr-bc b.tr-neg{color:var(--red)}\n.tr-bc small{display:block;font-size:11px;line-height:1.5;color:var(--text2);font-family:var(--f-mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.tr-medida:empty{min-height:0;margin:0}\n.tr-pcl{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text2);margin:-2px 0 6px}\n.tr-como{margin-top:6px}\n.tr-como summary{cursor:pointer;font-size:12px;font-weight:700;color:var(--accent);min-height:32px;display:flex;align-items:center}\n.tr-trilho{flex:none;width:90px;height:8px;border-radius:4px;background:var(--bg3);overflow:hidden}\n.tr-trilho i{display:block;height:100%;border-radius:4px}\n.tr-trilho i.p{background:var(--green)}\n.tr-trilho i.n{background:var(--red)}\n.tr-bar b{flex:none;width:96px;text-align:right}\n.tr-li2{display:block;width:100%;text-align:left;padding:10px 0;border:0;border-bottom:1px solid var(--border);background:none;color:var(--text);font:inherit;cursor:pointer}\n.tr-li2:last-child{border-bottom:0}\n.tr-li2.tr-semclique{cursor:default}\n.tr-li2:not(.tr-semclique):hover{background:var(--bg3)}\n.tr-li2:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.tr-l1{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px}\n.tr-l1>b,.tr-l1>span:last-child{font-family:var(--f-mono);white-space:nowrap}\n.tr-l1 small{font-size:11px;opacity:.8}\n.tr-l2{display:block;font-size:11.5px;color:var(--text3);margin-top:4px;line-height:1.5}\n.tr-l2 .tr-pc{margin-left:4px}\n.tr-li2.tr-atual .tr-l1>b{color:var(--accent)}\n@media(max-width:640px){.tr-curva{height:210px}.tr-leg{gap:10px;font-size:10.5px}.tr-trilho{width:56px}.tr-bar b{width:84px}}\n@media(max-width:640px){.tr-big{grid-template-columns:repeat(2,minmax(0,1fr))}.tr-bc b{font-size:18px}}\n.tr-curva{position:relative;height:240px;margin-top:8px;touch-action:pan-y}\n.tr-barras{position:relative;height:64px;margin-top:2px}\n.tr-medida{font-size:12px;color:var(--text2);font-family:var(--f-mono);min-height:18px;margin-top:6px}\n.tr-nota{font-size:11.5px;color:var(--text3);line-height:1.45;margin-top:8px}\n.tr-faixa1,.tr-faixa2{display:inline-block;width:14px;height:9px;border-radius:2px;background:var(--blue);opacity:.35}\n.tr-faixa2{opacity:.16}\n.tr-wrap{overflow-x:auto;margin-top:8px;-webkit-overflow-scrolling:touch}\n.tr-tab{width:100%;border-collapse:collapse;font-size:12px}\n.tr-tab th{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--text3);text-align:right;padding:8px 6px;border-bottom:1px solid var(--border);white-space:nowrap;cursor:pointer;user-select:none}\n.tr-tab td{padding:9px 6px;border-bottom:1px solid var(--border);text-align:right;font-family:var(--f-mono);white-space:nowrap}\n.tr-tab th:first-child,.tr-tab td:first-child{text-align:left}\n.tr-tab tbody tr{cursor:pointer}\n.tr-tab tbody tr:hover,.tr-tab tbody tr:focus-visible{background:var(--bg3);outline:none}\n.tr-tab tbody tr.tr-semclique{cursor:default}\n.tr-tab tbody tr.tr-semclique:hover{background:none}\n.tr-tab tr.tr-atual td:first-child{color:var(--accent);font-weight:700}\n.tr-tn{font-family:var(--f-sans,inherit)!important}\n.tr-tn .tr-selo{margin-left:6px}\n.tr-busca{width:100%;margin-top:8px;padding:10px 12px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg3);color:var(--text);font:inherit;font-size:16px}\n.tr-poucas{opacity:.45}\n.tr-pc{display:inline-block;padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:700;border:1px solid var(--border);color:var(--text2);font-family:var(--f-mono)}\n.tr-pc.amar{border-color:var(--orange);color:var(--orange)}\n.tr-pc.verm{border-color:var(--red);color:var(--red)}\n.tr-2col{display:grid;grid-template-columns:1fr 1fr;gap:14px}\n@media(max-width:760px){.tr-2col{grid-template-columns:1fr}}\n.tr-bar{display:flex;align-items:center;gap:8px;font-size:12px;margin-top:7px}\n.tr-bar i{flex:none;height:8px;border-radius:4px}\n.tr-bar b{font-family:var(--f-mono);font-size:11.5px;white-space:nowrap}\n.tr-bn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text2)}\n.tr-ad{padding:11px 0;border-bottom:1px solid var(--border);cursor:pointer}\n.tr-ad:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.tr-adn{display:flex;align-items:center;gap:8px;font-size:12.5px}\n.tr-adb{display:grid;grid-template-columns:64px 1fr 42px;align-items:center;gap:8px;font-size:10.5px;color:var(--text3);margin-top:6px}\n.tr-adb i{display:block;height:7px;border-radius:4px;background:var(--accent);max-width:100%}\n.tr-adb.esp i{background:var(--blue);opacity:.6}\n.tr-adb b{font-family:var(--f-mono);font-size:11px;color:var(--text2);text-align:right}\n.tr-adm{font-size:11px;color:var(--text3);margin-top:6px;font-family:var(--f-mono)}\n.tr-sq{display:inline-flex;gap:3px}\n.tr-sq i{width:11px;height:11px;border-radius:2px;background:var(--bg3);border:1px solid var(--border)}\n.tr-sq i.p{background:var(--green);border-color:transparent}\n.tr-sq i.n{background:var(--red);border-color:transparent}\n.tr-sp{width:120px;height:32px;color:var(--blue);vertical-align:middle}\n.tr-filtros{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}\n.tr-filtros select{width:auto;flex:0 1 auto;min-height:36px;padding:6px 10px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg3);color:var(--text);font:inherit;font-size:12.5px;max-width:100%}\n.tr-mapa{position:relative;height:280px;margin-top:10px}\n.tr-geo{position:relative;height:320px;margin-top:8px}\n.tr-bola{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid var(--text3)}\n.tr-bola.p{background:var(--green);border-color:var(--green)}\n.tr-bola.n{background:var(--red);border-color:var(--red)}\n.tr-bola.anel{background:transparent;border-color:var(--blue)}\n.tr-bola.cheia{background:var(--accent);border-color:var(--accent)}\n.tr-dia{margin-top:14px}\n.tr-dia h3{font-size:12px;font-weight:700;color:var(--text2);display:flex;justify-content:space-between;font-family:var(--f-mono);margin:0}\n.tr-ev{display:grid;grid-template-columns:52px 92px 1fr;gap:10px;padding:11px 0;border-bottom:1px solid var(--border);font-size:12.5px;align-items:start}\n.tr-evd{font-family:var(--f-mono);color:var(--text3);padding-top:2px}\n.tr-tipo{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;padding:3px 8px;border-radius:999px;border:1px solid;justify-self:start}\n.tr-tipo.entrou{color:var(--green)}\n.tr-tipo.saiu{color:var(--red)}\n.tr-tipo.marcacao{color:var(--orange)}\n.tr-tipo.alocada{color:var(--blue)}\n.ca-gauge{height:10px;border-radius:5px;background:var(--bg3);overflow:hidden;margin-top:8px}\n.ca-gauge i{display:block;height:100%;border-radius:5px;background:var(--green)}\n.ca-gauge i.alto{background:var(--orange)}\n.ca-gauge i.max{background:var(--red)}\n.ca-sems{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:11.5px;color:var(--text2)}\n.ca-sem{display:inline-flex;align-items:center;gap:5px;font-family:var(--f-mono)}\n.ca-sem i{width:9px;height:9px;border-radius:50%;background:var(--text3);flex:none}\n.ca-ex{font-size:11.5px;color:var(--text3);margin-top:14px;line-height:1.45}\n.tr-ev p{margin:3px 0 0;color:var(--text2);font-size:12px;line-height:1.45;white-space:normal}\n.tr-ev .tr-org{margin-left:6px}\n.tr-voltar{min-height:40px;padding:8px 14px;border-radius:var(--rs);border:1px solid var(--border);background:var(--bg3);color:var(--accent);font:inherit;font-weight:700;font-size:13px;cursor:pointer;margin-bottom:12px}\n@media(max-width:640px){.tr-ev{grid-template-columns:48px 1fr}.tr-ev .tr-tipo{grid-column:2;grid-row:1}.tr-ev>div{grid-column:2}}\n.tr-rent{font-size:12px;color:var(--text2);margin-top:8px}\n.tr-banca{font-size:28px;font-weight:800;font-family:var(--f-mono);margin-top:8px;color:var(--text)}\n.tr-var{font-size:13px;font-weight:700;font-family:var(--f-mono)}\n.tr-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}\n.tr-kpi{background:var(--bg3);border:1px solid var(--border);border-radius:var(--rs);padding:8px}\n.tr-kpi b{display:block;font-size:13px;font-family:var(--f-mono);color:var(--text)}\n.tr-kpi span{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--text3)}\n.tr-desc{font-size:12px;color:var(--text2);margin-top:10px;line-height:1.45}\n.tr-ops{width:100%;border-collapse:collapse;margin-top:10px;font-size:11.5px}\n.tr-ops td,.tr-ops th{padding:4px 3px;border-bottom:1px solid var(--border);text-align:left;font-family:var(--f-mono)}\n.tr-ops th{font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;font-family:inherit}\n.tr-pos{color:var(--green)}\n.tr-neg{color:var(--red)}\n.tr-meta{font-size:11px;color:var(--text3);margin-top:3px;font-family:var(--f-mono)}\n.tr-sec{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text3);margin-top:14px}\n.tr-k3{grid-template-columns:repeat(3,1fr);margin-top:6px}\n.tr-evo{position:relative;height:170px;margin-top:6px}\n.tr-leg{display:flex;flex-wrap:wrap;gap:12px;font-size:11px;color:var(--text2);margin-top:12px}\n.tr-leg span{display:flex;align-items:center;gap:6px}\n.tr-li{display:inline-block;width:14px;border-top:2px solid var(--blue)}\n.tr-li-reg{border-top:2px dashed var(--text3)}\n.tr-li-ini{border-top:1px solid var(--text3);opacity:.6}\n.tr-cmp td:first-child{font-family:inherit;color:var(--text2)}\n.tr-aviso{font-size:11.5px;color:var(--orange,#fb923c);margin-top:10px}\n.tr-hist{margin-top:12px}\n.tr-hist summary{cursor:pointer;font-size:12px;font-weight:700;color:var(--accent);padding:6px 0;min-height:32px}\n@media(max-width:640px){.tr-kpis{grid-template-columns:repeat(2,1fr)}.tr-k3{grid-template-columns:repeat(3,1fr)}.tr-rrow{grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr))}.tr-ropt{display:none}}\n\n}\n\n#page-trading[hidden]{display:none}\n#page-trading .tr-pills{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px}\n#page-trading .tr-pill{flex:0 0 auto;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--border);background:#fff;font-size:13px;font-weight:700;color:var(--text3)}\n#page-trading .tr-pill.on{background:var(--text);border-color:var(--text);color:#fff}\n#page-trading .card{background:#fff;border-radius:20px;padding:14px;margin-bottom:12px}\n#page-trading .sh{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px}\n#page-trading h2{margin:0;font-size:15px}\n#page-trading .tr-wrap{overflow-x:auto}\n";
document.head.append(css);
const grafico = () => window.Chart ? Promise.resolve() : new Promise(ok => {
  const s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';
  s.onload = s.onerror = ok;   // sem o gráfico, os números continuam aparecendo
  document.head.append(s);
});
// busca(): () => Promise com o valor da chave trading_estrategias. Relê no máximo a cada 10 min (o rastreio roda 1x por noite).
return async function mostrar(busca) {
  if (_buscando || Date.now() - _lido < 600000) return;
  _buscando = true;
  if (!_rastreio) $('tr-corpo').textContent = 'Carregando as estratégias…';
  try {
    const [dados] = await Promise.all([busca(), grafico()]);
    _rastreio = dados; _lido = Date.now(); renderTrading();
  } catch (e) {
    if (!_rastreio) $('tr-corpo').textContent = 'Não consegui ler as estratégias agora. Vou tentar de novo sozinho.';
  } finally { _buscando = false; }
};
})();
