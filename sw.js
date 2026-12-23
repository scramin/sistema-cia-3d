// Guarda os arquivos do sistema no aparelho, para abrir rápido e funcionar como app.
// Os DADOS não passam por aqui: continuam indo direto para o Firebase.
// Ao mudar a lista abaixo, aumente o número da versão.
const VERSAO = 'cia-3d-v7';

const ARQUIVOS_DO_SITE = [
    './',
    'index.html',
    'manifest.webmanifest',
    'wmremove-transformed__3_-removebg-preview.png',
    'logo-claro.png',
    'icon-192.png',
    'icon-512.png',
    'css/estilo.css',
    'js/base.js',
    'js/ajustes.js',
    'js/orcamento.js',
    'js/estoque.js',
    'js/fila.js',
    'js/encomendas.js',
    'js/caixa.js',
    'js/etiquetas.js',
    'js/loja.js',
    'js/inicio.js',
    'js/libs/qrcode.js',
    'js/libs/jsQR.js'
];

// Bibliotecas com versão fixa: nunca mudam, então podem vir direto do aparelho.
const BIBLIOTECAS = [
    'https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/13.5.1/firebase-database-compat.js',
    'https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js'
];

self.addEventListener('install', evento => {
    evento.waitUntil(caches.open(VERSAO).then(async cache => {
        // Um arquivo que falte no site não pode impedir o app de se atualizar:
        // cada um é guardado separadamente e o que falhar é guardado no próximo uso.
        await Promise.all([...ARQUIVOS_DO_SITE, ...BIBLIOTECAS].map(url => cache.add(url).catch(() => {})));
    }));
    self.skipWaiting();
});

self.addEventListener('activate', evento => {
    evento.waitUntil(
        caches.keys()
            .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', evento => {
    const pedido = evento.request;
    if (pedido.method !== 'GET') return;
    const url = new URL(pedido.url);

    // Bibliotecas: do aparelho; se não tiver, baixa e guarda.
    if (BIBLIOTECAS.includes(pedido.url)) {
        evento.respondWith(caches.match(pedido).then(salvo => salvo || fetch(pedido).then(resp => {
            if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(pedido, copia)); }
            return resp;
        })));
        return;
    }

    // Tudo de outros endereços (Firebase, login...) passa direto, sem guardar.
    if (url.origin !== self.location.origin) return;

    // Arquivos do site: busca a versão mais nova na internet e guarda uma cópia.
    // Sem internet, usa a cópia guardada. Assim uma atualização no GitHub chega logo.
    evento.respondWith(fetch(pedido).then(resp => {
        if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(pedido, copia)); }
        return resp;
    }).catch(() => caches.match(pedido, { ignoreSearch: true })
        .then(salvo => salvo || (pedido.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
