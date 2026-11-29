import { TicketsPage } from '../pages/TicketsPage';
import { TicketForm } from '../pages/TicketForm';

const page = new TicketsPage();
const form = new TicketForm();

describe('HelpDesk — E2E сценарии', () => {
  beforeEach(() => {
    cy.request('POST', '/api/__reset');
  });

  it('показывает исходные заявки', () => {
    page.open();
    cy.get('[data-testid="page-title"]').should('contain', 'HelpDesk');
    page.items().should('have.length', 4);
    page.count().should('have.text', '4');
  });

  it('создает заявку через форму и показывает ее в списке', () => {
    cy.intercept('POST', '/api/tickets').as('createTicket');
    page.open();

    form.fill({
      title: 'Не работает проектор в 402 аудитории',
      description: 'Нет изображения на экране при подключении ноутбука',
      category: 'hardware',
      priority: 'high'
    });
    form.submit();

    cy.wait('@createTicket').its('response.statusCode').should('eq', 201);
    form.message().should('contain.text', 'Заявка №');
    page.count().should('have.text', '5');
    page.items().should('contain.text', 'Не работает проектор в 402 аудитории');
  });

  it('выполняет поиск и комбинированную фильтрацию', () => {
    cy.intercept('GET', '/api/tickets*').as('getTickets');
    page.open();

    page.setCategory('network');
    page.setStatus('new');
    page.searchFor('VPN');

    cy.wait('@getTickets');
    page.count().should('have.text', '1');
    page.items().should('have.length', 1).and('contain.text', 'VPN недоступен');
  });

  it('переводит заявку в работу и завершает через интерфейс', () => {
    cy.intercept('PATCH', '/api/tickets/*/status').as('changeStatus');
    page.open();

    page.actionButtonFor(1).should('have.text', 'В работу').click();
    cy.wait('@changeStatus').its('response.statusCode').should('eq', 200);

    page.actionButtonFor(1).should('have.text', 'Завершить').click();
    cy.wait('@changeStatus').its('response.statusCode').should('eq', 200);

    cy.get('[data-testid="ticket-item"][data-id="1"]')
      .should('contain.text', 'Завершена')
      .find('button')
      .should('not.exist');
  });

  it('отображает HTML-разметку в тексте как обычный текст', () => {
    page.open();

    form.fill({
      title: '<img src=x onerror="window.__xss=1"> Тест',
      description: '<script>window.__xss2=1</script> Описание заявки',
      category: 'software',
      priority: 'low'
    });
    form.submit();

    page.items().should('contain.text', '<img src=x onerror="window.__xss=1"> Тест');
    cy.window().its('__xss').should('be.undefined');
    cy.window().its('__xss2').should('be.undefined');
  });
});