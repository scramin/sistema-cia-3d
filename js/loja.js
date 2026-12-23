// CiA Collectibles 3D - Aba Loja: pedidos feitos no site e configurações da loja online.
// Os pedidos ficam em pedidos/{id} e são criados e confirmados pelo servidor (repositório loja-cia).

const LOJA_PADRAO = {
    aberta: true, aviso: '', whatsapp: '5566981036904', instagram: 'ciacollectibles', cepOrigem: '', diasPreparo: 2, horaFeira: '18h',
    feiras: { 1: 'Coophalis', 2: 'Royal Boulevard', 3: 'Salas', 5: 'Buriti' },
    caixas: { P: { peso: 0.3, l: 12, a: 6, c: 17 }, M: { peso: 0.7, l: 16, a: 12, c: 20 }, G: { peso: 1.5, l: 25, a: 20, c: 30 } },
    nomeLegal: '', documento: '', endereco: ''
};
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
window.pedidosLoja = [];
window.configLojaSalva = null;
window.filtroPedidos = 'fazer';

function iniciarOuvintesLoja() {
    db.ref('pedidos').orderByChild('criadoEm').limitToLast(200).on('value', snap => {
        window.pedidosLoja = Object.values(snap.val() || {}).sort((a, b) => b.criadoEm - a.criadoEm);
        renderizarPedidosLoja();
    });
    db.ref('configuracoes/loja').on('value', snap => { window.configLojaSalva = snap.val(); preencherConfigLoja(); });
}

// --- CAMPOS DA LOJA NO CADASTRO DO PRODUTO ---
function camposLojaDoProduto() {
    return {
        naLoja: document.getElementById('estNaLoja').checked ? null : false, // null = aparece (padrão)
        categoria: document.getElementById('estCategoria').value.trim() || null,
        descricao: document.getElementById('estDescricao').value.trim() || null,
        caixa: document.getElementById('estCaixa').value
    };
}
function preencherCamposLoja(item) {
    document.getElementById('estNaLoja').checked = item.naLoja !== false;
    document.getElementById('estCategoria').value = item.categoria || '';
    document.getElementById('estDescricao').value = item.descricao || '';
    document.getElementById('estCaixa').value = item.caixa || 'M';
    const cats = [...new Set(window.estoqueSalvo.map(i => i.categoria).filter(Boolean))].sort();
    document.getElementById('listaCategorias').innerHTML = cats.map(c => `<option value="${esc(c)}">`).join('');
}
function avisoReserva(i) {
    const n = Object.values(i.reservas || {}).reduce((s, q) => s + (Number(q) || 0), 0);
    return (n ? `<div style="font-size:11px; color:var(--warning);">+${n} reservada(s) no site</div>` : '') + (i.naLoja === false ? '<div style="font-size:11px; color:var(--text-muted);">fora da loja</div>' : '');
}

// --- PEDIDOS ---
const GRUPOS_PEDIDOS = {
    fazer: ['📦 Para preparar', p => p.alerta || (p.status === 'pago' && p.etapa !== 'entregue')],
    aguardando: ['⏳ Aguardando pagamento', p => p.status === 'aguardando'],
    todos: ['📋 Todos', () => true]
};
function filtrarPedidos(f) { window.filtroPedidos = f; renderizarPedidosLoja(); }

function renderizarPedidosLoja() {
    const fazer = window.pedidosLoja.filter(GRUPOS_PEDIDOS.fazer[1]).length, badge = document.getElementById('badge-loja');
    badge.style.display = fazer ? 'inline' : 'none'; badge.textContent = fazer;
    document.getElementById('filtrosPedidos').innerHTML = Object.entries(GRUPOS_PEDIDOS).map(([k, [nome, f]]) => `<button class="tab-btn ${window.filtroPedidos === k ? 'active' : ''}" onclick="filtrarPedidos('${k}')" style="padding:8px 12px; font-size:13px;">${nome} (${window.pedidosLoja.filter(f).length})</button>`).join('');
    const lista = window.pedidosLoja.filter(GRUPOS_PEDIDOS[window.filtroPedidos][1]);
    document.getElementById('listaPedidos').innerHTML = lista.map(cartaoPedido).join('') || '<div class="empty-state">Nenhum pedido aqui.</div>';
}

