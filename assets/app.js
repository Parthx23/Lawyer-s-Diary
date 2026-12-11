const API = 'api/entries.php';
const PAGE_SIZE = 6;
const $ = (selector) => document.querySelector(selector);
const csrfToken = $('meta[name="csrf-token"]').content;
const form = $('#entryForm');
const entryDialog = $('#entryDialog');
const workspace = $('#workspace');
const recordView = $('#recordView');
const diaryDashboard = $('#diaryDashboard');
const filters = ['searchInput', 'statusFilter', 'courtFilter', 'startDate', 'endDate'];
const number = new Intl.NumberFormat();
const fullDate = new Intl.DateTimeFormat(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
const shortMonth = new Intl.DateTimeFormat(undefined, {month: 'short'});
const timeFormat = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'});
let currentLawyer = null;
let activeDiaryIsDemo = false;
let demoEntries = null;
let nextDemoId = 1;
let entries = [];
let page = 1;
let loadState = 'loading';
let loadRequest;
let selectedRecord;
let recordTrigger;
let diaryScrollPosition = 0;
let busy = false;
let turningDiary = false;
let turningRecord = false;
let calendarVisible = true;
let docketMatches = [];
let toastTimer;

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const hearingDate = (value) => new Date(value + 'T00:00:00');
const prettyDate = (value) => fullDate.format(hearingDate(value));
const prettyTime = (value) => timeFormat.format(new Date('2000-01-01T' + value));
const dateKey = (date) => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')
].join('-');
const compareDates = (a, b) =>
  a.hearing_date.localeCompare(b.hearing_date) || a.hearing_time.localeCompare(b.hearing_time);
const statusPill = (status) =>
  '<span class="pill status-' + escapeHtml(status.toLowerCase()) + '">' + escapeHtml(status) + '</span>';

const calendar = new HearingCalendar($('#hearingCalendar'));

