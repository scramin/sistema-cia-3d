// CiA Collectibles 3D - Aba Fila: fila de impressão por máquina, previsão de término, PDF e orçamento pelo WhatsApp.

// A quantidade da Fila é sempre em PEÇAS; o valor salvo no orçamento é do lote inteiro.
function adicionarAFila(orcId) {
    let o = window.orcamentosSalvos.find(x => x.id === orcId);
    if (o) {
        const lote = obterQtdLote(o);
        let q = Math.max(1, parseInt(document.getElementById(`qtd-${o.id}`).value) || lote);
        let v = o.dados.valorFinalRaw !== undefined ? o.dados.valorFinalRaw : parseFloat(o.dados.valorFinal.replace(/[^0-9,-]+/g,"").replace(",","."));
        v = v / lote;
        const novo = db.ref('fila').push();
        const pesoUnit = parseFloat(o.dados.raw?.peso);
        const itemFila = { filaId: novo.key, nome: o.nome, maquina: o.dados.maquinaNome || 'Padrão', qtd: q, valorUnit: v, subtotal: v * q };
        if (pesoUnit > 0) itemFila.pesoUnit = pesoUnit;
        const tempoUnit = (parseFloat(o.dados.raw?.horas) || 0) + (parseFloat(o.dados.raw?.minutos) || 0) / 60;
        if (tempoUnit > 0) itemFila.tempoUnit = tempoUnit;
        itemFila.criadoEm = Date.now();
        novo.set(itemFila)
            .catch(err => avisar('Erro ao adicionar à Fila: ' + err.message));
        const btn = document.getElementById(`btn-fila-${o.id}`); const txt = btn.innerHTML;
        btn.innerHTML = "✅"; btn.style.backgroundColor = "var(--success)";
        setTimeout(() => { btn.innerHTML = txt; btn.style.backgroundColor = "var(--accent)"; const campo = document.getElementById(`qtd-${o.id}`); if (campo) campo.value = lote; }, 1000);
    }
}

function removerDaFila(fId) { db.ref('fila/' + fId).remove().catch(err => avisar('Erro ao remover: ' + err.message)); }

function salvarClienteFila() {
    db.ref('filaCliente').set(document.getElementById('nomeClienteFila').value.trim()).catch(err => avisar('Erro ao salvar o nome: ' + err.message));
}

function limparFila() {
    if (window.filaItens.length === 0) { avisar('A fila já está vazia.'); return; }
    if (!confirm(`Remover os ${window.filaItens.length} item(ns) da fila e os dados do cliente?`)) return;
    db.ref().update({ fila: null, filaCliente: null, filaTelefone: null }).catch(err => avisar('Erro ao limpar: ' + err.message));
}

