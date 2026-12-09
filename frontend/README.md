# Frontend do ConectaVizinho

Aplicação em React e Vite para administrar condomínios e moradores e acompanhar solicitações de recebimento de encomendas. A interface mostra as operações disponíveis para os perfis administrador, solicitante e recebedor.

## Iniciar em desenvolvimento

Siga as versões recomendadas no [guia de instalação do projeto](../README.md). O guia explica como preparar o MySQL, provisionar a conta administrativa e iniciar a API na porta `8080`.

Abra o PowerShell na raiz do repositório e execute os comandos abaixo.

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Acesse [http://localhost:5173](http://localhost:5173) ou o endereço exibido no terminal. O [Vite](vite.config.js) encaminha `/api` para `http://localhost:8080`. O navegador usa a API para ler e gravar dados, com sessão e proteção CSRF nas operações de escrita. As credenciais do MySQL são configuradas no backend.

Na página inicial, **Diagnóstico de conexão** mostra o estado da API e do banco. Use **Entrar** com o e-mail e a senha fornecidos pela administração.

## Organização

- [src/components/](src/components/) contém a página inicial, o login, as áreas por perfil e os formulários.
- [src/services/](src/services/) concentra as chamadas à API e o tratamento da sessão e do CSRF.
- [src/condominios/](src/condominios/), [src/usuarios/](src/usuarios/) e [src/solicitacoes/](src/solicitacoes/) reúnem regras e validações da interface.
- [test/](test/) reúne os testes da página inicial, da autenticação e dos CRUDs.

## Testes e build

Após instalar as dependências, execute em `frontend/`.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

Os testes usam respostas simuladas da API e podem rodar com backend e MySQL desligados. O build gera os arquivos estáticos em `dist/`. Em produção, sirva esses arquivos por HTTPS e encaminhe `/api` ao backend na mesma origem. Veja as [notas para produção](../README.md#notas-para-produção).
