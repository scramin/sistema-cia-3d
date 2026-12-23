// CiA Collectibles 3D - Aba Ajustes: impressoras, taxas, precificação, materiais, fotos antigas, backup e lembrete de backup.

function listarFotosAntigas() {
    return [
        ...window.orcamentosSalvos.filter(o => o.imagem).map(o => ({ no: 'orcamentos', id: o.id, campo: 'imagem', marca: 'fotoEm' })),
        ...window.fluxoCaixa.filter(t => t.anexo).map(t => ({ no: 'caixa', id: t.id, campo: 'anexo', marca: 'anexoEm' }))
    ];
}

function atualizarStatusFotos() {
    if (window.otimizandoFotos) return;
    const n = listarFotosAntigas().length;
    document.getElementById('statusFotos').textContent = n
        ? `${n} foto(s) no formato antigo são baixadas toda vez que o sistema abre. Otimize para que sejam carregadas só quando aparecerem na tela. Um backup será baixado antes.`
        : 'Tudo certo: as fotos são carregadas só quando aparecem na tela.';
    document.getElementById('btnOtimizarFotos').style.display = n ? 'block' : 'none';
}

async function otimizarFotos() {
    if (window.otimizandoFotos) return;
    if (!window.nuvemConectada) { avisar('Conecte-se à internet para otimizar as fotos.'); return; }
    const pendentes = listarFotosAntigas();
    if (!confirm(`Otimizar ${pendentes.length} foto(s)?\n\nAntes, recarregue o sistema nos outros aparelhos que você usa: a versão antiga não mostra fotos otimizadas.\n\nUm backup completo será baixado primeiro.`)) return;
    if (!await exportarBackup()) return;

    const status = document.getElementById('statusFotos'), botao = document.getElementById('btnOtimizarFotos');
    window.otimizandoFotos = true; botao.disabled = true;
    let feitas = 0, erro = null;
    try {
        for (const p of pendentes) {
            const lista = p.no === 'caixa' ? window.fluxoCaixa : window.orcamentosSalvos;
            const dados = lista.find(x => x.id === p.id)?.[p.campo];
            if (!dados) continue;
            // Uma gravação só por foto: ou muda de lugar por completo, ou nada muda.
            await db.ref().update({ [`imagens/${p.no}/${p.id}`]: dados, [`${p.no}/${p.id}/${p.campo}`]: null, [`${p.no}/${p.id}/${p.marca}`]: Date.now() });
            feitas++;
            status.textContent = `Otimizando... ${feitas} de ${pendentes.length}. Não feche esta página.`;
        }
    } catch (err) { erro = err; }
    window.otimizandoFotos = false; botao.disabled = false;
    atualizarStatusFotos();
    avisar(erro ? `Parou em ${feitas} de ${pendentes.length}: ${erro.message}\n\nNenhuma foto foi perdida. Você pode tentar de novo.` : `${feitas} foto(s) otimizada(s) com sucesso!`);
}

// --- CONFIGURAÇÕES ---
function renderizarImpressorasConfig() {
    document.getElementById('listaImpressoras').innerHTML = window.impressoras.map(i => `
        <div style="display:flex; gap:6px; align-items:center; margin-bottom:10px;">
            <input type="text" id="impNome-${i.id}" value="${esc(i.nome)}" aria-label="Nome da impressora" style="flex:2; min-width:0;">
            <input type="number" inputmode="decimal" id="impValor-${i.id}" value="${i.valor}" step="0.01" min="0" aria-label="Custo por hora em reais" title="R$ por hora" style="flex:1; min-width:0;">
            <button class="btn-doc" onclick="salvarImpressora(${i.id})" aria-label="Salvar impressora">💾</button>
            <button class="btn-remove-fila" onclick="excluirImpressora(${i.id})" aria-label="Excluir impressora">X</button>
        </div>`).join('');
}

function salvarImpressora(id) {
    const nome = document.getElementById('impNome-' + id).value.trim();
    const valor = parseFloat(document.getElementById('impValor-' + id).value);
    if (!nome || isNaN(valor) || valor < 0) { avisar('Informe o nome e um custo por hora válido.'); return; }
    db.ref('impressoras/' + id).update({ nome, valor }).then(() => avisar('Impressora atualizada!')).catch(err => avisar('Erro ao salvar: ' + err.message));
}

