// CiA Collectibles 3D - Aba Estoque: produtos (SKU), filamentos (rolos) e ranking de vendas.

// --- MÓDULO DE ESTOQUE E SKU DE 4 DÍGITOS ---

function generateUniqueSKU() {
    let sku;
    let tentativas = 0;
    do {
        sku = Math.floor(1000 + Math.random() * 9000).toString();
        tentativas++;
        if (tentativas > 100) break;
    } while (window.estoqueSalvo.some(item => item.sku === sku));
    return sku;
}

function salvarVarianteEstoque() {
    const nome = document.getElementById('estNome').value.trim();
    const material = document.getElementById('estMaterial').value;
    const cor = document.getElementById('estCor').value.trim() || "Padrão";
    const preco = parseFloat(document.getElementById('estPreco').value);
    const qtd = parseInt(document.getElementById('estQtd').value);
    const custoTxt = document.getElementById('estCusto').value;
    const custo = custoTxt === '' ? null : parseFloat(custoTxt);

    if (!nome) { avisar("Insira o nome base do produto."); return; }
    if (isNaN(preco) || preco < 0) { avisar("Insira um preço de venda válido."); return; }
    if (isNaN(qtd) || qtd < 0) { avisar("Insira uma quantidade inicial válida."); return; }
    if (custo !== null && (isNaN(custo) || custo < 0)) { avisar("Insira um custo de produção válido ou deixe em branco."); return; }

    if (fotoAindaProcessando()) return;

    if (window.skuEditando) {
        const sku = window.skuEditando;
        if (!window.estoqueSalvo.some(i => i.sku === sku)) { avisar('Este produto foi excluído.'); cancelarEdicaoVariante(); return; }
        const upd = { [`estoque/${sku}/nome`]: nome, [`estoque/${sku}/material`]: material, [`estoque/${sku}/cor`]: cor, [`estoque/${sku}/preco`]: preco, [`estoque/${sku}/stock`]: qtd, [`estoque/${sku}/custo`]: custo };
        Object.entries(camposLojaDoProduto()).forEach(([k, v]) => { upd[`estoque/${sku}/${k}`] = v; });
        if (window.fotoEstoqueBase64) { upd[`imagens/estoque/${sku}`] = window.fotoEstoqueBase64; upd[`estoque/${sku}/fotoEm`] = Date.now(); upd[`imagens/loja/${sku}`] = window.fotoLojaBase64; upd[`estoque/${sku}/fotoLojaEm`] = window.fotoLojaBase64 ? Date.now() : null; }
        gravarComTrava('btnSalvarVariante', upd, () => {
            cancelarEdicaoVariante();
            avisar(`Produto SKU ${sku} atualizado!`);
        });
        return;
    }

    const sku = generateUniqueSKU();
    const novaVariante = {
        sku: sku,
        nome: nome,
        material: material,
        cor: cor,
        preco: preco,
        stock: qtd
    };
    if (custo !== null) novaVariante.custo = custo;
    Object.entries(camposLojaDoProduto()).forEach(([k, v]) => { if (v !== null) novaVariante[k] = v; });
    const upd = { ['estoque/' + sku]: novaVariante };
    if (window.fotoEstoqueBase64) { upd[`imagens/estoque/${sku}`] = window.fotoEstoqueBase64; novaVariante.fotoEm = Date.now(); if (window.fotoLojaBase64) { upd[`imagens/loja/${sku}`] = window.fotoLojaBase64; novaVariante.fotoLojaEm = Date.now(); } }

    gravarComTrava('btnSalvarVariante', upd, () => {
        cancelarEdicaoVariante();
        avisar(`Variante cadastrada com sucesso! SKU gerado: ${sku}`);
    });
}

