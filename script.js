// script.js - conversão do componente Angular para JS puro
const API_BASE = 'http://localhost:3000';
const PRODUTOS_API = `${API_BASE}/produtos`;
const CARRINHO_API = `${API_BASE}/carrinho`;
const COMPRA_FEITA_API = `${API_BASE}/compraFeita`;

class ProdutoService {
  constructor() {
    this.STORAGE_KEY = 'produtos_removidos';
    this.produtosRemovidos = new Set();
    this.carregou = false;
    this.produtosTodos = [];
    this.carregarRemovidos();
  }

  slugify(text) {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '');
  }

  processarProdutos(produtos) {
    return produtos.map((produto) => ({
      id: Number(produto.id),
      nome: produto.nome,
      slug: this.slugify(produto.nome),
      preco: produto.preco,
      imagem: produto.imagem,
      descricao: produto.descricao,
    }));
  }

  carregarRemovidos() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (!raw) return;
    try {
      const ids = JSON.parse(raw);
      ids.forEach((id) => this.produtosRemovidos.add(id));
    } catch {
      localStorage.removeItem(this.STORAGE_KEY);
    }
  }

  salvarRemovidos() {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify([...this.produtosRemovidos]));
  }

  async carregar() {
    if (this.carregou) return this.produtosTodos;
    const res = await fetch(PRODUTOS_API);
    if (!res.ok) throw new Error('Falha ao buscar produtos');
    const data = await res.json();
    // json-server retorna um array em /produtos, enquanto um arquivo estático pode retornar { produtos: [...] }
    const rawList = Array.isArray(data) ? data : (data.produtos || []);
    const produtos = this.processarProdutos(rawList);
    this.produtosTodos = produtos;
    this.carregou = true;
    return produtos;
  }

  async listar() {
    if (this.carregou) return this.produtosTodos.filter((p) => !this.produtosRemovidos.has(p.id));
    await this.carregar();
    return this.produtosTodos.filter((p) => !this.produtosRemovidos.has(p.id));
  }

  async listarPorSlug(slug) {
    if (this.carregou) {
      const produtoDisponivel = this.produtosTodos.find((p) => p.slug === slug && !this.produtosRemovidos.has(p.id));
      const produtoRemovido = this.produtosTodos.find((p) => p.slug === slug);
      return produtoDisponivel ?? produtoRemovido;
    }
    await this.carregar();
    return this.produtosTodos.find((p) => p.slug === slug);
  }

  removerDoCatalogo(id) {
    this.produtosRemovidos.add(id);
    this.salvarRemovidos();
  }

  adicionarAoCatalogo(id) {
    this.produtosRemovidos.delete(id);
    this.salvarRemovidos();
  }
}

class AuthService {
  constructor() {
    this.KEY = 'usuarioLogado';
    this.usuario = this.obterUsuarioDeLocalStorage();
    this.listeners = [];
  }
  login(usuario) {
    this.usuario = usuario;
    localStorage.setItem(this.KEY, JSON.stringify(usuario));
    this.emit();
  }
  logout() {
    this.usuario = null;
    localStorage.removeItem(this.KEY);
    this.emit();
  }
  estaLogado() { return !!this.usuario; }
  obterUsuarioLogado() { return this.usuario; }
  obterUsuarioDeLocalStorage() { const raw = localStorage.getItem(this.KEY); return raw ? JSON.parse(raw) : null; }
  subscribe(fn) { this.listeners.push(fn); }
  emit() { this.listeners.forEach((fn) => fn(this.usuario)); }
}

class CarrinhoService {
  constructor(auth) {
    this.STORAGE_KEY = 'app_carrinho';
    this.COMPRAS_KEY = 'app_compras_feitas';
    this.itens = [];
    this.comprasFeitas = [];
    this.auth = auth;
    this.carregarCarrinho();
    this.carregarComprasFeitas();
    this.auth.subscribe((usuario) => {
      if (!usuario) this.limpar();
    });
  }

