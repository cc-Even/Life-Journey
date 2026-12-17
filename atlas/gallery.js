(() => {
  'use strict';

  const photosByCountry = window.ATLAS_PHOTOS;
  const countries = window.ITINERARY.countries;
  const countryCodes = Object.keys(countries).filter(code => photosByCountry[code]?.length);
  const countryBySource = new Map();
  for (const code of countryCodes) {
    for (const photo of photosByCountry[code]) countryBySource.set(photo.src, code);
  }
  const allPhotos = countryCodes.flatMap(code => photosByCountry[code]);

  const photoDialog = document.getElementById('photo-dialog');
  const image = document.getElementById('lightbox-img');
  const credit = document.getElementById('lightbox-credit');
  const license = document.createElement('a');
  license.id = 'lightbox-license';
  license.target = '_blank';
  license.rel = 'noopener noreferrer';
  credit.after(document.createTextNode(' · '), license);

  const previous = document.getElementById('lightbox-prev');
  const next = document.getElementById('lightbox-next');
  const countryLabel = document.getElementById('lightbox-country');
  const photoTitle = document.getElementById('lightbox-title');
  const filters = document.getElementById('gallery-filters');
  const gallery = document.getElementById('gallery-cards');
  let lightboxPhotos = [];
  let photoIndex = 0;
  let activeCountry = '';

  function displayPhoto() {
    const photo = lightboxPhotos[photoIndex];
    const country = countries[countryBySource.get(photo.src)];
    image.src = photo.src;
    image.alt = photo.title;
    countryLabel.textContent = [country?.name, photo.city, photo.en].filter(Boolean).join(' · ');
    photoTitle.textContent = photo.title;
    credit.textContent = photo.credit;
    credit.href = photo.source;
    credit.setAttribute('aria-label', '摄影与原图出处 · ' + photo.credit);
    license.textContent = photo.license;
    license.href = photo.licenseUrl || photo.source;
    license.setAttribute('aria-label', '照片授权 · ' + photo.license);
    previous.disabled = next.disabled = lightboxPhotos.length < 2;
  }

  function openPhoto(photo, relatedPhotos) {
    if (!photo?.src) return;
    const group = relatedPhotos ?? photosByCountry[countryBySource.get(photo.src)] ?? [];
    lightboxPhotos = group.some(item => item.src === photo.src) ? group : [photo, ...group];
    photoIndex = lightboxPhotos.findIndex(item => item.src === photo.src);
    displayPhoto();
    if (!photoDialog.open) photoDialog.showModal();
  }

  function movePhoto(offset) {
    photoIndex = (photoIndex + offset + lightboxPhotos.length) % lightboxPhotos.length;
    displayPhoto();
  }
  previous.addEventListener('click', () => movePhoto(-1));
  next.addEventListener('click', () => movePhoto(1));
  photoDialog.querySelector('.dialog-close').addEventListener('click', () => photoDialog.close());
  photoDialog.addEventListener('click', event => {
    if (event.target !== photoDialog) return;
    const { left, right, top, bottom } = photoDialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      photoDialog.close();
    }
  });
  photoDialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
  });

  function createCard(photo, group) {
    const country = countries[countryBySource.get(photo.src)];
    const card = document.createElement('article');
    card.className = 'postcard';
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', '放大照片 · ' + photo.title);
    button.addEventListener('click', () => openPhoto(photo, group));
    const preview = document.createElement('img');
    preview.alt = photo.title;
    preview.loading = 'lazy';
    preview.decoding = 'async';
    preview.fetchPriority = 'low';
    preview.src = photo.preview || photo.src;
    const caption = document.createElement('span');
    caption.className = 'postcard-caption';
    const title = document.createElement('strong');
    title.textContent = photo.title;
    const subtitle = document.createElement('small');
    subtitle.textContent = photo.en;
    const badge = document.createElement('span');
    badge.className = 'postcard-country';
    badge.textContent = country.name;
    caption.append(title, subtitle, badge);
    button.append(preview, caption);
    card.append(button);
    return card;
  }

  function renderGallery(code = activeCountry) {
    activeCountry = photosByCountry[code] ? code : '';
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.country === activeCountry));
    }
    const group = activeCountry ? photosByCountry[activeCountry] : allPhotos;
    gallery.replaceChildren(...group.map(photo => createCard(photo, group)));
  }

  for (const code of ['', ...countryCodes]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.country = code;
    button.textContent = countries[code]?.name || '全部国家';
    button.addEventListener('click', () => renderGallery(code));
    filters.append(button);
  }
  const postcards = [photosByCountry.TR[1], photosByCountry.EG[0], photosByCountry.IT[0]];
  document.getElementById('preview-cards').replaceChildren(...postcards.map(photo => createCard(photo, postcards)));
  window.travelGallery = { openPhoto, renderGallery };
})();
