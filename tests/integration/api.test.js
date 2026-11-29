'use strict';

const { createApp } = require('../../src/app');
const { initialTickets } = require('../../src/store');

let server;
let base;

beforeEach(async () => {
  server = createApp({ seed: initialTickets() });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health отвечает HTTP 200', async () => {
  const response = await fetch(`${base}/api/health`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('POST /api/tickets создает корректную заявку и она возвращается в GET', async () => {
  // Arrange
  const payload = {
    title: 'Сбой принтера',
    description: 'Принтер в аудитории не отвечает',
    category: 'hardware',
    priority: 'medium'
  };

  // Act
  const response = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await response.json();
  const listRes = await fetch(`${base}/api/tickets`);
  const listBody = await listRes.json();

  // Assert
  expect(response.status).toBe(201);
  expect(body.ticket.id).toBe(5);
  expect(body.ticket.status).toBe('new');
  expect(listBody.total).toBe(5);
  expect(listBody.items.some((t) => t.id === body.ticket.id)).toBe(true);
});

test('ошибка валидации POST возвращает 400 и не меняет число заявок', async () => {
  // Arrange
  const before = await (await fetch(`${base}/api/tickets`)).json();

  // Act
  const res = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Мало',
      description: 'Коротко',
      category: 'bad_cat',
      priority: 'low'
    })
  });
  const after = await (await fetch(`${base}/api/tickets`)).json();

  // Assert
  expect(res.status).toBe(400);
  expect(after.total).toBe(before.total);
});

test('комбинация фильтров search + status + category работает как AND', async () => {
  // Arrange & Act
  const res = await fetch(`${base}/api/tickets?search=vpn&status=new&category=network`);
  const data = await res.json();

  // Assert
  expect(res.status).toBe(200);
  expect(data.total).toBe(1);
  expect(data.items[0].id).toBe(1);
});

test('запрещенный переход статуса через PATCH возвращает 409 и не меняет статус', async () => {
  // Arrange & Act
  const res = await fetch(`${base}/api/tickets/4/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'new' })
  });
  const list = await (await fetch(`${base}/api/tickets`)).json();
  const ticket4 = list.items.find((t) => t.id === 4);

  // Assert
  expect(res.status).toBe(409);
  expect(ticket4.status).toBe('resolved');
});

test('порядок заявок в GET /api/tickets: high -> medium -> low, затем новее выше', async () => {
  // Arrange & Act
  const res = await fetch(`${base}/api/tickets`);
  const data = await res.json();

  // Assert
  expect(res.status).toBe(200);
  expect(data.items.map((t) => t.id)).toEqual([4, 1, 2, 3]);
});

test('RED для TDD: фильтрация GET /api/tickets?priority=high возвращает только high заявки', async () => {
  // Arrange & Act
  const res = await fetch(`${base}/api/tickets?priority=high`);
  const data = await res.json();

  // Assert
  expect(res.status).toBe(200);
  expect(data.items.length).toBeGreaterThan(0);
  expect(data.items.every((t) => t.priority === 'high')).toBe(true);
});