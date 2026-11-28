/**
 * ============================================================================
 * МОДУЛЬ ДАННЫХ: Пословная синхронизация песни «Знак» (группа «Перемотка»)
 * ============================================================================
 *
 * КАК РЕДАКТИРОВАТЬ ТАЙМИНГИ ВРУЧНУЮ:
 * 1. Прямо в этом файле: у каждого слова в массиве `words` есть поле `time`
 *    (точное время начала произнесения слова в секундах, например `37.80`).
 * 2. Или прямо в браузере: откройте иконку «Настройки звука» (справа вверху)
 *    -> нажмите «Редактор таймингов слов», чтобы подстроить таймкод любого слова
 *    на лету и при желании экспортировать готовый код.
 */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'znak_word_timings_v1';

  const AUDIO_CONFIG = {
    title: 'Знак',
    artist: 'Перемотка',
    defaultSrc: 'audio/znak.mp3',
    fallbackDuration: 194, // 03:14 (194 секунды)
    forceDirectLoad: true,
    areTimestampsApproximate: false
  };

  /**
   * Исходный массив реплик (строк) песни с точными пословными таймкодами.
   * Каждая реплика содержит:
   * - text: полный текст строки (неизменный оригинал)
   * - time: время начала первого слова реплики (в секундах)
   * - endTime: время окончания звучания последнего слова реплики (в секундах)
   * - section: часть композиции («Куплет 1», «Припев 1», «Куплет 2», «Припев 2»)
   * - words: массив объектов { word: 'слово', time: секунда_начала }
   */
  const DEFAULT_LYRICS_DATA = [
    // ==================== КУПЛЕТ 1 (00:37.80 – 00:55.00) ====================
    {
      text: 'В робких словах твоих услышав напев,',
      time: 37.80,
      endTime: 41.60,
      section: 'Куплет 1',
      words: [
        { word: 'В', time: 37.80 },
        { word: 'робких', time: 38.05 },
        { word: 'словах', time: 38.70 },
        { word: 'твоих', time: 39.40 },
        { word: 'услышав', time: 40.05 },
        { word: 'напев,', time: 40.80 }
      ]
    },
    {
      text: 'Как грубое сердце задрожало струной.',
      time: 41.90,
      endTime: 45.85,
      section: 'Куплет 1',
      words: [
        { word: 'Как', time: 41.90 },
        { word: 'грубое', time: 42.25 },
        { word: 'сердце', time: 43.10 },
        { word: 'задрожало', time: 43.95 },
        { word: 'струной.', time: 44.95 }
      ]
    },
    {
      text: 'Опалённые руки поведают мне,',
      time: 46.20,
      endTime: 50.35,
      section: 'Куплет 1',
      words: [
        { word: 'Опалённые', time: 46.20 },
        { word: 'руки', time: 47.55 },
        { word: 'поведают', time: 48.55 },
        { word: 'мне,', time: 49.75 }
      ]
    },
    {
      text: 'Что бунтующий странник влюбился в огонь.',
      time: 50.65,
      endTime: 55.00,
      section: 'Куплет 1',
      words: [
        { word: 'Что', time: 50.65 },
        { word: 'бунтующий', time: 51.05 },
        { word: 'странник', time: 52.10 },
        { word: 'влюбился', time: 53.05 },
        { word: 'в', time: 53.85 },
        { word: 'огонь.', time: 54.05 }
      ]
    },

    // ==================== ПРИПЕВ 1 (01:12.00 – 01:45.30) ====================
    {
      text: 'Дай же мне чёткий знак,',
      time: 72.00,
      endTime: 74.45,
      section: 'Припев 1',
      words: [
        { word: 'Дай', time: 72.00 },
        { word: 'же', time: 72.45 },
        { word: 'мне', time: 72.80 },
        { word: 'чёткий', time: 73.25 },
        { word: 'знак,', time: 74.00 }
      ]
    },
    {
      text: 'Свободы флаг',
      time: 74.55,
      endTime: 76.65,
      section: 'Припев 1',
      words: [
        { word: 'Свободы', time: 74.55 },
        { word: 'флаг', time: 75.95 }
      ]
    },
    {
      text: 'Я ввысь подниму.',
      time: 76.80,
      endTime: 79.10,
      section: 'Припев 1',
      words: [
        { word: 'Я', time: 76.80 },
        { word: 'ввысь', time: 77.20 },
        { word: 'подниму.', time: 77.75 }
      ]
    },
    {
      text: 'Просто поверь ты в нас,',
      time: 80.70,
      endTime: 83.25,
      section: 'Припев 1',
      words: [
        { word: 'Просто', time: 80.70 },
        { word: 'поверь', time: 81.40 },
        { word: 'ты', time: 82.15 },
        { word: 'в', time: 82.55 },
        { word: 'нас,', time: 82.75 }
      ]
    },
    {
      text: 'И в горький час',
      time: 83.35,
      endTime: 85.40,
      section: 'Припев 1',
      words: [
        { word: 'И', time: 83.35 },
        { word: 'в', time: 83.65 },
        { word: 'горький', time: 83.90 },
        { word: 'час', time: 84.75 }
      ]
    },
    {
      text: 'К тебе я приду.',
      time: 85.50,
      endTime: 87.70,
      section: 'Припев 1',
      words: [
        { word: 'К', time: 85.50 },
        { word: 'тебе', time: 85.70 },
        { word: 'я', time: 86.30 },
        { word: 'приду.', time: 86.65 }
      ]
    },
    {
      text: 'Дай же мне чёткий знак,',
      time: 89.50,
      endTime: 91.95,
      section: 'Припев 1',
      words: [
        { word: 'Дай', time: 89.50 },
        { word: 'же', time: 89.95 },
        { word: 'мне', time: 90.30 },
        { word: 'чёткий', time: 90.75 },
        { word: 'знак,', time: 91.50 }
      ]
    },
    {
      text: 'Свободы флаг',
      time: 92.05,
      endTime: 94.15,
      section: 'Припев 1',
      words: [
        { word: 'Свободы', time: 92.05 },
        { word: 'флаг', time: 93.45 }
      ]
    },
    {
      text: 'Я ввысь подниму.',
      time: 94.30,
      endTime: 96.60,
      section: 'Припев 1',
      words: [
        { word: 'Я', time: 94.30 },
        { word: 'ввысь', time: 94.70 },
        { word: 'подниму.', time: 95.25 }
      ]
    },
    {
      text: 'Просто поверь ты в нас,',
      time: 98.20,
      endTime: 100.75,
      section: 'Припев 1',
      words: [
        { word: 'Просто', time: 98.20 },
        { word: 'поверь', time: 98.90 },
        { word: 'ты', time: 99.65 },
        { word: 'в', time: 100.05 },
        { word: 'нас,', time: 100.25 }
      ]
    },
    {
      text: 'И в горький час',
      time: 100.85,
      endTime: 102.90,
      section: 'Припев 1',
      words: [
        { word: 'И', time: 100.85 },
        { word: 'в', time: 101.15 },
        { word: 'горький', time: 101.40 },
        { word: 'час', time: 102.25 }
      ]
    },
    {
      text: 'К тебе я приду.',
      time: 103.00,
      endTime: 105.30,
      section: 'Припев 1',
      words: [
        { word: 'К', time: 103.00 },
        { word: 'тебе', time: 103.20 },
        { word: 'я', time: 103.80 },
        { word: 'приду.', time: 104.15 }
      ]
    },

    // ==================== КУПЛЕТ 2 (01:47.60 – 02:05.00) ====================
    {
      text: 'В засохшие земли приходят дожди,',
      time: 107.60,
      endTime: 111.55,
      section: 'Куплет 2',
      words: [
        { word: 'В', time: 107.60 },
        { word: 'засохшие', time: 107.85 },
        { word: 'земли', time: 108.95 },
        { word: 'приходят', time: 109.75 },
        { word: 'дожди,', time: 110.65 }
      ]
    },
    {
      text: 'И вечные зимы подружат с весной.',
      time: 111.80,
      endTime: 115.85,
      section: 'Куплет 2',
      words: [
        { word: 'И', time: 111.80 },
        { word: 'вечные', time: 112.15 },
        { word: 'зимы', time: 113.05 },
        { word: 'подружат', time: 113.85 },
        { word: 'с', time: 114.70 },
        { word: 'весной.', time: 114.90 }
      ]
    },
    {
      text: 'Холодные губы превратятся в цветы,',
      time: 116.10,
      endTime: 120.25,
      section: 'Куплет 2',
      words: [
        { word: 'Холодные', time: 116.10 },
        { word: 'губы', time: 117.40 },
        { word: 'превратятся', time: 118.25 },
        { word: 'в', time: 119.25 },
        { word: 'цветы,', time: 119.45 }
      ]
    },
    {
      text: 'А чёрствые камни обернутся в ладонь.',
      time: 120.50,
      endTime: 124.90,
      section: 'Куплет 2',
      words: [
        { word: 'А', time: 120.50 },
        { word: 'чёрствые', time: 120.85 },
        { word: 'камни', time: 121.90 },
        { word: 'обернутся', time: 122.75 },
        { word: 'в', time: 123.70 },
        { word: 'ладонь.', time: 123.90 }
      ]
    },

    // ==================== ПРИПЕВ 2 (02:21.80 – 02:55.20) ====================
    {
      text: 'Дай же мне чёткий знак,',
      time: 141.80,
      endTime: 144.30,
      section: 'Припев 2',
      words: [
        { word: 'Дай', time: 141.80 },
        { word: 'же', time: 142.25 },
        { word: 'мне', time: 142.60 },
        { word: 'чёткий', time: 143.05 },
        { word: 'знак,', time: 143.80 }
      ]
    },
    {
      text: 'Свободы флаг',
      time: 144.40,
      endTime: 146.45,
      section: 'Припев 2',
      words: [
        { word: 'Свободы', time: 144.40 },
        { word: 'флаг', time: 145.75 }
      ]
    },
    {
      text: 'Я ввысь подниму.',
      time: 146.60,
      endTime: 148.90,
      section: 'Припев 2',
      words: [
        { word: 'Я', time: 146.60 },
        { word: 'ввысь', time: 147.00 },
        { word: 'подниму.', time: 147.55 }
      ]
    },
    {
      text: 'Просто поверь ты в нас,',
      time: 150.50,
      endTime: 153.05,
      section: 'Припев 2',
      words: [
        { word: 'Просто', time: 150.50 },
        { word: 'поверь', time: 151.20 },
        { word: 'ты', time: 151.95 },
        { word: 'в', time: 152.35 },
        { word: 'нас,', time: 152.55 }
      ]
    },
    {
      text: 'И в горький час',
      time: 153.15,
      endTime: 155.20,
      section: 'Припев 2',
      words: [
        { word: 'И', time: 153.15 },
        { word: 'в', time: 153.45 },
        { word: 'горький', time: 153.70 },
        { word: 'час', time: 154.55 }
      ]
    },
    {
      text: 'К тебе я приду.',
      time: 155.30,
      endTime: 157.50,
      section: 'Припев 2',
      words: [
        { word: 'К', time: 155.30 },
        { word: 'тебе', time: 155.50 },
        { word: 'я', time: 156.10 },
        { word: 'приду.', time: 156.45 }
      ]
    },
    {
      text: 'Дай же мне чёткий знак,',
      time: 159.20,
      endTime: 161.70,
      section: 'Припев 2',
      words: [
        { word: 'Дай', time: 159.20 },
        { word: 'же', time: 159.65 },
        { word: 'мне', time: 160.00 },
        { word: 'чёткий', time: 160.45 },
        { word: 'знак,', time: 161.20 }
      ]
    },
    {
      text: 'Свободы флаг',
      time: 161.80,
      endTime: 163.85,
      section: 'Припев 2',
      words: [
        { word: 'Свободы', time: 161.80 },
        { word: 'флаг', time: 163.15 }
      ]
    },
    {
      text: 'Я ввысь подниму.',
      time: 164.00,
      endTime: 166.30,
      section: 'Припев 2',
      words: [
        { word: 'Я', time: 164.00 },
        { word: 'ввысь', time: 164.40 },
        { word: 'подниму.', time: 164.95 }
      ]
    },
    {
      text: 'Просто поверь ты в нас,',
      time: 167.80,
      endTime: 170.35,
      section: 'Припев 2',
      words: [
        { word: 'Просто', time: 167.80 },
        { word: 'поверь', time: 168.50 },
        { word: 'ты', time: 169.25 },
        { word: 'в', time: 169.65 },
        { word: 'нас,', time: 169.85 }
      ]
    },
    {
      text: 'И в горький час',
      time: 170.50,
      endTime: 172.55,
      section: 'Припев 2',
      words: [
        { word: 'И', time: 170.50 },
        { word: 'в', time: 170.80 },
        { word: 'горький', time: 171.05 },
        { word: 'час', time: 171.90 }
      ]
    },
    {
      text: 'К тебе я приду.',
      time: 172.70,
      endTime: 175.00,
      section: 'Припев 2',
      words: [
        { word: 'К', time: 172.70 },
        { word: 'тебе', time: 172.90 },
        { word: 'я', time: 173.50 },
        { word: 'приду.', time: 173.85 }
      ]
    }
  ];

  /**
   * Глубокое клонирование данных текста
   */
  function cloneLyricsData(data) {
    return data.map((line) => ({
      text: line.text,
      time: line.words && line.words.length ? Number(line.words[0].time) : Number(line.time),
      endTime: Number(line.endTime || (line.words && line.words.length ? line.words[line.words.length - 1].time + 1.2 : line.time + 3)),
      section: line.section,
      words: (line.words || []).map((w) => ({
        word: w.word,
        time: Number(w.time)
      }))
    }));
  }

  /**
   * Загружает сохранённые пользователем пословные тайминги из localStorage (если редактировались)
   */
  function loadLyricsData() {
    const base = cloneLyricsData(DEFAULT_LYRICS_DATA);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const savedMatrix = JSON.parse(raw);
      if (!Array.isArray(savedMatrix) || savedMatrix.length !== base.length) {
        return base;
      }
      for (let i = 0; i < base.length; i++) {
        const savedWords = savedMatrix[i];
        if (Array.isArray(savedWords) && savedWords.length === base[i].words.length) {
          for (let j = 0; j < base[i].words.length; j++) {
            const val = Number(savedWords[j]);
            if (Number.isFinite(val) && val >= 0) {
              base[i].words[j].time = Number(val.toFixed(2));
            }
          }
          base[i].time = base[i].words[0].time;
          base[i].endTime = Math.max(
            base[i].endTime,
            base[i].words[base[i].words.length - 1].time + 1.1
          );
        }
      }
    } catch (_e) {
      // В случае ошибки чтения localStorage возвращаем штатные таймкоды
    }
    return base;
  }

  /**
   * Сохраняет пользовательские правки таймкодов слов в localStorage
   */
  function saveCustomWordTimings(lyricsData) {
    try {
      const matrix = lyricsData.map((line) =>
        line.words.map((w) => Number(Number(w.time).toFixed(2)))
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(matrix));
    } catch (_e) {}
  }

  /**
   * Сбрасывает таймкоды слов к эталонным значениям
   */
  function resetCustomWordTimings() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_e) {}
    return cloneLyricsData(DEFAULT_LYRICS_DATA);
  }

  const LYRICS_DATA = loadLyricsData();

  global.ZnakApp = global.ZnakApp || {};
  global.ZnakApp.AUDIO_CONFIG = AUDIO_CONFIG;
  global.ZnakApp.DEFAULT_LYRICS_DATA = DEFAULT_LYRICS_DATA;
  global.ZnakApp.LYRICS_DATA = LYRICS_DATA;
  global.ZnakApp.saveCustomWordTimings = saveCustomWordTimings;
  global.ZnakApp.resetCustomWordTimings = resetCustomWordTimings;
})(window);
