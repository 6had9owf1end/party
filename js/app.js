/**
 * ============================================================================
 * ТОЧКА ВХОДА ПРИЛОЖЕНИЯ: «ЗНАК» — Интерактивный музыкальный чат
 * ============================================================================
 * Связывает логические модули:
 * 1. AudioManager (управление аудио и синхронным таймером)
 * 2. ChatRenderer (отрисовка сообщений чата и переходов куплет/припев)
 * 3. SyncEngine (синхронизация текста по currentTime)
 * 4. UIController (управление интерфейсом, настройками и звёздным фоном)
 */

(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const appNamespace = global.ZnakApp || {};
    const {
      AUDIO_CONFIG,
      LYRICS_DATA,
      AudioManager,
      ChatRenderer,
      SyncEngine,
      UIController
    } = appNamespace;

    if (!AudioManager || !ChatRenderer || !SyncEngine || !UIController) {
      return;
    }

    const audioElement = document.getElementById('audioElement');
    const audioManager = new AudioManager(audioElement, AUDIO_CONFIG);

    const chatRenderer = new ChatRenderer({
      viewport: document.getElementById('chatViewport'),
      messagesList: document.getElementById('messagesList'),
      introCard: document.getElementById('introCard'),
      outroCard: document.getElementById('outroCard'),
      typingIndicator: document.getElementById('typingIndicator'),
      typingLabel: document.getElementById('typingLabel'),
      scrollBottomBtn: document.getElementById('scrollBottomBtn'),
      messengerShell: document.getElementById('messengerShell'),
      headerSectionPill: document.getElementById('headerSectionPill'),
      onMessageSeek: (targetSeconds) => {
        audioManager.seek(targetSeconds);
      }
    });

    const syncEngine = new SyncEngine(LYRICS_DATA, chatRenderer);

    const uiController = new UIController({
      audioManager,
      syncEngine,
      chatRenderer,
      lyricsData: LYRICS_DATA
    });

    // Проверяем наличие штатного аудиофайла audio/znak.mp3
    audioManager.probeDefaultAudio();

    // Экспортируем ссылку на экземпляр для удобной отладки при необходимости
    appNamespace.instance = {
      audioManager,
      chatRenderer,
      syncEngine,
      uiController
    };
  });
})(window);
