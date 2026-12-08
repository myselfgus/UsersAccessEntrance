<p align="center">
  <img src="docs/marca/plataforma.svg" alt="Plataforma" width="420">
</p>

<h1 align="center">UAE · Users Access Entrance</h1>

<p align="center">
  <img alt="Em produção" src="https://img.shields.io/badge/status-em%20produ%C3%A7%C3%A3o-3f3f46?style=flat-square">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers%20%C2%B7%20D1-27272a?style=flat-square">
  <img alt="Entrada" src="https://img.shields.io/badge/entrada-c%C3%B3digo%20por%20e--mail%20%C2%B7%20OAuth%20PKCE%20%C2%B7%20OIDC-3f3f46?style=flat-square">
  <img alt="Sessão" src="https://img.shields.io/badge/sess%C3%A3o-conferida%20por%20RPC-27272a?style=flat-square">
</p>

---

O **UAE** é a **porta de entrada** das páginas da plataforma. É ele que mostra a tela de entrar, confere quem é a pessoa e abre a sessão, para a página do paciente ([Usager](https://github.com/myselfgus/StageUsager)), a página do médico ([Praticien](https://github.com/myselfgus/StagePraticien)), o [Ambiance](https://github.com/myselfgus/StageAmbiance) e as páginas de administração.

As páginas não fazem login por conta própria. Cada uma repassa `/entrar` e `/sair` ao UAE por service binding e, a cada pedido, pergunta a ele por RPC de quem é a sessão. O resultado é que existe **um só lugar** onde código de acesso, cookie de sessão, PKCE e conferência de token são implementados, e as páginas não guardam nada disso.

Quatro decisões explicam o desenho:

1. **O UAE não tem senha.** O paciente entra com um código enviado ao e-mail do cadastro. O médico e a administração entram com a conta Cloudflare. Não há senha para vazar nem para esquecer.
2. **O banco só guarda hashes.** O código de acesso e os tokens de sessão ficam guardados como SHA-256. Quem ler o banco não consegue entrar como ninguém.
3. **A sessão é do UAE, não do provedor.** Depois de confirmar a identidade com a Cloudflare, o UAE descarta o token dela e abre a sua própria sessão. Nenhum token de terceiro fica guardado.
4. **Uma entrada não vale na outra.** A sessão do médico não abre o Ambiance, e vice-versa, mesmo sendo a mesma pessoa e o mesmo fluxo.

## Sumário

- [Quem entra e como](#quem-entra-e-como)
- [Arquitetura](#arquitetura)
- [Como uma página usa o UAE](#como-uma-página-usa-o-uae)
- [Entrada do paciente](#entrada-do-paciente)
- [O código de acesso](#o-código-de-acesso)
- [Entrada com a conta Cloudflare](#entrada-com-a-conta-cloudflare)
- [Entrada pelo Access](#entrada-pelo-access)
- [Sessões](#sessões)
- [Modelo de dados](#modelo-de-dados)
- [Rotas e RPC](#rotas-e-rpc)
- [Segurança](#segurança)
- [Telas](#telas)
- [Tecnologia](#tecnologia)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Testes](#testes)
- [Autoria](#autoria)

## Quem entra e como

| Entrada | Como entra | Quem é aceito | Sessão |
|---|---|---|---|
| **Paciente** | e-mail do cadastro e código de seis dígitos enviado por e-mail | quem tem cadastro ativo com aquele e-mail | 30 dias |
| **Médico** | conta Cloudflare, por OAuth com PKCE ou pelo Access (OIDC) | e-mail em lista de permitidos | 12 horas |
| **Ambiance** | conta Cloudflare, por OAuth com PKCE | e-mail em lista de permitidos | 12 horas |
| **Administração** | conta Cloudflare, pelo Access (OIDC) | e-mail em lista de permitidos | 12 horas, válida nos subdomínios |

O endereço do pedido decide qual entrada responde: o Worker compara o nome do host com os hosts configurados para o médico, o Ambiance e a administração, e trata o restante como página do paciente.

## Arquitetura

```mermaid
flowchart LR
    subgraph Paginas["Páginas da plataforma"]
        PAC["Usager<br/>página do paciente"]
        MED["Praticien<br/>página do médico"]
        AMB["Ambiance"]
        ADM["Páginas de administração"]
    end

    subgraph UAE["Worker uae"]
        ROT["fetch<br/>escolhe a entrada pelo host"]
        EP["Entrada do paciente<br/>index.ts"]
        EM["Entrada com conta Cloudflare<br/>medico.ts"]
        EF["Entrada pelo Access<br/>founder.ts"]
        RPC["RPC<br/>sessao, sessaoMedico,<br/>sessaoAmbiance, sessaoFounder"]
        UT["Funções puras<br/>util.ts"]
        CRON["Limpeza diária"]
    end

    D1[("D1 do UAE<br/>acessos, códigos, sessões")]
    CAD[("D1 do cadastro<br/>só leitura")]
    MAIL["Email Service"]
    CF["Cloudflare<br/>OAuth e Access"]
    RL["Rate Limiting"]
    SS["Secrets Store"]

    PAC & MED & AMB & ADM -->|"/entrar e /sair, por binding"| ROT
    PAC & MED & AMB & ADM -.->|"de quem é esta sessão?"| RPC
    ROT --> EP & EM & EF
    EP & EM & EF --> UT
    EP & EM & EF & RPC & CRON --> D1
    EP -.-> CAD
    EP --> MAIL
    EM & EF --> CF
    EF --> SS
    ROT --> RL
```

O único endereço público próprio do UAE é o da administração. Para as outras entradas ele não tem endereço: recebe os pedidos repassados pela página, **no endereço da própria página**, e por isso os cookies de sessão pertencem ao domínio de cada página.

## Como uma página usa o UAE

```mermaid
sequenceDiagram
    autonumber
    actor P as Pessoa
    participant G as Página (Usager, Praticien, Ambiance)
    participant U as UAE

    P->>G: abre a página
    G->>U: sessao(cabeçalho Cookie), por RPC
    U-->>G: null
    G-->>P: redireciona para /entrar
    P->>G: GET /entrar
    G->>U: repassa o pedido por service binding
    U-->>P: tela de entrada
    Note over P,U: a pessoa entra, por código ou pela conta Cloudflare
    U-->>P: cookie de sessão e volta para a página
    P->>G: abre a página
    G->>U: sessao(cabeçalho Cookie), por RPC
    U-->>G: quem é a pessoa
    G-->>P: conteúdo
```

A página entrega ao UAE o cabeçalho `Cookie` inteiro e recebe de volta a identidade ou `null`. Ela nunca interpreta o cookie. Trocar o formato do token, o tempo de sessão ou o mecanismo de entrada não exige mudança em nenhuma página.

## Entrada do paciente

```mermaid
sequenceDiagram
    autonumber
    actor P as Paciente
    participant U as UAE
    participant C as Cadastro (só leitura)
    participant D as D1 do UAE
    participant M as Email Service

    P->>U: POST /entrar com o e-mail
    U->>U: limite por endereço de rede e por e-mail
    U->>C: há cadastro com este e-mail?
    C-->>U: zero, um ou mais cadastros
    opt há cadastro ativo
        U->>D: invalida o código anterior e grava o hash do novo
        U->>M: envia o código de 6 dígitos
    end
    U-->>P: vai para /entrar/codigo, com ou sem cadastro
    P->>U: POST /entrar/codigo
    U->>D: confere o hash, a validade e as tentativas
    alt um cadastro
        U->>D: abre a sessão
        U-->>P: cookie de sessão e volta para a página
    else mais de um cadastro com o mesmo e-mail
        U-->>P: tela para escolher por qual entrar
        P->>U: escolhe
        U->>D: abre a sessão
        U-->>P: cookie de sessão e volta para a página
    end
```

- **A resposta é a mesma com e sem cadastro.** Depois de informar o e-mail, a pessoa sempre vai para a tela do código. A página não revela quem é paciente do consultório.
- **O cadastro é a fonte.** O e-mail de cada pessoa vem do cadastro do Usager, lido direto do banco dele, só com consulta. A tabela `acessos` do UAE é uma cópia mínima (identificador, nome e e-mail), atualizada a cada entrada, com um campo a mais: `ativo`.
- **Bloqueio de entrada.** Desativar um acesso impede a entrada e encerra na hora as sessões abertas daquela pessoa.
- **Vários cadastros no mesmo e-mail.** Uma mãe que usa o próprio e-mail para os cadastros dos filhos, por exemplo, confirma o código uma vez e escolhe por qual cadastro entrar. A escolha é protegida por um token próprio, válido por 10 minutos.
- **E-mail mascarado.** Na tela do código, o e-mail aparece parcialmente oculto.

## O código de acesso

```mermaid
stateDiagram-v2
    [*] --> Valido: gerado e enviado
    Valido --> Valido: tentativa errada (até 5)
    Valido --> Usado: código certo
    Valido --> Usado: 5ª tentativa errada
    Valido --> Usado: um código novo foi pedido
    Valido --> Usado: o e-mail não pôde ser enviado
    Valido --> Vencido: 10 minutos
    Usado --> [*]
    Vencido --> [*]
```

| Regra | Valor |
|---|---|
| Formato | 6 dígitos |
| Validade | 10 minutos |
| Tentativas por código | 5 |
| Códigos por e-mail | 5 por hora |
| Pedidos por endereço de rede | 10 por minuto |

Detalhes de implementação que importam:

- **Geração sem viés.** O código vem de bytes aleatórios do Web Crypto, descartando os valores que fariam alguns números aparecerem mais que outros na redução para seis dígitos.
- **Hash amarrado ao contexto.** O que se guarda é o hash de identificador do registro, e-mail e código juntos. Um mesmo código, para outro e-mail ou em outro pedido, gera outro hash.
- **Comparação em tempo constante**, para que o tempo de resposta não revele quantos caracteres estavam certos.
- **Só o último vale.** Pedir um código novo invalida o anterior.
- **Entrada tolerante.** O código digitado como `123 456` ou `123-456` é aceito.

## Entrada com a conta Cloudflare

O médico e o Ambiance entram com a conta Cloudflare, por Authorization Code com PKCE, usando um cliente OAuth privado da conta. A lógica é uma só: cada entrada é uma configuração (cookies, tela, cliente, lista de e-mails, destino).

```mermaid
sequenceDiagram
    autonumber
    actor M as Médico
    participant U as UAE
    participant D as D1 do UAE
    participant C as Cloudflare

    M->>U: POST /entrar/cloudflare
    U->>D: guarda o hash do state e o verificador PKCE (10 min)
    U-->>M: cookie de state e redireciona para a autorização
    M->>C: autoriza, com escopo só de leitura dos dados da conta
    C-->>M: redireciona de volta com code e state
    M->>U: GET /entrar/cloudflare/retorno
    U->>U: o state da URL é igual ao do cookie?
    U->>D: busca e apaga o state (uso único)
    U->>C: troca o code pelo token, com o verificador PKCE
    C-->>U: token de acesso
    U->>C: lê o e-mail da conta
    C-->>U: e-mail e identificador
    U-)C: revoga o token
    U->>U: o e-mail está na lista desta entrada?
    U->>D: abre a sessão (12 horas, só o hash do token)
    U-->>M: cookie de sessão e volta para a página
```

- **Três barreiras.** O cliente OAuth é privado, então só membros da conta conseguem autorizar. O escopo pedido só permite ler os dados do usuário. E o e-mail ainda precisa estar na lista de permitidos daquela entrada.
- **State de uso único.** O state fica no cookie e, como hash, no banco. É apagado na primeira conferência, e a página de origem (`medico` ou `ambiance`) faz parte da busca: um state iniciado em uma entrada não serve no retorno da outra.
- **O token não fica.** Ele é usado para uma leitura e revogado em seguida. A leitura acontece antes da revogação porque, em paralelo, a revogação às vezes chegava primeiro e a leitura falhava.
- **A lista é conferida de novo a cada uso.** Tirar um e-mail da lista de permitidos invalida as sessões abertas daquele e-mail, sem precisar encerrá-las uma a uma.

## Entrada pelo Access

A administração, e também o médico como alternativa, entram por um aplicativo do Cloudflare Access configurado como provedor OIDC. Aqui o Access faz o login e aplica a política do aplicativo, e o UAE confere o resultado.

```mermaid
flowchart TD
    R["Retorno com code e state"] --> S{"O state da URL é igual ao do cookie<br/>e existe no banco, sem vencer?"}
    S -- não --> X["Recusa"]
    S -- sim --> T["Troca o code pelo id_token<br/>segredo do aplicativo no Secrets Store"]
    T --> A{"Assinatura RS256 confere<br/>com as chaves públicas do emissor?"}
    A -- não --> X
    A -- sim --> C{"Emissor, audiência,<br/>validade e nonce conferem?"}
    C -- não --> X
    C -- sim --> E{"O e-mail está na<br/>lista de permitidos?"}
    E -- não --> X
    E -- sim --> OK["Abre a sessão do UAE"]
```

- **O `id_token` é conferido por inteiro:** assinatura contra as chaves públicas (JWKS) do emissor, guardadas em memória por 10 minutos, e depois emissor, audiência, validade e `nonce`.
- **Sessão válida nos subdomínios.** O cookie da administração é emitido para o domínio, e vale nele e em seus subdomínios. Uma página em um subdomínio pode mandar o botão de entrar e o de sair para o UAE, e essas são as únicas duas ações aceitas de outra origem, só por `https` e só do próprio domínio.
- **Volta segura.** O endereço para onde voltar depois de entrar só é aceito se for `https`, sem porta nem credenciais, no domínio ou em um subdomínio dele. Isso fecha o redirecionamento aberto.
- **Não fecha nada sozinho.** Essa sessão não obriga nenhum Worker a exigir login. Quem quiser exigir pergunta ao UAE por `sessaoFounder`.

## Sessões

```mermaid
stateDiagram-v2
    [*] --> Aberta: entrada confirmada
    Aberta --> Aberta: conferida por RPC
    Aberta --> Encerrada: a pessoa saiu
    Aberta --> Encerrada: o acesso foi bloqueado
    Aberta --> Vencida: fim do prazo
    Aberta --> SemEfeito: o e-mail saiu da lista de permitidos
    Encerrada --> [*]: limpeza diária
    Vencida --> [*]: limpeza diária
```

- **O token é aleatório, de 32 bytes**, e só o seu hash vai para o banco, junto com a criação, a validade, o endereço de rede e o agente do navegador.
- **A conferência é uma consulta ao banco por hash.** Não há JWT de sessão nem estado no cookie além do token.
- **`visto_em` com economia.** A última vez em que a sessão foi vista é atualizada no máximo a cada cinco minutos, em segundo plano, para que a conferência de cada pedido não vire uma escrita.
- **Sair encerra no servidor.** O cookie é apagado e a sessão é marcada como encerrada.
- **Limpeza diária.** Um cron apaga códigos com mais de um dia, escolhas e pedidos de entrada vencidos, e sessões vencidas ou encerradas.

## Modelo de dados

```mermaid
erDiagram
    ACESSOS ||--o{ SESSOES : "abre"
    ACESSOS {
        text id PK "o mesmo id do cadastro"
        text slug
        text nome
        text email
        integer ativo
        text ultimo_acesso
    }
    CODIGOS {
        text id PK
        text email
        text hash
        integer expira_em
        integer tentativas
        integer usado
    }
    SESSOES {
        text hash PK
        text acesso_id FK
        integer expira_em
        integer visto_em
        integer encerrada
    }
    ESCOLHAS {
        text hash PK
        text email
        integer expira_em
    }
    MEDICO_ESTADOS {
        text hash PK
        text verificador
        text pagina
        integer expira_em
    }
    MEDICO_SESSOES {
        text hash PK
        text email
        text cf_user_id
        text pagina
        integer expira_em
        integer encerrada
    }
    FOUNDER_ESTADOS {
        text hash PK
        text nonce
        text voltar
        integer expira_em
    }
    FOUNDER_SESSOES {
        text hash PK
        text email
        text sub
        integer expira_em
        integer encerrada
    }
```

As tabelas `medico_estados` e `medico_sessoes` servem ao médico e ao Ambiance, separados pela coluna `pagina`. Em todas as tabelas de sessão e de estado, a chave primária é o hash do token.

## Rotas e RPC

### Rotas

| Entrada | Rota | O que faz |
|---|---|---|
| Paciente | `GET /entrar` · `POST /entrar` | tela do e-mail e pedido do código |
| Paciente | `GET /entrar/codigo` · `POST /entrar/codigo` | tela e conferência do código |
| Paciente | `GET /entrar/escolher` · `POST /entrar/escolher` | escolha entre cadastros do mesmo e-mail |
| Médico e Ambiance | `GET /entrar` | tela com o botão de entrar |
| Médico e Ambiance | `POST /entrar/cloudflare` · `GET /entrar/cloudflare/retorno` | OAuth com PKCE |
| Médico | `POST /entrar/access` · `GET /entrar/access/retorno` | entrada pelo Access |
| Administração | `GET /` · `GET /entrar` · `POST /entrar/access` · `GET /entrar/retorno` | entrada pelo Access |
| Todas | `POST /sair` | encerra a sessão |

### RPC

O Worker exporta um `WorkerEntrypoint`. As páginas o alcançam por service binding.

| Método | Devolve |
|---|---|
| `sessao(cookie)` | identificador, slug, nome e e-mail do paciente, ou `null` |
| `sessaoMedico(cookie)` | e-mail do médico, ou `null` |
| `sessaoAmbiance(cookie)` | e-mail de quem entrou no Ambiance, ou `null` |
| `sessaoFounder(cookie)` | e-mail da administração, ou `null` |
| `sincronizar()` | cria ou atualiza o acesso de todo cadastro com e-mail |
| `listar()` | todos os acessos, com a data do último uso |
| `definirAtivo(id, ativo)` | libera ou bloqueia a entrada de uma pessoa |

## Segurança

- **Só hashes no banco:** do código de acesso, dos tokens de sessão, dos tokens de escolha e dos valores de state.
- **Cookies** `HttpOnly`, `Secure` e `SameSite`, com os cookies de etapa restritos ao caminho `/entrar`.
- **Pedidos de escrita só da própria origem.** Um `POST` com `Origin` diferente do endereço da página é recusado, com a única exceção descrita na entrada pelo Access.
- **Sem enumeração de e-mails:** mesma resposta com e sem cadastro.
- **Limite em duas camadas:** por endereço de rede, com o Rate Limiting, e por e-mail, no banco.
- **PKCE, state de uso único e `nonce`** nos fluxos com a Cloudflare.
- **`id_token` conferido** por assinatura, emissor, audiência, validade e `nonce`.
- **Token de terceiro revogado** logo depois de ler o e-mail.
- **Lista de permitidos conferida a cada uso** da sessão do médico, do Ambiance e da administração.
- **Redirecionamento de volta validado** contra o domínio.
- **Cadastro só lido**, nunca escrito.
- **Segredos** no Secrets Store e nos segredos do Worker. Nenhum no código.
- **Telas sem cache** (`no-store`) e com o conteúdo vindo do usuário sempre escapado.
- **Registro sem dado pessoal:** os eventos de entrada registram que aconteceram, não o e-mail.

## Telas

As telas são HTML gerado no próprio Worker, sem framework e sem JavaScript obrigatório: os formulários funcionam por envio comum. Elas seguem o design system **Filete**, com a cor de cada produto: índigo para o paciente, verde para o médico e rubi para o Ambiance. A animação de abertura não toca para quem pede redução de movimento no sistema.

## Tecnologia

| Camada | Uso |
|---|---|
| Cloudflare Workers com `WorkerEntrypoint` | telas de entrada e conferência de sessão por RPC |
| D1 | acessos, códigos, sessões e estados dos fluxos |
| D1 do cadastro, só leitura | e-mail de cada paciente |
| Email Service | envio do código |
| Rate Limiting | limite de pedidos por endereço de rede |
| Secrets Store | segredos dos aplicativos OIDC |
| Web Crypto | códigos, tokens, hashes, PKCE e conferência de assinatura |
| Cron Triggers | limpeza diária |

O Worker não tem dependência de biblioteca em tempo de execução: OAuth, PKCE, leitura e conferência de JWT e cookies são escritos sobre as APIs da plataforma.

## Estrutura do repositório

```
src/
  index.ts       entrada do Worker, entrada do paciente, RPC e limpeza diária
  medico.ts      entrada com a conta Cloudflare (médico e Ambiance) e pelo Access (médico)
  founder.ts     entrada da administração pelo Access
  paginas.ts     telas
  util.ts        funções puras: código, tokens, hashes, cookies, PKCE e JWT
migrations/      esquema do D1
test/            testes
```

## Testes

`npm test` roda os testes com o executor nativo do Node. As funções de `util.ts` usam só Web Crypto e `TextEncoder`, então rodam iguais no Worker e nos testes, sem simulação. Estão cobertos o formato do código, o hash amarrado a identificador e e-mail, a comparação, a normalização de e-mail, os cookies, o desafio PKCE (com o exemplo da RFC 7636), a conferência de assinatura e das declarações do `id_token`, a validação do endereço de volta e, ponta a ponta com banco simulado, a entrada do Ambiance: o redirecionamento com PKCE, o retorno, a recusa de conta fora da lista e a separação entre a sessão do médico e a do Ambiance.

## Autoria

Criado e mantido por **Gustavo Mendes e Silva** (IREAJE). Contato: doctor@drgustavomendes.com.
