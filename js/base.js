// CiA Collectibles 3D - Base do sistema: conexão com o Firebase, estado compartilhado, login, avisos, utilidades e navegação entre abas.

const firebaseConfig = {
    apiKey: "AIzaSyBZMr_GRB_hw_mfFvUmK5tEeMRbi41kHoM",
    authDomain: "cia-collectibles-3d.firebaseapp.com",
    databaseURL: "https://cia-collectibles-3d-default-rtdb.firebaseio.com",
    projectId: "cia-collectibles-3d",
    storageBucket: "cia-collectibles-3d.firebasestorage.app",
    messagingSenderId: "568358095913",
    appId: "1:568358095913:web:e1f8ec2d94fbac54ae2038"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const auth = firebase.auth();

const EMAILS_PERMITIDOS = [
    "luisfelipe.p.s@gmail.com"
];

window.valoresAtuais = {};
window.imagemBase64Atual = null;
window.anexoCaixaBase64 = null; 
window.filaItens = []; 
window.idEditando = null; 
window.filtroCaixaAtual = 'todos';
window.caixaMesInicializado = false;
window.idCaixaEditando = null;
window.transacaoCaixaOriginal = null;
window.salvandoCaixa = false; // Trava contra clique duplo no Caixa
window.nuvemConectada = false;

// Taxas iniciais. As salvas na aba Ajustes substituem estas ao carregar.
const TAXAS_MERCADO_PAGO = {
    mp_pix: { label: 'Mercado Pago - Pix', taxa: 0.49 },
    mp_debito: { label: 'Mercado Pago - Débito', taxa: 1.99 },
    mp_credito: { label: 'Mercado Pago - Crédito à vista', taxa: 4.98 },
    sem_taxa: { label: 'Dinheiro / Sem taxa', taxa: 0 }
};

// Valores iniciais; os salvos em Ajustes (configuracoes/) substituem estes ao carregar.
window.config = {
    multiplicadores: [
        { valor: 3, nome: 'Peça Crua (Padrão)' }, { valor: 6, nome: 'Pintura Simples' }, { valor: 7, nome: 'Pintura Detalhada' },
        { valor: 10, nome: 'Colecionável Premium' }, { valor: 1, nome: 'Preço de Custo (Protótipo)' }
    ],
    viabilidade: { baixa: 2.5, alta: 6 },
    materiais: ['PLA', 'PETG', 'Silk', 'ABS', 'TPU'],
    estoqueMinimo: 1,
    sinalPercentual: 50,
    ultimoBackup: null
};
window.configCarregada = false;
window.impressoras = [];
window.carrinho = {};      // sku -> quantidade (venda rápida)
window.avulsos = [];       // itens sem SKU da venda rápida
window.clientes = [];
window.encomendas = [];
window.idClienteEditando = null;
window.idEncomendaEditando = null;
window.encomendaItensRascunho = null;
window.pagamentoEncomendaId = null;
window.filamentos = [];
window.idRoloEditando = null;
window.consumoFilaId = null;
window.orcamentosSalvos = [];
window.fluxoCaixa = [];
window.estoqueSalvo = [];
window.graficoChartJS = null;

function fazerLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const senha = document.getElementById('loginSenha').value;
    const erroEl = document.getElementById('erroLogin');
    erroEl.style.display = 'none';
    erroEl.style.color = 'var(--danger)';

    if (!email || !senha) {
        erroEl.style.display = 'block';
        erroEl.innerText = "Preencha o e-mail e a senha.";
        return;
    }

    const botao = document.getElementById('btnLogin');
    if (botao.disabled) return;
    botao.disabled = true; botao.innerHTML = '⏳ Entrando...';
    auth.signInWithEmailAndPassword(email, senha)
        .catch((error) => {
            erroEl.style.display = 'block';
            erroEl.innerText = mensagemErroLogin(error);
        })
        .finally(() => { botao.disabled = false; botao.innerHTML = 'Entrar no Sistema'; });
}

