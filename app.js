(() => {
  "use strict";
  const archive = window.ARCHIVE;
  const tracks = archive.tracks;
  const lookup = new Map(tracks.map(track => [track.id, track]));
  const references = new Map(tracks.flatMap(track => track.references.map(ref => [ref.id, { track, ref }])));
  const confidenceNames = { direct: "direct reference", strong: "highly likely", open: "open lead", theme: "thematic reading" };
  const kindNames = { film: "FILM", television: "TELEVISION / ANIMATION", documentary: "DOCUMENTARY", literature: "LITERATURE", music: "MUSIC", games: "GAMES", ideas: "IDEAS / SYMBOLS" };
  const storageKey = "sewerperson.house-of-references.v1";
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const normalize = value => String(value).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[_’'-]+/g, " ").replace(/\s+/g, " ").trim();
  const rank = { direct: 0, strong: 1, open: 2, theme: 3 };
  const bestConfidence = track => track.references.reduce((best, ref) => rank[ref.confidence] < rank[best] ? ref.confidence : best, "theme");
  const searchText = track => normalize([track.title, track.room, track.teaser, track.summary, ...track.motifs, ...track.references.flatMap(ref => [ref.title, ref.kind, ref.mechanism, ref.evidence, ref.meaning]), ...track.themes.flatMap(theme => [theme.title, theme.text])].join(" "));
  const matches = (track, query = "", filter = "all") => {
    const textMatch = normalize(query).split(" ").filter(Boolean).every(word => searchText(track).includes(word));
    const filmKinds = ["film", "television", "documentary"];
    const filterMatch = filter === "all"
      || filter === "cinema" && track.references.some(ref => filmKinds.includes(ref.kind))
      || filter === "other" && track.references.some(ref => !filmKinds.includes(ref.kind))
      || filter === "direct" && track.references.some(ref => ref.confidence === "direct")
      || filter === "open" && (track.references.some(ref => ref.confidence === "open") || !track.references.length);
    return textMatch && filterMatch;
  };
  const state = { query: "", filter: "all", view: "grid", current: null, lastFocus: null, route: null };
  let saved = { pins: [], visited: [], note: "", snow: false };
  let storageAvailable = true;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (stored && typeof stored === "object") {
      saved = {
        pins: Array.isArray(stored.pins) ? [...new Set(stored.pins)].filter(id => references.has(id)) : [],
        visited: Array.isArray(stored.visited) ? [...new Set(stored.visited)].filter(id => lookup.has(id)) : [],
        note: typeof stored.note === "string" ? stored.note.slice(0, 20000) : "",
        snow: typeof stored.snow === "boolean" ? stored.snow : false
      };
    }
  } catch { storageAvailable = false; }
  const persist = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
    catch { storageAvailable = false; }
  };
  let toastTimer;
  const toast = message => {
    const element = document.querySelector("#toast");
    element.textContent = message;
    element.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove("visible"), 3000);
  };
  const sourceLinks = ids => [...new Set(ids)].map(id => {
    const source = archive.sources[id];
    return source ? '<a href="' + escape(source.url) + '" target="_blank" rel="noopener noreferrer">' + escape(source.title) + ' ↗</a>' : "";
  }).join("");
  const badge = confidence => '<span class="evidence-badge ' + confidence + '">' + confidenceNames[confidence] + "</span>";
  const number = n => String(n).padStart(2, "0");

  // Small, original pixel drawings for the fourteen rooms.
  const pixelSprites = {
    "moss": [
      "     ss     ",
      "    ssss    ",
      "   ssbbss   ",
      "  ssbbbbss  ",
      " ssbbbbbbss ",
      "  sggybygs  ",
      "  sbbbybbs  ",
      "  sgbbybbs  ",
      "  sbbqqbgs  ",
      "  sgbqqbbs  ",
      "  ssssssss  ",
      "   gggggg   "
    ],
    "doll": [
      "    rrrr    ",
      "   ryyyyrr  ",
      "   yyyyyy   ",
      "   yqyyqy   ",
      "    yyyy    ",
      "    vvvv    ",
      "  yyvvvvyy  ",
      "   vvvvvv   ",
      "  vvvvvvvv  ",
      "     yy     ",
      "    y  y    ",
      "    qq qq   "
    ],
    "axe": [
      "       ssss ",
      "      swwsss",
      "      swwsss",
      "     qswwsss",
      "    qq ssss ",
      "    q       ",
      "   qq       ",
      "   q        ",
      "  qq        ",
      "  q         ",
      " qq         ",
      " q          "
    ],
    "fire": [
      "      f     ",
      "     ff     ",
      "    fff  f  ",
      "   ffyf ff  ",
      "   fyyffff  ",
      "  ffyyyyff  ",
      "  fyyfyyfff ",
      " ffyyyyyyff ",
      " fffyyyyyff ",
      "  fffyyyff  ",
      "   ffffff   ",
      "  ssssssss  "
    ],
    "wings": [
      "      y     ",
      "w    yyy   w",
      "ww    y   ww",
      "www  vvv www",
      "wwww vvvwwww",
      " wwwvvvvwww ",
      "  wwvvvvww  ",
      "   wvvvvw   ",
      "    vvvv    ",
      "    vvvv    ",
      "     vv     ",
      "     yy     "
    ],
    "well": [
      "     ss     ",
      "   ssssss   ",
      " ssssssssss ",
      "  q      q  ",
      "  q  s   q  ",
      "  q  s   q  ",
      "  q bbb  q  ",
      "  q bbb  q  ",
      " ssssssssss ",
      " sbbssbbssb ",
      " sbssbbsbbs ",
      "  ssssssss  "
    ],
    "robot": [
      "     ss     ",
      "   ssssssss ",
      "   swssssws ",
      "   syqssqys ",
      "   ssssssss ",
      "    sqqs    ",
      "  ssssssss  ",
      " ssssyyssss ",
      "  sssyysss  ",
      "  ssssssss  ",
      "   ss  ss   ",
      "  sss  sss  "
    ],
    "studio": [
      "    ssss    ",
      "   swwwws   ",
      "   swssws   ",
      "   swssws   ",
      "   swwwws   ",
      "  s ssss s  ",
      "  ss    ss  ",
      "   ssssss   ",
      "     ss     ",
      "     ss     ",
      "   ssssss   ",
      "  ssssssss  "
    ],
    "shelves": [
      " ssssssssss ",
      " sbbsbbsbbs ",
      " sbyssbyssb ",
      " sbbssbbssb ",
      " ssssssssss ",
      " sbbsbbsbbs ",
      " svvssbbssy ",
      " sbbsbyyssy ",
      " ssssssssss ",
      " sbvvsbyssb ",
      " sbbssbyssb ",
      " ssssssssss "
    ],
    "seams": [
      "    ssss    ",
      "  ssbbssbb  ",
      "  sbbbssbbs ",
      " sbbybssybbs",
      " sbbbssbbbbs",
      "  sbbssbbbs ",
      "  sbbssbbbs ",
      "   sbssbbs  ",
      "   sssssss  ",
      "     ss     ",
      "    ssss    ",
      "  ssssssss  "
    ],
    "door": [
      "  ssssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swsssyss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      "  swssssss  ",
      " ssssssssss "
    ],
    "film": [
      "    ssss    ",
      "  ssbbbbss  ",
      " sbbyybbbbs ",
      " sbbqqbbqbs ",
      "sbbqqqbbqqbs",
      "sbbbbbqbbbbs",
      "sbyybbqbbbbs",
      "sbyybbqqqbbs",
      " sbbqqqbbbs ",
      " sbbyybbbbs ",
      "  ssbbbbss  ",
      "    ssssssss"
    ],
    "snake": [
      "    gggg    ",
      "  gggggggg  ",
      " gg      gg ",
      "gg   ss   gg",
      "gg  sbbsyygg",
      "gg  sbbsygg ",
      "gg  sbbsgg  ",
      " gg sbbsg   ",
      "  gggbbygg  ",
      "    gggggg  ",
      "      gg    ",
      "            "
    ],
    "shadow": [
      "    qqqq    ",
      "   qqqqqq   ",
      "  qqqqqqqq  ",
      "  qqyqqyqq  ",
      "  qqqqqqqq  ",
      "   qqqqqq   ",
      "  qqqqqqqq  ",
      " qqqqqqqqqq ",
      " qqqqqqqqqq ",
      "qqqqqqqqqqqq",
      "qqqqqqqqqqqq",
      "qqq qqqq qqq"
    ]
  };
  const pixelPalette = {"s":"#626e7a","b":"#c7ced0","q":"#303b4e","g":"#718c59","y":"#e2cf75","v":"#9a8aa9","r":"#ad7374","f":"#d69b69","w":"#f6f6ec"};

  function artwork(type) {
    const pixels = (pixelSprites[type] || pixelSprites.moss).flatMap((row, y) =>
      [...row].flatMap((char, x) => pixelPalette[char]
        ? ['<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="1" height="1" fill="' + pixelPalette[char] + '"/>']
        : [])
    ).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' + pixels + '</svg>';
  }
  function updateCounters() {
    document.querySelector("#pin-count").textContent = number(saved.pins.length);
    document.querySelector("#visited-count").textContent = number(saved.visited.length);
  }
  function renderTracks() {
    const visible = tracks.filter(track => matches(track, state.query, state.filter));
    const grid = document.querySelector("#track-grid");
    grid.classList.toggle("house-mode", state.view === "house");
    document.querySelector("#house-note").hidden = state.view !== "house";
    const shortNames = { direct: "★ direct", strong: "◇ likely", open: "? open", theme: "· themes" };
    grid.innerHTML = visible.map(track => {
      const visited = saved.visited.includes(track.id);
      const confidence = bestConfidence(track);
      return '<article class="track-card" data-track="' + track.id + '"><span class="file-number">' + number(track.number) + '.</span><div class="track-cover">' + artwork(track.art) + (visited ? '<span class="file-visited" aria-label="Explored">✓</span>' : "") + '</div><div class="track-card-copy"><h3><button class="track-open" data-open="' + track.id + '" aria-label="Open file ' + number(track.number) + ': ' + escape(track.title) + '">' + escape(track.title) + '</button></h3><p class="clue-line">' + escape(track.teaser) + '</p></div><div class="card-bottom"><abbr class="card-confidence ' + confidence + '" title="' + confidenceNames[confidence] + '">' + shortNames[confidence] + '</abbr><span class="duration">' + track.duration + '</span></div></article>';
    }).join("");
    document.querySelector("#empty-state").hidden = visible.length > 0;
    document.querySelector("#result-count").textContent = visible.length + (visible.length === 1 ? " file" : " files");
    updateCounters();
  }
  function renderThreads() {
    document.querySelector("#thread-grid").innerHTML = archive.threads.map(thread => '<details class="thread-card" data-thread="' + thread.id + '"><summary>' + escape(thread.title) + '</summary><p>' + escape(thread.description) + '</p><div class="thread-tracks">' + thread.tracks.map(id => '<button data-open="' + id + '" data-route="' + thread.id + '">' + number(lookup.get(id).number) + ' ' + escape(lookup.get(id).title) + '</button>').join("") + '</div></details>').join("");
  }
  function renderReference(ref) {
    return '<article class="reference-card" id="clue-' + ref.id + '"><div class="reference-head"><div><span class="reference-type">' + kindNames[ref.kind] + ' / ' + escape(ref.year) + '</span><h3>' + escape(ref.title) + '</h3></div><button class="pin-button' + (saved.pins.includes(ref.id) ? " pinned" : "") + '" data-pin="' + ref.id + '" aria-pressed="' + saved.pins.includes(ref.id) + '">' + (saved.pins.includes(ref.id) ? "✓ pinned" : "+ pin clue") + '</button></div><div class="ref-body">' + badge(ref.confidence) + '<p class="reference-mechanism">' + escape(ref.mechanism) + '</p>' + (ref.anchor ? '<blockquote class="clue-anchor">“' + escape(ref.anchor) + '”</blockquote>' : "") + '<p>' + escape(ref.evidence) + '</p><p class="reason"><b>Why follow it:</b> ' + escape(ref.meaning) + '</p><p class="limit"><b>Evidence limit:</b> ' + escape(ref.limit) + '</p><div class="source-links">' + sourceLinks(ref.sources) + '</div></div></article>';
  }
  const dossier = document.querySelector("#dossier");
  const cabinet = document.querySelector("#cabinet");
  function rememberFocus() {
    if (!dossier.open && !cabinet.open) state.lastFocus = document.activeElement;
  }
  function restoreFocus() {
    const previous = state.lastFocus;
    const replacement = [...document.querySelectorAll("#track-grid [data-open]")].find(
      button => button.dataset.open === previous?.dataset.open
    );
    const target = previous?.isConnected && previous !== document.body
      ? previous
      : replacement || document.querySelector("#archive-search");
    target.focus({ preventScroll: true });
  }
  function navigateHash(id) {
    const hash = "#track/" + id;
    try { history.replaceState(null, "", hash); } catch { /* file preview may restrict history */ }
  }
  function openTrack(id, route = null, updateHash = true) {
    const track = lookup.get(id);
    if (!track) return;
    rememberFocus();
    state.current = id;
    state.route = route;
    if (cabinet.open) cabinet.close();
    if (!saved.visited.includes(id)) {
      saved.visited.push(id);
      persist();
      renderTracks();
    }
    const journey = route ? archive.threads.find(thread => thread.id === route) : null;
    const order = journey ? journey.tracks : tracks.map(item => item.id);
    const index = order.indexOf(id);
    const previous = order[index - 1];
    const next = order[index + 1];
    document.querySelector("#dossier-content").innerHTML =
      '<div class="dialog-chrome"><span>you_go_ill_wait / FILE_' + number(track.number) + '.TXT</span><span>' + (journey ? "THREAD: " + escape(journey.title.toUpperCase()) : track.number + " OF 14") + '</span><button class="close-dialog" data-close="dossier" aria-label="Close track file">×</button></div><div class="dossier-layout"><aside class="dossier-aside"><div class="dossier-art">' + artwork(track.art) + '</div><div class="dossier-heading"><p class="eyebrow">' + escape(track.room.toUpperCase()) + '</p><h2 id="dossier-title">' + escape(track.title) + '</h2><div class="track-metadata"><span>' + number(track.number) + ' / ' + track.duration + '</span><span>PROD. ' + escape(track.producer.toUpperCase()) + '</span></div><div class="motif-tags">' + track.motifs.map(motif => '<span>' + escape(motif) + '</span>').join("") + '</div></div><div class="dossier-actions"><button class="listen-button" data-listen="' + id + '">▷ listen while you explore</button><a class="listen-link" href="' + escape(archive.sources[track.sources[0]].url) + '" target="_blank" rel="noopener noreferrer">open the artist’s upload ↗</a><button class="share-button" data-share="' + id + '">copy this room’s link ↗</button></div></aside><div class="dossier-main"><p class="spoiler-label">OPEN FILE / FILM & STORY SPOILERS BELOW</p><p class="dossier-summary">' + escape(track.summary) + '</p><div id="sample-player"></div><h3 class="case-label">' + (track.references.length ? "FOLLOW THE CLUES / " + number(track.references.length) : "THEMATIC FILE / NO SPECIFIC SOURCE ESTABLISHED") + '</h3>' + track.references.map(renderReference).join("") + '<h3 class="case-label">WHAT THE ROOM HOLDS / CRITICAL READINGS</h3>' + track.themes.map(theme => '<div class="theme-block"><h3>' + escape(theme.title) + '</h3><p>' + escape(theme.text) + '</p></div>').join("") + '<div class="source-links">' + sourceLinks(track.sources) + '</div>' + (track.sampleNote ? '<div class="theme-block"><h3>Unresolved / transcription notes</h3><p>' + escape(track.sampleNote) + '</p></div>' : "") + '<div class="dossier-neighbors"><button data-next="' + (previous || "") + '"' + (previous ? "" : " disabled") + '>← ' + (previous ? escape(lookup.get(previous).title) : "first room") + '</button><button data-next="' + (next || "") + '"' + (next ? "" : " disabled") + '>' + (next ? escape(lookup.get(next).title) : "last room") + ' →</button></div></div></div>';
    if (!dossier.open) dossier.showModal();
    dossier.scrollTop = 0;
    document.body.classList.add("modal-open");
    dossier.querySelector(".close-dialog").focus({ preventScroll: true });
    if (updateHash) navigateHash(id);
    updateCounters();
  }
  function openCabinet(kind) {
    rememberFocus();
    if (dossier.open) dossier.close();
    let body = "";
    if (kind === "notebook") {
      body = '<h2 id="cabinet-title">Things you brought back.</h2><p class="cabinet-intro">Pin a reference inside any song file. Your clues and notes stay in this browser.</p><div class="notebook-items">' + (saved.pins.length ? saved.pins.map(id => {
        const { track, ref } = references.get(id);
        return '<div class="notebook-item"><button data-open="' + track.id + '"><small>' + number(track.number) + ' / ' + escape(track.title) + ' / ' + confidenceNames[ref.confidence] + '</small><b>' + escape(ref.title) + '</b></button><button class="unpin" data-unpin="' + id + '" aria-label="Unpin ' + escape(ref.title) + '">remove</button></div>';
      }).join("") : '<p class="empty-notebook">Nothing pinned yet. Open a track and choose “pin clue” to keep a reference here.</p>') + '</div><label class="notebook-label" for="personal-note">YOUR MARGIN NOTES</label><textarea id="personal-note" maxlength="20000" placeholder="a connection, a memory, a film to watch…">' + escape(saved.note) + '</textarea><div class="notebook-actions"><button class="cabinet-action" id="export-notebook">↓ save notebook as text</button><span class="storage-note">' + (storageAvailable ? "Saved automatically on this device. No account, no uploads." : "Browser storage is unavailable. These notes last for this visit; export them to keep a copy.") + '</span></div>';
    } else if (kind === "sources") {
      const groups = [
        ["artist", "01 / FROM THE ARTIST"],
        ["primary", "02 / ORIGINAL WORKS & OFFICIAL CONTEXT"],
        ["scholar", "03 / CRITICISM & SCHOLARSHIP"],
        ["publisher", "04 / RELEASE METADATA"],
        ["transcript", "05 / TRANSCRIPTION CROSS-CHECKS"],
        ["listener", "06 / LISTENER LEADS"]
      ];
      body = '<h2 id="cabinet-title">The source cabinet.</h2><p class="cabinet-intro">' + Object.keys(archive.sources).length + ' sources, checked ' + archive.researchDate + '. The artist’s lyrics establish what is written; original works and transcripts establish a reference match. Intent remains a separate question. Sample identifications were checked through transcriptions; the recordings were not independently auditioned.</p>' + groups.map(([type, label]) => '<h3 class="source-group-label">' + label + '</h3>' + Object.entries(archive.sources).filter(([,source]) => source.type === type).map(([id,source]) => '<div class="source-item" id="source-' + id + '"><a href="' + escape(source.url) + '" target="_blank" rel="noopener noreferrer">' + escape(source.title) + ' ↗</a><p>' + escape(source.note) + '</p><small>' + escape(new URL(source.url).hostname.toUpperCase()) + '</small></div>').join("")).join("");
    } else {
      body = '<div class="secret-message"><span aria-hidden="true">✦</span><h2 id="cabinet-title">You looked beneath the doormat.</h2><p>Someone left a light on.<br>Maybe it was for you.</p><small>An original little note from this fan-made house.<br>All fourteen rooms are always open.</small><button class="cabinet-action" data-close="cabinet">back to the night ↗</button></div>';
    }
    document.querySelector("#cabinet-content").innerHTML = '<div class="dialog-chrome"><span>you_go_ill_wait / ' + kind.toUpperCase() + '.TXT</span><button class="close-dialog" data-close="cabinet" aria-label="Close ' + kind + '">×</button></div><div class="cabinet-body">' + body + '</div>';
    if (!cabinet.open) cabinet.showModal();
    cabinet.scrollTop = 0;
    document.body.classList.add("modal-open");
    cabinet.querySelector(".close-dialog").focus({ preventScroll: true });
    cabinet.dataset.kind = kind;
  }
  function togglePin(id) {
    if (!references.has(id)) return;
    const pinned = saved.pins.includes(id);
    saved.pins = pinned ? saved.pins.filter(item => item !== id) : [...saved.pins, id];
    persist();
    updateCounters();
    document.querySelectorAll("[data-pin]").forEach(button => {
      if (button.dataset.pin === id) {
        button.classList.toggle("pinned", !pinned);
        button.setAttribute("aria-pressed", String(!pinned));
        button.textContent = pinned ? "+ pin clue" : "✓ pinned";
      }
    });
    toast(pinned ? "Clue returned to its file." : "Clue tucked into your notebook.");
  }
  function exportNotebook() {
    const lines = ["THE HOUSE OF REFERENCES", "you go, ill wait — sewerperson", "Research checked " + archive.researchDate, "", "PINNED CLUES", ""];
    saved.pins.forEach(id => {
      const { track, ref } = references.get(id);
      lines.push(number(track.number) + ". " + track.title + " → " + ref.title, "Evidence: " + confidenceNames[ref.confidence], ref.evidence, "Limit: " + ref.limit, ...ref.sources.map(source => archive.sources[source].title + ": " + archive.sources[source].url), "");
    });
    lines.push("MARGIN NOTES", "", saved.note || "(No notes yet.)");
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "you-go-ill-wait-notebook.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Your notebook is ready to keep.");
  }
  function renderWeatherControl() {
    const button = document.querySelector("#weather-toggle");
    const active = saved.snow && !motionPreference.matches;
    button.setAttribute("aria-pressed", String(active));
    button.innerHTML = '<span aria-hidden="true">✳</span> snow: ' + (active ? "on" : "off");
    canvas.hidden = !active;
    if (active && !document.hidden) {
      if (snowFrame === null) {
        lastFrame = performance.now();
        snowFrame = requestAnimationFrame(snow);
      }
    } else if (snowFrame !== null) {
      cancelAnimationFrame(snowFrame);
      snowFrame = null;
    }
  }
  document.addEventListener("click", event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
      const target = document.getElementById(anchor.getAttribute("href").slice(1));
      if (target && target.tagName === "DETAILS") target.open = true;
    }
    const button = event.target.closest("button, [data-open]");
    if (!button) return;
    if (button.dataset.open) return openTrack(button.dataset.open, button.dataset.route || null);
    if (button.dataset.close) return document.getElementById(button.dataset.close).close();
    if (button.dataset.next) return openTrack(button.dataset.next, state.route);
    if (button.dataset.pin) return togglePin(button.dataset.pin);
    if (button.dataset.unpin) {
      togglePin(button.dataset.unpin);
      return openCabinet("notebook");
    }
    if (button.dataset.listen) {
      const track = lookup.get(button.dataset.listen);
      const url = archive.sources[track.sources[0]].url.replace("https://m.soundcloud.com/", "https://soundcloud.com/");
      const holder = document.querySelector("#sample-player");
      holder.innerHTML = '<div class="sample-player"><iframe title="SoundCloud player: ' + escape(track.title) + '" allow="autoplay" loading="lazy" src="https://w.soundcloud.com/player/?url=' + encodeURIComponent(url) + '&color=%23586c43&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false"></iframe><p class="player-note">Official SoundCloud embed. Press play to start; the provider may require sign-in.</p></div>';
      button.disabled = true;
      button.textContent = "player opened ↓";
      holder.scrollIntoView({ block: "nearest", behavior: motionPreference.matches ? "auto" : "smooth" });
      return;
    }
    if (button.dataset.share) {
      const url = location.href.split("#")[0] + "#track/" + button.dataset.share;
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(() => toast("Room link copied.")).catch(() => toast("This room’s address is in your browser’s address bar."));
      else toast("This room’s address is in your browser’s address bar.");
      return;
    }
    if (button.dataset.filter) {
      state.filter = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(item => {
        const active = item.dataset.filter === state.filter;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderTracks();
      return;
    }
    switch (button.id) {
      case "grid-view":
      case "house-view":
        state.view = button.id === "grid-view" ? "grid" : "house";
        document.querySelectorAll(".view-controls button").forEach(item => {
          const active = item.id === button.id;
          item.classList.toggle("active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        renderTracks();
        break;
      case "notebook-open": openCabinet("notebook"); break;
      case "sources-open": openCabinet("sources"); break;
      case "secret-door": openCabinet("secret"); break;
      case "export-notebook": exportNotebook(); break;
      case "weather-toggle":
        saved.snow = !saved.snow;
        persist();
        renderWeatherControl();
        break;
      case "wander": {
        const unvisited = tracks.filter(track => !saved.visited.includes(track.id));
        const pool = unvisited.length ? unvisited : tracks;
        openTrack(pool[Math.floor(Math.random() * pool.length)].id);
        break;
      }
      case "reset-search":
        state.query = "";
        state.filter = "all";
        document.querySelector("#archive-search").value = "";
        document.querySelector('[data-filter="all"]').click();
        break;
    }
  });
  document.querySelector("#archive-search").addEventListener("input", event => {
    state.query = event.target.value;
    renderTracks();
  });
  document.addEventListener("input", event => {
    if (event.target.id === "personal-note") {
      saved.note = event.target.value;
      persist();
    }
  });
  [dossier, cabinet].forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (dossier.open || cabinet.open) return;
      document.body.classList.remove("modal-open");
      if (dialog === dossier && location.hash === "#track/" + state.current) {
        try { history.replaceState(null, "", "#archive"); } catch { /* file preview */ }
      }
      restoreFocus();
    });
  });
  document.addEventListener("keydown", event => {
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    if (event.key === "/" && !typing && !dossier.open && !cabinet.open) {
      event.preventDefault();
      document.querySelector("#archive-search").focus();
      document.querySelector("#archive").scrollIntoView({ block: "start", behavior: motionPreference.matches ? "auto" : "smooth" });
    }
    if (!typing && dossier.open && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
      const journey = state.route ? archive.threads.find(thread => thread.id === state.route).tracks : tracks.map(track => track.id);
      const next = journey[journey.indexOf(state.current) + (event.key === "ArrowRight" ? 1 : -1)];
      if (next) { event.preventDefault(); openTrack(next, state.route); }
    }
  });
  function syncHash() {
    let id = null;
    if (location.hash.startsWith("#track/")) {
      try { id = decodeURIComponent(location.hash.slice(7)); }
      catch { /* A malformed fragment should leave the archive usable. */ }
    }
    if (lookup.has(id)) openTrack(id, null, false);
    else if (dossier.open) dossier.close();
  }
  window.addEventListener("hashchange", syncHash);
  motionPreference.addEventListener("change", renderWeatherControl);

  const canvas = document.querySelector("#weather");
  const context = canvas.getContext("2d");
  let snowflakes = [];
  let width = innerWidth;
  let height = innerHeight;
  function sizeWeather() {
    width = innerWidth;
    height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    snowflakes = Array.from({ length: Math.min(70, Math.round(width / 22)) }, () => ({ x: Math.random() * width, y: Math.random() * height, r: Math.random() * 1.2 + .3, speed: Math.random() * .2 + .1, phase: Math.random() * 6.28 }));
  }
  let lastFrame = 0;
  let snowFrame = null;
  function snow(time) {
    snowFrame = null;
    if (!saved.snow || motionPreference.matches || document.hidden) return;
    if (time - lastFrame > 45) {
      const delta = Math.min(time - lastFrame, 100);
      lastFrame = time;
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#d6e2c8";
      snowflakes.forEach(flake => {
        flake.y = (flake.y + flake.speed * delta) % height;
        flake.x = (flake.x + Math.sin(time / 3000 + flake.phase) * .35 + width) % width;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        context.fill();
      });
    }
    snowFrame = requestAnimationFrame(snow);
  }
  renderTracks();
  renderThreads();
  renderWeatherControl();
  sizeWeather();
  window.addEventListener("resize", sizeWeather);
  document.addEventListener("visibilitychange", renderWeatherControl);
  syncHash();
})();