async function request(url, values, signal) {
  const multipart = values instanceof FormData;
  const options = values ? {
    method: 'POST',
    headers: multipart ? {'X-CSRF-Token': csrfToken} : {'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken},
    body: multipart ? values : JSON.stringify(values)
  } : {signal};
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Could not reach the diary API. Try again.');
  return data;
}

function showError(selector, message = '') {
  const element = $(selector);
  element.textContent = message;
  element.hidden = !message;
}

function showRegisterMessage(title = '', description = '', action = '') {
  $('#registerMessage').hidden = !title;
  $('#messageTitle').textContent = title;
  $('#messageText').textContent = description;
  $('#messageAction').textContent = action;
  $('#messageAction').hidden = !action;
}

function renderFilters(activeFilters) {
  $('#clearFilters').hidden = !activeFilters.length;
  const chips = $('#activeFilters');
  chips.hidden = !activeFilters.length;
  chips.innerHTML = activeFilters.map(([id, label]) =>
    `<button class="filter-chip" data-clear="${id}" aria-label="Remove ${escapeHtml(label)} filter">${escapeHtml(label)} <span aria-hidden="true">&times;</span></button>`
  ).join('');
}

function render() {
  const query = $('#searchInput').value.trim();
  const status = $('#statusFilter').value;
  const court = $('#courtFilter').value;
  const start = $('#startDate').value;
  const end = $('#endDate').value;
  const sort = $('#sortOrder').value;
  const exactDate = start && start === end ? start : '';
  const activeFilters = [
    ['searchInput', query ? 'Search: ' + query : ''],
    ['statusFilter', status === 'active' ? 'Active' : status],
    ['courtFilter', court],
    ['exactDate', exactDate ? prettyDate(exactDate) : ''],
    ['startDate', start && !exactDate ? 'From ' + prettyDate(start) : ''],
    ['endDate', end && !exactDate ? 'Through ' + prettyDate(end) : '']
  ].filter(([, label]) => label);
  renderFilters(activeFilters);
  const dateError = start && end && start > end ? 'Choose an end date on or after the start date.' : '';
  showError('#dateError', dateError);
  $('#endDate').setAttribute('aria-invalid', String(Boolean(dateError)));

  const tbody = $('#entriesBody');
  $('#pagination').hidden = true;
  $('#dailyDocket').hidden = true;
  $('#registerTable').hidden = calendarVisible;
  $('#hearingCalendar').hidden = !calendarVisible || loadState !== 'ready';
  $('.results-bar').hidden = calendarVisible && loadState === 'ready';
  if (loadState !== 'ready') {
    tbody.replaceChildren();
    $('#resultCount').textContent = loadState === 'loading' ? 'Loading hearings…' : 'Hearings unavailable';
    if (loadState === 'loading') showRegisterMessage('Loading the diary');
    return;
  }

  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matchesTextAndCourt = entries.filter((entry) =>
    (!status || (status === 'active'
      ? entry.status === 'Upcoming' || entry.status === 'Adjourned'
      : entry.status === status)) &&
    (!court || entry.court_name === court) &&
    words.every((word) => entry.searchText.includes(word))
  );
  const matches = dateError ? [] : matchesTextAndCourt.filter((entry) =>
    (!start || entry.hearing_date >= start) &&
    (!end || entry.hearing_date <= end)
  );

  if (calendarVisible) {
    calendar.render(entries, matches, activeFilters.length > 0);
    if (dateError) showRegisterMessage('The date range needs a correction', dateError, 'Clear filters');
    else if (!entries.length) showRegisterMessage('Your diary is empty', 'Add your first hearing to start the case register.', 'Add hearing');
    else showRegisterMessage();
    return;
  }

  if (sort === 'desc') matches.sort((a, b) => compareDates(b, a));
  if (sort === 'client') matches.sort((a, b) => a.client_name.localeCompare(b.client_name) || compareDates(a, b));
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const first = (page - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);
  tbody.innerHTML = visible.map((entry) => `
    <tr role="row">
      <td role="cell" class="hearing-when"><span class="row-main">${escapeHtml(prettyDate(entry.hearing_date))}</span><span class="row-sub">${escapeHtml(prettyTime(entry.hearing_time))}</span></td>
      <td role="cell" class="hearing-case"><span class="row-main">${escapeHtml(entry.case_title)}</span><span class="row-sub">${escapeHtml(entry.case_number ? entry.client_name + ' · ' + entry.case_number : entry.client_name)}</span></td>
      <td role="cell" class="hearing-court">${escapeHtml(entry.court_name)}</td>
      <td role="cell" class="hearing-status">${statusPill(entry.status)}</td>
      <td role="cell" class="hearing-action"><button class="view-button" data-view="${escapeHtml(entry.id)}" aria-label="View ${escapeHtml(entry.case_title)}">View</button></td>
    </tr>`).join('');

  $('#resultCount').textContent = dateError
    ? 'Check the date range'
    : `${number.format(matches.length)} of ${number.format(entries.length)} hearings`;

  if (exactDate) {
    docketMatches = [...matches].sort(compareDates);
    $('#docketDate').textContent = prettyDate(exactDate) + ' docket';
    $('#dailyDocket').hidden = false;
    $('#printDocket').disabled = !matches.length;
  }

  if (dateError) showRegisterMessage('The date range needs a correction', dateError, 'Clear filters');
  else if (!entries.length) showRegisterMessage('Your diary is empty', 'Add your first hearing to start the case register.', 'Add hearing');
  else if (!matches.length) showRegisterMessage('No matching hearings', 'Try a different search or remove a filter.', 'Clear filters');
  else showRegisterMessage();

  $('#pagination').hidden = pages <= 1;
  $('#pageLabel').textContent = `${number.format(first + 1)}–${number.format(first + visible.length)} of ${number.format(matches.length)} matches`;
  $('#previousPage').disabled = page === 1;
  $('#nextPage').disabled = page === pages;
}

function setCalendarVisible(visible) {
  calendarVisible = visible;
  $('#showCalendar').setAttribute('aria-pressed', String(visible));
  $('#showRegister').setAttribute('aria-pressed', String(!visible));
  render();
}

function printDailyDocket() {
  const title = escapeHtml($('#docketDate').textContent);
  const lawyer = escapeHtml(currentLawyer.name);
  const rows = docketMatches.map((entry) => `<tr>
    <td>${escapeHtml(prettyTime(entry.hearing_time))}</td>
    <td>${escapeHtml(entry.case_title)}${entry.case_number ? '<br>' + escapeHtml(entry.case_number) : ''}</td>
    <td>${escapeHtml(entry.client_name)}</td><td>${escapeHtml(entry.court_name)}</td><td>${escapeHtml(entry.status)}</td></tr>`
  ).join('');
  const sheet = $('#printSheet');
  sheet.innerHTML = `<h1>${title}</h1><p>${lawyer} · ${docketMatches.length} ${docketMatches.length === 1 ? 'hearing' : 'hearings'} from Lawyer’s Diary</p>
    <table><thead><tr><th scope="col">Time</th><th scope="col">Case</th><th scope="col">Client</th><th scope="col">Court</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table>`;
  document.body.classList.add('printing-docket');
  sheet.hidden = false;
  window.print();
}

window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing-docket');
  $('#printSheet').hidden = true;
  $('#printSheet').replaceChildren();
});