function mensagemErroLogin(error) {
    const msgs = {
        'auth/invalid-email': 'E-mail em formato inválido.',
        'auth/user-not-found': 'E-mail ou senha incorretos.',
        'auth/wrong-password': 'E-mail ou senha incorretos.',
        'auth/invalid-credential': 'E-mail ou senha incorretos.',
        'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
        'auth/user-disabled': 'Esta conta foi desativada.',
        'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos ou use "Esqueci minha senha".',
        'auth/network-request-failed': 'Sem conexão com a internet.'
    };
    return msgs[error.code] || 'Erro ao entrar: ' + error.message;
}

function esqueciSenha() {
    const email = document.getElementById('loginEmail').value.trim();
    const erroEl = document.getElementById('erroLogin');
    erroEl.style.display = 'block';
    if (!email) { erroEl.style.color = 'var(--danger)'; erroEl.innerText = 'Digite seu e-mail acima e toque de novo em "Esqueci minha senha".'; return; }
    auth.sendPasswordResetEmail(email)
        .then(() => { erroEl.style.color = 'var(--success)'; erroEl.innerText = 'Se este e-mail tiver conta, chegará um link para criar nova senha. Confira também o spam.'; })
        .catch(err => { erroEl.style.color = 'var(--danger)'; erroEl.innerText = mensagemErroLogin(err); });
}

function fazerLogout() {
    auth.signOut().then(() => { location.reload(); });
}
function marcarCarregado(nome) {
    dadosCarregados.add(nome);
    if ((window.modoAjudante ? ['caixa', 'estoque'] : ['orcamentos', 'caixa', 'estoque']).every(n => dadosCarregados.has(n))) document.getElementById('carregandoDados').style.display = 'none';
}

function iniciarOuvintesFirebase() {
    // O ajudante só recebe o que a Venda rápida usa (as regras do Firebase bloqueiam o resto).
    if (window.modoAjudante) db.ref('configuracoes/estoqueMinimo').on('value', snap => { if (typeof snap.val() === 'number') window.config.estoqueMinimo = snap.val(); renderizarEstoque(); });
    if (!window.modoAjudante) db.ref('equipe/ajudantes').on('value', snap => { window.ajudantes = snap.val() || {}; renderizarEquipe(); });
    if (!window.modoAjudante) db.ref('impressoras').on('value', snap => {
        const data = snap.val();
        if(data) {
            window.impressoras = Object.values(data);
        } else {
            window.impressoras = [
                { id: 1, nome: "Ender 3 V3 SE", valor: 1.50 },
                { id: 2, nome: "Flashforge AD5X", valor: 2.50 }
            ];
            window.impressoras.forEach(imp => db.ref('impressoras/' + imp.id).set(imp));
        }
        carregarImpressoras(); 
        renderizarImpressorasConfig();
        calcular();
    });

    if (!window.modoAjudante) db.ref('orcamentos').on('value', snap => {
        marcarCarregado('orcamentos');
        const data = snap.val();
        window.orcamentosSalvos = data ? Object.values(data).sort((a, b) => b.id - a.id) : [];
        renderizarOrcamentos();
        atualizarStatusFotos();
        checarBackup();
    });

    db.ref('kits').on('value', snap => {
        window.kits = Object.values(snap.val() || {}).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        renderizarKits(); renderizarVendaRapida();
    });

    ouvirCaixa();

    if (!window.modoAjudante) db.ref('fila').on('value', snap => {
        window.filaItens = Object.values(snap.val() || {});
        renderizarFila();
    });

    if (!window.modoAjudante) db.ref('filaCliente').on('value', snap => {
        const campo = document.getElementById('nomeClienteFila');
        if (document.activeElement !== campo) campo.value = snap.val() || '';
    });

    if (!window.modoAjudante) db.ref('filamentos').on('value', snap => {
        window.filamentos = Object.values(snap.val() || {}).sort((a, b) => `${a.material} ${a.cor}`.localeCompare(`${b.material} ${b.cor}`, 'pt-BR'));
        renderizarFilamentos();
    });

    db.ref('configuracoes/taxas').on('value', snap => { aplicarTaxas(snap.val()); renderizarCarrinho(); });

    if (!window.modoAjudante) db.ref('configuracoes').on('value', snap => aplicarConfig(snap.val() || {}));

    if (!window.modoAjudante) db.ref('clientes').on('value', snap => {
        window.clientes = Object.values(snap.val() || {}).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        renderizarClientes();
    });

    if (!window.modoAjudante) db.ref('encomendas').on('value', snap => {
        window.encomendas = Object.values(snap.val() || {});
        renderizarEncomendas(); renderizarClientes();
    });

    if (!window.modoAjudante) db.ref('filaTelefone').on('value', snap => {
        const campo = document.getElementById('telefoneClienteFila');
        if (document.activeElement !== campo) campo.value = snap.val() || '';
    });

    if (!window.modoAjudante) iniciarOuvintesLoja();

    db.ref('estoque').on('value', snap => {
        marcarCarregado('estoque');
        const data = snap.val();
        window.estoqueSalvo = data ? Object.values(data) : [];
        renderizarEstoque();
        renderizarKits();
        atualizarDropdownVendaEstoque();
        renderizarRankingVendas();
        renderizarVendaRapida();
    });
}

