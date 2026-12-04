(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { days, countries } = window.ITINERARY;
  const photos = window.ATLAS_PHOTOS;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const shortDate = date => date.replace('-', '.');
  const fullDate = date => date.split('-').map(Number).join(' 月 ') + ' 日';
  const modes = { flight:'plane', road:'bus', walk:'walk', rail:'rail', ferry:'ferry' };
  const dom = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  };
  const iconButton = (className, label, graphic) => {
    const button = dom('button', className);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.innerHTML = icon(graphic);
    return button;
  };

  let selected = 0;
  let playing = false;
  let playTimer;
  let nextDay = null;
  let nextDayAt = 0;
  let remainingDelay = 0;
  let startWhenVisible = false;
  let dayPhoto;
  let activeItineraryCountry = '';
  let pendingDay = null;
  const popup = $('country-preview');
  let popupTimer;
  let popupCountry = '';
  const hideCountry = () => { clearTimeout(popupTimer); popup.hidden = true; popupCountry = ''; };
  const scheduleHideCountry = () => {
    clearTimeout(popupTimer);
    popupTimer = setTimeout(() => { if (!popup.matches(':hover') && !popup.contains(document.activeElement)) hideCountry(); }, 180);
  };

  function showCountry(country, anchor) {
    clearTimeout(popupTimer);
    const group = photos[country];
    if (!group?.length || !countries[country]) return hideCountry();
    if (popupCountry !== country || popup.hidden) {
      popupCountry = country;
      let photoIndex = 0;
      const cover = dom('div','preview-picture');
      const image = dom('img');
      const close = iconButton('popup-dismiss','关闭风景预览','x');
      close.addEventListener('click',hideCountry);
      cover.append(image,close);
      const text = dom('div','popup-text');
      const caption = dom('strong','popup-title');
      const nav = dom('div','popup-bottom');
      const counter = dom('span');
      const actions = dom('div','popup-actions');
      function selectPhoto(offset) {
        photoIndex = (photoIndex + offset + group.length) % group.length;
        const photo = group[photoIndex];
        image.src = photo.src; image.alt = photo.title;
        caption.textContent = countries[country].name + ' · ' + photo.title;
        counter.textContent = (photoIndex + 1) + ' / ' + group.length;
      }
      if(group.length>1) {
        const prev = iconButton('','上一张风景照片','left');
        const next = iconButton('','下一张风景照片','right');
        prev.addEventListener('click',() => selectPhoto(-1));
        next.addEventListener('click',() => selectPhoto(1));
        actions.append(prev,counter,next);
      } else actions.append(counter);
      const open = dom('button','','放大照片');
      open.addEventListener('click',() => { stopPlaying(); window.travelGallery.openPhoto(group[photoIndex],group); hideCountry(); });
      nav.append(actions,open);
      selectPhoto(0);
      text.append(caption,nav);
      popup.replaceChildren(cover,text);
    }
    popup.hidden = false;
    const frame = popup.parentElement.getBoundingClientRect();
    const rect = anchor?.getBoundingClientRect?.() || frame;
    const ax = (Math.min(frame.right, rect.right) + Math.max(frame.left, rect.left)) / 2 - frame.left;
    const ay = (Math.min(frame.bottom, rect.bottom) + Math.max(frame.top, rect.top)) / 2 - frame.top;
    const left = ax + 18 + popup.offsetWidth < frame.width ? ax + 18 : ax - popup.offsetWidth - 18;
    popup.style.left = Math.max(5,Math.min(frame.width-popup.offsetWidth-5,left)) + 'px';
    popup.style.top = Math.max(5,Math.min(frame.height-popup.offsetHeight-5,ay-popup.offsetHeight/2)) + 'px';
  }
  popup.addEventListener('pointerenter', () => clearTimeout(popupTimer));
  popup.addEventListener('pointerleave',scheduleHideCountry);
  popup.addEventListener('focusout',scheduleHideCountry);
  document.addEventListener('keydown', event => { if(event.key==='Escape') hideCountry(); });
  document.addEventListener('pointerdown', event => {
    if(!event.target.closest('.map-frame')) hideCountry();
  });
  const map = window.createAtlasMap($('atlas-map'),{onCountry:showCountry,onCountryLeave:scheduleHideCountry});

  const dateButtons = days.map((day,index) => {
    const button = dom('button','day-tick');
    const shortCity = day.city.split(/[／·]/)[0].trim();
    button.type = 'button';
    button.setAttribute('aria-label', fullDate(day.date) + '，' + day.title);
    button.append(dom('strong','',shortDate(day.date)),dom('span','',shortCity));
    button.addEventListener('click',() => chooseDay(index));
    $('days-strip').append(button);
    return button;
  });
  function photoFor(day) {
    const group = photos[day.country];
    const city = day.city.split('／').pop();
    const exact = group.find(photo => day.sights.includes(photo.title));
    return exact || group.find(photo => photo.city === city || city.includes(photo.city)) || group[0];
  }
  function showDay(index, {animate = false, startOnly = false, preserveView = false} = {}) {
    selected = Math.max(0,Math.min(days.length-1,index));
    const day = days[selected];
    dayPhoto = photoFor(day);
    $('day-photo').src = dayPhoto.src;
    $('day-photo').alt = countries[day.country].name + '风景 · ' + dayPhoto.title;
    $('day-photo-open').title = '查看照片 · ' + dayPhoto.title;
    $('day-country').textContent = countries[day.country].name;
    $('day-en').textContent = day.en;
    $('day-city').textContent = day.city;
    $('day-city').classList.toggle('long-city', day.city.length > 9);
    $('day-date').textContent = shortDate(day.date) + '  /  ' + (day.date.startsWith('02') ? 'FEB' : 'MAR');
    $('day-date').dateTime = '--' + day.date;
    $('day-title').textContent = day.title;
    $('day-desc').textContent = day.description;
    $('day-transport').textContent = day.transport;
    const mainMode = day.stops.some(stop => stop.mode==='flight') ? 'flight' :
      day.stops.some(stop => stop.mode==='ferry') ? 'ferry' :
      day.stops.find(stop => stop.mode !== 'walk')?.mode || 'walk';
    $('transport-icon').innerHTML = icon(modes[mainMode]);
    $('prev-day').disabled = selected===0;
    $('next-day').disabled = selected===days.length-1;
    dateButtons.forEach((button,i) => {
      if(i===selected) button.setAttribute('aria-current','date'); else button.removeAttribute('aria-current');
    });
    const strip = $('days-strip');
    const tick = dateButtons[selected];
    const delta = tick.getBoundingClientRect().left-strip.getBoundingClientRect().left;
    if (delta < 1 || delta + tick.offsetWidth > strip.clientWidth-1) {
      strip.scrollTo({left:strip.scrollLeft+delta-strip.clientWidth/2+tick.offsetWidth/2,behavior:reduceMotion.matches?'instant':'smooth'});
    }
    hideCountry();
    return map.setDay(selected,{animate:animate && !reduceMotion.matches,duration:2550,startOnly,preserveView});
  }
  function chooseDay(index) { stopPlaying(); showDay(index,{animate:true}); }
  function updatePlayControl() {
    $('play').innerHTML = icon(playing?'pause':'play') + '<span>' + (playing?'暂停播放':'自动播放') + '</span>';
    $('play').setAttribute('aria-pressed',String(playing));
  }
  function stopPlaying(keepSchedule = false) {
    startWhenVisible = false;
    clearTimeout(playTimer);
    if (keepSchedule && playing) remainingDelay = Math.max(0,nextDayAt-performance.now());
    else nextDay = null;
    map.pause();
    playing = false;
    updatePlayControl();
  }
  function scheduleDay(index, delay) {
    nextDay = index;
    nextDayAt = performance.now() + delay;
    playTimer = setTimeout(() => {
      nextDay = null;
      if (index === days.length) stopPlaying();
      else playDay(index);
    },delay);
  }
  function playDay(index) {
    const duration = showDay(index,{animate:true,preserveView:true});
    // Let the final stop remain visible after the camera and traveler arrive.
    scheduleDay(index+1,Math.max(3850,duration+1300));
  }
  function startPlaying() {
    startWhenVisible = false;
    playing = true;
    updatePlayControl();
    if (nextDay !== null) {
      scheduleDay(nextDay,Math.max(remainingDelay,map.resume()));
    } else if (selected===0 || selected===days.length-1) {
      showDay(0,{startOnly:true});
      // Give the departure marker a moment on screen before the first flight.
      scheduleDay(0,1500);
    } else {
      playDay(selected);
    }
  }
  $('play').addEventListener('click',() => playing ? stopPlaying(true) : startPlaying());
  $('prev-day').addEventListener('click',() => chooseDay(selected-1));
  $('next-day').addEventListener('click',() => chooseDay(selected+1));
  $('day-photo-open').addEventListener('click',() => { stopPlaying(); window.travelGallery.openPhoto(dayPhoto,photos[days[selected].country]); });
  $('zoom-in').addEventListener('click',()=>{hideCountry();map.zoom(1)});
  $('zoom-out').addEventListener('click',()=>{hideCountry();map.zoom(-1)});
  $('map-reset').addEventListener('click',()=>{hideCountry();map.reset()});
  $('days-strip').addEventListener('keydown',event=>{
    const direction = {ArrowLeft:-1,ArrowRight:1}[event.key];
    if(!direction)return;
    event.preventDefault();chooseDay(selected+direction);dateButtons[selected].focus({preventScroll:true});
  });

  const calendar = $('calendar-dialog');
  function renderCalendar() {
    $('calendar-months').replaceChildren(...['02','03'].map(month => {
      const section = dom('section','calendar-month');
      section.append(dom('h3','',Number(month)+' 月'));
      const grid = dom('div','month-grid');
      const monthLength = month==='02'?28:31;
      for(let number=1;number<=monthLength;number++) {
        const date = month+'-'+String(number).padStart(2,'0');
        const index = days.findIndex(day=>day.date===date);
        const button = dom('button','',String(number));
        button.disabled = index===-1;
        button.setAttribute('aria-label',fullDate(date));
        button.setAttribute('aria-pressed',String(index===selected));
        button.addEventListener('click',()=>{calendar.close();chooseDay(index);});
        grid.append(button);
      }
      section.append(grid);return section;
    }));
  }
  $('calendar-open').addEventListener('click',()=>{stopPlaying();renderCalendar();calendar.showModal();calendar.querySelector('[aria-pressed=true]').focus();});
  calendar.querySelector('.dialog-close').addEventListener('click',()=>calendar.close());
  calendar.addEventListener('click',event=>{if(event.target===calendar){const r=calendar.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)calendar.close();}});

  function renderItinerary(code = activeItineraryCountry) {
    activeItineraryCountry = code;
    $('itinerary-filters').replaceChildren(...['',...Object.keys(countries)].map(iso=>{
      const button = dom('button','',countries[iso]?.name || '全部国家');
      button.setAttribute('aria-pressed',String(iso===code));
      button.addEventListener('click',()=>renderItinerary(iso));
      return button;
    }));
    $('itinerary-list').replaceChildren(...days.flatMap((day,index)=>{
      if(code && day.country!==code) return [];
      const row = dom('article','itinerary-row');
      const details = dom('div');
      details.append(dom('span','place-line',countries[day.country].name + ' · ' +day.city),dom('h3','',day.title),dom('p','',day.description),dom('p','',day.transport));
      if(day.sights.length) details.append(dom('p','',day.sights.join(' · ')));
      const button = dom('button','text-btn','定位到地图');
      button.addEventListener('click',()=>{pendingDay=index;location.hash='map';});
      row.append(dom('time','',shortDate(day.date)),details,button);
      return [row];
    }));
  }

  const titles = {map:['欧亚非漫游记','PERSONAL TRAVEL JOURNAL'],gallery:['沿途风景相册','TRAVEL PHOTOGRAPHS'],itinerary:['每日行程手记','DAILY ITINERARY']};
  function switchView(initialLoad = false) {
    const requested = location.hash.slice(1);
    const view = Object.hasOwn(titles,requested) ? requested : 'map';
    for(const key of Object.keys(titles)) $(key+'-view').hidden = key!==view;
    document.querySelectorAll('[data-nav]').forEach(link=>{
      const active = link.dataset.nav===view;
      link.classList.toggle('active',active);
      if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    });
    $('page-title').textContent=titles[view][0];
    $('kicker').textContent=titles[view][1];
    document.title=titles[view][0]+' · 行旅手记';
    stopPlaying();hideCountry();
    if(view==='gallery')window.travelGallery.renderGallery();
    if(view==='itinerary')renderItinerary();
    if(view==='map') {
      const target = pendingDay;
      pendingDay = null;
      if (initialLoad && !document.hidden) {
        startPlaying();
      } else {
        showDay(target ?? selected,{animate:target !== null,startOnly:target === null && selected === 0});
        startWhenVisible = initialLoad;
      }
    }
    window.scrollTo({top:0,behavior:'instant'});
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && playing) stopPlaying(true);
    else if(!document.hidden && startWhenVisible) startPlaying();
  });
  window.addEventListener('hashchange',()=>switchView());
  switchView(true);
})();