function renderSummary() {
  const counts = {Upcoming: 0, Completed: 0, Adjourned: 0};
  for (const entry of entries) counts[entry.status]++;
  const totals = {totalCount: entries.length, upcomingCount: counts.Upcoming, completedCount: counts.Completed, adjournedCount: counts.Adjourned};
  for (const [id, total] of Object.entries(totals)) {
    $('#' + id).textContent = loadState === 'ready' ? number.format(total) : '–';
  }

  const upcoming = entries
    .filter((entry) => entry.status === 'Upcoming' && entry.hearing_date >= dateKey(new Date()))
    .slice(0, 3);
  const agendaMessages = {ready: 'No upcoming hearings scheduled.', loading: 'Loading upcoming hearings…', error: 'Upcoming hearings are unavailable.'};
  $('#nextHearings').innerHTML = upcoming.length ? upcoming.map((entry) => {
    const date = hearingDate(entry.hearing_date);
    return `<li><button class="agenda-item" data-view="${escapeHtml(entry.id)}">
      <span class="date-tile" aria-label="${escapeHtml(prettyDate(entry.hearing_date))}"><strong>${date.getDate()}</strong><small>${escapeHtml(shortMonth.format(date))}</small></span>
      <span><span class="agenda-case">${escapeHtml(entry.case_title)}</span><span class="agenda-meta">${escapeHtml(prettyTime(entry.hearing_time))} · ${escapeHtml(entry.court_name)}</span></span>
    </button></li>`;
  }).join('') : '<li class="agenda-list-empty">' + agendaMessages[loadState] + '</li>';
}

function renderCourts() {
  const field = $('#courtFilter');
  const selected = field.value;
  const courts = [...new Set(entries.map((entry) => entry.court_name))].sort((a, b) => a.localeCompare(b));
  field.replaceChildren(new Option('All courts', ''), ...courts.map((court) => new Option(court, court)));
  field.value = courts.includes(selected) ? selected : '';
}

async function loadEntries() {
  loadRequest?.abort();
  const controller = new AbortController();
  loadRequest = controller;
  if (loadState !== 'ready') {
    loadState = 'loading';
    renderSummary();
    render();
  }

  try {
    const hearings = activeDiaryIsDemo
      ? [...demoEntries].sort((a, b) => compareDates(a, b) || a.id - b.id)
      : (await request(API, null, controller.signal)).entries;
    if (controller.signal.aborted) return;
    entries = hearings.map((entry) => ({
      ...entry,
      searchText: [entry.client_name, entry.case_title, entry.case_number, entry.court_name, entry.notes].join(' ').toLocaleLowerCase()
    }));
    loadState = 'ready';
  } catch (error) {
    if (controller.signal.aborted) return;
    entries = [];
    loadState = 'error';
    showRegisterMessage('Could not load this diary', error.message, 'Try again');
  }
  renderCourts();
  renderSummary();
  render();
}

