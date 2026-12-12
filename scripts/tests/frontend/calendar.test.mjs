import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const frontend = new URL('../../../custom_components/day_planner/frontend/', import.meta.url);
const translations = {};
for (const lang of ['fr', 'en']) {
  translations[lang] = JSON.parse(await readFile(new URL(`translations/${lang}.json`, frontend), 'utf8'));
}
const registry = new Map();
globalThis.HTMLElement = class { attachShadow() { this.shadowRoot = {}; } };
globalThis.customElements = { get: (name) => registry.get(name), define: (name, value) => registry.set(name, value) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
await import(new URL('day-planner-card.js', frontend));
const { DayPlannerApi } = await import(new URL('api.js', frontend));
const { renderCalendarView } = await import(new URL('views/calendar-view.js', frontend));
const { getPlannerLocation } = await import(new URL('utils.js', frontend));

function cardFixture(language = 'fr') {
  const card = new (registry.get('day-planner-card'))();
  card.render = () => {};
  card._hass = { language, config: { country: 'FR', latitude: 48, longitude: 7 }, states: {
    'binary_sensor.renamed_location': { state: 'on', attributes: {
      integration: 'Day Planner', from_cache: true, country_code: 'FR', country_name: 'France',
      subdivision_name: 'Bas-Rhin', subdivision_code: 'FR-67',
    } },
  } };
  card._displayYear = 2027;
  card._displayMonth = 2;
  card._selectedDate = '2027-03-26';
  card._calendar = { days: [{ date: card._selectedDate, day_type: { id: 'special', name: 'Congé' },
    base_day_type: { name: 'Travail' }, calendar_exception_id: 'exception', scheduled_moments: [] }] };
  card._configuration = { day_types: [{ id: 'rest', name: 'Repos' }], calendar_exceptions: [{ id: 'exception', description: 'Exception existante' }] };
  card._i18n = { load: async () => {}, t: (key, fallback = key) =>
    key.split('.').reduce((value, part) => value?.[part], translations[language]) ?? fallback };
  card._api = { getPublicHolidays: async (year) => holidayYear(year) };
  return card;
}
function holidayYear(year = 2027) {
  return { year, country_code: 'FR', subdivision: '6AE', scope: 'subdivision', status: 'ready', days: [
    { date: `${year}-03-26`, names: ['Vendredi saint'], scope: 'regional', warnings: ['local_applicability_unverified'] },
  ] };
}
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test('configuration editing requires an explicit administrator user', () => {
  const card = cardFixture();
  for (const user of [undefined, {}, { is_admin: false }, { is_admin: 'true' }]) {
    card._hass.user = user;
    assert.equal(card._canEdit, false);
  }
  card._hass.user = { is_admin: true };
  assert.equal(card._canEdit, true);
});

for (const isAdmin of [false, true]) {
  test(`${isAdmin ? 'admin' : 'reader'} controls keep navigation and respect editing rights`, () => {
    const card = cardFixture(); card._hass.user = { is_admin: isAdmin };
    const button = (id, classes = []) => ({ id, removed: false,
      classList: Object.assign(classes, { contains: (name) => classes.includes(name) }),
      remove() { this.removed = true; } });
    const editControls = [button('add-moment'), button('', ['edit-cycle']),
      button('', ['duplicate-day-type']), button('', ['delete-calendar-exception']),
      button('', ['manage-moment-actions']), button('save-create-moment')];
    const readControls = [button('previous-month'), button('next-month'),
      button('', ['toggle-moment-details']), button('', ['tab'])];
    const dialog = button('dialog');
    let editableTimeline = true;
    const marker = { classList: { remove: (name) => { assert.equal(name, 'editable'); editableTimeline = false; } } };
    card.shadowRoot.querySelectorAll = (selector) => ({ button: [...editControls, ...readControls],
      '.timeline-marker.editable': [marker], '.modal-backdrop': [dialog] })[selector];
    card._applyReadOnlyMode();
    assert.ok(editControls.every((control) => control.removed === !isAdmin));
    assert.ok(readControls.every((control) => !control.removed));
    assert.equal(dialog.removed, !isAdmin);
    assert.equal(editableTimeline, isAdmin);
  });
}

test('uses the existing response-only HA service', async () => {
  let request;
  const api = new DayPlannerApi({ callWS: async (msg) => { request = msg; return { response: holidayYear() }; } });
  assert.deepEqual(await api.getPublicHolidays(2027), holidayYear());
  assert.deepEqual(request, { type: 'call_service', domain: 'day_planner', service: 'get_public_holidays',
    service_data: { year: 2027 }, return_response: true });
});

test('keeps programmed days, exceptions, holiday details and local warnings together', async () => {
  const card = cardFixture();
  const plannerBefore = JSON.stringify([card._calendar, card._configuration]);
  await card._loadPublicHolidays();
  const html = renderCalendarView(card);
  for (const value of ['Vendredi saint', 'Congé', 'Exception existante', 'Bas-Rhin', 'France',
    'Portée locale', 'L’application locale de ce jour férié est à vérifier.', 'public-holiday-marker',
    'public-holiday-details', 'mdi:calendar-alert', 'aria-label=', 'aria-pressed="true"']) assert.ok(html.includes(value), value);
  assert.equal(JSON.stringify([card._calendar, card._configuration]), plannerBefore);
});

test('uses the frontend language for scope and warning labels', async () => {
  const card = cardFixture('en');
  await card._loadPublicHolidays();
  const html = renderCalendarView(card);
  assert.ok(html.includes('Public holidays'));
  assert.ok(html.includes('Local scope'));
  assert.ok(html.includes(translations.en.public_holidays.reasons.local_applicability_unverified));
  assert.ok(!html.includes('Portée locale'));
});

test('escapes holiday names and location labels in markup and attributes', async () => {
  const card = cardFixture();
  card._api.getPublicHolidays = async () => {
    const data = holidayYear(); data.days[0].names = ['<img src=x onerror="alert(1)">']; return data;
  };
  card._hass.states['binary_sensor.renamed_location'].attributes.country_name = '<script>bad</script>';
  await card._loadPublicHolidays();
  const html = renderCalendarView(card);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<script>bad'));
  assert.ok(html.includes('&lt;img'));
});

test('displays partial and unsupported results without hiding the planner', async () => {
  for (const [status, reason] of [['partial', 'subdivision_missing'], ['unsupported', 'country_not_supported'],
    ['unavailable', 'location_unresolved']]) {
    const card = cardFixture();
    card._api.getPublicHolidays = async () => ({ ...holidayYear(), status, reason, subdivision: null, scope: 'national', days: [] });
    await card._loadPublicHolidays();
    const html = renderCalendarView(card);
    assert.ok(html.includes(translations.fr.public_holidays.reasons[reason]));
    assert.ok(html.includes('Congé'));
    assert.ok(!html.includes('class="public-holiday-marker"'));
  }
});

test('loads again for a new year and ignores the older response', async () => {
  const card = cardFixture(); const calls = [];
  card._api.getPublicHolidays = (year) => { const request = deferred(); calls.push({ year, ...request }); return request.promise; };
  const first = card._loadPublicHolidays(); await Promise.resolve();
  card._displayYear = 2028;
  const second = card._loadPublicHolidays(); await Promise.resolve();
  calls[1].resolve(holidayYear(2028)); await second;
  calls[0].resolve(holidayYear(2027)); await first;
  assert.equal(card._currentPublicHolidays().year, 2028);
  assert.equal(card._publicHolidaysLoading, false);
});

test('invalidates days immediately after moving home and refreshes the new location', async () => {
  const card = cardFixture(); await card._loadPublicHolidays();
  card._hass.config.country = 'DE';
  assert.equal(card._currentPublicHolidays(), null);
  card._api.getPublicHolidays = async (year) => ({ year, country_code: 'DE', subdivision: 'BY',
    status: 'ready', scope: 'subdivision', days: [] });
  await card._loadPublicHolidays();
  assert.equal(card._currentPublicHolidays().country_code, 'DE');
  assert.ok(!renderCalendarView(card).includes('Bas-Rhin'));
});

test('reuses annual data on ordinary HA updates and reloads when resolution changes', async () => {
  const card = cardFixture(); let calls = 0;
  card._api.getPublicHolidays = async (year) => { calls += 1; return holidayYear(year); };
  await card._loadPublicHolidays(); await card._loadPublicHolidays();
  assert.equal(calls, 1);
  card._hass.states['binary_sensor.renamed_location'].attributes.resolved_at = '2026-11-11T12:00:00+00:00';
  await card._loadPublicHolidays(); assert.equal(calls, 2);
  assert.equal(getPlannerLocation(card._hass).attributes.subdivision_code, 'FR-67');
});

test('recovers a failed call with an explicit retry', async () => {
  const card = cardFixture();
  card._api.getPublicHolidays = async () => { throw new Error('offline'); };
  await card._loadPublicHolidays();
  assert.equal(card._publicHolidaysError, true);
  const html = renderCalendarView(card);
  assert.ok(html.includes('retry-public-holidays'));
  assert.ok(html.includes('Congé'));
  card._api.getPublicHolidays = async () => holidayYear();
  await card._loadPublicHolidays(true);
  assert.equal(card._publicHolidaysError, false);
  assert.equal(card._currentPublicHolidays().status, 'ready');
});

test('rejects invalid responses without applying dates from another year', async () => {
  const card = cardFixture();
  card._api.getPublicHolidays = async () => holidayYear(2028);
  await card._loadPublicHolidays();
  assert.equal(card._currentPublicHolidays(), null);
  assert.equal(card._publicHolidaysError, true);
});

test('provides matching FR and EN keys and every backend reason', async () => {
  function keys(value, prefix = '') {
    return Object.entries(value).flatMap(([key, item]) => typeof item === 'object' ? keys(item, prefix + key + '.') : [prefix + key]).sort();
  }
  assert.deepEqual(keys(translations.fr.public_holidays), keys(translations.en.public_holidays));
  const backend = JSON.parse(await readFile(new URL('../translations/en.json', frontend), 'utf8'));
  for (const key of Object.keys(backend.exceptions).filter((key) => key.startsWith('public_holidays_'))) {
    assert.ok(translations.en.public_holidays.reasons[key.slice('public_holidays_'.length)]);
  }
});

test('preserves coincident holiday names and mixed scope', async () => {
  const card = cardFixture();
  card._api.getPublicHolidays = async () => {
    const data = holidayYear(); data.days[0].names = ['Fête A', 'Fête B']; data.days[0].scope = 'mixed'; return data;
  };
  await card._loadPublicHolidays();
  const html = renderCalendarView(card);
  assert.ok(html.includes('Fête A / Fête B'));
  assert.ok(html.includes('Portée nationale et locale'));
});

test('loads the planner through the normal entry point when holidays fail', async () => {
  const card = cardFixture();
  const calendar = card._calendar;
  card._calendar = null;
  card._api.getCalendar = async () => calendar;
  card._api.getPublicHolidays = async () => { throw Error('offline'); };
  await card._loadCalendar();
  await Promise.resolve();
  assert.equal(card._calendar, calendar);
  assert.equal(card._error, null);
  assert.equal(card._loading, false);
  assert.equal(card._publicHolidaysError, true);
});

test('ignores a translation fetch completed after the user changes language', async () => {
  const { DayPlannerI18n } = await import(new URL('i18n.js', frontend));
  const requests = new Map();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url) => {
    const request = deferred(); requests.set(url, request); return request.promise;
  };
  try {
    const i18n = new DayPlannerI18n({ language: 'fr' });
    const first = i18n.load();
    i18n.setHass({ language: 'en' });
    const second = i18n.load();
    requests.get('/day_planner/frontend/translations/en.json').resolve({ ok: true, json: async () => translations.en });
    await second;
    requests.get('/day_planner/frontend/translations/fr.json').resolve({ ok: true, json: async () => translations.fr });
    await first;
    assert.equal(i18n.t('public_holidays.title'), 'Public holidays');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('keeps the displayed month consistent when calendar responses arrive out of order', async () => {
  const card = cardFixture(); const requests = [];
  card._api.getCalendar = (start) => { const request = deferred(); requests.push({start,...request}); return request.promise; };
  const first = card._loadCalendar();
  card._displayYear = 2028;
  const second = card._loadCalendar();
  requests[1].resolve({ days: [{ date: '2028-03-01' }] }); await second;
  requests[0].resolve({ days: [{ date: '2027-03-01' }] }); await first;
  assert.equal(card._loadedMonthKey, '2028-03');
  assert.equal(card._selectedDate, '2028-03-01');
  assert.equal(card._calendar.days[0].date, '2028-03-01');
  assert.equal(card._loading, false);
});

test('suggests all holiday names only when opening an ordinary exception creation', async () => {
  const card = cardFixture();
  await card._loadPublicHolidays();
  card._publicHolidays.days[0].names = ['Fête A', 'Fête B'];
  const before = JSON.stringify(card._configuration);
  card._openCreateCalendarExceptionDialog('2027-03-26');
  assert.equal(card._creatingCalendarExceptionDate, '2027-03-26');
  assert.deepEqual(card._creatingCalendarExceptionDraft, { day_type_id: '', description: 'Fête A / Fête B' });
  assert.equal(JSON.stringify(card._configuration), before);
  card._openCreateCalendarExceptionDialog('2027-03-27');
  assert.equal(card._creatingCalendarExceptionDraft.description, '');
});

test('never suggests holidays from an obsolete location or unavailable annual data', async () => {
  const card = cardFixture();
  card._openCreateCalendarExceptionDialog('2027-03-26');
  assert.equal(card._creatingCalendarExceptionDraft.description, '');
  await card._loadPublicHolidays();
  card._hass.config.latitude = 50;
  card._openCreateCalendarExceptionDialog('2027-03-26');
  assert.equal(card._creatingCalendarExceptionDraft.description, '');
});

test('escapes suggested names and preserves the draft after a late holiday response', async () => {
  const card = cardFixture();
  await card._loadPublicHolidays();
  card._publicHolidays.days[0].names = ['Fête "<test>"'];
  card._openCreateCalendarExceptionDialog('2027-03-26');
  const html = card._renderCreateCalendarExceptionDialog();
  assert.ok(html.includes('Fête &quot;&lt;test&gt;&quot;'));
  assert.ok(!html.includes('<test>'));
  card._creatingCalendarExceptionDraft.description = '';
  await card._loadPublicHolidays(true);
  assert.equal(card._creatingCalendarExceptionDraft.description, '');
});

test('saves the user description including an explicitly cleared suggestion', async () => {
  for (const description of ['Mon congé', '']) {
    const card = cardFixture();
    await card._loadPublicHolidays();
    card._openCreateCalendarExceptionDialog('2027-03-26');
    card.shadowRoot.querySelector = (selector) => ({ value:
      selector.endsWith('day-type') ? 'rest' : description });
    let saved;
    card._api.addCalendarException = async (...args) => { saved = args; };
    card._refreshCalendarConfiguration = async () => {};
    await card._saveCreateCalendarException();
    assert.deepEqual(saved, ['exception-2027-03-26', '2027-03-26', 'rest', description]);
  }
});

test('keeps existing descriptions and the fixed date when editing or duplicating', async () => {
  const card = cardFixture();
  await card._loadPublicHolidays();
  card._configuration.day_types = [{ id: 'rest', name: 'Repos' }];
  card._configuration.calendar_exceptions = [{ id: 'existing', date: '2027-03-26',
    day_type_id: 'rest', description: 'Description personnelle' }];
  card._editingCalendarExceptionId = 'existing';
  const html = card._renderEditCalendarExceptionDialog();
  assert.ok(html.includes('Description personnelle'));
  assert.ok(!html.includes('Vendredi saint'));
  assert.ok(!html.includes('type="date"'));
  card.shadowRoot.querySelector = (selector) => ({ value:
    selector.endsWith('day-type') ? 'rest' : 'Texte modifié' });
  let saved;
  card._api.updateCalendarException = async (...args) => { saved = args; };
  card._refreshCalendarConfiguration = async () => {};
  await card._saveEditCalendarException();
  assert.deepEqual(saved, ['existing', '2027-03-26', 'rest', 'Texte modifié']);
  card._openDuplicateCalendarExceptionDialog('existing');
  assert.equal(card._creatingCalendarExceptionDraft.description, 'Description personnelle');
  assert.equal(card._creatingCalendarExceptionDraft.date, '');
});

function exceptionForm(mode, language = 'fr') {
  const card = cardFixture(language);
  card._configuration.calendar_exceptions = [];
  card._openCreateCalendarExceptionDialog('2027-03-26');
  if (mode === 'edit') {
    card._creatingCalendarException = false;
    card._configuration.calendar_exceptions = [{ id: 'existing', date: '2027-03-26',
      day_type_id: 'rest', description: 'Original' }];
    card._editingCalendarExceptionId = 'existing';
  }
  const fields = { dayType: { value: 'rest' }, description: { value: '' }, date: { value: '2027-03-27' } };
  const handlers = {};
  const cancel = { addEventListener: (name, fn) => { handlers[name] = fn; },
    click: () => handlers.click(), disabled: false };
  card.shadowRoot.querySelector = (selector) => {
    if (selector === `#cancel-${mode}-calendar-exception`) return cancel;
    if (selector === `#${mode}-calendar-exception-day-type`) return fields.dayType;
    if (selector === `#${mode}-calendar-exception-description`) return fields.description;
    if (selector === '#duplicate-calendar-exception-date') return fields.date;
    return null;
  };
  card.shadowRoot.querySelectorAll = () => [];
  const calls = [];
  card._api.addCalendarException = async (...args) => { calls.push(args); };
  card._api.updateCalendarException = async (...args) => { calls.push(args); };
  let refreshed = 0;
  card._refreshCalendarConfiguration = async () => { refreshed++; };
  return { card, fields, cancel, calls, refreshed: () => refreshed,
    save: () => mode === 'create' ? card._saveCreateCalendarException() : card._saveEditCalendarException(),
    draft: () => mode === 'create' ? card._creatingCalendarExceptionDraft : card._editingCalendarExceptionDraft,
    html: () => mode === 'create' ? card._renderCreateCalendarExceptionDialog() : card._renderEditCalendarExceptionDialog() };
}

test('requires a configured day type in both forms with FR and EN messages', async () => {
  for (const mode of ['create', 'edit']) for (const language of ['fr', 'en']) {
    const form = exceptionForm(mode, language);
    for (const [value, key] of [['', 'calendar_exception_day_type_required'], ['removed', 'calendar_exception_day_type_unknown']]) {
      form.fields.dayType.value = value;
      form.fields.description.value = 'Texte conservé';
      await form.save();
      assert.equal(form.card._error, translations[language].errors[key]);
      assert.equal(form.calls.length, 0);
      assert.equal(form.draft().description, 'Texte conservé');
      assert.ok(form.html().includes('value="Texte conservé"'));
    }
  }
});

test('rejects duplicate dates for ordinary creation and duplication without changing the existing exception', async () => {
  for (const duplicate of [false, true]) {
    const form = exceptionForm('create');
    const existing = { id: 'existing', date: '2027-03-26', day_type_id: 'rest', description: 'Original' };
    form.card._configuration.calendar_exceptions = [existing];
    if (duplicate) {
      form.card._openDuplicateCalendarExceptionDialog('existing');
      form.fields.date.value = existing.date;
    }
    await form.save();
    assert.equal(form.card._error, translations.fr.errors.duplicate_calendar_exception_date);
    assert.equal(form.calls.length, 0);
    assert.equal(form.card._configuration.calendar_exceptions[0], existing);
    assert.equal(existing.description, 'Original');
  }
});

test('rejects invalid dates before making a creation request', async () => {
  const form = exceptionForm('create', 'en');
  for (const date of ['', '2027-02-30', 'not-a-date']) {
    form.card._creatingCalendarExceptionDate = date;
    await form.save();
    assert.equal(form.card._error, translations.en.errors.invalid_date);
  }
  assert.equal(form.calls.length, 0);
});

test('preserves even an empty description on backend failure and permits retry', async () => {
  for (const mode of ['create', 'edit']) for (const description of ['', 'Mon texte <libre>']) {
    const form = exceptionForm(mode);
    form.fields.description.value = description;
    const method = mode === 'create' ? 'addCalendarException' : 'updateCalendarException';
    form.card._api[method] = async () => { throw new Error('Refus du serveur'); };
    const original = console.error;
    try {
      console.error = () => {};
      await form.save();
    } finally { console.error = original; }
    assert.equal(form.card._error, 'Refus du serveur');
    assert.equal(form.draft().description, description);
    assert.equal(form.draft().day_type_id, 'rest');
    assert.equal(form.refreshed(), 0);
    assert.equal(form.card._loading, false);
    assert.ok(form.html().includes('Refus du serveur'));
    form.card._api[method] = async (...args) => { form.calls.push(args); };
    await form.save();
    assert.equal(form.calls.length, 1);
    assert.equal(form.calls[0][3], description);
    assert.equal(form.refreshed(), 1);
  }
});

test('prevents duplicate submissions and cancellation while saving either form', async () => {
  for (const mode of ['create', 'edit']) {
    const form = exceptionForm(mode);
    const pending = deferred();
    let requests = 0;
    form.card._api[mode === 'create' ? 'addCalendarException' : 'updateCalendarException'] = async () => {
      requests++; await pending.promise;
    };
    form.card._bindEvents();
    const saving = form.save();
    await form.save();
    assert.equal(requests, 1);
    assert.match(form.html(), new RegExp(`id="cancel-${mode}-calendar-exception"[^>]*disabled`));
    assert.match(form.html(), new RegExp(`id="save-${mode}-calendar-exception"[^>]*disabled`));
    form.cancel.click();
    assert.ok(mode === 'create' ? form.card._creatingCalendarException : form.card._editingCalendarExceptionId);
    pending.resolve(); await saving;
    assert.equal(form.refreshed(), 1);
    assert.equal(form.card._loading, false);
    assert.ok(!(mode === 'create' ? form.card._creatingCalendarException : form.card._editingCalendarExceptionId));
  }
});

test('cancel and Escape close the forms without writing', () => {
  for (const mode of ['create', 'edit']) for (const escape of [false, true]) {
    const form = exceptionForm(mode);
    form.card._bindEvents();
    if (escape) {
      let keydown;
      const dialog = { setAttribute() {}, isConnected: false,
        querySelector: (selector) => selector.startsWith('button') ? form.cancel : null,
        querySelectorAll: () => [], addEventListener: (_, fn) => { keydown = fn; } };
      const query = form.card.shadowRoot.querySelector;
      form.card.shadowRoot.querySelector = (selector) => selector === '.modal-backdrop .modal-dialog' ? dialog : query(selector);
      const original = globalThis.requestAnimationFrame;
      try {
        globalThis.requestAnimationFrame = () => {};
        form.card._setupModalAccessibility(false);
        keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
      } finally { globalThis.requestAnimationFrame = original; }
    } else form.cancel.click();
    assert.equal(form.calls.length, 0);
    assert.equal(form.refreshed(), 0);
    assert.equal(form.draft(), null);
    assert.ok(!(mode === 'create' ? form.card._creatingCalendarException : form.card._editingCalendarExceptionId));
  }
});

// Action selector loading regressions (03C).
function actionSelectorFixture(t, { loaded = false, reject = false, appendFails = false } = {}) {
  const pending = deferred();
  const selector = { style: {}, remove: t.mock.fn() };
  const createElement = t.mock.fn(() => selector);
  const appendChild = t.mock.fn(() => {
    if (appendFails) throw new Error('append failed');
  });
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalWhenDefined = Object.getOwnPropertyDescriptor(customElements, 'whenDefined');
  const originalGet = customElements.get;
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
    if (originalWhenDefined) Object.defineProperty(customElements, 'whenDefined', originalWhenDefined);
    else delete customElements.whenDefined;
  });
  globalThis.document = { createElement, body: { appendChild } };
  customElements.whenDefined = t.mock.fn(() => reject ? Promise.reject(new Error('load failed')) : pending.promise);
  t.mock.method(customElements, 'get', (name) =>
    name === 'ha-automation-action' && loaded ? class {} : originalGet(name));
  const timer = {};
  const setTimer = t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
    timer.callback = callback;
    timer.delay = delay;
    return timer;
  });
  const clearTimer = t.mock.method(globalThis, 'clearTimeout', () => {});
  const log = t.mock.method(console, 'error', () => {});
  return { selector, createElement, appendChild, pending, timer, setTimer, clearTimer, log };
}

