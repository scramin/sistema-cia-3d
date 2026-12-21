// CiA Collectibles 3D - Etiquetas com código QR (Estoque) e leitura pela câmera (Venda rápida).
// O código QR de cada produto guarda o texto "CIA-SKU:" + SKU. As bibliotecas de QR
// (js/libs) só são baixadas quando a função é usada, para o sistema abrir rápido.

const PREFIXO_QR = 'CIA-SKU:';
const ETIQUETAS_POR_FOLHA = 21; // A4: 3 colunas x 7 linhas de 63,5 x 38,1 mm

// --- ETIQUETAS ---
function abrirEtiquetas(skuInicial) {
    if (!window.estoqueSalvo.length) { avisar('Cadastre produtos no Estoque primeiro.'); return; }
    window.etiquetasQtd = {};
    window.estoqueSalvo.forEach(i => { window.etiquetasQtd[i.sku] = 0; });
    if (skuInicial) window.etiquetasQtd[skuInicial] = Math.max(1, Number(window.estoqueSalvo.find(i => i.sku === skuInicial)?.stock) || 1);
    document.getElementById('modalEtiquetas').style.display = 'block';
    document.body.style.overflow = 'hidden';
    renderizarListaEtiquetas();
    (typeof qrcode === 'function' ? Promise.resolve() : carregarScript('js/libs/qrcode.js')).then(renderizarFolhaEtiquetas).catch(() => avisar('Não foi possível carregar o gerador de QR. Confira a internet.'));
}

function fecharEtiquetas() {
    document.getElementById('modalEtiquetas').style.display = 'none';
    document.body.style.overflow = '';
}

function renderizarListaEtiquetas() {
    const lista = [...window.estoqueSalvo].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    document.getElementById('listaEtiquetas').innerHTML = lista.map(i => `
        <div class="vr-linha">
            <button onclick="mudarQtdEtiqueta('${i.sku}', -1)" aria-label="Menos">−</button>
            <input type="number" inputmode="numeric" min="0" value="${window.etiquetasQtd[i.sku] || 0}" onchange="definirQtdEtiqueta('${i.sku}', this.value)" aria-label="Quantidade de etiquetas" style="width:58px; text-align:center; padding:6px;">
            <button onclick="mudarQtdEtiqueta('${i.sku}', 1)" aria-label="Mais">+</button>
            <span style="flex:1;">${esc(i.nome)} <span style="color:var(--text-muted); font-size:12px;">${esc(i.cor)} · SKU ${i.sku} · ${Number(i.stock) || 0} em estoque</span></span>
        </div>`).join('');
    const total = Object.values(window.etiquetasQtd).reduce((s, n) => s + n, 0);
    document.getElementById('resumoEtiquetas').textContent = total
        ? `${total} etiqueta(s) em ${Math.ceil(total / ETIQUETAS_POR_FOLHA)} folha(s) A4.`
        : 'Escolha quantas etiquetas quer de cada produto.';
}

function mudarQtdEtiqueta(sku, delta) { definirQtdEtiqueta(sku, (window.etiquetasQtd[sku] || 0) + delta); }

function definirQtdEtiqueta(sku, valor) {
    window.etiquetasQtd[sku] = Math.max(0, Math.min(500, parseInt(valor) || 0));
    renderizarListaEtiquetas();
    renderizarFolhaEtiquetas();
}

function etiquetasPeloEstoque() {
    window.estoqueSalvo.forEach(i => { window.etiquetasQtd[i.sku] = Math.max(0, Number(i.stock) || 0); });
    renderizarListaEtiquetas(); renderizarFolhaEtiquetas();
}

function zerarEtiquetas() {
    Object.keys(window.etiquetasQtd).forEach(k => window.etiquetasQtd[k] = 0);
    renderizarListaEtiquetas(); renderizarFolhaEtiquetas();
}