function clearFilters() {
  for (const id of filters) $('#' + id).value = '';
  $('#dateFilterMenu').open = false;
  page = 1;
  render();
}

function diaryEntriesUrl() {
  return activeDiaryIsDemo ? API + '?demo=1' : API;
}

async function changeHearing(values) {
  const demo = activeDiaryIsDemo;
  const data = await request(diaryEntriesUrl(), values);
  if (!demo) return data;

  // Keep demo changes in this page so reloads and other tabs start with the sample hearings.
  if (values.action === 'create') {
    demoEntries.push({...data.entry, id: nextDemoId++, case_number: data.entry.case_number ?? ''});
  } else {
    const index = demoEntries.findIndex((entry) => Number(entry.id) === Number(values.id));
    if (index === -1) throw new Error('Hearing not found.');
    if (values.action === 'delete') demoEntries.splice(index, 1);
    else {
      const {id, case_number} = demoEntries[index];
      demoEntries[index] = {...data.entry, id, case_number: data.entry.case_number ?? case_number};
    }
  }
  return data;
}

async function openDiary(values) {
  if (turningDiary) return;
  turningDiary = true;
  const trigger = document.activeElement;
  const buttons = [$('#openDiaryButton'), $('#openDemoButton')].filter(Boolean);
  buttons.forEach((button) => { button.disabled = true; });
  showError('#lawyerError');
  $('#folioGreeting').textContent = 'Hearing diary';
  const pending = request('api/lawyers.php', values).then((data) => {
    $('#folioGreeting').textContent = 'Welcome, ' + data.lawyer.name;
    return {data};
  }, (error) => ({error}));

  try {
    await window.playDiaryTurn(true, async () => {
      const {data, error} = await pending;
      if (error) throw error;
      currentLawyer = data.lawyer;
      activeDiaryIsDemo = Boolean(values.demo);
      if (activeDiaryIsDemo && demoEntries === null) {
        demoEntries = data.entries;
        nextDemoId = Math.max(0, ...demoEntries.map((entry) => Number(entry.id))) + 1;
      }
      $('#welcomeName').textContent = currentLawyer.name;
      document.dispatchEvent(new Event('diary:opening'));
      $('#landing').hidden = true;
      $('#workspace').hidden = false;
      document.body.classList.add('diary-open');
      $('#skipLink').setAttribute('href', '#workspaceTitle');
      $('#skipLink').textContent = 'Skip to hearing diary';
      window.scrollTo({top: 0, behavior: 'instant'});
      await loadEntries();
    });
    $('#workspaceTitle').focus({preventScroll: true});
  } catch (error) {
    showError('#lawyerError', error.message);
  } finally {
    turningDiary = false;
    buttons.forEach((button) => { button.disabled = false; });
    if (!$('#landing').hidden) trigger?.focus({preventScroll: true});
  }
}

function openRecord(event) {
  const button = event.target.closest('[data-view]');
  if (button) showRecord(entries.findIndex((entry) => String(entry.id) === button.dataset.view), button);
}

async function showRecord(index, trigger) {
  if (!entries[index] || turningRecord || busy) return;
  const opening = recordView.hidden;
  const backwards = !opening && index < entries.indexOf(selectedRecord);
  const outgoingPages = opening ? [] : Array.from(recordView.querySelectorAll('.record-page'), page => page.cloneNode(true));
  if (opening) {
    recordTrigger = trigger;
    diaryScrollPosition = window.scrollY;
    diaryDashboard.inert = true;
    $('#recordBackLabel').textContent = calendarVisible ? 'Back to calendar' : 'Back to register';
  }
  renderRecord(index);
  recordView.hidden = false;
  recordView.inert = true;
  if (matchMedia('(max-width: 880px)').matches) {
    $('#workspace').scrollIntoView({block: 'start', behavior: 'instant'});
  }
  turningRecord = true;
  try {
    await window.playRecordTurn({opening, backwards, outgoingPages});
  } finally {
    if (opening) diaryDashboard.hidden = true;
    recordView.inert = false;
    turningRecord = false;
    $('#skipLink').setAttribute('href', '#recordTitle');
    $('#skipLink').textContent = 'Skip to case';
    $('#recordTitle').focus();
  }
}

