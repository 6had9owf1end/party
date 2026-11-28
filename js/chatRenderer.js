/**
 * ============================================================================
 * МОДУЛЬ 2: ОТРИСОВКА ЧАТА С ПОСЛОВНЫМ ДОПОЛНЕНИЕМ РЕПЛИК (ChatRenderer)
 * ============================================================================
 * Отвечает за:
 * - создание и удаление пузырей реплик и разделителей частей песни (Куплет / Припев);
 * - последовательное появление отдельных слов внутри реплики синхронно с вокалом
 *   (слова, чей таймкод ещё не наступил, не отображаются; реплика постепенно
 *   дополняется новыми словами по мере произнесения певцом);
 * - мягкую подсветку текущего произносимого слова (.is-current-word) и текущей реплики (.is-current);
 * - точный пересчёт состояния текста при паузе и перемотке вперёд/назад.
 */

(function (global) {
  'use strict';

  class ChatRenderer {
    constructor(options) {
      this.viewport = options.viewport;
      this.messagesList = options.messagesList;
      this.introCard = options.introCard;
      this.outroCard = options.outroCard;
      this.typingIndicator = options.typingIndicator;
      this.typingLabel = options.typingLabel;
      this.scrollBottomBtn = options.scrollBottomBtn;
      this.messengerShell = options.messengerShell;
      this.headerSectionPill = options.headerSectionPill;
      this.onMessageSeek = options.onMessageSeek || function () {};

      // Карта отрисованных реплик по индексу строки: { el, wordSpans, timeEl }
      this.renderedMessages = new Map();
      // Карта разделителей секций по индексу первой строки секции
      this.renderedDividers = new Map();

      this.currentActiveIndex = -1;
      this.userScrolledUp = false;
      this.isProgrammaticScroll = false;

      this._initScrollListener();
    }

    _initScrollListener() {
      if (!this.viewport) return;

      this.viewport.addEventListener('scroll', () => {
        if (this.isProgrammaticScroll) return;

        const distanceFromBottom =
          this.viewport.scrollHeight - this.viewport.scrollTop - this.viewport.clientHeight;

        this.userScrolledUp = distanceFromBottom > 110;
        if (this.scrollBottomBtn) {
          this.scrollBottomBtn.hidden = !this.userScrolledUp;
        }
      });

      if (this.scrollBottomBtn) {
        this.scrollBottomBtn.addEventListener('click', () => {
          this.userScrolledUp = false;
          this.scrollBottomBtn.hidden = true;
          this.scrollToBottom(true);
        });
      }
    }

    /**
     * Форматирует секунды в строку вида M:SS
     */
    static formatTime(seconds) {
      const s = Math.max(0, Math.floor(Number(seconds) || 0));
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return mins + ':' + (secs < 10 ? '0' + secs : secs);
    }

    /**
     * Проверяет, относится ли секция к припеву
     */
    static isChorusSection(sectionName) {
      if (!sectionName) return false;
      return sectionName.toLowerCase().includes('припев');
    }

    /**
     * Приводит DOM чата и каждое слово внутри реплик в точное соответствие с currentTime.
     * - activeLineIndex: индекс последней начавшейся реплики (первое слово <= currentTime)
     * - activeWordIndex: индекс текущего произносимого слова в activeLineIndex
     * - isInstrumentalPause: true, если сейчас инструментальная пауза (вокал не звучит)
     */
    reconcileState(activeLineIndex, activeWordIndex, currentTime, isInstrumentalPause, lyricsData) {
      const previousActiveIndex = this.currentActiveIndex;
      const epsilon = 0.025;

      // 1. Удаляем реплики и разделители, которые находятся после activeLineIndex (при перемотке назад)
      for (const [idx, msgRecord] of this.renderedMessages.entries()) {
        if (idx > activeLineIndex) {
          msgRecord.el.remove();
          this.renderedMessages.delete(idx);
        }
      }

      for (const [startIdx, divEl] of this.renderedDividers.entries()) {
        if (startIdx > activeLineIndex) {
          divEl.remove();
          this.renderedDividers.delete(startIdx);
        }
      }

      // 2. Добавляем недостающие реплики от 0 до activeLineIndex
      let newlyAddedMessages = 0;
      let newlyRevealedWords = 0;

      for (let i = 0; i <= activeLineIndex; i++) {
        const line = lyricsData[i];
        if (!line) continue;

        const prevSection = i > 0 ? lyricsData[i - 1].section : null;
        const isNewSection = line.section !== prevSection;

        if (isNewSection && !this.renderedDividers.has(i)) {
          const dividerEl = this._createSectionDivider(line.section);
          this.messagesList.appendChild(dividerEl);
          this.renderedDividers.set(i, dividerEl);
        }

        if (!this.renderedMessages.has(i)) {
          const msgRecord = this._createMessageRecord(line, i);
          this.messagesList.appendChild(msgRecord.el);
          this.renderedMessages.set(i, msgRecord);
          newlyAddedMessages++;
        }

        // 3. Обновляем пословное состояние внутри реплики i
        const msgRecord = this.renderedMessages.get(i);
        const words = line.words || [];

        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const wordObj = words[wIdx];
          const span = msgRecord.wordSpans[wIdx];
          if (!span) continue;

          // Слово видимо только если текущее время аудио достигло таймкода этого слова
          const shouldBeRevealed = i < activeLineIndex || wordObj.time <= currentTime + epsilon;
          const wasRevealed = span.classList.contains('is-revealed');

          if (shouldBeRevealed && !wasRevealed) {
            span.classList.add('is-revealed');
            span.hidden = false;
            newlyRevealedWords++;
          } else if (!shouldBeRevealed && wasRevealed) {
            // При перемотке назад скрываем слова, которые ещё не были спеты
            span.classList.remove('is-revealed', 'is-current-word');
            span.hidden = true;
          }

          // Текущее произносимое вокалистом слово подсвечивается, если сейчас не инструментальная пауза
          const isCurrentSungWord =
            !isInstrumentalPause && i === activeLineIndex && wIdx === activeWordIndex;

          span.classList.toggle('is-current-word', isCurrentSungWord);
        }
      }

      // 4. Обновляем подсветку текущей реплики (.is-current)
      for (const [idx, msgRecord] of this.renderedMessages.entries()) {
        const isCurrentLine = idx === activeLineIndex && !isInstrumentalPause;
        msgRecord.el.classList.toggle('is-current', isCurrentLine);
      }

      // 5. Обновляем компактность приветственной карточки
      if (this.introCard) {
        this.introCard.classList.toggle('is-compact', activeLineIndex >= 0);
      }

      // 6. Обновляем атмосферу (переход между куплетом и припевом)
      if (activeLineIndex >= 0 && lyricsData[activeLineIndex]) {
        const currentSection = lyricsData[activeLineIndex].section;
        const isChorus = ChatRenderer.isChorusSection(currentSection);
        this._setAtmosphereSection(isChorus ? 'chorus' : 'verse', currentSection);
      } else {
        this._setAtmosphereSection('intro', 'Ожидание');
      }

      this.currentActiveIndex = activeLineIndex;

      // 7. Автопрокрутка при появлении новой реплики или нового слова в текущей реплике
      if ((newlyAddedMessages > 0 || newlyRevealedWords > 0) && !this.userScrolledUp) {
        this.scrollToBottom();
      } else if (activeLineIndex < previousActiveIndex && activeLineIndex >= 0) {
        this.userScrolledUp = false;
        if (this.scrollBottomBtn) this.scrollBottomBtn.hidden = true;
        this.scrollToBottom();
      }
    }

    /**
     * Обновляет подписи времени в уже отрисованных репликах после ручного редактирования таймингов
     */
    refreshTimingsInDOM(lyricsData) {
      for (const [idx, msgRecord] of this.renderedMessages.entries()) {
        const line = lyricsData[idx];
        if (!line) continue;
        if (msgRecord.timeEl) {
          msgRecord.timeEl.textContent = ChatRenderer.formatTime(line.time);
        }
        const words = line.words || [];
        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const span = msgRecord.wordSpans[wIdx];
          if (span) {
            span.dataset.time = String(words[wIdx].time);
            span.title =
              '«' + words[wIdx].word + '» — ' + Number(words[wIdx].time).toFixed(2) + ' сек';
          }
        }
      }
    }

    /**
     * Создаёт разделитель части композиции (Куплет / Припев)
     */
    _createSectionDivider(sectionName) {
      const isChorus = ChatRenderer.isChorusSection(sectionName);
      const wrapper = document.createElement('div');
      wrapper.className = 'section-divider' + (isChorus ? ' is-chorus-divider' : '');

      const badge = document.createElement('span');
      badge.className = 'section-divider-badge';
      badge.textContent = isChorus ? '✦ ' + sectionName + ' ✦' : sectionName;

      wrapper.appendChild(badge);
      return wrapper;
    }

    /**
     * Создаёт DOM-элемент реплики с отдельными span-узлами для каждого слова
     */
    _createMessageRecord(line, index) {
      const isChorus = ChatRenderer.isChorusSection(line.section);
      const article = document.createElement('article');
      article.className = 'chat-message' + (isChorus ? ' is-chorus' : '');
      article.dataset.index = String(index);
      article.dataset.time = String(line.time);

      const row = document.createElement('div');
      row.className = 'message-content-row';

      const textParagraph = document.createElement('p');
      textParagraph.className = 'message-text';

      const wordSpans = [];
      const words =
        Array.isArray(line.words) && line.words.length > 0
          ? line.words
          : [{ word: line.text, time: line.time }];

      words.forEach((wordObj, wIdx) => {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'lyric-word';
        wordSpan.textContent = wordObj.word;
        wordSpan.dataset.wordIndex = String(wIdx);
        wordSpan.dataset.time = String(wordObj.time);
        wordSpan.title =
          '«' + wordObj.word + '» — ' + Number(wordObj.time).toFixed(2) + ' сек (нажмите для перехода)';
        wordSpan.hidden = true; // Скрыто до наступления точного таймкода слова

        wordSpan.addEventListener('click', (e) => {
          e.stopPropagation();
          const targetTime = parseFloat(wordSpan.dataset.time);
          if (Number.isFinite(targetTime)) {
            this.onMessageSeek(targetTime);
          }
        });

        textParagraph.appendChild(wordSpan);
        // Добавляем пробел после слова (кроме последнего)
        if (wIdx < words.length - 1) {
          textParagraph.appendChild(document.createTextNode(' '));
        }

        wordSpans.push(wordSpan);
      });

      const metaSpan = document.createElement('span');
      metaSpan.className = 'message-meta';

      const starDot = document.createElement('span');
      starDot.className = 'message-star-dot';
      starDot.textContent = '✦';

      const timeSpan = document.createElement('time');
      timeSpan.textContent = ChatRenderer.formatTime(line.time);

      metaSpan.appendChild(starDot);
      metaSpan.appendChild(timeSpan);

      row.appendChild(textParagraph);
      row.appendChild(metaSpan);
      article.appendChild(row);

      article.addEventListener('click', () => {
        const firstWordTime =
          line.words && line.words.length ? line.words[0].time : line.time;
        this.onMessageSeek(firstWordTime);
      });

      return {
        el: article,
        wordSpans: wordSpans,
        timeEl: timeSpan
      };
    }

    /**
     * Переключает визуальную атмосферу чата (вступление / куплет / припев)
     */
    _setAtmosphereSection(mode, labelText) {
      if (this.messengerShell) {
        this.messengerShell.setAttribute('data-section-mode', mode);
      }
      document.body.classList.toggle('is-chorus-active', mode === 'chorus');

      if (this.headerSectionPill) {
        this.headerSectionPill.textContent =
          mode === 'chorus' ? '✦ ' + labelText : labelText;
      }
    }

    /**
     * Управление индикатором инструментальной паузы / вступления
     */
    setInterludeIndicator(visible, label) {
      if (!this.typingIndicator) return;
      const wasHidden = this.typingIndicator.hidden;
      this.typingIndicator.hidden = !visible;
      if (this.typingLabel && label) {
        this.typingLabel.textContent = label;
      }
      if (visible && wasHidden && !this.userScrolledUp) {
        this.scrollToBottom();
      }
    }

    /**
     * Показывает или скрывает финальную открытку после завершения песни
     */
    setOutroVisible(visible) {
      if (!this.outroCard) return;
      const wasHidden = this.outroCard.hidden;
      this.outroCard.hidden = !visible;
      if (visible && wasHidden) {
        this.scrollToBottom(true);
      }
    }

    /**
     * Полный сброс чата в начальное состояние
     */
    resetChat() {
      this.renderedMessages.clear();
      this.renderedDividers.clear();
      if (this.messagesList) {
        this.messagesList.innerHTML = '';
      }
      this.currentActiveIndex = -1;
      this.userScrolledUp = false;
      if (this.scrollBottomBtn) this.scrollBottomBtn.hidden = true;
      if (this.introCard) this.introCard.classList.remove('is-compact');
      this.setInterludeIndicator(false, '');
      this.setOutroVisible(false);
      this._setAtmosphereSection('intro', 'Ожидание');
      if (this.viewport) {
        this.viewport.scrollTop = 0;
      }
    }

    /**
     * Плавная прокрутка чата к последнему сообщению
     */
    scrollToBottom(forceInstant = false) {
      if (!this.viewport) return;
      const animationsDisabled = document.body.classList.contains('animations-disabled');
      const behavior = animationsDisabled || forceInstant ? 'auto' : 'smooth';

      this.isProgrammaticScroll = true;
      requestAnimationFrame(() => {
        try {
          this.viewport.scrollTo({
            top: this.viewport.scrollHeight,
            behavior: behavior
          });
        } catch (_e) {
          this.viewport.scrollTop = this.viewport.scrollHeight;
        }
        setTimeout(() => {
          this.isProgrammaticScroll = false;
        }, 350);
      });
    }
  }

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.ChatRenderer = ChatRenderer;
})(window);