  carregarCarrinho() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (raw) {
      try { this.itens = JSON.parse(raw); return; } catch { localStorage.removeItem(this.STORAGE_KEY); }
    }
    fetch(CARRINHO_API).then((r) => r.ok ? r.json() : []).then((items) => { this.itens = items || []; this.salvarCarrinho(); }).catch(()=>{});
  }

  carregarComprasFeitas() {
    const raw = localStorage.getItem(this.COMPRAS_KEY);
    if (raw) {
      try { this.comprasFeitas = JSON.parse(raw); return; } catch { localStorage.removeItem(this.COMPRAS_KEY); }
    }
    fetch(COMPRA_FEITA_API).then((r) => r.ok ? r.json() : []).then((items) => { this.comprasFeitas = items || []; this.salvarComprasFeitas(); }).catch(()=>{});
  }

  salvarCarrinho() { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.itens)); updateCartCount(); }
  salvarComprasFeitas() { localStorage.setItem(this.COMPRAS_KEY, JSON.stringify(this.comprasFeitas)); }

  listarItens() { return this.itens; }

  gerarIdRegistro() { return `carrinho_${Date.now()}_${Math.random().toString(36).slice(2,8)}`; }
  gerarIdCompra() { return `compra_${Date.now()}_${Math.random().toString(36).slice(2,8)}`; }

  adicionar(produto, quantidade = 1) {
    const idx = this.itens.findIndex((i) => i.produto.id === produto.id);
    if (idx >= 0) {
      this.itens[idx].quantidade += quantidade;
      this.atualizarItemNoBanco(this.itens[idx]);
    } else {
      const novo = { id: this.gerarIdRegistro(), produto, quantidade };
      this.itens.push(novo);
      this.adicionarItemNoBanco(novo);
    }
    this.salvarCarrinho();
  }

  remover(produtoId) {
    const item = this.itens.find((i) => i.produto.id === produtoId);
    if (item && item.id) {
      fetch(`${CARRINHO_API}/${item.id}`, { method: 'DELETE' }).catch(()=>{});
    }
    this.itens = this.itens.filter((i) => i.produto.id !== produtoId);
    this.salvarCarrinho();
  }

  limpar() {
    const deletos = this.itens.filter((i) => i.id).map((i) => i.id);
    deletos.forEach((id) => fetch(`${CARRINHO_API}/${id}`, { method: 'DELETE' }).catch(()=>{}));
    this.itens = [];
    this.salvarCarrinho();
  }

  calcularTotal(itens) {
    return itens.reduce((total, item) => total + this.parsePreco(item.produto.preco) * item.quantidade, 0);
  }

  parsePreco(preco) {
    let valor = preco.replace(/[^0-9,\.]/g, '');
    if (valor.includes('.') && !valor.includes(',')) valor = valor.replace(/\./g, '');
    else if (valor.includes(',') && valor.includes('.')) valor = valor.replace(/\./g, '').replace(',', '.');
    else if (valor.includes(',')) valor = valor.replace(',', '.');
    return Number(valor);
  }

  finalizarCompra() {
    const itens = this.itens.slice();
    if (itens.length === 0) return;
    const usuario = this.auth.obterUsuarioLogado();
    if (!usuario) return;
    const compra = { id: this.gerarIdCompra(), itens, data: new Date().toISOString(), total: this.calcularTotal(itens), usuarioId: usuario.id, usuarioEmail: usuario.email, usuarioNome: usuario.nome };
    fetch(COMPRA_FEITA_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(compra) })
      .then((r) => r.ok ? r.json() : null)
      .then((nova) => { if (nova) { this.comprasFeitas.push(nova); this.salvarComprasFeitas(); this.limpar(); } })
      .catch(()=>{});
  }

  atualizarItemNoBanco(item) {
    if (!item.id) { this.adicionarItemNoBanco(item); return; }
    fetch(`${CARRINHO_API}/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) }).catch(()=>{});
  }

  adicionarItemNoBanco(item) {
    fetch(CARRINHO_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) })
      .then((r) => r.ok ? r.json() : item)
      .then((salvo) => {
        this.itens = this.itens.map((i) => (i.produto.id === salvo.produto.id ? salvo : i));
        this.salvarCarrinho();
      }).catch(()=>{});
  }
}

// Instâncias globais
const produtoService = new ProdutoService();
const authService = new AuthService();
const carrinhoService = new CarrinhoService(authService);

// Utils e renderers
function qs(selector, parent = document) { return parent.querySelector(selector); }
function qsa(selector, parent = document) { return Array.from(parent.querySelectorAll(selector)); }

function updateCartCount() {
  const count = carrinhoService.itens.reduce((s,i)=>s+i.quantidade,0);
  const el = document.getElementById('cart-count');
  if (el) el.textContent = String(count);
}

function updateUserInfo() {
  const container = document.getElementById('user-info');
  if (!container) return;
  const u = authService.obterUsuarioLogado();
  container.innerHTML = u ? `${u.nome} (<a href="#" id="logout">Sair</a>)` : `<a href="#" id="login">Entrar</a>`;
  const logout = document.getElementById('logout');
  if (logout) logout.addEventListener('click', (e)=>{ e.preventDefault(); authService.logout(); renderRoute(); });
  const login = document.getElementById('login');
  if (login) login.addEventListener('click', (e)=>{ e.preventDefault(); fakeLogin(); });
}

function fakeLogin() {
  const usuario = { id: 1, nome: 'Usuário Demo', email: 'demo@example.test' };
  authService.login(usuario);
  updateUserInfo();
}

// Routing
function parseHash(hash) {
  if (!hash || hash === '#/' || hash === '' ) return { route: 'home' };
  const h = hash.replace(/^#/, '');
  const parts = h.split('/').filter(Boolean);
  if (parts[0] === 'produto' && parts[1]) return { route: 'produto', slug: parts[1] };
  if (parts[0] === 'carrinho') return { route: 'carrinho' };
  return { route: 'home' };
}

async function renderRoute() {
  const hash = location.hash || '#/home';
  const parsed = parseHash(hash);
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = '';

  if (parsed.route === 'home') {
    const title = document.createElement('h2'); title.textContent = 'Produtos';
    app.appendChild(title);
    const conteudo = document.createElement('div'); conteudo.className = 'conteudo';
    const grid = document.createElement('div'); grid.className = 'produtos-grid';
    conteudo.appendChild(grid);
    app.appendChild(conteudo);
    try {
      const produtos = await produtoService.listar();
      produtos.forEach((p) => {
        const card = document.createElement('div'); card.className = 'produto-card';
        card.innerHTML = `<img src="${p.imagem}" alt="${p.nome}" /><h3>${p.nome}</h3><p class="preco">${p.preco}</p><a class="btn-pequeno" href="#/produto/${p.slug}">Ver</a>`;
        grid.appendChild(card);
      });
    } catch (err) {
      app.appendChild(Object.assign(document.createElement('div'), { textContent: 'Erro ao carregar produtos.' }));
    }
  }

  if (parsed.route === 'produto') {
    const slug = parsed.slug;
    const section = document.createElement('section'); section.className = 'detalhes';
    const voltar = document.createElement('a'); voltar.className = 'voltar'; voltar.href = '#/home'; voltar.textContent = '← Voltar aos produtos';
    section.appendChild(voltar);

    const conteudo = document.createElement('div'); conteudo.className = 'conteudo';
    const loading = document.createElement('div'); loading.className = 'loading'; loading.textContent = 'Carregando produto...';
    conteudo.appendChild(loading);
    section.appendChild(conteudo);
    app.appendChild(section);

    try {
      const produto = await produtoService.listarPorSlug(slug);
      conteudo.innerHTML = '';
      if (!produto) {
        const erro = document.createElement('div'); erro.className = 'erro'; erro.textContent = 'Produto não encontrado.'; conteudo.appendChild(erro); return;
      }

      const card = document.createElement('div'); card.className = 'card-detalhe';
      card.innerHTML = `
        <img src="${produto.imagem}" alt="${produto.nome}" />
        <div class="info">
          <h1>${produto.nome}</h1>
          <p class="preco">${produto.preco}</p>
          <p class="descricao">${produto.descricao || 'Descrição completa do produto com todas as especificações técnicas, material e recomendações.'}</p>
          <div class="especificacoes">
            <h2>Especificações</h2>
            <ul>
              <li><strong>Categoria:</strong> Roupa / Acessório</li>
              <li><strong>Disponibilidade:</strong> Em estoque</li>
              <li><strong>Entrega:</strong> 3-7 dias úteis</li>
            </ul>
          </div>
          <button class="comprar">Comprar agora</button>
        </div>
      `;

      conteudo.appendChild(card);

      const btn = card.querySelector('.comprar');
      btn.addEventListener('click', () => {
        produtoService.removerDoCatalogo(produto.id);
        carrinhoService.adicionar(produto, 1);
        updateCartCount();
        location.hash = '#/carrinho';
      });

    } catch (err) {
      conteudo.innerHTML = '';
      const erro = document.createElement('div'); erro.className = 'erro'; erro.textContent = 'Erro ao carregar produto.'; conteudo.appendChild(erro);
    }
  }

  if (parsed.route === 'carrinho') {
    const section = document.createElement('section'); section.className = 'detalhes';
    const voltar = document.createElement('a'); voltar.className = 'voltar'; voltar.href = '#/home'; voltar.textContent = '← Voltar aos produtos';
    section.appendChild(voltar);
    const conteudo = document.createElement('div'); conteudo.className = 'conteudo';
    section.appendChild(conteudo);
    app.appendChild(section);

    const card = document.createElement('div'); card.className = 'card-detalhe';
    card.style.gridTemplateColumns = '1fr';
    const inner = document.createElement('div'); inner.style.width = '100%';
    const itens = carrinhoService.listarItens();
    if (itens.length === 0) {
      inner.innerHTML = '<p>Seu carrinho está vazio.</p>';
    } else {
      const lista = document.createElement('div');
      itens.forEach((it)=>{
        const el = document.createElement('div'); el.style.display='flex'; el.style.gap='12px'; el.style.alignItems='center'; el.style.marginBottom='12px';
        el.innerHTML = `<img src="${it.produto.imagem}" style="width:80px;height:60px;object-fit:cover;border-radius:6px"/><div><strong>${it.produto.nome}</strong><div>Qtd: ${it.quantidade}</div><div class="preco">${it.produto.preco}</div></div><button class="btn-remove">Remover</button>`;
        const btn = el.querySelector('.btn-remove');
        btn.addEventListener('click', ()=>{ carrinhoService.remover(it.produto.id); renderRoute(); updateCartCount(); });
        lista.appendChild(el);
      });
      const total = document.createElement('div'); total.style.marginTop='12px'; total.innerHTML = `<strong>Total: R$ ${carrinhoService.calcularTotal(itens).toFixed(2)}</strong>`;
      const finalizar = document.createElement('button'); finalizar.className='comprar'; finalizar.textContent='Finalizar Compra'; finalizar.style.marginLeft='8px';
      finalizar.addEventListener('click', ()=>{ carrinhoService.finalizarCompra(); renderRoute(); updateCartCount(); });
      inner.appendChild(lista); inner.appendChild(total); inner.appendChild(finalizar);
    }
    card.appendChild(inner);
    conteudo.appendChild(card);
  }

  updateUserInfo(); updateCartCount();
}

window.addEventListener('hashchange', renderRoute);
window.addEventListener('load', ()=>{ renderRoute(); updateUserInfo(); updateCartCount(); });