function renderRecord(index) {
  selectedRecord = entries[index];
  $('#recordLeftPage').textContent = 'Page ' + number.format(index * 2 + 1);
  $('#recordRightPage').textContent = 'Page ' + number.format(index * 2 + 2);
  const previousRecord = $('#previousRecord');
  previousRecord.disabled = false;
  previousRecord.setAttribute('aria-label', index === 0 ? $('#recordBackLabel').textContent : 'Previous hearing pages');
  $('#nextRecord').disabled = index === entries.length - 1;
  $('#recordNumber').textContent = 'Hearing #' + selectedRecord.id;
  $('#recordTitle').textContent = selectedRecord.case_title;
  const details = [
    ['Client', escapeHtml(selectedRecord.client_name)],
    ['Case number', escapeHtml(selectedRecord.case_number || 'Not recorded')],
    ['Status', statusPill(selectedRecord.status)],
    ['Court', escapeHtml(selectedRecord.court_name)],
    ['Date and time', escapeHtml(prettyDate(selectedRecord.hearing_date) + ' · ' + prettyTime(selectedRecord.hearing_time))]
  ];
  $('#recordDetails').innerHTML = details.map(([title, value]) =>
    '<div><dt>' + title + '</dt><dd>' + value + '</dd></div>'
  ).join('');
  $('#recordNotes').textContent = selectedRecord.notes?.trim() || 'No hearing notes.';
  window.caseFiles.open(selectedRecord.id, activeDiaryIsDemo);
  renderMatterHistory();
  showError('#recordError');
}

async function closeRecord() {
  if (turningRecord || busy) return;
  turningRecord = true;
  diaryDashboard.hidden = false;
  recordView.inert = true;
  try {
    await window.playRecordTurn({closing: true, backwards: true});
  } finally {
    returnToDiary();
    turningRecord = false;
  }
}

function returnToDiary() {
  recordView.hidden = true;
  recordView.inert = false;
  diaryDashboard.hidden = false;
  diaryDashboard.inert = false;
  window.caseFiles.close();
  $('#skipLink').setAttribute('href', '#workspaceTitle');
  $('#skipLink').textContent = 'Skip to diary';
  window.scrollTo({top: diaryScrollPosition, behavior: 'instant'});
  const trigger = recordTrigger?.isConnected ? recordTrigger : $('#searchInput');
  trigger.focus({preventScroll: true});
}

function renderMatterHistory() {
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const caseNumber = normalize(selectedRecord.case_number);
  const court = normalize(selectedRecord.court_name);
  const client = normalize(selectedRecord.client_name);
  const title = normalize(selectedRecord.case_title);
  const sameMatter = entries.filter((entry) => {
    if (entry.id === selectedRecord.id || normalize(entry.court_name) !== court) return false;
    const otherNumber = normalize(entry.case_number);
    if (caseNumber && otherNumber) return caseNumber === otherNumber;
    return normalize(entry.client_name) === client && normalize(entry.case_title) === title;
  });
  $('#matterHistory').hidden = !sameMatter.length;
  $('#historyList').innerHTML = sameMatter.map((entry) => `<li>
    <button type="button" class="history-link" data-view="${escapeHtml(entry.id)}">
      <span>${escapeHtml(prettyDate(entry.hearing_date))} · ${escapeHtml(prettyTime(entry.hearing_time))}</span>${statusPill(entry.status)}
    </button></li>`).join('');
}

