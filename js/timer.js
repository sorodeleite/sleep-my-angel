(function () {
  const SMA = window.SMA;

  const RAIN_LABELS = {
    off: 'sem chuva',
    soft: 'chuva suave',
    window: 'chuva na janela',
    storm: 'chuva forte',
    thunder: 'chuva com raios'
  };

  class SleepTimer {
    constructor(player) {
      this.player = player;
      this.minutes = 30;
      this.remaining = 30 * 60;
      this.interval = null;
      this.endAt = null;
      this.running = false;
      this.done = false;
      this.rain = new SMA.Rain();
      this.rainPreset = 'off';
      this.rainVolume = 0.7;
      this.fade = 1;
      this.display = SMA.select('#timer-display');
      this.status = SMA.select('#timer-status');
      this.button = SMA.select('#btn-toggle-timer');
      this.rainLabel = SMA.select('#timer-rain-label');
      this.rainVolumeRow = SMA.select('#timer-rain-volume');
      this.rainVolumeSlider = SMA.select('#rain-volume');
      this.rainVolumeValue = SMA.select('#rain-volume-value');
      this.rainVolumeDown = SMA.select('#rain-volume-down');
      this.rainVolumeUp = SMA.select('#rain-volume-up');
    }

    init() {
      const saved = Number(SMA.readJSON('sma_timer_minutes', 30));
      if ([15, 30, 45, 60, 90, 120].indexOf(saved) !== -1) this.minutes = saved;
      const savedCustom = Number(SMA.readJSON('sma_timer_custom_minutes', 0));
      if (savedCustom >= 1 && savedCustom <= 720) this.minutes = savedCustom;
      this.remaining = this.minutes * 60;
      const savedRain = SMA.readText('sma_timer_rain', 'off');
      if (RAIN_LABELS[savedRain]) this.rainPreset = savedRain;
      const savedRainVolume = Number(SMA.readJSON('sma_timer_rain_volume', 0.7));
      if (Number.isFinite(savedRainVolume)) this.rainVolume = SMA.clamp(savedRainVolume, 0, 1);
      this.remaining = this.minutes * 60;
      this.customHours = SMA.select('#timer-custom-hours');
      this.customMinutes = SMA.select('#timer-custom-minutes');
      this.customButton = SMA.select('#btn-custom-timer');
      if (this.customHours) this.customHours.value = String(Math.floor(this.minutes / 60));
      if (this.customMinutes) this.customMinutes.value = String(this.minutes % 60);
      SMA.selectAll('.preset-btn').forEach((button) => {
        button.classList.toggle('active', Number(button.dataset.minutes) === this.minutes);
        button.addEventListener('click', () => {
          this.minutes = Number(button.dataset.minutes) || 30;
          SMA.writeJSON('sma_timer_minutes', this.minutes);
          SMA.writeJSON('sma_timer_custom_minutes', 0);
          SMA.select('#timer-custom-status')?.replaceChildren();
          SMA.selectAll('.preset-btn').forEach((item) => {
            item.classList.toggle('active', item === button);
          });
          this.reset();
        });
      });
      this.customButton?.addEventListener('click', () => this.applyCustomTime());
      SMA.selectAll('.rain-btn').forEach((button) => {
        button.classList.toggle('active', button.dataset.rain === this.rainPreset);
        button.addEventListener('click', () => {
          this.rainPreset = RAIN_LABELS[button.dataset.rain] ? button.dataset.rain : 'off';
          SMA.writeText('sma_timer_rain', this.rainPreset);
          SMA.selectAll('.rain-btn').forEach((item) => {
            item.classList.toggle('active', item === button);
          });
          this.paintRainLabel();
          this.paintRainVolume();
          if (this.running) this.startRain();
        });
      });
      this.rainVolumeSlider?.addEventListener('input', () => {
        this.setRainVolume(Number(this.rainVolumeSlider.value) / 100);
      });
      this.rainVolumeDown?.addEventListener('click', () => {
        this.setRainVolume(this.rainVolume - 0.05);
      });
      this.rainVolumeUp?.addEventListener('click', () => {
        this.setRainVolume(this.rainVolume + 0.05);
      });
      this.button?.addEventListener('click', () => this.toggle());
      document.addEventListener('visibilitychange', () => {
        if (this.running) this.tick();
      });
      this.paintRainLabel();
      this.paintRainVolume();
      this.render('idle');
    }

    paintRainLabel() {
      if (!this.rainLabel) return;
      const label = RAIN_LABELS[this.rainPreset] || RAIN_LABELS.off;
      this.rainLabel.textContent = this.rainPreset === 'off'
        ? 'escolha uma chuva pra tocar em loop'
        : label + ' em loop até o fim do timer';
    }

    paintRainVolume() {
      const off = this.rainPreset === 'off';
      const percent = Math.round(this.rainVolume * 100);
      if (this.rainVolumeRow) this.rainVolumeRow.classList.toggle('is-off', off);
      if (this.rainVolumeValue) this.rainVolumeValue.textContent = percent + '%';
      if (this.rainVolumeSlider) {
        this.rainVolumeSlider.value = String(percent);
        this.rainVolumeSlider.disabled = off;
      }
      if (this.rainVolumeDown) this.rainVolumeDown.disabled = off || percent <= 0;
      if (this.rainVolumeUp) this.rainVolumeUp.disabled = off || percent >= 100;
    }

    setRainVolume(value) {
      this.rainVolume = SMA.clamp(Number(value) || 0, 0, 1);
      SMA.writeJSON('sma_timer_rain_volume', this.rainVolume);
      this.paintRainVolume();
      if (this.rain.active) this.rain.setVolume(this.rainVolume * this.fade);
    }

    applyCustomTime() {
      const hours = Math.max(0, Math.min(12, Number(this.customHours?.value) || 0));
      const minutes = Math.max(0, Math.min(59, Number(this.customMinutes?.value) || 0));
      const total = hours * 60 + minutes;
      const status = SMA.select('#timer-custom-status');
      if (total < 1 || total > 720) {
        if (status) status.textContent = 'escolha um tempo entre 1 minuto e 12 horas';
        return;
      }
      this.minutes = total;
      SMA.writeJSON('sma_timer_minutes', total);
      SMA.writeJSON('sma_timer_custom_minutes', total);
      SMA.selectAll('.preset-btn').forEach((button) => button.classList.remove('active'));
      if (status) status.textContent = 'tempo personalizado salvo';
      this.reset();
    }

    toggle() {
      if (this.running) {
        this.pause();
      } else {
        this.start();
      }
    }

    start() {
      if (this.done || this.remaining <= 0) {
        this.remaining = this.minutes * 60;
      }
      if (this.remaining <= 0) return;
      this.done = false;
      this.running = true;
      this.endAt = Date.now() + this.remaining * 1000;
      this.applyFade();
      this.startRain();
      this.render('running');
      clearInterval(this.interval);
      this.interval = setInterval(() => this.tick(), 1000);
    }

    startRain() {
      if (this.rainPreset === 'off') {
        this.rain.stop(0.6);
        this.setKeepAlive(false);
        return;
      }
      this.rain.setPreset(this.rainPreset);
      this.rain.start(this.rainPreset, this.rainVolume * this.fade);
      this.setKeepAlive(true);
    }

    setKeepAlive(active) {
      if (!SMA.keepAlive) return;
      SMA.keepAlive.set('rain', active, 'chuva ‧ sleep timer');
    }

    pause() {
      clearInterval(this.interval);
      this.interval = null;
      this.updateRemaining();
      this.running = false;
      this.endAt = null;
      this.fade = 1;
      this.player.setFade(1);
      this.rain.stop(1.2);
      this.setKeepAlive(false);
      this.render('paused');
    }

    reset() {
      clearInterval(this.interval);
      this.interval = null;
      this.running = false;
      this.endAt = null;
      this.done = false;
      this.remaining = this.minutes * 60;
      this.fade = 1;
      this.player.setFade(1);
      this.rain.stop(0.8);
      this.setKeepAlive(false);
      this.render('idle');
    }

    updateRemaining() {
      if (!this.running || !Number.isFinite(this.endAt)) return;
      this.remaining = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
    }

    tick() {
      if (!this.running) return;
      this.updateRemaining();
      this.applyFade();
      if (this.remaining <= 0) {
        this.finish();
        return;
      }
      this.render('running');
    }

    applyFade() {
      const fade = this.remaining <= 60 && this.remaining > 0 ? this.remaining / 60 : 1;
      this.fade = fade;
      this.player.setFade(fade);
      if (this.rain.active) this.rain.setVolume(this.rainVolume * fade);
    }

    finish() {
      clearInterval(this.interval);
      this.interval = null;
      this.running = false;
      this.endAt = null;
      this.done = true;
      this.remaining = 0;
      this.fade = 1;
      this.player.pause();
      this.player.setFade(1);
      this.rain.stop(5);
      this.setKeepAlive(false);
      this.render('done');
    }

    render(state) {
      if (this.display) {
        const minutes = Math.floor(this.remaining / 60);
        const seconds = this.remaining % 60;
        this.display.textContent = minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
      }
      if (!this.status || !this.button) return;
      if (state === 'running') {
        this.status.textContent = 'contando... bom sono ‧°';
        this.button.textContent = 'Pausar';
      } else if (state === 'paused') {
        this.status.textContent = 'pausado ‧ retome quando quiser';
        this.button.textContent = 'Continuar';
      } else if (state === 'done') {
        this.status.textContent = 'som desligado com sucesso 🌙';
        this.button.textContent = 'Reiniciar';
      } else {
        this.status.textContent = 'timer para desligar o som suavemente';
        this.button.textContent = 'Iniciar Contador';
      }
    }
  }

  SMA.SleepTimer = SleepTimer;
})();