function assertSelectorCleanup(fixture) {
  assert.equal(fixture.selector.remove.mock.callCount(), 1);
  assert.equal(fixture.clearTimer.mock.callCount(), 1);
  assert.deepEqual(fixture.clearTimer.mock.calls[0].arguments, [fixture.timer]);
}

test('action selector already loaded needs no temporary element or timer', async (t) => {
  const fixture = actionSelectorFixture(t, { loaded: true });
  const card = cardFixture();
  assert.equal(await card._ensureActionSelectorLoaded(), true);
  assert.equal(fixture.createElement.mock.callCount(), 0);
  assert.equal(fixture.setTimer.mock.callCount(), 0);
  assert.equal(fixture.log.mock.callCount(), 0);
});

test('action selector loads and cleans up its temporary element and timer', async (t) => {
  const fixture = actionSelectorFixture(t);
  const card = cardFixture();
  const loading = card._ensureActionSelectorLoaded();
  assert.deepEqual(fixture.createElement.mock.calls[0].arguments, ['ha-selector']);
  assert.deepEqual(fixture.appendChild.mock.calls[0].arguments, [fixture.selector]);
  assert.equal(fixture.selector.hass, card._hass);
  assert.deepEqual(fixture.selector.selector, { action: {} });
  assert.deepEqual(fixture.selector.value, []);
  assert.equal(fixture.selector.style.display, 'none');
  assert.deepEqual(customElements.whenDefined.mock.calls[0].arguments, ['ha-automation-action']);
  assert.equal(fixture.timer.delay, 10000);
  fixture.pending.resolve();
  assert.equal(await loading, true);
  assertSelectorCleanup(fixture);
  assert.equal(card._error, null);
  assert.equal(fixture.log.mock.callCount(), 0);
});