function openForm(entry = null, nextHearing = false) {
  form.reset();
  form.elements.id.value = '';
  form.elements.hearing_date.value = dateKey(new Date());
  if (entry) {
    for (const field of form.elements) {
      if (field.name && Object.hasOwn(entry, field.name)) field.value = entry[field.name] ?? '';
    }
  }
  if (nextHearing) {
    form.elements.id.value = '';
    form.elements.hearing_date.value = '';
    form.elements.notes.value = '';
    form.elements.status.value = 'Upcoming';
  }
  $('#modalTitle').textContent = nextHearing ? 'Schedule next hearing' : entry ? 'Edit hearing' : 'Add hearing';
  $('#saveButton').textContent = entry && !nextHearing ? 'Save changes' : 'Save hearing';
  const editing = Boolean(entry && !nextHearing);
  $('#hearingAttachment').hidden = editing;
  $('#hearingFile').disabled = editing || activeDiaryIsDemo;
  $('#hearingFileHint').textContent = activeDiaryIsDemo
    ? 'Sign in with Google to attach files.'
    : 'JPG, PNG, WebP, PDF, or DOCX up to 2 MB.';
  showError('#formError');
  entryDialog.showModal();
  (nextHearing ? form.elements.hearing_date : form.elements.client_name).focus();
}

function toast(message) {
  const element = $('#toast');
  clearTimeout(toastTimer);
  element.textContent = message;
  element.classList.add('show');
  toastTimer = setTimeout(() => {
    element.classList.remove('show');
    element.textContent = '';
  }, 2700);
}

function setBusy(value) {
  busy = value;
  for (const id of ['saveButton', 'cancelModal', 'closeModal', 'deleteRecord', 'editRecord', 'scheduleNext', 'closeRecord']) {
    $('#' + id).disabled = value;
  }
}

$('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
}).format(new Date());

$('#openDiaryButton')?.addEventListener('click', () => openDiary({}));
$('#openDemoButton').addEventListener('click', () => openDiary({demo: true}));
$('#signOutBtn').addEventListener('click', async () => {
  if (turningDiary) return;
  turningDiary = true;
  try {
    await window.playDiaryTurn(false, () => {
      loadRequest?.abort();
      currentLawyer = null;
      activeDiaryIsDemo = false;
      selectedRecord = null;
      entries = [];
      loadState = 'loading';
      clearTimeout(toastTimer);
      $('#toast').classList.remove('show');
      $('#toast').textContent = '';
      $('#workspace').hidden = true;
      $('#landing').hidden = false;
      document.body.classList.remove('diary-open');
      $('#skipLink').setAttribute('href', '#sign-in');
      $('#skipLink').textContent = 'Skip to sign in';
      $('#sortOrder').value = 'asc';
      calendar.reset();
      setCalendarVisible(true);
      renderCourts();
      clearFilters();
      document.dispatchEvent(new Event('diary:closed'));
    });
    const signOutForm = $('#signOutForm');
    if (signOutForm) signOutForm.requestSubmit();
    else ($('#googleSignIn') || $('#openDemoButton')).focus({preventScroll: true});
  } finally {
    turningDiary = false;
  }
});

$('#showCalendar').addEventListener('click', () => setCalendarVisible(true));
$('#showRegister').addEventListener('click', () => setCalendarVisible(false));
$('#openCalendarDocket').addEventListener('click', () => {
  $('#startDate').value = calendar.selected;
  $('#endDate').value = calendar.selected;
  page = 1;
  setCalendarVisible(false);
  $('#docketDate').focus();
});
$('#printDocket').addEventListener('click', printDailyDocket);
for (const id of [...filters, 'sortOrder']) {
  $('#' + id).addEventListener(id === 'searchInput' ? 'input' : 'change', () => {
    page = 1;
    render();
  });
}
const dateMenu = $('#dateFilterMenu');
dateMenu.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && dateMenu.open) {
    dateMenu.open = false;
    dateMenu.querySelector('summary').focus();
  }
});
document.addEventListener('click', (event) => {
  if (dateMenu.open && !dateMenu.contains(event.target)) dateMenu.open = false;
});
$('#activeFilters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-clear]');
  if (!button) return;
  const exactDate = button.dataset.clear === 'exactDate';
  const field = exactDate ? $('#startDate') : $('#' + button.dataset.clear);
  if (exactDate) $('#endDate').value = '';
  field.value = '';
  page = 1;
  render();
  if (field.closest('details')) $('#dateFilterMenu').querySelector('summary').focus();
  else field.focus();
});
$('#clearFilters').addEventListener('click', () => {
  clearFilters();
  $('#searchInput').focus();
});
$('#messageAction').addEventListener('click', () => {
  if (loadState === 'error') loadEntries();
  else if (entries.length || $('#dateError').textContent) {
    clearFilters();
    $('#searchInput').focus();
  } else openForm();
});
$('#previousPage').addEventListener('click', () => {
  page--;
  render();
  if ($('#previousPage').disabled) $('#nextPage').focus();
});
$('#nextPage').addEventListener('click', () => {
  page++;
  render();
  if ($('#nextPage').disabled) $('#previousPage').focus();
});

