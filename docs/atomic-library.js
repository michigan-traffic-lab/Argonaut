(() => {
  const root = document.getElementById('atomic-library');
  if (!root) return;
  const buttons = [...root.querySelectorAll('[data-atomic-group]')];
  const list = document.getElementById('atomic-functions');
  let groups;

  function select(fn) {
    document.getElementById('atomic-description').textContent = fn.description;
    document.getElementById('atomic-inputs').textContent = fn.inputs;
    document.getElementById('atomic-output').textContent = fn.output;
    list.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.atomicFunction === fn.name));
    });
    root.dataset.function = fn.name;
  }

  function showGroup(id) {
    const group = groups.find(g => g.id === id);
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.atomicGroup === id)));
    list.replaceChildren(...group.functions.map(fn => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = fn.label;
      button.dataset.atomicFunction = fn.name;
      button.addEventListener('click', () => select(fn));
      item.append(button);
      return item;
    }));
    select(group.functions.find(fn => fn.name === 'on_road') || group.functions[0]);
  }

  buttons.forEach(button => button.addEventListener('click', () => { if (groups) showGroup(button.dataset.atomicGroup); }));
  fetch('assets/atomic-functions.json')
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(data => { groups = data; showGroup('map'); root.dataset.ready = 'true'; })
    .catch(() => { document.getElementById('atomic-status').textContent = 'Failed to load atomic function library.'; });
})();