function cartaoPedido(p) {
    const e = p.entrega || {}, c = p.cliente || {}, id = esc(p.id), ret = e.tipo === 'retirada', etapa = p.etapa || 'preparar', a = e.endereco || {};
    const [nome, cor] = { aguardando: [p.pagamentoEmAnalise ? 'Pagamento em análise' : 'Aguardando pagamento', 'var(--warning)'], pago: [{ preparar: 'Pago: preparar', pronto: ret ? 'Pronto para retirar' : 'Enviado', entregue: 'Entregue' }[etapa], 'var(--success)'], expirado: ['Não pagou a tempo', 'var(--text-muted)'], cancelado: ['Cancelado', 'var(--text-muted)'], estornado: ['Dinheiro devolvido', 'var(--danger)'] }[p.status] || [p.status, ''];
    const dia = ret && e.data ? `${DIAS_SEMANA[new Date(e.data + 'T12:00:00').getDay()]}, ${e.data.split('-').reverse().slice(0, 2).join('/')}` : '';
    const primeiro = String(c.nome || '').split(' ')[0];
    const msg = etapa === 'pronto' ? (ret ? `Olá, ${primeiro}! Seu pedido ${p.id} está pronto. Retire na feira ${e.feira}, ${dia}, a partir das ${e.hora}.` : `Olá, ${primeiro}! Seu pedido ${p.id} foi enviado por ${e.servico}.${p.rastreio ? ' Código de rastreio: ' + p.rastreio : ''}`) : `Olá, ${primeiro}! Aqui é da CiA Collectibles 3D, sobre o seu pedido ${p.id}.`;
    const botao = (t, acao, classe = '') => `<button class="btn-backup ${classe}" onclick="${acao}" style="min-height:42px;">${t}</button>`;
    return `<div style="border:1px solid var(--border); border-radius:10px; padding:14px; margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;"><strong>#${id}</strong><strong style="color:${cor};">${esc(nome)}</strong></div>
        <div style="font-size:12px; color:var(--text-muted);">${new Date(p.criadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>
        ${p.alerta ? `<div style="background:#3a1f14; color:#ffd2b8; border-radius:8px; padding:10px; margin:10px 0; font-size:13px;">⚠️ ${esc(p.alerta)} <button class="btn-backup" onclick="resolverAlertaPedido('${id}')" style="margin-top:6px;">Já resolvi</button></div>` : ''}
        <div style="margin:10px 0; line-height:1.6;">${Object.values(p.vitrine || {}).map(v => `${esc(v.qtd)}x ${v.kit ? '🎁 ' : ''}${esc(v.nome)} <span style="color:var(--text-muted);">${esc(v.cor || '')}${v.sku ? ` · SKU ${esc(v.sku)}` : ''}</span>`).join('<br>')}</div>
        <div style="font-size:14px; line-height:1.6;">👤 ${esc(c.nome)}<br>${ret ? `🎪 Retira na feira <strong>${esc(e.feira)}</strong>, ${dia}` : `📦 <strong>${esc(e.servico)}</strong> (${formatarMoeda(Number(e.preco) || 0)})<br>${esc(a.rua)}, ${esc(a.numero)}${a.complemento ? ' - ' + esc(a.complemento) : ''}<br>${esc(a.bairro)}, ${esc(a.cidade)}/${esc(a.uf)}, CEP ${esc(String(a.cep || '').replace(/(\d{5})(\d{3})/, '$1-$2'))}<br>CPF ${esc(c.cpf)} · ${esc(c.email)}`}</div>
        ${p.rastreio ? `<div style="font-size:13px; margin-top:6px;">🔎 Rastreio: <strong>${esc(p.rastreio)}</strong></div>` : ''}
        <div style="margin:10px 0; font-size:17px; font-weight:bold; color:var(--accent);">${formatarMoeda(Number(p.total) || 0)}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${p.status === 'pago' && etapa === 'preparar' ? botao(ret ? '✅ Está pronto' : '🚚 Já enviei', `avancarPedido('${id}','pronto')`, 'principal') : ''}
            ${p.status === 'pago' && etapa === 'pronto' ? botao('🤝 Foi entregue', `avancarPedido('${id}','entregue')`, 'principal') : ''}
            ${p.status === 'pago' && etapa !== 'preparar' ? botao('↩️ Voltar etapa', `avancarPedido('${id}','${etapa === 'entregue' ? 'pronto' : 'preparar'}', true)`) : ''}
            <a class="btn-backup" style="min-height:42px; box-sizing:border-box; display:grid; place-items:center; text-decoration:none;" target="_blank" rel="noopener" href="${esc(linkWhatsApp('55' + String(c.telefone || '').replace(/\D/g, ''), msg))}">💬 WhatsApp</a>
            ${p.status === 'aguardando' && !p.acao ? botao('❌ Cancelar', `cancelarPedido('${id}')`) : ''}${p.acao ? '<span style="align-self:center; font-size:13px;">⏳ Cancelando...</span>' : ''}
        </div></div>`;
}

