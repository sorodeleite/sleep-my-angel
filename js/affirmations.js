(function () {
  const SMA = window.SMA;

  const CUSTOM_KEY = 'sma_affirmations_custom';

  const DEFAULTS = [
    {
      quote: 'Não peça a ninguém lá fora. A sua imaginação é Deus em ação. Ao deitar a cabeça no travesseiro, aceite plenamente a sensação de que o que você quer já existe.',
      author: 'Edward Art ‧ O Criador Interior'
    },
    {
      quote: 'O sono não é um esquecimento; é a entrada sagrada no templo da sua imaginação. O que você aceita como verdade ao adormecer floresce no seu mundo físico.',
      author: 'Edward Art ‧ Descanse no Fim'
    },
    {
      quote: 'Eu já sou. Eu não preciso lutar, provar nada ou esperar. Toda a realidade se curva diante da minha aceitação interna.',
      author: 'Neville Goddard'
    },
    {
      quote: 'A paz que eu sinto nesta cama agora é a mesma paz de quem já tem tudo aquilo que ama.',
      author: 'Sleep Angel'
    },
    {
      quote: 'Sinta o alívio. Esse é o segredo de Edward Art: não se trata de força, mas da doçura do alívio.',
      author: 'Edward Art'
    }
  ];

  let quotes = [];
  let activeIndex = 0;
  let elements = {};
  let playlists = [];
  let selectedQuotes = [];
  let playback = null;
  let availableVoices = [];
  let playlistCoverFile = null;
  let playlistCoverPreviewUrl = '';
  let affirmationVolume = SMA.readJSON('sma_affirmation_volume', 1);

  function tr(pt, en, es) {
    const lang = SMA.I18n && SMA.I18n.language ? SMA.I18n.language() : 'pt-BR';
    if (lang === 'en') return en;
    if (lang === 'es') return es;
    return pt;
  }

  function normalize(item) {
    return {
      quote: String(item.quote || '').trim(),
      author: String(item.author || 'Meu Eu Ideal').trim() || 'Meu Eu Ideal'
    };
  }

  function load() {
    const saved = SMA.readJSON('user_affirmations', null);
    const custom = SMA.readText(CUSTOM_KEY, '') === '1';
    if (Array.isArray(saved) && (saved.length > 0 || custom)) {
      return saved.map(normalize).filter(function (item) {
        return item.quote.length > 0;
      });
    }
    return DEFAULTS.slice();
  }

  function saveQuotes() {
    if (!SMA.writeJSON('user_affirmations', quotes)) return false;
    SMA.writeText(CUSTOM_KEY, '1');
    return true;
  }

  function loadPlaylists() {
    const saved = SMA.readJSON('user_affirmation_playlists', []);
    if (!Array.isArray(saved)) return [];
    return saved.map(function (playlist, index) {
      return {
        id: String(playlist.id || ('playlist-' + index)),
        name: String(playlist.name || 'minha playlist').trim().slice(0, 50),
        cover: '',
        coverMediaId: String(playlist.coverMediaId || ''),
        items: Array.isArray(playlist.items) ? playlist.items.map(normalize).filter(function (item) {
          return item.quote.length > 0;
        }) : []
      };
    }).filter(function (playlist) { return playlist.items.length > 0; });
  }

  function savePlaylists() {
    return SMA.writeJSON('user_affirmation_playlists', playlists);
  }

  function getVoices() {
    if (window.SleepTTS) {
      try {
        availableVoices = JSON.parse(window.SleepTTS.getVoices() || '[]').map(function (voice) {
          return { voiceURI: voice.id, name: voice.name, lang: voice.lang, native: true };
        });
      } catch (error) {
        availableVoices = [];
      }
    } else if ('speechSynthesis' in window) {
      availableVoices = window.speechSynthesis.getVoices() || [];
    } else {
      return [];
    }
    const select = elements.voice;
    if (!select) return availableVoices;

    const savedVoice = SMA.readJSON('sma_affirmation_voice', '__default__');
    const previous = select.value || savedVoice;
    const portuguese = availableVoices.filter(function (voice) {
      return voice.lang && voice.lang.toLowerCase().startsWith('pt');
    });
    const options = portuguese.length ? portuguese : availableVoices;
    select.textContent = '';

    const defaultOption = document.createElement('option');
    defaultOption.value = '__default__';
    defaultOption.textContent = tr('voz padrão do aparelho', 'device default voice', 'voz predeterminada del dispositivo');
    select.appendChild(defaultOption);

    options.forEach(function (voice) {
      const option = document.createElement('option');
      option.value = voice.voiceURI;
      option.textContent = voice.name + (voice.lang ? ' · ' + voice.lang : '');
      select.appendChild(option);
    });

    const hasPrevious = Array.from(select.options).some(function (option) {
      return option.value === previous;
    });
    select.value = hasPrevious ? previous : '__default__';
    if (!hasPrevious && previous !== '__default__') {
      SMA.writeJSON('sma_affirmation_voice', '__default__');
    }
    return availableVoices;
  }

  function selectedVoice() {
    const value = elements.voice && elements.voice.value;
    if (!value || value === '__default__') return null;
    return availableVoices.find(function (voice) { return voice.voiceURI === value; }) || null;
  }

  function speak(text, onEnd) {
    const cleanText = String(text).replace(/^“|”$/g, '');

    if (window.SleepTTS) {
      const nativeTts = window.SleepTTS;
      let readyAttempts = 0;

      const startNativeSpeech = function () {
        if (!nativeTts.isReady()) {
          readyAttempts += 1;
          if (readyAttempts <= 40) {
            setTimeout(startNativeSpeech, 250);
          } else {
            SMA.toast('o serviço de voz do Android não conseguiu iniciar. Verifique se há um mecanismo de síntese de voz instalado nas configurações do aparelho');
            if (playback) stopPlayback('não foi possível iniciar a leitura em voz alta');
          }
          return;
        }

        getVoices();
        const voice = selectedVoice();
        try {
          nativeTts.stop();
          nativeTts.speak(cleanText, voice ? voice.voiceURI : '', Math.max(0, Math.min(1, affirmationVolume)));
        } catch (error) {
          SMA.toast('não foi possível iniciar a leitura em voz alta');
          if (playback) stopPlayback('falha ao iniciar a leitura em voz alta');
          return;
        }

        if (typeof onEnd === 'function') {
          let elapsed = 0;
          let started = false;
          const monitor = setInterval(function () {
            elapsed += 150;
            let speaking = false;
            try { speaking = nativeTts.isSpeaking(); } catch (error) { }
            if (speaking) started = true;

            if (started && !speaking) {
              clearInterval(monitor);
              if (playback) onEnd();
            } else if ((!started && elapsed >= 20000) || elapsed >= 300000) {
              clearInterval(monitor);
              if (playback) stopPlayback('a leitura em voz alta não respondeu. Tente novamente');
            }
          }, 150);
          if (playback) playback.nativeMonitor = monitor;
        }
      };

      startNativeSpeech();
      return;
    }

    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      SMA.toast('a leitura em voz alta não está disponível neste navegador');
      if (playback) stopPlayback('leitura em voz alta indisponível');
      return;
    }

    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    getVoices();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voice = selectedVoice();
    utterance.lang = voice && voice.lang ? voice.lang : 'pt-BR';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = Math.max(0, Math.min(1, affirmationVolume));
    if (voice) utterance.voice = voice;

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = function () {
        if (playback) stopPlayback('não foi possível continuar a leitura em voz alta');
      };
    }
    synthesis.speak(utterance);
  }

  function stopPlayback(message) {
    if (playback && playback.interval) clearInterval(playback.interval);
    if (playback && playback.nextTimeout) clearTimeout(playback.nextTimeout);
    if (playback && playback.nativeMonitor) clearInterval(playback.nativeMonitor);
    playback = null;
    if (window.SleepTTS) window.SleepTTS.stop();
    else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (elements.stop) elements.stop.hidden = true;
    if (elements.status) elements.status.textContent = message || tr('reprodução pausada', 'playback paused', 'reproducción pausada');
  }

  function updatePlaybackStatus() {
    if (!playback || !elements.status) return;
    const remaining = Math.max(0, Math.ceil((playback.endsAt - Date.now()) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, '0');
    elements.status.textContent = playback.name + ' · ' + minutes + ':' + seconds + tr(' restantes', ' remaining', ' restantes');
    if (remaining <= 0) stopPlayback(tr('sessão concluída · descanse no sentimento do desejo realizado', 'session complete · rest in the feeling of the wish fulfilled', 'sesión terminada · descansa en el sentimiento del deseo cumplido'));
  }

  function playNext() {
    if (!playback) return;
    if (Date.now() >= playback.endsAt) {
      stopPlayback(tr('sessão concluída · descanse no sentimento do desejo realizado', 'session complete · rest in the feeling of the wish fulfilled', 'sesión terminada · descansa en el sentimiento del deseo cumplido'));
      return;
    }
    const item = playback.items[playback.index % playback.items.length];
    playback.index += 1;
    activeIndex = quotes.findIndex(function (quote) {
      return quote.quote === item.quote && quote.author === item.author;
    });
    if (activeIndex >= 0) render();
    if (elements.status) {
      const remaining = Math.max(0, Math.ceil((playback.endsAt - Date.now()) / 1000));
      const position = (((playback.index - 1) % playback.items.length) + 1);
      const prefix = tr('afirmação ', 'affirmation ', 'afirmación ');
      const of = tr(' de ', ' of ', ' de ');
      elements.status.textContent = playback.name + ' · ' + prefix + position + of + playback.items.length + ' · ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
    }
    if (elements.speak && elements.speak.checked) {
      speak(item.quote, function () {
        if (playback) playNext();
      });
    } else {
      playback.nextTimeout = setTimeout(playNext, 3500);
    }
  }

  function startPlaylist(playlist) {
    if (!playlist || !playlist.items || !playlist.items.length) return;
    stopPlayback('');
    const input = elements.minutes;
    const duration = Math.max(1, Math.min(180, Number(input && input.value) || 10));
    if (input) input.value = String(duration);
    playback = {
      name: playlist.name,
      items: playlist.items.slice(),
      index: 0,
      endsAt: Date.now() + duration * 60000,
      interval: null,
      nextTimeout: null
    };
    if (elements.stop) elements.stop.hidden = false;
    playback.interval = setInterval(updatePlaybackStatus, 1000);
    playNext();
  }

  function renderPlaylists() {
    if (!elements.playlists) return;
    elements.playlists.textContent = '';
    if (!playlists.length) {
      const empty = document.createElement('p');
      empty.className = 'affirmation-playlists-empty';
      empty.textContent = tr('suas playlists salvas vão aparecer aqui', 'your saved playlists will appear here', 'tus listas guardadas aparecerán aquí');
      elements.playlists.appendChild(empty);
      return;
    }
    playlists.forEach(function (playlist, index) {
      const row = document.createElement('div');
      row.className = 'affirmation-playlist-row';
      const meta = document.createElement('div');
      meta.className = 'affirmation-playlist-meta';
      const cover = document.createElement('img');
      cover.className = 'affirmation-playlist-cover';
      cover.alt = '';
      cover.src = playlist.cover || 'assets/images/default_meditacao.jpg';
      const name = document.createElement('strong');
      name.textContent = playlist.name;
      const count = document.createElement('span');
      count.textContent = playlist.items.length === 1
        ? tr('1 afirmação', '1 affirmation', '1 afirmación')
        : playlist.items.length + tr(' afirmações', ' affirmations', ' afirmaciones');
      meta.appendChild(cover);
      meta.appendChild(name);
      meta.appendChild(count);
      const actions = document.createElement('div');
      actions.className = 'affirmation-playlist-actions';
      const changeCover = document.createElement('button');
      changeCover.type = 'button';
      changeCover.className = 'action-btn';
      changeCover.textContent = tr('✎ capa', '✎ cover', '✎ portada');
      changeCover.addEventListener('click', function () {
        const picker = elements.coverEdit;
        if (!picker) return;
        picker.dataset.playlistId = playlist.id;
        picker.click();
      });
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'btn-secondary';
      play.textContent = tr('▶ repetir', '▶ repeat', '▶ repetir');
      play.addEventListener('click', function () { startPlaylist(playlist); });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'action-btn';
      remove.textContent = '×';
      remove.setAttribute('aria-label', tr('excluir playlist ', 'delete playlist ', 'eliminar lista ') + playlist.name);
      remove.addEventListener('click', async function () {
        const removed = playlists.splice(index, 1)[0];
        if (!savePlaylists()) {
          playlists.splice(index, 0, removed);
          SMA.toast('não consegui salvar a exclusão. sua playlist continua aqui', 'error');
          return;
        }
        if (removed.coverMediaId) await SMA.audioStore.remove(removed.coverMediaId);
        renderPlaylists();
      });
      actions.appendChild(changeCover);
      actions.appendChild(play);
      actions.appendChild(remove);
      row.appendChild(meta);
      row.appendChild(actions);
      elements.playlists.appendChild(row);
    });
  }

  function render() {
    if (!elements.quote || !elements.grid) return;
    if (activeIndex < 0 || activeIndex >= quotes.length) activeIndex = 0;
    const current = quotes[activeIndex];
    elements.quote.textContent = current ? '“' + current.quote + '”' : '';
    if (elements.author) elements.author.textContent = current ? current.author : '';
    elements.grid.textContent = '';

    if (!quotes.length) {
      const empty = document.createElement('p');
      empty.className = 'affirmations-empty';
      empty.textContent = tr(
        'nenhuma afirmação por aqui. crie a sua ou restaure as padrão ♡',
        'no affirmations here yet. create your own or restore the defaults ♡',
        'no hay afirmaciones aquí. crea la tuya o restaura las predeterminadas ♡'
      );
      elements.grid.appendChild(empty);
      updateSelectedCount();
      return;
    }

    quotes.forEach(function (item, index) {
      const card = document.createElement('article');
      card.className = 'affirmation-card' + (selectedQuotes.indexOf(index) >= 0 ? ' is-selected' : '');
      const text = document.createElement('p');
      text.textContent = '“' + item.quote + '”';
      const footer = document.createElement('div');
      footer.className = 'affirmation-footer';
      const author = document.createElement('span');
      author.textContent = item.author;
      const actions = document.createElement('div');
      actions.className = 'affirmation-card-actions';
      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'action-btn affirmation-select-btn';
      select.textContent = selectedQuotes.indexOf(index) >= 0
        ? tr('✓ selecionada', '✓ selected', '✓ seleccionada')
        : '+ playlist';
      select.setAttribute('aria-pressed', selectedQuotes.indexOf(index) >= 0 ? 'true' : 'false');
      select.addEventListener('click', function () {
        const position = selectedQuotes.indexOf(index);
        if (position >= 0) selectedQuotes.splice(position, 1);
        else selectedQuotes.push(index);
        render();
        updateSelectedCount();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'action-btn is-del';
      remove.textContent = '×';
      remove.setAttribute('aria-label', tr('excluir afirmação', 'delete affirmation', 'eliminar afirmación'));
      remove.title = tr('excluir esta afirmação', 'delete this affirmation', 'eliminar esta afirmación');
      remove.addEventListener('click', function () { deleteQuote(index); });
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'action-btn';
      play.setAttribute('aria-label', tr('ouvir afirmação', 'listen to affirmation', 'escuchar afirmación'));
      play.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
      play.addEventListener('click', function () {
        activeIndex = index;
        render();
        speak(item.quote);
      });
      actions.appendChild(select);
      actions.appendChild(remove);
      actions.appendChild(play);
      footer.appendChild(author);
      footer.appendChild(actions);
      card.appendChild(text);
      card.appendChild(footer);
      elements.grid.appendChild(card);
    });
    updateSelectedCount();
  }

  function deleteQuote(index) {
    const removed = quotes[index];
    if (!removed) return;
    quotes.splice(index, 1);
    selectedQuotes = [];
    if (activeIndex >= quotes.length) activeIndex = Math.max(0, quotes.length - 1);
    if (!saveQuotes()) {
      quotes.splice(index, 0, removed);
      SMA.toast(tr('não consegui excluir essa afirmação', 'could not delete this affirmation', 'no se pudo eliminar esta afirmación'), 'error');
      return;
    }
    if (playback) stopPlayback(tr('reprodução interrompida', 'playback stopped', 'reproducción interrumpida'));
    render();
    SMA.toast(tr('afirmação excluída', 'affirmation deleted', 'afirmación eliminada'));
  }

  function restoreDefaults() {
    quotes = DEFAULTS.slice();
    selectedQuotes = [];
    activeIndex = 0;
    if (!saveQuotes()) {
      SMA.toast(tr('não consegui restaurar as afirmações', 'could not restore the affirmations', 'no se pudieron restaurar las afirmaciones'), 'error');
      return;
    }
    if (playback) stopPlayback(tr('reprodução interrompida', 'playback stopped', 'reproducción interrumpida'));
    render();
    SMA.toast(tr('afirmações padrão restauradas ♡', 'default affirmations restored ♡', 'afirmaciones predeterminadas restauradas ♡'));
  }

  function updateSelectedCount() {
    if (!elements.selectedCount) return;
    const count = selectedQuotes.length;
    elements.selectedCount.textContent = count === 0
      ? tr('0 afirmações selecionadas', '0 affirmations selected', '0 afirmaciones seleccionadas')
      : count === 1
        ? tr('1 afirmação selecionada', '1 affirmation selected', '1 afirmación seleccionada')
        : count + tr(' afirmações selecionadas', ' affirmations selected', ' afirmaciones seleccionadas');
  }


  async function savePlaylist() {
    if (!selectedQuotes.length) {
      SMA.toast(tr('selecione pelo menos uma afirmação', 'select at least one affirmation', 'selecciona al menos una afirmación'));
      return;
    }
    const nameInput = elements.playlistName;
    const name = String(nameInput && nameInput.value || '').trim() || 'minhas afirmações';
    const items = selectedQuotes.map(function (index) { return quotes[index]; }).filter(Boolean);
    if (!items.length) return;
    let coverMediaId = '';
    let cover = '';
    if (playlistCoverFile) {
      try {
        const prepared = SMA.prepareCover ? await SMA.prepareCover(playlistCoverFile) : { blob: playlistCoverFile };
        coverMediaId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
        cover = SMA.audioStore.url(coverMediaId, prepared.blob);
      } catch (error) {
        if (coverMediaId) await SMA.audioStore.remove(coverMediaId).catch(function () {});
        SMA.toast('não consegui guardar essa capa');
        return;
      }
    }
    const playlist = {
      id: 'affirmation-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name.slice(0, 50),
      cover: cover,
      coverMediaId: coverMediaId,
      items: items.map(normalize)
    };
    playlists.push(playlist);
    if (!savePlaylists()) {
      playlists.pop();
      if (coverMediaId) await SMA.audioStore.remove(coverMediaId);
      SMA.toast('não consegui salvar a playlist. seus dados continuam selecionados', 'error');
      return;
    }
    selectedQuotes = [];
    if (nameInput) nameInput.value = '';
    playlistCoverFile = null;
    if (playlistCoverPreviewUrl) URL.revokeObjectURL(playlistCoverPreviewUrl);
    playlistCoverPreviewUrl = '';
    if (elements.coverName) elements.coverName.textContent = 'capa padrão';
    if (elements.coverPreview) { elements.coverPreview.hidden = true; elements.coverPreview.textContent = ''; }
    render();
    renderPlaylists();
    SMA.toast(tr('playlist guardada ♡', 'playlist saved ♡', 'lista guardada ♡'));
  }

  function addAffirmation() {
    const textInput = SMA.select('#affirmation-text-input');
    const authorInput = SMA.select('#affirmation-author-input');
    const text = textInput.value.trim();
    if (!text) {
      SMA.toast(tr('escreve a afirmação primeiro', 'write the affirmation first', 'escribe la afirmación primero'));
      textInput.focus();
      return;
    }
    quotes.push(normalize({
      quote: text,
      author: authorInput.value.trim() || 'Meu Eu Ideal'
    }));
    if (!saveQuotes()) {
      quotes.pop();
      SMA.toast(tr('não consegui salvar a afirmação. tente novamente', 'could not save the affirmation. try again', 'no se pudo guardar la afirmación. inténtalo de nuevo'), 'error');
      return;
    }
    activeIndex = quotes.length - 1;
    textInput.value = '';
    authorInput.value = '';
    SMA.select('#modal-affirmation').classList.remove('open');
    render();
    SMA.toast(tr('afirmação guardada ‧°', 'affirmation saved ‧°', 'afirmación guardada ‧°'));
  }

  function refreshLanguage() {
    if (!elements.grid) return;
    getVoices();
    render();
    renderPlaylists();
    if (!playback && elements.status) {
      elements.status.textContent = tr('escolha uma playlist para começar', 'choose a playlist to get started', 'elige una lista para empezar');
    }
  }

  async function init() {
    elements = {
      quote: SMA.select('#active-quote'),
      author: SMA.select('#active-quote-author'),
      grid: SMA.select('#affirmations-grid'),
      playlists: SMA.select('#affirmation-playlists-list'),
      playlistName: SMA.select('#affirmation-playlist-name'),
      selectedCount: SMA.select('#affirmation-selected-count'),
      minutes: SMA.select('#affirmation-playlist-minutes'),
      speak: SMA.select('#affirmation-speak-enabled'),
      voice: SMA.select('#affirmation-voice-select'),
      volume: SMA.select('#affirmation-volume'),
      volumeValue: SMA.select('#affirmation-volume-value'),
      coverInput: SMA.select('#affirmation-playlist-cover'),
      coverEdit: SMA.select('#affirmation-playlist-cover-edit'),
      coverName: SMA.select('#affirmation-playlist-cover-name'),
      coverPreview: SMA.select('#affirmation-playlist-cover-preview'),
      status: SMA.select('#affirmation-playback-status'),
      stop: SMA.select('#btn-stop-affirmation-playlist')
    };
    if (!elements.quote || !elements.grid) return;
    quotes = load();
    playlists = loadPlaylists();
    for (const playlist of playlists) {
      if (!playlist.coverMediaId) continue;
      const record = await SMA.audioStore.get(playlist.coverMediaId);
      if (record && record.blob) playlist.cover = SMA.audioStore.url(playlist.coverMediaId, record.blob);
    }
    if (elements.volume) {
      affirmationVolume = Math.max(0, Math.min(1, Number(affirmationVolume)));
      elements.volume.value = String(Math.round(affirmationVolume * 100));
      if (elements.volumeValue) elements.volumeValue.textContent = Math.round(affirmationVolume * 100) + '%';
      elements.volume.addEventListener('input', function () {
        affirmationVolume = Number(elements.volume.value) / 100;
        if (elements.volumeValue) elements.volumeValue.textContent = elements.volume.value + '%';
        SMA.writeJSON('sma_affirmation_volume', affirmationVolume);
      });
    }
    SMA.select('#btn-affirmation-playlist-cover')?.addEventListener('click', function () { elements.coverInput?.click(); });
    elements.coverEdit?.addEventListener('change', async function (event) {
      const file = event.target.files && event.target.files[0];
      const playlistId = event.target.dataset.playlistId;
      event.target.value = '';
      const playlist = playlists.find(function (item) { return item.id === playlistId; });
      if (!file || !playlist || !file.type.startsWith('image/')) return;
      let coverId = '';
      try {
        const previousId = playlist.coverMediaId;
        const previousCoverId = playlist.coverMediaId;
        const previousCover = playlist.cover;
        const prepared = SMA.prepareCover ? await SMA.prepareCover(file) : { blob: file };
        coverId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
        playlist.coverMediaId = coverId;
        playlist.cover = SMA.audioStore.url(coverId, prepared.blob);
        if (!savePlaylists()) {
          playlist.coverMediaId = previousCoverId;
          playlist.cover = previousCover;
          await SMA.audioStore.remove(coverId).catch(function () {});
          SMA.toast('não consegui salvar a nova capa. a capa anterior foi mantida', 'error');
          return;
        }
        if (previousId) await SMA.audioStore.remove(previousId).catch(function () {});
        renderPlaylists();
        SMA.toast('capa atualizada ♡');
      } catch (error) {
        if (coverId) await SMA.audioStore.remove(coverId).catch(function () {});
        SMA.toast('não consegui atualizar essa capa');
      }
    });
    elements.coverInput?.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      playlistCoverFile = file;
      if (playlistCoverPreviewUrl) URL.revokeObjectURL(playlistCoverPreviewUrl);
      if (elements.coverName) elements.coverName.textContent = file.name;
      if (elements.coverPreview) {
        const image = document.createElement('img');
        image.alt = 'prévia da capa da playlist';
        playlistCoverPreviewUrl = URL.createObjectURL(file);
        image.src = playlistCoverPreviewUrl;
        elements.coverPreview.textContent = '';
        elements.coverPreview.appendChild(image);
        elements.coverPreview.hidden = false;
      }
    });
    render();
    renderPlaylists();

    SMA.select('#btn-next-quote')?.addEventListener('click', function () {
      activeIndex = (activeIndex + 1) % quotes.length;
      render();
    });

    SMA.select('#btn-read-aloud')?.addEventListener('click', function () {
      const current = quotes[activeIndex];
      if (current) speak(current.quote);
    });

    SMA.select('#btn-add-affirmation')?.addEventListener('click', function () {
      SMA.select('#modal-affirmation').classList.add('open');
      setTimeout(function () {
        SMA.select('#affirmation-text-input').focus();
      }, 50);
    });

    SMA.select('#btn-restore-affirmations')?.addEventListener('click', restoreDefaults);

    SMA.select('#modal-cancel-affirmation')?.addEventListener('click', function () {
      SMA.select('#modal-affirmation').classList.remove('open');
    });

    SMA.select('#modal-save-affirmation')?.addEventListener('click', addAffirmation);
    SMA.select('#btn-save-affirmation-playlist')?.addEventListener('click', savePlaylist);
    elements.stop?.addEventListener('click', function () {
      stopPlayback('reprodução interrompida');
    });

    if (window.SleepTTS || 'speechSynthesis' in window) {
      getVoices();
      if (!window.SleepTTS) window.speechSynthesis.addEventListener('voiceschanged', getVoices);
      let voiceAttempts = 0;
      const refreshVoices = function () {
        getVoices();
        voiceAttempts += 1;
        if ((!availableVoices.length || (window.SleepTTS && !window.SleepTTS.isReady())) && voiceAttempts < 30) {
          setTimeout(refreshVoices, 500);
        }
      };
      setTimeout(refreshVoices, 250);
      elements.voice?.addEventListener('change', function () {
        SMA.writeJSON('sma_affirmation_voice', elements.voice.value || '__default__');
      });
    } else {
      if (elements.speak) {
        elements.speak.checked = false;
        elements.speak.disabled = true;
      }
      if (elements.voice) elements.voice.disabled = true;
    }
  }

  SMA.Affirmations = { init: init, refreshLanguage: refreshLanguage };
})();
