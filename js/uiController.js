/**
 * ============================================================================
 * МОДУЛЬ 4: УПРАВЛЕНИЕ ИНТЕРФЕЙСОМ И АТМОСФЕРОЙ (UIController & Starfield)
 * ============================================================================
 * Отвечает за:
 * - связывание кнопок плеера, полосы прогресса, регуляторов громкости и меню настроек;
 * - фоновое звёздное небо и едва заметное движение частиц на Canvas;
 * - переключатель отключения анимаций;
 * - отображение маркеров припева на полосе прогресса;
 * - адаптивное управление с клавиатуры и сенсорных экранов.
 */

(function (global) {
  'use strict';

  /**
   * Фоновый генератор звёздного неба и медленно дрейфующих частиц
   */
  class StarfieldBackground {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.stars = [];
      this.particles = [];
      this.width = 0;
      this.height = 0;
      this.rafId = null;
      this.isDisabled = false;

      if (this.canvas && this.ctx) {
        this._init();
      }
    }

    _init() {
      this._resize();
      window.addEventListener('resize', () => {
        this._resize();
        if (this.isDisabled) {
          this._drawFrame(0);
        }
      });
      this.start();
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this._generateEntities();
    }

    _generateEntities() {
      const area = this.width * this.height;
      const starCount = Math.min(110, Math.max(45, Math.floor(area / 14000)));
      const particleCount = Math.min(26, Math.max(12, Math.floor(area / 45000)));

      this.stars = [];
      for (let i = 0; i < starCount; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          radius: Math.random() * 1.15 + 0.35,
          baseAlpha: Math.random() * 0.45 + 0.15,
          twinkleSpeed: Math.random() * 0.0014 + 0.0004,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Едва заметные медленно плывущие световые частицы
      this.particles = [];
      for (let j = 0; j < particleCount; j++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          radius: Math.random() * 1.7 + 0.6,
          vx: (Math.random() - 0.5) * 0.12,
          vy: -Math.random() * 0.14 - 0.03,
          alpha: Math.random() * 0.22 + 0.06
        });
      }
    }

    setAnimationsDisabled(disabled) {
      this.isDisabled = Boolean(disabled);
      if (this.isDisabled) {
        this.stop();
        this._drawFrame(0);
      } else {
        this.start();
      }
    }

    start() {
      if (!this.ctx || this.isDisabled) return;
      this.stop();

      const loop = (timestamp) => {
        if (this.isDisabled) return;
        this._updateParticles();
        this._drawFrame(timestamp);
        this.rafId = requestAnimationFrame(loop);
      };

      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _updateParticles() {
      const isChorus = document.body.classList.contains('is-chorus-active');
      const speedMult = isChorus ? 1.35 : 1.0;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;

        if (p.y < -10) p.y = this.height + 10;
        if (p.x < -10) p.x = this.width + 10;
        if (p.x > this.width + 10) p.x = -10;
      }
    }

    _drawFrame(timestamp) {
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, this.width, this.height);

      const isChorus = document.body.classList.contains('is-chorus-active');
      const chorusBoost = isChorus ? 1.25 : 1.0;

      // Отрисовка мерцающих звёзд
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const twinkle = this.isDisabled
          ? 0
          : Math.sin(timestamp * s.twinkleSpeed + s.phase) * 0.18;
        const alpha = Math.max(0.08, Math.min(0.9, (s.baseAlpha + twinkle) * chorusBoost));

        this.ctx.beginPath();
        this.ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(186, 218, 255, ' + alpha.toFixed(3) + ')';
        this.ctx.fill();
      }

      // Отрисовка дрейфующих частиц
      for (let j = 0; j < this.particles.length; j++) {
        const p = this.particles[j];
        const pAlpha = Math.min(0.45, p.alpha * chorusBoost);

        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(135, 190, 255, ' + pAlpha.toFixed(3) + ')';
        this.ctx.fill();
      }
    }
  }

  /**
   * Контроллер пользовательского интерфейса
   */
  class UIController {
    constructor(options) {
      this.audioManager = options.audioManager;
      this.syncEngine = options.syncEngine;
      this.chatRenderer = options.chatRenderer;
      this.lyricsData = options.lyricsData || [];

      // DOM-узлы
      this.els = {
        playPauseBtn: document.getElementById('playPauseBtn'),
        iconPlay: document.getElementById('iconPlay'),
        iconPause: document.getElementById('iconPause'),
        restartTrackBtn: document.getElementById('restartTrackBtn'),
        outroReplayBtn: document.getElementById('outroReplayBtn'),
        repeatBtn: document.getElementById('repeatBtn'),
        repeatTrackToggle: document.getElementById('repeatTrackToggle'),
        muteBtn: document.getElementById('muteBtn'),
        iconVolOn: document.getElementById('iconVolOn'),
        iconVolOff: document.getElementById('iconVolOff'),
        volumeSlider: document.getElementById('volumeSlider'),
        progressBarContainer: document.getElementById('progressBarContainer'),
        progressRangeInput: document.getElementById('progressRangeInput'),
        progressFill: document.getElementById('progressFill'),
        progressThumb: document.getElementById('progressThumb'),
        progressChorusMarkers: document.getElementById('progressChorusMarkers'),
        currentTimeLabel: document.getElementById('currentTimeLabel'),
        durationTimeLabel: document.getElementById('durationTimeLabel'),
        trackStatusLine: document.getElementById('trackStatusLine'),
        soundSettingsBtn: document.getElementById('soundSettingsBtn'),
        settingsPopover: document.getElementById('settingsPopover'),
        closeSettingsBtn: document.getElementById('closeSettingsBtn'),
        popoverVolumeSlider: document.getElementById('popoverVolumeSlider'),
        popoverVolumeValue: document.getElementById('popoverVolumeValue'),
        popoverMuteBtn: document.getElementById('popoverMuteBtn'),
        disableAnimationsToggle: document.getElementById('disableAnimationsToggle'),
        localAudioInput: document.getElementById('localAudioInput'),
        audioStatusBadge: document.getElementById('audioStatusBadge'),
        audioSourceHint: document.getElementById('audioSourceHint'),
        audioMissingBanner: document.getElementById('audioMissingBanner'),
        dismissBannerBtn: document.getElementById('dismissBannerBtn'),
        starfieldCanvas: document.getElementById('starfieldCanvas')
      };

      this.isScrubbing = false;
      this.starfield = new StarfieldBackground(this.els.starfieldCanvas);

      this._bindEvents();
      this._renderChorusMarkers();
    }

    _bindEvents() {
      const { els, audioManager } = this;

      // Кнопка Play / Pause
      if (els.playPauseBtn) {
        els.playPauseBtn.addEventListener('click', () => {
          audioManager.togglePlay();
        });
      }

      // Кнопки перезапуска сначала
      if (els.restartTrackBtn) {
        els.restartTrackBtn.addEventListener('click', () => {
          this.chatRenderer.resetChat();
          audioManager.restart(true);
        });
      }

      if (els.outroReplayBtn) {
        els.outroReplayBtn.addEventListener('click', () => {
          this.chatRenderer.resetChat();
          audioManager.restart(true);
        });
      }

      // Перемотка полосой прогресса
      if (els.progressRangeInput) {
        els.progressRangeInput.addEventListener('input', (e) => {
          this.isScrubbing = true;
          const targetSec = parseFloat(e.target.value);
          this._updateProgressBarVisual(targetSec, audioManager.getDuration());
          audioManager.seek(targetSec);
        });

        els.progressRangeInput.addEventListener('change', (e) => {
          const targetSec = parseFloat(e.target.value);
          this.isScrubbing = false;
          audioManager.seek(targetSec);
        });
      }

      // Громкость и Mute в плеере и в меню настроек
      if (els.volumeSlider) {
        els.volumeSlider.addEventListener('input', (e) => {
          audioManager.setVolume(parseFloat(e.target.value));
        });
      }

      if (els.popoverVolumeSlider) {
        els.popoverVolumeSlider.addEventListener('input', (e) => {
          audioManager.setVolume(parseFloat(e.target.value));
        });
      }

      if (els.muteBtn) {
        els.muteBtn.addEventListener('click', () => {
          audioManager.toggleMute();
        });
      }

      if (els.popoverMuteBtn) {
        els.popoverMuteBtn.addEventListener('click', () => {
          audioManager.toggleMute();
        });
      }

      // Повторное воспроизведение
      if (els.repeatBtn) {
        els.repeatBtn.addEventListener('click', () => {
          const isRepeat = audioManager.toggleRepeat();
          this._syncRepeatUI(isRepeat);
        });
      }

      if (els.repeatTrackToggle) {
        els.repeatTrackToggle.addEventListener('change', (e) => {
          const isRepeat = Boolean(e.target.checked);
          audioManager.setRepeat(isRepeat);
          this._syncRepeatUI(isRepeat);
        });
      }

      // Меню настроек звука и атмосферы
      if (els.soundSettingsBtn && els.settingsPopover) {
        els.soundSettingsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const isHidden = els.settingsPopover.hidden;
          this._setSettingsOpen(isHidden);
        });
      }

      if (els.closeSettingsBtn) {
        els.closeSettingsBtn.addEventListener('click', () => {
          this._setSettingsOpen(false);
        });
      }

      document.addEventListener('click', (e) => {
        if (
          els.settingsPopover &&
          !els.settingsPopover.hidden &&
          !els.settingsPopover.contains(e.target) &&
          e.target !== els.soundSettingsBtn
        ) {
          this._setSettingsOpen(false);
        }
      });

      // Отключение анимаций
      if (els.disableAnimationsToggle) {
        els.disableAnimationsToggle.addEventListener('change', (e) => {
          const disabled = Boolean(e.target.checked);
          document.body.classList.toggle('animations-disabled', disabled);
          this.starfield.setAnimationsDisabled(disabled);
        });
      }

      // Выбор локального аудиофайла
      if (els.localAudioInput) {
        els.localAudioInput.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (file) {
            this.chatRenderer.resetChat();
            audioManager.loadUserAudioFile(file);
            if (els.audioMissingBanner) {
              els.audioMissingBanner.hidden = true;
            }
          }
        });
      }

      if (els.dismissBannerBtn && els.audioMissingBanner) {
        els.dismissBannerBtn.addEventListener('click', () => {
          els.audioMissingBanner.hidden = true;
        });
      }

      // Горячие клавиши (Пробел — Play/Pause, Стрелки — перемотка +/- 5 сек)
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
          if (e.key === 'Escape') {
            this._setSettingsOpen(false);
          }
          return;
        }

        if (e.code === 'Space') {
          e.preventDefault();
          audioManager.togglePlay();
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          audioManager.seek(audioManager.getCurrentTime() + 5);
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          audioManager.seek(audioManager.getCurrentTime() - 5);
        } else if (e.code === 'KeyM') {
          e.preventDefault();
          audioManager.toggleMute();
        } else if (e.key === 'Escape') {
          this._setSettingsOpen(false);
        }
      });

      // Подписка на события AudioManager
      audioManager.on('timeupdate', (currentTime) => {
        const duration = audioManager.getDuration();
        if (!this.isScrubbing) {
          this._updateProgressBarVisual(currentTime, duration);
        }
        this.syncEngine.syncWithTime(currentTime, audioManager.isPlaying, duration);
        this._updateTrackStatusLine(currentTime);
      });

      audioManager.on('durationchange', (duration) => {
        if (els.durationTimeLabel) {
          els.durationTimeLabel.textContent = global.ZnakApp.ChatRenderer.formatTime(duration);
        }
        if (els.progressRangeInput) {
          els.progressRangeInput.max = String(duration);
        }
        if (els.progressBarContainer) {
          els.progressBarContainer.setAttribute('aria-valuemax', String(Math.round(duration)));
        }
        this._renderChorusMarkers();
      });

      audioManager.on('playstate', ({ isPlaying, mode }) => {
        document.body.classList.toggle('is-playing', isPlaying);
        if (els.iconPlay && els.iconPause) {
          els.iconPlay.hidden = isPlaying;
          els.iconPause.hidden = !isPlaying;
        }
        if (els.playPauseBtn) {
          els.playPauseBtn.setAttribute(
            'aria-label',
            isPlaying ? 'Пауза' : 'Воспроизвести'
          );
        }
        this._updateTrackStatusLine(audioManager.getCurrentTime(), mode);
      });

      audioManager.on('volumechange', ({ volume, isMuted }) => {
        const effectiveVol = isMuted ? 0 : volume;
        if (els.volumeSlider) els.volumeSlider.value = String(effectiveVol);
        if (els.popoverVolumeSlider) els.popoverVolumeSlider.value = String(effectiveVol);
        if (els.popoverVolumeValue) {
          els.popoverVolumeValue.textContent = isMuted
            ? 'Без звука'
            : Math.round(volume * 100) + '%';
        }
        if (els.iconVolOn && els.iconVolOff) {
          els.iconVolOn.hidden = isMuted || volume === 0;
          els.iconVolOff.hidden = !(isMuted || volume === 0);
        }
        if (els.popoverMuteBtn) {
          els.popoverMuteBtn.textContent = isMuted ? 'Вкл. звук' : 'Приглушить';
        }
      });

      audioManager.on('sourcestatus', ({ available, mode, label }) => {
        if (els.audioStatusBadge) {
          els.audioStatusBadge.textContent = available ? 'Аудио подключено' : 'Демо-таймер';
        }
        if (els.audioSourceHint) {
          els.audioSourceHint.textContent = label;
        }
        if (els.audioMissingBanner) {
          els.audioMissingBanner.hidden = available;
        }
        this._updateTrackStatusLine(audioManager.getCurrentTime(), mode);
      });

      audioManager.on('ended', () => {
        this.syncEngine.handleTrackEnded();
        if (els.trackStatusLine) {
          els.trackStatusLine.textContent = 'Композиция завершена ✦ Нажмите Play для повтора';
        }
      });
    }

    _setSettingsOpen(open) {
      const { els } = this;
      if (!els.settingsPopover || !els.soundSettingsBtn) return;
      els.settingsPopover.hidden = !open;
      els.soundSettingsBtn.setAttribute('aria-expanded', String(open));
      els.soundSettingsBtn.classList.toggle('is-active', open);
    }

    _syncRepeatUI(isRepeat) {
      const { els } = this;
      if (els.repeatBtn) {
        els.repeatBtn.classList.toggle('is-active', isRepeat);
        els.repeatBtn.setAttribute('aria-pressed', String(isRepeat));
      }
      if (els.repeatTrackToggle) {
        els.repeatTrackToggle.checked = isRepeat;
      }
    }

    _updateProgressBarVisual(currentTime, duration) {
      const { els } = this;
      const safeDur = duration > 0 ? duration : 194;
      const ratio = Math.max(0, Math.min(1, currentTime / safeDur));
      const percent = (ratio * 100).toFixed(2) + '%';

      if (els.progressFill) els.progressFill.style.width = percent;
      if (els.progressThumb) els.progressThumb.style.left = percent;
      if (els.progressRangeInput && !this.isScrubbing) {
        els.progressRangeInput.value = String(currentTime);
      }
      if (els.currentTimeLabel) {
        els.currentTimeLabel.textContent = global.ZnakApp.ChatRenderer.formatTime(currentTime);
      }
      if (els.progressBarContainer) {
        els.progressBarContainer.setAttribute('aria-valuenow', String(Math.round(currentTime)));
      }
    }

    _updateTrackStatusLine(currentTime) {
      const { els, audioManager, syncEngine } = this;
      if (!els.trackStatusLine) return;

      const currentLine = syncEngine.getCurrentLine();
      const modeSuffix =
        audioManager.sourceMode === 'demo' ? ' • демо-синхронизация' : '';

      if (!audioManager.isPlaying && currentTime <= 0.05) {
        els.trackStatusLine.textContent = 'Нажмите Play для начала' + modeSuffix;
        return;
      }

      if (!audioManager.isPlaying) {
        els.trackStatusLine.textContent =
          'На паузе • ' +
          global.ZnakApp.ChatRenderer.formatTime(currentTime) +
          modeSuffix;
        return;
      }

      if (currentLine) {
        els.trackStatusLine.textContent =
          currentLine.section + ' • «' + currentLine.text + '»';
      } else {
        els.trackStatusLine.textContent = 'Инструментальное вступление' + modeSuffix;
      }
    }

    /**
     * Отрисовывает на полосе прогресса полупрозрачные отметки участков припева
     */
    _renderChorusMarkers() {
      const container = this.els.progressChorusMarkers;
      if (!container || !this.lyricsData.length) return;

      container.innerHTML = '';
      const duration = this.audioManager.getDuration() || 194;

      // Группируем непрерывные блоки припева
      let blockStart = null;
      for (let i = 0; i < this.lyricsData.length; i++) {
        const line = this.lyricsData[i];
        const isChorus = global.ZnakApp.ChatRenderer.isChorusSection(line.section);

        if (isChorus && blockStart === null) {
          blockStart = line.time;
        } else if (!isChorus && blockStart !== null) {
          this._appendMarkerSegment(container, blockStart, line.time - 2, duration);
          blockStart = null;
        }
      }

      if (blockStart !== null) {
        const lastLine = this.lyricsData[this.lyricsData.length - 1];
        this._appendMarkerSegment(container, blockStart, lastLine.time + 5, duration);
      }
    }

    _appendMarkerSegment(container, startTime, endTime, duration) {
      const leftPct = Math.max(0, Math.min(100, (startTime / duration) * 100));
      const widthPct = Math.max(1, Math.min(100 - leftPct, ((endTime - startTime) / duration) * 100));

      const marker = document.createElement('span');
      marker.className = 'chorus-segment-marker';
      marker.style.left = leftPct.toFixed(2) + '%';
      marker.style.width = widthPct.toFixed(2) + '%';
      container.appendChild(marker);
    }
  }

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.UIController = UIController;
})(window);
