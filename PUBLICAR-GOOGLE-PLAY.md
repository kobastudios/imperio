# Como publicar o Do Zero ao Império no Google Play

O jogo já é um PWA (app da web instalável). Para ir à Play Store, ele é
"embrulhado" num app Android leve chamado **TWA** (Trusted Web Activity).
O app da loja abre o site em tela cheia. Por isso **toda atualização que
subirmos no site chega sozinha para quem baixou pela loja**: não precisa
mandar versão nova para o Google a cada mudança.

Tudo o que a loja pede já está pronto na pasta [`loja/`](loja/):

- os textos estão em [`loja/TEXTOS-DA-LOJA.md`](loja/TEXTOS-DA-LOJA.md);
- o ícone, a arte de destaque e as 6 capturas de tela estão na mesma pasta;
- a política de privacidade está publicada em `https://kobastudios.github.io/imperio/politica-privacidade.html`.

---

## O caminho (decidido em 28/12/2026)

Publicar com **conta de empresa** (CNPJ), usando o número **D-U-N-S grátis**. A ordem é:

1. pedir o D-U-N-S grátis (até 30 dias úteis);
2. ter o site no endereço definitivo;
3. criar e verificar a conta de empresa;
4. gerar o pacote, enviar e publicar.

---

## Passo 1: conta de desenvolvedor (você)

1. Acesse **play.google.com/console** e crie a conta (taxa única de US$ 25).
2. Escolha conta de **organização**. Você vai precisar do D-U-N-S, do documento da empresa, do site e de um telefone de contato.
   Nome e endereço precisam estar **iguais** no CNPJ, no D-U-N-S e no perfil de pagamentos.
   A loja mostra ao público a razão social, o endereço, o telefone e o e-mail da empresa.
3. Conclua a **verificação** (documento com foto, documento da empresa, site e telefone). Pode levar alguns dias.

> A regra do Google de **12 testadores por 14 dias** vale para contas pessoais novas. Para conta de empresa ela não é exigida,
> mas um teste fechado com 15 a 20 pessoas continua recomendado.

## Passo 2: gerar o pacote Android (PWABuilder)

> ⚠️ **Decida o endereço do site antes deste passo.** O pacote fica preso ao endereço. Mudar depois exige outro pacote,
> e quem joga sem conta perde o progresso.

1. Abra **www.pwabuilder.com**, cole `https://kobastudios.github.io/imperio/` e clique em **Start**.
2. Ele vai dar nota ao app (manifest, service worker, ícones: tudo já está configurado).
3. Clique em **Package for stores → Android → Generate Package**, com estas opções:

   | Opção | Valor |
   |---|---|
   | Package ID | `com.studiokrona.imperio` (não dá para mudar depois!) |
   | App name | `Do Zero ao Império` |
   | Short name | `Império` |
   | Version name / code | a versão atual do jogo (ex.: `2.65.0`) / `1` |
   | Start URL | `/imperio/?origem=play` (faz o app da loja esconder o selo BETA e o botão de feedback do beta) |
   | Display mode | `Fullscreen` |
   | Status bar / Nav bar color | `#FF9F1C` / `#FBF3E1` |
   | Signing key | **Create new** (preencha seu nome e "Studio Krona") |
   | Google Play Billing | **Ligado** (fica em *All Settings*; é o que faz o Pacote Fundador funcionar). Se não achar a opção, me mande um print da tela |

4. Baixe o `.zip`. Dentro dele vêm:
   - `app-release.aab`: o arquivo que vai para o Google Play;
   - `signing.keystore` + `signing-key-info.txt`: **a chave do app**;
   - `assetlinks.json`: usado no Passo 4.

> 🔐 **Guarde a chave (`signing.keystore` e o `.txt` com as senhas) num lugar seguro e com backup**
> (pendrive, Google Drive pessoal). Sem ela você não consegue atualizar o app na loja.
> **Nunca coloque esses arquivos no repositório do GitHub.**

## Passo 3: criar o app no Play Console

