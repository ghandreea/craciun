// Optional one-time export. Run in the browser developer console while the
// existing family prototype is open, then import the JSON in iOS > Profil.
// This includes all local demo profiles and reservations, including custom ones.
(() => {
  const raw = localStorage.getItem('un-strop-de-magie-prototype-v1');
  if (!raw) throw new Error('Nu există date salvate în acest browser.');
  const state = JSON.parse(raw);
  if (state.version !== 3) throw new Error('Deschide versiunea curentă a prototipului înainte de export.');
  const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'familia-magie.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
})();
