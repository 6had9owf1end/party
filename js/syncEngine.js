/**
 * ============================================================================
 * МОДУЛЬ 3: СИНХРОНИЗАЦИЯ СООБЩЕНИЙ (SyncEngine)
 * ============================================================================
 * Отвечает за:
 * - строгую привязку появления строк песни к текущему времени аудио (`currentTime`),
 *   без использования ненадёжных цепочек setTimeout;
 * - мгновенную остановку появления строк на паузе;
 * - корректный сброс и повторное появление сообщений при перемотке назад или вперёд;
 * - определение музыкальных проигрышей между куплетами и припевами.
 */

(function (global) {
  'use strict';

  class SyncEngine {
    constructor(lyricsData, chatRenderer) {
      // Копируем и гарантируем сортировку по времени появления
      this.lyrics = Array.isArray(lyricsData)
        ? lyricsData.slice().sort((a, b) => a.time - b.time)
        : [];
      this.renderer = chatRenderer;
      this.lastActiveIndex = -1;
      this.isTrackCompleted = false;
    }

    /**
     * Вычисляет индекс текущей активной строки для заданного времени `currentTime`
     */
    findActiveIndexAtTime(currentTime) {
      const epsilon = 0.04; // Допуск 40 мс для точного попадания кадра
      let activeIdx = -1;

      for (let i = 0; i < this.lyrics.length; i++) {
        if (this.lyrics[i].time <= currentTime + epsilon) {
          activeIdx = i;
        } else {
          break;
        }
      }

      return activeIdx;
    }

    /**
     * Главный метод синхронизации, вызываемый при каждом изменении `currentTime`
     */
    syncWithTime(currentTime, isPlaying, duration) {
      // Если пользователь перемотал в самое начало (0:00)
      if (currentTime <= 0.05 && this.lastActiveIndex !== -1) {
        this.lastActiveIndex = -1;
        this.isTrackCompleted = false;
        this.renderer.resetChat();
      }

      const activeIndex = this.findActiveIndexAtTime(currentTime);

      // Если пользователь перемотал назад из конца трека, скрываем финальную открытку
      if (this.isTrackCompleted && currentTime < duration - 1.5) {
        this.isTrackCompleted = false;
        this.renderer.setOutroVisible(false);
      }

      // Обновляем список сообщений в DOM при изменении индекса активной строки
      if (activeIndex !== this.lastActiveIndex) {
        this.renderer.reconcileMessages(activeIndex, this.lyrics);
        this.lastActiveIndex = activeIndex;
      }

      // Управление индикатором вступления / проигрыша
      this._updateInterludeState(currentTime, activeIndex, isPlaying);
    }

    /**
     * Определяет, идёт ли сейчас инструментальное вступление или проигрыш между частями
     */
    _updateInterludeState(currentTime, activeIndex, isPlaying) {
      if (!isPlaying || this.isTrackCompleted) {
        this.renderer.setInterludeIndicator(false, '');
        return;
      }

      const firstLine = this.lyrics[0];
      if (activeIndex === -1 && firstLine && currentTime < firstLine.time) {
        this.renderer.setInterludeIndicator(true, 'вступление...');
        return;
      }

      const currentLine = this.lyrics[activeIndex];
      const nextLine = this.lyrics[activeIndex + 1];

      if (currentLine && nextLine) {
        const gap = nextLine.time - currentLine.time;
        const elapsedSinceCurrent = currentTime - currentLine.time;

        // Если между строками длинный музыкальный проигрыш (> 7.5 сек)
        if (gap >= 7.5 && elapsedSinceCurrent >= 4.2 && currentTime < nextLine.time - 0.4) {
          this.renderer.setInterludeIndicator(true, 'музыкальный проигрыш...');
          return;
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
     * Возвращает текущую активную строку или null
     */
    getCurrentLine() {
      if (this.lastActiveIndex >= 0 && this.lastActiveIndex < this.lyrics.length) {
        return this.lyrics[this.lastActiveIndex];
      }
      return null;
    }
  }

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.SyncEngine = SyncEngine;
})(window);