// Evita que < > & ou aspas em nomes e descrições quebrem a tela.
function esc(txt) {
    return String(txt ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Grava travando o botão contra clique duplo. Sem internet, conclui na hora:
// o Firebase guarda o envio e só confirma quando a conexão voltar.
function gravarComTrava(botaoId, updates, aoConcluir) {
    const botao = document.getElementById(botaoId);
    if (botao.disabled) return;
    const envio = db.ref().update(updates);
    if (!window.nuvemConectada) {
        envio.catch(err => avisar('Erro ao salvar: ' + err.message));
        aoConcluir();
        avisar('Você está sem internet. Será enviado quando a conexão voltar: NÃO feche nem recarregue esta página até aparecer "Nuvem Sincronizada".');
        return;
    }
    const texto = botao.innerHTML;
    botao.disabled = true; botao.innerHTML = '⏳ Salvando...';
    const liberar = () => { botao.disabled = false; botao.innerHTML = texto; };
    envio.then(() => { liberar(); aoConcluir(); }, err => { liberar(); avisar('Erro ao salvar: ' + err.message); });
}

// --- FOTOS E COMPROVANTES ---
// Ficam em imagens/orcamentos/{id} e imagens/caixa/{id}, separadas dos registros, e só
// são baixadas quando aparecem na tela. O registro guarda a data da foto (fotoEm/anexoEm).
// Registros antigos, com a imagem embutida, continuam funcionando.
window.cacheFotos = new Map();
window.observadorFotos = null;
window.fotosProcessando = 0;

function reduzirImagem(file, maximo) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const escala = Math.min(1, maximo / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * escala)); canvas.height = Math.max(1, Math.round(img.height * escala));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('formato não suportado')); };
        img.src = url;
    });
}

// Lê a foto do campo. Se outra foto for escolhida antes de terminar, vale a última.
// Mostra o nome da foto ao lado do botão 📷 (o campo de arquivo do navegador fica escondido).
function atualizarNomeArquivo(id) {
    const campo = document.getElementById(id), nome = document.getElementById(id + 'Nome');
    if (!nome) return;
    const f = campo.files[0];
    nome.textContent = f ? `✅ ${f.name}` : 'Nenhuma foto escolhida';
    nome.style.color = f ? 'var(--success)' : '';
}
function limparArquivo(id) { document.getElementById(id).value = ''; atualizarNomeArquivo(id); }

async function carregarFotoDoCampo(evento, maximo, guardar) {
    const campo = evento.target, file = campo.files[0];
    atualizarNomeArquivo(campo.id);
    guardar(null);
    if (!file) return;
    window.fotosProcessando++;
    try {
        const dados = await reduzirImagem(file, maximo);
        if (campo.files[0] === file) guardar(dados);
    } catch (_) {
        if (campo.files[0] === file) limparArquivo(campo.id);
        avisar('Não foi possível ler esta foto. Use uma imagem JPG ou PNG.');
    } finally { window.fotosProcessando--; }
}

function fotoAindaProcessando() {
    if (window.fotosProcessando > 0) { avisar('A foto ainda está sendo preparada. Tente de novo em um instante.'); return true; }
    return false;
}

