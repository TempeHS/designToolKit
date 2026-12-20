// Optional extras for the toolkit's accordion; every section still opens and closes without this file.
// - A section can be linked to directly, for example designToolKit/#colour.
// - Opening a section keeps its heading on screen when the section above it closes.
const sections = [...document.querySelectorAll('details.accordion-item[id]')];

function openFromAddress() {
  const section = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (section && sections.includes(section)) {
    section.open = true;
    section.scrollIntoView({ block: 'start' });
  }
}

for (const section of sections) {
  section.addEventListener('toggle', () => {
    if (section.open) {
      history.replaceState(null, '', `#${section.id}`);
      if (section.getBoundingClientRect().top < 0) section.scrollIntoView({ block: 'start' });
    } else if (location.hash === `#${section.id}`) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
}

window.addEventListener('hashchange', openFromAddress);
openFromAddress();
