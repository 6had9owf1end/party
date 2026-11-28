/**
 * ============================================================================
 * МОДУЛЬ 3: ПОСЛОВНАЯ СИНХРОНИЗАЦИЯ СООБЩЕНИЙ (SyncEngine)
 * ============================================================================
 * Отвечает за:
 * - строгую привязку появления каждого отдельного слова к текущему времени аудио (`currentTime`);
 * - определение текущей реплики (`activeLineIndex`) и текущего произносимого слова (`activeWordIndex`);
 * - блокировку появления текста во время инструментальных вступлений и проигрышей;
 * - мгновенную остановку появления слов на паузе;
 * - полный пересчёт видимых реплик и слов при перемотке вперёд и назад.
 */

(function (global) {
  'use strict';

  class SyncEngine {
    constructor(lyricsData, chatRenderer) {
      this.lyrics = Array.isArray(lyricsData) ? lyricsData : [];
      this.renderer = chatRenderer;
      this.lastStateSignature = '';
      this.lastActiveLineIndex = -1;
      this.lastActiveWordIndex = -1;
      this.isTrackCompleted = false;
    }

    /**
     * Обновляет ссылку на массив текста (например, после сброса или правки таймкодов)
     */
    setLyricsData(lyricsData, currentTime, isPlaying, duration) {
      this.lyrics = Array.isArray(lyricsData) ? lyricsData : [];
      this.lastStateSignature = '';
      this.renderer.refreshTimingsInDOM(this.lyrics);
      this.syncWithTime(currentTime, isPlaying, duration, true);
    }

    /**
     * Вычисляет текущую активную реплику, текущее активное слово и флаг инструментальной паузы
     */
    computeWordStateAtTime(currentTime) {
      const epsilon = 0.025; // Допуск 25 мс для кадра requestAnimationFrame
      let activeLineIndex = -1;
      let activeWordIndex = -1;

      for (let i = 0; i < this.lyrics.length; i++) {
        const line = this.lyrics[i];
        const firstWordTime =
          line.words && line.words.length > 0 ? line.words[0].time : line.time;

        if (firstWordTime <= currentTime + epsilon) {
          activeLineIndex = i;
        } else {
          break;
        }
      }

      if (activeLineIndex === -1) {
        return {
          activeLineIndex: -1,
          activeWordIndex: -1,
          isInstrumentalPause: true
        };
      }

      const activeLine = this.lyrics[activeLineIndex];
      const words = activeLine.words || [];

      for (let w = 0; w < words.length; w++) {
        if (words[w].time <= currentTime + epsilon) {
          activeWordIndex = w;
        } else {
          break;
        }
      }

      // Проверяем, не закончилась ли уже текущая вокальная фраза (инструментальная пауза)
      const lastWordTime = words.length > 0 ? words[words.length - 1].time : activeLine.time;
      const lineEndTime = activeLine.endTime || lastWordTime + 1.25;
      const isInstrumentalPause = currentTime > lineEndTime;

      return {
        activeLineIndex,
        activeWordIndex,
        isInstrumentalPause
      };
    }

    /**
     * Главный метод синхронизации, вызываемый при каждом изменении `currentTime`
     */
    syncWithTime(currentTime, isPlaying, duration, forceReconcile = false) {
      // Если пользователь перемотал в самое начало (0:00)
      if (currentTime <= 0.05 && this.lastActiveLineIndex !== -1) {
        this.lastActiveLineIndex = -1;
        this.lastActiveWordIndex = -1;
        this.lastStateSignature = '';
        this.isTrackCompleted = false;
        this.renderer.resetChat();
      }

      // Если пользователь перемотал назад из конца трека, скрываем финальную открытку
      if (this.isTrackCompleted && currentTime < duration - 1.5) {
        this.isTrackCompleted = false;
        this.renderer.setOutroVisible(false);
      }

      const {
        activeLineIndex,
        activeWordIndex,
        isInstrumentalPause
      } = this.computeWordStateAtTime(currentTime);

      const stateSignature =
        activeLineIndex + ':' + activeWordIndex + ':' + (isInstrumentalPause ? '1' : '0');

      if (forceReconcile || stateSignature !== this.lastStateSignature) {
        this.renderer.reconcileState(
          activeLineIndex,
          activeWordIndex,
          currentTime,
          isInstrumentalPause,
          this.lyrics
        );
        this.lastStateSignature = stateSignature;
        this.lastActiveLineIndex = activeLineIndex;
        this.lastActiveWordIndex = activeWordIndex;
      }

      // Управление индикатором инструментальных пауз (вступление / проигрыш)
      this._updateInterludeState(currentTime, activeLineIndex, isInstrumentalPause, isPlaying);
    }

    /**
     * Определяет, идёт ли сейчас инструментальное вступление или проигрыш между частями,
     * во время которых новый текст не появляется
     */
    _updateInterludeState(currentTime, activeLineIndex, isInstrumentalPause, isPlaying) {
      if (!isPlaying || this.isTrackCompleted) {
        this.renderer.setInterludeIndicator(false, '');
        return;
      }

      const firstLine = this.lyrics[0];
      const firstTime =
        firstLine && firstLine.words && firstLine.words.length
          ? firstLine.words[0].time
          : firstLine
          ? firstLine.time
          : 0;

      if (activeLineIndex === -1 && currentTime < firstTime) {
        this.renderer.setInterludeIndicator(true, 'инструментальное вступление...');
        return;
      }

      if (isInstrumentalPause && activeLineIndex >= 0) {
        const currentLine = this.lyrics[activeLineIndex];
        const nextLine = this.lyrics[activeLineIndex + 1];

        if (currentLine && nextLine) {
          const nextStart =
            nextLine.words && nextLine.words.length ? nextLine.words[0].time : nextLine.time;
          const currentEnd = currentLine.endTime || currentLine.time + 3.5;

          // Если инструментальная пауза длится более 4 секунд, показываем ненавязчивый индикатор
          if (nextStart - currentEnd >= 4.0 && currentTime < nextStart - 0.3) {
            this.renderer.setInterludeIndicator(true, 'инструментальный проигрыш...');
            return;
          }
        }
      }

      this.renderer.setInterludeIndicator(false, '');
    }

    /**
     * Обработка завершения композиции
     */
    handleTrackEnded() {
      this.isTrackCompleted = true;
      this.renderer.setInterludeIndicator(false, '');
      this.renderer.setOutroVisible(true);
    }

    /**
     * Возвращает текущую активную строку и произнесённый к данному моменту фрагмент слов
     */
    getCurrentLineProgress() {
      if (this.lastActiveLineIndex >= 0 && this.lastActiveLineIndex < this.lyrics.length) {
        const line = this.lyrics[this.lastActiveLineIndex];
        const words = line.words || [];
        const spokenWords =
          this.lastActiveWordIndex >= 0
            ? words
                .slice(0, this.lastActiveWordIndex + 1)
                .map((w) => w.word)
                .join(' ')
            : '';
        return {
          section: line.section,
          spokenText: spokenWords || line.text
        };
      }
      return null;
    }
  }

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.SyncEngine = SyncEngine;
})(window);
