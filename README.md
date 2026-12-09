# ConectaVizinho

O ConectaVizinho é um projeto acadêmico do Programa Transforma Futuros, da RECODE. Moradores que precisam receber uma encomenda nem sempre podem estar em casa no horário da entrega. A plataforma permite que um morador adulto (18+) solicite ajuda a um vizinho disponível, com 60 anos ou mais, do mesmo condomínio. Os participantes acompanham o pedido desde o aceite até a retirada.

O impacto esperado é facilitar o recebimento de encomendas e ampliar a participação de pessoas 60+ nas redes de apoio entre vizinhos.

- **ODS 10 — Redução das desigualdades (principal).** O papel de recebedor incentiva a participação social de pessoas 60+ na comunidade, em sintonia com a meta 10.2 de inclusão. [ODS 10 na ONU](https://sdgs.un.org/goals/goal10)
- **ODS 8 — Trabalho decente e crescimento econômico (complementar).** A cooperação voluntária facilita a rotina de compras e entregas dos moradores. O MVP funciona sem remuneração ou vínculo de trabalho. [ODS 8 na ONU](https://sdgs.un.org/goals/goal8)

## Tecnologias e pré-requisitos

Este guia é para execução local em Windows com PowerShell, a partir da raiz do repositório.

| Requisito | Recomendação para a avaliação | Configuração testada |
| --- | --- | --- |
| Java | JDK **21**. A compilação tem Java 21 como alvo. Aponte `JAVA_HOME` para o diretório do JDK e inclua seu `bin` no `PATH`. | Temurin **21.0.13.1** |
| Spring Boot e Maven | Use o Maven Wrapper em `backend/mvnw.cmd`. | Spring Boot **3.5.16** e Maven **3.10.1** |
| Node.js e npm | Use **Node.js 26.13.1** para reproduzir o teste, com o npm incluído. | Node.js **26.13.1** e npm **11.20.0** |
| React e Vite | Instale com `npm ci` para usar as versões do [package-lock.json](frontend/package-lock.json). | React **19.3.1** e Vite **8.3.8** |
| MySQL | Use **MySQL Community Server 8.4 LTS** e inclua o diretório `bin` do cliente no `PATH`. | MySQL **8.4.13** |

Os números exatos de Node.js e MySQL na tabela identificam o ambiente testado. Os mínimos dessas ferramentas para a instalação completa não foram validados.

```powershell
java -version
node --version
npm.cmd --version
mysql.exe --version
```

Mantenha acesso à internet na primeira instalação das dependências Maven e npm. Para seguir os endereços deste guia, deixe o MySQL em execução em `127.0.0.1:3306` e a porta `8080` livre para o backend.

## Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| [frontend/src/](frontend/src/) | Aplicação React. `components/` reúne telas e formulários, `services/` integra com a API e as pastas de domínio contêm validações e regras da interface. |
| [frontend/test/](frontend/test/) | Testes da landing page, da autenticação e dos CRUDs no frontend. |
| [backend/src/main/java/](backend/src/main/java/) | API Java. Controllers expõem as rotas, `service/` concentra regras de negócio, `repository/` e `model/` tratam a persistência e `dto/` define os contratos. `security/` cuida da autenticação e `provisionamento/` cria o primeiro administrador. |
| [backend/src/main/resources/](backend/src/main/resources/) | Configuração do Spring Boot e da conexão com o banco. |
| [backend/src/test/](backend/src/test/) | Testes Java de integração, segurança, regras de negócio e provisionamento. |
| [database/](database/) e [MYSQL.sql](MYSQL.sql) | Scripts de criação das tabelas e da conta técnica do MySQL. |

## 1. Preparar o MySQL

Para a avaliação, use uma instância local de teste e um schema novo. Abra o cliente MySQL a partir da **raiz da pasta extraída**, com a conta administrativa configurada durante a instalação do MySQL. Ela precisa poder criar o schema, as tabelas e a conta técnica e conceder permissões. Neste exemplo, a conta é `root`. A opção `--password` abre o prompt de senha.

```powershell
mysql.exe --host=127.0.0.1 --port=3306 --user=root --password
```

No prompt `mysql>`, execute os comandos na ordem abaixo. Confira a saída de cada etapa antes de avançar. Se o schema ou a conta já existir, confira o que foi instalado antes de reexecutar os scripts. Eles são destinados à instalação inicial.

```sql
CREATE DATABASE conectavizinho CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
source database/01_schema_core.sql
source database/02_schema_solicitacoes.sql
source MYSQL.sql
GRANT SELECT, INSERT, UPDATE, DELETE ON conectavizinho.* TO 'conectavizinho_app'@'127.0.0.1';
SHOW TABLES FROM conectavizinho;
SHOW GRANTS FOR 'conectavizinho_app'@'127.0.0.1';
exit
```

O [primeiro script](database/01_schema_core.sql) cria `condominios` e `usuarios`. O [segundo](database/02_schema_solicitacoes.sql) cria `solicitacoes`, que referencia `usuarios`. Confira esses três nomes na saída de `SHOW TABLES`.

O [MYSQL.sql](MYSQL.sql) cria a conta técnica e exibe a senha gerada na saída do cliente. Guarde essa senha para o próximo passo e mantenha a saída privada. O `GRANT` permite à aplicação consultar, inserir, atualizar e excluir registros apenas no schema `conectavizinho`. O Spring Boot trabalha com as tabelas já criadas.

## 2. Configurar o backend e provisionar o administrador

No PowerShell que vai executar o backend, defina as variáveis da sessão. A senha em `DB_PASSWORD` é a da conta técnica MySQL. A senha do administrador da plataforma será definida separadamente no provisionamento.

```powershell
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/conectavizinho'
$env:DB_USERNAME = 'conectavizinho_app'
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Senha da conta técnica do MySQL' -AsSecureString)).Password
```

O backend lê essas variáveis em [application.properties](backend/src/main/resources/application.properties). A URL mostrada já é o padrão. Adapte host ou porta se a instalação local for diferente e preserve o schema `conectavizinho` usado pelos scripts. O prompt oculta a digitação e mantém o valor fora do histórico do PowerShell. As variáveis valem para a sessão atual e os processos iniciados nela. Mantenha as credenciais do banco no backend e use somente valores públicos em variáveis `VITE_*`.

A partir da raiz, no mesmo PowerShell, gere o JAR. Prossiga após o Maven exibir `BUILD SUCCESS`.

```powershell
Set-Location .\backend
.\mvnw.cmd -B -ntp verify
```

Para a primeira conta, ainda em `backend/`, execute o comando em um terminal interativo.

```powershell
java -jar .\target\backend-0.0.1-SNAPSHOT.jar --provisionar-admin
```

Para a avaliação, informe o nome `Administrador de Teste` e o e-mail `admin@example.test`. Gere uma senha exclusiva para essa conta com o gerador de um gerenciador de senhas. Uma senha aleatória de 16 caracteres ASCII atende ao mínimo de 12 caracteres e ao limite de 72 bytes em UTF-8. Digite a senha e repita para confirmar. O comando exibe `Administrador criado` e o ID após gravar a conta no MySQL. Ele recusa a criação se já houver um administrador, mesmo inativo, ou se o e-mail estiver em uso.

## 3. Iniciar backend e frontend

No terminal com as variáveis do banco configuradas, em `backend/`, inicie a API.

```powershell
java -jar .\target\backend-0.0.1-SNAPSHOT.jar
```

Com a API em execução, abra outro PowerShell na raiz do repositório e inicie o frontend.

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Acesse [http://localhost:5173](http://localhost:5173). Se a porta estiver ocupada, use o endereço exibido pelo Vite. O [proxy de desenvolvimento](frontend/vite.config.js) encaminha as chamadas relativas de `/api` para `http://localhost:8080`. Veja também o [README do frontend](frontend/README.md).

## 4. Verificar o funcionamento

Em outro PowerShell, confira a API e a conexão com o banco.

```powershell
Invoke-RestMethod -Uri 'http://localhost:8080/api/health'
Invoke-RestMethod -Uri 'http://localhost:8080/api/db-health'
```

- `GET /api/health` deve retornar HTTP 200 e `{"status":"ok","app":"ConectaVizinho"}`. A resposta confirma que a API está em execução.
- `GET /api/db-health` deve retornar HTTP 200 e `{"status":"ok"}` quando o backend consegue executar `SELECT 1`. Se retornar HTTP 503, confira o serviço MySQL, a URL e as credenciais na sessão do backend. Para verificar as tabelas e permissões, use os comandos `SHOW` da preparação do banco.
- Na página inicial, abra **Diagnóstico de conexão** para verificar os mesmos endpoints pelo proxy do Vite. Em seguida, volte à página inicial e entre com a conta administrativa. A área autenticada deve oferecer **Gerenciar condomínios** e **Gerenciar usuários**.

### Criar dados fictícios e testar no navegador

1. Abra a página inicial, confira **Como funciona** e **Propósito** e selecione **Entrar**. Use a conta administrativa que você provisionou.
2. Em **Gerenciar condomínios**, cadastre `Residencial de Teste` com CEP `00000000`, logradouro `Rua de Teste`, número `100`, bairro `Bairro de Teste`, cidade `São Paulo` e UF `SP`. Abra o registro pela lista e verifique os detalhes.
3. Em **Gerenciar usuários**, cadastre os dois moradores abaixo no mesmo condomínio e confirme que ambos aparecem na lista. Celular, bloco e apartamento podem ficar em branco. Gere uma senha exclusiva de teste para cada morador. Use, por exemplo, 16 caracteres ASCII aleatórios, dentro do limite de 72 bytes em UTF-8 e acima do mínimo de 8 caracteres. Guarde as senhas localmente. Mantenha-as fora de arquivos do projeto, capturas e commits.

   | Nome | E-mail | Perfil | Nascimento | Ativo | Disponível | Sugestão de horários |
   | --- | --- | --- | --- | --- | --- | --- |
   | Solicitante de Teste | `solicitante@example.test` | Solicitante | 10/02/1990 (18+) | Sim | Não se aplica | Em branco |
   | Recebedora de Teste | `recebedora@example.test` | Recebedor | 20/03/1950 (60+) | Sim | Sim | Segunda a sexta, 15h às 19h |

4. Saia e entre como solicitante. Use **Nova solicitação**, escolha a recebedora cadastrada e informe uma descrição fictícia. Confira **Meus pedidos**, os detalhes e **Histórico**. Para testar edição e exclusão, use um pedido pendente separado.
5. Saia e entre como recebedor. Confira **Minha disponibilidade para recebimentos** na **Visão geral**, incluindo o horário cadastrado. Abra **Solicitações recebidas**, aceite o pedido e confirme o recebimento. Confira também **Minhas entregas** e **Histórico**.
6. Volte à conta solicitante e confirme a retirada. O pedido deve aparecer como **Concluída** no histórico. Durante o roteiro, confira se as páginas carregam e se as operações terminam sem erros bloqueadores. Para completar as exclusões de administração, crie um morador e um condomínio auxiliares sem solicitações. Exclua primeiro o morador e depois o condomínio.

Na **Visão geral** do recebedor, confira o card **Minha disponibilidade para recebimentos**. A rota `GET /api/recebedor/disponibilidade` usa a sessão do perfil `RECEBEDOR` e retorna somente `disponivel` e `sugestaoHorarios` do próprio recebedor. O card é somente leitura. Cadastre ou ajuste esses dados em **Gerenciar usuários**, com a conta administrativa.

## 5. Executar os testes automatizados

Para rodar a suíte Java e gerar o JAR, execute na pasta `backend/`.

```powershell
.\mvnw.cmd -B -ntp verify
```

As integrações dos CRUDs usam H2 em memória. O teste opcional de conectividade MySQL fica desabilitado por padrão. Com as variáveis apontando para a instância local configurada, execute apenas esse teste em `backend/`.

```powershell
.\mvnw.cmd -B -ntp '-Dtest=MySqlConnectivityTest' '-Dmysql.integration=true' test
```

O teste consulta o nome do schema ativo e chama `/api/db-health`. Para verificar também as gravações no MySQL, siga o roteiro de avaliação com dados fictícios.

No frontend, após instalar as dependências, execute em `frontend/`.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

Os testes do frontend usam respostas simuladas da API. O lint analisa o código e o build gera `frontend/dist/`.

## CRUDs e regras do MVP

| CRUD | Operações pela interface | Principais restrições |
| --- | --- | --- |
| Condomínios | O administrador cadastra, lista, consulta, edita e exclui em **Gerenciar condomínios**. API em `/api/admin/condominios`. | A exclusão exige que o condomínio esteja sem usuários vinculados, inclusive inativos. |
| Usuários | O administrador cadastra, lista, consulta, edita e exclui moradores em **Gerenciar usuários**. API em `/api/admin/usuarios`. | O morador precisa de condomínio. A idade mínima é 18 anos para solicitante e 60 para recebedor. Contas com solicitações vinculadas, inclusive no histórico, podem ser desativadas pela edição e têm a exclusão bloqueada. Solicitações abertas também bloqueiam a troca de perfil ou condomínio. A conta administrativa é protegida. |
| Solicitações | O solicitante cria e, nos detalhes, edita ou exclui pedidos próprios pendentes. Solicitante e recebedor listam e consultam os pedidos de que participam. API em `/api/solicitacoes`. | Novos pedidos exigem um recebedor ativo e disponível do mesmo condomínio. O recebedor aceita ou recusa o pedido e, após o aceite, confirma o recebimento. O solicitante confirma a retirada. |

## Limitações e funcionalidades futuras

O cadastro de moradores é administrativo, assim como o ajuste da disponibilidade do recebedor. O MVP atende moradores do mesmo condomínio, com acompanhamento do status na própria plataforma. Autocadastro, notificações externas, chat e gestão da disponibilidade pelo próprio recebedor são possibilidades para versões futuras.

## Solução de problemas

| Sintoma | O que verificar |
| --- | --- |
| `java` ou `mysql.exe` não é reconhecido | Instale o pré-requisito indicado, ajuste o `PATH` e reabra o PowerShell. Para o Maven Wrapper, confira também se `JAVA_HOME` aponta para a raiz do JDK. |
| MySQL retorna `Access denied` ou `Host ... is not allowed to connect` | Para preparar o schema, use a conta administrativa e o transporte local configurados na sua instalação. Uma conta como `root@localhost` pode não aceitar o acesso por TCP em `127.0.0.1`. Para o backend, use a conta técnica e verifique seus privilégios com `SHOW GRANTS`. |
| `source` não encontra o arquivo ou uma tabela está ausente | Abra o cliente `mysql.exe` na raiz da pasta extraída. Use `source` no prompt `mysql>` e confirme a ordem dos scripts e as três tabelas com `SHOW TABLES FROM conectavizinho;`. |
| `/api/db-health` responde HTTP 503 | Confira se o MySQL está ativo e se `DB_URL`, `DB_USERNAME` e `DB_PASSWORD` foram definidos na sessão que iniciou o Java. Se o MySQL estiver em outra porta, ajuste `DB_URL`. |
| Porta 8080 ou 5173 ocupada | Para 8080, use um ambiente com essa porta livre. Se usar `--server.port` no Java, ajuste também o destino de `/api` em `frontend/vite.config.js` e o endereço do diagnóstico direto da API. Para 5173, use a URL que o Vite imprimir. |
| Provisionamento informa que o console está indisponível | Abra um PowerShell interativo no Windows Terminal. Defina as variáveis nesse terminal e rode `java -jar` diretamente, sem redirecionar a entrada. |
| `npm ci` ou o Maven não consegue baixar dependências | Confira a conexão e o acesso ao registro npm e ao Maven Central. Reexecute o comando depois que o acesso for restabelecido. |

## Notas para produção

Os comandos deste guia servem à execução local de desenvolvimento. Em uma implantação pública:

- Sirva o conteúdo de `frontend/dist/` por HTTPS e configure um proxy reverso para encaminhar `/api` ao Spring Boot na mesma origem do frontend. Preserve o caminho `/api`, os cookies de sessão e a proteção CSRF.
- Use `SESSION_COOKIE_SECURE=true` no backend quando a interface estiver em HTTPS. A configuração local usa HTTP, com `HttpOnly` e `SameSite=Lax`.
- Forneça `DB_URL`, `DB_USERNAME` e `DB_PASSWORD` ao processo Java por configuração protegida. Use uma conta técnica com privilégios limitados ao schema e restrinja o acesso de rede ao MySQL. Mantenha senhas fora do Git, do frontend e dos logs.
