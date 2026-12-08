const API = 'api/entries.php';
const PAGE_SIZE = 6;
const $ = (selector) => document.querySelector(selector);
const csrfToken = $('meta[name="csrf-token"]').content;
const form = $('#entryForm');
const entryDialog = $('#entryDialog');
const recordDialog = $('#recordDialog');
const recordViewport = $('.record-viewport');
const recordSpread = $('.record-spread');
const pageTurnSound = $('#pageTurnSound');
const filters = ['searchInput', 'statusFilter', 'courtFilter', 'startDate', 'endDate'];
const number = new Intl.NumberFormat();
const fullDate = new Intl.DateTimeFormat(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
const shortMonth = new Intl.DateTimeFormat(undefined, {month: 'short'});
const timeFormat = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'});
let currentLawyer = null;
let activeDiaryIsDemo = false;
let entries = [];
let page = 1;
let loadState = 'loading';
let loadRequest;
let selectedRecord;
let recordTrigger;
let busy = false;
let turningDiary = false;
let calendarVisible = false;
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

const calendar = new HearingCalendar($('#hearingCalendar'), (day) => {
  $('#startDate').value = day;
  $('#endDate').value = day;
  page = 1;
  setCalendarVisible(false);
  $('#docketDate').focus();
});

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
  for (const button of $('#courtOverviewList').querySelectorAll('[data-court]')) {
    button.setAttribute('aria-pressed', String(button.dataset.court === court));
  }
  const start = $('#startDate').value;
  const end = $('#endDate').value;
  const sort = $('#sortOrder').value;
  const exactDate = start && start === end ? start : '';
  const activeFilters = [
    ['searchInput', query ? 'Search: ' + query : ''],
    ['statusFilter', status],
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
    (!status || entry.status === status) &&
    (!court || entry.court_name === court) &&
    words.every((word) => entry.searchText.includes(word))
  );
  const matches = dateError ? [] : matchesTextAndCourt.filter((entry) =>
    (!start || entry.hearing_date >= start) &&
    (!end || entry.hearing_date <= end)
  );

  if (calendarVisible) {
    calendar.render(matchesTextAndCourt, exactDate);
    showRegisterMessage();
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
  const totals = new Map();
  for (const {court_name: court} of entries) totals.set(court, (totals.get(court) || 0) + 1);
  const courts = [...totals.keys()].sort((a, b) => a.localeCompare(b));
  field.replaceChildren(new Option('All courts', ''), ...courts.map((court) => new Option(court, court)));
  field.value = courts.includes(selected) ? selected : '';
  const busiest = courts.sort((a, b) => totals.get(b) - totals.get(a)).slice(0, 4);
  $('#courtOverview').hidden = !busiest.length;
  $('#courtOverviewList').innerHTML = busiest.map((court) => `<li>
    <button type="button" class="court-shortcut" data-court="${escapeHtml(court)}" aria-pressed="false">
      <span>${escapeHtml(court)}</span><span class="court-count">${number.format(totals.get(court))}</span>
    </button></li>`).join('');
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
    const data = await request(diaryEntriesUrl(), null, controller.signal);
    if (controller.signal.aborted) return;
    entries = data.entries.map((entry) => ({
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

async function openDiary(values) {
  if (turningDiary) return;
  turningDiary = true;
  const trigger = document.activeElement;
  const buttons = [$('#openDiaryButton'), $('#openDemoButton')].filter(Boolean);
  buttons.forEach((button) => { button.disabled = true; });
  showError('#lawyerError');
  const pending = request('api/lawyers.php', values).then((data) => ({data}), (error) => ({error}));

  try {
    await window.playDiaryTurn(true, async () => {
      const {data, error} = await pending;
      if (error) throw error;
      currentLawyer = data.lawyer;
      activeDiaryIsDemo = Boolean(values.demo);
      $('#currentLawyerName').textContent = currentLawyer.name;
      document.dispatchEvent(new Event('diary:opening'));
      $('#landing').hidden = true;
      $('#workspace').hidden = false;
      $('#workspaceHeader').hidden = false;
      $('#diaryActions').hidden = false;
      document.body.classList.add('diary-open');
      $('#skipLink').setAttribute('href', '#workspaceTitle');
      $('#skipLink').textContent = 'Skip to hearing diary';
      window.scrollTo({top: 0, behavior: 'instant'});
      loadEntries();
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
  if (!button || busy) return;
  const record = entries.find((entry) => String(entry.id) === button.dataset.view);
  if (!record) return;
  if (!recordDialog.open) recordTrigger = button;
  showRecord(record);
}

function updateRecordNavigation() {
  const index = entries.indexOf(selectedRecord);
  $('#recordPosition').textContent = index >= 0 ? `${index + 1} of ${entries.length}` : '';
  $('#previousRecord').disabled = busy || index <= 0;
  $('#nextRecord').disabled = busy || index < 0 || index >= entries.length - 1;
}

function showRecord(record, navigationButton) {
  selectedRecord = record;
  updateRecordNavigation();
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
  if (!recordDialog.open) recordDialog.showModal();
  recordViewport.scrollTop = 0;
  if (!navigationButton || navigationButton.disabled) {
    $('#recordTitle').focus({preventScroll: true});
  }
}

function recordPageFace(page, side) {
  const face = page.cloneNode(true);
  face.classList.add('record-turn-face', side);
  face.querySelector('#closeRecord')?.remove();
  for (const element of face.querySelectorAll('[id]')) element.removeAttribute('id');
  return face;
}

async function turnRecord(offset, button) {
  const record = entries[entries.indexOf(selectedRecord) + offset];
  if (!record || busy || recordSpread.querySelector('.record-turn')) return;
  pageTurnSound.currentTime = 0;
  pageTurnSound.play().catch(() => {});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !recordSpread.animate) {
    showRecord(record, button);
    return;
  }

  const original = selectedRecord;
  const [left, right] = recordSpread.querySelectorAll('.record-page');
  const stacked = right.offsetTop > left.offsetTop;
  const forward = offset > 0;
  const outgoing = stacked || !forward ? left : right;
  const incoming = stacked || forward ? left : right;
  const sheet = document.createElement('div');
  sheet.className = 'record-turn';
  sheet.inert = true;
  sheet.setAttribute('aria-hidden', 'true');
  sheet.style.left = outgoing.offsetLeft + 'px';
  sheet.style.width = outgoing.offsetWidth + 'px';
  sheet.style.height = Math.min(outgoing.offsetHeight, recordViewport.clientHeight) + 'px';
  sheet.style.transformOrigin = stacked ? 'center' : forward ? 'left center' : 'right center';
  sheet.append(recordPageFace(outgoing, 'record-turn-front'));
  recordViewport.scrollTop = 0;
  recordSpread.append(sheet);
  const direction = forward ? -1 : 1;
  const bend = (angle, lift, skew = 0) => `translateZ(${lift}px) rotateY(${angle * direction}deg) skewY(${skew * direction}deg)`;
  try {
    await sheet.animate([
      {transform: bend(0, 1), easing: 'cubic-bezier(.55,.02,.76,.53)'},
      {transform: bend(90, 19, 2)}
    ], {duration: 255, fill: 'forwards'}).finished;
    if (!sheet.isConnected || !recordDialog.open || selectedRecord !== original || busy) return;

    showRecord(record, button);
    sheet.append(recordPageFace(incoming, 'record-turn-back'));
    await sheet.animate([
      {transform: bend(90, 19, 2), easing: 'cubic-bezier(.22,.5,.31,1)'},
      {transform: bend(182, 2), offset: .8, easing: 'ease-out'},
      {transform: bend(180, 0)}
    ], {duration: 330, fill: 'forwards'}).finished;
  } finally {
    sheet.remove();
  }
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
  updateRecordNavigation();
}

$('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
}).format(new Date());

$('#openDiaryButton')?.addEventListener('click', () => openDiary({}));
$('#openDemoButton').addEventListener('click', () => openDiary({demo: true}));
$('#changeLawyerBtn').addEventListener('click', async () => {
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
      $('#workspaceHeader').hidden = true;
      $('#diaryActions').hidden = true;
      $('#landing').hidden = false;
      document.body.classList.remove('diary-open');
      $('#skipLink').setAttribute('href', '#sign-in');
      $('#skipLink').textContent = 'Skip to sign in';
      $('#sortOrder').value = 'asc';
      calendar.reset();
      setCalendarVisible(false);
      renderCourts();
      clearFilters();
      document.dispatchEvent(new Event('diary:closed'));
    });
    ($('#openDiaryButton') || $('#googleSignIn') || $('#openDemoButton')).focus({preventScroll: true});
  } finally {
    turningDiary = false;
  }
});

$('#showCalendar').addEventListener('click', () => setCalendarVisible(true));
$('#showRegister').addEventListener('click', () => setCalendarVisible(false));
$('#printDocket').addEventListener('click', printDailyDocket);
$('#courtOverviewList').addEventListener('click', (event) => {
  const button = event.target.closest('[data-court]');
  if (!button) return;
  const field = $('#courtFilter');
  field.value = field.value === button.dataset.court ? '' : button.dataset.court;
  field.dispatchEvent(new Event('change'));
});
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
$('#nextHearings').addEventListener('click', openRecord);
$('#historyList').addEventListener('click', openRecord);
for (const [id, offset] of [['previousRecord', -1], ['nextRecord', 1]]) {
  $('#' + id).addEventListener('click', (event) => turnRecord(offset, event.currentTarget));
}
recordDialog.addEventListener('close', () => recordSpread.querySelector('.record-turn')?.remove());
$('#addEntryBtn').addEventListener('click', () => openForm());
$('#closeRecord').addEventListener('click', () => recordDialog.close());
$('#closeModal').addEventListener('click', () => entryDialog.close());
$('#cancelModal').addEventListener('click', () => entryDialog.close());
for (const dialog of [recordDialog, entryDialog]) {
  dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
}
$('#editRecord').addEventListener('click', () => {
  recordDialog.close();
  recordTrigger?.focus();
  openForm(selectedRecord);
});
$('#scheduleNext').addEventListener('click', () => {
  recordDialog.close();
  recordTrigger?.focus();
  openForm(selectedRecord, true);
});
$('#deleteRecord').addEventListener('click', async () => {
  if (!confirm('Delete this hearing from the diary?')) return;
  setBusy(true);
  try {
    const data = await request(diaryEntriesUrl(), {action: 'delete', id: selectedRecord.id});
    recordDialog.close();
    toast(data.message);
    await loadEntries();
    $('#searchInput').focus();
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
    const data = await request(diaryEntriesUrl(), file ? payload : Object.fromEntries(payload));
    entryDialog.close();
    toast(data.message);
    await loadEntries();
    if (!$('#workspace').hidden) (editing ? $('#searchInput') : $('#addEntryBtn')).focus();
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
