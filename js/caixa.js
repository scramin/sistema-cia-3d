// CiA Collectibles 3D - Aba Caixa: venda rápida, lançamentos, taxas, gráfico, relatório do mês e planilha (CSV).

function atualizarDropdownVendaEstoque() {
    const sel = document.getElementById('vendaSelectProduto');
    if (!sel) return;
    let optionsHtml = '<option value="">-- Selecionar do Estoque --</option>';
    window.estoqueSalvo.forEach(i => {
        optionsHtml += `<option value="${i.sku}">${esc(i.sku)} - ${esc(i.nome)} (${esc(i.material)} / ${esc(i.cor)}) [Disponível: ${i.stock}]</option>`;
    });
    sel.innerHTML = optionsHtml;
}

function preencherVendaPorSKU() {
    const skuInput = document.getElementById('vendaSkuInput').value.trim();
    const sel = document.getElementById('vendaSelectProduto');
    if (skuInput.length === 4) {
        const item = window.estoqueSalvo.find(i => i.sku === skuInput);
        if (item) {
            sel.value = item.sku;
            preencherDadosVendaItem(item);
        }
    }
}

function selecionarProdutoEstoqueDropdown() {
    const sku = document.getElementById('vendaSelectProduto').value;
    const skuInput = document.getElementById('vendaSkuInput');
    skuInput.value = sku; // Sem produto escolhido, limpa o SKU para não dar baixa por engano
    if (sku) {
        const item = window.estoqueSalvo.find(i => i.sku === sku);
        if (item) {
            preencherDadosVendaItem(item);
        }
    }
}

function preencherDadosVendaItem(item) {
    document.getElementById('caixaTipo').value = 'entrada';
    document.getElementById('caixaCategoria').value = 'Vendas';
    document.getElementById('caixaDesc').value = `Venda SKU ${item.sku}: ${item.nome} (${item.material} - ${item.cor})`;
    calcularTotalVendaSKU();
}

function calcularTotalVendaSKU() {
    const sku = document.getElementById('vendaSkuInput').value.trim();
    const qtd = parseInt(document.getElementById('vendaQtd').value) || 1;
    const item = window.estoqueSalvo.find(i => i.sku === sku);
    if (item && item.preco) {
        document.getElementById('caixaValor').value = (item.preco * qtd).toFixed(2);
        atualizarResumoTaxaCaixa();
    }
}
function lembrarVendaRapidaAberta() { try { localStorage.setItem('vrAberta', document.getElementById('vrBox').open ? '1' : '0'); } catch (_) {} }
function lembrarLocalVenda() { try { localStorage.setItem('vrLocal', document.getElementById('vrLocal').value.trim()); } catch (_) {} }