function svgQR(texto) {
    const qr = qrcode(0, 'M');
    qr.addData(texto); qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

function renderizarFolhaEtiquetas() {
    if (typeof qrcode === 'undefined') return;
    const comPreco = document.getElementById('etiquetaPreco').checked;
    const lista = [];
    window.estoqueSalvo.forEach(i => { for (let n = 0; n < (window.etiquetasQtd[i.sku] || 0); n++) lista.push(i); });
    const cacheQR = {};
    const etiqueta = i => {
        cacheQR[i.sku] = cacheQR[i.sku] || svgQR(PREFIXO_QR + i.sku);
        return `<div class="etiqueta"><div class="etq-qr">${cacheQR[i.sku]}</div><div class="etq-txt">
            <div class="etq-nome">${esc(i.nome)}</div><div class="etq-cor">${esc(i.cor)}</div>
            ${comPreco ? `<div class="etq-preco">${formatarMoeda(Number(i.preco) || 0)}</div>` : ''}
            <div class="etq-sku">SKU ${i.sku} · CiA 3D</div></div></div>`;
    };
    let html = '';
    for (let p = 0; p < lista.length; p += ETIQUETAS_POR_FOLHA) html += `<div class="pagina-etiquetas">${lista.slice(p, p + ETIQUETAS_POR_FOLHA).map(etiqueta).join('')}</div>`;
    const folha = document.getElementById('folhaEtiquetas');
    folha.innerHTML = html || '<div class="empty-state">A prévia das etiquetas aparece aqui.</div>';
    ajustarZoomEtiquetas();
}

// A folha tem o tamanho real (A4); na tela ela é reduzida para caber.
function ajustarZoomEtiquetas() {
    const folha = document.getElementById('folhaEtiquetas');
    const largura = document.getElementById('areaFolhaEtiquetas').clientWidth;
    folha.style.zoom = Math.min(1, largura / 794);
}
window.addEventListener('resize', () => { if (document.getElementById('modalEtiquetas').style.display === 'block') ajustarZoomEtiquetas(); });

function imprimirEtiquetas() {
    if (!document.querySelector('#folhaEtiquetas .etiqueta')) { avisar('Escolha pelo menos uma etiqueta.'); return; }
    const folha = document.getElementById('folhaEtiquetas');
    const zoom = folha.style.zoom; folha.style.zoom = 1;
    document.body.classList.add('imprimindo-etiquetas');
    const tirar = () => { document.body.classList.remove('imprimindo-etiquetas'); folha.style.zoom = zoom; window.removeEventListener('afterprint', tirar); };
    window.addEventListener('afterprint', tirar);
    window.print();
    setTimeout(tirar, 1000);
}

// --- LEITOR DE ETIQUETAS (câmera) ---
// Usa o leitor do próprio celular quando existe (Android/Chrome); senão, a biblioteca jsQR.
let leitor = { stream: null, rodando: false, ultimo: '', ultimoVisto: 0, detector: null, lidos: 0 };

function skuDoQR(texto) {
    const t = String(texto || '').trim();
    if (t.startsWith(PREFIXO_QR)) return t.slice(PREFIXO_QR.length);
    return /^\d{4}$/.test(t) ? t : null;
}

async function abrirLeitor() {
    if (!navigator.mediaDevices?.getUserMedia) { avisar('Este aparelho ou navegador não permite usar a câmera aqui. Abra o sistema pelo endereço https ou pelo app instalado.'); return; }
    const modal = document.getElementById('modalLeitor');
    modal.style.display = 'flex';
    leitor.lidos = 0;
    document.getElementById('leitorStatus').textContent = '⏳ Abrindo a câmera...';
    try {
        leitor.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    } catch (err) {
        modal.style.display = 'none';
        avisar(err.name === 'NotAllowedError'
            ? 'A câmera foi bloqueada. Permita o acesso à câmera nas configurações do navegador para este site.'
            : 'Não foi possível abrir a câmera: ' + err.message);
        return;
    }
    const video = document.getElementById('leitorVideo');
    video.srcObject = leitor.stream;
    await video.play().catch(() => {});
    leitor.detector = null;
    try {
        if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) leitor.detector = new BarcodeDetector({ formats: ['qr_code'] });
    } catch (_) {}
    if (!leitor.detector) {
        try { await carregarScript('js/libs/jsQR.js'); }
        catch (_) { fecharLeitor(); avisar('Não foi possível carregar o leitor. Confira a internet.'); return; }
    }
    document.getElementById('leitorStatus').textContent = '📷 Aponte para o código QR da etiqueta.';
    leitor.rodando = true;
    lerQuadro();
}

async function lerQuadro() {
    if (!leitor.rodando) return;
    const video = document.getElementById('leitorVideo');
    let texto = null;
    try {
        if (video.readyState >= 2) {
            if (leitor.detector) {
                const achados = await leitor.detector.detect(video);
                texto = achados[0]?.rawValue || null;
            } else {
                const escala = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
                const c = document.getElementById('leitorCanvas');
                c.width = Math.round(video.videoWidth * escala); c.height = Math.round(video.videoHeight * escala);
                const ctx = c.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(video, 0, 0, c.width, c.height);
                texto = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' })?.data || null;
            }
        }
    } catch (_) {}
    if (texto) tratarLeitura(texto);
    setTimeout(lerQuadro, 180);
}

function tratarLeitura(texto) {
    const agora = Date.now();
    // A mesma etiqueta parada na frente da câmera conta uma vez só. Para somar outra
    // unidade do mesmo produto, afaste a câmera e aponte de novo (ou use + na venda).
    const repetida = texto === leitor.ultimo && agora - leitor.ultimoVisto < 900;
    leitor.ultimo = texto; leitor.ultimoVisto = agora;
    if (repetida) return;
    const sku = skuDoQR(texto);
    const item = sku && window.estoqueSalvo.find(i => i.sku === sku);
    const status = document.getElementById('leitorStatus');
    if (!item) { status.textContent = '❓ Código não reconhecido. Use as etiquetas do sistema.'; return; }
    const antes = window.carrinho[sku] || 0;
    adicionarAoCarrinho(sku);
    if ((window.carrinho[sku] || 0) > antes) {
        leitor.lidos++;
        try { navigator.vibrate?.(80); } catch (_) {}
        const v = montarVenda();
        status.innerHTML = `✅ <strong>${esc(item.nome)}</strong> adicionado · ${leitor.lidos} lido(s) · total ${formatarMoeda(v.total)}<br><span style="font-size:12px; color:var(--text-muted);">Outra unidade do mesmo produto? Afaste a câmera e aponte de novo.</span>`;
    } else {
        status.textContent = `⚠️ ${item.nome}: sem estoque para mais uma unidade.`;
    }
}

function fecharLeitor() {
    leitor.rodando = false;
    if (leitor.stream) leitor.stream.getTracks().forEach(t => t.stop());
    leitor.stream = null;
    document.getElementById('leitorVideo').srcObject = null;
    document.getElementById('modalLeitor').style.display = 'none';
}
