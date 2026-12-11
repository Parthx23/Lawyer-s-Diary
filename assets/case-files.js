(() => {
  const endpoint = 'api/case-files.php';
  const maxSize = 2 * 1024 * 1024;
  const form = document.querySelector('#caseFileForm');
  const input = document.querySelector('#caseFileInput');
  const upload = document.querySelector('#caseFileUpload');
  const list = document.querySelector('#caseFilesList');
  const count = document.querySelector('#caseFilesCount');
  const hint = document.querySelector('#caseFilesHint');
  const status = document.querySelector('#caseFilesStatus');
  const csrf = document.querySelector('meta[name="csrf-token"]').content;
  let selected;
  let request;

  function announce(message, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
    status.hidden = !message;
  }

  async function json(response) {
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || 'Could not reach case file storage. Try again.');
    return data;
  }

  function render(files) {
    const listItems = files.map((file) => {
      const row = document.createElement('li');
      const info = document.createElement('div');
      const download = document.createElement('a');
      const detail = document.createElement('small');
      const remove = document.createElement('button');
      download.textContent = file.file_name;
      download.href = endpoint + '?download=' + encodeURIComponent(file.id);
      download.setAttribute('download', '');
      const kb = file.size_bytes / 1024;
      const size = kb < 1024 ? Math.max(1, Math.round(kb)) + ' KB' : (kb / 1024).toFixed(1) + ' MB';
      const date = new Date(file.hearing_date + 'T00:00:00');
      detail.textContent = size + ' · From the ' + date.toLocaleDateString(undefined, {dateStyle: 'medium'}) + ' hearing';
      remove.type = 'button';
      remove.className = 'text-button case-file-remove';
      remove.dataset.remove = file.id;
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + file.file_name);
      info.append(download, detail);
      row.append(info, remove);
      return row;
    });
    list.replaceChildren(...listItems);
    count.textContent = files.length + (files.length === 1 ? ' file' : ' files');
    count.hidden = false;
  }

  async function load(selection, success = '') {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    try {
      const data = await json(await fetch(endpoint + '?hearing_id=' + encodeURIComponent(selection.id), {signal: controller.signal}));
      if (selection !== selected || controller.signal.aborted) return;
      render(data.files);
      announce(success || (data.files.length ? '' : 'No files attached to this case.'));
    } catch (error) {
      if (selection === selected && !controller.signal.aborted) announce(error.message, true);
    }
  }

  async function changeFile(data, selection, button) {
    button.disabled = true;
    try {
      const result = await json(await fetch(endpoint, {method: 'POST', headers: {'X-CSRF-Token': csrf}, body: data}));
      if (selection !== selected) return;
      if (button === upload) form.reset();
      await load(selection, result.message);
      if (selection === selected && button !== upload) input.focus({preventScroll: true});
    } catch (error) {
      if (selection === selected) announce(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const file = input.files[0];
    if (!selected || selected.demo || !file || upload.disabled) return;
    if (file.size > maxSize) {
      announce('Choose a file up to 2 MB.', true);
      return;
    }
    const data = new FormData(form);
    data.set('hearing_id', selected.id);
    announce('Uploading case file…');
    changeFile(data, selected, upload);
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove]');
    if (!button || !selected || !confirm('Remove this attachment from the case?')) return;
    const data = new FormData();
    data.set('action', 'remove');
    data.set('file_id', button.dataset.remove);
    changeFile(data, selected, button);
  });

  window.caseFiles = {
    close() {
      selected = null;
      request?.abort();
    },
    open(id, demo) {
      selected = {id, demo};
      request?.abort();
      form.reset();
      list.replaceChildren();
      count.hidden = true;
      form.hidden = demo;
      hint.textContent = demo
        ? 'Sign in with Google to attach private files to your cases.'
        : 'Files appear across related hearings. JPG, PNG, WebP, PDF, or DOCX up to 2 MB.';
      announce(demo ? '' : 'Loading case files…');
      if (!demo) load(selected);
    },
  };
})();
