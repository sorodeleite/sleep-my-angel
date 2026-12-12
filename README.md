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
- **scripts** — páginas livres no estilo milanote, com três jeitos de ver (**texto**, **lado a lado** e **quadro**), notas, listas, fotos, vídeos, áudios e **adesivos** pra colar no quadro. dá pra **importar do notion ou do google docs** exportando em html/zip ou `.docx` — o texto e as imagens vêm juntos.
- **calendar** — calendário fofinho com tarefas coloridas, eventos de vários dias, carinhas, foto do dia e **adesivos**; dá pra trocar o fundo, as cores, a letra e os quadradinhos no 🎨.
- **estante** estilo kindle pra `.epub`, `.pdf` e `.txt`, com índice, progresso salvo, tema sépia/claro/escuro e troca de capa, nome e autor.
- **modo texto no pdf** — o pdf abre na página como sempre, mas o botão **texto** refaz ele em parágrafos: letra do tamanho que quiser, tema escuro e trechos marcados. livro escaneado (só imagem) continua na página, porque aí precisa de OCR. (essa função ainda está em teste.) 
- **cookbook** com receitinhas da noite em cartões, ingredientes e passos. 
- **afirmações da suposição** com leitura em voz alta.
- **contador** de 15 min até o horário da sua escolha, com chuva suave, na janela ou forte com raios, tocando em loop e sumindo junto com o som. a chuva tem volume próprio, então dá pra deixar a meditação em primeiro plano e a chuva baixinha por baixo.
- **áudio em segundo plano** no Android, com notificação e wake lock pra continuar tocando com a tela apagada.
- **atualizar app** — não precisa desinstalar pra atualizar: o botão no cartão do perfil baixa a versão nova e instala por cima, mantendo notas, playlists, capas e áudios importados.
- **backup** — exporte seus dados e arquivos importados em um arquivo ZIP e restaure tudo quando precisar.

<br />

### baixar e instalar no Android

O jeito mais simples de usar o **Sleep My Angel** é baixar o APK pronto. Você não precisa instalar Node.js, Android Studio ou qualquer ferramenta de programação.