function formatarHoras(h) {
    const min = Math.round(h * 60);
    return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

function formatarPrevisao(ms) {
    const d = new Date(ms), hoje = new Date();
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const diaD = obterDataLocalISO(d), diaH = obterDataLocalISO(hoje);
    const amanha = obterDataLocalISO(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1));
    if (diaD === diaH) return `hoje às ${hora}`;
    if (diaD === amanha) return `amanhã às ${hora}`;
    return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${hora}`;
}

// Horas que faltam para um item (null = tempo desconhecido, itens antigos).
function horasRestantesItem(i, agora) {
    if (!i.tempoUnit) return null;
    const total = i.tempoUnit * i.qtd;
    return i.status === 'imprimindo' ? Math.max(0, total - (agora - i.inicio) / 3600000) : total;
}

function renderizarFila() {
    const c = document.getElementById('containerFilas'); document.getElementById('badge-fila').innerText = window.filaItens.length;
    if (window.filaItens.length === 0) { c.innerHTML = '<div class="empty-state">A fila está vazia.</div>'; document.getElementById('textoTotalFila').innerHTML = `Total Geral: <span>R$ 0,00</span>`; return; }

    const agora = Date.now();
    const mqs = [...new Set(window.filaItens.map(i => i.maquina))]; let total = 0;
    let html = '';
    mqs.forEach(mq => {
        // Imprimindo primeiro; depois na ordem em que entraram na fila.
        const itens = window.filaItens.filter(i => i.maquina === mq)
            .sort((a, b) => (b.status === 'imprimindo') - (a.status === 'imprimindo') || (a.criadoEm || 0) - (b.criadoEm || 0));
        let sub = 0, horas = 0, semTempo = 0;
        itens.forEach(i => { const h = horasRestantesItem(i, agora); if (h === null) semTempo++; else horas += h; });
        const previsao = horas > 0 ? `⏱️ Restam ~${formatarHoras(horas)} · termina ${formatarPrevisao(agora + horas * 3600000)}` : (semTempo ? '' : '⏱️ Tudo pronto para retirar');
        const avisoSemTempo = semTempo ? ` <span style="opacity:.8;">(+${semTempo} item(ns) sem tempo cadastrado)</span>` : '';

        let h = `<div style="background: #2a2a2a; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 20px; overflow: hidden;"><h3 style="background: var(--accent); color: white; margin: 0; padding: 10px 12px; font-size: 15px;">🖨️ Máquina: ${esc(mq)}</h3>${previsao || avisoSemTempo ? `<div style="padding:8px 12px; background:#1e1e1e; font-size:13px; color:var(--text-main);">${previsao}${avisoSemTempo}</div>` : ''}<div class="table-responsive"><table class="batch-table"><thead><tr><th>Qtd</th><th>Peça</th><th>V. Unit.</th><th>Subtotal</th><th>Ação</th></tr></thead><tbody>`;
        itens.forEach(i => {
            sub += i.subtotal; total += i.subtotal;
            const rest = horasRestantesItem(i, agora);
            let status;
            if (i.status === 'imprimindo') status = `<span style="color:var(--success);">🟢 Imprimindo${rest !== null ? (rest > 0 ? ` · termina ${formatarPrevisao(agora + rest * 3600000)}` : ' · deve ter terminado') : ''}</span>`;
            else status = `<span style="color:var(--text-muted);">⏳ Aguardando${rest !== null ? ` · ${formatarHoras(rest)}` : ''}</span>`;
            const botaoStatus = i.status === 'imprimindo'
                ? `<button class="btn-doc" onclick="pararImpressao('${i.filaId}')" title="Voltar para aguardando" aria-label="Voltar para aguardando" style="background:#555; margin-right:4px;">⏹</button>`
                : `<button class="btn-doc" onclick="iniciarImpressao('${i.filaId}')" title="Começar a imprimir" aria-label="Começar a imprimir" style="background:#555; margin-right:4px;">▶️</button>`;
            h += `<tr><td>${i.qtd}x</td><td>${esc(i.nome)}<div style="font-size:11px; margin-top:2px;">${status}</div></td><td>${formatarMoeda(i.valorUnit)}</td><td><strong>${formatarMoeda(i.subtotal)}</strong></td><td style="white-space:nowrap;">${botaoStatus}<button class="btn-doc" onclick="concluirItemFila('${i.filaId}')" title="Impresso" aria-label="Marcar como impresso" style="margin-right:4px; background:var(--accent);">✅</button><button class="btn-remove-fila" onclick="removerDaFila('${i.filaId}')" aria-label="Remover da fila">X</button></td></tr>`;
        });
        h += `</tbody></table></div><div style="padding: 12px; text-align: right; background: #1e1e1e; font-size: 14px;">Subtotal: <strong style="color: var(--accent);">${formatarMoeda(sub)}</strong></div></div>`;
        html += h;
    });
    c.innerHTML = html;
    document.getElementById('textoTotalFila').innerHTML = `Total Geral: <span>${formatarMoeda(total)}</span>`;
}

function iniciarImpressao(fId) {
    db.ref('fila/' + fId).update({ status: 'imprimindo', inicio: Date.now() }).catch(err => avisar('Erro: ' + err.message));
}

function pararImpressao(fId) {
    db.ref('fila/' + fId).update({ status: null, inicio: null }).catch(err => avisar('Erro: ' + err.message));
}

// Com rolos cadastrados, desconta o filamento; sem rolos, só tira da Fila.
function concluirItemFila(fId) {
    if (window.filamentos.length) { abrirConsumo(fId); return; }
    const item = window.filaItens.find(i => i.filaId === fId); if (!item) return;
    if (confirm(`Marcar "${item.qtd}x ${item.nome}" como impresso e tirar da Fila?\n\nDica: cadastre seus rolos em Estoque → Filamentos para descontar o filamento usado.`)) removerDaFila(fId);
}

function salvarTelefoneFila() {
    db.ref('filaTelefone').set(document.getElementById('telefoneClienteFila').value.trim()).catch(err => avisar('Erro ao salvar o telefone: ' + err.message));
}

function enviarWhatsApp() {
    if (window.filaItens.length === 0) { avisar('A Fila está vazia.'); return; }
    const telTxt = document.getElementById('telefoneClienteFila').value.trim();
    const numero = numeroWhatsApp(telTxt);
    if (telTxt && !numero) { avisar('Número de WhatsApp inválido. Use DDD + número, ex: (67) 99999-9999, ou deixe em branco para escolher o contato no WhatsApp.'); return; }
    const cliente = document.getElementById('nomeClienteFila').value.trim();
    const total = window.filaItens.reduce((s, i) => s + i.subtotal, 0);
    const linhas = [...window.filaItens].sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0)).map(i => `• ${i.qtd}x ${i.nome} — ${formatarMoeda(i.subtotal)}`);
    const texto = ['*Orçamento — CiA Collectibles 3D*', cliente ? `Cliente: ${cliente}` : '', `Data: ${new Date().toLocaleDateString('pt-BR')}`, '', ...linhas, '', `*Total: ${formatarMoeda(total)}*`, '',
        'Orçamento válido por 15 dias. O tempo de produção inicia após a confirmação do pedido.'].filter((l, idx) => l !== '' || idx > 2).join('\n').replace(/\u00a0/g, ' ');
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, '_blank');
}

function gerarPDF() {
    if(window.filaItens.length === 0) { avisar("Fila vazia."); return; }
    document.getElementById('invData').innerText = new Date().toLocaleDateString('pt-BR');
    document.getElementById('invCliente').innerText = `Cliente: ${document.getElementById('nomeClienteFila').value || 'Não informado'}`;
    const tb = document.getElementById('invTabela'); let t = 0, html = '';
    window.filaItens.forEach(i => { t += i.subtotal; html += `<tr><td>${i.qtd}</td><td>${esc(i.nome)}</td><td>${formatarMoeda(i.valorUnit)}</td><td>${formatarMoeda(i.subtotal)}</td></tr>`; });
    tb.innerHTML = html;
    document.getElementById('invTotal').innerText = formatarMoeda(t);
    window.print();
}
