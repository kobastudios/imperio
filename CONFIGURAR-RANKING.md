# Como ligar o ranking online (Firebase)

O código do ranking já está no jogo, desligado. Ele liga sozinho quando `FIREBASE` em `js/config.js` tiver a `apiKey` e o `projectId`. Leva uns 15 minutos, tudo no navegador, no plano gratuito (Spark), sem cartão.

## 1. Criar o projeto
1. Acesse https://console.firebase.google.com e entre com a conta Google do estúdio.
2. **Adicionar projeto** → nome: `do-zero-ao-imperio` (ou outro) → pode **desativar o Google Analytics** (o jogo não usa).
3. Em **Configurações do projeto** (engrenagem) › **Geral**, em *Nome público*, coloque `Do Zero ao Império` (é o nome que aparece no email de login).

## 2. Registrar o app web
1. Ainda em **Configurações do projeto › Geral › Seus apps**, clique no ícone **`</>`** (Web).
2. Apelido: `Do Zero ao Império`. **Não** marque Firebase Hosting.
3. Ele mostra um bloco `firebaseConfig`. Os únicos dois valores necessários são **`apiKey`** e **`projectId`**.

## 3. Ligar o login por link no email
1. Menu **Criação › Authentication** › **Vamos começar**.
2. Aba **Método de login** › **E-mail/senha** › ative **E-mail/senha** e também **Link do e-mail (login sem senha)** › Salvar.
3. Aba **Configurações › Domínios autorizados** › **Adicionar domínio** › `kobastudios.github.io`.
   (`localhost` já vem na lista, é o que eu uso para testar.)
4. Opcional: em **Templates**, mude o idioma dos emails para **português (Brasil)**.

## 4. Criar o banco do ranking (Firestore)
1. Menu **Criação › Firestore Database** › **Criar banco de dados**.
2. Local: **`southamerica-east1` (São Paulo)**. Não dá para trocar depois.
3. Comece no **modo de produção**.
4. Aba **Regras**: apague o que estiver lá, cole o conteúdo inteiro do arquivo `firestore.rules` deste repositório e clique em **Publicar**.

## 5. Proteger a chave (recomendado)
A `apiKey` do Firebase para web não é secreta (ela vai dentro do jogo de qualquer forma). Mesmo assim, dá para limitar quem pode usá-la:
1. https://console.cloud.google.com/apis/credentials (mesmo projeto) › clique na chave **Browser key (auto created by Firebase)**.
2. **Restrições de aplicativo › Referenciadores HTTP**: adicione `https://kobastudios.github.io/*` e `http://localhost:8080/*`.
3. Salvar.

## 6. Me mandar os dois valores
Cole aqui no chat a `apiKey` e o `projectId`. Eu coloco no `js/config.js`, testo o login e o ranking e publico.

## Invasões (v1.28+)
As invasões entre jogadores usam o mesmo Firebase, com duas coleções novas (`pvp` e `invasoes`). Elas só funcionam depois de publicar as regras novas:
1. **Firestore Database › Regras**: apague tudo, cole o conteúdo inteiro do `firestore.rules` atualizado e clique em **Publicar**.
2. Não precisa criar índice nem coleção: elas aparecem sozinhas na primeira vez que alguém entra nas invasões.

O que as regras garantem: cada jogador só mexe no próprio perfil; uma invasão a cada 6 horas por jogador; ninguém leva mais de 20% do caixa declarado do alvo (10% com cofre); quem acabou de ser roubado fica 24 h protegido; só quem foi invadido (ou quem invadiu) lê a invasão.

## Depois de ligar
- **Google Play › Segurança dos dados**: atualize o formulário dizendo que o app coleta **endereço de e-mail** (opcional, para *gerenciamento de conta*), que os dados são criptografados em trânsito e que o usuário pode pedir a exclusão (o próprio jogo apaga a conta).
- **Moderação:** para tirar um apelido ofensivo, apague o documento dele em Firestore Database › Dados › `ranking`.
- **Limites do plano gratuito:** 50 mil leituras e 20 mil gravações por dia no Firestore. O login por link tem uma cota diária de emails; se o jogo crescer muito, vale olhar o uso no console.
