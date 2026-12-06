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

Ao mudar qualquer arquivo do jogo, suba a constante `VERSAO` em `sw.js` para os jogadores receberem a atualização.
