// CiA Collectibles 3D - Aba Nova Peça e Galeria: cálculo do preço, orçamentos salvos, fotos e barra de preço do celular.

function observarFotosGaleria() {
    if (window.observadorFotos) window.observadorFotos.disconnect();
    window.observadorFotos = new IntersectionObserver(entradas => {
        entradas.filter(e => e.isIntersecting).forEach(e => {
            window.observadorFotos.unobserve(e.target);
            const { foto, versao } = e.target.dataset, chave = `${foto}:${versao}`;
            db.ref('imagens/orcamentos/' + foto).once('value').then(snap => {
                const dados = snap.val();
                if (!dados) { e.target.textContent = 'Sem Foto'; return; }
                window.cacheFotos.set(chave, dados);
                const img = document.createElement('img');
                img.className = 'saved-card-img'; img.src = dados;
                e.target.replaceWith(img);
            }).catch(() => { e.target.textContent = 'Foto indisponível'; });
        });
    }, { rootMargin: '300px' });
    document.querySelectorAll('#gridOrcamentos [data-foto]').forEach(el => window.observadorFotos.observe(el));
}

// Barra fixa com preço e lucro na Nova Peça (celular), enquanto o "Resumo" estiver fora da tela.
function atualizarBarraPreco() {
    const barra = document.getElementById('barraPreco');
    const resumo = document.querySelector('#tab-orcamento .results');
    const v = window.valoresAtuais || {};
    const temDados = (parseFloat(document.getElementById('peso').value) || 0) > 0 || (parseFloat(document.getElementById('horas').value) || 0) + (parseFloat(document.getElementById('minutos').value) || 0) > 0;
    const r = resumo.getBoundingClientRect();
    const mostrar = window.matchMedia('(max-width: 768px)').matches
        && document.getElementById('tab-orcamento').style.display === 'grid'
        && document.querySelector('.main-container').style.display === 'block'
        && temDados && !(r.top < window.innerHeight - 70 && r.bottom > 0);
    barra.style.display = mostrar ? 'flex' : 'none';
    document.body.classList.toggle('com-barra', mostrar);
    if (!mostrar) return;
    document.getElementById('bpPreco').textContent = v.valorFinal || 'R$ 0,00';
    document.getElementById('bpLucro').textContent = v.lucro || 'R$ 0,00';
    const via = document.getElementById('bpVia');
    via.className = 'via-badge via-' + (v.statusVia || 'gray');
    via.textContent = ({ red: '🔴 Baixa', yellow: '🟡 Padrão', green: '🟢 Alta' })[v.statusVia] || '—';
}

