/* The five sections share one screen: the buttons beside them choose which is showing. */
const tabs = [...document.querySelectorAll('[role="tab"]')];
const explorer = document.querySelector('#explore');
const ids = tabs.map((t) => t.getAttribute('aria-controls'));

function select(id) {
  if (!ids.includes(id)) return false;
  tabs.forEach((tab) => {
    const on = tab.getAttribute('aria-controls') === id;
    tab.setAttribute('aria-selected', on);
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).classList.toggle('active', on);
  });
  /* on phones the buttons are a sideways row: keep the chosen one in sight */
  const list = tabs[0].closest('ul'), chosen = tabs[ids.indexOf(id)].parentElement;
  list.scrollTo({ left: chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2 });
  dispatchEvent(new Event('tabchange'));
  return true;
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(ids[i]));
  tab.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + tabs.length) % tabs.length;
    select(ids[next]);
    tabs[next].focus();
  });
});

/* links elsewhere on the page (menu, header, footer) open the matching tab */
const show = (id) => { if (select(id)) explorer.scrollIntoView(); return ids.includes(id); };
addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (link && show(link.hash.slice(1))) { e.preventDefault(); history.pushState(null, '', link.hash); }
});
addEventListener('hashchange', () => show(location.hash.slice(1)));
addEventListener('popstate', () => show(location.hash.slice(1)));
addEventListener('opentab', (e) => show(e.detail));
if (location.hash) show(location.hash.slice(1));