function excluirImpressora(id) {
    const imp = window.impressoras.find(i => i.id === id); if (!imp) return;
    if (window.impressoras.length === 1) { avisar('É preciso manter pelo menos uma impressora.'); return; }
    if (confirm(`Excluir a impressora "${imp.nome}"? Os orçamentos já salvos continuam iguais.`)) {
        db.ref('impressoras/' + id).remove().catch(err => avisar('Erro ao excluir: ' + err.message));
    }
}

// Só mantém um material fora da lista se um produto/rolo antigo estiver sendo editado.
function preencherSelectMateriais(id, editando) {
    const sel = document.getElementById(id), atual = sel.value;
    sel.innerHTML = window.config.materiais.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if (editando) garantirOpcao(sel, atual);
    else if (window.config.materiais.includes(atual)) sel.value = atual;
}

function aplicarConfig(c) {
    const cfg = window.config;
    if (Array.isArray(c.multiplicadores) && c.multiplicadores.length) cfg.multiplicadores = c.multiplicadores.filter(Boolean);
    if (c.viabilidade && typeof c.viabilidade.baixa === 'number') cfg.viabilidade = c.viabilidade;
    if (Array.isArray(c.materiais) && c.materiais.length) cfg.materiais = c.materiais.filter(Boolean);
    if (typeof c.estoqueMinimo === 'number') cfg.estoqueMinimo = c.estoqueMinimo;
    if (typeof c.sinalPercentual === 'number') cfg.sinalPercentual = c.sinalPercentual;
    cfg.metaMensal = typeof c.metaMensal === 'number' ? c.metaMensal : 0;
    cfg.ultimoBackup = c.ultimoBackup || null;
    window.configCarregada = true;

    const sel = document.getElementById('multiplicador'), atual = sel.value;
    sel.innerHTML = cfg.multiplicadores.map(m => `<option value="${m.valor}">${m.valor}x - ${esc(m.nome)}</option>`).join('');
    if (atual) garantirOpcao(sel, atual, `${atual}x - (removido dos Ajustes)`);
    preencherSelectMateriais('estMaterial', !!window.skuEditando); preencherSelectMateriais('rolMaterial', !!window.idRoloEditando);
    document.querySelectorAll('.viaBaixaTxt').forEach(el => el.textContent = formatarMoeda(cfg.viabilidade.baixa));
    document.querySelectorAll('.viaAltaTxt').forEach(el => el.textContent = formatarMoeda(cfg.viabilidade.alta));
    renderizarAjustesExtras();
    calcular(); renderizarEstoque(); checarBackup(); renderizarMeta();
}

function renderizarAjustesExtras() {
    const cfg = window.config;
    document.getElementById('listaMultiplicadores').innerHTML = '';
    cfg.multiplicadores.forEach(m => adicionarLinhaMultiplicador(m));
    document.getElementById('cfgViaBaixa').value = cfg.viabilidade.baixa;
    document.getElementById('cfgViaAlta').value = cfg.viabilidade.alta;
    document.getElementById('cfgMateriais').value = cfg.materiais.join(', ');
    document.getElementById('cfgEstoqueMinimo').value = cfg.estoqueMinimo;
    document.getElementById('cfgSinal').value = cfg.sinalPercentual;
}

function adicionarLinhaMultiplicador(m = { valor: '', nome: '' }) {
    const linha = document.createElement('div');
    linha.className = 'linha-mult';
    linha.style.cssText = 'display:flex; gap:6px; align-items:center; margin-bottom:10px;';
    linha.innerHTML = `<input type="number" inputmode="decimal" class="mult-valor" value="${m.valor}" step="0.1" min="0" aria-label="Multiplicador" title="Multiplicador" style="flex:1; min-width:0;">
        <input type="text" class="mult-nome" value="${esc(m.nome)}" placeholder="Ex: Pintura Simples" aria-label="Nome" style="flex:3; min-width:0;">
        <button class="btn-remove-fila" onclick="this.parentElement.remove()" aria-label="Remover multiplicador">X</button>`;
    document.getElementById('listaMultiplicadores').appendChild(linha);
}

