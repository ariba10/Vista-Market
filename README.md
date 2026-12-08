# VISTA Marketplace

Aplicação demonstrativa de marketplace desenvolvida com Angular. Reúne catálogo de produtos, página de detalhes, carrinho de compras, cadastro, login, perfil e telas administrativas.

Projeto de estudo e portfólio. A API usa JSON Server local e os recursos de autenticação e persistência são demonstrativos; não é uma aplicação pronta para produção.

## Funcionalidades

- Navegação pelo catálogo e detalhes dos produtos
- Carrinho e histórico de pedidos demonstrativo
- Cadastro, login e perfil
- Dashboard administrativo e manutenção de produtos e usuários

## Tecnologias

- Angular 22 e TypeScript 6
- RxJS
- JSON Server
- Vitest

## Requisitos

- Node.js 24 LTS
- npm

Confira se Node.js e npm estão disponíveis no terminal:

```bash
node --version
npm --version
```

## Instalação e execução

Instale as dependências na pasta do projeto:

```bash
npm ci
```

Abra dois terminais na pasta do projeto.

**Terminal 1 — API local:**

```bash
npm run start:api
```

A API ficará disponível em `http://localhost:3000`, nos recursos `/produtos` e `/pessoas`.

**Terminal 2 — aplicação Angular:**

```bash
npm start
```

Abra `http://localhost:4200/`.

### Acesso administrativo demonstrativo

- E-mail: `admin@example.test`
- Senha: `demo-only-password`

Credenciais exclusivas para demonstração local. Não use esse padrão em produção.

## Build

```bash
npm run build
```

Os arquivos de produção são gerados em `dist/`.

## Testes

```bash
npm test -- --watch=false
```

O projeto ainda não possui testes unitários. Atualmente, o Vitest falha ao iniciar o worker por uma incompatibilidade ESM no ambiente `jsdom`; as telas principais foram verificadas manualmente no navegador.

## Segurança e limitações

- Os arquivos de dados publicados contêm somente registros sintéticos de demonstração; não adicione dados pessoais ou senhas reais.
- O login demonstrativo no frontend não fornece autenticação segura.
- A API local não deve ser exposta como serviço de produção.
