class HearingCalendar {
  constructor(container, onChooseDate) {
    this.container = container;
    this.days = container.querySelector('#calendarDays');
    this.heading = container.querySelector('#calendarMonth');
    this.monthLabel = new Intl.DateTimeFormat(undefined, {month: 'long', year: 'numeric'});
    this.reset();

    container.querySelector('#previousMonth').addEventListener('click', () => this.step(-1));
    container.querySelector('#nextMonth').addEventListener('click', () => this.step(1));
    container.querySelector('#currentMonth').addEventListener('click', () => {
      this.reset();
      this.render(this.hearings, this.selected);
    });
    this.days.addEventListener('click', (event) => {
      const day = event.target.closest('[data-day]');
      if (day) onChooseDate(day.dataset.day);
    });
    this.days.addEventListener('keydown', (event) => this.moveFocus(event));
  }

  reset() {
    this.showMonth(new Date());
  }

  showMonth(date) {
    this.month = new Date(date.getFullYear(), date.getMonth(), 1);
  }

  step(amount) {
    this.month.setMonth(this.month.getMonth() + amount);
    this.render(this.hearings, this.selected);
  }

  render(hearings, selected) {
    this.hearings = hearings;
    this.selected = selected;
    const today = dateKey(new Date());
    const year = this.month.getFullYear();
    const month = this.month.getMonth();
    const firstDay = (this.month.getDay() + 6) % 7;
    const length = new Date(year, month + 1, 0).getDate();
    const counts = new Map();
    for (const {hearing_date} of hearings) counts.set(hearing_date, (counts.get(hearing_date) ?? 0) + 1);

    const monthPrefix = dateKey(this.month).slice(0, 7);
    const focusDate = [selected, today].find((key) => key?.startsWith(monthPrefix)) || dateKey(this.month);
    const monthName = this.monthLabel.format(this.month);
    this.heading.textContent = monthName;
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
        const count = counts.get(key) ?? 0;
        const total = count ? `<small>${count}<span class="calendar-sr"> ${count === 1 ? 'hearing' : 'hearings'}</span></small>` : '<span class="calendar-sr"> no hearings</span>';
        cells.push(`<td><button type="button" class="calendar-day" data-day="${key}" tabindex="${key === focusDate ? 0 : -1}" aria-pressed="${key === selected}" ${key === today ? 'aria-current="date"' : ''} ${count ? 'data-count' : ''}>
          <span>${day}</span> <span class="calendar-sr">${escapeHtml(monthName)}</span> ${total}</button></td>`);
      }
      weeks.push('<tr>' + cells.join('') + '</tr>');
    }
    this.days.innerHTML = weeks.join('');
  }

  moveFocus(event) {
    const increments = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7};
    const offset = increments[event.key];
    const key = event.target.dataset.day;
    if (!offset || !key) return;
    event.preventDefault();
    const date = hearingDate(key);
    date.setDate(date.getDate() + offset);
    if (date.getMonth() !== this.month.getMonth()) {
      this.showMonth(date);
      this.render(this.hearings, this.selected);
    }
    this.days.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
    const button = this.days.querySelector('[data-day="' + dateKey(date) + '"]');
    button.tabIndex = 0;
    button.focus();
  }
}