function salvarPrecificacao() {
    const mults = [...document.querySelectorAll('#listaMultiplicadores .linha-mult')].map(l => ({ valor: parseFloat(l.querySelector('.mult-valor').value), nome: l.querySelector('.mult-nome').value.trim() }));
    if (!mults.length) { avisar('Mantenha pelo menos um multiplicador.'); return; }
    if (mults.some(m => isNaN(m.valor) || m.valor <= 0 || !m.nome)) { avisar('Cada multiplicador precisa de um valor maior que zero e um nome.'); return; }
    if (new Set(mults.map(m => m.valor)).size !== mults.length) { avisar('Há dois multiplicadores com o mesmo valor.'); return; }
    const baixa = parseFloat(document.getElementById('cfgViaBaixa').value), alta = parseFloat(document.getElementById('cfgViaAlta').value);
    if (isNaN(baixa) || isNaN(alta) || baixa < 0 || alta < baixa) { avisar('Faixas de viabilidade inválidas: "Alta" precisa ser maior ou igual a "Baixa".'); return; }
    const sinal = parseFloat(document.getElementById('cfgSinal').value);
    if (isNaN(sinal) || sinal < 0 || sinal > 100) { avisar('O sinal precisa ser de 0 a 100%.'); return; }
    gravarComTrava('btnSalvarPrecificacao', { 'configuracoes/multiplicadores': mults, 'configuracoes/viabilidade': { baixa, alta }, 'configuracoes/sinalPercentual': sinal }, () => avisar('Precificação salva!'));
}

function salvarConfigEstoque() {
    const materiais = [...new Set(document.getElementById('cfgMateriais').value.split(',').map(m => m.trim()).filter(Boolean))];
    const minimo = parseInt(document.getElementById('cfgEstoqueMinimo').value);
    if (!materiais.length) { avisar('Informe pelo menos um material.'); return; }
    if (isNaN(minimo) || minimo < 0) { avisar('Informe um número válido para o aviso de estoque.'); return; }
    gravarComTrava('btnSalvarEstoqueCfg', { 'configuracoes/materiais': materiais, 'configuracoes/estoqueMinimo': minimo }, () => avisar('Configurações salvas!'));
}

// --- LEMBRETE DE BACKUP ---
function checarBackup() {
    const aviso = document.getElementById('avisoBackup');
    let adiado = false;
    try { adiado = sessionStorage.getItem('backupAdiado') === '1'; } catch (_) {}
    const temDados = window.orcamentosSalvos.length + window.fluxoCaixa.length > 0;
    const ultimo = window.config.ultimoBackup;
    const dias = ultimo ? Math.floor((Date.now() - ultimo) / 86400000) : null;
    const mostrar = window.configCarregada && temDados && !adiado && (dias === null || dias >= 7);
    aviso.style.display = mostrar ? 'flex' : 'none';
    if (mostrar) document.getElementById('textoAvisoBackup').innerHTML = dias === null
        ? '💾 Ainda não há registro de backup. Guarde uma cópia dos seus dados no aparelho.'
        : `💾 Seu último backup foi há <strong>${dias} dias</strong>.`;
}

function adiarBackup() {
    try { sessionStorage.setItem('backupAdiado', '1'); } catch (_) {}
    document.getElementById('avisoBackup').style.display = 'none';
}

function salvarTaxas() {
    const updates = {};
    for (const m of ['mp_pix', 'mp_debito', 'mp_credito']) {
        const taxa = parseFloat(document.getElementById('taxa_' + m).value);
        if (isNaN(taxa) || taxa < 0 || taxa >= 100) { avisar(`Taxa inválida em "${TAXAS_MERCADO_PAGO[m].label}".`); return; }
        updates['configuracoes/taxas/' + m] = taxa;
    }
    gravarComTrava('btnSalvarTaxas', updates, () => avisar('Taxas salvas! Valem para as próximas vendas.'));
}

function aplicarTaxas(taxas) {
    ['mp_pix', 'mp_debito', 'mp_credito'].forEach(m => {
        if (typeof taxas?.[m] === 'number') TAXAS_MERCADO_PAGO[m].taxa = taxas[m];
        document.getElementById('taxa_' + m).value = TAXAS_MERCADO_PAGO[m].taxa;
    });
    atualizarResumoTaxaCaixa();
}

