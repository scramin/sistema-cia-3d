// CiA Collectibles 3D - Abas Encomendas e Clientes: etapas, prazos, pagamentos (sinal/restante) e cadastro de clientes.

function acharCliente(nome, whats) {
    const n = normalizar(nome.trim()), w = numeroWhatsApp(whats);
    return window.clientes.find(c => normalizar(c.nome.trim()) === n) || (w ? window.clientes.find(c => numeroWhatsApp(c.whatsapp) === w) : null);
}

function encomendasDoCliente(c) { return window.encomendas.filter(e => e.clienteId === c.id); }

function renderizarClientes() {
    document.getElementById('listaClientesNomes').innerHTML = window.clientes.map(c => `<option value="${esc(c.nome)}">`).join('');
    document.getElementById('totalClientes').textContent = window.clientes.length ? `(${window.clientes.length})` : '';
    const busca = normalizar(document.getElementById('cliBusca').value);
    const lista = window.clientes.filter(c => !busca || normalizar(`${c.nome} ${c.whatsapp || ''} ${c.instagram || ''} ${c.obs || ''}`).includes(busca));
    const el = document.getElementById('listaClientes');
    if (!lista.length) { el.innerHTML = `<div class="empty-state">${window.clientes.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.'}</div>`; return; }
    el.innerHTML = lista.map(c => {
        const encs = encomendasDoCliente(c);
        const gasto = encs.reduce((s, e) => s + valorPago(e), 0);
        const num = numeroWhatsApp(c.whatsapp), insta = (c.instagram || '').replace(/^@/, '').trim();
        return `<div class="saved-card"><div class="saved-card-content">
            <h3 class="saved-title">${esc(c.nome)}</h3>
            ${c.whatsapp ? `<div class="saved-detail"><span style="color:var(--text-muted)">WhatsApp:</span><span>${num ? `<a href="${linkWhatsApp(num)}" target="_blank" rel="noopener" style="color:#25d366;">${esc(c.whatsapp)}</a>` : esc(c.whatsapp)}</span></div>` : ''}
            ${insta ? `<div class="saved-detail"><span style="color:var(--text-muted)">Instagram:</span><span><a href="https://instagram.com/${encodeURIComponent(insta)}" target="_blank" rel="noopener" style="color:#e1306c;">@${esc(insta)}</a></span></div>` : ''}
            <div class="saved-detail"><span style="color:var(--text-muted)">Encomendas:</span><span>${encs.length}</span></div>
            <div class="saved-detail"><span style="color:var(--text-muted)">Total pago:</span><span style="color:var(--success); font-weight:bold;">${formatarMoeda(gasto)}</span></div>
            ${c.obs ? `<div style="font-size:12px; color:var(--text-muted); margin-top:6px;">📝 ${esc(c.obs)}</div>` : ''}
            <div class="enc-acoes" style="grid-template-columns: repeat(3, 1fr);">
                <button style="background:var(--accent);" onclick="novaEncomendaParaCliente(${c.id})" title="Nova encomenda">🤝 Encomenda</button>
                <button style="background:#555;" onclick="editarCliente(${c.id})" aria-label="Editar cliente">✏️ Editar</button>
                <button style="background:var(--danger);" onclick="excluirCliente(${c.id})" aria-label="Excluir cliente">🗑️</button>
            </div>
        </div></div>`;
    }).join('');
}

function salvarCliente() {
    const nome = document.getElementById('cliNome').value.trim();
    const whatsapp = document.getElementById('cliWhats').value.trim();
    const instagram = document.getElementById('cliInsta').value.trim();
    const obs = document.getElementById('cliObs').value.trim();
    if (!nome) { avisar('Informe o nome do cliente.'); return; }
    if (whatsapp && !numeroWhatsApp(whatsapp)) { avisar('WhatsApp inválido. Use DDD + número, ex: (67) 99999-9999.'); return; }
    const id = window.idClienteEditando || Date.now();
    const outro = acharCliente(nome, '');
    if (outro && outro.id !== id && !confirm(`Já existe um cliente chamado "${outro.nome}". Salvar mesmo assim?`)) return;
    const updates = {};
    const p = `clientes/${id}/`;
    Object.assign(updates, { [p + 'id']: id, [p + 'nome']: nome, [p + 'whatsapp']: whatsapp, [p + 'instagram']: instagram, [p + 'obs']: obs });
    if (!window.idClienteEditando) updates[p + 'criadoEm'] = Date.now();
    // Mantém o nome e o WhatsApp das encomendas deste cliente em dia.
    window.encomendas.filter(e => e.clienteId === id).forEach(e => { updates[`encomendas/${e.id}/clienteNome`] = nome; updates[`encomendas/${e.id}/whatsapp`] = whatsapp; });
    gravarComTrava('btnSalvarCliente', updates, () => cancelarEdicaoCliente());
}

