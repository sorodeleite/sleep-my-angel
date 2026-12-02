<div align="center">

<img src="assets/readme-photos/divider.png" width="100%" alt="divider" />

# sleep my angel

**meu cantinho de afirmações, meditações e rituais pra dormir em paz**

<img src="assets/readme-photos/start_readme.png" width="460" alt="sleep my angel" />

</div>

<br />

oi! esse é o **sleep my angel**, um app que eu fiz pra mim e que acabou virando meu lugar favorito antes de dormir.

a ideia é simples: juntar tudo que me acalma num lugar só — chuva e frequências geradas na hora, minhas meditações, o meu script da lei da suposição, livros e receitinhas da noite — sem anúncio, sem feed, sem barulho. ele roda no **celular (Android)**, no **computador (Electron)** e também no **navegador**.

leia a [**Política de Privacidade**](https://github.com/sorodeleite/sleep-my-angel/blob/main/PRIVACY.md) para entender como o aplicativo trata os conteúdos e dados locais.

<br />

<div align="center">
  <img src="assets/readme-photos/divider.png" width="100%" alt="divider" />
</div>

### o que tem aqui

- **library** no estilo spotify, em tons de cinza e pastel, com busca, filtros e playlists. já vem com a **corvo seco**, que junta todas as meditações.
- **meditações com nome e autor** — os arquivos seguem `nome_pessoa`, e o cartão mostra a meditação primeiro e a pessoa embaixo. elas vão **dentro do apk** (versão leve em `media/`), então tocam offline no celular.
- **notion script** — importa a página do notion com **imagens, cores, colunas, callouts e subpáginas** dentro da mesma nota, do jeitinho que eu vejo lá. também aceita `.docx`, `.pdf`, texto colado e print.
- **scripts** — páginas livres no estilo notion/milanote, com notas, listas, fotos, vídeos, áudios e **adesivos** pra colar no quadro.
- **calendar** — calendário fofinho com tarefinhas coloridas, eventos de vários dias, carinhas, foto do dia e **adesivos**; dá pra trocar o fundo, as cores, a letra e os quadradinhos no 🎨.
- **estante** estilo kindle pra `.epub`, `.pdf` e `.txt`, com índice, progresso salvo, tema sépia/claro/escuro e troca de capa, nome e autor.
- **modo texto no pdf** — o pdf abre na página como sempre, mas o botão **texto** refaz ele em parágrafos: letra do tamanho que quiser, tema escuro e trechos marcados. livro escaneado (só imagem) continua na página, porque aí precisa de OCR.
- **cookbook** com receitinhas da noite em cartões, ingredientes e passos que dá pra ir marcando.
- **afirmações da suposição** com leitura em voz alta pra ouvir deitada.
- **contador** de 15 min a 2 horas, com chuva suave, na janela ou forte tocando em loop e sumindo junto com o som. a chuva tem volume próprio, então dá pra deixar a meditação em primeiro plano e a chuva baixinha por baixo.
- **áudio em segundo plano** no Android, com notificação e wake lock pra continuar tocando com a tela apagada.
- **atualizar app** — não precisa mais desinstalar pra atualizar: o botão no cartão do perfil baixa a versão nova e instala por cima, mantendo notas, playlists, capas e áudios importados.

<br />

### como instalar no celular

1. vai na aba de [**Releases**](https://github.com/sorodeleite/sleep-my-angel/releases).
2. baixa o `sleep-my-angel.apk`.
3. abre no celular e confirma a instalação (se pedir, autoriza "instalar de fontes desconhecidas").
4. pronto, o app aparece na sua tela inicial.

pra atualizar depois, é só tocar em **atualizar app** no cartão do perfil. ele procura a release nova, baixa e instala por cima — suas coisas continuam onde estão. se o Android pedir pra liberar a instalação, ativa "instalar apps desconhecidos" pro sleep my angel uma vez.

<br />

### como rodar no computador

precisa de **Node.js 22+**. pro APK, também de **JDK 21** e do Android SDK.

```bash
git clone https://github.com/sorodeleite/sleep-my-angel.git
cd "sleep my angel"
npm install
npm start
```

ou dá dois cliques em **`abrir-app.bat`**. pra abrir a versão web:

```bash
npm run web
```

ela sobe em `http://127.0.0.1:4173` e usa os áudios da pasta `audios/` quando eles existem.

<br />

### como gerar o APK

```bash
npm run cap:sync
cd android
./gradlew assembleRelease
```

no windows pode ser `gradlew.bat assembleRelease`. o apk assinado fica em `android/app/build/outputs/apk/release/app-release.apk`.

o `npm run cap:sync` roda o build do `www` e **copia as meditações de `media/meditacao/` para dentro do app**. é por isso que o apk tem uns 150 MB: sem elas, o celular não tem como tocar os arquivos. os originais em `audios/meditacao/` (qualidade cheia) continuam só na sua máquina e são usados pelo desktop e pelo site local.

**a chave de assinatura nunca deve ser enviada ao GitHub como arquivo.** para compilar localmente, mantenha a nova chave e `android/keystore.properties` apenas na sua máquina (ambos estão no `.gitignore`). No GitHub Actions, a assinatura é carregada de secrets privados do repositório: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`. Sem esses secrets, o workflow interrompe a compilação em vez de publicar um APK sem assinatura válida.

<br />

### livros da estante

os `.epub`, capas e o `manifest.json` ficam em `assets/books/`. pra adicionar um livro novo, coloca o arquivo lá e roda:

```bash
node scripts/prepare-books.js
```

ele usa o **Calibre** pra converter `.azw3`, `.mobi` e `.prc`, tirar a capa e atualizar o manifest. também dá pra importar livro direto pelo botão **importar livro**.

#### quando o livro é só imagem (o "epub que é pdf")

alguns livros chegam escaneados: cada página é uma foto, então a estante mostra só as imagens — sem modo escuro de verdade, sem selecionar texto e sem marcação. pra virar texto mesmo:

```bash
npm run books:ocr            # converte todos os livros que forem só imagem
node scripts/ocr-to-text.js "assets/books/epub/livro.epub"   # ou só um
```

o script pega as páginas na ordem certa, passa pelo OCR e monta um epub novo em `assets/books/texto/`, com parágrafos, sumário e capa. o `prepare-books.js` prefere essa versão quando ela existe, então é só rodar `npm run books` depois.

o motor padrão é o **tesseract.js** (melhor leitura de página escaneada); se ele não estiver disponível, o script cai pro OCR do **próprio Windows** (pt-BR, sem instalar nada). o resultado fica em `assets/books/texto/<livro>.txt` também, pra conferir antes de ler.

depois de convertido, o livro abre no leitor normal: fonte do tamanho que você quiser, tema escuro, marcação colorida e o progresso salvo.

<br />

### estrutura

```
audios/            minhas faixas locais (não vão pro git)
media/meditacao/   meditações que vão dentro do apk **todos os créditos pro canal CORVO SECO**
assets/            ícone, fotos, livros e imagens do readme
js/                módulos do app
js/updater.js      botão de atualizar o app
js/vendor/         epub.js, JSZip, pdf.js e fflate pro leitor rodar offline
scripts/           build da versão web, servidor local e preparo dos livros
android/           projeto nativo em Capacitor
android/keystore/  chave local de assinatura (nunca versionar)
index.html         shell compartilhado entre desktop, android e web
main.js            processo principal do Electron
preload.js         ponte segura do Electron
```

<br />

<div align="center">
  <img src="assets/readme-photos/divider.png" width="100%" alt="divider" />
  <br /><br />
  <img src="assets/readme-photos/end.webp" width="280" alt="end" />
  <br /><br />
  <sub>feito com carinho pra noites tranquilas ‧°✧</sub>
</div>
