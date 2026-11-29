'use strict';

const {
  normalizeTitle,
  validateTicketInput,
  canChangeStatus,
  filterAndSort
} = require('../../src/core');

describe('Базовые и собственные unit-тесты', () => {
  test('удаляет пробелы по краям и сжимает внутренние пробелы в теме', () => {
    expect(normalizeTitle('  Ошибка   принтера   в\tкабинете  ')).toBe('Ошибка принтера в кабинете');
  });

  test('отклоняет неизвестную категорию', () => {
    const errors = validateTicketInput({
      title: 'Ошибка печати',
      description: 'Принтер не печатает документ',
      category: 'unknown',
      priority: 'low'
    });
    expect(errors).toHaveProperty('category');
  });

  test('запрещает возвращение из закрытого статуса', () => {
    expect(canChangeStatus('resolved', 'new')).toBe(false);
  });

  test.each([
    ['5 символов после trim', 'Сбой!', false], // ИСПРАВЛЕНО: 'Сбой ' давало 4 символа после trim()
    ['80 символов', 'А'.repeat(80), false],
    ['4 символа (меньше минимума)', 'Сбой', true],
    ['81 символ (больше максимума)', 'А'.repeat(81), true]
  ])('граница длины темы: %s', (_label, title, hasError) => {
    const errors = validateTicketInput({
      title,
      description: 'Корректное описание заявки длиной более 10 символов',
      category: 'software',
      priority: 'medium'
    });
    if (hasError) {
      expect(errors).toHaveProperty('title');
    } else {
      expect(errors.title).toBeUndefined();
    }
  });

  test.each([
    ['10 символов после trim', '  1234567890  ', false],
    ['9 символов', '123456789', true],
    ['500 символов', 'Б'.repeat(500), false],
    ['501 символ', 'Б'.repeat(501), true]
  ])('граница длины описания: %s', (_label, description, hasError) => {
    const errors = validateTicketInput({
      title: 'Корректная тема',
      description,
      category: 'network',
      priority: 'low'
    });
    if (hasError) {
      expect(errors).toHaveProperty('description');
    } else {
      expect(errors.description).toBeUndefined();
    }
  });

  test.each([
    ['new', 'in_progress', true],
    ['in_progress', 'resolved', true],
    ['new', 'resolved', false], // Прямой переход запрещен
    ['resolved', 'in_progress', false]
  ])('переход статуса %s -> %s', (from, to, expected) => {
    expect(canChangeStatus(from, to)).toBe(expected);
  });

  test('сортирует по приоритету (high -> medium -> low) и по убыванию createdAt', () => {
    const tickets = [
      { id: 1, title: 'Low старый', description: 'Описание 1', category: 'hardware', priority: 'low', status: 'new', createdAt: '2026-10-05T10:00:00.000Z' },
      { id: 2, title: 'High ранний', description: 'Описание 2', category: 'network', priority: 'high', status: 'new', createdAt: '2026-10-01T10:00:00.000Z' },
      { id: 3, title: 'High новый', description: 'Описание 3', category: 'software', priority: 'high', status: 'in_progress', createdAt: '2026-10-03T10:00:00.000Z' },
      { id: 4, title: 'Medium', description: 'Описание 4', category: 'software', priority: 'medium', status: 'new', createdAt: '2026-10-04T10:00:00.000Z' }
    ];
    const sorted = filterAndSort(tickets);
    expect(sorted.map((t) => t.id)).toEqual([3, 2, 4, 1]);
  });

  test('ищет без учета регистра и с обрезкой пробелов в теме или описании', () => {
    const tickets = [
      { id: 1, title: 'Сбой VPN в корпусе', description: 'Нет сети', category: 'network', priority: 'high', status: 'new', createdAt: '2026-10-01T10:00:00.000Z' },
      { id: 2, title: 'Другая заявка', description: 'Проблема с Wi-Fi', category: 'network', priority: 'low', status: 'new', createdAt: '2026-10-02T10:00:00.000Z' }
    ];
    const found = filterAndSort(tickets, { search: '  vpn  ' });
    expect(found.map((t) => t.id)).toEqual([1]);
  });
});