// Retorna true se o arquivo foi gerado.
async function exportarBackup() {
    if (window.nuvemConectada) await carregarHistoricoCompleto();
    if (!window.nuvemConectada) { avisar('Conecte-se à internet para fazer o backup: as fotos precisam ser baixadas da nuvem.'); return false; }
    try {
        const imagens = (await db.ref('imagens').once('value')).val() || {};
        const taxas = {}; ['mp_pix', 'mp_debito', 'mp_credito'].forEach(m => taxas[m] = TAXAS_MERCADO_PAGO[m].taxa);
        const completo = { orcamentos: window.orcamentosSalvos, caixa: window.fluxoCaixa, impressoras: window.impressoras, estoque: window.estoqueSalvo, fila: window.filaItens, filamentos: window.filamentos, kits: window.kits, clientes: window.clientes, encomendas: window.encomendas, equipe: { ajudantes: window.ajudantes || {} }, taxas, imagens,
            configuracoes: { multiplicadores: window.config.multiplicadores, viabilidade: window.config.viabilidade, materiais: window.config.materiais, estoqueMinimo: window.config.estoqueMinimo, sinalPercentual: window.config.sinalPercentual, ...(window.configLojaSalva ? { loja: window.configLojaSalva } : {}) } };
        const url = URL.createObjectURL(new Blob([JSON.stringify(completo)], { type: "application/json" }));
        const a = document.createElement('a'); a.href = url; a.download = `Backup_CiA_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.json`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        db.ref('configuracoes/ultimoBackup').set(Date.now()).catch(() => {});
        return true;
    } catch (err) { avisar('Erro ao gerar o backup: ' + err.message); return false; }
}

function importarBackup(evento) {
    const arq = evento.target.files[0]; if (!arq) return;
    const r = new FileReader();
    r.onload = async function(e) {
        const gravacoes = [];
        try {
            const obj = JSON.parse(e.target.result);
            const juntar = (no, lista, chave) => (lista || []).forEach(x => {
                if (!x || !x[chave]) throw new Error('registro sem identificação');
                gravacoes.push([`${no}/${x[chave]}`, x]);
            });
            // As fotos vão primeiro, para nenhum registro apontar para foto que ainda não chegou.
            ['orcamentos', 'caixa', 'estoque', 'loja'].forEach(no => Object.entries(obj.imagens?.[no] || {}).forEach(([id, foto]) => gravacoes.push([`imagens/${no}/${id}`, foto])));
            juntar('orcamentos', obj.orcamentos, 'id'); juntar('caixa', obj.caixa, 'id'); juntar('impressoras', obj.impressoras, 'id');
            juntar('estoque', obj.estoque, 'sku'); juntar('fila', obj.fila, 'filaId'); juntar('filamentos', obj.filamentos, 'id'); juntar('kits', obj.kits, 'id'); juntar('clientes', obj.clientes, 'id'); if (obj.equipe?.ajudantes) gravacoes.push(['equipe/ajudantes', obj.equipe.ajudantes]); juntar('encomendas', obj.encomendas, 'id');
            if (obj.taxas) gravacoes.push(['configuracoes/taxas', obj.taxas]);
            ['multiplicadores', 'viabilidade', 'materiais', 'estoqueMinimo', 'sinalPercentual', 'loja'].forEach(k => { if (obj.configuracoes?.[k] !== undefined) gravacoes.push(['configuracoes/' + k, obj.configuracoes[k]]); });
            if (!gravacoes.length) throw new Error('vazio');
        } catch (_) { avisar('Arquivo inválido. Nada foi alterado.'); return; }
        if (!window.nuvemConectada) { avisar('Conecte-se à internet para restaurar.'); return; }
        if (!confirm("Isso enviará os dados para a NUVEM, substituindo os registros de mesmo número. Continuar?")) return;
        try {
            await Promise.all(gravacoes.map(([caminho, valor]) => db.ref(caminho).set(valor)));
            window.cacheFotos.clear(); renderizarOrcamentos();
            avisar("Restaurado com sucesso!");
        } catch (err) { avisar('A restauração falhou em parte: ' + err.message + '\n\nVocê pode restaurar o mesmo arquivo de novo.'); }
    };
    r.readAsText(arq); evento.target.value = '';
}

// --- EQUIPE (ACESSO DE AJUDANTE) ---
window.ajudantes = {};