function editarCliente(id) {
    const c = window.clientes.find(x => x.id === id); if (!c) return;
    window.idClienteEditando = id;
    document.getElementById('cliNome').value = c.nome;
    document.getElementById('cliWhats').value = c.whatsapp || '';
    document.getElementById('cliInsta').value = c.instagram || '';
    document.getElementById('cliObs').value = c.obs || '';
    document.getElementById('tituloCliente').textContent = `✏️ Editando ${c.nome}`;
    document.getElementById('btnSalvarCliente').innerHTML = '🔄 Atualizar cliente';
    document.getElementById('btnCancelarCliente').style.display = 'block';
    document.getElementById('cardFormCliente').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoCliente() {
    window.idClienteEditando = null;
    ['cliNome', 'cliWhats', 'cliInsta', 'cliObs'].forEach(i => document.getElementById(i).value = '');
    document.getElementById('tituloCliente').textContent = '👥 Novo Cliente';
    document.getElementById('btnSalvarCliente').innerHTML = '💾 Salvar cliente';
    document.getElementById('btnCancelarCliente').style.display = 'none';
}

function excluirCliente(id) {
    const c = window.clientes.find(x => x.id === id); if (!c) return;
    const n = encomendasDoCliente(c).length;
    if (!confirm(`Excluir o cliente "${c.nome}"?` + (n ? `\n\nAs ${n} encomenda(s) dele continuam salvas, com o nome.` : ''))) return;
    if (window.idClienteEditando === id) cancelarEdicaoCliente();
    db.ref('clientes/' + id).remove().catch(err => avisar('Erro ao excluir: ' + err.message));
}

function novaEncomendaParaCliente(id) {
    const c = window.clientes.find(x => x.id === id); if (!c) return;
    cancelarEdicaoEncomenda();
    document.getElementById('encCliente').value = c.nome;
    document.getElementById('encWhats').value = c.whatsapp || '';
    abrirAba('tab-encomendas');
    document.getElementById('cardFormEncomenda').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('encDesc').focus();
}

// --- ENCOMENDAS ---
const ETAPAS = [
    { id: 'orcado', nome: 'Orçado', cor: '#aaaaaa' },
    { id: 'aprovado', nome: 'Aprovado', cor: '#4da3ff' },
    { id: 'imprimindo', nome: 'Imprimindo', cor: '#ff8a33' },
    { id: 'pintura', nome: 'Pintura / acabamento', cor: '#c084fc' },
    { id: 'pronto', nome: 'Pronto', cor: '#ffcc00' },
    { id: 'entregue', nome: 'Entregue', cor: '#00cc66' },
    { id: 'cancelada', nome: 'Cancelada', cor: '#ff4444' }
];
const etapaInfo = id => ETAPAS.find(e => e.id === id) || ETAPAS[0];

function valorPago(e) { return Object.values(e.pagamentos || {}).reduce((s, p) => s + (Number(p.valor) || 0), 0); }
function valorFalta(e) { return Math.max(0, Math.round(((Number(e.valorTotal) || 0) - valorPago(e)) * 100) / 100); }
function encEmAndamento(e) { return e.etapa !== 'entregue' && e.etapa !== 'cancelada'; }
function diasAtePrazo(e) {
    if (!e.prazo) return null;
    return Math.round((new Date(e.prazo + 'T00:00') - new Date(obterDataLocalISO() + 'T00:00')) / 86400000);
}
function encAtrasada(e) { const d = diasAtePrazo(e); return encEmAndamento(e) && d !== null && d < 0; }

function textoPrazo(e) {
    const d = diasAtePrazo(e);
    if (d === null) return 'sem prazo';
    const data = e.prazo.split('-').reverse().slice(0, 2).join('/');
    if (!encEmAndamento(e)) return data;
    if (d < 0) return `${data} · <strong style="color:var(--danger);">atrasada ${-d} dia(s)</strong>`;
    if (d === 0) return `${data} · <strong style="color:var(--warning);">hoje</strong>`;
    if (d === 1) return `${data} · <strong style="color:var(--warning);">amanhã</strong>`;
    return `${data} · em ${d} dias`;
}

// --- LEMBRETE DE PRAZOS ---
// Aviso no topo ao abrir o sistema: encomendas atrasadas ou que vencem hoje/amanhã.
function urgentes() {
    return window.encomendas.filter(encEmAndamento).filter(e => { const d = diasAtePrazo(e); return d !== null && d <= 1; })
        .sort((a, b) => diasAtePrazo(a) - diasAtePrazo(b));
}

function checarPrazos() {
    const aviso = document.getElementById('avisoPrazos');
    let adiado = false;
    try { adiado = sessionStorage.getItem('prazosAdiado') === obterDataLocalISO(); } catch (_) {}
    const lista = urgentes();
    if (!lista.length || adiado) { aviso.style.display = 'none'; return; }
    const atrasadas = lista.filter(e => diasAtePrazo(e) < 0).length;
    const quando = e => { const d = diasAtePrazo(e); return d < 0 ? `atrasada ${-d} dia(s)` : d === 0 ? 'vence hoje' : 'vence amanhã'; };
    const nomes = lista.slice(0, 3).map(e => `<strong>#${e.numero} ${esc(e.clienteNome.split(' ')[0])}</strong> (${quando(e)})`).join(', ') + (lista.length > 3 ? ` e mais ${lista.length - 3}` : '');
    document.getElementById('textoAvisoPrazos').innerHTML = `${atrasadas ? '🔴' : '⏰'} <strong>${lista.length} encomenda(s) pedem atenção:</strong> ${nomes}.`;
    aviso.style.display = 'flex';
}

function verEncomendasUrgentes() {
    const temAtrasada = urgentes().some(e => diasAtePrazo(e) < 0);
    document.getElementById('encFiltro').value = temAtrasada ? 'atrasadas' : 'andamento';
    abrirAba('tab-encomendas');
    document.getElementById('listaEncomendas').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function adiarAvisoPrazos() {
    try { sessionStorage.setItem('prazosAdiado', obterDataLocalISO()); } catch (_) {}
    document.getElementById('avisoPrazos').style.display = 'none';
}

function renderizarEncomendas() {
    checarPrazos();
    const todas = window.encomendas;
    const andamento = todas.filter(encEmAndamento);
    const atrasadas = andamento.filter(encAtrasada);
    document.getElementById('encAndamento').textContent = andamento.length;
    document.getElementById('encReceber').textContent = formatarMoeda(todas.filter(e => e.etapa !== 'cancelada').reduce((s, e) => s + valorFalta(e), 0));
    document.getElementById('encAtrasadas').textContent = atrasadas.length;
    document.getElementById('encSemana').textContent = andamento.filter(e => { const d = diasAtePrazo(e); return d !== null && d >= 0 && d <= 7; }).length;
    const badge = document.getElementById('badge-encomendas');
    badge.style.display = andamento.length ? 'inline' : 'none';
    badge.textContent = atrasadas.length ? `⚠️${andamento.length}` : andamento.length;
    badge.style.background = atrasadas.length ? 'var(--danger)' : '';
    badge.style.color = atrasadas.length ? '#fff' : '';
    badge.title = atrasadas.length ? `${atrasadas.length} atrasada(s)` : 'Em andamento';

    const filtro = document.getElementById('encFiltro').value;
    const busca = normalizar(document.getElementById('encBusca').value);
    let lista = todas.filter(e => ({
        andamento: encEmAndamento(e), atrasadas: encAtrasada(e), receber: e.etapa !== 'cancelada' && valorFalta(e) > 0, todas: true
    })[filtro]);
    if (busca) lista = lista.filter(e => normalizar(`#${e.numero} ${e.numero} ${e.clienteNome} ${e.descricao} ${e.obs || ''}`).includes(busca));
    // Em andamento: prazo mais próximo primeiro; concluídas: mais recentes primeiro.
    lista.sort((a, b) => (encEmAndamento(b) - encEmAndamento(a)) || (encEmAndamento(a)
        ? (a.prazo || '9999') .localeCompare(b.prazo || '9999') || a.numero - b.numero
        : (b.criadoEm || 0) - (a.criadoEm || 0)));

    const el = document.getElementById('listaEncomendas');
    if (!lista.length) { el.innerHTML = `<div class="empty-state">${todas.length ? 'Nenhuma encomenda neste filtro.' : 'Nenhuma encomenda ainda. Cadastre acima ou use "Criar encomenda" na Fila.'}</div>`; return; }
    el.innerHTML = lista.map(e => {
        const et = etapaInfo(e.etapa), pago = valorPago(e), falta = valorFalta(e), d = diasAtePrazo(e);
        const classe = encAtrasada(e) ? 'atrasada' : (encEmAndamento(e) && d !== null && d <= 2 ? 'vencendo' : '');
        const opcoes = ETAPAS.map(x => `<option value="${x.id}" ${x.id === e.etapa ? 'selected' : ''}>${x.nome}</option>`).join('');
        const itens = (e.itens || []).length ? `<div style="font-size:12px; color:var(--text-muted); margin:4px 0 6px;">${e.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join(' · ')}</div>` : '';
        return `<div class="saved-card enc-card ${classe}"><div class="saved-card-content">
            <div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;">
                <h3 class="saved-title" style="margin-bottom:4px;">#${e.numero} · ${esc(e.clienteNome)}</h3>
                <span class="etapa-badge" style="background:${et.cor};">${et.nome}</span>
            </div>
            <div style="font-size:14px; margin-bottom:4px;">${esc(e.descricao)}</div>${itens}
            <div class="saved-detail"><span style="color:var(--text-muted)">Prazo:</span><span>${textoPrazo(e)}</span></div>
            <div class="saved-detail"><span style="color:var(--text-muted)">Entrega:</span><span>${esc(e.entrega || '-')}</span></div>
            <div class="saved-detail"><span style="color:var(--text-muted)">Pago:</span><span style="color:var(--success);">${formatarMoeda(pago)}</span></div>
            <div class="saved-detail"><span style="color:var(--text-muted)">Falta:</span><span style="color:${falta > 0 ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${falta > 0 ? formatarMoeda(falta) : 'Quitado ✔'}</span></div>
            ${e.obs ? `<div style="font-size:12px; color:var(--text-muted); margin-top:4px;">📝 ${esc(e.obs)}</div>` : ''}
            <div class="saved-detail saved-total"><span>Total:</span><span style="color:var(--accent)">${formatarMoeda(Number(e.valorTotal) || 0)}</span></div>
            <select onchange="mudarEtapa(${e.id}, this.value)" aria-label="Etapa da encomenda" style="margin-top:8px; padding:8px; font-size:14px;">${opcoes}</select>
            <div class="enc-acoes">
                <button style="background:var(--accent);" onclick="abrirPagamento(${e.id})" title="Registrar pagamento" aria-label="Registrar pagamento">💰</button>
                <button style="background:#25d366; color:#000;" onclick="whatsappEncomenda(${e.id})" title="Mensagem no WhatsApp" aria-label="Mensagem no WhatsApp">📲</button>
                <button style="background:#555;" onclick="editarEncomenda(${e.id})" title="Editar" aria-label="Editar encomenda">✏️</button>
                <button style="background:var(--danger);" onclick="excluirEncomenda(${e.id})" title="Excluir" aria-label="Excluir encomenda">🗑️</button>
            </div>
        </div></div>`;
    }).join('');
}

function preencherWhatsEncomenda() {
    const c = acharCliente(document.getElementById('encCliente').value, '');
    const campo = document.getElementById('encWhats');
    if (c && c.whatsapp && !campo.value) campo.value = c.whatsapp;
}

function salvarEncomenda() {
    const clienteNome = document.getElementById('encCliente').value.trim();
    const whatsapp = document.getElementById('encWhats').value.trim();
    const descricao = document.getElementById('encDesc').value.trim();
    const valorTotal = parseFloat(document.getElementById('encValor').value);
    const prazo = document.getElementById('encPrazo').value;
    const entrega = document.getElementById('encEntrega').value;
    const obs = document.getElementById('encObs').value.trim();
    if (!clienteNome) { avisar('Informe o cliente.'); return; }
    if (!descricao) { avisar('Descreva o que foi encomendado.'); return; }
    if (isNaN(valorTotal) || valorTotal < 0) { avisar('Informe o valor total.'); return; }
    if (whatsapp && !numeroWhatsApp(whatsapp)) { avisar('WhatsApp inválido. Use DDD + número, ex: (67) 99999-9999.'); return; }

    const updates = {};
    let cliente = acharCliente(clienteNome, whatsapp);
    if (!cliente) {
        cliente = { id: Date.now() + 1, nome: clienteNome, whatsapp, instagram: '', obs: '', criadoEm: Date.now() };
        updates['clientes/' + cliente.id] = cliente;
    } else if (whatsapp && !cliente.whatsapp) {
        updates[`clientes/${cliente.id}/whatsapp`] = whatsapp;
    }
    const dados = { clienteId: cliente.id, clienteNome: cliente.nome, whatsapp: whatsapp || cliente.whatsapp || '', descricao, valorTotal, prazo, entrega, obs };

    if (window.idEncomendaEditando) {
        const id = window.idEncomendaEditando;
        if (!window.encomendas.some(e => e.id === id)) { avisar('Esta encomenda foi excluída.'); cancelarEdicaoEncomenda(); return; }
        Object.entries(dados).forEach(([k, v]) => updates[`encomendas/${id}/${k}`] = v);
        gravarComTrava('btnSalvarEncomenda', updates, () => cancelarEdicaoEncomenda());
        return;
    }
    const id = Date.now();
    const numero = window.encomendas.reduce((m, e) => Math.max(m, e.numero || 0), 0) + 1;
    const nova = { id, numero, ...dados, etapa: 'orcado', criadoEm: Date.now() };
    if (window.encomendaItensRascunho) nova.itens = window.encomendaItensRascunho;
    updates['encomendas/' + id] = nova;
    gravarComTrava('btnSalvarEncomenda', updates, () => {
        cancelarEdicaoEncomenda();
        document.getElementById('encFiltro').value = 'andamento'; renderizarEncomendas();
        avisar(`Encomenda #${numero} criada! Quando receber o sinal, toque em 💰 na encomenda.`);
    });
}

function editarEncomenda(id) {
    const e = window.encomendas.find(x => x.id === id); if (!e) return;
    window.idEncomendaEditando = id; window.encomendaItensRascunho = null;
    document.getElementById('encCliente').value = e.clienteNome;
    document.getElementById('encWhats').value = e.whatsapp || '';
    document.getElementById('encDesc').value = e.descricao;
    document.getElementById('encValor').value = e.valorTotal;
    document.getElementById('encPrazo').value = e.prazo || '';
    garantirOpcao(document.getElementById('encEntrega'), e.entrega || 'Retirada');
    document.getElementById('encObs').value = e.obs || '';
    document.getElementById('encItensInfo').style.display = 'none';
    document.getElementById('tituloEncomenda').textContent = `✏️ Editando encomenda #${e.numero}`;
    document.getElementById('btnSalvarEncomenda').innerHTML = '🔄 Atualizar encomenda';
    document.getElementById('btnCancelarEncomenda').style.display = 'block';
    document.getElementById('cardFormEncomenda').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoEncomenda() {
    window.idEncomendaEditando = null; window.encomendaItensRascunho = null;
    ['encCliente', 'encWhats', 'encDesc', 'encValor', 'encPrazo', 'encObs'].forEach(i => document.getElementById(i).value = '');
    document.getElementById('encEntrega').selectedIndex = 0;
    document.getElementById('encItensInfo').style.display = 'none';
    document.getElementById('tituloEncomenda').textContent = '🤝 Nova Encomenda';
    document.getElementById('btnSalvarEncomenda').innerHTML = '💾 Salvar encomenda';
    document.getElementById('btnCancelarEncomenda').style.display = 'none';
}

function mudarEtapa(id, etapa) {
    const e = window.encomendas.find(x => x.id === id); if (!e) return;
    db.ref('encomendas/' + id).update({ etapa, etapaEm: Date.now() }).then(() => {
        const falta = valorFalta(e);
        if (etapa === 'entregue' && falta > 0 && confirm(`Encomenda #${e.numero} entregue, mas ainda faltam ${formatarMoeda(falta)}. Registrar o pagamento agora?`)) abrirPagamento(id);
        else if (etapa === 'pronto' && confirm(`Avisar ${e.clienteNome} pelo WhatsApp que está pronta?`)) whatsappEncomenda(id);
    }).catch(err => avisar('Erro ao mudar a etapa: ' + err.message));
}

function excluirEncomenda(id) {
    const e = window.encomendas.find(x => x.id === id); if (!e) return;
    if (valorPago(e) > 0) {
        avisar(`A encomenda #${e.numero} já tem pagamentos lançados no Caixa. Para desistir dela, mude a etapa para "Cancelada" (o dinheiro continua no Caixa; se devolver, lance uma saída).`);
        return;
    }
    if (!confirm(`Excluir a encomenda #${e.numero} de ${e.clienteNome}?`)) return;
    if (window.idEncomendaEditando === id) cancelarEdicaoEncomenda();
    db.ref('encomendas/' + id).remove().catch(err => avisar('Erro ao excluir: ' + err.message));
}

function whatsappEncomenda(id) {
    const e = window.encomendas.find(x => x.id === id); if (!e) return;
    const primeiro = e.clienteNome.split(' ')[0], falta = valorFalta(e), pago = valorPago(e);
    const prazo = e.prazo ? e.prazo.split('-').reverse().join('/') : '';
    let msg;
    if (e.etapa === 'orcado') {
        const sinal = Math.round((Number(e.valorTotal) || 0) * window.config.sinalPercentual) / 100;
        msg = `Olá, ${primeiro}! Segue o orçamento da sua encomenda #${e.numero}:\n${e.descricao}\nTotal: ${formatarMoeda(Number(e.valorTotal) || 0)}` + (prazo ? `\nPrevisão de entrega: ${prazo}` : '') + (sinal > 0 && pago === 0 ? `\n\nPara confirmar, o sinal é de ${formatarMoeda(sinal)}.` : '');
    } else if (e.etapa === 'pronto') {
        msg = `Olá, ${primeiro}! Sua encomenda #${e.numero} (${e.descricao}) está pronta! 🎉` + (falta > 0 ? `\nValor restante: ${formatarMoeda(falta)}.` : '') + (e.entrega ? `\nForma de entrega: ${e.entrega}.` : '');
    } else if (e.etapa === 'entregue') {
        msg = `Olá, ${primeiro}! Obrigado pela compra! Esperamos que goste da sua encomenda #${e.numero}. 😊`;
    } else if (e.etapa === 'cancelada') {
        msg = `Olá, ${primeiro}! Sobre a encomenda #${e.numero} (${e.descricao}):`;
    } else {
        msg = `Olá, ${primeiro}! Sua encomenda #${e.numero} (${e.descricao}) está em produção: ${etapaInfo(e.etapa).nome}.` + (prazo ? `\nPrevisão de entrega: ${prazo}.` : '');
    }
    window.open(linkWhatsApp(numeroWhatsApp(e.whatsapp), msg), '_blank');
}

// Fila -> formulário de encomenda (itens, total e cliente).
function criarEncomendaDaFila() {
    if (!window.filaItens.length) { avisar('A Fila está vazia.'); return; }
    const itens = [...window.filaItens].sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0)).map(i => ({ qtd: i.qtd, nome: i.nome, subtotal: i.subtotal }));
    cancelarEdicaoEncomenda();
    window.encomendaItensRascunho = itens;
    document.getElementById('encCliente').value = document.getElementById('nomeClienteFila').value.trim();
    document.getElementById('encWhats').value = document.getElementById('telefoneClienteFila').value.trim();
    preencherWhatsEncomenda();
    document.getElementById('encDesc').value = itens.map(i => `${i.qtd}x ${i.nome}`).join(', ');
    document.getElementById('encValor').value = itens.reduce((s, i) => s + i.subtotal, 0).toFixed(2);
    const info = document.getElementById('encItensInfo');
    info.style.display = 'block'; info.textContent = `📋 ${itens.length} item(ns) vindos da Fila. A Fila continua igual.`;
    abrirAba('tab-encomendas');
    document.getElementById('cardFormEncomenda').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('encPrazo').focus();
}

function abrirPagamento(id) {
    const e = window.encomendas.find(x => x.id === id); if (!e) return;
    const pago = valorPago(e), falta = valorFalta(e);
    if (falta <= 0 && !confirm(`A encomenda #${e.numero} já está quitada. Registrar outro pagamento mesmo assim?`)) return;
    window.pagamentoEncomendaId = id;
    const sugestao = pago === 0 ? Math.round((Number(e.valorTotal) || 0) * window.config.sinalPercentual) / 100 : falta;
    document.getElementById('pagInfo').innerHTML = `#${e.numero} · ${esc(e.clienteNome)} — Total ${formatarMoeda(Number(e.valorTotal) || 0)} · Pago ${formatarMoeda(pago)} · <strong>Falta ${formatarMoeda(falta)}</strong>` + (pago === 0 ? `<br>Sugestão: sinal de ${window.config.sinalPercentual}%.` : '');
    document.getElementById('pagValor').value = sugestao > 0 ? sugestao.toFixed(2) : '';
    const sel = document.getElementById('pagForma');
    sel.innerHTML = Object.entries(TAXAS_MERCADO_PAGO).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    sel.value = 'sem_taxa';
    document.getElementById('pagData').value = obterDataLocalISO();
    atualizarResumoPagamento();
    document.getElementById('modalPagamento').style.display = 'flex';
}

function atualizarResumoPagamento() {
    const valor = parseFloat(document.getElementById('pagValor').value) || 0;
    const r = calcularTaxaPara(valor, document.getElementById('pagForma').value);
    document.getElementById('pagResumo').innerHTML = r.taxaPercentual > 0 && valor > 0
        ? `Taxa ${r.taxaPercentual.toFixed(2).replace('.', ',')}%: <strong style="color:var(--danger)">${formatarMoeda(r.taxaValor)}</strong> · Entra no Caixa: <strong style="color:var(--success)">${formatarMoeda(r.valorLiquido)}</strong>`
        : `Entra no Caixa: <strong style="color:var(--success)">${formatarMoeda(valor)}</strong>`;
}

function fecharPagamento() {
    window.pagamentoEncomendaId = null;
    document.getElementById('modalPagamento').style.display = 'none';
}

function confirmarPagamento() {
    const e = window.encomendas.find(x => x.id === window.pagamentoEncomendaId);
    if (!e) { fecharPagamento(); return; }
    const valor = Math.round((parseFloat(document.getElementById('pagValor').value) || 0) * 100) / 100;
    const data = document.getElementById('pagData').value;
    if (valor <= 0) { avisar('Informe o valor recebido.'); return; }
    if (!data) { avisar('Informe a data.'); return; }
    const pago = valorPago(e), falta = valorFalta(e);
    if (valor > falta + 0.005 && falta > 0 && !confirm(`O valor é maior do que falta (${formatarMoeda(falta)}). Registrar mesmo assim?`)) return;
    const tipo = pago === 0 ? (valor + 0.005 >= Number(e.valorTotal) ? 'Pagamento' : 'Sinal') : (valor + 0.005 >= falta ? 'Restante' : 'Parcial');
    const r = calcularTaxaPara(valor, document.getElementById('pagForma').value);
    const caixaId = Date.now();
    const pagamentoId = db.ref(`encomendas/${e.id}/pagamentos`).push().key;
    const transacao = {
        id: caixaId, data, tipo: 'entrada', categoria: 'Vendas',
        descricao: `${tipo} encomenda #${e.numero} - ${e.clienteNome}`,
        valor: r.valorLiquido, valorBruto: valor, formaPagamento: r.metodo, formaPagamentoLabel: r.label,
        taxaPercentual: r.taxaPercentual, taxaValor: r.taxaValor, skuVenda: '', qtdVendida: 0,
        encomendaId: e.id, pagamentoId
    };
    const updates = {
        [`caixa/${caixaId}`]: transacao,
        [`encomendas/${e.id}/pagamentos/${pagamentoId}`]: { valor, data, forma: r.metodo, tipo, caixaId }
    };
    // Recebeu o sinal: a encomenda está aprovada.
    if (e.etapa === 'orcado') { updates[`encomendas/${e.id}/etapa`] = 'aprovado'; updates[`encomendas/${e.id}/etapaEm`] = Date.now(); }
    gravarComTrava('btnConfirmarPagamento', updates, () => {
        fecharPagamento();
        avisar(`${tipo} de ${formatarMoeda(valor)} registrado na encomenda #${e.numero} e lançado no Caixa.`);
    });
}