$('#entriesBody').addEventListener('click', openRecord);
$('#hearingCalendar').addEventListener('click', openRecord);
$('#nextHearings').addEventListener('click', openRecord);
$('#historyList').addEventListener('click', openRecord);
$('#previousRecord').addEventListener('click', () => {
  const index = entries.indexOf(selectedRecord);
  if (index === 0) closeRecord();
  else if (index > 0) showRecord(index - 1);
});
$('#nextRecord').addEventListener('click', () => {
  const index = entries.indexOf(selectedRecord);
  if (index >= 0) showRecord(index + 1);
});
$('#addEntryBtn').addEventListener('click', () => openForm());
$('#closeRecord').addEventListener('click', closeRecord);
$('#closeModal').addEventListener('click', () => entryDialog.close());
$('#cancelModal').addEventListener('click', () => entryDialog.close());
recordView.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeRecord();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (workspace.hidden || turningDiary || entryDialog.open || event.defaultPrevented || event.isComposing
    || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;

  if (recordView.hidden) {
    if (event.key !== 'ArrowRight' || !entries.length || busy || turningRecord) return;
    event.preventDefault();
    if (event.repeat) return;
    const hearing = target instanceof Element ? target.closest('[data-view]') : null;
    const index = hearing ? entries.findIndex((entry) => String(entry.id) === hearing.dataset.view) : 0;
    showRecord(index, hearing ?? $('#workspaceTitle'));
    return;
  }

  event.preventDefault();
  if (!event.repeat) $(event.key === 'ArrowLeft' ? '#previousRecord' : '#nextRecord').click();
});
entryDialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
$('#editRecord').addEventListener('click', () => {
  openForm(selectedRecord);
});
$('#scheduleNext').addEventListener('click', () => {
  openForm(selectedRecord, true);
});
$('#deleteRecord').addEventListener('click', async () => {
  if (!confirm('Delete this hearing from the diary?')) return;
  setBusy(true);
  try {
    const data = await changeHearing({action: 'delete', id: selectedRecord.id});
    toast(data.message);
    await loadEntries();
    returnToDiary();
  } catch (error) {
    showError('#recordError', error.message);
  } finally {
    setBusy(false);
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const payload = new FormData(form);
  const editing = Boolean(payload.get('id'));
  const file = $('#hearingFile').files[0];
  payload.set('action', editing ? 'update' : 'create');
  if (!file) payload.delete('file');
  setBusy(true);
  showError('#formError');

  try {
    const data = await changeHearing(file ? payload : Object.fromEntries(payload));
    const returnToCase = !recordView.hidden;
    await loadEntries();
    if (returnToCase) {
      const index = entries.findIndex((entry) => entry.id === selectedRecord.id);
      if (index >= 0) renderRecord(index);
      else {
        $('#previousRecord').disabled = true;
        $('#nextRecord').disabled = true;
      }
    }
    entryDialog.close();
    toast(data.message);
    if (returnToCase) $('#recordTitle').focus({preventScroll: true});
    else if (!$('#workspace').hidden) $('#addEntryBtn').focus();
  } catch (error) {
    showError('#formError', error.message);
  } finally {
    setBusy(false);
  }
});

if (document.body.hasAttribute('data-open-after-sign-in')) {
  $('#sign-in').scrollIntoView({behavior: 'instant'});
  openDiary({});
}