function renderizarEquipe() {
    const lista = Object.entries(window.ajudantes || {});
    document.getElementById('listaAjudantes').innerHTML = lista.length ? lista.map(([k, a]) => `
        <div class="vr-linha"><span style="flex:1;">👤 <strong>${esc(a.nome || 'Ajudante')}</strong> <span style="color:var(--text-muted); font-size:12px;">${esc(a.email)}</span></span>
        <button class="btn-remove-fila" onclick="removerAjudante('${k}')" aria-label="Tirar acesso">Tirar acesso</button></div>`).join('')
        : '<p style="color:var(--text-muted); font-size:13px; margin:0;">Nenhum ajudante com acesso.</p>';
}

function adicionarAjudante() {
    const email = document.getElementById('ajudanteEmail').value.trim().toLowerCase();
    const nome = document.getElementById('ajudanteNome').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { avisar('Digite um e-mail válido.'); return; }
    if (EMAILS_PERMITIDOS.some(e => e.toLowerCase() === email)) { avisar('Este é o e-mail do responsável, que já tem acesso completo.'); return; }
    gravarComTrava('btnAddAjudante', { ['equipe/ajudantes/' + chaveEmail(email)]: { email, nome, criadoEm: Date.now() } }, () => {
        document.getElementById('ajudanteEmail').value = ''; document.getElementById('ajudanteNome').value = '';
        avisar(`Acesso liberado para ${nome || email}. Lembre de criar a conta no Firebase (passo 1) e, na primeira vez, publicar as regras (passo 3).`);
    });
}

function removerAjudante(chave) {
    const a = window.ajudantes[chave]; if (!a) return;
    if (!confirm(`Tirar o acesso de ${a.nome || a.email}? A pessoa não conseguirá mais entrar no sistema.`)) return;
    db.ref('equipe/ajudantes/' + chave).remove().then(() => avisar('Acesso removido.')).catch(err => avisar('Erro ao remover: ' + err.message));
}

// Regras de segurança do Realtime Database: o responsável pode tudo; o ajudante só
// lê o estoque e o caixa, cria e desfaz vendas rápidas e muda a quantidade em estoque.
function regrasFirebase() {
    const dono = EMAILS_PERMITIDOS.map(e => `auth.token.email.toLowerCase() == '${e.toLowerCase()}'`).join(' || ');
    const DONO = `auth != null && auth.token.email != null && (${dono})`;
    const AJ = "auth != null && auth.token.email != null && root.child('equipe').child('ajudantes').child(auth.token.email.toLowerCase().replace('.', ',')).exists()";
    return JSON.stringify({ rules: {
        '.read': DONO, '.write': DONO,
        equipe: { ajudantes: { $k: { '.read': "auth != null && auth.token.email != null && auth.token.email.toLowerCase().replace('.', ',') == $k" } } },
        estoque: { '.read': AJ, $sku: { stock: { '.write': `${AJ} && data.exists() && newData.isNumber() && newData.val() >= 0` } } },
        kits: { '.read': AJ },
        imagens: { estoque: { '.read': AJ } },
        caixa: { '.read': AJ, '.indexOn': ['data'], $id: { '.write': `${AJ} && ((!data.exists() && newData.child('vendaId').exists() && newData.child('tipo').val() == 'entrada') || (data.exists() && data.child('vendaId').exists() && !newData.exists()))` } },
        configuracoes: { taxas: { '.read': AJ }, estoqueMinimo: { '.read': AJ } },
        // Loja online: qualquer pessoa lê a cópia pública (sem custo). Só o servidor escreve nela.
        loja: { '.read': true },
        pedidos: { '.indexOn': ['status', 'criadoEm'] }
    } }, null, 2);
}

function copiarRegras() {
    const campo = document.getElementById('textoRegras');
    campo.value = regrasFirebase(); campo.style.display = 'block';
    const ok = () => avisar('✅ Regras copiadas! No Firebase: Realtime Database → Regras → apague tudo, cole e toque em Publicar.');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(campo.value).then(ok).catch(() => { campo.select(); avisar('Selecione o texto abaixo e copie manualmente.'); });
    else { campo.select(); avisar('Selecione o texto abaixo e copie manualmente.'); }
}