for (const language of ['fr', 'en']) {
  test(`action selector timeout reports a translated error (${language}) and cleans up`, async (t) => {
    const fixture = actionSelectorFixture(t);
    const card = cardFixture(language);
    const render = t.mock.method(card, 'render', () => {});
    const loading = card._ensureActionSelectorLoaded();
    assert.equal(fixture.timer.delay, 10000);
    fixture.timer.callback();
    assert.equal(await loading, false);
    assert.equal(card._error, translations[language].errors.action_selector_loading);
    assert.equal(render.mock.callCount(), 1);
    assert.equal(fixture.log.mock.callCount(), 1);
    assert.match(fixture.log.mock.calls[0].arguments[1].message, /timeout/);
    assertSelectorCleanup(fixture);
    fixture.pending.resolve();
    await Promise.resolve();
    assert.equal(render.mock.callCount(), 1);
  });
}

test('action selector rejected loading cleans up and reports failure', async (t) => {
  const fixture = actionSelectorFixture(t, { reject: true });
  const card = cardFixture();
  assert.equal(await card._ensureActionSelectorLoaded(), false);
  assert.equal(card._error, translations.fr.errors.action_selector_loading);
  assert.equal(fixture.log.mock.callCount(), 1);
  assertSelectorCleanup(fixture);
});

