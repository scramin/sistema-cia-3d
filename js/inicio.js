// CiA Collectibles 3D - Arranque: o que roda quando o sistema abre (status da nuvem, login, avisos de tela, rótulos das tabelas).
// É carregado por último, depois que todas as funções dos outros arquivos já existem.

const connectedRef = db.ref(".info/connected");
connectedRef.on("value", (snap) => {
    const led = document.getElementById("ledStatus");
    const txt = document.getElementById("textoStatus");
    window.nuvemConectada = snap.val() === true;
    if (window.nuvemConectada) {
        led.className = "led-online";
        txt.innerText = "Nuvem Sincronizada";
    } else {
        led.className = "led-offline";
        txt.innerText = "Offline";
    }
});

auth.onAuthStateChanged((user) => {
    const telaLogin = document.getElementById('telaLogin');
    const mainContainer = document.querySelector('.main-container');

    if (user) {
        const entrar = (ajudante, info) => {
            window.modoAjudante = ajudante;
            document.body.classList.toggle('modo-ajudante', ajudante);
            if (ajudante) document.getElementById('subtituloSistema').textContent = `Modo ajudante${info?.nome ? ' · ' + info.nome : ''}`;
            telaLogin.style.display = 'none';
            mainContainer.style.display = 'block';
            iniciarOuvintesFirebase();
            if (ajudante) abrirAba('tab-caixa');
        };
        const negar = () => { avisar("Acesso negado: este e-mail não tem permissão. Peça ao responsável para liberar em Ajustes → Equipe."); auth.signOut(); };
        const email = String(user.email || '').toLowerCase();
        if (EMAILS_PERMITIDOS.length === 0 || EMAILS_PERMITIDOS.some(e => e.toLowerCase() === email)) { entrar(false); return; }
        // Não é o dono: entra como ajudante se o e-mail estiver liberado em Ajustes → Equipe.
        db.ref('equipe/ajudantes/' + chaveEmail(email)).once('value')
            .then(snap => snap.exists() ? entrar(true, snap.val()) : negar())
            .catch(negar);
    } else {
        telaLogin.style.display = 'flex';
        mainContainer.style.display = 'none';
    }
});

// Some quando orçamentos, caixa e estoque chegarem da nuvem pela primeira vez.
const dadosCarregados = new Set();
setTimeout(() => {
    const el = document.getElementById('carregandoDados');
    if (el.style.display !== 'none') el.innerHTML = '⏳ Ainda carregando... Confira a internet. Se não houver conexão, os dados aparecem quando ela voltar.';
}, 12000);

// Botão flutuante ☰ aparece quando o menu sai da tela.
window.addEventListener('scroll', () => {
    const nav = document.querySelector('.tab-nav');
    const visivel = document.querySelector('.main-container').style.display === 'block';
    document.getElementById('btnMenu').style.display = visivel && nav.getBoundingClientRect().bottom < 0 ? 'block' : 'none';
}, { passive: true });

// Dicas abertas na primeira visita; depois de fechadas, ficam fechadas neste aparelho.
document.querySelectorAll('details.dica').forEach(d => {
    let fechadas = [];
    try { fechadas = JSON.parse(localStorage.getItem('dicasFechadas') || '[]'); } catch (_) {}
    d.open = !fechadas.includes(d.dataset.dica);
    d.addEventListener('toggle', () => {
        try {
            const lista = new Set(JSON.parse(localStorage.getItem('dicasFechadas') || '[]'));
            d.open ? lista.delete(d.dataset.dica) : lista.add(d.dataset.dica);
            localStorage.setItem('dicasFechadas', JSON.stringify([...lista]));
        } catch (_) {}
    });
});
window.addEventListener('scroll', atualizarBarraPreco, { passive: true });
window.addEventListener('resize', atualizarBarraPreco);
let rotulando = false;
new MutationObserver(() => {
    if (rotulando) return;
    rotulando = true;
    requestAnimationFrame(() => { rotularTabelas(); rotulando = false; });
}).observe(document.querySelector('.main-container'), { childList: true, subtree: true });

// Atualiza a previsão a cada minuto enquanto a Fila estiver aberta.
setInterval(() => {
    if (document.getElementById('tab-fila').style.display === 'block' && window.filaItens.some(i => i.status === 'imprimindo')) renderizarFila();
}, 60000);

// --- VENDA RÁPIDA (FEIRA / BALCÃO) ---
// Cada produto vira um lançamento no Caixa (para estoque, ranking e lucro funcionarem),
// todos com o mesmo vendaId, para poder desfazer a venda inteira de uma vez.
try {
    if (localStorage.getItem('vrAberta') === '0') document.getElementById('vrBox').open = false;
    const local = localStorage.getItem('vrLocal'); if (local) document.getElementById('vrLocal').value = local;
} catch (_) {}
document.getElementById('vrBox').addEventListener('toggle', () => lembrarVendaRapidaAberta());
    

// Guarda o sistema no aparelho para abrir rápido e funcionar como app.
if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