1. **Criar app** → nome `Do Zero ao Império`, idioma **Português (Brasil)**, tipo **Jogo**, **Gratuito**.
2. Preencha **Presença na loja** com os textos e as imagens da pasta `loja/`.
3. Em **Conteúdo do app**, responda:
   - política de privacidade: o link acima;
   - anúncios: **não** enquanto o AdSense não estiver ligado; **sim** quando os anúncios recompensados entrarem no ar;
   - classificação etária: questionário (deve sair **Livre**);
   - público-alvo: **13+**;
   - segurança dos dados (desde a v1.40; revisado na v1.42 e na v1.67):
     - coleta ou compartilha dados? **sim**; criptografados em trânsito? **sim**; dá para pedir exclusão? **sim** (link da política);
     - **E-mail** e **IDs do usuário** (login do ranking): coletados, não compartilhados, opcionais, para **funcionalidade do app** e **gerenciamento da conta**;
     - v1.67: **Outros conteúdos gerados pelo usuário** (o jogo salvo na conta, para continuar em outro aparelho): coletado, não compartilhado, **opcional** (só quem entra com a conta), para **funcionalidade do app**;
     - **Interações no app**, **registros de falhas**, **diagnóstico** e **IDs do dispositivo** (estatísticas anônimas, ligadas por padrão depois do aceite dos Termos, com opção de desligar em Configurações): coletados, não compartilhados, para **análise**. Em "a coleta é obrigatória?", marque **opcional** (o jogador pode desligar), e use o link da política, que explica o legítimo interesse;
4. Em **Testes → Teste fechado**, crie uma faixa, envie o `app-release.aab` e adicione os e-mails dos testadores.
5. Depois do teste, publique em **Produção**. Reserve pelo menos uma semana para a análise do Google.

## Passo 4: tirar a barra de endereço (Digital Asset Links)

Sem esta etapa o app funciona, mas aparece uma **barrinha de navegador** no topo.
Para sumir, o Google precisa confirmar que o site é seu, por meio de um arquivo na **raiz** do domínio:

```
https://kobastudios.github.io/.well-known/assetlinks.json
```

Como o jogo fica em `/imperio/`, esse arquivo precisa ir num **repositório separado** chamado
`kobastudios.github.io`. O arquivo deve ter **duas** impressões digitais:

1. a da sua chave: já vem no `assetlinks.json` do PWABuilder;
2. a do Google (**Play App Signing**): no Play Console, em **Configuração → Integridade do app → Assinatura de apps**, copie o "Certificado SHA-256".

👉 Quando chegar aqui, **me mande o `assetlinks.json` e o SHA-256 do Google** que eu crio o
repositório e publico o arquivo para você (são só chaves públicas, sem risco).

## Passo 5: segurança (fazer junto, no dia 26)

Combinado em 23/12, depois da revisão de segurança da v2.46. As regras novas do Firestore já estão no ar.

- [ ] **Verificação em duas etapas na conta Google do jogo** (a mesma do Firebase e da Play):
      myaccount.google.com → **Segurança** → **Verificação em duas etapas** → ativar.
      A Play Console também exige isso para publicar.
- [ ] **Restringir a chave do Firebase** (impede outro site de usar o nosso banco de dados):
  1. console.cloud.google.com, com o projeto do jogo selecionado → **APIs e serviços → Credenciais**.
  2. Abra a chave **"Browser key (auto created by Firebase)"**.
  3. **Restrições de aplicativo → Sites** e adicione:
     `https://kobastudios.github.io/*` e `http://localhost:8080/*` (o segundo é para os testes locais).
     O app da Play abre o próprio site, então não precisa de restrição de Android.
  4. **Restrições de API → Restringir chave** e marque: **Identity Toolkit API**, **Token Service API** e **Cloud Firestore API**.
  5. **Salvar**, esperar uns 5 minutos e testar no celular: entrar com Google, abrir o ranking e visitar um escritório.
     Se algo falhar, volte a chave para "Nenhuma" e me mande o print.
- [ ] **Teste da denúncia** (se ainda não tiver feito): ranking → 👀 num jogador → 🚩 → Enviar.
      Deve aparecer em **Firestore Database → Dados → denuncias** (depois pode apagar).
- [ ] **Na classificação etária** (Passo 3), responder que os jogadores **interagem entre si** (apelidos, visitas, invasões)
      e que o jogo tem **denúncia e bloqueio** de jogadores e **filtro de palavrões**.
- [ ] **Rotina da semana do lançamento:** olhar a coleção **denuncias** a cada 1 ou 2 dias.
      Para tirar alguém do ranking, apague o documento dele em **ranking**, **pvp**, **escritorios** e **liga** (o nome do documento é o mesmo nas quatro).

Fica para depois do lançamento: **Firebase App Check** (confirma que os pedidos vêm do nosso jogo).

## Atualizações futuras

| O que mudou | O que fazer |
|---|---|
| Jogo (fases, eventos, visual, correções) | Só pedir aqui: atualizo o site e o app da loja recebe sozinho |
| Nome, ícone, cores da barra ou package | Gerar um `.aab` novo no PWABuilder **com a mesma chave**, aumentando o *version code* |
| Textos ou imagens da loja | Editar direto no Play Console |