function verResumo() { document.querySelector('#tab-orcamento .results').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

// --- FIM DO MÓDULO DE ESTOQUE ---

function carregarImpressoras() {
    const select = document.getElementById('impressora');
    const idAtual = select.value;
    // O valor da opção é o ID: duas impressoras podem ter o mesmo custo por hora.
    select.innerHTML = window.impressoras.map(imp => `<option value="${imp.id}">${esc(imp.nome)} (R$ ${Number(imp.valor).toFixed(2).replace('.', ',')}/h)</option>`).join('');
    if (idAtual && window.impressoras.some(i => String(i.id) === idAtual)) select.value = idAtual;
}

// Orçamentos antigos guardavam só o custo e o nome da máquina.
function localizarImpressora(dados) {
    const l = window.impressoras;
    return l.find(i => i.id === dados.raw?.impressoraId)
        || l.find(i => i.nome === dados.maquinaNome)
        || (dados.raw?.impressoraId ? undefined : l.find(i => String(i.valor) === String(dados.raw?.impressora)));
}

function adicionarImpressoraNova() {
    const nome = prompt("Nome da nova impressora:"); if (!nome) return;
    const valorStr = prompt("Custo da hora-máquina (Ex: 3.50):"); if (!valorStr) return;
    const valor = parseFloat(valorStr.replace(',', '.'));
    if (isNaN(valor)) { avisar("Valor inválido."); return; }
    const novaImp = { id: Date.now(), nome: nome, valor: valor };
    db.ref('impressoras/' + novaImp.id).set(novaImp);
}

function processarImagem(evento) {
    carregarFotoDoCampo(evento, 400, dados => { window.imagemBase64Atual = dados; });
}

function calcular() {
    const precoFilamentoKg = parseFloat(document.getElementById('precoFilamento').value) || 0;
    const impressoraSelect = document.getElementById('impressora');
    const impressora = window.impressoras.find(i => String(i.id) === impressoraSelect.value);
    if (!impressora) return;
    
    const precoHoraMaquina = Number(impressora.valor) || 0;
    const nomeMaquina = impressora.nome;
    
    let pesoUnitario = parseFloat(document.getElementById('peso').value) || 0;
    let horasUnit = parseFloat(document.getElementById('horas').value) || 0;
    let minutosUnit = parseFloat(document.getElementById('minutos').value) || 0;
    
    const multiplicador = parseFloat(document.getElementById('multiplicador').value) || 3;
    const taxaExtra = parseFloat(document.getElementById('taxaExtra').value) || 0;
    const altoRisco = document.getElementById('altoRisco').checked;

    const qtdLote = parseInt(document.getElementById('qtdLote').value) || 1;
    const descontoLote = parseFloat(document.getElementById('descontoLote').value) || 0;

    let tempoDecUnit = horasUnit + (minutosUnit / 60);
    let tempoCalcUnit = tempoDecUnit;

    if (altoRisco) { pesoUnitario *= 1.2; tempoCalcUnit *= 1.2; }

    const pesoTotalLote = pesoUnitario * qtdLote;
    const tempoTotalLote = tempoCalcUnit * qtdLote;

    const custoMatTotal = pesoTotalLote * (precoFilamentoKg / 1000);
    const custoMaqTotal = tempoTotalLote * precoHoraMaquina;
    const custoBaseTotal = custoMatTotal + custoMaqTotal;

    const valorVendaBruto = custoBaseTotal * multiplicador;
    const valorComDesconto = valorVendaBruto - (valorVendaBruto * (descontoLote / 100));
    const valorFinal = valorComDesconto + taxaExtra;
    const lucroLiquido = valorFinal - custoBaseTotal - taxaExtra;

    let statusVia = "gray"; let tagVia = "Aguardando";
    if (tempoTotalLote > 0) {
        const lHora = lucroLiquido / tempoTotalLote;
        const b = document.getElementById('badgeViabilidade'); const txt = document.getElementById('textoViabilidade');
        if (lHora < window.config.viabilidade.baixa) { b.className = "via-badge via-red"; b.innerHTML = "🔴 Baixa"; txt.innerHTML = `Lucro: ${formatarMoeda(lHora)}/h.`; statusVia = "red"; tagVia = "Baixa"; } 
        else if (lHora <= window.config.viabilidade.alta) { b.className = "via-badge via-yellow"; b.innerHTML = "🟡 Padrão"; txt.innerHTML = `Lucro: ${formatarMoeda(lHora)}/h.`; statusVia = "yellow"; tagVia = "Padrão"; } 
        else { b.className = "via-badge via-green"; b.innerHTML = "🟢 Alta"; txt.innerHTML = `Lucro: ${formatarMoeda(lHora)}/h.`; statusVia = "green"; tagVia = "Alta"; }
    } else {
        const b = document.getElementById('badgeViabilidade');
        b.className = "via-badge via-gray"; b.innerHTML = "Aguardando Dados";
        document.getElementById('textoViabilidade').innerHTML = "Insira os dados para analisar.";
    }

    document.getElementById('labelLote').innerText = qtdLote > 1 ? `(Lote de ${qtdLote})` : '';
    document.getElementById('resMaterial').textContent = formatarMoeda(custoMatTotal);
    document.getElementById('resMaquina').textContent = formatarMoeda(custoMaqTotal);
    document.getElementById('resBase').textContent = formatarMoeda(custoBaseTotal);
    document.getElementById('resExtra').textContent = formatarMoeda(taxaExtra);
    document.getElementById('resFinal').textContent = formatarMoeda(valorFinal);
    document.getElementById('resLucro').textContent = formatarMoeda(lucroLiquido);

    const elUnitFinal = document.getElementById('resFinalUnitario');
    const elUnitLucro = document.getElementById('resLucroUnitario');
    if(qtdLote > 1) {
        elUnitFinal.style.display = "block"; elUnitFinal.innerText = `(Unitário: ${formatarMoeda(valorFinal / qtdLote)})`;
        elUnitLucro.style.display = "block"; elUnitLucro.innerText = `(Lucro Unitário: ${formatarMoeda(lucroLiquido / qtdLote)})`;
    } else {
        elUnitFinal.style.display = "none"; elUnitLucro.style.display = "none";
    }

    window.valoresAtuais = {
        peso: pesoUnitario.toFixed(0), tempo: `${horasUnit}h ${minutosUnit}m`, custoBase: formatarMoeda(custoBaseTotal), custoBaseRaw: custoBaseTotal,
        valorFinal: formatarMoeda(valorFinal), valorFinalRaw: valorFinal, lucro: formatarMoeda(lucroLiquido),
        statusVia: statusVia, tagVia: tagVia, maquinaNome: nomeMaquina, qtdLote: qtdLote,
        raw: { peso: document.getElementById('peso').value, horas: document.getElementById('horas').value, minutos: document.getElementById('minutos').value, precoFilamento: document.getElementById('precoFilamento').value, impressora: String(impressora.valor), impressoraId: impressora.id, multiplicador: document.getElementById('multiplicador').value, taxaExtra: document.getElementById('taxaExtra').value, altoRisco: document.getElementById('altoRisco').checked, qtdLote: document.getElementById('qtdLote').value, descontoLote: document.getElementById('descontoLote').value }
    };
    atualizarBarraPreco();
}

function salvarOrcamento() {
    const n = document.getElementById('nomePeca').value.trim();
    if (!n) { avisar("Digite o Nome do Projeto."); return; }

    if (fotoAindaProcessando()) return;

    const id = window.idEditando || Date.now();
    const original = window.idEditando ? window.orcamentosSalvos.find(x => x.id === id) : null;
    const obj = { id, nome: n, data: new Date().toLocaleDateString('pt-BR'), dados: window.valoresAtuais };
    const updates = {};
    const foto = window.imagemBase64Atual || original?.imagem;
    if (foto) { updates[`imagens/orcamentos/${id}`] = foto; obj.fotoEm = Date.now(); }
    else if (original?.fotoEm) obj.fotoEm = original.fotoEm;
    updates[`orcamentos/${id}`] = obj;
    gravarComTrava('btnSalvarGeral', updates, () => cancelarEdicao(true));
}

function editarOrcamento(id) {
    let o = window.orcamentosSalvos.find(x => x.id === id); if (!o) return;
    window.idEditando = id; document.getElementById('nomePeca').value = o.nome; window.imagemBase64Atual = null; limparArquivo('fotoPeca');
    document.getElementById('avisoImagem').style.display = (o.imagem || o.fotoEm) ? 'block' : 'none';
    if (o.dados.raw) {
        document.getElementById('precoFilamento').value = o.dados.raw.precoFilamento; document.getElementById('peso').value = o.dados.raw.peso; document.getElementById('horas').value = o.dados.raw.horas; document.getElementById('minutos').value = o.dados.raw.minutos; garantirOpcao(document.getElementById('multiplicador'), o.dados.raw.multiplicador, `${o.dados.raw.multiplicador}x - (removido dos Ajustes)`); document.getElementById('taxaExtra').value = o.dados.raw.taxaExtra; document.getElementById('altoRisco').checked = o.dados.raw.altoRisco;
        document.getElementById('qtdLote').value = o.dados.raw.qtdLote || 1; document.getElementById('descontoLote').value = o.dados.raw.descontoLote || 0;
    }
    document.getElementById('btnSalvarGeral').innerHTML = "🔄 Atualizar"; document.getElementById('btnCancelarEdicao').style.display = "block";
    const impressora = localizarImpressora(o.dados);
    if (impressora) document.getElementById('impressora').value = impressora.id;
    document.getElementById('maisOpcoesPeca').open = (parseInt(document.getElementById('qtdLote').value) || 1) > 1 || (parseFloat(document.getElementById('descontoLote').value) || 0) > 0 || (parseFloat(document.getElementById('taxaExtra').value) || 0) > 0;
    calcular(); abrirAba('tab-orcamento');
    if (!impressora) avisar(`A impressora "${o.dados.maquinaNome || 'deste orçamento'}" não está mais cadastrada. Escolha outra antes de atualizar.`);
}

function cancelarEdicao(voltar = true) {
    window.idEditando = null; document.getElementById('nomePeca').value = ''; limparArquivo('fotoPeca'); document.getElementById('avisoImagem').style.display = 'none'; window.imagemBase64Atual = null;
    document.getElementById('btnSalvarGeral').innerHTML = "💾 Salvar na Nuvem"; document.getElementById('btnCancelarEdicao').style.display = "none";
    document.getElementById('peso').value = ''; document.getElementById('horas').value = '0'; document.getElementById('minutos').value = '0'; document.getElementById('taxaExtra').value = '0'; document.getElementById('altoRisco').checked = false;
    document.getElementById('qtdLote').value = '1'; document.getElementById('descontoLote').value = '0';
    document.getElementById('maisOpcoesPeca').open = false;
    calcular(); if (voltar) abrirAba('tab-galeria');
}

function excluirOrcamento(id) {
    if (confirm("Apagar orçamento da nuvem?")) {
        db.ref().update({ [`orcamentos/${id}`]: null, [`imagens/orcamentos/${id}`]: null }).catch(err => avisar('Erro ao apagar: ' + err.message));
    }
}

function obterQtdLote(o) { return Math.max(1, parseInt(o.dados?.qtdLote) || 1); }

function renderizarOrcamentos() {
    const g = document.getElementById('gridOrcamentos'); 
    let orcs = window.orcamentosSalvos;
    const b = normalizar(document.getElementById('pesquisaGaleria')?.value);
    if (b) orcs = orcs.filter(o => normalizar(`${o.nome} ${o.dados?.maquinaNome || ''}`).includes(b));
    g.innerHTML = '';
    if (orcs.length === 0) { g.innerHTML = '<div class="empty-state">Nenhum projeto encontrado.</div>'; return; }

    let html = '';
    orcs.forEach(o => {
        const foto = o.imagem || window.cacheFotos.get(`${o.id}:${o.fotoEm}`);
        const img = foto ? `<img src="${esc(foto)}" class="saved-card-img">` : (o.fotoEm ? `<div class="saved-card-img" data-foto="${o.id}" data-versao="${o.fotoEm}">Carregando foto...</div>` : `<div class="saved-card-img">Sem Foto</div>`);
        const mq = o.dados.maquinaNome ? `<div class="saved-detail"><span style="color: var(--text-muted)">Máquina:</span><span>${esc(o.dados.maquinaNome)}</span></div>` : "";
        const lblLote = o.dados.qtdLote > 1 ? `<span style="font-size:11px; color:var(--text-muted); font-weight:normal;"> (Lote c/ ${o.dados.qtdLote})</span>` : "";
        
        html += `<div class="saved-card">${img}<div class="saved-card-content"><h3 class="saved-title">${esc(o.nome)} ${lblLote} <span class="via-minitag ${o.dados.statusVia || 'gray'}">${o.dados.tagVia || 'N/A'}</span></h3><div class="saved-detail"><span style="color: var(--text-muted)">Data:</span><span>${o.data}</span></div>${mq}<div class="saved-detail"><span style="color: var(--text-muted)">Peso/Tempo:</span><span>${o.dados.peso}g / ${o.dados.tempo}</span></div><div class="saved-detail saved-total"><span>Valor:</span><span style="color: var(--accent)">${o.dados.valorFinal}</span></div><div style="display: flex; gap: 8px; margin-top: 10px;"><input type="number" inputmode="numeric" id="qtd-${o.id}" value="${obterQtdLote(o)}" min="1" title="Quantidade de peças" aria-label="Quantidade de peças" style="width: 60px; padding: 6px; text-align: center;"><button id="btn-fila-${o.id}" style="flex: 1; background: var(--accent); color: white; border: none; border-radius: 4px; font-weight: bold; cursor:pointer; font-size: 13px;" onclick="adicionarAFila(${o.id})">+ Fila</button></div><button onclick="exportarOrcamentoParaEstoque(${o.id})" style="margin-top:8px; width:100%; background:#3a3a3a; color:white; border:none; padding:7px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:13px;">📦 Enviar ao Estoque</button><div class="action-grid"><button class="btn-editar" onclick="editarOrcamento(${o.id})">✏️ Editar</button><button class="btn-excluir" onclick="excluirOrcamento(${o.id})">🗑️ Excluir</button></div></div></div>`;
    });
    g.innerHTML = html;
    observarFotosGaleria();
}
