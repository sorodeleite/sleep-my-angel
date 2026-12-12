(function () {
  const SMA = window.SMA;

  class Player {
    constructor() {
      this.audio = document.getElementById('audio-player');
      this.audio.preload = 'auto';
      this.ambience = new SMA.Ambience();
      this.audioContext = null;
      this.audioGain = null;
      this.queue = [];
      this.index = -1;
      this.shuffle = false;
      this.loop = false;
      this.playing = false;
      this.isSynth = false;
      this.fade = 1;
      this.synthElapsed = 0;
      this.synthStartedAt = 0;
      this.synthTicker = null;
      this.userVolume = SMA.readJSON('sma_volume', 0.8);
      if (typeof this.userVolume !== 'number' || !Number.isFinite(this.userVolume)) {
        this.userVolume = 0.8;
      }
      this.userVolume = SMA.clamp(this.userVolume, 0, 2);
      this.audio.volume = 1;
      this.applyAudioVolume();
      this.bindAudio();
      this.bindMediaSession();
    }

    emit(name, detail) {
      document.dispatchEvent(new CustomEvent(name, { detail: detail }));
    }

    current() {
      return this.queue[this.index] || null;
    }

    isLoopingCurrent() {
      if (this.loop) return true;
      const track = this.current();
      return Boolean(track && track.loop);
    }

    effectiveVolume() {
      return SMA.clamp(this.userVolume * this.fade, 0, 2);
    }

    ensureAudioOutput() {
      if (this.audioGain) {
        if (this.audioContext && this.audioContext.state === 'suspended') this.audioContext.resume().catch(() => {});
        return true;
      }
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      try {
        this.audioContext = new Context();
        const source = this.audioContext.createMediaElementSource(this.audio);
        this.audioGain = this.audioContext.createGain();
        source.connect(this.audioGain);
        this.audioGain.connect(this.audioContext.destination);
        this.audio.volume = 1;
        this.applyAudioVolume();
        if (this.audioContext.state === 'suspended') this.audioContext.resume().catch(() => {});
        return true;
      } catch (error) {
        this.audioContext = null;
        this.audioGain = null;
        return false;
      }
    }

    applyAudioVolume() {
      const volume = this.effectiveVolume();
      if (this.audioGain) {
        this.audio.volume = 1;
        this.audioGain.gain.setTargetAtTime(volume, this.audioContext.currentTime, 0.04);
      } else {
        this.audio.volume = SMA.clamp(volume, 0, 1);
      }
    }

    bindAudio() {
      this.audio.addEventListener('timeupdate', () => {
        if (this.isSynth) return;
        this.emit('player:time', {
          currentTime: this.audio.currentTime,
          duration: this.audio.duration,
          synth: false
        });
      });

      this.audio.addEventListener('loadedmetadata', () => {
        if (this.isSynth) return;
        this.emit('player:time', {
          currentTime: this.audio.currentTime,
          duration: this.audio.duration,
          synth: false
        });
        this.updatePositionState();
      });

      this.audio.addEventListener('play', () => {
        if (this.isSynth) return;
        this.playing = true;
        this.emit('player:state', { playing: true });
        this.syncNative();
        this.updateMediaState();
      });

      this.audio.addEventListener('pause', () => {
        if (this.isSynth) return;
        this.playing = false;
        this.emit('player:state', { playing: false });
        this.syncNative();
        this.updateMediaState();
      });

      this.audio.addEventListener('ended', () => {
        if (this.isLoopingCurrent()) {
          this.audio.currentTime = 0;
          this.audio.play().catch(() => {});
          return;
        }
        this.next(true);
      });

      this.audio.addEventListener('error', () => {
        if (!this.current() || this.isSynth) return;
        this.handlePlaybackFailure();
      });
    }

    bindMediaSession() {
      if (!('mediaSession' in navigator)) return;
      try {
        navigator.mediaSession.setActionHandler('play', () => this.play());
        navigator.mediaSession.setActionHandler('pause', () => this.pause());
        navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
        navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
        navigator.mediaSession.setActionHandler('stop', () => this.pause());
      } catch (error) {}
    }

    updateMediaMetadata() {
      if (!('mediaSession' in navigator) || typeof window.MediaMetadata !== 'function') return;
      const track = this.current();
      if (!track) return;
      const cover = track.cover || '';
      const isVideoCover = Boolean(track.coverMediaType && track.coverMediaType.startsWith('video/'));
      const canUseArtwork = Boolean(cover) && !isVideoCover;
      const artwork = canUseArtwork
        ? [{ src: cover, sizes: '512x512' }]
        : [];
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.isPlaylist
            ? 'sleep my angel ‧ playlist'
            : (track.artist || 'sleep my angel ‧ ' + track.category),
          album: 'sleep my angel',
          artwork: artwork
        });
      } catch (error) {}
    }

    updateMediaState() {
      if (!('mediaSession' in navigator)) return;
      navigator.mediaSession.playbackState = this.playing ? 'playing' : 'paused';
    }

    updatePositionState() {
      if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
      const duration = this.audio.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      try {
        navigator.mediaSession.setPositionState({
          duration: duration,
          playbackRate: this.audio.playbackRate || 1,
          position: Math.min(this.audio.currentTime, duration)
        });
      } catch (error) {}
    }

    syncNative() {
      if (!SMA.keepAlive) return;
      const track = this.current();
      SMA.keepAlive.set('player', this.playing, track ? track.title : 'sleep my angel');
    }

    fallbackType(track) {
      if (track.type && track.type !== 'rain') return track.type;
      if (/theta/i.test(track.title || '')) return 'theta';
      if (/brown|marrom/i.test(track.title || '')) return 'brown';
      return track.category === 'meditacao' ? 'theta' : 'pink';
    }

    handlePlaybackFailure() {
      if (this.isSynth) return;
      const track = this.current();
      if (!track) return;
      if (track.fileUrl && track.category !== 'custom' && !this.isSynth) {
        track.failedUrl = track.fileUrl;
        if (this.startFallback(track)) return;
      }
      const code = this.audio.error ? this.audio.error.code : 0;
      const message = code === 4 ? 'não consegui abrir esse áudio' : 'o áudio parou de responder';
      this.playing = false;
      this.emit('player:error', { message: message });
      this.emit('player:state', { playing: false });
    }

    startFallback(track) {
      const started = this.ambience.start(this.fallbackType(track), this.effectiveVolume());
      if (!started) return false;
      this.isSynth = true;
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio.volume = 0;
      this.synthElapsed = 0;
      this.synthStartedAt = Date.now();
      this.playing = true;
      this.emit('player:state', { playing: true });
      this.emit('player:time', { currentTime: 0, duration: 0, synth: true });
      this.emit('player:fallback', { title: track.title, type: this.fallbackType(track) });
      this.startSynthTicker();
      this.syncNative();
      this.updateMediaState();
      return true;
    }

    addToQueue(track) {
      if (!track || track.isPlaylist) return;
      if (this.index < 0 || !this.current()) {
        this.setQueue([track], 0);
        return;
      }
      const duplicate = this.queue.some((item, index) => index > this.index && item.id === track.id);
      if (duplicate) {
        this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
        return;
      }
      this.queue.push(track);
      this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
    }

    removeFromQueue(queueIndex) {
      if (!Number.isInteger(queueIndex) || queueIndex <= this.index || queueIndex >= this.queue.length) return;
      this.queue.splice(queueIndex, 1);
      this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
    }

    moveQueueItem(fromIndex, toIndex) {
      if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return;
      if (fromIndex <= this.index || toIndex <= this.index) return;
      if (fromIndex < 0 || fromIndex >= this.queue.length) return;
      if (toIndex < 0 || toIndex >= this.queue.length) return;
      if (fromIndex === toIndex) return;
      const item = this.queue.splice(fromIndex, 1)[0];
      this.queue.splice(toIndex, 0, item);
      this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
    }

    setTrackLoop(queueIndex, value) {
      if (!Number.isInteger(queueIndex) || queueIndex < 0 || queueIndex >= this.queue.length) return;
      const track = this.queue[queueIndex];
      if (!track) return;
      track.loop = Boolean(value);
      if (queueIndex === this.index) {
        this.audio.loop = this.isLoopingCurrent();
      }
      this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
    }

    clearUpcoming() {
      this.queue = this.queue.slice(0, this.index + 1);
      this.emit('player:queue', { queue: this.queue.slice(), index: this.index });
    }

    stopAtQueueEnd() {
      this.pause();
      this.stopSynthTicker();
      this.ambience.stop(0.2);
      this.queue = [];
      this.index = -1;
      this.isSynth = false;
      this.playing = false;
      this.audio.removeAttribute('src');
      this.audio.load();
      this.emit('player:state', { playing: false });
      this.emit('player:queue', { queue: [], index: -1 });
      this.emit('player:queue-ended', {});
      this.syncNative();
      this.updateMediaState();
    }

    setQueue(tracks, startIndex) {
      this.queue = Array.isArray(tracks) ? tracks.slice() : [];
      this.index = -1;
      this.emit('player:queue', { length: this.queue.length });
      if (this.queue.length > 0) {
        const index = typeof startIndex === 'number' ? startIndex : 0;
        this.playTrack(index);
      }
    }

    playTrack(index) {
      if (index < 0 || index >= this.queue.length) return;
      const track = this.queue[index];
      this.audio.pause();
      this.stopSynthTicker();
      this.ambience.stop();
      const failed = Boolean(track.failedUrl && track.failedUrl === track.fileUrl);
      this.isSynth = Boolean(track.synth) || !track.fileUrl || failed;
      this.index = index;
      this.emit('player:track', { track: track, index: index });
      this.updateMediaMetadata();

      if (this.isSynth) {
        this.audio.volume = 0;
        this.synthElapsed = 0;
        this.synthStartedAt = Date.now();
        const started = this.ambience.start(this.fallbackType(track), this.effectiveVolume());
        if (!started) {
          this.emit('player:error', { message: 'seu navegador não suporta os sons gerados' });
          return;
        }
        this.playing = true;
        this.emit('player:state', { playing: true });
        this.emit('player:time', { currentTime: 0, duration: 0, synth: true });
        this.startSynthTicker();
        this.syncNative();
        this.updateMediaState();
        return;
      }

      this.ensureAudioOutput();
      this.applyAudioVolume();
      this.audio.loop = Boolean(this.loop || track.loop);
      this.audio.src = track.fileUrl;
      this.audio.play().catch(() => {
        this.handlePlaybackFailure();
      });
    }

    play() {
      if (this.index < 0) {
        if (this.queue.length > 0) this.playTrack(0);
        return;
      }
      const track = this.current();
      if (!track) return;

      if (this.isSynth) {
        if (!this.ambience.active) {
          const started = this.ambience.start(this.fallbackType(track), this.effectiveVolume());
          if (!started) return;
        } else {
          this.ambience.resume();
        }
        this.synthStartedAt = Date.now();
        this.playing = true;
        this.emit('player:state', { playing: true });
        this.emit('player:time', {
          currentTime: this.synthElapsed,
          duration: 0,
          synth: true
        });
        this.startSynthTicker();
        this.syncNative();
        this.updateMediaState();
        return;
      }

      if (!this.audio.src) {
        this.playTrack(this.index);
        return;
      }
      this.ensureAudioOutput();
      this.applyAudioVolume();
      this.audio.play().catch(() => {
        this.handlePlaybackFailure();
      });
    }

    pause() {
      if (this.isSynth) {
        if (this.playing) {
          this.synthElapsed += (Date.now() - this.synthStartedAt) / 1000;
        }
        this.stopSynthTicker();
        this.ambience.suspend();
        this.playing = false;
        this.emit('player:state', { playing: false });
        this.syncNative();
        this.updateMediaState();
        return;
      }
      this.audio.pause();
    }

    toggle() {
      if (this.playing) {
        this.pause();
      } else {
        this.play();
      }
    }

    next(fromEnd) {
      if (this.queue.length === 0) return;
      if (fromEnd && this.index + 1 >= this.queue.length) {
        this.stopAtQueueEnd();
        return;
      }
      if (this.shuffle && this.queue.length > 1) {
        let next = this.index;
        while (next === this.index) {
          next = Math.floor(Math.random() * this.queue.length);
        }
        this.playTrack(next);
        return;
      }
      const next = this.index + 1;
      if (next >= this.queue.length) return;
      this.playTrack(next);
    }

    prev() {
      if (this.queue.length === 0) return;
      if (!this.isSynth && this.audio.currentTime > 3) {
        this.audio.currentTime = 0;
        return;
      }
      const prev = this.index - 1 < 0 ? this.queue.length - 1 : this.index - 1;
      this.playTrack(prev);
    }

    seek(ratio) {
      if (this.isSynth) return;
      if (!Number.isFinite(this.audio.duration) || this.audio.duration <= 0) return;
      this.audio.currentTime = SMA.clamp(ratio, 0, 1) * this.audio.duration;
      this.emit('player:time', {
        currentTime: this.audio.currentTime,
        duration: this.audio.duration,
        synth: false
      });
      this.updatePositionState();
    }

    setVolume(value) {
      this.userVolume = SMA.clamp(value, 0, 2);
      this.applyAudioVolume();
      this.ambience.setVolume(this.effectiveVolume());
      SMA.writeJSON('sma_volume', this.userVolume);
      this.emit('player:volume', { volume: this.userVolume, fade: this.fade });
    }

    setFade(value) {
      this.fade = SMA.clamp(value, 0, 1);
      this.applyAudioVolume();
      this.ambience.setVolume(this.effectiveVolume());
      this.emit('player:volume', { volume: this.userVolume, fade: this.fade });
    }

    setShuffle(value) {
      this.shuffle = Boolean(value);
      this.emit('player:mode', { shuffle: this.shuffle, loop: this.loop });
    }

    setLoop(value) {
      this.loop = Boolean(value);
      this.audio.loop = this.isLoopingCurrent();
      this.emit('player:mode', { shuffle: this.shuffle, loop: this.loop });
    }

    startSynthTicker() {
      this.stopSynthTicker();
      this.synthTicker = setInterval(() => {
        if (!this.playing || !this.isSynth) return;
        const elapsed = this.synthElapsed + (Date.now() - this.synthStartedAt) / 1000;
        this.emit('player:time', {
          currentTime: elapsed,
          duration: 0,
          synth: true
        });
      }, 1000);
    }

    stopSynthTicker() {
      if (this.synthTicker) {
        clearInterval(this.synthTicker);
        this.synthTicker = null;
      }
    }
  }

  SMA.Player = Player;
})();
