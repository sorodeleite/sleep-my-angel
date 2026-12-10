(function () {
  const SMA = window.SMA;
  const STORAGE_KEY = 'sma_language';
  const entries = [
    ['idioma', 'Language', 'Idioma'],
    ['tradução em versão beta; pode conter erros ou textos ainda não traduzidos.', 'Translation is in beta and may contain errors or untranslated text.', 'La traducción está en beta y puede contener errores o textos sin traducir.'],
    ['Full Name', 'Full Name', 'Nombre completo'],
    ['Mood', 'Mood', 'Estado de ánimo'],
    ['Sleep Goal', 'Sleep Goal', 'Meta de sueño'],
    ['dolly girl ‧ law of assumption', 'dolly girl ‧ law of assumption', 'dolly girl ‧ ley de la suposición'],
    ['Library', 'Library', 'Biblioteca'],
    ['Cookbook', 'Recipes', 'Recetario'],
    ['Calendar', 'Calendar', 'Calendario'],
    ['ou escolha seu próprio tempo', 'or choose your own time', 'o elige tu propio tiempo'],
    ['iniciar contador', 'start timer', 'iniciar temporizador'],
    ['seus pins', 'your pins', 'tus pins'],
    ['nova subpasta', 'new subfolder', 'nueva subcarpeta'],
    ['nome da pasta', 'folder name', 'nombre de la carpeta'],
    ['buscar', 'search', 'buscar'],
    ['importar', 'import', 'importar'],
    ['fechar', 'close', 'cerrar'],
    ['salvar', 'save', 'guardar'],
    ['editar', 'edit', 'editar'],
    ['restaurar padrão', 'restore default', 'restaurar predeterminado'],
    ['tocar áudio', 'play audio', 'reproducir audio'],
    ['tocar playlist', 'play playlist', 'reproducir lista'],
    ['trocar capa da playlist', 'change playlist cover', 'cambiar portada de la lista'],
    ['apagar playlist', 'delete playlist', 'eliminar lista'],
    ['adicionar à fila', 'add to queue', 'añadir a la cola'],
    ['adicionar à fila de meditações', 'add to meditation queue', 'añadir a la cola de meditaciones'],
    ['nome do evento', 'event name', 'nombre del evento'],
    ['progresso de leitura', 'reading progress', 'progreso de lectura'],
    ['criar pasta', 'create folder', 'crear carpeta'],
    ['sincronizar pinterest', 'sync Pinterest', 'sincronizar Pinterest'],
    ['importar do pinterest', 'import from Pinterest', 'importar de Pinterest'],
    ['criar playlist', 'create playlist', 'crear lista'],
    ['editar áudio, capa e nome', 'edit audio, cover and name', 'editar audio, portada y nombre'],
    ['apagar áudio', 'delete audio', 'eliminar audio'],
    ['áudio importado', 'imported audio', 'audio importado'],
    ['a capa precisa ter até 15 MB', 'the cover must be up to 15 MB', 'la portada debe pesar hasta 15 MB'],
    ['use uma imagem JPG, PNG, WebP, GIF ou AVIF', 'use a JPG, PNG, WebP, GIF or AVIF image', 'usa una imagen JPG, PNG, WebP, GIF o AVIF'],
    ['use um vídeo MP4 ou WebM', 'use an MP4 or WebM video', 'usa un vídeo MP4 o WebM'],
    ['a imagem precisa ter até 15 MB', 'the image must be up to 15 MB', 'la imagen debe pesar hasta 15 MB'],
    ['o vídeo precisa ter até 30 MB', 'the video must be up to 30 MB', 'el vídeo debe pesar hasta 30 MB'],
    ['escolha um nome, horário e pelo menos um dia', 'choose a name, time and at least one day', 'elige un nombre, una hora y al menos un día'],
    ['lembrete salvo ♡', 'reminder saved ♡', 'recordatorio guardado ♡'],
    ['seus lembretes aparecerão aqui ♡', 'your reminders will appear here ♡', 'tus recordatorios aparecerán aquí ♡'],
    ['os lembretes do Android continuam funcionando mesmo com o app fechado.', 'Android reminders keep working even when the app is closed.', 'los recordatorios de Android siguen funcionando aunque la app esté cerrada.'],
    ['no navegador, os avisos aparecem enquanto o app estiver aberto.', 'in the browser, notifications appear while the app is open.', 'en el navegador, los avisos aparecen mientras la app está abierta.'],
    ['exportar backup', 'export backup', 'exportar copia de seguridad'],
    ['importar backup', 'import backup', 'importar copia de seguridad'],
    ['avaliação do sleep my angel', 'sleep my angel review', 'opinión sobre sleep my angel'],
    ['oi! obrigada por testar a versão beta de “sleep my angel”. essa pesquisa leva uns 3 minutinhos e me ajuda a deixar o app mais fofo e sem bugs. pode pular o que não usou!', 'hi! thanks for testing the “sleep my angel” beta. this 3-minute survey helps me improve the app. feel free to skip anything you did not use!', '¡hola! gracias por probar la beta de “sleep my angel”. esta encuesta de 3 minutos me ayuda a mejorar la app. ¡puedes saltarte lo que no hayas usado!'],
    ['enviar avaliação', 'submit review', 'enviar opinión'],
    ['enviar pelo app de e-mail', 'send with email app', 'enviar con la app de correo'],
    ['copiar respostas', 'copy answers', 'copiar respuestas'],
    ['feito com carinho pra noites tranquilas ‧°✧', 'made with love for peaceful nights ‧°✧', 'hecho con cariño para noches tranquilas ‧°✧'],
    ['hoje', 'today', 'hoy'],
    ['política de privacidade', 'privacy policy', 'política de privacidad'],
    ['Avalie!', 'Rate the app!', '¡Valora la app!'],
    ['Library', 'Library', 'Biblioteca'],
    ['Afirmações', 'Affirmations', 'Afirmaciones'],
    ['Cookbook', 'Recipes', 'Recetas'],
    ['Livros', 'Books', 'Libros'],
    ['Contador', 'Timer', 'Temporizador'],
    ['Moodboard', 'Moodboard', 'Moodboard'],
    ['Scripts', 'Scripts', 'Guiones'],
    ['Calendar', 'Calendar', 'Calendario'],
    ['Your Library', 'Your Library', 'Tu biblioteca'],
    ['Tudo', 'All', 'Todo'],
    ['Meditações', 'Meditations', 'Meditaciones'],
    ['Ondas & Frequências', 'Waves & Frequencies', 'Ondas y frecuencias'],
    ['Playlists', 'Playlists', 'Listas de reproducción'],
    ['Importados', 'Imported', 'Importados'],
    ['Tocar tudo', 'Play all', 'Reproducir todo'],
    ['Recentes', 'Recent', 'Recientes'],
    ['itens', 'items', 'elementos'],
    ['minhas playlists', 'my playlists', 'mis listas'],
    ['selecione as afirmações acima e monte uma sequência para ouvir em loop', 'select affirmations above to create a playlist and listen on repeat', 'selecciona afirmaciones arriba para crear una lista y escucharlas en bucle'],
    ['nome da playlist', 'playlist name', 'nombre de la lista'],
    ['afirmações selecionadas', 'selected affirmations', 'afirmaciones seleccionadas'],
    ['salvar playlist', 'save playlist', 'guardar lista'],
    ['repetir por', 'repeat for', 'repetir durante'],
    ['minutos', 'minutes', 'minutos'],
    ['dizer em voz alta', 'read aloud', 'leer en voz alta'],
    ['voz', 'Voice', 'Voz'],
    ['volume das afirmações', 'affirmation volume', 'volumen de las afirmaciones'],
    ['capa da playlist', 'playlist cover', 'portada de la lista'],
    ['escolher imagem', 'choose image', 'elegir imagen'],
    ['capa padrão', 'default cover', 'portada predeterminada'],
    ['escolha uma playlist para começar', 'choose a playlist to get started', 'elige una lista para empezar'],
    ['parar reprodução', 'stop playback', 'detener reproducción'],
    ['a estante', 'the bookshelf', 'la estantería'],
    ['importar livro', 'import book', 'importar libro'],
    ['thread do twitter', 'Twitter thread', 'hilo de Twitter'],
    ['ler thread', 'read thread', 'leer hilo'],
    ['timer para desligar o som suavemente', 'timer to gently turn off the sound', 'temporizador para apagar el sonido suavemente'],
    ['ou escolha seu próprio tempo', 'or choose your own time', 'o elige tu propio tiempo'],
    ['usar tempo', 'set time', 'establecer tiempo'],
    ['som de chuva', 'rain sound', 'sonido de lluvia'],
    ['escolha uma chuva pra tocar em loop', 'choose a rain sound to play on repeat', 'elige un sonido de lluvia para reproducir en bucle'],
    ['sem chuva', 'no rain', 'sin lluvia'],
    ['chuva suave', 'light rain', 'lluvia suave'],
    ['na janela', 'at the window', 'en la ventana'],
    ['chuva forte', 'heavy rain', 'lluvia fuerte'],
    ['chuva com raios', 'rain with thunder', 'lluvia con truenos'],
    ['volume da chuva', 'rain volume', 'volumen de la lluvia'],
    ['Iniciar Contador', 'Start timer', 'Iniciar temporizador'],
    ['Nova Playlist', 'New Playlist', 'Nueva lista'],
    ['Nome da Playlist', 'Playlist name', 'Nombre de la lista'],
    ['Cor de Destaque', 'Accent color', 'Color de acento'],
    ['Capa da playlist', 'Playlist cover', 'Portada de la lista'],
    ['Sons da Playlist', 'Playlist tracks', 'Pistas de la lista'],
    ['sons selecionados', 'selected tracks', 'pistas seleccionadas'],
    ['Cancelar', 'Cancel', 'Cancelar'],
    ['Criar', 'Create', 'Crear'],
    ['receita', 'recipe', 'receta'],
    ['zerar marcações', 'clear checks', 'borrar marcas'],
    ['ingredientes', 'ingredients', 'ingredientes'],
    ['modo de preparo', 'instructions', 'preparación'],
    ['editar receita', 'edit recipe', 'editar receta'],
    ['apagar', 'delete', 'eliminar'],
    ['Nova Receitinha', 'New Recipe', 'Nueva receta'],
    ['Nome da Receita', 'Recipe name', 'Nombre de la receta'],
    ['Etiqueta', 'Category', 'Categoría'],
    ['Descrição', 'Description', 'Descripción'],
    ['Ingredientes', 'Ingredients', 'Ingredientes'],
    ['um por linha ‧ nome: quantidade', 'one per line · name: amount', 'uno por línea · nombre: cantidad'],
    ['Modo de Preparo', 'Instructions', 'Preparación'],
    ['um passo por linha', 'one step per line', 'un paso por línea'],
    ['Foto da Receita', 'Recipe photo', 'Foto de la receta'],
    ['opcional', 'optional', 'opcional'],
    ['escolher foto', 'choose photo', 'elegir foto'],
    ['remover', 'remove', 'quitar'],
    ['restaurar original', 'restore original', 'restaurar original'],
    ['Salvar Receitinha', 'Save recipe', 'Guardar receta'],
    ['trazer pro moodboard', 'add to moodboard', 'añadir al moodboard'],
    ['importar do pinterest', 'import from Pinterest', 'importar de Pinterest'],
    ['criar pasta', 'create folder', 'crear carpeta'],
    ['nova pasta', 'new folder', 'nueva carpeta'],
    ['sincronizar pinterest', 'sync Pinterest', 'sincronizar Pinterest'],
    ['pastas', 'folders', 'carpetas'],
    ['nenhuma pasta oculta ainda', 'no hidden folders yet', 'todavía no hay carpetas ocultas'],
    ['limpar busca', 'clear search', 'borrar búsqueda'],
    ['buscar adesivo...', 'search stickers...', 'buscar pegatinas...'],
    ['todos', 'all', 'todos'],
    ['fofos', 'cute', 'tiernos'],
    ['bichinhos', 'animals', 'animalitos'],
    ['comidinhas', 'food', 'comiditas'],
    ['natureza', 'nature', 'naturaleza'],
    ['variados', 'miscellaneous', 'variados'],
    ['meu calendário', 'my calendar', 'mi calendario'],
    ['do seu jeitinho', 'make it yours', 'a tu manera'],
    ['fundo', 'background', 'fondo'],
    ['detalhe', 'detail', 'detalle'],
    ['minha foto', 'my photo', 'mi foto'],
    ['tirar foto', 'remove photo', 'quitar foto'],
    ['quadradinhos', 'day tiles', 'cuadraditos'],
    ['quadrado', 'square', 'cuadrado'],
    ['linha', 'line', 'línea'],
    ['número', 'number', 'número'],
    ['letra', 'letter', 'letra'],
    ['domingo vermelho', 'red Sundays', 'domingos en rojo'],
    ['voltar ao padrão', 'restore defaults', 'restablecer valores'],
    ['adesivos', 'stickers', 'pegatinas'],
    ['colar no calendário', 'add to calendar', 'pegar en el calendario'],
    ['tarefinhas do dia', 'daily tasks', 'tareas del día'],
    ['cada linha vira uma tarefinha colorida no dia ⋆', 'each line becomes a colorful task for the day ⋆', 'cada línea se convierte en una tarea colorida del día ⋆'],
    ['a carinha do dia ⋆', 'today’s mood ⋆', 'el ánimo del día ⋆'],
    ['evento de vários dias ⋆', 'multi-day event ⋆', 'evento de varios días ⋆'],
    ['escolher foto', 'choose photo', 'elegir foto'],
    ['deixar pra lá', 'never mind', 'cancelar'],
    ['guardar ♡', 'save ♡', 'guardar ♡'],
    ['personalizar o calendário', 'customize calendar', 'personalizar calendario'],
    ['adesivos do calendário', 'calendar stickers', 'pegatinas del calendario'],
    ['diminuir calendário', 'zoom out', 'alejar calendario'],
    ['aumentar calendário', 'zoom in', 'ampliar calendario'],
    ['sem carinha', 'no mood', 'sin estado de ánimo'],
    ['nenhuma fotinha ainda ⋆', 'no photo yet ⋆', 'todavía no hay foto ⋆'],
    ['carregando adesivos...', 'loading stickers...', 'cargando pegatinas...'],
    ['abrindo a gavetinha...', 'opening the sticker drawer...', 'abriendo el cajón de pegatinas...'],
    ['meu script principal', 'my main script', 'mi guion principal'],
    ['novo script', 'new script', 'nuevo guion'],
    ['sem título', 'untitled', 'sin título'],
    ['copiar texto', 'copy text', 'copiar texto'],
    ['escreva ou cole seu script estilo notion aqui...', 'write or paste your Notion-style script here...', 'escribe o pega aquí tu guion estilo Notion...'],
    ['aumentar tela', 'expand view', 'ampliar pantalla'],
    ['esconder o cabeçalho e ampliar o script', 'hide the header and expand the script', 'ocultar el encabezado y ampliar el guion'],
    ['voltar à visualização normal', 'return to normal view', 'volver a la vista normal'],
    ['lembretes', 'reminders', 'recordatorios'],
    ['aparência dos emojis', 'emoji appearance', 'apariencia de los emojis'],
    ['escolha como eles aparecem no aplicativo', 'choose how they look in the app', 'elige cómo se ven en la aplicación'],
    ['cores dos tópicos', 'section colors', 'colores de las secciones'],
    ['escolha uma cor para cada área do aplicativo', 'choose a color for each area of the app', 'elige un color para cada sección de la aplicación'],
    ['biblioteca', 'library', 'biblioteca'],
    ['afirmações', 'affirmations', 'afirmaciones'],
    ['receitas', 'recipes', 'recetas'],
    ['livros', 'books', 'libros'],
    ['chuva e contador', 'rain and timer', 'lluvia y temporizador'],
    ['moodboard', 'moodboard', 'moodboard'],
    ['scripts', 'scripts', 'guiones'],
    ['calendário', 'calendar', 'calendario'],
    ['nome do lembrete', 'reminder name', 'nombre del recordatorio'],
    ['mensagem', 'message', 'mensaje'],
    ['horário', 'time', 'hora'],
    ['repetir em', 'repeat on', 'repetir los días'],
    ['cancelar', 'cancel', 'cancelar'],
    ['salvar lembrete', 'save reminder', 'guardar recordatorio'],
    ['seus lembretes', 'your reminders', 'tus recordatorios'],
    ['seus dados, sempre com você', 'your data, always with you', 'tus datos, siempre contigo'],
    ['exportar backup', 'export backup', 'exportar copia de seguridad'],
    ['importar backup', 'import backup', 'importar copia de seguridad'],
    ['guarde o arquivo em um lugar seguro. importar um backup substitui os dados atuais.', 'keep the file somewhere safe. importing a backup replaces your current data.', 'guarda el archivo en un lugar seguro. importar una copia sustituye los datos actuales.'],
    ['atualizar o app', 'update app', 'actualizar la app'],
    ['voz padrão do aparelho', 'device default voice', 'voz predeterminada del dispositivo'],
    ['a leitura em voz alta não está disponível neste navegador', 'read-aloud is not available in this browser', 'la lectura en voz alta no está disponible en este navegador'],
    ['reprodução pausada', 'playback paused', 'reproducción pausada'],
    ['sessão concluída · descanse no sentimento do desejo realizado', 'session complete · rest in the feeling of your wish fulfilled', 'sesión completada · descansa en la sensación de tu deseo cumplido'],
    ['não consegui salvar essa cor. tente novamente', 'could not save this color. please try again', 'no se pudo guardar este color. inténtalo de nuevo'],
    ['não consegui salvar essa preferência', 'could not save this preference', 'no se pudo guardar esta preferencia'],
    ['não consegui salvar esse lembrete', 'could not save this reminder', 'no se pudo guardar este recordatorio'],
    ['não consegui abrir essa foto', 'could not open this photo', 'no se pudo abrir esta foto'],
    ['não consegui salvar a playlist. tente novamente', 'could not save the playlist. please try again', 'no se pudo guardar la lista. inténtalo de nuevo'],
    ['playlist apagada', 'playlist deleted', 'lista eliminada'],
    ['playlist criada ‧°', 'playlist created ‧°', 'lista creada ‧°'],
    ['não consegui apagar a playlist. ela continua salva', 'could not delete the playlist. it is still saved', 'no se pudo eliminar la lista. sigue guardada'],
    ['não consegui salvar as alterações dos scripts. faça um backup e libere espaço no aparelho', 'could not save script changes. back up your data and free up device storage', 'no se pudieron guardar los cambios del guion. haz una copia de seguridad y libera espacio en el dispositivo'],
    ['dia guardado ♡', 'day saved ♡', 'día guardado ♡'],
    ['dia limpinho ♡', 'day cleared ♡', 'día limpio ♡'],
    ['evento guardado ♡', 'event saved ♡', 'evento guardado ♡'],
    ['não consegui salvar o evento. tente novamente', 'could not save the event. please try again', 'no se pudo guardar el evento. inténtalo de nuevo'],
    ['não consegui excluir o evento. ele continua salvo', 'could not delete the event. it is still saved', 'no se pudo eliminar el evento. sigue guardado'],
    ['não consegui abrir Calendar', 'could not open Calendar', 'no se pudo abrir Calendar'],
    ['recarregue a página. se continuar, me avise.', 'reload the page. if it continues, let me know.', 'recarga la página. si continúa, avísame.'],
    ['marcações zeradas ‧°', 'checks cleared ‧°', 'marcas borradas ‧°'],
    ['receita apagada', 'recipe deleted', 'receta eliminada'],
    ['dá um nome pra receitinha primeiro', 'give your recipe a name first', 'ponle un nombre a la receta primero'],
    ['escreve pelo menos um ingrediente', 'add at least one ingredient', 'escribe al menos un ingrediente'],
    ['receitinha guardada ‧°', 'recipe saved ‧°', 'receta guardada ‧°'],
    ['receitinha atualizada ‧°', 'recipe updated ‧°', 'receta actualizada ‧°'],
    ['receitinha restaurada ‧°', 'recipe restored ‧°', 'receta restaurada ‧°'],
    ['a capa precisa ter até 15 MB', 'the cover must be up to 15 MB', 'la portada debe pesar hasta 15 MB'],
    ['não consegui atualizar essa capa', 'could not update this cover', 'no se pudo actualizar esta portada'],
    ['importe um áudio ou crie uma playlist para começar', 'import audio or create a playlist to get started', 'importa un audio o crea una lista para empezar'],
    ['importe alguns áudios antes de montar uma playlist', 'import some audio files before creating a playlist', 'importa algunos audios antes de crear una lista'],
    ['escolha pelo menos um som', 'choose at least one track', 'elige al menos una pista'],
    ['dá um nome pra playlist primeiro', 'give your playlist a name first', 'ponle un nombre a la lista primero'],
    ['essa playlist ainda está vazia', 'this playlist is still empty', 'esta lista todavía está vacía'],
    ['playlist ainda não tem sons', 'this playlist has no tracks yet', 'esta lista todavía no tiene pistas'],
    ['adicionada à fila ♡', 'added to queue ♡', 'añadida a la cola ♡'],
    ['áudio atualizado ‧°', 'audio updated ‧°', 'audio actualizado ‧°'],
    ['áudio apagado', 'audio deleted', 'audio eliminado'],
    ['voltou ao padrão', 'restored to default', 'restaurado al valor predeterminado'],
    ['nenhum áudio encontrado', 'no audio found', 'no se encontró ningún audio'],
    ['não consegui abrir essa pasta', 'could not open this folder', 'no se pudo abrir esta carpeta'],
    ['nenhuma pasta encontrada', 'no folders found', 'no se encontraron carpetas'],
    ['nenhum adesivo encontrado', 'no stickers found', 'no se encontraron pegatinas'],
    ['não consegui salvar os adesivos. o armazenamento pode estar cheio.', 'could not save stickers. storage may be full.', 'no se pudieron guardar las pegatinas. puede que no haya espacio.'],
    ['importar um epub, pdf ou txt pra ler no cantinho', 'import an EPUB, PDF, or TXT to read in your cozy corner', 'importa un EPUB, PDF o TXT para leer en tu rincón'],
    ['sua estante está vazia', 'your bookshelf is empty', 'tu estantería está vacía'],
    ['livro sem nome', 'untitled book', 'libro sin título'],
    ['página anterior', 'previous page', 'página anterior'],
    ['próxima página', 'next page', 'página siguiente'],
    ['progresso de leitura', 'reading progress', 'progreso de lectura'],
    ['índice', 'contents', 'índice'],
    ['páginas marcadas', 'bookmarks', 'páginas marcadas'],
    ['marcar texto', 'highlight text', 'marcar texto'],
    ['marcar', 'highlight', 'marcar'],
    ['criar mais uma cor', 'add another color', 'crear otro color'],
    ['fechar painel', 'close panel', 'cerrar panel'],
    ['buscar adesivo', 'search stickers', 'buscar pegatinas'],
    ['mês anterior', 'previous month', 'mes anterior'],
    ['próximo mês', 'next month', 'próximo mes'],
    ['adicionar', 'add', 'añadir'],
    ['até', 'until', 'hasta'],
    ['foto do dia', 'photo of the day', 'foto del día'],
    ['tirar', 'remove', 'quitar'],
    ['na frente', 'bring forward', 'traer al frente'],
    ['fundo do calendário', 'calendar background', 'fondo del calendario'],
    ['estilo dos quadradinhos', 'day tile style', 'estilo de los cuadros'],
    ['cor do evento', 'event color', 'color del evento'],
    ['nome do evento', 'event name', 'nombre del evento'],
    ['último dia do evento', 'last day of the event', 'último día del evento'],
    ['buscar adesivo...', 'search stickers...', 'buscar pegatinas...'],
    ['copiar texto', 'copy text', 'copiar texto'],
    ['nenhum adesivo encontrado', 'no stickers found', 'no se encontraron pegatinas'],
    ['beta disponível ‧ atualizar', 'beta available ‧ update', 'beta disponible ‧ actualizar'],
    ['nova atualização encontrada!', 'new update found!', '¡nueva actualización disponible!'],
    ['não consegui abrir as permissões do android', 'could not open Android permissions', 'no se pudieron abrir los permisos de Android'],
    ['preparando...', 'preparing...', 'preparando...'],
    ['backup pronto! escolha onde guardar ou enviar 𖹭', 'backup ready! choose where to save or send it 𖹭', '¡copia lista! elige dónde guardarla o enviarla 𖹭'],
    ['download do backup iniciado 𖹭', 'backup download started 𖹭', 'descarga de la copia iniciada 𖹭'],
    ['não consegui criar o backup', 'could not create the backup', 'no se pudo crear la copia de seguridad'],
    ['lendo arquivo...', 'reading file...', 'leyendo archivo...'],
    ['mostrar na tela inicial (Avulsas)', 'show on the home screen (Avulsas)', 'mostrar en la pantalla de inicio (Avulsas)'],
    ['adicionar à fila', 'add to queue', 'añadir a la cola'],
    ['mais opções', 'more options', 'más opciones'],
    ['mover para estante', 'move to bookshelf', 'mover a la estantería'],
    ['sem estante', 'no bookshelf', 'sin estantería'],
    ['+ nova estante', '+ new bookshelf', '+ nueva estantería'],
    ['trocar capa', 'change cover', 'cambiar portada'],
    ['editar informações', 'edit details', 'editar información'],
    ['remover livro', 'remove book', 'eliminar libro'],
    ['Ajustar capa', 'Adjust cover', 'Ajustar portada'],
    ['Ajuste o zoom para enquadrar a imagem no formato do livro.', 'Adjust the zoom to fit the image to the book cover.', 'Ajusta el zoom para encuadrar la imagen en el formato del libro.'],
    ['Usar esta capa', 'Use this cover', 'Usar esta portada'],
    ['Zoom', 'Zoom', 'Zoom'],
    ['capa atualizada ♡', 'cover updated ♡', 'portada actualizada ♡'],
    ['escolha uma imagem para a capa', 'choose an image for the cover', 'elige una imagen para la portada'],
    ['a imagem precisa ter até 15 MB', 'the image must be 15 MB or smaller', 'la imagen debe tener un máximo de 15 MB'],
    ['não consegui salvar essa capa', 'could not save this cover', 'no se pudo guardar esta portada'],
    ['livro removido da estante ♡', 'book removed from bookshelf ♡', 'libro quitado de la estantería ♡'],
    ['Lei da Suposição & Edward Art', 'Law of Assumption & Edward Art', 'Ley de la Asunción y Edward Art'],
    ['O sono é o momento sagrado onde a mente racional se rende à certeza do desejo já cumprido. Descanse sentindo que você já é.', 'Sleep is the sacred moment when the rational mind surrenders to the certainty of a fulfilled desire. Rest in the feeling that you already are.', 'El sueño es el momento sagrado en el que la mente racional se rinde a la certeza del deseo cumplido. Descansa sintiendo que ya eres.'],
    ['Ouvir Afirmação', 'Listen to affirmation', 'Escuchar afirmación'],
    ['Próxima Afirmação', 'Next affirmation', 'Siguiente afirmación'],
    ['0 afirmações selecionadas', '0 affirmations selected', '0 afirmaciones seleccionadas'],
    ['epub, pdf, txt e threads do twitter ‧ leitura sem distração, com cheirinho de kindle', 'epub, pdf, txt and Twitter threads ‧ distraction-free reading with a Kindle feel', 'epub, pdf, txt e hilos de Twitter ‧ lectura sin distracciones, al estilo Kindle'],
    ['cola o link e lê sem anúncios, sem distração, guardadinho offline', 'paste the link and read ad-free, distraction-free, saved offline', 'pega el enlace y lee sin anuncios ni distracciones, guardado sin conexión'],
    ['puxa uma pasta pública do pinterest, uma pasta do computador ou só algumas imagens.', 'import a public Pinterest board, a computer folder or just a few images.', 'importa un tablero público de Pinterest, una carpeta del ordenador o solo algunas imágenes.'],
    ['abre a pasta no pinterest (não um pin) → ⋯ → compartilhar → copiar link. pode colar o link completo, o', 'open the board on Pinterest (not an individual pin) → ⋯ → share → copy link. You can paste the full link, the', 'abre el tablero en Pinterest (no un pin) → ⋯ → compartir → copiar enlace. Puedes pegar el enlace completo, el'],
    ['da pasta ou até o textinho do compartilhamento — eu acho o link no meio.', 'board link or even the share text — I will find the link in it.', 'del tablero o incluso el texto compartido: encontraré el enlace.'],
    ['no navegador o pinterest às vezes bloqueia ou limita a 25 pins; no app do computador vem todos e dá pra conectar sua conta.', 'in a browser, Pinterest may block or limit imports to 25 pins; the desktop app can import all pins and connect your account.', 'en el navegador, Pinterest a veces bloquea o limita la importación a 25 pines; la app de escritorio puede importar todos y conectar tu cuenta.'],
    ['dá pra escolher várias de uma vez', 'you can select several at once', 'puedes seleccionar varias a la vez'],
    ['atualizações beta', 'beta updates', 'actualizaciones beta'],
    ['canal beta público 𖹭', 'public beta channel 𖹭', 'canal beta público 𖹭'],
    ['acompanhe as novidades, correções e versões de teste do Sleep My Angel. atualize por cima, sem desinstalar.', 'follow Sleep My Angel news, fixes and test versions. Install updates over your current app without uninstalling.', 'sigue las novedades, correcciones y versiones de prueba de Sleep My Angel. Actualiza sin desinstalar.'],
    ['toque em verificar pra procurar uma versão nova.', 'tap check to look for a new version.', 'toca en comprobar para buscar una nueva versión.'],
    ['baixar atualização', 'download update', 'descargar actualización'],
    ['o nome e o autor aparecem na estante e no leitor. as suas anotações e o progresso continuam salvos.', 'the title and author appear on the bookshelf and in the reader. Your notes and reading progress stay saved.', 'el título y el autor aparecen en la estantería y en el lector. Tus notas y el progreso siguen guardados.'],
    ['Editar Áudio', 'Edit audio', 'Editar audio'],
    ['▣ usar vídeo', '▣ use video', '▣ usar vídeo'],
    ['use uma imagem, adesivo, GIF animado ou vídeo curtinho. a mídia fica salva no seu aparelho.', 'use an image, sticker, animated GIF or short video. The media is saved on your device.', 'usa una imagen, pegatina, GIF animado o vídeo corto. El contenido se guarda en tu dispositivo.'],
    ['Nome do Áudio', 'Audio name', 'Nombre del audio'],
    ['áudio do app', 'app audio', 'audio de la app'],
    ['↻ trocar áudio', '↻ replace audio', '↻ cambiar audio'],
    ['Restaurar padrão', 'Restore default', 'Restaurar predeterminado'],
    ['Nova Afirmação da Suposição', 'New Law of Assumption affirmation', 'Nueva afirmación de la Ley de la Asunción'],
    ['Afirmação / Sentimento', 'Affirmation / Feeling', 'Afirmación / Sentimiento'],
    ['é só tocar em “enviar avaliação”. se der algum problema, use o e-mail ou copie as respostas e mande pra kauancosta507@gmail.com.', 'just tap “submit review”. If something goes wrong, use email or copy your answers and send them to kauancosta507@gmail.com.', 'solo toca en “enviar opinión”. Si ocurre algún problema, usa el correo o copia tus respuestas y envíalas a kauancosta507@gmail.com.'],
    ['avulsas', 'Standalone', 'Sueltas'],
    ['+ avulsas', '+ standalone', '+ sueltas'],
    ['− avulsas', '− standalone', '− sueltas'],
    ['adicionado às avulsas ♡', 'added to standalone ♡', 'añadido a sueltas ♡'],
    ['removido das avulsas ♡', 'removed from standalone ♡', 'quitado de sueltas ♡'],
    ['+ nova estante', '+ new shelf', '+ nueva estantería'],
    ['todas as estantes', 'all shelves', 'todas las estanterías'],
    ['sem estante', 'unshelved', 'sin estantería'],
    ['Estante', 'Shelf', 'Estantería'],
    ['ajustar enquadramento da capa', 'adjust cover framing', 'ajustar encuadre de portada'],
    ['filtrar estantes', 'filter shelves', 'filtrar estanterías'],
    ['nome da nova estante', 'new shelf name', 'nombre de la nueva estantería'],
    ['criar estante', 'create shelf', 'crear estantería'],
    ['sua estante está vazia', 'your bookshelf is empty', 'tu estantería está vacía'],
    ['importe um epub, pdf ou txt pra ler no cantinho', 'import an epub, pdf or txt to read in your cozy corner', 'importa un epub, pdf o txt para leer en tu rincón'],
    ['livrinho', 'little book', 'librito'],
    ['livrinhos', 'little books', 'libritos'],
    ['toque na capa pra abrir', 'tap a cover to open', 'toca la portada para abrir'],
    ['capa atualizada ‧°', 'cover updated ‧°', 'portada actualizada ‧°'],
    ['chuva com raios', 'rain with thunder', 'lluvia con truenos'],
    ['Corvo Seco', 'Corvo Seco', 'Corvo Seco'],
    ['avulsas', 'standalone', 'sueltas'],
    ['Salgados', 'Savory', 'Salados'],
    ['salgado', 'savory', 'salado'],
    ['salgados', 'savory', 'salados'],
    ['Editar Playlist', 'Edit Playlist', 'Editar lista'],
    ['Salvar alterações', 'Save changes', 'Guardar cambios'],
    ['editar músicas da playlist', 'edit playlist tracks', 'editar pistas de la lista'],
    ['editar nome e adicionar áudios', 'edit name and add audio', 'editar nombre y añadir audios'],
    ['playlist atualizada ♡', 'playlist updated ♡', 'lista actualizada ♡'],
    ['cheesecake de morango no potinho', 'strawberry cheesecake jars', 'cheesecake de fresa en vasitos'],
    ['pudim de morango', 'strawberry pudding', 'flan de fresa'],
    ['mini pizzas', 'mini pizzas', 'mini pizzas'],
    ['mini pavlova', 'mini pavlovas', 'mini pavlovas'],
    ['leite de morango', 'strawberry milk', 'leche de fresa'],
    ['pão de queijo caseiro', 'Brazilian cheese bread', 'pan de queso brasileño'],
    ['ajustes', 'settings', 'ajustes'],
    ['aparência', 'appearance', 'apariencia'],
    ['dados', 'data', 'datos'],
    ['trocar thumb', 'change thumbnail', 'cambiar miniatura'],
    ['thumb atualizada ♡', 'thumbnail updated ♡', 'miniatura actualizada ♡'],
    ['use uma imagem jpg, png, webp, gif ou avif', 'use a JPG, PNG, WebP, GIF or AVIF image', 'usa una imagen JPG, PNG, WebP, GIF o AVIF'],
    ['não consegui salvar essa thumb. confira o espaço disponível.', 'could not save this thumbnail. Check the available space.', 'no se pudo guardar esta miniatura. Revisa el espacio disponible.'],
    ['não consegui salvar a thumb. tente novamente', 'could not save the thumbnail. Try again.', 'no se pudo guardar la miniatura. Inténtalo de nuevo.']

  ];

  const translations = { 'pt-BR': {}, en: {}, es: {} };
  entries.forEach(function (entry) {
    translations['pt-BR'][entry[0]] = entry[0];
    translations.en[entry[0]] = entry[1];
    translations.es[entry[0]] = entry[2];
    translations.en[entry[1]] = entry[1];
    translations.es[entry[1]] = entry[2];
    translations['pt-BR'][entry[1]] = entry[0];
    translations['pt-BR'][entry[2]] = entry[0];
    translations.en[entry[2]] = entry[1];
    translations.es[entry[2]] = entry[2];
  });

  function language() {
    const saved = SMA.readText(STORAGE_KEY, 'pt-BR');
    return saved === 'en' || saved === 'es' ? saved : 'pt-BR';
  }

  function translateText(value, lang) {
    const clean = value.trim();
    if (!clean || !translations[lang][clean]) return value;
    const translated = translations[lang][clean];
    return value.replace(clean, translated);
  }

  function translateElement(element, lang) {
    if (!element || element.nodeType !== 1) return;
    if (element.matches('select, option, script, style, [contenteditable="true"], [data-no-translate]')) return;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      const parent = node.parentElement;
      if (!parent || parent.closest('input, textarea, select, option, script, style, [contenteditable="true"], [data-no-translate]')) return;
      node.nodeValue = translateText(node.nodeValue, lang);
    });
    const elements = [element].concat(Array.from(element.querySelectorAll('*')));
    elements.forEach(function (item) {
      if (item.matches('select, option, script, style, [contenteditable="true"], [data-no-translate]')) return;
      ['placeholder', 'title', 'aria-label'].forEach(function (attribute) {
        if (!item.hasAttribute(attribute)) return;
        const current = item.getAttribute(attribute);
        const next = translateText(current, lang);
        if (next !== current) item.setAttribute(attribute, next);
      });
    });
  }

  function apply(lang) {
    const selected = lang === 'en' || lang === 'es' ? lang : 'pt-BR';
    document.documentElement.lang = selected;
    document.documentElement.dataset.language = selected;
    translateElement(document.body, selected);
    document.querySelectorAll('select option').forEach(function (option) {
      const next = translateText(option.textContent || '', selected);
      if (next !== option.textContent) option.textContent = next;
    });
    const date = document.getElementById('date-text');
    if (date) {
      const locale = selected === 'en' ? 'en-US' : selected === 'es' ? 'es-ES' : 'pt-BR';
      const formatted = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
      date.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
    }
    const picker = document.getElementById('sma-language-select');
    if (picker) picker.value = selected;
    if (window.SMA && SMA.PersonalPlanner && typeof SMA.PersonalPlanner.refreshLanguage === 'function') SMA.PersonalPlanner.refreshLanguage();
  }

  function setLanguage(lang) {
    const selected = lang === 'en' || lang === 'es' ? lang : 'pt-BR';
    if (!SMA.writeText(STORAGE_KEY, selected)) {
      SMA.toast('não consegui salvar essa preferência', 'error');
      return;
    }
    apply(selected);
  }

  const observer = new MutationObserver(function (records) {
    const lang = language();
    records.forEach(function (record) {
      record.addedNodes.forEach(function (node) {
        if (node.nodeType === 3) {
          const parent = node.parentElement;
          if (parent && !parent.closest('input, textarea, select, option, script, style, [contenteditable="true"], [data-no-translate]')) {
            node.nodeValue = translateText(node.nodeValue, lang);
          }
        } else if (node.nodeType === 1) {
          if (node.matches('option')) node.textContent = translateText(node.textContent || '', lang);
          translateElement(node, lang);
          node.querySelectorAll && node.querySelectorAll('option').forEach(function (option) {
            option.textContent = translateText(option.textContent || '', lang);
          });
        }
      });
    });
  });

  SMA.I18n = {
    language: language,
    setLanguage: setLanguage,
    translate: function (value) { return translateText(String(value), language()); },
    refresh: function () { apply(language()); }
  };

  observer.observe(document.documentElement, { childList: true, subtree: true });
  apply(language());
})();