(function () {
  'use strict';

  const workbuddy = new URL('./?page=workbuddy#kanshan', location.href);
  const openName = '打开看山桌宠';
  const links = document.querySelectorAll(
    '#summonPet, #compactPetEntry, a[href="pet.html"], a[href^="qimai-kanshan-v48:"]'
  );

  for (const link of links) {
    link.href = workbuddy.href;
    link.removeAttribute('aria-haspopup');
    link.removeAttribute('aria-controls');
    link.removeAttribute('download');
    if (link.id === 'summonPet') {
      link.setAttribute('aria-label', openName);
      link.title = openName;
      const hint = link.querySelector('.summon-hint');
      if (hint) hint.textContent = '点我，打开看山陪伴';
    } else {
      link.removeAttribute('hidden');
      link.textContent = openName;
    }
  }

  // Previous shared links used this flag to open the native installer dialog.
  const entry = new URL(location.href);
  if (entry.searchParams.get('desktop') === '1' && !entry.searchParams.has('practice')) {
    location.replace(workbuddy.href);
  }
})();
