const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function html(value) {
  return value.replace(/[&<>"']/g, (character) => entities[character])
}

function requiredText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} must be a non-empty string`)
  }
  return value
}

function localImage(value, field) {
  /*
   * Check decoded segments so URL normalization cannot turn an image path
   * into a network request or move it outside the exported album.
   */

  const path = requiredText(value, field).replace(/^\.\//, '')
  try {
    const segments = path.split('/').map(decodeURIComponent)
    if (segments.every((part) => part && part !== '.' && part !== '..' &&
        !/[\\/:?#\u0000-\u001f\u007f]/.test(part))) {
      return segments.map(encodeURIComponent).join('/')
    }
  } catch {
    // Report malformed encodings with the same field name as invalid paths.
  }
  throw new TypeError(`${field} must be an image URL relative to the album`)
}

function mapLink(value) {
  const input = requiredText(value, 'map')
  let url
  try {
    url = new URL(input)
  } catch {
    throw new TypeError('map must be an HTTP(S) URL')
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new TypeError('map must be an HTTP(S) URL without credentials')
  }
  return url.href
}

function album({ title, subtitle, map, frames, posts, credit, lens }) {
  if (!lens || ![lens.x,lens.y,lens.radius].every(v=>Number.isFinite(v)&&v>0&&v<1)) throw new TypeError("Invalid reveal position")
  const name = html(requiredText(title, 'title'))
  const note = html(requiredText(subtitle, 'subtitle'))
  const provider = html(requiredText(credit, 'credit'))
  const mapUrl = html(mapLink(map))
  if (!Array.isArray(frames) || frames.length !== 6) throw new TypeError('frames must contain six views')
  if (!Array.isArray(posts) || posts.length !== 2) throw new TypeError('posts must contain two drafts')

  const views = Array.from(frames, (frame, index) => {
    const field = `frames[${index}]`
    if (!frame || typeof frame !== 'object') throw new TypeError(`${field} must be a view`)
    return {
      file: html(localImage(frame.file, `${field}.file`)),
      clean: html(localImage(frame.clean, `${field}.clean`)),
      title: html(requiredText(frame.title, `${field}.title`)),
      caption: html(requiredText(frame.caption, `${field}.caption`)),
      alt: html(requiredText(frame.alt, `${field}.alt`)),
    }
  })
  const drafts = Array.from(posts, (post, index) => `<li>${html(requiredText(post, `posts[${index}]`))}</li>`)
  const thumbnails = views.map((view, index) => `
      <button class="thumb" type="button" aria-label="Frame ${index + 1}: ${view.title}"${index === 0 ? ' aria-current="true"' : ''}
        data-file="${view.file}" data-clean="${view.clean}" data-title="${view.title}" data-caption="${view.caption}" data-alt="${view.alt}">
        <img src="${view.file}" alt="" width="1800" height="1200" loading="lazy" decoding="async" draggable="false">
      </button>`).join('')
  const first = views[0]

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${name} · archeo</title>
  <style>
    :root {
      color-scheme: light;
      --paper: #f5f4ef;
      --ink: #24221e;
      --muted: #625e54;
      --rule: #cec9be;
      --wash: #ebe8de;
      --red: #b64032;
      background: var(--paper);
      color: var(--ink);
      font: 14px/1.45 system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    * { box-sizing: border-box; }
    body, h1, figure, p { margin: 0; }
    button, a { color: inherit; }
    button {
      appearance: none;
      font: inherit;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    :focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
    .sheet {
      --gutter: clamp(14px, 3.2vw, 36px);
      width: min(calc(100% - 2 * var(--gutter)), 1060px);
      width: min(calc(100% - 2 * var(--gutter)), clamp(660px, calc(150svh - 523px), 1060px));
      margin-inline: auto;
      padding-bottom: 44px;
    }
    .masthead {
      display: grid;
      grid-template-columns: 1fr minmax(0, auto) 1fr;
      gap: 12px;
      align-items: center;
      min-height: 74px;
      padding-block: 9px;
      border-bottom: 1px solid var(--rule);
    }
    .wordmark { font-weight: 720; letter-spacing: .035em; }
    h1 {
      font: 500 clamp(1.8rem, 3.8vw, 3rem)/1 Georgia, 'Times New Roman', serif;
      letter-spacing: -.04em;
      text-align: center;
      overflow-wrap: anywhere;
    }
    .map {
      justify-self: end;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 44px;
      font-size: .86rem;
      text-decoration: underline;
      text-decoration-color: var(--rule);
      text-underline-offset: 3px;
    }
    .map:hover { text-decoration-color: currentColor; }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      margin-block: 9px;
    }
    .modes {
      display: inline-flex;
      border: 1px solid var(--rule);
      border-radius: 2px;
    }
    .modes button {
      padding-inline: 12px;
      min-height: 34px;
      font-size: .86rem;
      font-weight: 650;
    }
    .modes button + button { border-left: 1px solid var(--rule); }
    .modes button[aria-pressed="true"] { background: var(--ink); color: var(--paper); }
    .modes button[aria-pressed="false"]:hover, .step:hover { background: var(--wash); }
    .pagination { display: flex; align-items: center; }
    .step { min-width: 40px; min-height: 38px; font-size: 1.25rem; }
    .position {
      min-width: 48px;
      color: var(--muted);
      text-align: center;
      font-size: .8rem;
      font-variant-numeric: tabular-nums;
    }
    .plate, .thumb img {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 3 / 2;
      object-fit: contain;
    }
    .plate { touch-action: pan-y pinch-zoom; }
    .caption { margin-top: 9px; }
    .frame-title { font-weight: 690; margin-inline-end: .45em; }
    .frame-caption { color: var(--muted); }
    .credit { margin-top: 2px; color: var(--muted); font-size: .8rem; }
    .strip {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: clamp(5px, 1.05vw, 12px);
      margin-top: 13px;
    }
    .thumb {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 44px;
      padding-bottom: 4px;
      border-bottom: 2px solid transparent;
    }
    .thumb:hover { border-bottom-color: var(--rule); }
    .thumb[aria-current="true"] { border-bottom-color: var(--red); }
    .notes {
      margin-top: 19px;
      padding-top: 10px;
      border-top: 1px solid var(--rule);
      font-size: .9rem;
      overflow-wrap: anywhere;
    }
    .subtitle { color: var(--muted); }
    summary { width: fit-content; padding-block: 7px; cursor: pointer; }
    .drafts { max-width: 68ch; margin-block: 0; padding-inline-start: 1.5em; }
    .drafts li { margin-block: 0 1em; white-space: pre-wrap; }
    @media (max-width: 480px) {
      .masthead { min-height: 62px; gap: 7px; }
      .caption { font-size: .92rem; }
    }
    @media (pointer: coarse) {
      .modes button, .step { min-height: 44px; }
    }
    .stage { position:relative; overflow:hidden; }
    .stage.reveal { cursor:grab; touch-action:none; }
    .stage.reveal:active { cursor:grabbing; }
    .stage.reveal .plate { touch-action:none; }
    .lens { pointer-events:none; position:absolute; inset:0; width:100%; height:100%; }
    .ring { pointer-events:none; position:absolute; width:var(--diameter); aspect-ratio:1; border-radius:50%; border:1.5px solid #fffef2; transform:translate(-50%,-50%); top:var(--y); left:var(--x); }
    .stage:not(.reveal) :is(.lens,.ring) { display:none; }
    .reveal .lens { clip-path:circle(var(--radius) at var(--x) var(--y)); }
    #recenter { font-size:.86rem; padding:6px; text-decoration:underline; text-underline-offset:3px; }
    .pagination button { line-height:1; }
    @media (max-width: 430px) { .modes button { padding-inline:8px; } .step { min-width:31px; } #recenter { font-size:.8rem; } }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="masthead">
      <span class="wordmark">archeo</span>
      <h1>${name}</h1>
      <a class="map" href="${mapUrl}" target="_blank" rel="noopener noreferrer" aria-label="Open map (new tab)">Map <span aria-hidden="true">↗</span></a>
    </header>
    <main>
      <section aria-label="Image gallery">
        <div class="toolbar">
          <div class="modes" role="group" aria-label="Image markings">
            <button type="button" data-mode="unmarked" aria-controls="plate" aria-pressed="false">Guides off</button>
            <button type="button" data-mode="marked" aria-controls="plate" aria-pressed="true">Guides on</button>
          </div>
          <button type="button" id="recenter">Recenter</button>
          <div class="pagination" role="group" aria-label="Frame navigation">
            <button class="step" type="button" id="previous" aria-label="Previous frame" aria-controls="plate"><span aria-hidden="true">←</span></button>
            <span class="position" id="position" aria-hidden="true">01 / 06</span>
            <button class="step" type="button" id="next" aria-label="Next frame" aria-controls="plate"><span aria-hidden="true">→</span></button>
          </div>
        </div>
        <figure>
          <div class="stage" id="stage" tabindex="0" aria-label="Move the terrain window with arrow keys in the first view">
            <img class="plate" id="plate" src="${first.file}" alt="${first.alt}" width="1500" height="1000" draggable="false">
            <img class="lens" id="lens" src="lens.jpg" alt="" draggable="false">
            <div class="ring"></div>
          </div>
          <figcaption class="caption" aria-live="polite" aria-atomic="true">
            <span class="frame-title" id="frame-title">${first.title}</span>
            <span class="frame-caption" id="frame-caption">${first.caption}</span>
          </figcaption>
        </figure>
        <p class="credit">${provider}</p>
        <div class="strip" id="strip" role="group" aria-label="Frame thumbnails">${thumbnails}
        </div>
      </section>
      <div class="notes">
        <p class="subtitle">${note}</p>
        <details>
          <summary>Post drafts</summary>
          <ol class="drafts">${drafts.join('')}</ol>
        </details>
      </div>
    </main>
  </div>
  <script>
    const plate = document.getElementById('plate');
    const frameTitle = document.getElementById('frame-title');
    const frameCaption = document.getElementById('frame-caption');
    const position = document.getElementById('position');
    const strip = document.getElementById('strip');
    const thumbs = Array.from(strip.querySelectorAll('button'));
    const modeButtons = Array.from(document.querySelectorAll('[data-mode]'));
    let active = 0;
    let mode = 'marked';
    let swipe;
    const stage = document.getElementById('stage');
    const lens = document.getElementById('lens');
    const recenter = document.getElementById('recenter');
    const origin = ${JSON.stringify({x:lens.x,y:lens.y,radius:lens.radius})};
    let pan;
    function place(x,y) {
      stage.style.setProperty('--x', Math.max(0, Math.min(1,x))*100+'%');
      stage.style.setProperty('--y', Math.max(0, Math.min(1,y))*100+'%');
    }
    function syncLayer() {
      const first=active===0;
      stage.classList.toggle('reveal',first);
      recenter.hidden=!first;
      if(first) {
        plate.src=thumbs[0].dataset.clean;
        lens.src=mode==='marked'?'lens.jpg':'lens-clean.jpg';
        plate.alt=mode==='marked'?thumbs[0].dataset.alt:'Aerial photograph with a movable window of unmarked relative relief.';
      }
    }
    function moveTo(e) {
      const box=stage.getBoundingClientRect();
      place((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
    }
    stage.style.setProperty('--diameter',origin.radius*200+'%');
    stage.style.setProperty('--radius',origin.radius*100*Math.sqrt(18/13)+'%');
    place(origin.x,origin.y);
    syncLayer();
    recenter.onclick=()=>place(origin.x,origin.y);
    stage.onpointerdown=e=>{
      if(active!==0||!e.isPrimary||e.button!==0)return;
      pan=e.pointerId;
      stage.setPointerCapture(pan);
      moveTo(e);
    };
    stage.onpointermove=e=>{if(active===0&&pan===e.pointerId)moveTo(e)};
    stage.onlostpointercapture=()=>{pan=undefined};
    stage.onkeydown=e=>{
      if(active!==0||!e.key.startsWith('Arrow'))return;
      const v=stage.style;
      const x=parseFloat(v.getPropertyValue('--x'))/100;
      const y=parseFloat(v.getPropertyValue('--y'))/100;
      place(x+Number(e.key==='ArrowRight')*.04-Number(e.key==='ArrowLeft')*.04,
        y+Number(e.key==='ArrowDown')*.06-Number(e.key==='ArrowUp')*.06);
      e.preventDefault();
    };


    function imageSource(frame) {
      return mode === 'marked' ? frame.file : frame.clean;
    }

    function showFrame(index) {
      thumbs[active].removeAttribute('aria-current');
      active = (index + thumbs.length) % thumbs.length;
      const current = thumbs[active];
      const frame = current.dataset;
      current.setAttribute('aria-current', 'true');
      if(active!==0)plate.src = imageSource(frame);
      plate.alt = mode === 'marked' ? frame.alt : frame.title + ' — unmarked view';
      syncLayer();
      stage.tabIndex=active===0?0:-1;
      frameTitle.textContent = frame.title;
      frameCaption.textContent = frame.caption;
      position.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(thumbs.length).padStart(2, '0');
    }

    for (const button of modeButtons) {
      button.addEventListener('click', () => {
        if (mode === button.dataset.mode) return;
        mode = button.dataset.mode;
        for (const candidate of modeButtons) candidate.setAttribute('aria-pressed', String(candidate === button));
        showFrame(active);
        for (const thumb of thumbs) thumb.firstElementChild.src = imageSource(thumb.dataset);
      });
    }
    thumbs.forEach((thumb, index) => thumb.addEventListener('click', () => showFrame(index)));
    document.getElementById('previous').addEventListener('click', () => showFrame(active - 1));
    document.getElementById('next').addEventListener('click', () => showFrame(active + 1));
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      const inStrip = strip.contains(document.activeElement);
      showFrame(active + step);
      if (inStrip) thumbs[active].focus();
    });
    plate.addEventListener('pointerdown', (event) => {
      if (active!==0 && event.pointerType === 'touch' && event.isPrimary) {
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }
    });
    plate.addEventListener('pointercancel', (event) => {
      if (swipe && swipe.id === event.pointerId) swipe = undefined;
    });
    plate.addEventListener('pointerup', (event) => {
      if (!swipe || swipe.id !== event.pointerId) return;
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      swipe = undefined;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
        showFrame(active + (dx < 0 ? 1 : -1));
      }
    });
  </script>
</body>
</html>
`
}

module.exports = { album }
