# Como ligar a monetização do Do Zero ao Império

## A ordem (decidida em 28/12/2026)

1. **Endereço próprio e site no ar**, porque o AdSense analisa o site.
2. **Anúncios:** AdSense com o CNPJ e, depois, o programa de jogos. A análise do site pode levar de 2 a 4 semanas.
3. **Vendas:** com a conta de empresa verificada e o servidor que confirma as compras.

Nenhum dos dois segura o lançamento: se atrasarem, o jogo sai grátis e a receita entra depois.

> ⚠️ **O Pacote Fundador ainda não pode ser vendido.** O navegador perdeu a função que confirmava a compra (Digital Goods API 2.0).
> Agora a confirmação precisa vir de um servidor nosso. Sem ela, a Google devolve o dinheiro e cancela a compra em 3 dias.
> Não ative o produto no Play Console antes de o servidor estar pronto e testado.

---

O código dos anúncios está pronto no jogo (v1.8). Falta o lado das contas, que precisa ser feito
por você com o login e os dados da empresa (CNPJ). Este guia mostra o que fazer em cada
serviço e o que me mandar para eu terminar.

| Recurso | Como o jogador vê | Onde liga |
|---|---|---|
| 📺 Anúncios recompensados | Botão "📺 Dobrar para US$ X" ao voltar ao jogo e "📺 Recarregar +40%" ao tocar na ⚡ Energia (até 3 por dia) | Google AdSense |
| 👑 Pacote Fundador | Menu → 👑 Pacote Fundador. Prêmios sem anúncio, 3 móveis exclusivos (troféu, neon e aquário) e selo 👑 | Play Console |

Enquanto nada estiver ligado, o jogo funciona normalmente: os botões 📺 simplesmente não
aparecem, e a tela do Pacote Fundador avisa que a compra é feita pelo app da Google Play.

---

## Parte 1: Pacote Fundador (Google Play)

Faça isso com a conta de empresa já verificada ([PUBLICAR-GOOGLE-PLAY.md](PUBLICAR-GOOGLE-PLAY.md)).

1. **Perfil de pagamentos (conta de comerciante).** No Play Console: **Configuração → Perfil de
   pagamentos**. Cadastre como **empresa**, com o CNPJ e a conta bancária do Studio Krona. Sem
   isso, a Google não deixa criar produtos pagos.
2. **Gerar o app com o Play Billing ligado.** No PWABuilder, ligue a opção **Google Play Billing**
   (está na tabela do Passo 2 do guia de publicação).
3. **Criar o produto.** Depois de enviar o primeiro `.aab` (o teste fechado serve):
   **Monetizar → Produtos → Produtos no app → Criar produto**.

   | Campo | Valor |
   |---|---|
   | ID do produto | `pacote_fundador` (**exatamente assim**; não dá para mudar depois) |
   | Nome | Pacote Fundador |
   | Descrição | Prêmios sem anúncio, 3 móveis exclusivos e o selo de Fundador. Apoie o Studio Krona! |
   | Preço | Sugestão: **R$ 14,90**. A Google converte para os outros países |

   Clique em **Ativar**.
4. **Testar sem pagar.** Em **Configuração → Teste de licença**, adicione os e-mails dos
   testadores. Eles compram com um "cartão de teste" e não são cobrados.
5. **Conferir a compra.** Depois da primeira compra de teste, abra **Pedidos** no Play Console e
   veja se o pedido aparece como **confirmado**. Se aparecer "reembolsado automaticamente" depois
   de 3 dias, me avise: é um ajuste rápido no código.

> 💡 A Google fica com **15%** do valor (taxa para empresas que faturam até US$ 1 milhão por ano
> nos apps). O resto cai na conta da empresa todo mês, e entra na contabilidade como receita.

---

## Parte 2: Anúncios recompensados (Google AdSense)

1. **Criar a conta.** Em **adsense.google.com**, entre com a conta Google da empresa e cadastre o
   site `kobastudios.github.io`. Use os dados do Studio Krona (CNPJ) para receber.
2. **Pedir o programa de jogos.** Os anúncios em jogos web usam o programa **AdSense para jogos
   (H5 Games Ads)**, que tem um formulário de inscrição próprio dentro da ajuda do AdSense
   (procure por "H5 Games Ads" ou "Ad Placement API"). A aprovação pode levar alguns dias.
3. **Arquivo `ads.txt`.** O AdSense vai pedir um arquivo `ads.txt` com uma linha parecida com
   `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`. Ele precisa ficar em
   `https://kobastudios.github.io/ads.txt`, no repositório `kobastudios.github.io` (o mesmo do
   `assetlinks.json`). **Me mande a linha que eu crio o arquivo.**
4. **Aviso de consentimento.** Em **Privacidade e mensagens**, ative a mensagem de consentimento
   do próprio Google (para LGPD e GDPR). Assim o jogo pergunta ao jogador antes de mostrar
   anúncios personalizados, sem código extra.
5. **Me mande o ID de editor** (`ca-pub-` seguido de 16 números). Eu coloco em `js/config.js`,
   libero os endereços do Google na proteção do site (CSP) e testo com anúncios de teste antes
   de publicar.

> ⚠️ O AdSense às vezes recusa sites em subdomínios gratuitos como `github.io`. Se isso
> acontecer, a saída é um **domínio próprio** (ex.: `kobastudios.com.br`, cerca de R$ 40 por ano).
> Ele também deixa o jogo com cara mais profissional. Eu faço a mudança do site para o domínio.

---

## Segurança dos dados (formulário do Play Console)

**Antes de ligar os anúncios** (só o Pacote Fundador):

- Use as respostas do Passo 3 do [guia de publicação](PUBLICAR-GOOGLE-PLAY.md) (o app **coleta** dados: conta, jogo salvo e estatísticas).
- As compras são processadas pela própria Google Play e não entram no formulário.

**Depois de ligar os anúncios**, acrescente ao formulário:

| Pergunta | Resposta |
|---|---|
| O app coleta ou compartilha dados? | **Sim** |
| Tipos de dados | **Identificadores do dispositivo ou outros** (ID de publicidade) |
| Coletado ou compartilhado? | Compartilhado (com o Google, para anúncios) |
| É obrigatório? | **Opcional**: só quando o jogador escolhe assistir |
| Finalidade | Publicidade ou marketing |
| Dados criptografados em trânsito? | Sim |
| O usuário pode pedir exclusão? | Sim (pelas configurações de anúncios do Google) |

Também marque **"Contém anúncios: Sim"** em **Política do app → Anúncios**.

A [política de privacidade](politica-privacidade.html) já foi atualizada e cobre os dois recursos.

---

## O que me mandar

1. ✅ Quando o produto `pacote_fundador` estiver **ativo** no Play Console.
2. ✅ A linha do `ads.txt` e o ID `ca-pub-...` quando o AdSense aprovar.
3. ✅ O e-mail de suporte (para o botão de feedback e para a loja).
