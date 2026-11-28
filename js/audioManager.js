/**
 * ============================================================================
 * МОДУЛЬ 1: УПРАВЛЕНИЕ АУДИО (AudioManager)
 * ============================================================================
 * Отвечает за:
 * - управление HTML5 <audio> элементом (Play, Pause, Seek, Volume, Mute, Repeat);
 * - загрузку штатного файла `audio/znak.mp3` или выбранного пользователем локального MP3;
 * - резервный демо-таймер (с мягким ночным эмбиент-аккордом на Web Audio API),
 *   если файл `audio/znak.mp3` ещё не добавлен в папку `audio/`, чтобы синхронизацию
 *   сообщений, паузу и перемотку можно было полноценно проверить сразу;
 * - генерацию высокоточных событий обновления текущего времени (`onTimeUpdate`),
 *   привязанных строго к текущему времени воспроизведения (`currentTime`).
 */

(function (global) {
  'use strict';

  class AudioManager {
    constructor(audioElement, config) {
      this.audio = audioElement;
      this.config = config || {};

      // Состояние плеера
      this.isPlaying = false;
      this.isMuted = false;
      this.volume = 0.85;
      this.isRepeat = false;
      this.duration = this.config.fallbackDuration || 194;

      // Режим источника: 'file' (реальный аудиофайл) | 'demo' (демо-таймер при отсутствии файла)
      this.sourceMode = 'uninitialized'; // 'uninitialized' | 'file' | 'custom-file' | 'demo'
      this.customObjectUrl = null;

      // Внутренние переменные для демо-таймера
      this.demoCurrentTime = 0;
      this.demoLastFrameTime = 0;

      // Мягкий синтезатор ночного фона для демо-режима (Web Audio API)
      this.audioCtx = null;
      this.demoMasterGain = null;
      this.demoOscillators = [];

      // RAF-цикл для плавной синхронизации с currentTime
      this.rafId = null;

      // Подписчики на события
      this.listeners = {
        timeupdate: [],
        playstate: [],
        durationchange: [],
        sourcestatus: [],
        ended: [],
        volumechange: []
      };

      this._initAudioElement();
    }

    _initAudioElement() {
      if (!this.audio) return;

      this.audio.volume = this.volume;
      this.audio.muted = this.isMuted;

      this.audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
          this.duration = this.audio.duration;
          this._emit('durationchange', this.duration);
        }
      });

      this.audio.addEventListener('timeupdate', () => {
        if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
          this._emit('timeupdate', this.getCurrentTime());
        }
      });

      this.audio.addEventListener('seeked', () => {
        this._emit('timeupdate', this.getCurrentTime());
      });

      this.audio.addEventListener('play', () => {
        this.isPlaying = true;
        this._startSyncLoop();
        this._emit('playstate', { isPlaying: true, mode: this.sourceMode });
      });

      this.audio.addEventListener('pause', () => {
        if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
          this.isPlaying = false;
          this._stopSyncLoop();
          this._emit('playstate', { isPlaying: false, mode: this.sourceMode });
        }
      });

      this.audio.addEventListener('ended', () => {
        this._handleTrackEnded();
      });
    }

    /**
     * Подписка на события аудио-менеджера
     */
    on(event, callback) {
      if (this.listeners[event]) {
        this.listeners[event].push(callback);
      }
    }

    _emit(event, payload) {
      if (!this.listeners[event]) return;
      for (let i = 0; i < this.listeners[event].length; i++) {
        this.listeners[event][i](payload);
      }
    }

    /**
     * Проверяет наличие штатного аудиофайла `audio/znak.mp3` без вывода 404 ошибок в консоль
     */
    async probeDefaultAudio() {
      const defaultSrc = this.config.defaultSrc || 'audio/znak.mp3';
      const fileName = defaultSrc.split('/').pop() || 'znak.mp3';

      // Если в конфигурации явно указано загружать файл напрямую
      if (this.config.forceDirectLoad) {
        this._tryLoadAudioElement(defaultSrc);
        return;
      }

      if (window.location.protocol !== 'file:') {
        try {
          // Проверяем содержимое папки audio/ (возвращает 200 OK, так как папка существует)
          const dirResponse = await fetch('audio/', { cache: 'no-store' });
          if (dirResponse.ok) {
            const dirText = await dirResponse.text();
            if (dirText.includes(fileName)) {
              this._tryLoadAudioElement(defaultSrc);
              return;
            } else {
              // Файл ещё не добавлен в папку audio/
              this.sourceMode = 'demo';
              this._emit('sourcestatus', {
                available: false,
                mode: 'demo',
                label: 'Демо-таймер (ожидается audio/znak.mp3)'
              });
              return;
            }
          }
        } catch (_err) {
          // В случае нестандартного сервера переходим в демо-режим
        }
      }

      // По умолчанию до добавления файла включаем демо-таймер
      this.sourceMode = 'demo';
      this._emit('sourcestatus', {
        available: false,
        mode: 'demo',
        label: 'Демо-таймер (ожидается audio/znak.mp3)'
      });
    }

    _tryLoadAudioElement(src) {
      const onCanPlay = () => {
        cleanup();
        this.sourceMode = 'file';
        if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
          this.duration = this.audio.duration;
          this._emit('durationchange', this.duration);
        }
        this._emit('sourcestatus', {
          available: true,
          mode: 'file',
          label: 'audio/znak.mp3 подключён'
        });
      };

      const onError = () => {
        cleanup();
        this.audio.removeAttribute('src');
        this.sourceMode = 'demo';
        this._emit('sourcestatus', {
          available: false,
          mode: 'demo',
          label: 'Демо-таймер (ожидается audio/znak.mp3)'
        });
      };

      const cleanup = () => {
        this.audio.removeEventListener('loadedmetadata', onCanPlay);
        this.audio.removeEventListener('canplay', onCanPlay);
        this.audio.removeEventListener('error', onError);
      };

      this.audio.addEventListener('loadedmetadata', onCanPlay, { once: true });
      this.audio.addEventListener('canplay', onCanPlay, { once: true });
      this.audio.addEventListener('error', onError, { once: true });
      this.audio.src = src;
      this.audio.load();
    }

    /**
     * Загрузка локального аудиофайла, выбранного пользователем через input[type="file"]
     */
    loadUserAudioFile(file) {
      if (!file) return;

      this.pause();

      if (this.customObjectUrl) {
        URL.revokeObjectURL(this.customObjectUrl);
      }

      this.customObjectUrl = URL.createObjectURL(file);
      this.audio.src = this.customObjectUrl;
      this.audio.load();
      this.sourceMode = 'custom-file';
      this.demoCurrentTime = 0;

      this._emit('sourcestatus', {
        available: true,
        mode: 'custom-file',
        label: file.name
      });

      this.seek(0);
    }

    /**
     * Запуск воспроизведения (только по действию пользователя)
     */
    async play() {
      if (this.isPlaying) return;

      // Если песня дошла до конца, начинаем сначала
      if (this.getCurrentTime() >= this.duration - 0.15) {
        this.seek(0);
      }

      if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
        try {
          await this.audio.play();
          return;
        } catch (_err) {
          // Если штатный файл не удалось воспроизвести, переключаемся на демо-таймер
          this.sourceMode = 'demo';
          this._emit('sourcestatus', {
            available: false,
            mode: 'demo',
            label: 'Демо-таймер (ожидается audio/znak.mp3)'
          });
        }
      }

      // Запуск демо-таймера
      this.sourceMode = 'demo';
      this.isPlaying = true;
      this.demoLastFrameTime = performance.now();
      this._startDemoAmbientSound();
      this._startSyncLoop();
      this._emit('playstate', { isPlaying: true, mode: 'demo' });
    }

    /**
     * Пауза воспроизведения
     */
    pause() {
      if (!this.isPlaying) return;

      if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
        this.audio.pause();
      }

      this.isPlaying = false;
      this._stopDemoAmbientSound();
      this._stopSyncLoop();
      this._emit('playstate', { isPlaying: false, mode: this.sourceMode });
    }

    /**
     * Переключение Play / Pause
     */
    togglePlay() {
      if (this.isPlaying) {
        this.pause();
      } else {
        this.play();
      }
    }

    /**
     * Перемотка на указанную секунду (вперёд или назад)
     */
    seek(targetSeconds) {
      const clamped = Math.max(0, Math.min(this.duration, Number(targetSeconds) || 0));

      if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
        try {
          this.audio.currentTime = clamped;
        } catch (_e) {
          // Если метаданные ещё в процессе инициализации
        }
      }

      this.demoCurrentTime = clamped;
      this.demoLastFrameTime = performance.now();
      this._emit('timeupdate', clamped);
    }

    /**
     * Сброс в начало композиции
     */
    restart(autoPlay = true) {
      this.seek(0);
      if (autoPlay && !this.isPlaying) {
        this.play();
      }
    }

    /**
     * Возвращает текущее время композиции в секундах
     */
    getCurrentTime() {
      if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
        return this.audio.currentTime || 0;
      }
      return this.demoCurrentTime;
    }

    /**
     * Возвращает длительность композиции в секундах
     */
    getDuration() {
      return this.duration;
    }

    /**
     * Установка громкости (0..1)
     */
    setVolume(val) {
      const clamped = Math.max(0, Math.min(1, Number(val)));
      this.volume = clamped;
      if (this.audio) {
        this.audio.volume = clamped;
      }
      if (clamped > 0 && this.isMuted) {
        this.isMuted = false;
        if (this.audio) this.audio.muted = false;
      }
      this._updateDemoAmbientGain();
      this._emit('volumechange', { volume: this.volume, isMuted: this.isMuted });
    }

    /**
     * Включение / выключение звука (Mute)
     */
    toggleMute() {
      this.isMuted = !this.isMuted;
      if (this.audio) {
        this.audio.muted = this.isMuted;
      }
      this._updateDemoAmbientGain();
      this._emit('volumechange', { volume: this.volume, isMuted: this.isMuted });
    }

    /**
     * Включение / выключение повторного воспроизведения
     */
    setRepeat(enabled) {
      this.isRepeat = Boolean(enabled);
    }

    toggleRepeat() {
      this.isRepeat = !this.isRepeat;
      return this.isRepeat;
    }

    /**
     * Внутренний цикл синхронизации по requestAnimationFrame
     */
    _startSyncLoop() {
      this._stopSyncLoop();

      const tick = (now) => {
        if (!this.isPlaying) return;

        if (this.sourceMode === 'demo') {
          const deltaSec = Math.max(0, (now - this.demoLastFrameTime) / 1000);
          this.demoLastFrameTime = now;
          this.demoCurrentTime += deltaSec;

          if (this.demoCurrentTime >= this.duration) {
            this.demoCurrentTime = this.duration;
            this._emit('timeupdate', this.demoCurrentTime);
            this._handleTrackEnded();
            return;
          }
        }

        this._emit('timeupdate', this.getCurrentTime());
        this.rafId = requestAnimationFrame(tick);
      };

      this.demoLastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(tick);
    }

    _stopSyncLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _handleTrackEnded() {
      if (this.isRepeat) {
        this.seek(0);
        if (this.sourceMode === 'file' || this.sourceMode === 'custom-file') {
          this.audio.play().catch(() => {});
        } else {
          this.isPlaying = true;
          this._startSyncLoop();
        }
        return;
      }

      this.pause();
      this._emit('ended');
    }

    /**
     * Мягкий атмосферный ночной аккорд (Web Audio API) для демо-режима,
     * чтобы даже до добавления MP3-файла регулятор громкости и плеер звучали уютно.
     */
    _startDemoAmbientSound() {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;

        if (!this.audioCtx) {
          this.audioCtx = new AudioContextClass();
        }
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }

        this._stopDemoAmbientSound();

        const masterGain = this.audioCtx.createGain();
        const effectiveVol = this.isMuted ? 0 : this.volume * 0.045;
        masterGain.gain.setValueAtTime(0.0001, this.audioCtx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(
          Math.max(0.0001, effectiveVol),
          this.audioCtx.currentTime + 1.2
        );
        masterGain.connect(this.audioCtx.destination);
        this.demoMasterGain = masterGain;

        // Ночной меланхоличный аккорд (F#m9 / Dmaj7 оттенки в духе пост-панка/дрим-попа)
        const freqs = [146.83, 220.0, 277.18, 329.63];
        this.demoOscillators = freqs.map((freq, idx) => {
          const osc = this.audioCtx.createOscillator();
          const filter = this.audioCtx.createBiquadFilter();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(520, this.audioCtx.currentTime);

          osc.connect(filter);
          filter.connect(masterGain);
          osc.start();
          return osc;
        });
      } catch (_e) {
        // Если Web Audio недоступен, демо-таймер продолжает работать без звука
      }
    }

    _updateDemoAmbientGain() {
      if (!this.audioCtx || !this.demoMasterGain) return;
      try {
        const effectiveVol = this.isMuted ? 0.0001 : Math.max(0.0001, this.volume * 0.045);
        this.demoMasterGain.gain.setTargetAtTime(effectiveVol, this.audioCtx.currentTime, 0.08);
      } catch (_e) {}
    }

    _stopDemoAmbientSound() {
      if (this.demoOscillators && this.demoOscillators.length > 0) {
        this.demoOscillators.forEach((osc) => {
          try {
            osc.stop();
            osc.disconnect();
          } catch (_e) {}
        });
        this.demoOscillators = [];
      }
      if (this.demoMasterGain) {
        try {
          this.demoMasterGain.disconnect();
        } catch (_e) {}
        this.demoMasterGain = null;
      }
    }
  }

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.AudioManager = AudioManager;
})(window);
