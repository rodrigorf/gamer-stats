# Gamer Stats

Veja seus jogos e troféus da PSN no navegador, com progresso, busca e a lista do que ainda falta em cada jogo.

Há duas formas de usar:

- **Extensão do navegador:** usa a sessão da PSN que já está aberta e carrega tudo sozinha.
- **Página local:** funciona sem instalar a extensão, mas você cola um código da sua sessão.

| Lista de jogos | Troféus do jogo |
| --- | --- |
| <img src="docs/lista.png" width="360" alt="Lista de jogos com progresso e troféus por tipo"> | <img src="docs/trofeus.png" width="360" alt="Troféus que faltam em um jogo"> |

<sub>Imagens com dados fictícios.</sub>

> **Testado apenas no Firefox.**

## Login e privacidade

**O Gamer Stats não pede seu e-mail nem sua senha.** O login é feito por você, no site oficial da PlayStation.

O projeto usa apenas o **NPSSO**, um código que a Sony gera para a sessão em que você já está logado:

- Ele só é enviado ao servidor que roda no seu computador, e de lá para a Sony, para consultar seus troféus.
- Ele fica só na memória. Não é salvo em disco nem aparece nos logs.
- A extensão guarda no navegador apenas a última lista de jogos, para abrir mais rápido.

**Não compartilhe seu NPSSO.** Ele dá acesso à sua conta, como uma senha.

## Instalação

Você precisa do [Node.js](https://nodejs.org/) 20 ou mais recente e de uma conta PSN.

```bash
git clone https://github.com/rodrigorf/gamer-stats.git
cd gamer-stats
npm install
npm run trophies
```

Quando aparecer `Trophy page: http://127.0.0.1:3001/`, o servidor está pronto. Deixe o terminal aberto: tanto a extensão quanto a página dependem dele.

## Usar com a extensão (Firefox)

1. Entre na sua conta em [playstation.com](https://www.playstation.com/).
2. Abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária…** e selecione o arquivo `extension/manifest.json`.
4. Clique no ícone de extensões (quebra-cabeça) e abra o **Gamer Stats**.

Seus jogos carregam automaticamente. Clique em um deles para ver os troféus.

A instalação é temporária: ao fechar o Firefox, repita os passos 2 e 3. Não use a opção "Instalar extensão de um arquivo", que só aceita extensões empacotadas.

## Usar direto no navegador

1. Entre na sua conta em [playstation.com](https://www.playstation.com/).
2. No mesmo navegador, abra <https://ca.account.sony.com/api/v1/ssocookie>. A resposta tem este formato:
   ```json
   {"npsso":"SEU_CODIGO","expires_in":5183999}
   ```
3. Abra <http://127.0.0.1:3001/>, cole o código e clique em **Carregar jogos**.

Ao recarregar a página, é preciso colar o código de novo, porque ele não é salvo.

<img src="docs/pagina-local.png" width="480" alt="Página local com o campo para colar o NPSSO">

## Problemas comuns

| Mensagem | O que fazer |
| --- | --- |
| Servidor local desligado | Rode `npm run trophies` e clique em **Tentar de novo**. |
| Entre na PSN para ver seus troféus | Entre na sua conta no mesmo navegador e clique em **Já entrei**. |
| Falha ao consultar a PSN | A sessão pode ter expirado. Saia da conta PlayStation e entre de novo. Na página local, copie um novo NPSSO. |

## Estrutura

- `extension/`: a interface, usada pela extensão e pela página local.
- `src/`: o servidor local, que consulta a PSN com a biblioteca [psn-api](https://github.com/achievements-app/psn-api).

Projeto não oficial, sem vínculo com a Sony ou a PlayStation.
