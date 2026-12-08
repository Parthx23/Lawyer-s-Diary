class HearingCalendar {
  constructor(container) {
    this.container = container;
    this.days = container.querySelector('#calendarDays');
    this.heading = container.querySelector('#calendarMonth');
    this.summary = container.querySelector('#calendarSummary');
    this.daySheet = container.querySelector('#calendarDaySheet');
    this.dayTitle = container.querySelector('#calendarDayTitle');
    this.dayHearings = container.querySelector('#calendarDayHearings');
    this.dayEmpty = container.querySelector('#calendarDayEmpty');
    this.monthLabel = new Intl.DateTimeFormat(undefined, {month: 'long', year: 'numeric'});
    this.reset();

    container.querySelector('#previousMonth').addEventListener('click', () => this.step(-1));
    container.querySelector('#nextMonth').addEventListener('click', () => this.step(1));
    container.querySelector('#currentMonth').addEventListener('click', () => {
      this.reset();
      this.render(this.hearings, this.matches, this.filtered);
    });
    this.days.addEventListener('click', (event) => {
      const day = event.target.closest('[data-day]');
      if (!day) return;
      this.selected = day.dataset.day;
      this.render(this.hearings, this.matches, this.filtered);
      this.dayTitle.focus();
    });
    this.days.addEventListener('keydown', (event) => this.moveFocus(event));
  }

  reset() {
    this.selected = '';
    this.showMonth(new Date());
  }

  showMonth(date) {
    this.month = new Date(date.getFullYear(), date.getMonth(), 1);
  }

  step(amount) {
    this.month.setMonth(this.month.getMonth() + amount);
    this.render(this.hearings, this.matches, this.filtered);
  }

  render(hearings, matches, filtered) {
    this.hearings = hearings;
    this.matches = matches;
    this.filtered = filtered;
    const matching = new Set(matches.map(({id}) => id));
    const today = dateKey(new Date());
    const year = this.month.getFullYear();
    const month = this.month.getMonth();
    const firstDay = (this.month.getDay() + 6) % 7;
    const length = new Date(year, month + 1, 0).getDate();
    const monthPrefix = dateKey(this.month).slice(0, 7);
    const byDay = new Map();
    let total = 0;
    let highlighted = 0;
    for (const entry of hearings) {
      if (!entry.hearing_date.startsWith(monthPrefix)) continue;
      if (!byDay.has(entry.hearing_date)) byDay.set(entry.hearing_date, []);
      byDay.get(entry.hearing_date).push(entry);
      total++;
      if (matching.has(entry.id)) highlighted++;
    }
    const focusDate = [this.selected, today].find((key) => key.startsWith(monthPrefix)) || dateKey(this.month);
    const monthName = this.monthLabel.format(this.month);
    this.heading.textContent = monthName;
    this.summary.textContent = filtered
      ? `${highlighted} of ${total} hearings highlighted`
      : `${total} ${total === 1 ? 'hearing' : 'hearings'} this month`;
    const weeks = [];
    for (let index = 0; index < firstDay + length; index += 7) {
      const cells = [];
      for (let column = 0; column < 7; column++) {
        const day = index + column + 1 - firstDay;
        if (day < 1 || day > length) {
          cells.push('<td></td>');
          continue;
        }
        const date = new Date(year, month, day);
        const key = dateKey(date);
        const hearingsOnDay = byDay.get(key) ?? [];
        const count = hearingsOnDay.length;
        const showFirst = filtered
          ? [...hearingsOnDay.filter((entry) => matching.has(entry.id)), ...hearingsOnDay.filter((entry) => !matching.has(entry.id))]
          : hearingsOnDay;
        const description = `${prettyDate(key)}, ${count} ${count === 1 ? 'hearing' : 'hearings'}`;
        cells.push(`<td ${key === this.selected ? 'class="calendar-selected"' : ''}>
          <button type="button" class="calendar-day" data-day="${key}" tabindex="${key === focusDate ? 0 : -1}" aria-pressed="${key === this.selected}" aria-controls="calendarDaySheet" aria-label="${escapeHtml(description)}" ${key === today ? 'aria-current="date"' : ''}>
            <span>${day}</span>${count ? `<small aria-hidden="true">${count}</small>` : ''}
          </button>
          <div class="calendar-events">${showFirst.slice(0, 2).map((entry) => this.caseButton(entry, matching)).join('')}
            ${count > 2 ? `<button type="button" class="calendar-more" data-day="${key}" aria-label="${escapeHtml('View all hearings on ' + prettyDate(key))}">+${count - 2} more</button>` : ''}
          </div>
        </td>`);
      }
      weeks.push('<tr>' + cells.join('') + '</tr>');
    }
    this.days.innerHTML = weeks.join('');
    const dayIsVisible = this.selected.startsWith(monthPrefix);
    this.daySheet.hidden = !dayIsVisible;
    if (!dayIsVisible) return;
    const dayEntries = byDay.get(this.selected) ?? [];
    this.dayTitle.textContent = prettyDate(this.selected);
    this.dayHearings.innerHTML = dayEntries.map((entry) => `<li>${this.caseButton(entry, matching, true)}</li>`).join('');
    this.dayEmpty.hidden = Boolean(dayEntries.length);
  }

  caseButton(entry, matching, full = false) {
    const label = `${entry.case_title}, ${prettyDate(entry.hearing_date)}, ${prettyTime(entry.hearing_time)}, ${entry.status}`;
    const highlight = matching.has(entry.id);
    const filterLabel = this.filtered ? (highlight ? ', matches current filters' : ', outside current filters') : '';
    return `<button type="button" class="calendar-case status-${escapeHtml(entry.status.toLowerCase())}" data-view="${escapeHtml(entry.id)}" data-match="${highlight}" aria-label="${escapeHtml(label + filterLabel)}" title="${escapeHtml(label)}">
      <span>${escapeHtml(entry.case_title)}</span>
      ${full ? `<small>${escapeHtml(prettyTime(entry.hearing_time))} · ${escapeHtml(entry.court_name)} · ${escapeHtml(entry.status)}</small>` : ''}
    </button>`;
  }

  moveFocus(event) {
    const increments = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7};
    const offset = increments[event.key];
    const key = event.target.matches('.calendar-day') && event.target.dataset.day;
    if (!offset || !key) return;
    event.preventDefault();
    const date = hearingDate(key);
    date.setDate(date.getDate() + offset);
    if (date.getMonth() !== this.month.getMonth()) {
      this.showMonth(date);
      this.render(this.hearings, this.matches, this.filtered);
    }
    this.days.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
    const button = this.days.querySelector('.calendar-day[data-day="' + dateKey(date) + '"]');
    button.tabIndex = 0;
    button.focus();
  }
}