test('action selector cleans up even if insertion fails before starting a timer', async (t) => {
  const fixture = actionSelectorFixture(t, { appendFails: true });
  const card = cardFixture();
  card._i18n = null;
  assert.equal(await card._ensureActionSelectorLoaded(), false);
  assert.equal(card._error, "Impossible de charger l'éditeur d'actions Home Assistant.");
  assert.equal(fixture.selector.remove.mock.callCount(), 1);
  assert.equal(fixture.setTimer.mock.callCount(), 0);
  assert.equal(fixture.clearTimer.mock.callCount(), 0);
});

for (const mode of ['create', 'duplicate', 'edit']) {
  test(`action selector ${mode} opens only after successful loading`, async (t) => {
    for (const success of [false, true]) {
      const card = cardFixture();
      const action = { id: 'action', label: 'Action', sequence: [{ action: 'light.turn_on' }] };
      card._configuration.moments = [{ id: 'moment', name: 'Moment', actions: [action] }];
      card._editingMomentActionsId = 'moment';
      const handlers = {};
      const button = { dataset: { actionId: action.id }, addEventListener(name, fn) { handlers[name] = fn; } };
      card.shadowRoot.querySelector = (selector) =>
        mode === 'create' && selector === '#add-moment-action' ? button : null;
      card.shadowRoot.querySelectorAll = (selector) =>
        mode !== 'create' && selector === `.${mode}-moment-action[data-action-id]` ? [button] : [];
      const load = t.mock.method(card, '_ensureActionSelectorLoaded', async () => success);
      card._bindEvents();
      await handlers.click({ stopPropagation() {} });
      assert.equal(load.mock.callCount(), 1);
      assert.equal(card._creatingMomentAction, success && mode !== 'edit');
      assert.equal(card._editingMomentActionId, success && mode === 'edit' ? action.id : null);
      assert.equal(card._duplicatingMomentActionSourceId, success && mode === 'duplicate' ? action.id : null);
      assert.deepEqual(card._newMomentActionSequence, success && mode === 'duplicate' ? action.sequence : []);
      assert.deepEqual(card._editingMomentActionSequence, success && mode === 'edit' ? action.sequence : []);
    }
  });
}