function avancarPedido(id, etapa, voltando) {
    const p = window.pedidosLoja.find(x => x.id === id); if (!p) return;
    const upd = { etapa };
    if (etapa === 'pronto' && !voltando && p.entrega?.tipo === 'correios') {
        const cod = prompt('Código de rastreio (aparece para o cliente). Se ainda não tiver, deixe em branco:', p.rastreio || '');
        if (cod === null) return;
        upd.rastreio = cod.trim().toUpperCase() || null;
    }
    db.ref('pedidos/' + id).update(upd).then(() => { if (etapa === 'pronto' && !voltando) avisar('Atualizado! Toque em 💬 WhatsApp para avisar o cliente com a mensagem pronta.', 'sucesso'); })
        .catch(err => avisar('Erro ao atualizar: ' + err.message));
}
function cancelarPedido(id) {
    if (!confirm(`Cancelar o pedido ${id}? As peças voltam ao estoque.`)) return;
    db.ref(`pedidos/${id}/acao`).set('cancelar').catch(err => avisar('Erro ao cancelar: ' + err.message));
}
function resolverAlertaPedido(id) { db.ref(`pedidos/${id}/alerta`).remove().catch(err => avisar('Erro ao salvar: ' + err.message)); }

// --- CONFIGURAÇÕES DA LOJA ---
const CAMPOS_LOJA = { lojaAviso: 'aviso', lojaWhats: 'whatsapp', lojaInsta: 'instagram', lojaHora: 'horaFeira', lojaCep: 'cepOrigem', lojaPreparo: 'diasPreparo', lojaNome: 'nomeLegal', lojaDoc: 'documento', lojaEndereco: 'endereco' };
function preencherConfigLoja() {
    const c = { ...LOJA_PADRAO, ...(window.configLojaSalva || {}) }, caixas = { ...LOJA_PADRAO.caixas, ...(c.caixas || {}) };
    document.getElementById('lojaAberta').checked = c.aberta !== false;
    Object.entries(CAMPOS_LOJA).forEach(([id, k]) => { document.getElementById(id).value = c[k] ?? ''; });
    document.getElementById('lojaFeiras').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="form-group"><label for="feira${d}">${DIAS_SEMANA[d]}</label><input type="text" id="feira${d}" value="${esc(c.feiras?.[d] || '')}" placeholder="Sem feira"></div>`).join('');
    document.getElementById('lojaCaixas').innerHTML = ['P', 'M', 'G'].map(t => `<div class="form-row" style="align-items:end;"><strong style="flex:0 0 20px; padding-bottom:22px;">${t}</strong>${[['peso', 'Peso (kg)'], ['l', 'Largura (cm)'], ['a', 'Altura (cm)'], ['c', 'Compr. (cm)']].map(([k, r]) => `<div class="form-group" style="min-width:100px;"><label for="cx${t}${k}">${r}</label><input type="number" inputmode="decimal" step="any" min="0" id="cx${t}${k}" value="${Number(caixas[t][k]) || ''}"></div>`).join('')}</div>`).join('');
}
function salvarConfigLoja() {
    const v = id => document.getElementById(id).value.trim(), c = { aberta: document.getElementById('lojaAberta').checked, feiras: {}, caixas: {} };
    Object.entries(CAMPOS_LOJA).forEach(([id, k]) => { c[k] = v(id); });
    c.whatsapp = numeroWhatsApp(c.whatsapp); if (!c.whatsapp) { avisar('Informe um WhatsApp com DDD para a loja.'); return; }
    c.instagram = c.instagram.replace(/^@/, ''); c.diasPreparo = Math.max(0, parseInt(c.diasPreparo) || 0); c.horaFeira = c.horaFeira || '18h';
    c.cepOrigem = c.cepOrigem.replace(/\D/g, ''); if (c.cepOrigem && c.cepOrigem.length !== 8) { avisar('O CEP precisa ter 8 números.'); return; }
    for (let d = 0; d < 7; d++) if (v('feira' + d)) c.feiras[d] = v('feira' + d);
    if (!Object.keys(c.feiras).length) c.feiras = { nenhuma: '' };
    for (const t of ['P', 'M', 'G']) { c.caixas[t] = {}; for (const k of ['peso', 'l', 'a', 'c']) { const n = parseFloat(v(`cx${t}${k}`)); if (!(n > 0)) { avisar(`Preencha peso e medidas da caixa ${t}.`); return; } c.caixas[t][k] = n; } }
    gravarComTrava('btnSalvarLoja', { 'configuracoes/loja': c }, () => avisar('Configurações da loja salvas! O site se atualiza em instantes.'));
}
