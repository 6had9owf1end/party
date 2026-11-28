/**
 * ============================================================================
 * МОДУЛЬ 2: ОТРИСОВКА ЧАТА (ChatRenderer)
 * ============================================================================
 * Отвечает за:
 * - создание и удаление пузырей сообщений и разделителей частей песни (Куплет / Припев);
 * - выделение текущей активной строки (.is-current) и особое оформление припева (.is-chorus);
 * - плавную автоматическую прокрутку чата вниз при появлении новых строк;
 * - визуальный переход атмосферы между куплетом и припевом.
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

      // Карта отрисованных элементов по индексу строки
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

        // Если пользователь прокрутил чат вверх более чем на 110px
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
     * Приводит DOM чата в точное соответствие с индексом текущей строки `activeIndex`.
     * Поддерживает последовательное появление, перемотку назад (сброс лишних сообщений)
     * и перемотку вперёд.
     */
    reconcileMessages(activeIndex, lyricsData) {
      const previousActiveIndex = this.currentActiveIndex;

      // 1. Удаляем сообщения и разделители, которые находятся после activeIndex (при перемотке назад)
      for (const [idx, msgEl] of this.renderedMessages.entries()) {
        if (idx > activeIndex) {
          msgEl.remove();
          this.renderedMessages.delete(idx);
        }
      }

      for (const [startIdx, divEl] of this.renderedDividers.entries()) {
        if (startIdx > activeIndex) {
          divEl.remove();
          this.renderedDividers.delete(startIdx);
        }
      }

      // 2. Добавляем недостающие сообщения от 0 до activeIndex
      let newlyAddedCount = 0;
      for (let i = 0; i <= activeIndex; i++) {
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
          const messageEl = this._createMessageElement(line, i);
          this.messagesList.appendChild(messageEl);
          this.renderedMessages.set(i, messageEl);
          newlyAddedCount++;
        }
      }

      // 3. Обновляем подсветку текущей строки (.is-current)
      for (const [idx, msgEl] of this.renderedMessages.entries()) {
        if (idx === activeIndex) {
          msgEl.classList.add('is-current');
        } else {
          msgEl.classList.remove('is-current');
        }
      }

      // 4. Обновляем компактность приветственной карточки
      if (this.introCard) {
        this.introCard.classList.toggle('is-compact', activeIndex >= 0);
      }

      // 5. Обновляем атмосферу (переход между куплетом и припевом)
      if (activeIndex >= 0 && lyricsData[activeIndex]) {
        const currentSection = lyricsData[activeIndex].section;
        const isChorus = ChatRenderer.isChorusSection(currentSection);
        this._setAtmosphereSection(isChorus ? 'chorus' : 'verse', currentSection);
      } else {
        this._setAtmosphereSection('intro', 'Ожидание');
      }

      this.currentActiveIndex = activeIndex;

      // 6. Если появились новые сообщения или произошла перемотка назад, прокручиваем чат
      if (newlyAddedCount > 0 && !this.userScrolledUp) {
        this.scrollToBottom();
      } else if (activeIndex < previousActiveIndex && activeIndex >= 0) {
        // При перемотке назад прокручиваем к текущей активной строке
        this.userScrolledUp = false;
        if (this.scrollBottomBtn) this.scrollBottomBtn.hidden = true;
        this.scrollToBottom();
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
     * Создаёт DOM-элемент сообщения со строкой песни
     */
    _createMessageElement(line, index) {
      const isChorus = ChatRenderer.isChorusSection(line.section);
      const article = document.createElement('article');
      article.className = 'chat-message' + (isChorus ? ' is-chorus' : '');
      article.dataset.index = String(index);
      article.dataset.time = String(line.time);
      article.title = 'Нажмите, чтобы перейти к этой строке (' + ChatRenderer.formatTime(line.time) + ')';

      const row = document.createElement('div');
      row.className = 'message-content-row';

      const textSpan = document.createElement('p');
      textSpan.className = 'message-text';
      textSpan.textContent = line.text;

      const metaSpan = document.createElement('span');
      metaSpan.className = 'message-meta';

      const starDot = document.createElement('span');
      starDot.className = 'message-star-dot';
      starDot.textContent = '✦';

      const timeSpan = document.createElement('time');
      timeSpan.textContent = ChatRenderer.formatTime(line.time);

      metaSpan.appendChild(starDot);
      metaSpan.appendChild(timeSpan);

      row.appendChild(textSpan);
      row.appendChild(metaSpan);
      article.appendChild(row);

      article.addEventListener('click', () => {
        this.onMessageSeek(line.time);
      });

      return article;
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
     * Управление индикатором музыкального проигрыша («вступление...» / «проигрыш...»)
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