function editarVariante(sku) {
    const item = window.estoqueSalvo.find(i => i.sku === sku); if (!item) return;
    limparFotoEstoque();
    if (item.fotoEm) db.ref('imagens/estoque/' + sku).once('value').then(s => {
        if (s.val() && window.skuEditando === sku && !window.fotoEstoqueBase64) {
            const p = document.getElementById('estFotoPrevia'); p.src = s.val(); p.style.display = 'block';
            document.getElementById('estFotoNome').textContent = 'Foto atual (escolha outra para trocar)';
        }
    }).catch(() => {});
    window.skuEditando = sku;
    const sel = document.getElementById('estMaterial');
    if (![...sel.options].some(o => o.value === item.material)) sel.add(new Option(item.material, item.material));
    sel.value = item.material;
    document.getElementById('estNome').value = item.nome;
    document.getElementById('estCor').value = item.cor;
    document.getElementById('estPreco').value = item.preco;
    document.getElementById('estCusto').value = typeof item.custo === 'number' ? item.custo : '';
    document.getElementById('estQtd').value = Number(item.stock) || 0;
    preencherCamposLoja(item);
    document.getElementById('tituloVariante').textContent = `✏️ Editando SKU ${sku}`;
    document.getElementById('rotuloQtdVariante').textContent = 'Estoque atual (contagem)';
    document.getElementById('btnSalvarVariante').innerHTML = '🔄 Atualizar Produto';
    document.getElementById('btnCancelarVariante').style.display = 'block';
    document.getElementById('tituloVariante').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoVariante() {
    limparFotoEstoque();
    window.skuEditando = null;
    ['estNome', 'estCor', 'estPreco', 'estCusto'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('estQtd').value = '1';
    preencherCamposLoja({});
    document.getElementById('estMaterial').selectedIndex = 0;
    document.getElementById('tituloVariante').textContent = '📦 Cadastrar Variante / Produto';
    document.getElementById('rotuloQtdVariante').textContent = 'Qtd. Inicial Pronta';
    document.getElementById('btnSalvarVariante').innerHTML = '➕ Adicionar ao Estoque (SKU Automático)';
    document.getElementById('btnCancelarVariante').style.display = 'none';
}

function ajustarEstoque(sku, delta) {
    const item = window.estoqueSalvo.find(i => i.sku === sku);
    if (!item) return;
    const novoValor = (item.stock || 0) + delta;
    if (novoValor < 0) { avisar("O estoque não pode ficar negativo."); return; }
    db.ref('estoque/' + sku).update({ stock: somarNaNuvem(delta) }).catch(err => avisar('Erro ao ajustar o estoque: ' + err.message));
}

function excluirVariante(sku) {
    if (confirm(`Deseja excluir a variante SKU ${sku} do estoque?`)) {
        if (window.skuEditando === sku) cancelarEdicaoVariante();
        db.ref().update({ ['estoque/' + sku]: null, ['imagens/estoque/' + sku]: null, ['imagens/loja/' + sku]: null }).catch(err => avisar('Erro ao excluir: ' + err.message));
    }
}

function renderizarEstoque() {
    const tb = document.getElementById('tabelaEstoque');
    if (!tb) return;
    tb.innerHTML = '';

    const minimo = window.config.estoqueMinimo;
    const acabando = window.estoqueSalvo.filter(i => (Number(i.stock) || 0) <= minimo);
    const alerta = document.getElementById('alertaEstoque');
    alerta.style.display = acabando.length ? 'block' : 'none';
    alerta.innerHTML = acabando.length ? `⚠️ <strong>Estoque baixo:</strong> ${acabando.map(i => `${esc(i.nome)} ${esc(i.cor)} (${i.stock} un.)`).join(', ')}` : '';
    atualizarBadgeEstoque();

    const pesquisa = normalizar(document.getElementById('pesquisaEstoque')?.value);
    let lista = window.estoqueSalvo;
    if (pesquisa) {
        lista = lista.filter(i => normalizar(`${i.sku} ${i.nome} ${i.material} ${i.cor}`).includes(pesquisa));
    }

    if (lista.length === 0) {
        tb.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#777; padding: 20px;">Nenhuma variante cadastrada no estoque.</td></tr>';
        return;
    }

    let html = '';
    lista.forEach(i => {
        html += `
            <tr>
                <td><code style="color:var(--accent); font-weight:bold; font-size:15px;">${i.sku}</code></td>
                <td>${miniaturaProduto(i, 36)}<strong>${esc(i.nome)}</strong></td>
                <td>${esc(i.material)} - ${esc(i.cor)}</td>
                <td>${formatarMoeda(i.preco)}${typeof i.custo === 'number' ? `<div style="font-size:11px; color:var(--text-muted);">Custo ${formatarMoeda(i.custo)}${i.preco > 0 ? ` · Margem ${Math.round((i.preco - i.custo) / i.preco * 100)}%` : ''}</div>` : ''}</td>
                <td><span style="font-size:16px; font-weight:bold; color:${i.stock <= 0 ? 'var(--danger)' : (i.stock <= window.config.estoqueMinimo ? 'var(--warning)' : 'var(--success)')};">${i.stock} un.</span>${avisoReserva(i)}</td>
                <td style="text-align:center;">
                    <button onclick="ajustarEstoque('${i.sku}', 1)" aria-label="Somar uma unidade" style="background:#444; color:white; min-width:34px; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer; margin-right:4px;">+</button>
                    <button onclick="ajustarEstoque('${i.sku}', -1)" aria-label="Tirar uma unidade" style="background:#444; color:white; min-width:34px; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer; margin-right:4px;">-</button>
                    <button onclick="editarVariante('${i.sku}')" aria-label="Editar produto" style="background:#444; color:white; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer; margin-right:4px;">✏️</button>
                    <button onclick="excluirVariante('${i.sku}')" style="background:var(--danger); color:white; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer;">🗑️</button>
                </td>
            </tr>
        `;
    });
    tb.innerHTML = html;
}

// --- FILAMENTOS (ROLOS) ---
// ⚠️ no botão Estoque quando falta filamento ou produto.
function atualizarBadgeEstoque() {
    const rolos = window.filamentos.filter(f => f.restante <= f.minimo).length;
    const produtos = window.estoqueSalvo.filter(i => (Number(i.stock) || 0) <= window.config.estoqueMinimo).length;
    const badge = document.getElementById('badge-filamento');
    badge.style.display = rolos + produtos ? 'inline' : 'none';
    badge.title = [rolos ? `${rolos} rolo(s) acabando` : '', produtos ? `${produtos} produto(s) com estoque baixo` : ''].filter(Boolean).join(' e ');
}

function nomeRolo(f) { return `${f.material} ${f.cor}`; }

function renderizarFilamentos() {
    const baixos = window.filamentos.filter(f => f.restante <= f.minimo);
    const alerta = document.getElementById('alertaFilamento');
    alerta.style.display = baixos.length ? 'block' : 'none';
    alerta.innerHTML = baixos.length ? `⚠️ <strong>Repor:</strong> ${baixos.map(f => `${esc(nomeRolo(f))} (${Math.round(f.restante)} g)`).join(', ')}` : '';
    atualizarBadgeEstoque();

    const tb = document.getElementById('tabelaFilamentos');
    if (!window.filamentos.length) { tb.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#777; padding:20px;">Nenhum rolo cadastrado.</td></tr>'; return; }
    tb.innerHTML = window.filamentos.map(f => {
        const pct = Math.max(0, Math.min(100, f.restante / f.pesoTotal * 100));
        const cor = f.restante <= f.minimo ? 'var(--danger)' : (pct < 40 ? 'var(--warning)' : 'var(--success)');
        return `<tr>
            <td><strong>${esc(nomeRolo(f))}</strong></td>
            <td><strong style="color:${cor};">${Math.round(f.restante)} g</strong> <span style="font-size:11px; color:var(--text-muted);">de ${f.pesoTotal} g</span><div class="barra-rolo"><div style="width:${pct}%; background:${cor};"></div></div></td>
            <td>${typeof f.precoKg === 'number' ? formatarMoeda(f.precoKg) : '-'}</td>
            <td style="text-align:center; white-space:nowrap;">
                <button class="btn-doc" onclick="abrirConsumo(null, ${f.id})" title="Registrar uso" aria-label="Registrar uso">➖</button>
                <button class="btn-editar" onclick="editarRolo(${f.id})" style="padding:5px 8px;" aria-label="Editar rolo">✏️</button>
                <button class="btn-remove-fila" onclick="excluirRolo(${f.id})" aria-label="Excluir rolo">🗑️</button>
            </td></tr>`;
    }).join('');
}

function salvarRolo() {
    const material = document.getElementById('rolMaterial').value;
    const cor = document.getElementById('rolCor').value.trim() || 'Padrão';
    const pesoTotal = parseFloat(document.getElementById('rolPeso').value);
    const minimo = parseFloat(document.getElementById('rolMinimo').value) || 0;
    const precoTxt = document.getElementById('rolPreco').value;
    const preco = precoTxt === '' ? null : parseFloat(precoTxt);
    if (isNaN(pesoTotal) || pesoTotal <= 0) { avisar('Informe o peso do rolo em gramas.'); return; }
    if (preco !== null && (isNaN(preco) || preco < 0)) { avisar('Preço inválido.'); return; }
    const precoKg = preco !== null ? preco / pesoTotal * 1000 : null;

    if (window.idRoloEditando) {
        const id = window.idRoloEditando;
        const restante = parseFloat(document.getElementById('rolRestante').value);
        if (isNaN(restante) || restante < 0) { avisar('Informe quanto resta no rolo.'); return; }
        const p = `filamentos/${id}/`;
        gravarComTrava('btnSalvarRolo', { [p + 'material']: material, [p + 'cor']: cor, [p + 'pesoTotal']: pesoTotal, [p + 'restante']: restante, [p + 'minimo']: minimo, [p + 'preco']: preco, [p + 'precoKg']: precoKg }, () => cancelarEdicaoRolo());
        return;
    }
    const id = Date.now();
    const rolo = { id, material, cor, pesoTotal, restante: pesoTotal, minimo };
    if (preco !== null) { rolo.preco = preco; rolo.precoKg = precoKg; }
    gravarComTrava('btnSalvarRolo', { ['filamentos/' + id]: rolo }, () => cancelarEdicaoRolo());
}

function editarRolo(id) {
    const f = window.filamentos.find(x => x.id === id); if (!f) return;
    window.idRoloEditando = id;
    const sel = document.getElementById('rolMaterial');
    if (![...sel.options].some(o => o.value === f.material)) sel.add(new Option(f.material, f.material));
    sel.value = f.material;
    document.getElementById('rolCor').value = f.cor;
    document.getElementById('rolPeso').value = f.pesoTotal;
    document.getElementById('rolRestante').value = Math.round(f.restante);
    document.getElementById('rolPreco').value = typeof f.preco === 'number' ? f.preco : '';
    document.getElementById('rolMinimo').value = f.minimo;
    document.getElementById('grupoRolRestante').style.display = 'block';
    document.getElementById('tituloRolo').textContent = `✏️ Editando rolo ${nomeRolo(f)}`;
    document.getElementById('btnSalvarRolo').innerHTML = '🔄 Atualizar rolo';
    document.getElementById('btnCancelarRolo').style.display = 'block';
    document.getElementById('cardFilamentos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoRolo() {
    window.idRoloEditando = null;
    document.getElementById('rolMaterial').selectedIndex = 0;
    document.getElementById('rolCor').value = '';
    document.getElementById('rolPeso').value = '1000';
    document.getElementById('rolPreco').value = '';
    document.getElementById('rolMinimo').value = '150';
    document.getElementById('grupoRolRestante').style.display = 'none';
    document.getElementById('tituloRolo').textContent = '🧵 Filamentos (rolos)';
    document.getElementById('btnSalvarRolo').innerHTML = '➕ Adicionar rolo';
    document.getElementById('btnCancelarRolo').style.display = 'none';
}

function excluirRolo(id) {
    const f = window.filamentos.find(x => x.id === id); if (!f) return;
    if (!confirm(`Excluir o rolo ${nomeRolo(f)}?`)) return;
    if (window.idRoloEditando === id) cancelarEdicaoRolo();
    db.ref('filamentos/' + id).remove().catch(err => avisar('Erro ao excluir: ' + err.message));
}

// Abre a janela de uso. Vindo da Fila, sugere o peso das peças; vindo do rolo, já o deixa escolhido.
function abrirConsumo(filaId, roloId) {
    if (!window.filamentos.length) { avisar('Cadastre seus rolos na aba Estoque, em "Filamentos", para controlar o consumo.'); return; }
    const item = filaId ? window.filaItens.find(i => i.filaId === filaId) : null;
    if (filaId && !item) return;
    window.consumoFilaId = filaId || null;
    const sel = document.getElementById('consumoRolo');
    sel.innerHTML = window.filamentos.map(f => `<option value="${f.id}">${esc(nomeRolo(f))} — ${Math.round(f.restante)} g</option>`).join('');
    if (roloId) sel.value = roloId;
    document.getElementById('consumoGramas').value = item && item.pesoUnit ? Math.round(item.pesoUnit * item.qtd) : '';
    document.getElementById('consumoInfo').textContent = item
        ? `${item.qtd}x ${item.nome} (${item.maquina})` + (item.pesoUnit ? ` — ${item.pesoUnit} g por peça, pelo fatiador.` : ' — informe as gramas usadas.')
        : 'Informe quantas gramas foram usadas deste rolo.';
    document.getElementById('consumoFilaBox').style.display = item ? 'flex' : 'none';
    document.getElementById('consumoRemoverFila').checked = true;
    document.getElementById('modalConsumo').style.display = 'flex';
    document.getElementById('consumoGramas').focus();
}

function fecharConsumo() {
    window.consumoFilaId = null;
    document.getElementById('modalConsumo').style.display = 'none';
}

function confirmarConsumo() {
    const f = window.filamentos.find(x => String(x.id) === document.getElementById('consumoRolo').value);
    const gramas = parseFloat(document.getElementById('consumoGramas').value);
    if (!f) { avisar('Escolha o rolo.'); return; }
    if (isNaN(gramas) || gramas <= 0) { avisar('Informe as gramas usadas.'); return; }
    let restante = f.restante - gramas, valor = somarNaNuvem(-gramas);
    if (restante < 0) {
        if (!confirm(`O rolo ${nomeRolo(f)} só tinha ${Math.round(f.restante)} g. Registrar como vazio (0 g)?`)) return;
        restante = 0; valor = 0;
    }
    const updates = { [`filamentos/${f.id}/restante`]: valor };
    if (window.consumoFilaId && document.getElementById('consumoRemoverFila').checked) updates['fila/' + window.consumoFilaId] = null;
    gravarComTrava('btnConfirmarConsumo', updates, () => {
        fecharConsumo();
        if (restante <= f.minimo) avisar(`⚠️ O rolo ${nomeRolo(f)} está acabando: restam ${Math.round(restante)} g.`);
    });
}

function exportarOrcamentoParaEstoque(id) {
    const o = window.orcamentosSalvos.find(x => x.id === id);
    if (!o) return;
    const qtdLote = obterQtdLote(o);
    const valorTotal = parseFloat(o.dados?.valorFinalRaw) || 0;
    const valorUnitario = qtdLote > 0 ? (valorTotal / qtdLote) : valorTotal;

    // Orçamentos antigos só guardavam o custo como texto ("R$ 1.234,56").
    const custoLote = typeof o.dados?.custoBaseRaw === 'number' ? o.dados.custoBaseRaw : parseFloat(String(o.dados?.custoBase || '').replace(/[^\d,]/g, '').replace(',', '.'));
    cancelarEdicaoVariante();
    if (custoLote > 0) document.getElementById('estCusto').value = (custoLote / qtdLote).toFixed(2);
    // A foto do orçamento vira a foto do produto.
    const fotoOrc = o.imagem ? Promise.resolve(o.imagem) : (o.fotoEm ? db.ref('imagens/orcamentos/' + o.id).once('value').then(s => s.val()) : Promise.resolve(null));
    fotoOrc.then(f => { if (f && !window.skuEditando) definirFotoEstoque(f, 'Foto do orçamento'); }).catch(() => {});
    document.getElementById('estNome').value = o.nome || '';
    document.getElementById('estPreco').value = valorUnitario > 0 ? valorUnitario.toFixed(2) : '';
    abrirAba('tab-estoque');
    document.getElementById('estNome').focus();
    avisar('Produto enviado para o cadastro de estoque. Confira material, cor, custo e quantidade e clique em Adicionar ao Estoque.');
}

// --- RANKING DE VENDAS E RECOMENDAÇÃO DE PRODUÇÃO ---
function limparFiltroRanking() {
    const dia = document.getElementById('filtroRankingDia');
    const periodo = document.getElementById('filtroRankingPeriodo');
    if (dia) dia.value = '';
    if (periodo) periodo.value = 'todos';
    renderizarRankingVendas();
}

function renderizarRankingVendas() {
    const tb = document.getElementById('tabelaRankingVendas');
    const rec = document.getElementById('recomendacaoProducao');
    if (!tb || !rec) return;

    const diaSelecionado = document.getElementById('filtroRankingDia')?.value || '';
    const periodo = document.getElementById('filtroRankingPeriodo')?.value || 'todos';
    const avisoRk = document.getElementById('avisoHistoricoRanking');
    if (avisoRk) avisoRk.innerHTML = (periodo === 'todos' || Number(periodo) > 60 || (diaSelecionado && diaSelecionado < inicioJanelaCaixa())) ? avisoHistoricoParcial() : '';
    const agora = new Date();
    const limite = periodo !== 'todos' ? new Date(agora.getTime() - Number(periodo) * 86400000) : null;

    const vendas = {};
    (window.fluxoCaixa || []).forEach(t => {
        if (t.tipo !== 'entrada' || t.categoria !== 'Vendas' || !t.skuVenda) return;
        const data = t.data || '';
        if (diaSelecionado && data !== diaSelecionado) return;
        if (!diaSelecionado && limite) {
            const d = new Date(data + 'T23:59:59');
            if (isNaN(d.getTime()) || d < limite) return;
        }
        const sku = String(t.skuVenda);
        const qtd = Math.max(1, parseInt(t.qtdVendida) || 1);
        if (!vendas[sku]) vendas[sku] = { sku, qtd: 0, receita: 0, custo: 0, semCusto: 0, estimado: false };
        vendas[sku].qtd += qtd;
        vendas[sku].receita += Number(t.valor) || 0;
        // Usa o custo guardado na venda; vendas antigas usam o custo atual do produto (estimado).
        const custoAtual = window.estoqueSalvo.find(i => String(i.sku) === sku)?.custo;
        if (typeof t.custoTotal === 'number') vendas[sku].custo += t.custoTotal;
        else if (typeof custoAtual === 'number') { vendas[sku].custo += custoAtual * qtd; vendas[sku].estimado = true; }
        else vendas[sku].semCusto += qtd;
    });

    const ranking = Object.values(vendas).map(v => {
        const estoque = (window.estoqueSalvo || []).find(i => String(i.sku) === String(v.sku));
        // Sem custo em nenhuma venda, o lucro fica em branco em vez de parecer 100%.
        const lucro = v.semCusto === v.qtd ? null : v.receita - v.custo;
        return { ...v, lucro, nome: estoque?.nome || `SKU ${v.sku}`, stock: Number(estoque?.stock) || 0 };
    }).sort((a,b) => b.qtd - a.qtd || b.receita - a.receita);
    if (document.getElementById('ordemRanking')?.value === 'lucro') ranking.sort((a, b) => (b.lucro ?? -Infinity) - (a.lucro ?? -Infinity));

    tb.innerHTML = '';
    if (!ranking.length) {
        tb.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#999; padding:20px;">Ainda não há vendas vinculadas a SKU no período selecionado.</td></tr>';
        rec.innerHTML = '💡 <strong>Recomendação:</strong> lance as vendas pelo SKU no Caixa para o sistema identificar automaticamente quais produtos têm maior saída.';
        return;
    }

    const lider = [...ranking].sort((a, b) => b.qtd - a.qtd || b.receita - a.receita)[0];
    const comLucro = ranking.filter(v => v.lucro !== null).sort((a, b) => b.lucro - a.lucro);
    const diasParaRecomendacao = diaSelecionado ? 1 : (periodo === 'todos' ? 30 : Number(periodo));
    const inicioRec = new Date(agora.getTime() - diasParaRecomendacao * 86400000);
    const vendasRec = {};
    (window.fluxoCaixa || []).forEach(t => {
        if (t.tipo !== 'entrada' || t.categoria !== 'Vendas' || !t.skuVenda) return;
        if (diaSelecionado && t.data !== diaSelecionado) return;
        if (!diaSelecionado && new Date((t.data || '') + 'T23:59:59') < inicioRec) return;
        const sku = String(t.skuVenda);
        vendasRec[sku] = (vendasRec[sku] || 0) + Math.max(1, parseInt(t.qtdVendida) || 1);
    });

    const recomendados = ranking.map(v => {
        const vendasNoPeriodoRec = vendasRec[v.sku] || 0;
        const mediaSemanal = vendasNoPeriodoRec / Math.max(1, diasParaRecomendacao / 7);
        const estoqueAlvo = Math.max(1, Math.ceil(mediaSemanal * 2));
        const produzir = Math.max(0, estoqueAlvo - v.stock);
        return { ...v, produzir, estoqueAlvo, vendasNoPeriodoRec };
    }).filter(v => v.produzir > 0).sort((a,b) => b.vendasNoPeriodoRec - a.vendasNoPeriodoRec).slice(0, 3);

    let html = '';
    ranking.forEach((v, idx) => {
        const infoRec = recomendados.find(r => r.sku === v.sku);
        const recomendacao = infoRec ? `<span style="color:var(--warning); font-weight:bold;">Produzir +${infoRec.produzir}</span>` : '<span style="color:var(--success); font-weight:bold;">Estoque OK</span>';
        html += `<tr><td style="font-weight:bold; color:var(--accent);">${idx + 1}º</td><td>${esc(v.nome)}</td><td>${v.sku}</td><td style="font-weight:bold;">${v.qtd} un.</td><td>${formatarMoeda(v.receita)}</td><td style="font-weight:bold; color:${(v.lucro ?? 0) >= 0 ? 'var(--success)' : 'var(--danger)'};" title="${v.semCusto ? v.semCusto + ' un. sem custo cadastrado' : (v.estimado ? 'Parte estimada pelo custo atual' : '')}">${v.lucro === null ? '<span style="color:#777; font-weight:normal;">sem custo</span>' : formatarMoeda(v.lucro) + (v.estimado || v.semCusto ? '*' : '')}</td><td>${v.stock} un.</td><td>${recomendacao}</td></tr>`;
    });
    tb.innerHTML = html;

    const filtroTexto = diaSelecionado ? `no dia ${diaSelecionado.split('-').reverse().join('/')}` : (periodo === 'todos' ? 'em todo o histórico' : `nos últimos ${periodo} dias`);
    const nomes = recomendados.map(x => `${esc(x.nome)} (+${x.produzir} para reposição)`).join(', ');
    const textoLucro = comLucro.length ? ` 💰 Mais lucrativo: <strong>${esc(comLucro[0].nome)}</strong> (${formatarMoeda(comLucro[0].lucro)}).` : ' 💰 Cadastre o custo de produção dos produtos para ver o lucro.';
    rec.innerHTML = `📈 <strong>Recomendação de produção:</strong> ${filtroTexto}, <strong>${esc(lider.nome)}</strong> lidera com <strong>${lider.qtd} unidade(s) vendida(s)</strong>. ${nomes ? `Pelo ritmo de vendas dos últimos ${diasParaRecomendacao} dia(s), priorize: <strong>${nomes}</strong>. O cálculo busca manter aproximadamente 2 semanas de cobertura de estoque.` : `Não há produtos abaixo do nível de reposição calculado para o ritmo recente de vendas.`}${textoLucro}`;
}

// --- FOTOS DOS PRODUTOS ---
// Ficam em imagens/estoque/{sku} (pequenas, 480 px) e só são baixadas quando aparecem na tela.
// A versão maior, em imagens/loja/{sku}, é usada só na loja online.
window.fotoEstoqueBase64 = null;
window.fotoLojaBase64 = null;

function definirFotoEstoque(dados, rotulo) {
    window.fotoEstoqueBase64 = dados;
    const previa = document.getElementById('estFotoPrevia');
    previa.src = dados || ''; previa.style.display = dados ? 'block' : 'none';
    const nome = document.getElementById('estFotoNome');
    nome.textContent = dados ? `✅ ${rotulo || 'Foto escolhida'}` : 'Nenhuma foto escolhida';
    nome.style.color = dados ? 'var(--success)' : '';
}

function processarFotoEstoque(evento) {
    // Duas versões: uma pequena, para as listas, e uma maior, para o cliente ver de perto na loja.
    carregarFotoDoCampo(evento, 480, dados => { if (dados) definirFotoEstoque(dados, evento.target.files[0]?.name); });
    const arquivo = evento.target.files[0]; if (!arquivo) return;
    window.fotosProcessando++;
    reduzirImagem(arquivo, 1100).then(d => { if (evento.target.files[0] === arquivo) window.fotoLojaBase64 = d; }).catch(() => {}).finally(() => { window.fotosProcessando--; });
}

function limparFotoEstoque() {
    window.fotoEstoqueBase64 = null;
    window.fotoLojaBase64 = null;
    document.getElementById('estFoto').value = '';
    definirFotoEstoque(null);
}

// Miniatura que carrega sozinha quando aparece na tela.
function miniaturaProduto(item, tamanho) {
    if (!item.fotoEm) return '';
    const chave = `e:${item.sku}:${item.fotoEm}`, foto = window.cacheFotos.get(chave);
    const estilo = `width:${tamanho}px; height:${tamanho}px; object-fit:cover; border-radius:6px; vertical-align:middle; margin-right:8px; background:#333;`;
    return foto ? `<img src="${esc(foto)}" alt="" style="${estilo}">` : `<img alt="" data-foto-estoque="${item.sku}" data-versao="${item.fotoEm}" style="${estilo}">`;
}

let observadorFotosEstoque = null;
function carregarFotosEstoqueVisiveis() {
    if (!observadorFotosEstoque) observadorFotosEstoque = new IntersectionObserver(entradas => {
        entradas.filter(e => e.isIntersecting).forEach(e => {
            const img = e.target; observadorFotosEstoque.unobserve(img);
            const chave = `e:${img.dataset.fotoEstoque}:${img.dataset.versao}`;
            const usar = d => { if (d) { window.cacheFotos.set(chave, d); document.querySelectorAll(`img[data-foto-estoque="${img.dataset.fotoEstoque}"]`).forEach(x => { x.src = d; x.removeAttribute('data-foto-estoque'); }); } };
            if (window.cacheFotos.has(chave)) usar(window.cacheFotos.get(chave));
            else db.ref('imagens/estoque/' + img.dataset.fotoEstoque).once('value').then(s => usar(s.val())).catch(() => {});
        });
    }, { rootMargin: '200px' });
    document.querySelectorAll('img[data-foto-estoque]').forEach(img => observadorFotosEstoque.observe(img));
}

// --- KITS E COMBOS ---
// kits/{id}: { id, nome, preco, itens: { sku: quantidade } }
window.kits = [];
window.idKitEditando = null;

function produtosDoKit(k) {
    return Object.entries(k.itens || {}).map(([sku, qtd]) => ({ sku, qtd: Number(qtd) || 0, item: window.estoqueSalvo.find(i => i.sku === sku) }));
}
// Quantos kits completos o estoque permite montar.
function kitsDisponiveis(k, uso = {}) {
    const partes = produtosDoKit(k);
    if (!partes.length || partes.some(p => !p.item || p.qtd <= 0)) return 0;
    return Math.max(0, Math.min(...partes.map(p => Math.floor(((Number(p.item.stock) || 0) - (uso[p.sku] || 0)) / p.qtd))));
}
function precoSeparado(k) { return produtosDoKit(k).reduce((s, p) => s + (p.item ? (Number(p.item.preco) || 0) * p.qtd : 0), 0); }

function adicionarLinhaKit(sku = '', qtd = 1) {
    const linha = document.createElement('div');
    linha.className = 'linha-kit';
    linha.style.cssText = 'display:flex; gap:6px; align-items:center; margin-bottom:8px;';
    const opcoes = [...window.estoqueSalvo].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map(i => `<option value="${i.sku}" ${i.sku === sku ? 'selected' : ''}>${esc(i.nome)} · ${esc(i.cor)} (${formatarMoeda(Number(i.preco) || 0)})</option>`).join('');
    linha.innerHTML = `<select class="kit-sku" onchange="atualizarResumoKit()" aria-label="Produto" style="flex:3; min-width:0;"><option value="">Escolha o produto</option>${opcoes}</select>
        <input type="number" inputmode="numeric" class="kit-qtd" value="${qtd}" min="1" oninput="atualizarResumoKit()" aria-label="Quantidade" style="flex:1; min-width:0; max-width:80px;">
        <button class="btn-remove-fila" onclick="this.parentElement.remove(); atualizarResumoKit();" aria-label="Tirar do kit">X</button>`;
    document.getElementById('kitItens').appendChild(linha);
    atualizarResumoKit();
}

function lerFormularioKit() {
    const itens = {};
    document.querySelectorAll('#kitItens .linha-kit').forEach(l => {
        const sku = l.querySelector('.kit-sku').value, qtd = parseInt(l.querySelector('.kit-qtd').value) || 0;
        if (sku && qtd > 0) itens[sku] = (itens[sku] || 0) + qtd;
    });
    return { nome: document.getElementById('kitNome').value.trim(), preco: parseFloat(document.getElementById('kitPreco').value), itens };
}

function atualizarResumoKit() {
    const k = lerFormularioKit(), separado = precoSeparado(k), el = document.getElementById('kitResumo');
    if (!Object.keys(k.itens).length) { el.textContent = 'Adicione os produtos que formam o kit.'; return; }
    const eco = separado - (k.preco || 0);
    el.innerHTML = `Separados custariam <strong>${formatarMoeda(separado)}</strong>` + (k.preco > 0 ? (eco > 0 ? ` · o cliente economiza <strong style="color:var(--success);">${formatarMoeda(eco)}</strong>` : ' · o kit não dá desconto') : '');
}

function salvarKit() {
    const k = lerFormularioKit();
    if (!k.nome) { avisar('Dê um nome ao kit.'); return; }
    if (isNaN(k.preco) || k.preco <= 0) { avisar('Informe o preço do kit.'); return; }
    if (!Object.keys(k.itens).length) { avisar('Adicione pelo menos um produto ao kit.'); return; }
    const total = Object.values(k.itens).reduce((s, q) => s + q, 0);
    if (total < 2) { avisar('Um kit precisa de pelo menos 2 peças (ex: 2 do mesmo produto ou 2 produtos diferentes).'); return; }
    const id = window.idKitEditando || Date.now();
    gravarComTrava('btnSalvarKit', { ['kits/' + id]: { id, nome: k.nome, preco: k.preco, itens: k.itens } }, () => {
        cancelarEdicaoKit(); avisar(`Kit "${k.nome}" salvo! Ele já aparece na Venda rápida.`);
    });
}

function editarKit(id) {
    const k = window.kits.find(x => x.id === id); if (!k) return;
    cancelarEdicaoKit();
    window.idKitEditando = id;
    document.getElementById('kitNome').value = k.nome;
    document.getElementById('kitPreco').value = k.preco;
    document.getElementById('kitItens').innerHTML = '';
    Object.entries(k.itens || {}).forEach(([sku, qtd]) => adicionarLinhaKit(sku, qtd));
    document.getElementById('tituloKit').textContent = `✏️ Editando kit "${k.nome}"`;
    document.getElementById('btnSalvarKit').innerHTML = '🔄 Atualizar kit';
    document.getElementById('btnCancelarKit').style.display = 'block';
    document.getElementById('cardKits').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoKit() {
    window.idKitEditando = null;
    document.getElementById('kitNome').value = ''; document.getElementById('kitPreco').value = '';
    document.getElementById('kitItens').innerHTML = '';
    document.getElementById('tituloKit').textContent = '🎁 Kits e combos';
    document.getElementById('btnSalvarKit').innerHTML = '💾 Salvar kit';
    document.getElementById('btnCancelarKit').style.display = 'none';
    atualizarResumoKit();
}

function excluirKit(id) {
    const k = window.kits.find(x => x.id === id); if (!k) return;
    if (!confirm(`Excluir o kit "${k.nome}"? Os produtos continuam no estoque.`)) return;
    if (window.idKitEditando === id) cancelarEdicaoKit();
    db.ref('kits/' + id).remove().catch(err => avisar('Erro ao excluir: ' + err.message));
}

function renderizarKits() {
    const el = document.getElementById('listaKits');
    if (!el) return;
    if (!window.kits.length) { el.innerHTML = '<p style="color:var(--text-muted); font-size:13px; margin:0;">Nenhum kit cadastrado.</p>'; return; }
    el.innerHTML = window.kits.map(k => {
        const partes = produtosDoKit(k), falta = partes.some(p => !p.item), disp = kitsDisponiveis(k);
        return `<div class="vr-linha" style="align-items:flex-start;">
            <span style="flex:1;">🎁 <strong>${esc(k.nome)}</strong> · <strong style="color:var(--accent);">${formatarMoeda(k.preco)}</strong>
                <br><span style="font-size:12px; color:var(--text-muted);">${partes.map(p => `${p.qtd}x ${p.item ? esc(p.item.nome) + ' ' + esc(p.item.cor) : '<span style="color:var(--danger);">produto excluído</span>'}`).join(' + ')}</span>
                <br><span style="font-size:12px; color:${falta || !disp ? 'var(--danger)' : 'var(--success)'};">${falta ? '⚠️ Edite o kit: um produto foi excluído' : `Dá para montar ${disp} kit(s) com o estoque atual`}</span></span>
            <button onclick="editarKit(${k.id})" aria-label="Editar kit">✏️</button>
            <button onclick="excluirKit(${k.id})" aria-label="Excluir kit" style="background:var(--danger);">🗑️</button></div>`;
    }).join('');
}