function renderizarVendaRapida() {
    // Mais vendidos nos últimos 30 dias aparecem primeiro.
    const limite = obterDataLocalISO(new Date(Date.now() - 30 * 86400000)), vendidos = {};
    window.fluxoCaixa.forEach(t => { if (t.skuVenda && t.data >= limite) vendidos[t.skuVenda] = (vendidos[t.skuVenda] || 0) + (Number(t.qtdVendida) || 0); });
    const busca = normalizar(document.getElementById('vrBusca').value);
    const prods = window.estoqueSalvo
        .filter(i => !busca || normalizar(`${i.sku} ${i.nome} ${i.cor} ${i.material}`).includes(busca))
        .sort((a, b) => (vendidos[b.sku] || 0) - (vendidos[a.sku] || 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const kits = (window.kits || []).filter(k => !busca || normalizar(k.nome).includes(busca));
    const uso = usoDoCarrinho();
    const botoesKits = kits.map(k => {
        const noCarrinho = window.carrinhoKits[k.id] || 0, livre = kitsDisponiveis(k, uso);
        return `<button class="vr-prod vr-kit ${noCarrinho ? 'no-carrinho' : ''}" onclick="adicionarKitAoCarrinho(${k.id})" ${livre <= 0 ? 'disabled' : ''}>
            ${noCarrinho ? `<span class="vr-qtd">${noCarrinho}</span>` : ''}
            <span class="vr-selo">🎁 KIT</span><strong>${esc(k.nome)}</strong><br>
            <span style="color:var(--accent); font-weight:bold;">${formatarMoeda(k.preco)}</span> <span style="font-size:11px; color:var(--text-muted);">· ${livre} disp.</span></button>`;
    }).join('');
    const botoesProdutos = prods.map(i => {
        const noCarrinho = window.carrinho[i.sku] || 0, livre = (Number(i.stock) || 0) - (uso[i.sku] || 0);
        return `<button class="vr-prod ${noCarrinho ? 'no-carrinho' : ''}" onclick="adicionarAoCarrinho('${i.sku}')" ${livre <= 0 ? 'disabled' : ''}>
            ${noCarrinho ? `<span class="vr-qtd">${noCarrinho}</span>` : ''}
            ${i.fotoEm ? `<div class="vr-foto">${miniaturaProduto(i, 200)}</div>` : ''}
            <strong>${esc(i.nome)}</strong><br><span style="color:var(--text-muted);">${esc(i.cor)}</span><br>
            <span style="color:var(--accent); font-weight:bold;">${formatarMoeda(Number(i.preco) || 0)}</span> <span style="font-size:11px; color:var(--text-muted);">· ${Math.max(0, livre)} un.</span></button>`;
    }).join('');
    document.getElementById('vrProdutos').innerHTML = (botoesKits + botoesProdutos) || `<div class="empty-state">${window.estoqueSalvo.length ? 'Nenhum produto encontrado.' : 'Cadastre produtos na aba Estoque.'}</div>`;
    carregarFotosEstoqueVisiveis();
    renderizarCarrinho();
    renderizarResumoDia();
}

// Peças que a venda em montagem já está usando (produtos avulsos + peças dos kits).
function usoDoCarrinho() {
    const uso = { ...window.carrinho };
    Object.entries(window.carrinhoKits || {}).forEach(([id, n]) => {
        const k = (window.kits || []).find(x => String(x.id) === String(id)); if (!k) return;
        produtosDoKit(k).forEach(p => { uso[p.sku] = (uso[p.sku] || 0) + p.qtd * n; });
    });
    return uso;
}

function adicionarKitAoCarrinho(id) {
    const k = window.kits.find(x => x.id === id); if (!k) return;
    if (kitsDisponiveis(k, usoDoCarrinho()) < 1) { avisar(`Não há peças suficientes no estoque para mais um kit "${k.nome}".`); return; }
    window.carrinhoKits[id] = (window.carrinhoKits[id] || 0) + 1;
    renderizarVendaRapida();
}

function mudarQtdKit(id, delta) {
    const k = window.kits.find(x => x.id === id);
    if (delta > 0 && (!k || kitsDisponiveis(k, usoDoCarrinho()) < 1)) { avisar('Não há peças suficientes para mais um kit.'); return; }
    const nova = (window.carrinhoKits[id] || 0) + delta;
    if (nova <= 0) delete window.carrinhoKits[id]; else window.carrinhoKits[id] = nova;
    renderizarVendaRapida();
}

function adicionarAoCarrinho(sku) {
    const item = window.estoqueSalvo.find(i => i.sku === sku); if (!item) return;
    if ((usoDoCarrinho()[sku] || 0) >= (Number(item.stock) || 0)) { avisar(`Só há ${item.stock} un. de ${item.nome} em estoque.`); return; }
    window.carrinho[sku] = (window.carrinho[sku] || 0) + 1;
    renderizarVendaRapida();
}

function mudarQtdCarrinho(sku, delta) {
    const item = window.estoqueSalvo.find(i => i.sku === sku);
    const nova = (window.carrinho[sku] || 0) + delta;
    if (item && delta > 0 && (usoDoCarrinho()[sku] || 0) + delta > (Number(item.stock) || 0)) { avisar(`Só há ${item.stock} un. em estoque.`); return; }
    if (nova <= 0) delete window.carrinho[sku]; else window.carrinho[sku] = nova;
    renderizarVendaRapida();
}

function adicionarAvulso() {
    const nome = document.getElementById('vrAvulsoNome').value.trim();
    const valor = parseFloat(document.getElementById('vrAvulsoValor').value);
    if (!nome) { avisar('Informe o nome do item.'); return; }
    if (isNaN(valor) || valor <= 0) { avisar('Informe o valor do item.'); return; }
    window.avulsos.push({ nome, valor });
    document.getElementById('vrAvulsoNome').value = ''; document.getElementById('vrAvulsoValor').value = '';
    renderizarCarrinho();
}

function removerAvulso(idx) { window.avulsos.splice(idx, 1); renderizarCarrinho(); }

// Monta as linhas da venda e os totais (desconto repartido proporcionalmente).
function montarVenda() {
    // Produto ou kit excluído (ou kit com produto excluído) sai do carrinho.
    Object.keys(window.carrinho).forEach(sku => { if (!window.estoqueSalvo.some(i => i.sku === sku)) delete window.carrinho[sku]; });
    Object.keys(window.carrinhoKits).forEach(id => { const k = (window.kits || []).find(x => String(x.id) === id); if (!k || produtosDoKit(k).some(p => !p.item)) delete window.carrinhoKits[id]; });
    // "exibicao" = o que aparece no carrinho; "linhas" = o que vai para o Caixa (um lançamento por produto).
    const exibicao = [], linhas = [];
    Object.entries(window.carrinho).forEach(([sku, qtd]) => {
        const i = window.estoqueSalvo.find(x => x.sku === sku);
        const l = { sku, qtd, nome: i.nome, cor: i.cor, bruto: (Number(i.preco) || 0) * qtd, custo: i.custo };
        exibicao.push(l); linhas.push(l);
    });
    Object.entries(window.carrinhoKits).forEach(([id, n]) => {
        const k = window.kits.find(x => String(x.id) === id), partes = produtosDoKit(k);
        exibicao.push({ kit: k.id, qtd: n, nome: k.nome, bruto: k.preco * n, partes });
        // O preço do kit é repartido entre as peças pelo preço normal de cada uma (para o ranking e o lucro).
        const base = partes.reduce((s, p) => s + (Number(p.item.preco) || 0) * p.qtd, 0);
        partes.forEach(p => linhas.push({ sku: p.sku, qtd: p.qtd * n, nome: p.item.nome, cor: p.item.cor, custo: p.item.custo, kitNome: k.nome,
            bruto: k.preco * n * (base > 0 ? (Number(p.item.preco) || 0) * p.qtd / base : 1 / partes.length) }));
    });
    window.avulsos.forEach((a, idx) => { const l = { avulso: idx, qtd: 1, nome: a.nome, bruto: a.valor }; exibicao.push(l); linhas.push(l); });
    const subtotal = linhas.reduce((s, l) => s + l.bruto, 0);
    const desconto = Math.min(subtotal, Math.max(0, parseFloat(document.getElementById('vrDesconto').value) || 0));
    const total = Math.round((subtotal - desconto) * 100) / 100;
    const forma = document.getElementById('vrForma').value || 'sem_taxa';
    return { linhas, exibicao, subtotal, desconto, total, forma, taxa: calcularTaxaPara(total, forma) };
}

function renderizarCarrinho() {
    const sel = document.getElementById('vrForma');
    const formaAtual = sel.value || 'sem_taxa';
    sel.innerHTML = Object.entries(TAXAS_MERCADO_PAGO).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    sel.value = formaAtual;
    const v = montarVenda();
    document.getElementById('vrCarrinho').innerHTML = v.exibicao.length ? v.exibicao.map(l => l.kit
        ? `<div class="vr-linha"><button onclick="mudarQtdKit(${l.kit}, -1)" aria-label="Menos">−</button><strong style="min-width:22px; text-align:center;">${l.qtd}</strong><button onclick="mudarQtdKit(${l.kit}, 1)" aria-label="Mais">+</button><span style="flex:1;">🎁 ${esc(l.nome)} <span style="color:var(--text-muted); font-size:12px;">${l.partes.map(p => `${p.qtd}x ${esc(p.item.nome)}`).join(' + ')}</span></span><span>${formatarMoeda(l.bruto)}</span></div>`
        : l.sku
        ? `<div class="vr-linha"><button onclick="mudarQtdCarrinho('${l.sku}', -1)" aria-label="Menos">−</button><strong style="min-width:22px; text-align:center;">${l.qtd}</strong><button onclick="mudarQtdCarrinho('${l.sku}', 1)" aria-label="Mais">+</button><span style="flex:1;">${esc(l.nome)} <span style="color:var(--text-muted); font-size:12px;">${esc(l.cor)}</span></span><span>${formatarMoeda(l.bruto)}</span></div>`
        : `<div class="vr-linha"><button onclick="removerAvulso(${l.avulso})" aria-label="Remover" style="background:var(--danger);">X</button><span style="flex:1;">${esc(l.nome)} <span style="color:var(--text-muted); font-size:12px;">sem SKU</span></span><span>${formatarMoeda(l.bruto)}</span></div>`).join('')
        : '<div class="empty-state" style="padding:15px;">Toque nos produtos para montar a venda.</div>';
    const taxaTxt = v.taxa.taxaPercentual > 0 && v.total > 0 ? `<div style="font-size:12px; color:var(--text-muted); font-weight:normal;">Taxa ${formatarMoeda(v.taxa.taxaValor)} · entra ${formatarMoeda(v.taxa.valorLiquido)}</div>` : '';
    document.getElementById('vrTotal').innerHTML = `${v.desconto > 0 ? `<div style="font-size:12px; color:var(--text-muted); font-weight:normal;">Subtotal ${formatarMoeda(v.subtotal)} − desconto ${formatarMoeda(v.desconto)}</div>` : ''}Total: <span style="color:var(--accent);">${formatarMoeda(v.total)}</span>${taxaTxt}`;
}

function limparCarrinho() {
    window.carrinho = {}; window.carrinhoKits = {}; window.avulsos = [];
    document.getElementById('vrDesconto').value = '0';
    renderizarVendaRapida();
}

function finalizarVendaRapida() {
    const v = montarVenda();
    if (!v.exibicao.length) { avisar('Adicione pelo menos um produto.'); return; }
    if (v.total <= 0) { avisar('O total da venda precisa ser maior que zero.'); return; }
    const baixa = {};
    v.linhas.forEach(l => { if (l.sku) baixa[l.sku] = (baixa[l.sku] || 0) + l.qtd; });
    for (const [sku, qtd] of Object.entries(baixa)) {
        const item = window.estoqueSalvo.find(i => i.sku === sku);
        if (item && qtd > (Number(item.stock) || 0)) { avisar(`Estoque insuficiente: ${item.nome} tem ${item.stock} un.`); renderizarVendaRapida(); return; }
    }
    const vendaId = Date.now(), data = obterDataLocalISO(), canal = document.getElementById('vrLocal').value.trim() || 'Feira';
    const fator = v.subtotal > 0 ? v.total / v.subtotal : 0;
    let restante = v.total;
    const updates = {};
    v.linhas.forEach((l, idx) => {
        // A última linha fica com a sobra do arredondamento, para a soma bater com o total.
        const bruto = idx === v.linhas.length - 1 ? Math.round(restante * 100) / 100 : Math.round(l.bruto * fator * 100) / 100;
        restante -= bruto;
        const r = calcularTaxaPara(bruto, v.forma);
        const id = vendaId + idx;
        const t = {
            id, data, tipo: 'entrada', categoria: 'Vendas',
            descricao: `${canal}: ${l.qtd}x ${l.nome}${l.cor ? ` (${l.cor})` : ''}${l.kitNome ? ` [kit ${l.kitNome}]` : ''}${v.desconto > 0 ? ' c/ desconto' : ''}`,
            valor: r.valorLiquido, valorBruto: bruto, formaPagamento: r.metodo, formaPagamentoLabel: r.label,
            taxaPercentual: r.taxaPercentual, taxaValor: r.taxaValor,
            skuVenda: l.sku || '', qtdVendida: l.sku ? l.qtd : 0, vendaId, canal
        };
        if (l.sku && typeof l.custo === 'number') { t.custoUnit = l.custo; t.custoTotal = l.custo * l.qtd; }
        updates[`caixa/${id}`] = t;
    });
    Object.entries(baixa).forEach(([sku, qtd]) => { updates[`estoque/${sku}/stock`] = somarNaNuvem(-qtd); });
    gravarComTrava('btnFinalizarVenda', updates, () => {
        limparCarrinho();
        const caixa = document.getElementById('vrUltima');
        caixa.style.display = 'block';
        caixa.innerHTML = `✅ Venda registrada: <strong>${formatarMoeda(v.total)}</strong> (${esc(TAXAS_MERCADO_PAGO[v.forma].label)}). <button class="btn-backup" style="flex:none; padding:5px 10px; margin-left:6px;" onclick="desfazerVenda(${vendaId})">↩️ Desfazer</button>`;
    });
}

function desfazerVenda(vendaId) {
    const ts = window.fluxoCaixa.filter(t => t.vendaId === vendaId);
    if (!ts.length) { document.getElementById('vrUltima').style.display = 'none'; return; }
    const total = ts.reduce((s, t) => s + (Number(t.valorBruto) || 0), 0);
    if (!confirm(`Desfazer a venda de ${formatarMoeda(total)}? Os produtos voltam ao estoque.`)) return;
    const updates = {}, devolver = {};
    ts.forEach(t => {
        updates[`caixa/${t.id}`] = null; if (t.anexoEm) updates[`imagens/caixa/${t.id}`] = null;
        if (t.skuVenda && t.qtdVendida > 0) devolver[t.skuVenda] = (devolver[t.skuVenda] || 0) + Number(t.qtdVendida);
    });
    Object.entries(devolver).forEach(([sku, qtd]) => {
        const item = window.estoqueSalvo.find(i => i.sku === sku);
        if (item) updates[`estoque/${sku}/stock`] = somarNaNuvem(qtd);
    });
    db.ref().update(updates).then(() => { document.getElementById('vrUltima').style.display = 'none'; })
        .catch(err => avisar('Erro ao desfazer: ' + err.message));
}

// Para conferir o dinheiro no fim do dia.
function renderizarResumoDia() {
    const hoje = obterDataLocalISO();
    const ts = window.fluxoCaixa.filter(t => t.vendaId && t.data === hoje);
    const el = document.getElementById('vrResumoDia');
    if (!ts.length) { el.innerHTML = '📅 <strong>Hoje:</strong> nenhuma venda rápida ainda.'; return; }
    const vendas = new Set(ts.map(t => t.vendaId)).size;
    const pecas = ts.reduce((s, t) => s + (Number(t.qtdVendida) || 0), 0);
    const bruto = ts.reduce((s, t) => s + (Number(t.valorBruto) || 0), 0);
    const liquido = ts.reduce((s, t) => s + (Number(t.valor) || 0), 0);
    const porForma = {};
    ts.forEach(t => { const k = t.formaPagamentoLabel || '-'; porForma[k] = (porForma[k] || 0) + (Number(t.valorBruto) || 0); });
    el.innerHTML = `📅 <strong>Hoje:</strong> ${vendas} venda(s) · ${pecas} peça(s) com SKU · <strong style="color:var(--accent);">${formatarMoeda(bruto)}</strong> (líquido ${formatarMoeda(liquido)})<br>`
        + Object.entries(porForma).map(([k, v]) => `<span style="display:inline-block; margin:4px 10px 0 0;">${esc(k)}: <strong>${formatarMoeda(v)}</strong></span>`).join('');
}

// --- RELATÓRIO DO MÊS ---
function nomeMes(chave) {
    const [a, m] = chave.split('-').map(Number);
    return new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}
function mesAnterior(chave) {
    const [a, m] = chave.split('-').map(Number);
    const d = new Date(a, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function mesDoTimestamp(ms) { return ms ? obterDataLocalISO(new Date(ms)).slice(0, 7) : ''; }

// Números de um mês a partir dos lançamentos do Caixa e das encomendas.
function calcularMes(chave) {
    const ts = window.fluxoCaixa.filter(t => (t.data || '').startsWith(chave));
    const ent = ts.filter(t => t.tipo === 'entrada'), sai = ts.filter(t => t.tipo === 'saida');
    const soma = (l, f) => l.reduce((s, t) => s + (Number(f(t)) || 0), 0);
    const bruto = soma(ent, t => t.valorBruto ?? t.valor), liquido = soma(ent, t => t.valor), taxas = soma(ent, t => t.taxaValor);
    const saidas = soma(sai, t => t.valor);
    const vendas = ent.filter(t => t.categoria === 'Vendas');
    // Uma venda = uma venda rápida, um pagamento avulso ou uma encomenda paga no mês.
    const grupos = new Set(vendas.map(t => t.vendaId ? 'v' + t.vendaId : t.encomendaId ? 'e' + t.encomendaId : 't' + t.id));
    const comSku = vendas.filter(t => t.skuVenda);
    const comCusto = comSku.filter(t => typeof t.custoTotal === 'number');
    const produtos = {};
    comSku.forEach(t => {
        const p = produtos[t.skuVenda] = produtos[t.skuVenda] || { sku: t.skuVenda, qtd: 0, receita: 0 };
        p.qtd += Number(t.qtdVendida) || 0; p.receita += Number(t.valor) || 0;
    });
    const porCanal = {}, porForma = {}, porCategoria = {};
    ent.forEach(t => {
        const canal = t.vendaId ? (t.canal || 'Venda rápida') : t.encomendaId ? 'Encomendas' : (t.categoria === 'Vendas' ? 'Outras vendas' : 'Outras entradas');
        porCanal[canal] = (porCanal[canal] || 0) + (Number(t.valorBruto ?? t.valor) || 0);
        const forma = t.formaPagamentoLabel || 'Não informado';
        porForma[forma] = (porForma[forma] || 0) + (Number(t.valorBruto ?? t.valor) || 0);
    });
    sai.forEach(t => { porCategoria[t.categoria || 'Outros'] = (porCategoria[t.categoria || 'Outros'] || 0) + (Number(t.valor) || 0); });
    return {
        bruto, liquido, taxas, saidas, saldo: liquido - saidas,
        nVendas: grupos.size, pecas: soma(comSku, t => t.qtdVendida),
        ticket: grupos.size ? soma(vendas, t => t.valorBruto ?? t.valor) / grupos.size : 0,
        lucroProdutos: soma(comCusto, t => t.valor) - soma(comCusto, t => t.custoTotal),
        semCusto: comSku.length - comCusto.length,
        produtos: Object.values(produtos).sort((a, b) => b.qtd - a.qtd || b.receita - a.receita),
        porCanal, porForma, porCategoria,
        encNovas: window.encomendas.filter(e => mesDoTimestamp(e.criadoEm) === chave).length,
        encEntregues: window.encomendas.filter(e => e.etapa === 'entregue' && mesDoTimestamp(e.etapaEm) === chave).length
    };
}

function abrirRelatorio() {
    const atual = obterDataLocalISO().slice(0, 7);
    const meses = [...new Set([...window.fluxoCaixa.map(t => (t.data || '').slice(0, 7)).filter(Boolean), atual])].sort().reverse();
    const filtro = document.getElementById('filtroMesCaixa').value;
    const sel = document.getElementById('relMes');
    sel.innerHTML = meses.map(m => `<option value="${m}">📅 ${nomeMes(m)}</option>`).join('') + (window.historicoCompleto ? '' : '<option value="__antigos">📂 Meses anteriores...</option>');
    sel.value = meses.includes(filtro) ? filtro : atual;
    renderizarRelatorio();
    document.getElementById('modalRelatorio').style.display = 'block';
    document.getElementById('modalRelatorio').scrollTop = 0;
    document.body.style.overflow = 'hidden';
}

function fecharRelatorio() {
    document.getElementById('modalRelatorio').style.display = 'none';
    document.body.style.overflow = '';
}

function imprimirRelatorio() {
    document.body.classList.add('imprimindo-relatorio');
    const tirar = () => { document.body.classList.remove('imprimindo-relatorio'); window.removeEventListener('afterprint', tirar); };
    window.addEventListener('afterprint', tirar);
    window.print();
    setTimeout(tirar, 1000);
}

function renderizarRelatorio() {
    if (document.getElementById('relMes').value === '__antigos') {
        document.getElementById('relMes').value = obterDataLocalISO().slice(0, 7);
        carregarHistoricoCompleto().then(() => { const atual = document.getElementById('relMes').value; abrirRelatorio(); document.getElementById('relMes').value = atual; renderizarRelatorio(); });
    }
    const chave = document.getElementById('relMes').value;
    const ant = mesAnterior(chave), m = calcularMes(chave), p = calcularMes(ant);
    const nomeAnt = nomeMes(ant).split(' ')[0];
    const variacao = (atual, antes) => {
        if (!antes) return '';
        const v = (atual - antes) / Math.abs(antes) * 100;
        return `<span class="var" style="color:${v >= 0 ? '#0a8a4a' : '#c62828'};">${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(0)}% vs ${nomeAnt}</span>`;
    };
    const num = (rot, val, extra = '', cor = '#222') => `<div class="rel-num"><small>${rot}</small><strong style="color:${cor};">${val}</strong>${extra ? `<div>${extra}</div>` : ''}</div>`;
    const tabela = (cab, linhas, vazio) => linhas.length
        ? `<table class="rel-tabela"><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : `<p class="rel-vazio">${vazio}</p>`;
    const ordenar = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]);
    const nomeProduto = sku => { const i = window.estoqueSalvo.find(x => String(x.sku) === String(sku)); return i ? `${esc(i.nome)} <span style="color:#888;">${esc(i.cor)}</span>` : `SKU ${esc(sku)}`; };

    // Frases simples com o que mais importa no mês.
    const destaques = [];
    if (m.bruto === 0 && m.saidas === 0) destaques.push('Nenhum lançamento neste mês ainda.');
    else {
        if (p.bruto > 0) { const v = (m.bruto - p.bruto) / p.bruto * 100; destaques.push(`Você faturou <strong>${formatarMoeda(m.bruto)}</strong>, ${Math.abs(v).toFixed(0)}% ${v >= 0 ? 'a mais' : 'a menos'} que em ${nomeAnt}.`); }
        else destaques.push(`Você faturou <strong>${formatarMoeda(m.bruto)}</strong> no mês.`);
        destaques.push(m.saldo >= 0 ? `Sobrou <strong>${formatarMoeda(m.saldo)}</strong> depois das despesas e taxas. 👍` : `As saídas passaram as entradas em <strong>${formatarMoeda(-m.saldo)}</strong>. Vale olhar as despesas abaixo.`);
        if (m.produtos[0]) destaques.push(`Produto campeão: <strong>${nomeProduto(m.produtos[0].sku)}</strong> (${m.produtos[0].qtd} un.).`);
        const maiorSaida = ordenar(m.porCategoria)[0];
        if (maiorSaida) destaques.push(`Maior despesa: <strong>${esc(maiorSaida[0])}</strong> (${formatarMoeda(maiorSaida[1])}).`);
        const meta = Number(window.config.metaMensal) || 0, vendMes = vendasDoMes(chave);
        if (meta > 0) destaques.push(vendMes >= meta ? `🎯 Meta de ${formatarMoeda(meta)} <strong>batida</strong> (${Math.round(vendMes / meta * 100)}%).` : `🎯 Vendas chegaram a <strong>${Math.round(vendMes / meta * 100)}%</strong> da meta de ${formatarMoeda(meta)}.`);
        if (m.taxas > 0) destaques.push(`As taxas da maquininha custaram <strong>${formatarMoeda(m.taxas)}</strong>.`);
    }
    const receber = window.encomendas.filter(e => e.etapa !== 'cancelada').reduce((s, e) => s + valorFalta(e), 0);

    document.getElementById('folhaRelatorio').innerHTML = `
        <div class="rel-cab">
            <div><h1>Relatório de ${nomeMes(chave).replace(/^./, c => c.toUpperCase())}</h1><div style="color:#777; font-size:12px;">CiA Collectibles 3D · gerado em ${new Date().toLocaleDateString('pt-BR')}</div></div>
            <img src="wmremove-transformed__3_-removebg-preview.png" alt="CiA Collectibles 3D">
        </div>
        <h2>⭐ Destaques</h2>
        <ul class="rel-destaques">${destaques.map(d => `<li>${d}</li>`).join('')}</ul>
        <h2>💰 Dinheiro do mês</h2>
        <div class="rel-grade">
            ${num('Faturamento (bruto)', formatarMoeda(m.bruto), variacao(m.bruto, p.bruto))}
            ${num('Taxas da maquininha', formatarMoeda(m.taxas), '', '#c62828')}
            ${num('Saídas / despesas', formatarMoeda(m.saidas), variacao(m.saidas, p.saidas), '#c62828')}
            ${num('Saldo (sobrou)', formatarMoeda(m.saldo), variacao(m.saldo, p.saldo), m.saldo >= 0 ? '#0a8a4a' : '#c62828')}
        </div>
        <h2>🛍️ Vendas</h2>
        <div class="rel-grade">
            ${num('Vendas', m.nVendas, variacao(m.nVendas, p.nVendas))}
            ${num('Peças vendidas', m.pecas)}
            ${num('Ticket médio', formatarMoeda(m.ticket), '<span style="font-size:11px; color:#777;">valor médio por venda</span>')}
            ${num('Lucro dos produtos', formatarMoeda(m.lucroProdutos), m.semCusto ? `<span style="font-size:11px; color:#777;">${m.semCusto} venda(s) sem custo cadastrado ficaram de fora</span>` : '', '#0a8a4a')}
        </div>
        <h2>🏆 Produtos mais vendidos</h2>
        ${tabela(['Produto', 'Unidades', 'Valor líquido'], m.produtos.slice(0, 5).map(x => [nomeProduto(x.sku), x.qtd, formatarMoeda(x.receita)]), 'Nenhuma venda de produto do estoque neste mês.')}
        <h2>📍 De onde veio o dinheiro</h2>
        ${tabela(['Origem', 'Valor bruto'], ordenar(m.porCanal).map(([k, v]) => [esc(k), formatarMoeda(v)]), 'Nenhuma entrada neste mês.')}
        <h2>💳 Formas de pagamento</h2>
        ${tabela(['Forma', 'Valor bruto'], ordenar(m.porForma).map(([k, v]) => [esc(k), formatarMoeda(v)]), 'Nenhuma entrada neste mês.')}
        <h2>📉 Para onde foi o dinheiro</h2>
        ${tabela(['Categoria', 'Valor'], ordenar(m.porCategoria).map(([k, v]) => [esc(k), formatarMoeda(v)]), 'Nenhuma saída lançada neste mês.')}
        <h2>🤝 Encomendas</h2>
        <div class="rel-grade">
            ${num('Novas no mês', m.encNovas)}
            ${num('Entregues no mês', m.encEntregues)}
            ${num('A receber hoje', formatarMoeda(receber), '<span style="font-size:11px; color:#777;">todas as encomendas em aberto</span>', '#e65c00')}
        </div>
        <p style="color:#888; font-size:11px; margin-top:24px;">Valores do Caixa do sistema. "Bruto" é o que o cliente pagou; "líquido" já desconta a taxa da maquininha.</p>`;
}

// --- FLUXO DE CAIXA E FILTROS (TIPO + MÊS) ---

function toggleCategoriaOutros() {
    const val = document.getElementById('caixaCategoria').value;
    document.getElementById('caixaCategoriaOutros').style.display = (val === 'Outros') ? 'block' : 'none';
    atualizarResumoTaxaCaixa();
}

function processarAnexoCaixa(evento) {
    carregarFotoDoCampo(evento, 800, dados => { window.anexoCaixaBase64 = dados; });
}

async function abrirModalAnexo(id) {
    const t = window.fluxoCaixa.find(x => x.id == id);
    if (!t) return;
    let foto = t.anexo;
    if (!foto) {
        if (!window.nuvemConectada) { avisar('Conecte-se à internet para ver o comprovante.'); return; }
        try { foto = (await db.ref('imagens/caixa/' + id).once('value')).val(); }
        catch (err) { avisar('Erro ao abrir o comprovante: ' + err.message); return; }
    }
    if (!foto) { avisar('Comprovante não encontrado.'); return; }
    document.getElementById('imgModalAnexo').src = foto;
    document.getElementById('modalAnexo').style.display = 'flex';
}

function filtrarCaixa(tipo) {
    window.filtroCaixaAtual = tipo;
    document.querySelectorAll('[id^="filtro-caixa-"]').forEach(b => b.classList.remove('active'));
    document.getElementById('filtro-caixa-' + tipo).classList.add('active');
    renderizarCaixa();
}

function obterTaxaPagamentoCaixa() {
    const metodo = document.getElementById('caixaPagamento')?.value || 'sem_taxa';
    return TAXAS_MERCADO_PAGO[metodo] || TAXAS_MERCADO_PAGO.sem_taxa;
}

function calcularValoresPagamentoCaixa(valorBruto, tipo, categoria) {
    const metodo = document.getElementById('caixaPagamento')?.value || 'sem_taxa';
    const config = TAXAS_MERCADO_PAGO[metodo] || TAXAS_MERCADO_PAGO.sem_taxa;
    const aplicarTaxa = tipo === 'entrada' && categoria === 'Vendas' && metodo !== 'sem_taxa';
    // Ao editar uma venda antiga na mesma forma de pagamento, mantém a taxa da época.
    const original = window.transacaoCaixaOriginal;
    const taxaAtual = original?.formaPagamento === metodo && Number(original.taxaPercentual) > 0 ? Number(original.taxaPercentual) : config.taxa;
    const taxaPercentual = aplicarTaxa ? taxaAtual : 0;
    const taxaValor = aplicarTaxa ? (valorBruto * taxaPercentual / 100) : 0;
    return { metodo, label: config.label, taxaPercentual, taxaValor, valorLiquido: valorBruto - taxaValor };
}

function atualizarResumoTaxaCaixa() {
    const el = document.getElementById('resumoTaxaCaixa');
    if (!el) return;
    const valorBruto = parseFloat(document.getElementById('caixaValor').value) || 0;
    const tipo = document.getElementById('caixaTipo').value;
    const categoria = document.getElementById('caixaCategoria').value;
    const r = calcularValoresPagamentoCaixa(valorBruto, tipo, categoria);
    if (r.taxaPercentual <= 0 || valorBruto <= 0) {
        el.innerHTML = 'Sem taxa aplicada.';
        return;
    }
    el.innerHTML = `Taxa ${r.taxaPercentual.toFixed(2).replace('.', ',')}%: <strong style="color:var(--danger)">${formatarMoeda(r.taxaValor)}</strong> &nbsp;•&nbsp; Líquido: <strong style="color:var(--success)">${formatarMoeda(r.valorLiquido)}</strong>`;
}

function limparFormularioCaixa() {
    document.getElementById('caixaDesc').value = '';
    document.getElementById('caixaValor').value = '';
    limparArquivo('caixaAnexo');
    document.getElementById('caixaCategoriaOutros').value = '';
    document.getElementById('caixaCategoriaOutros').style.display = 'none';
    document.getElementById('vendaSkuInput').value = '';
    document.getElementById('vendaSelectProduto').value = '';
    document.getElementById('vendaQtd').value = '1';
    document.getElementById('maisOpcoesCaixa').open = false;
    document.getElementById('caixaPagamento').value = 'sem_taxa';
    window.anexoCaixaBase64 = null;
    atualizarResumoTaxaCaixa();
}

function cancelarEdicaoCaixa() {
    window.idCaixaEditando = null;
    window.transacaoCaixaOriginal = null;
    limparFormularioCaixa();
    document.getElementById('caixaData').value = obterDataLocalISO();
    document.getElementById('btnSalvarCaixa').innerHTML = '💾 Salvar lançamento';
    document.getElementById('btnCancelarEdicaoCaixa').style.display = 'none';
}

function editarCaixa(id) {
    const t = window.fluxoCaixa.find(x => x.id == id);
    if (!t) return;
    window.idCaixaEditando = t.id;
    window.transacaoCaixaOriginal = { ...t };

    document.getElementById('caixaData').value = t.data || '';
    document.getElementById('caixaTipo').value = t.tipo || 'entrada';
    const categoriasPadrao = ['Vendas', 'Material', 'Manutencao', 'Software', 'Outros'];
    if (categoriasPadrao.includes(t.categoria)) {
        document.getElementById('caixaCategoria').value = t.categoria;
        document.getElementById('caixaCategoriaOutros').value = '';
    } else {
        document.getElementById('caixaCategoria').value = 'Outros';
        document.getElementById('caixaCategoriaOutros').value = t.categoria || '';
    }
    toggleCategoriaOutros();
    document.getElementById('caixaDesc').value = t.descricao || '';
    document.getElementById('caixaValor').value = (t.valorBruto ?? t.valor ?? '').toString();
    document.getElementById('caixaPagamento').value = t.formaPagamento || 'sem_taxa';
    document.getElementById('vendaSkuInput').value = t.skuVenda || '';
    document.getElementById('vendaSelectProduto').value = t.skuVenda || '';
    document.getElementById('vendaQtd').value = t.qtdVendida || 1;
    document.getElementById('maisOpcoesCaixa').open = !!t.skuVenda;
    window.anexoCaixaBase64 = null; limparArquivo('caixaAnexo');

    document.getElementById('btnSalvarCaixa').innerHTML = '🔄 Atualizar Lançamento';
    document.getElementById('btnCancelarEdicaoCaixa').style.display = 'block';
    atualizarResumoTaxaCaixa();
    document.querySelector('#tab-caixa .card:nth-of-type(2)')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function calcularAtualizacoesEstoqueCaixa(original, novoSku, novaQtd) {
    const updates = {};
    const antigoSku = original?.skuVenda || '';
    const antigaQtd = parseInt(original?.qtdVendida) || 0;

    const stocks = {}, variacao = {};
    window.estoqueSalvo.forEach(i => stocks[i.sku] = Number(i.stock) || 0);

    if (antigoSku && antigaQtd > 0 && stocks[antigoSku] !== undefined) {
        stocks[antigoSku] += antigaQtd;
        variacao[antigoSku] = (variacao[antigoSku] || 0) + antigaQtd;
    }

    // Produto já excluído do estoque: permite editar a venda antiga, sem baixa.
    if (!(novoSku && novoSku === antigoSku && stocks[novoSku] === undefined) && novoSku && novaQtd > 0) {
        if (stocks[novoSku] === undefined) throw new Error(`SKU ${novoSku} não encontrado no estoque.`);
        if (stocks[novoSku] < novaQtd) throw new Error(`Estoque insuficiente para o SKU ${novoSku}! Disponível após ajuste: ${stocks[novoSku]} un.`);
        variacao[novoSku] = (variacao[novoSku] || 0) - novaQtd;
    }
    // Grava só a diferença (somada na nuvem).
    Object.entries(variacao).forEach(([sku, d]) => { if (d) updates[`estoque/${sku}/stock`] = somarNaNuvem(d); });
    return updates;
}

function adicionarCaixa() {
    if (window.salvandoCaixa || fotoAindaProcessando()) return;
    const data = document.getElementById('caixaData').value;
    const tipo = document.getElementById('caixaTipo').value;
    let categoria = document.getElementById('caixaCategoria').value;
    const desc = document.getElementById('caixaDesc').value.trim() || 'Lançamento Padrão';
    const valorBruto = parseFloat(document.getElementById('caixaValor').value);
    let skuVenda = document.getElementById('vendaSkuInput').value.trim();
    let qtdVendida = parseInt(document.getElementById('vendaQtd').value) || 1;

    if (categoria === 'Outros') categoria = document.getElementById('caixaCategoriaOutros').value.trim() || 'Outros';
    if (!data || isNaN(valorBruto) || valorBruto <= 0) { avisar('Preencha a data e um valor válido.'); return; }

    if (tipo !== 'entrada') { skuVenda = ''; qtdVendida = 0; }
    if (skuVenda && skuVenda.length !== 4) { avisar('Informe um SKU válido de 4 dígitos ou deixe o campo vazio.'); return; }

    const pagamento = calcularValoresPagamentoCaixa(valorBruto, tipo, categoria);
    const id = window.idCaixaEditando || Date.now();
    const transacao = {
        id,
        data,
        tipo,
        categoria,
        descricao: desc,
        valor: pagamento.valorLiquido,
        valorBruto,
        formaPagamento: pagamento.metodo,
        formaPagamentoLabel: pagamento.label,
        taxaPercentual: pagamento.taxaPercentual,
        taxaValor: pagamento.taxaValor,
        skuVenda: skuVenda || '',
        qtdVendida: skuVenda ? qtdVendida : 0
    };
    const anexo = window.anexoCaixaBase64 || window.transacaoCaixaOriginal?.anexo;
    // Guarda o custo de produção do momento da venda, para o lucro não mudar se o custo mudar depois.
    if (transacao.skuVenda) {
        const orig = window.transacaoCaixaOriginal;
        const custoUnit = (orig?.skuVenda === transacao.skuVenda && typeof orig.custoUnit === 'number') ? orig.custoUnit : window.estoqueSalvo.find(i => i.sku === transacao.skuVenda)?.custo;
        if (typeof custoUnit === 'number') { transacao.custoUnit = custoUnit; transacao.custoTotal = custoUnit * transacao.qtdVendida; }
    }
    // Lançamento que veio de um pagamento de encomenda continua ligado a ela.
    const origEnc = window.transacaoCaixaOriginal;
    if (origEnc?.vendaId) { transacao.vendaId = origEnc.vendaId; if (origEnc.canal) transacao.canal = origEnc.canal; }
    if (origEnc?.encomendaId && origEnc.pagamentoId) { transacao.encomendaId = origEnc.encomendaId; transacao.pagamentoId = origEnc.pagamentoId; }
    if (anexo) transacao.anexoEm = Date.now();
    else if (window.transacaoCaixaOriginal?.anexoEm) transacao.anexoEm = window.transacaoCaixaOriginal.anexoEm;

    let updates;
    try {
        updates = calcularAtualizacoesEstoqueCaixa(window.transacaoCaixaOriginal, transacao.skuVenda, transacao.qtdVendida);
    } catch (err) {
        avisar(err.message);
        return;
    }
    updates[`caixa/${id}`] = transacao;
    if (anexo) updates[`imagens/caixa/${id}`] = anexo;
    if (transacao.encomendaId && window.encomendas.some(e => e.id === transacao.encomendaId && e.pagamentos?.[transacao.pagamentoId])) {
        const p = `encomendas/${transacao.encomendaId}/pagamentos/${transacao.pagamentoId}/`;
        updates[p + 'valor'] = valorBruto; updates[p + 'data'] = data; updates[p + 'forma'] = pagamento.metodo;
    }

    const editando = !!window.idCaixaEditando;
    const envio = db.ref().update(updates);

    // Sem internet o Firebase guarda o envio e só confirma ao reconectar.
    // Limpa o formulário já, para não travar a tela nem permitir repetir a venda.
    if (!window.nuvemConectada) {
        envio.catch(err => avisar(`Erro ao salvar o lançamento "${desc}": ` + err.message));
        cancelarEdicaoCaixa();
        avisar('Você está sem internet. O lançamento será enviado quando a conexão voltar: NÃO feche nem recarregue esta página até aparecer "Nuvem Sincronizada".');
        return;
    }

    const botao = document.getElementById('btnSalvarCaixa');
    const textoBotao = botao.innerHTML;
    window.salvandoCaixa = true;
    botao.disabled = true;
    botao.innerHTML = '⏳ Salvando...';
    const liberar = () => { window.salvandoCaixa = false; botao.disabled = false; botao.innerHTML = textoBotao; };

    envio.then(() => {
        liberar();
        cancelarEdicaoCaixa();
        avisar(editando ? 'Lançamento atualizado com sucesso!' : 'Lançamento salvo, taxa aplicada e estoque atualizado com sucesso!');
    }).catch(err => { liberar(); avisar('Erro ao salvar lançamento: ' + err.message); });
}

function removerCaixa(id) {
    const t = window.fluxoCaixa.find(x => x.id == id);
    if (!t) return;
    // Se era venda com SKU, devolve as unidades ao estoque na mesma gravação.
    const updates = calcularAtualizacoesEstoqueCaixa(t, '', 0);
    const devolve = Object.keys(updates).length > 0;
    let aviso = devolve ? `\n\n${t.qtdVendida} un. do SKU ${t.skuVenda} voltarão ao estoque.` : '';
    const enc = t.encomendaId ? window.encomendas.find(e => e.id === t.encomendaId) : null;
    if (enc?.pagamentos?.[t.pagamentoId]) {
        aviso += `\n\nO pagamento também sairá da encomenda #${enc.numero}.`;
        updates[`encomendas/${enc.id}/pagamentos/${t.pagamentoId}`] = null;
    }
    if (!confirm('Apagar este lançamento?' + aviso)) return;
    updates[`caixa/${id}`] = null;
    updates[`imagens/caixa/${id}`] = null;
    if (window.idCaixaEditando == id) cancelarEdicaoCaixa();
    db.ref().update(updates).catch(err => avisar('Erro ao apagar lançamento: ' + err.message));
}

function limparFiltroDiaCaixa() {
    const el = document.getElementById('filtroDiaCaixa');
    if (el) el.value = '';
    renderizarCaixa();
}

function renderizarCaixa() {
    const tb = document.getElementById('tabelaCaixa');
    if (!tb) return;
    tb.innerHTML = '';

    const selectMes = document.getElementById('filtroMesCaixa');
    const diaSelecionado = document.getElementById('filtroDiaCaixa')?.value || '';
    const mesAtual = obterDataLocalISO().substring(0, 7);
    let mesSelecionado = selectMes ? selectMes.value : 'todos';

    // Na primeira abertura, mostrar o mês atual em vez de somar todo o histórico.
    if (selectMes && !window.caixaMesInicializado) {
        mesSelecionado = mesAtual;
        window.caixaMesInicializado = true;
    }

    // Mantém o mês atual disponível mesmo quando ainda não há lançamentos nele.
    const mesesDisponiveis = [...new Set([
        ...(window.fluxoCaixa || []).map(t => (t.data || '').substring(0, 7)).filter(Boolean),
        mesAtual
    ])].sort().reverse();

    if (selectMes) {
        let optionsHtml = '<option value="todos">📅 Todos os Meses</option>';
        mesesDisponiveis.forEach(m => {
            const [ano, mes] = m.split('-');
            optionsHtml += `<option value="${m}" ${mesSelecionado === m ? 'selected' : ''}>${mes}/${ano}</option>`;
        });
        if (!window.historicoCompleto) optionsHtml += '<option value="__antigos">📂 Meses anteriores...</option>';
        selectMes.innerHTML = optionsHtml;
        // Preserva explicitamente a escolha atual ao reconstruir as opções.
        selectMes.value = mesSelecionado || 'todos';
        mesSelecionado = selectMes.value || 'todos';
        // "Meses anteriores" ou "Todos" sem o histórico completo: baixa o resto e volta a desenhar.
        if (mesSelecionado === '__antigos' || (mesSelecionado === 'todos' && !window.historicoCompleto)) {
            const voltarPara = mesSelecionado === '__antigos' ? (mesesDisponiveis[mesesDisponiveis.length - 1] || mesAtual) : 'todos';
            selectMes.value = voltarPara; mesSelecionado = voltarPara;
            carregarHistoricoCompleto().then(() => { selectMes.value = voltarPara; renderizarCaixa(); });
        }
    }

    // Primeiro aplica o período para o resumo; o filtro de tipo afeta apenas a lista.
    let itensPeriodo = [...(window.fluxoCaixa || [])];
    if (diaSelecionado) {
        itensPeriodo = itensPeriodo.filter(t => t.data === diaSelecionado);
    } else if (mesSelecionado && mesSelecionado !== 'todos') {
        itensPeriodo = itensPeriodo.filter(t => (t.data || '').substring(0, 7) === mesSelecionado);
    }

    let itensExibicao = [...itensPeriodo];
    // A busca, como o filtro de tipo, muda só a lista: os totais seguem o período.
    const busca = normalizar(document.getElementById('pesquisaCaixa')?.value);
    if (busca) itensExibicao = itensExibicao.filter(t => normalizar(`${t.descricao} ${t.categoria} ${t.skuVenda || ''} ${t.formaPagamentoLabel || ''}`).includes(busca));
    if (window.filtroCaixaAtual !== 'todos') {
        itensExibicao = itensExibicao.filter(t => t.tipo === window.filtroCaixaAtual);
    }

    let totalIn = 0, totalOut = 0;
    itensPeriodo.forEach(t => {
        const valor = Number(t.valor) || 0;
        if (t.tipo === 'entrada') totalIn += valor;
        else totalOut += valor;
    });

    if (itensExibicao.length === 0) {
        tb.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#777; padding:20px;">Nenhum lançamento encontrado para os filtros selecionados.</td></tr>';
    } else {
        let html = '';
        itensExibicao.forEach(t => {
            const corTipo = t.tipo === 'entrada' ? 'bg-entrada' : 'bg-saida';
            const txtTipo = t.tipo === 'entrada' ? 'Entrada' : 'Saída';
            const dataFormatada = (t.data || '').split('-').reverse().join('/');
            const btnAnexo = (t.anexo || t.anexoEm) ? `<button class="btn-doc" onclick="abrirModalAnexo('${t.id}')">📄</button>` : `<span style="color:#555">-</span>`;
            const pagamentoLabel = t.formaPagamentoLabel || (t.formaPagamento && TAXAS_MERCADO_PAGO[t.formaPagamento]?.label) || '-';
            const taxaExibicao = (Number(t.taxaValor) || 0) > 0 ? `${formatarMoeda(Number(t.taxaValor))} (${Number(t.taxaPercentual || 0).toFixed(2).replace('.', ',')}%)` : '-';
            const valorBrutoInfo = (Number(t.valorBruto) || 0) > 0 && Number(t.valorBruto) !== Number(t.valor) ? `<div style="font-size:10px; color:var(--text-muted); font-weight:normal;">Bruto: ${formatarMoeda(Number(t.valorBruto))}</div>` : '';
            html += `<tr><td>${dataFormatada}</td><td><span class="badge-tipo ${corTipo}">${txtTipo}</span></td><td>${esc(t.categoria)}</td><td>${esc(t.descricao)}</td><td>${pagamentoLabel}</td><td>${taxaExibicao}</td><td style="font-weight:bold; color: var(--${t.tipo === 'entrada' ? 'success' : 'danger'})">${formatarMoeda(Number(t.valor) || 0)}${valorBrutoInfo}</td><td style="text-align:center;">${btnAnexo}</td><td><div style="display:flex; gap:5px;"><button class="btn-editar" onclick="editarCaixa(${t.id})" style="padding:5px 8px;">✏️</button><button class="btn-remove-fila" onclick="removerCaixa(${t.id})">X</button></div></td></tr>`;
        });
        tb.innerHTML = html;
    }

    // Indicadores principais acompanham o mês/dia/período selecionado.
    const saldo = totalIn - totalOut;
    const periodoLabel = diaSelecionado ? 'do dia' : (mesSelecionado && mesSelecionado !== 'todos' ? 'do mês' : 'do período');
    const rotuloEntradas = document.getElementById('rotuloEntradasCaixa');
    const rotuloSaidas = document.getElementById('rotuloSaidasCaixa');
    const rotuloSaldo = document.getElementById('rotuloSaldoCaixa');
    if (rotuloEntradas) rotuloEntradas.textContent = `Entradas ${periodoLabel}`;
    if (rotuloSaidas) rotuloSaidas.textContent = `Saídas ${periodoLabel}`;
    if (rotuloSaldo) rotuloSaldo.textContent = `Saldo ${periodoLabel}`;

    document.getElementById('caixaEntradas').innerText = formatarMoeda(totalIn);
    document.getElementById('caixaSaidas').innerText = formatarMoeda(totalOut);
    document.getElementById('caixaSaldo').innerText = formatarMoeda(saldo);
    document.getElementById('caixaSaldo').style.color = saldo >= 0 ? 'var(--accent)' : 'var(--danger)';

    // Total de entradas líquido de todo o histórico, independente dos filtros selecionados.
    const entradasHistorico = (window.fluxoCaixa || []).reduce((total, t) => {
        return total + (t.tipo === 'entrada' ? (Number(t.valor) || 0) : 0);
    }, 0);
    // Com o Caixa leve, o "acumulado" é só dos meses carregados: a legenda diz isso.
    const [aJ, mJ] = inicioJanelaCaixa().split('-');
    document.getElementById('legendaHistorico').innerHTML = window.historicoCompleto ? 'Todo o histórico, líquido após taxas'
        : `Desde ${mJ}/${aJ}, líquido · <a href="#" onclick="carregarHistoricoCompleto(); return false;" style="color:var(--info);">ver tudo</a>`;
    const totalHistoricoEl = document.getElementById('caixaEntradasHistorico');
    if (totalHistoricoEl) totalHistoricoEl.innerText = formatarMoeda(entradasHistorico);

    renderizarGraficoCaixa(itensPeriodo);
}

// A biblioteca do gráfico (versão fixa) só é baixada quando o Caixa é aberto: o sistema abre mais rápido no celular.
let carregandoGrafico = null;
function carregarBibliotecaGrafico() {
    if (!carregandoGrafico) carregandoGrafico = new Promise((ok, falha) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js';
        sc.onload = ok; sc.onerror = () => { carregandoGrafico = null; falha(); };
        document.head.appendChild(sc);
    });
    return carregandoGrafico;
}

function renderizarGraficoCaixa(itensFonte) {
    if (document.getElementById('tab-caixa').style.display !== 'block') return;
    if (typeof Chart === 'undefined') { carregarBibliotecaGrafico().then(() => renderizarGraficoCaixa(itensFonte)).catch(() => {}); return; }

    const ctx = document.getElementById('graficoCaixa').getContext('2d'); const meses = {};
    [...(itensFonte || window.fluxoCaixa || [])].reverse().forEach(t => {
        const mesAno = t.data.substring(0, 7); 
        if (!meses[mesAno]) meses[mesAno] = { in: 0, out: 0 };
        if (t.tipo === 'entrada') meses[mesAno].in += t.valor; else meses[mesAno].out += t.valor;
    });
    const labels = Object.keys(meses).map(m => { const [ano, mes] = m.split('-'); return `${mes}/${ano}`; });
    const dataIn = Object.values(meses).map(m => m.in); const dataOut = Object.values(meses).map(m => m.out);
    if (window.graficoChartJS) window.graficoChartJS.destroy();
    window.graficoChartJS = new Chart(ctx, { type: 'bar', data: { labels: labels.length > 0 ? labels : ['Sem Dados'], datasets: [ { label: 'Entradas', data: dataIn.length > 0 ? dataIn : [0], backgroundColor: '#00cc66', borderRadius: 4 }, { label: 'Saídas', data: dataOut.length > 0 ? dataOut : [0], backgroundColor: '#ff4444', borderRadius: 4 } ] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#ffffff', boxWidth: 12 } } }, scales: { y: { ticks: { color: '#aaaaaa' }, grid: { color: '#333' } }, x: { ticks: { color: '#aaaaaa' }, grid: { color: '#333' } } } } });
}

// Protege textos com ; aspas ou quebra de linha para não desalinhar as colunas.
function campoCSV(valor) {
    const txt = String(valor ?? '');
    return /[;"\r\n]/.test(txt) ? `"${txt.replace(/"/g, '""')}"` : txt;
}

async function exportarCaixaExcel() {
    await carregarHistoricoCompleto();
    if (window.fluxoCaixa.length === 0) { avisar("Caixa vazio."); return; }
    let csv = "ID;Data;Tipo;Categoria;Descricao;Valor_Liquido;Valor_Bruto;Forma_Pagamento;Taxa_Percentual;Taxa_Valor;SKU;Quantidade;Possui_Anexo\n";
    window.fluxoCaixa.forEach(t => {
        const liquido = (Number(t.valor) || 0).toFixed(2).replace('.', ',');
        const bruto = (Number(t.valorBruto ?? t.valor) || 0).toFixed(2).replace('.', ',');
        const taxa = (Number(t.taxaValor) || 0).toFixed(2).replace('.', ',');
        const taxaPerc = (Number(t.taxaPercentual) || 0).toFixed(2).replace('.', ',');
        const temAnexo = (t.anexo || t.anexoEm) ? "Sim" : "Nao";
        // O formato ="..." impede o Excel de abreviar o ID (ex: 1,76E+12).
        csv += `="${t.id}";${t.data};${t.tipo};${campoCSV(t.categoria)};${campoCSV(t.descricao)};${liquido};${bruto};${t.formaPagamento || 'sem_taxa'};${taxaPerc};${taxa};${t.skuVenda || ''};${t.qtdVendida || 0};${temAnexo}\n`;
    });
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }); const link = document.createElement("a"); const url = URL.createObjectURL(blob); link.setAttribute("href", url); link.setAttribute("download", `FluxoCaixa_CiA_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.csv`); link.click();
}

// Lê CSV separado por ; respeitando campos entre aspas.
function lerCSV(texto) {
    const linhas = []; let linha = [], campo = '', aspas = false;
    for (let i = 0; i < texto.length; i++) {
        const c = texto[i];
        if (aspas) {
            if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
            else if (c === '"') aspas = false;
            else campo += c;
        } else if (c === '"' && campo === '') aspas = true;
        else if (c === ';') { linha.push(campo.trim()); campo = ''; }
        else if (c === '\n') { linha.push(campo.trim()); linhas.push(linha); linha = []; campo = ''; }
        else campo += c;
    }
    linha.push(campo.trim()); linhas.push(linha);
    return linhas;
}

function numeroCSV(txt) {
    let n = (txt || '0').replace(/R\$|\s/g, '');
    if (n.includes(',')) n = n.replace(/\./g, '').replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(n) ? Number(n) : NaN;
}

// Aceita AAAA-MM-DD ou DD/MM/AAAA (formato que o Excel grava). Retorna '' se inválida.
function dataCSV(txt) {
    const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(txt);
    const iso = br ? `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}` : txt;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const [a, m, d] = iso.split('-').map(Number);
    const dt = new Date(a, m - 1, d);
    return dt.getMonth() === m - 1 && dt.getDate() === d ? iso : '';
}

// Confere o arquivo inteiro antes de gravar. Se houver erro, nada é alterado.
function interpretarCaixaCSV(texto) {
    const existentes = new Map(window.fluxoCaixa.map(t => [String(t.id), t]));
    const usados = new Set(existentes.keys()), noArquivo = new Set();
    const updates = {}, erros = []; let novos = 0, atualizados = 0, proximoId = Date.now();

    lerCSV(texto).forEach((c, idx) => {
        if (idx === 0 || c.every(v => v === '')) return;
        const erro = msg => erros.push(`Linha ${idx + 1}: ${msg}`);
        if (c.length < 6) return erro('faltam colunas.');
        if (c.length > 13) return erro('há colunas a mais (talvez um ";" na descrição).');

        let id = c[0].replace(/^="?|"$/g, '');
        if (id === '') {
            while (usados.has(String(proximoId))) proximoId++;
            id = String(proximoId);
        } else if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) {
            return erro(`ID "${id}" inválido ou abreviado pelo Excel. Exporte o arquivo de novo pelo sistema.`);
        }
        if (noArquivo.has(id)) return erro(`ID ${id} repetido no arquivo.`);
        noArquivo.add(id); usados.add(id);

        const data = dataCSV(c[1]);
        const tipo = c[2].toLowerCase().replace('í', 'i');
        const valor = numeroCSV(c[5]);
        if (!data) return erro(`data "${c[1]}" inválida.`);
        if (tipo !== 'entrada' && tipo !== 'saida') return erro(`tipo "${c[2]}" inválido (use entrada ou saida).`);
        if (isNaN(valor)) return erro(`valor "${c[5]}" inválido.`);

        const atual = existentes.get(id);
        const base = { id: Number(id), data, tipo, categoria: c[3], descricao: c[4], valor };
        let extras = {};
        if (c.length >= 12) {
            const formaPagamento = c[7] || 'sem_taxa';
            extras = {
                valorBruto: numeroCSV(c[6] || c[5]),
                formaPagamento,
                formaPagamentoLabel: TAXAS_MERCADO_PAGO[formaPagamento]?.label || 'Dinheiro / Sem taxa',
                taxaPercentual: numeroCSV(c[8]),
                taxaValor: numeroCSV(c[9]),
                skuVenda: c[10],
                qtdVendida: parseInt(c[11]) || 0
            };
            if ([extras.valorBruto, extras.taxaPercentual, extras.taxaValor].some(isNaN)) return erro('valor bruto ou taxa inválidos.');
        } else if (!atual || Number(atual.valor) !== valor) {
            extras = { valorBruto: valor, formaPagamento: 'sem_taxa', formaPagamentoLabel: TAXAS_MERCADO_PAGO.sem_taxa.label, taxaPercentual: 0, taxaValor: 0 };
        }
        // Parte do registro atual para preservar o comprovante, que não vai no CSV.
        updates[`caixa/${id}`] = { ...(atual || {}), ...base, ...extras };
        if (atual) atualizados++; else novos++;
    });
    return { updates, erros, novos, atualizados };
}

function importarCaixaExcel(evento) {
    const file = evento.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        await carregarHistoricoCompleto(); // para achar lançamentos antigos e manter os comprovantes
        // O Excel costuma salvar CSV em Windows-1252; sem isto os acentos seriam perdidos.
        let texto;
        try { texto = new TextDecoder('utf-8', { fatal: true }).decode(e.target.result); }
        catch (_) { texto = new TextDecoder('windows-1252').decode(e.target.result); }

        const { updates, erros, novos, atualizados } = interpretarCaixaCSV(texto);
        if (erros.length) {
            avisar('Nada foi importado. Corrija o arquivo e tente de novo:\n\n' + erros.slice(0, 8).join('\n') + (erros.length > 8 ? `\n... e mais ${erros.length - 8} erro(s).` : ''));
            return;
        }
        if (novos + atualizados === 0) { avisar('Nenhum lançamento encontrado no arquivo.'); return; }
        if (!confirm(`Importar ${novos} lançamento(s) novo(s) e atualizar ${atualizados} existente(s)?\n\nA importação não altera o estoque.`)) return;
        db.ref().update(updates)
            .then(() => avisar('Importado com sucesso!'))
            .catch(err => avisar('Erro ao importar: ' + err.message));
    };
    reader.readAsArrayBuffer(file); evento.target.value = '';
}

// --- META DO MÊS ---
// Meta de faturamento (vendas brutas do mês atual), em configuracoes/metaMensal.
window.editandoMeta = false;

function vendasDoMes(chave) {
    return window.fluxoCaixa.filter(t => t.tipo === 'entrada' && t.categoria === 'Vendas' && (t.data || '').startsWith(chave))
        .reduce((s, t) => s + (Number(t.valorBruto ?? t.valor) || 0), 0);
}

function renderizarMeta() {
    const card = document.getElementById('cardMeta');
    if (!card || window.modoAjudante) return;
    const meta = Number(window.config.metaMensal) || 0;
    const hoje = new Date(), chave = obterDataLocalISO().slice(0, 7);
    const nomeDoMes = hoje.toLocaleDateString('pt-BR', { month: 'long' });
    if (!meta || window.editandoMeta) {
        card.innerHTML = `<h2>🎯 Meta de ${nomeDoMes}</h2>
            <p style="color:var(--text-muted); font-size:13px; margin-top:0;">Quanto você quer vender por mês? O sistema mostra o quanto já foi e quanto falta por dia.</p>
            <div style="display:flex; gap:8px;"><input type="number" inputmode="decimal" id="metaValor" step="50" min="0" placeholder="Ex: 3000" value="${meta || ''}" style="flex:1;">
            <button class="btn-salvar" id="btnSalvarMeta" style="width:auto; margin:0; padding:0 18px;" onclick="salvarMeta()">💾 Salvar</button>
            ${meta ? '<button class="btn-backup" style="flex:0 0 auto; width:auto;" onclick="window.editandoMeta=false; renderizarMeta()">Cancelar</button>' : ''}</div>`;
        return;
    }
    const vendido = vendasDoMes(chave), pct = Math.min(100, vendido / meta * 100), falta = Math.max(0, meta - vendido);
    const diasNoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate(), dia = hoje.getDate();
    const diasRestantes = diasNoMes - dia + 1, ritmo = vendido / dia * diasNoMes;
    const cor = pct >= 100 ? 'var(--success)' : (ritmo >= meta ? 'var(--success)' : (ritmo >= meta * 0.8 ? 'var(--warning)' : 'var(--accent)'));
    const frase = pct >= 100
        ? `🎉 <strong>Meta batida!</strong> Você passou ${formatarMoeda(vendido - meta)} da meta.`
        : `Faltam <strong>${formatarMoeda(falta)}</strong> em ${diasRestantes} dia(s): cerca de <strong>${formatarMoeda(falta / diasRestantes)} por dia</strong>.<br>No ritmo atual, o mês fecha em <strong style="color:${cor};">${formatarMoeda(ritmo)}</strong>${ritmo >= meta ? ' — dentro da meta 👍' : ` (${Math.round(ritmo / meta * 100)}% da meta)`}.`;
    card.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h2 style="border:none; margin:0; padding:0;">🎯 Meta de ${nomeDoMes}</h2>
            <button class="btn-backup" style="flex:0 0 auto; width:auto; padding:6px 10px;" onclick="window.editandoMeta=true; renderizarMeta()" aria-label="Mudar a meta">✏️ Mudar</button></div>
        <div style="display:flex; justify-content:space-between; font-size:14px; margin:12px 0 6px;"><span>Vendido: <strong>${formatarMoeda(vendido)}</strong></span><span>Meta: <strong>${formatarMoeda(meta)}</strong></span></div>
        <div class="barra-meta" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%; background:${cor};"></div><span>${Math.round(pct)}%</span></div>
        <p style="font-size:13px; margin:10px 0 0; line-height:1.6;">${frase}</p>`;
}

function salvarMeta() {
    const v = parseFloat(document.getElementById('metaValor').value);
    if (isNaN(v) || v < 0) { avisar('Informe um valor de meta válido.'); return; }
    gravarComTrava('btnSalvarMeta', { 'configuracoes/metaMensal': v }, () => {
        window.editandoMeta = false; window.config.metaMensal = v; renderizarMeta();
        avisar(v ? 'Meta salva!' : 'Meta removida.');
    });
}
