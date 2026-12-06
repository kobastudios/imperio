# Do Zero ao Império

Jogo de gestão (business tycoon) em 3D isométrico: comece com US$ 10.000 e uma sala abandonada e construa um império de negócios.

- Roda direto no navegador, sem instalação, e funciona offline depois da primeira visita.
- Pode ser instalado como app no celular ou no computador (botão "📲 Instalar app" na tela inicial).

## Rodar localmente

```powershell
powershell -ExecutionPolicy Bypass -File servidor.ps1
```

Depois abra http://localhost:8080.

## Publicar uma versão nova

Ao mudar qualquer arquivo do jogo, suba juntas:

- a constante `VERSAO` em `sw.js` (é o que faz os jogadores receberem a atualização);
- a constante `VERSAO_APP` em `js/config.js` (é o número mostrado na tela inicial e em Sobre).

## Segurança e privacidade

- O jogo não tem servidor nem coleta dados: o progresso fica só no aparelho do jogador.
- Todos os arquivos (incluindo a biblioteca 3D e a fonte) são servidos pelo próprio site; nenhuma requisição a terceiros.
- Uma política de segurança (CSP) em `index.html` bloqueia scripts de fora e código injetado.
- Saves e backups importados passam por `sanearSave` (em `js/game.js`), que remove conteúdo perigoso e valida os campos.
- Os códigos de backup têm um selo que detecta alteração.

## Google Play

O passo a passo está em [`PUBLICAR-GOOGLE-PLAY.md`](PUBLICAR-GOOGLE-PLAY.md). Textos e imagens da loja ficam em [`loja/`](loja/), e a política de privacidade em `politica-privacidade.html`.

## Licenças de terceiros

- [Three.js](https://threejs.org) r149 (`js/vendor/three.min.js`): MIT.
- Fonte [Fredoka](https://github.com/hafontia/Fredoka-One) (`fontes/`): SIL Open Font License 1.1, ver `fontes/OFL.txt`.

Um jogo da Koba Studios.
