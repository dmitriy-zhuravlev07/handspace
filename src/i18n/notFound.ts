/**
 * Text for the 404 page. Kept apart from the app's dictionaries so that page stays light
 * (no React, no full message set); same three locales, same storage key for the choice.
 */

const en = {
  title: 'Page not found — Handspace',
  eyebrow: 'ERROR 404 · NOT FOUND',
  heading: 'This page is out of frame',
  text: 'Nothing lives at this address. The link may be outdated or mistyped, or the page has moved.',
  requested: 'ADDRESS',
  badge: 'NO SIGNAL',
  home: 'Open Handspace',
  hint: 'All five experiments are on the home page:',
  scenes: ['Light', 'Field', 'Trace', 'Orbit', 'Nodes'],
  brandHome: 'Handspace home page',
  language: 'Interface language',
  art: 'An empty camera frame with no signal',
}

export type NotFoundMessages = typeof en

const ru: NotFoundMessages = {
  title: 'Страница не найдена — Handspace',
  eyebrow: 'ОШИБКА 404 · НЕ НАЙДЕНО',
  heading: 'Эта страница вне кадра',
  text: 'По этому адресу ничего нет. Возможно, ссылка устарела, в ней опечатка или страницу перенесли.',
  requested: 'АДРЕС',
  badge: 'НЕТ СИГНАЛА',
  home: 'Открыть Handspace',
  hint: 'Все пять экспериментов — на главной:',
  scenes: ['Свет', 'Поле', 'След', 'Орбита', 'Ноды'],
  brandHome: 'Главная страница Handspace',
  language: 'Язык интерфейса',
  art: 'Пустой кадр камеры без сигнала',
}

const uk: NotFoundMessages = {
  title: 'Сторінку не знайдено — Handspace',
  eyebrow: 'ПОМИЛКА 404 · НЕ ЗНАЙДЕНО',
  heading: 'Ця сторінка поза кадром',
  text: 'За цією адресою нічого немає. Можливо, посилання застаріло, у ньому помилка або сторінку перенесли.',
  requested: 'АДРЕСА',
  badge: 'НЕМАЄ СИГНАЛУ',
  home: 'Відкрити Handspace',
  hint: 'Усі п’ять експериментів — на головній:',
  scenes: ['Світло', 'Поле', 'Слід', 'Орбіта', 'Ноди'],
  brandHome: 'Головна сторінка Handspace',
  language: 'Мова інтерфейсу',
  art: 'Порожній кадр камери без сигналу',
}

export type NotFoundLocale = 'en' | 'ru' | 'uk'

export const NOT_FOUND: Record<NotFoundLocale, NotFoundMessages> = { en, ru, uk }

export const NOT_FOUND_LOCALES: { id: NotFoundLocale; label: string; name: string }[] = [
  { id: 'en', label: 'EN', name: 'English' },
  { id: 'ru', label: 'RU', name: 'Русский' },
  { id: 'uk', label: 'UA', name: 'Українська' },
]