1. Abra a página de [**Releases / versões disponíveis**](https://github.com/sorodeleite/sleep-my-angel/releases).
2. Entre na versão mais recente (a que aparece no topo).
3. Na seção **Assets**, toque no arquivo terminado em `.apk` para baixar. Se houver mais de um APK, escolha o arquivo indicado como versão Android.
4. Quando o download terminar, toque na notificação de download ou abra **Arquivos > Downloads** e toque no APK.
5. O Android pode mostrar um aviso de segurança. Se aparecer, permita que o navegador ou o gerenciador de arquivos usado para abrir o APK **instale apps desconhecidos**. Essa permissão é controlada pelo Android e pode ser desativada depois nas configurações.
6. Toque em **Instalar** e, quando terminar, em **Abrir**. Prontinho! 𖹭

**Não encontrou o APK?** Confira se abriu uma versão publicada, e não um rascunho ou uma execução de teste. O arquivo instalável fica em **Assets** da release.

#### atualizar o aplicativo

Quando houver uma versão nova, você pode usar o botão **Atualizar app** dentro do cartão de perfil, se ele estiver disponível na sua instalação. Também pode voltar à página de [Releases](https://github.com/sorodeleite/sleep-my-angel/releases), baixar o APK mais recente e abri-lo.

Uma atualização normal deve ser assinada com a mesma chave da versão instalada. Assim, o Android permite instalar por cima e os dados locais permanecem no aparelho. **Se o Android disser que o pacote é incompatível ou que a assinatura é diferente, não desinstale antes de fazer backup dos seus dados.** Uma mudança de chave exige remover a versão anterior e instalar a nova; desinstalar pode apagar dados armazenados localmente.

#### backup dos seus dados

No cartão de perfil, use **exportar backup** para criar um arquivo ZIP com suas configurações, notas, playlists, livros, áudios importados, imagens e conteúdos pessoais salvos no aplicativo. No Android, escolha onde guardar ou compartilhar o arquivo quando a janela do sistema aparecer.

Para restaurar, toque em **importar backup** e escolha o ZIP salvo anteriormente. A restauração substitui os dados atuais do aplicativo; por segurança, exporte um backup do estado atual antes de importar outro. Guarde o arquivo em um local seguro e não compartilhe com outras pessoas, pois ele pode conter conteúdos pessoais.

#### segurança e permissões

O APK é distribuído pelas Releases deste repositório. O Android pode exibir avisos ao instalar aplicativos baixados fora da Play Store; confira se o arquivo veio deste repositório antes de continuar. O app não precisa de uma conta para funcionar. Veja o que é armazenado no aparelho e quais integrações externas são usadas na [**Política de Privacidade**](https://github.com/sorodeleite/sleep-my-angel/blob/main/PRIVACY.md).
<br />

### como usar no iPhone ou iPad

O **Sleep My Angel não está na App Store** e não tem um arquivo `.ipa` para instalar. No iPhone e no iPad, o jeito seguro de usar é abrir a **versão web no Safari** e adicionar à Tela de Início. Isso usa o modo de aplicativo do próprio iOS: não é jailbreak, não instala perfil de empresa e não pede a senha da sua conta Apple.

O link público da versão web é:

**https://sorodeleite.github.io/sleep-my-angel/**

Ele é atualizado automaticamente a cada envio para a branch `main`. Abra esse endereço no Safari do iPhone ou iPad; não use links de desconhecidos.

1. Abra o link no **Safari** (no iPhone, o Chrome e outros navegadores não têm a opção de adicionar à Tela de Início do mesmo jeito).
2. Toque no botão **Compartilhar** — o quadradinho com uma flecha para cima, na barra de baixo ou no topo da página.
3. Deslize a lista e toque em **Adicionar à Tela de Início** (em algumas versões: **Adicionar à Tela Principal**).
4. Confira se o nome é **sleep my angel** e toque em **Adicionar**.
5. Abra pelo ícone novo. Ele abre em tela cheia, sem a barra do Safari, como um aplicativo normal.

**cuidados importantes**

- Na primeira abertura, deixe a página carregar até o fim e navegue um pouco. O iOS guarda os arquivos aos poucos para o app continuar funcionando offline.
- Seus áudios importados, playlists, livros, scripts e notas ficam **no armazenamento do Safari**, não em uma conta. Se você apagar o ícone, limpar os dados do Safari ou trocar de aparelho sem backup, esses conteúdos podem ser perdidos.
- Exporte um **backup** de vez em quando no cartão de perfil e guarde o arquivo ZIP fora do celular.
- Para atualizar, abra o link de novo no Safari e recarregue a página. Se a versão antiga continuar aparecendo, feche a aba e abra outra vez.
- Se a página pedir para instalar um **perfil**, ativar **gerenciamento de dispositivo** ou digitar sua senha da Apple, **pare**: o app não precisa disso. Só continue se o link veio de uma pessoa de confiança.
- O site é publicado no GitHub Pages a partir da pasta `site/` gerada por `node scripts/build.js --site-only`. O workflow `.github/workflows/deploy-pages.yml` cuida disso sozinho a cada push na `main`.

> **não existe `.ipa`, TestFlight ou instalação por AltStore neste projeto.** Desconfie de qualquer pessoa oferecendo um "sleep my angel para iPhone" por fora do link oficial.

<br/>

### como usar no computador (Windows)

Você pode abrir o **Sleep My Angel como um programa normal do Windows**. Não precisa instalar Android Studio nem configurar nada de Android para isso.

#### 1. instalar o Node.js

O app precisa do **Node.js 22.12 ou mais recente** para preparar e abrir os arquivos.

1. Entre em [nodejs.org](https://nodejs.org/).
2. Baixe a versão **LTS** para Windows.
3. Abra o instalador que foi baixado.
4. Pode manter as opções padrão e clicar em **Next** até chegar em **Install**.
5. Quando terminar, feche e abra novamente qualquer janela do Terminal que estiver aberta.

Para conferir se instalou, abra o menu Iniciar, procure por **PowerShell** e digite:

```powershell
node -v
npm -v
```

Se os dois comandos mostrarem números de versão, está tudo certo. O primeiro precisa mostrar **v22.12.0 ou superior**.

#### 2. baixar o Sleep My Angel

1. Abra a página do projeto: [Sleep My Angel no GitHub](https://github.com/sorodeleite/sleep-my-angel).
2. Clique no botão verde **Code**.
3. Escolha **Download ZIP**.
4. Quando o download terminar, abra a pasta **Downloads**.
5. Clique com o botão direito no arquivo ZIP e escolha **Extrair Tudo**.
6. Abra a pasta extraída. Entre na pasta do projeto — é nela que você verá arquivos como `package.json` e `abrir-app.bat`.

> Não abra o arquivo ZIP sem extrair. O app precisa ficar em uma pasta normal do computador.

#### 3. abrir o aplicativo

Dentro da pasta do projeto, dê **dois cliques em `abrir-app.bat`**.

- Na primeira vez, uma janela preta pode aparecer enquanto o Windows instala as dependências. Isso é normal; aguarde terminar.
- Depois, o Sleep My Angel deve abrir em sua própria janela.
- Nas próximas vezes, basta dar dois cliques em `abrir-app.bat` novamente.

É necessário estar conectado à internet na primeira abertura para baixar as dependências. Depois, alguns recursos ainda podem precisar de internet para carregar conteúdos externos.

#### se preferir abrir pelo Terminal

Na pasta do projeto, clique na barra de endereço do Explorador de Arquivos, digite `powershell` e pressione Enter. Na janela que abrir, execute:

```powershell
npm install
npm start
```

O comando `npm install` instala as dependências (normalmente só precisa ser feito na primeira vez). O comando `npm start` abre o aplicativo.

#### abrir a versão no navegador

Se quiser testar a versão web em vez da janela do programa, abra o PowerShell na pasta do projeto e execute:

```powershell
npm run web
```

Ela abre no navegador em `http://127.0.0.1:4173`. Para encerrar, volte à janela do PowerShell e pressione **Ctrl + C**.

A versão web pública fica em **https://sorodeleite.github.io/sleep-my-angel/** e é atualizada automaticamente pelo GitHub Pages sempre que a branch `main` recebe um push.

**Importante:** abrir o app no Windows e gerar um APK Android são coisas diferentes. Para apenas usar o app no computador, você só precisa seguir os passos acima — não precisa de JDK, Android Studio ou chave de assinatura.

<br />

### como gerar o APK

```bash
npm run cap:sync
cd android
./gradlew assembleRelease
```

no Windows, use `gradlew.bat assembleRelease`. A compilação de release exige uma chave privada de assinatura que não fica no repositório. Configure `android/keystore.properties` localmente com a sua chave privada; sem ela, o Gradle interrompe a compilação. Para builds automáticos, configure os quatro GitHub Actions secrets descritos abaixo.

o `npm run cap:sync` roda o build do `www` e **copia as meditações de `media/meditacao/` para dentro do app**. é por isso que o apk tem uns 150 MB: sem elas, o celular não tem como tocar os arquivos. os originais em `audios/meditacao/` (qualidade cheia) continuam só na sua máquina e são usados pelo desktop e pelo site local.

**a chave de assinatura nunca deve ser enviada ao GitHub como arquivo.** para compilar localmente, mantenha a nova chave e `android/keystore.properties` apenas na sua máquina (ambos estão no `.gitignore`). No GitHub Actions, a assinatura é carregada de secrets privados do repositório: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`. Sem esses secrets, o workflow interrompe a compilação em vez de publicar um APK sem assinatura válida.

<br />

### livros da estante

A estante funciona como um leitor pessoal, com progresso salvo, temas claro/escuro/sépia, marcações e capas personalizáveis.

#### importar um livro para ler

No uso normal, você não precisa mexer em pastas nem executar comandos:

1. Abra a aba **Estante** no Sleep My Angel.
2. Toque em **＋ importar livro**.
3. Escolha um ou mais arquivos no aparelho.
4. Quando a importação terminar, os livros aparecem na estante.

Formatos aceitos: **EPUB, PDF, TXT e Markdown** (`.md`).

Os livros importados ficam guardados localmente no aparelho. Se você desinstalar o app ou limpar os dados dele, esses arquivos e o progresso de leitura podem ser apagados; mantenha os originais guardados em outro lugar.

**Arquivos Kindle:** MOBI, AZW e AZW3 não abrem diretamente na estante. Converta-os para EPUB com o [Calibre](https://calibre-ebook.com/) e importe o EPUB resultante.

#### incluir livros que já vêm na instalação

Esta parte é para quem está preparando uma versão do Sleep My Angel com livros pré-carregados. Não é necessária para importar livros pelo próprio aplicativo.

1. Coloque os arquivos EPUB, PDF ou TXT diretamente em `assets/books/` (não dentro das subpastas).
2. Se quiser converter arquivos Kindle, instale o [Calibre](https://calibre-ebook.com/) primeiro.
3. Na pasta do projeto, execute:

```bash
node scripts/prepare-books.js
```

O script organiza os arquivos, tenta ler título e autor, aproveita capas disponíveis e atualiza `assets/books/manifest.json`. Depois, gere a versão do app normalmente. Os livros incluídos dessa forma passam a fazer parte dos arquivos distribuídos com o aplicativo.

#### opcional: transformar um EPUB escaneado em texto (OCR)

Use isso apenas quando um EPUB for formado por imagens de páginas, sem texto selecionável. O OCR tenta reconhecer as letras e criar uma versão com texto redimensionável. O resultado pode conter erros; confira o arquivo convertido antes de usar.

O recurso recebe **EPUB**. Se o seu livro estiver em PDF, primeiro será necessário convertê-lo para EPUB.

Para tentar converter um único livro:

```bash
node scripts/ocr-to-text.js "assets/books/epub/nome-do-livro.epub"
```

Para tentar converter todos os EPUBs que estiverem em `assets/books/epub/`:

```bash
npm run books:ocr
```

O script tenta usar o Tesseract e, no Windows, pode recorrer ao OCR integrado do sistema. Os arquivos convertidos ficam em `assets/books/texto/`. Para atualizar a lista de livros pré-carregados depois da conversão, execute:

```bash
npm run books
```

Se você só quer ler seus próprios livros, ignore esta parte inteira: basta usar **＋ importar livro** dentro da estante.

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
android/keystore/  chave privada local (nunca versionar nem compartilhar)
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

**o Sleep My Angel ainda está em versão beta.** Algumas funções podem apresentar falhas ou mudar nas próximas atualizações. Faça backups regularmente para manter seus dados seguros.