// Garante que um valor antigo (ex: multiplicador removido) continue aparecendo ao editar.
function garantirOpcao(select, valor, texto) {
    if (valor === undefined || valor === null || valor === '') return;
    if (![...select.options].some(o => o.value === String(valor))) select.add(new Option(texto || String(valor), valor));
    select.value = String(valor);
}

// Busca que ignora maiúsculas e acentos ("dragao" acha "Dragão").
function normalizar(txt) { return String(txt ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

// Avisos que aparecem embaixo e somem sozinhos (não travam a tela como a janela "OK").
// A cor vem do texto: erro (vermelho), atenção (amarelo), sucesso (verde) ou informação (azul).
// Baixa um arquivo de código só quando ele for usado (uma vez só).
// Soma ou subtrai direto na nuvem. Duas vendas ao mesmo tempo (ex: você e um ajudante)
// descontam as duas, em vez de uma gravar por cima da outra.
function somarNaNuvem(n) { return firebase.database.ServerValue.increment(n); }

// Chave do e-mail no banco (o Firebase não aceita "." em nomes de chave).
function chaveEmail(email) { return String(email || '').trim().toLowerCase().split('.').join(','); }
window.modoAjudante = false;
window.carrinhoKits = {};  // id do kit -> quantidade (venda rápida)

const scriptsCarregados = {};
function carregarScript(src) {
    if (!scriptsCarregados[src]) scriptsCarregados[src] = new Promise((ok, falha) => {
        const sc = document.createElement('script');
        sc.src = src; sc.onload = ok;
        sc.onerror = () => { delete scriptsCarregados[src]; sc.remove(); falha(new Error('falha ao carregar ' + src)); };
        document.head.appendChild(sc);
    });
    return scriptsCarregados[src];
}

function avisar(msg, tipo) {
    msg = String(msg ?? '');
    if (!tipo) {
        if (/erro|falhou|inválid|não foi possível|negado|nada foi importado/i.test(msg)) tipo = 'erro';
        else if (/sem internet|não feche|atenção|⚠️|insuficiente|só há|já está|já tem|informe|preencha|digite|escolha|adicione|cadastre|mantenha|precisa|vazia|conecte|há dois|existe/i.test(msg)) tipo = 'atencao';
        else if (/sucesso|salv[oa]s?\b|registrad|atualizad|criad|otimizad|cadastrad|importad|restaurad|✅/i.test(msg)) tipo = 'sucesso';
        else tipo = 'info';
    }
    let caixa = document.getElementById('avisos');
    if (!caixa) { caixa = document.createElement('div'); caixa.id = 'avisos'; caixa.setAttribute('role', 'status'); caixa.setAttribute('aria-live', 'polite'); document.body.appendChild(caixa); }
    while (caixa.children.length >= 3) caixa.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'aviso ' + tipo;
    el.textContent = msg;
    const dica = document.createElement('small'); dica.textContent = 'Toque para fechar'; el.appendChild(dica);
    el.onclick = () => el.remove();
    caixa.appendChild(el);
    // Tempo de leitura: mais longo para mensagens grandes e erros.
    const tempo = Math.min(14000, Math.max(3500, 2000 + msg.length * 55)) * (tipo === 'erro' ? 1.5 : 1);
    setTimeout(() => el.remove(), tempo);
}

function formatarMoeda(valor) { return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

// Retorna a data civil local em YYYY-MM-DD, sem conversão para UTC.
// Evita que o input type="date" avance um dia à noite em fusos negativos.
function obterDataLocalISO(data = new Date()) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

// Copia o título de cada coluna para as células (usado no modo cartão do celular)
// e esconde campos vazios ("-") para os cartões ficarem curtos.
function rotularTabelas() {
    document.querySelectorAll('table.batch-table').forEach(tabela => {
        const titulos = [...tabela.querySelectorAll('thead th')].map(th => th.textContent.trim());
        tabela.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => {
            if (td.dataset.label === undefined) td.dataset.label = titulos[i] || '';
            if (!titulos[i] || titulos[i] === '#') td.classList.add('sem-rotulo');
            td.classList.toggle('vazio', td.textContent.trim() === '-');
        }));
    });
}

function voltarAoMenu() { document.querySelector('.tab-nav').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function abrirAba(abaId) {
    // Trocando de aba com o menu fora da tela, volta para o começo da aba.
    const nav = document.querySelector('.tab-nav');
    if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
    document.querySelectorAll('.tab-content').forEach(aba => aba.style.display = 'none');
    document.querySelectorAll('.tab-nav .tab-btn').forEach(btn => btn.classList.remove('active'));
    if (abaId === 'tab-orcamento') { document.getElementById(abaId).style.display = 'grid'; } 
    else { document.getElementById(abaId).style.display = 'block'; }
    document.getElementById('btn-' + abaId).classList.add('active');
    atualizarBarraPreco();
    if (abaId === 'tab-encomendas') renderizarEncomendas();
    if (abaId === 'tab-loja') renderizarPedidosLoja();
    if (abaId === 'tab-caixa') {
        const campoDataCaixa = document.getElementById('caixaData');
        if (campoDataCaixa && !campoDataCaixa.value) campoDataCaixa.value = obterDataLocalISO();
        renderizarCaixa();
    }
}

// --- ORÇAMENTO PELO WHATSAPP ---
// --- CLIENTES ---
function linkWhatsApp(num, texto) { return `https://wa.me/${num}` + (texto ? `?text=${encodeURIComponent(texto.replace(/\u00a0/g, ' '))}` : ''); }

// --- PAGAMENTOS DE ENCOMENDA (lançados no Caixa) ---
function calcularTaxaPara(valor, metodo) {
    const cfg = TAXAS_MERCADO_PAGO[metodo] || TAXAS_MERCADO_PAGO.sem_taxa;
    const taxaPercentual = metodo === 'sem_taxa' ? 0 : cfg.taxa;
    const taxaValor = valor * taxaPercentual / 100;
    return { metodo, label: cfg.label, taxaPercentual, taxaValor, valorLiquido: valor - taxaValor };
}

// Aceita (67) 99999-9999, 67999999999 ou +55 67 99999-9999. Retorna '' se não der para usar.
function numeroWhatsApp(txt) {
    let n = String(txt || '').replace(/\D/g, '');
    if (n.length === 10 || n.length === 11) n = '55' + n;
    return (n.length === 12 || n.length === 13) && n.startsWith('55') ? n : '';
}

// --- CAIXA LEVE ---
// Ao abrir, baixa só o mês atual e os 2 anteriores. O histórico completo vem quando
// for pedido (meses antigos, "todos os meses", planilha, backup).
window.historicoCompleto = false;
let refCaixa = null;

function inicioJanelaCaixa() {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2);
    return obterDataLocalISO(d).slice(0, 8) + '01';
}

function ouvirCaixa() {
    if (refCaixa) refCaixa.off();
    refCaixa = window.historicoCompleto ? db.ref('caixa') : db.ref('caixa').orderByChild('data').startAt(inicioJanelaCaixa());
    return new Promise(pronto => {
        refCaixa.on('value', snap => {
            marcarCarregado('caixa');
            const data = snap.val();
            window.fluxoCaixa = data ? Object.values(data).sort((a, b) => b.id - a.id) : [];
            renderizarCaixa();
            renderizarRankingVendas();
            renderizarVendaRapida();
            renderizarMeta();
            atualizarStatusFotos();
            checarBackup();
            pronto();
        });
    });
}

let carregandoHistorico = null;
function carregarHistoricoCompleto() {
    if (!window.historicoCompleto) {
        avisar('⏳ Carregando o histórico completo do Caixa...', 'info');
        window.historicoCompleto = true;
        carregandoHistorico = ouvirCaixa();
    }
    return carregandoHistorico || Promise.resolve();
}

// Aviso com botão, mostrado onde o histórico parcial pode confundir.
function avisoHistoricoParcial() {
    if (window.historicoCompleto) return '';
    const [a, m] = inicioJanelaCaixa().split('-');
    return `<div class="aviso-historico">ℹ️ Mostrando lançamentos desde ${m}/${a}, para o sistema abrir rápido. <button class="btn-backup" onclick="carregarHistoricoCompleto()">📂 Carregar histórico completo</button></div>`;
}
