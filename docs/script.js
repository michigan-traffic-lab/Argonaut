const dialog = document.querySelector('#image-dialog');
const enlarged = document.querySelector('#dialog-image');
const caption = document.querySelector('#dialog-caption');
if (typeof dialog.showModal === 'function') {
  document.querySelectorAll('a.zoom').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      enlarged.src = link.href;
      enlarged.alt = link.querySelector('img').alt;
      caption.textContent = enlarged.alt;
      dialog.showModal();
      document.body.classList.add('modal-open');
    });
  });
  document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
}
const copy = document.querySelector('#copy-citation');
if (navigator.clipboard && window.isSecureContext) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const status = document.querySelector('#copy-status');
    try {
      await navigator.clipboard.writeText(document.querySelector('#bibtex').textContent);
      copy.textContent = 'Copied!';
      status.textContent = 'BibTeX copied to clipboard.';
    } catch {
      copy.textContent = 'Select text to copy';
      status.textContent = 'Clipboard unavailable. Select and copy the citation below.';
    }
    setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 2500);
  });
}