test('action selector error is displayed safely in the action groups dialog', () => {
  const card = cardFixture();
  card._configuration.moments = [{ id: 'moment', name: 'Moment', actions: [] }];
  card._editingMomentActionsId = 'moment';
  assert.doesNotMatch(card._renderMomentActionsDialog(), /class="modal-error"/);
  card._error = '<script>bad</script>';
  const html = card._renderMomentActionsDialog();
  assert.match(html, /class="modal-error" role="alert"/);
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;'));
  assert.ok(!html.includes('<script>'));
});

// Management panel regressions (04E).
const panelModule = new URL('day-planner-panel.js', frontend);

function panelFixture(t, Panel) {
  const card = { setConfig: t.mock.fn() };
  const menu = {};
  const attributes = new Set();
  t.mock.method(HTMLElement.prototype, 'attachShadow', function () {
    this.shadowRoot = {
      querySelector: (selector) => ({ 'day-planner-card': card, 'ha-menu-button': menu })[selector],
    };
  });
  const panel = new Panel();
  panel.toggleAttribute = (name, enabled) => {
    if (enabled) attributes.add(name);
    else attributes.delete(name);
  };
  return { panel, card, menu, attributes };
}

test('management panel reuses the registered card and registers itself only once', async (t) => {
  const Card = registry.get('day-planner-card');
  const define = t.mock.method(customElements, 'define');
  await import(panelModule);
  const Panel = registry.get('day-planner-panel');
  assert.equal(typeof Panel, 'function');
  assert.equal(registry.get('day-planner-card'), Card);
  assert.deepEqual(define.mock.calls.map((call) => call.arguments[0]), ['day-planner-panel']);
  await import(new URL('day-planner-panel.js?duplicate-registration', frontend));
  assert.equal(registry.get('day-planner-panel'), Panel);
  assert.equal(define.mock.callCount(), 1);
});

test('management panel imports the card when it is not registered', async () => {
  // Use a fresh process: the main test module has already imported the card.
  const { spawnSync } = await import('node:child_process');
  const script = `
    import assert from 'node:assert/strict';
    const registry = new Map();
    const registrations = [];
    globalThis.HTMLElement = class {};
    globalThis.customElements = {
      get: (name) => registry.get(name),
      define: (name, value) => { registrations.push(name); registry.set(name, value); },
    };
    globalThis.window = {};
    await import(${JSON.stringify(panelModule.href)});
    assert.deepEqual(registrations.filter((name) => name.startsWith('day-planner-')),
      ['day-planner-card', 'day-planner-panel']);
    assert.equal(typeof registry.get('day-planner-card'), 'function');
    assert.equal(typeof registry.get('day-planner-panel'), 'function');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8', timeout: 10000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('management panel configures its embedded card', async (t) => {
  await import(panelModule);
  const { panel, card } = panelFixture(t, registry.get('day-planner-panel'));
  assert.deepEqual(card.setConfig.mock.calls.map((call) => call.arguments),
    [[{ type: 'custom:day-planner-card' }]]);
  assert.match(panel.shadowRoot.innerHTML, /<ha-menu-button>/);
  assert.match(panel.shadowRoot.innerHTML, /<day-planner-card>/);
});

test('management panel forwards every hass update to the card and menu', async (t) => {
  await import(panelModule);
  const { panel, card, menu } = panelFixture(t, registry.get('day-planner-panel'));
  for (const hass of [{ user: { is_admin: true } }, { user: { is_admin: false } }]) {
    panel.hass = hass;
    assert.equal(panel.hass, hass);
    assert.equal(card.hass, hass);
    assert.equal(menu.hass, hass);
  }
});

test('management panel updates narrow layout and menu in both directions', async (t) => {
  await import(panelModule);
  const { panel, menu, attributes } = panelFixture(t, registry.get('day-planner-panel'));
  for (const narrow of [true, false, 1, 0]) {
    panel.narrow = narrow;
    assert.equal(attributes.has('narrow'), Boolean(narrow));
    assert.equal(menu.narrow, Boolean(narrow));
  }
});

test('management panel preserves configuration and upgrades pre-defined properties', async (t) => {
  await import(panelModule);
  const { panel, card, menu, attributes } = panelFixture(t, registry.get('day-planner-panel'));
  const config = { config: { example: true } };
  const hass = { user: { is_admin: false } };
  for (const [name, value] of Object.entries({ panel: config, narrow: true, hass })) {
    Object.defineProperty(panel, name, { value, writable: true, configurable: true });
  }
  panel.connectedCallback();
  for (const name of ['panel', 'narrow', 'hass']) assert.equal(Object.hasOwn(panel, name), false);
  assert.equal(panel.panel, config);
  assert.equal(panel.hass, hass);
  assert.equal(card.hass, hass);
  assert.equal(menu.hass, hass);
  assert.equal(menu.narrow, true);
  assert.equal(attributes.has('narrow'), true);
  panel.connectedCallback();
  assert.equal(panel.panel, config);
  assert.equal(card.hass, hass);
  const next = { config: {} };
  panel.panel = next;
  assert.equal(panel.panel, next);
});
