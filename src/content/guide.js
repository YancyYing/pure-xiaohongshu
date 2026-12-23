(function initializePureXHSGuide(global) {
  "use strict";

  // All controls live in the extension popup. The tab is a passive display
  // for a live, reversible preview or a bundled example. No synthetic clicks.
  const Settings = global.PureXHSSettings;
  const doc = global.document;
  if (!Settings || !doc || !global.chrome?.runtime?.onConnect) return;

  const css = `
    :host { all: initial; color-scheme: light; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .screen, .coach {
      position: fixed; z-index: 2147483646; color: #27282b; background: white;
      font: 15px/1.5 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
      text-align: left; letter-spacing: normal; direction: ltr; overflow-wrap: anywhere;
    }
    .screen { inset: 0; overflow: hidden; overscroll-behavior: contain; }
    .stage { display: grid; align-items: start; justify-items: center; container-type: size; height: 100%; overflow: hidden; }
    .sample {
      display: grid; width: min(100%, 1050px); padding: clamp(12px, 4cqh, 30px) clamp(10px, 3cqw, 28px);
      grid-template-columns: clamp(126px, 21cqw, 176px) minmax(0, 1fr); gap: clamp(16px, 3cqw, 32px);
    }
    .brand { height: 46px; display: flex; align-items: center; gap: 9px; margin-left: 10px; }
    .brand b { color: #fff; background: #ff2442; border-radius: 25px; font-weight: 800; padding: 4px 10px; white-space: nowrap; }
    .brand span { color: #83858c; font-size: 12px; }
    .side-bar ul { list-style: none; padding: 0; margin: 22px 0 0; }
    .side-bar a {
      display: flex; align-items: center; gap: 11px; padding: 0 12px; height: clamp(36px, 7.4cqh, 49px);
      font-weight: 580; color: inherit; white-space: nowrap; text-decoration: none; border-radius: 32px;
    }
    .side-bar li:first-child { background: #f5f5f6; border-radius: 32px; }
    .icon { width: 22px; height: 22px; flex: none; }
    .side-bar em { font: 600 11px/17px system-ui; background: #ff2442; color: #fff; border-radius: 12px; padding: 0 5px; }
    .reds-avatar { width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 61% 33%,#ffe3a2 19%,transparent 21%),linear-gradient(154deg,#738eae 54%,#2a555a 55%); }
    .search-area { position: relative; max-width: 530px; margin: auto; z-index: 1; }
    .input-box { display: flex; align-items: center; gap: 12px; padding: 0 18px; height: 46px; background: #f4f4f5; border-radius: 28px; }
    #search-input { flex: 1; width: 0; min-width: 0; border: 0; font: inherit; background: transparent; padding: 0; }
    #search-input::placeholder { color: #84868e; opacity: 1; }
    .wendian-btn { font-size: 13px; font-weight: 600; color: #7650b4; }
    .ai-dropdown-panel {
      display: grid; gap: 19px; position: absolute; inset: calc(100% + 8px) 0 auto; background: white; padding: 17px 20px 19px;
      box-shadow: 0 10px 36px #1017261f, 0 2px 6px #1017260a; border: 1px solid #ededee; border-radius: 18px;
    }
    .ai-dropdown-panel strong { display: block; font-size: 14px; font-weight: 650; margin-bottom: 10px; }
    .chips { display: flex; gap: 7px; flex-wrap: wrap; }
    .chips span { background: #f5f5f6; color: #55565b; font-size: 13px; padding: 5px 11px; border-radius: 18px; }
    .trends { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px; font-size: 14px; }
    .trends i { margin-right: 9px; font-style: normal; font-weight: 650; color: #df4141; }
    .trends span:nth-child(n+3) i { color: #b17832; }
    .channel { margin: 22px 0 18px; color: #63646a; overflow: hidden; white-space: nowrap; }
    .channel b { display: inline-block; padding: 7px 14px; background: #f5f5f6; border-radius: 30px; color: #222; margin-right: 18px; }
    .feeds-container { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 12px; }
    .note-item { min-width: 0; }
    .art { display: block; width: 100%; aspect-ratio: 4/5; border-radius: 14px; }
    .note-item:nth-child(even) .art { aspect-ratio: 4/4; }
    .note-item b, .note-item small { display: block; margin: 8px 4px 0; font-size: 14px; font-weight: 600; }
    .note-item small { color: #777981; margin-top: 4px; font-weight: 400; font-size: 12px; }
    .coach {
      z-index: 2147483647; pointer-events: none; padding: 15px 18px 17px; border-radius: 18px;
      background: #25262c; color: white; box-shadow: 0 8px 26px #15182722, 0 2px 6px #12151d14;
    }
    .coach::after {
      content: ""; position: absolute; width: 16px; height: 16px; right: 7px; top: var(--tip, 50%);
      border-radius: 3px; box-shadow: 9px -9px #25262c; transform: translateY(-50%) rotate(45deg);
    }
    .coach.flip::after { right: auto; left: 7px; box-shadow: -9px 9px #25262c; }
    .coach.below::after { display: none; }
    .coach .kicker { display: flex; gap: 8px; align-items: center; font-weight: 650; font-size: 12px; color: #ffa6b5; }
    .coach .kicker i { width: 8px; height: 8px; border-radius: 50%; background: #ff4763; }
    .coach strong { display: block; margin: 6px 0 4px; font-size: 17px; line-height: 1.4; }
    .coach p { margin: 0; font-size: 13px; line-height: 1.55; color: #e0e1e7; text-wrap: pretty; }
    @container (max-width: 670px) {
      .sample { font-size: 14px; }
      .side-bar a { padding: 0 9px; gap: 8px; }
      .brand { margin-left: 6px; }
      .feeds-container { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .chips span:nth-child(n+4) { display: none; }
      .trends { font-size: 13px; gap: 10px 4px; }
      .ai-dropdown-panel { padding: 14px; }
    }
    @container (max-width: 495px) {
      .sample { grid-template-columns: 102px minmax(0, 1fr); font-size: 13px; gap: 10px; }
      .brand { margin-left: 0; }
      .brand b { padding: 4px 7px; }
      .brand span { font-size: 11px; }
      .side-bar a { gap: 5px; padding: 0 6px; }
      .side-bar em { display: none; }
      .input-box { gap: 6px; padding: 0 10px; }
      .icon { width: 18px; height: 18px; }
      .trends { grid-template-columns: 1fr; }
      .trends span:nth-child(n+3), .chips span:nth-child(n+3) { display: none; }
      .chips span { padding: 3px 8px; }
    }
    @container (max-width: 350px) {
      .sample { grid-template-columns: 42px minmax(0, 1fr); }
      .side-bar a { justify-content: center; }
      .brand b, .side-bar a span:not(.reds-avatar) { display: none; }
      .brand { justify-content: center; }
      .side-bar .user a span:last-child { display: block; }
      .user .reds-avatar { position: absolute; transform: translateY(-13px); width: 13px; height: 13px; }
      .user .link-wrapper { padding-top: 12px; }
    }
    @container (max-height: 442px) {
      .sample { padding-block: 9px; }
      .brand, .input-box { height: 36px; }
      .side-bar ul { margin-top: 8px; }
      .side-bar a { height: clamp(22px, 10cqh, 34px); font-size: 13px; }
      .icon, .reds-avatar { width: 17px; height: 17px; }
      .channel { margin: 8px 0; font-size: 12px; }
      .art { max-height: 48cqh; }
      .ai-dropdown-panel { padding: 10px 13px; gap: 10px; }
      .ai-dropdown-panel strong { font-size: 13px; margin-bottom: 6px; }
      .trends { gap: 5px; }
    }
    @media (max-height: 440px) {
      .coach.below { padding: 10px 14px; }
      .coach.below strong { font-size: 15px; margin: 2px 0; }
    }
    .screen.live { background: transparent; }
    .screen.live .stage { pointer-events: none; }
    .screen.live .ai-dropdown-panel { position: fixed; right: auto; gap: 14px; max-height: calc(100vh - 92px); overflow: hidden; }
    .screen.live .ai-dropdown-panel { box-shadow: 0 0 0 9px white; }
    .screen.live .ai-dropdown-panel::before {
      content: "虚构示例"; color: #666b75; font-size: 12px; justify-self: end;
      position: absolute; top: 17px; right: 18px;
    }
    .screen.live:lang(en) .ai-dropdown-panel::before { content: "Example"; }
    .shade, .spotlight { position: fixed; inset: 0; pointer-events: none; }
    .shade { z-index: 2; background: rgb(25 28 36 / 48%); }
    .mono { position: fixed; z-index: 1; backdrop-filter: grayscale(1); pointer-events: none; }
    .spotlight {
      z-index: 3; right: auto; bottom: auto; border-radius: 17px;
      box-shadow: 0 0 0 2px white, 0 0 0 4px #ff3954, 0 6px 26px #21162630;
    }
    .screen[data-scene="home"] .sample.only { display: block; align-self: center; }
    .screen[data-scene="home"] .only :is(.side-bar, .wendian-btn) { display: none; }
    .only .input-box { background: white; border: 1px solid #d4d5da; box-shadow: 0 2px 16px #1b1f2d10; }
    .only .input-box::before { content: ""; height: 18px; width: 2px; background: #ff2442; }
    .coach { border: 1px solid #ffffff1c; }
    @media (prefers-reduced-motion: no-preference) {
      .spotlight { animation: spotlight-in .17s ease-out; }
      @keyframes spotlight-in { from { opacity: 0; } }
    }
  `;

  let live = false;
  let connection, host, surface, lastCue;
  let language = "zh";
  const t = (zh, en) => language === "en" ? en : zh;

  function el(tag, className, ...children) {
    const node = doc.createElement(tag);
    node.className = className;
    node.append(...children);
    return node;
  }

  function svg(tag, attributes) {
    const node = doc.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function icon(d) {
    const node = svg("svg", { class: "icon", viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", "stroke-width": "1.9", "stroke-linejoin": "round", "stroke-linecap": "round" });
    node.append(svg("path", { d }));
    return node;
  }

  function sidebar() {
    const list = el("ul", "");
    for (const [href, label, d] of [
      ["/explore", t("发现", "Explore"), "M12 2 2.8 9v9a3 3 0 0 0 3 3h12.4a3 3 0 0 0 3-3V9ZM9 16h6"],
      ["/ai_chat", t("点点 AI", "Diandian AI"), "M10 5Q11 12 18 13Q11 14 10 21Q9 14 2 13Q9 12 10 5ZM18 2v6m-3-3h6"],
      ["/red_video", t("RED 短视频", "RED video"), "M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4ZM10 8v8l6-4Z"],
      ["/livelist", t("直播", "Live"), "M6 7h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3v-7q0-3 3-3ZM8 3l4 4 4-4M8 12v3m8-3v3"],
      ["/publish", t("发布", "Post"), "M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4ZM12 7v10M7 12h10"],
      ["/notification", t("通知", "Notifications"), "M5 10a7 7 0 1 1 14 0v3l2 4H3l2-4ZM10 20q2 2 4 0"],
      ["/chat", t("消息", "Messages"), "M4 18a10 10 0 1 1 5 3l-6 1ZM8 12h.1M12 12h.1M16 12h.1"]
    ]) {
      const link = el("a", "", icon(d), el("span", "", label));
      link.setAttribute("href", href);
      if (href === "/chat") link.append(el("em", "reds-badge-count", "3"));
      list.append(el("li", "", link));
    }
    const me = el("a", "link-wrapper", el("span", "reds-avatar"), el("span", "", t("我", "Me")));
    me.setAttribute("href", "/user/profile/sample");
    list.append(el("li", "user side-bar-component", el("div", "", me)));
    return el("div", "side-bar",
      el("div", "brand", el("b", "", "小红书"), el("span", "", t("示例", "Demo"))), list);
  }

  function searchArea() {
    const input = el("input", "");
    input.id = "search-input";
    input.readOnly = true;
    input.placeholder = t("周末去哪玩", "Weekend trips");
    const box = el("div", "input-box", input, el("span", "wendian-btn", t("问点点", "Ask AI")),
      icon("M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5"));
    const history = [t("书房布置", "Desks"), t("云南旅行", "Yunnan"), t("手冲咖啡", "Coffee"), t("早餐", "Brunch")];
    const trends = [t("城市徒步路线", "City walks"), t("秋天的第一杯茶", "Autumn tea"),
      t("小户型收纳", "Tiny homes"), t("海边看日落", "Sunset spots")];
    const panel = el("div", "ai-dropdown-panel",
      el("div", "history-section", el("strong", "", t("搜索历史", "Recent searches")),
        el("div", "chips", ...history.map(title => el("span", "", title)))),
      el("div", "suggestion-section", el("strong", "", t("猜你想看", "Suggested searches")),
        el("div", "trends", ...trends.map((title, i) => el("span", "", el("i", "", String(i + 1)), title)))));
    return el("div", "search-area", box, panel);
  }

  // Local illustration paths keep the tour independent of browsing history
  // and network requests. All cards remain in place as the menu disappears.
  const covers = [
    [
      ["#f8d6b6", "M0 0h200v250H0z"], ["#fff4c5", "M171 69a28 28 0 1 1-56 0 28 28 0 1 1 56 0"],
      ["#ca8362", "M0 61Q54 80 63 111L200 146V250H0Z"], ["#9a5449", "M0 105Q86 161 200 86V250H0Z"],
      ["#72989c", "M0 142H200V250H0Z"], ["#ffe0b5", "M112 153h48l-27 5ZM106 168h35l-9 4ZM77 199h65l-35 4Z"],
      ["#fff7dd", "M68 119v58H35ZM73 137l16 40H73Z"], ["#5d4041", "M27 181h68l-13 10H40Z"],
      ["#344e4b", "M0 200Q62 232 200 203V250H0Z"]
    ], [
      ["#f1dfbf", "M0 0h200v250H0z"], ["#b0c9cc", "M0 0h98v147H0Z"],
      ["#71968a", "M0 58l50 62 52-29v60H0Z"], ["#fff8de", "M10 0h7v151h-7ZM61 0h6v151h-6ZM0 80h99v6H0ZM96 0h7v151h-7Z"],
      ["#be8759", "M0 150h200v11H0ZM14 161h10v70H14ZM168 161h10v70h-10ZM115 78h85v7h-85Z"],
      ["#775948", "M45 112h49v34H45ZM62 146h16v5H62ZM135 99h4v50h-4Z"],
      ["#faf0d6", "M118 100h38l10 22h-58Z"], ["#b55235", "M78 226v-50q0-12 12-12h32q12 0 12 12v50Z"],
      ["#567058", "M166 78q-32-17-24-44 23 5 24 44Q171 43 198 41q-1 27-32 37Z"]
    ], [
      ["#42685c", "M0 0h200v250H0z"], ["#70927b", "M0 0Q78 4 86 109Q36 82 0 0M200 157Q168 195 124 185Q157 135 200 157"],
      ["#e19836", "M198 82a48 48 0 1 1-96 0 48 48 0 1 1 96 0M104 172a55 55 0 1 1-110 0 55 55 0 1 1 110 0"],
      ["#f9ce81", "M157 44q18-2 26 18l-5 3q-7-14-21-15ZM49 126q24 0 38 26l-7 2q-12-19-31-21Z"],
      ["#21483e", "M146 42q-53 21-68-24 36-8 68 24M53 124q-16-32-53-29 5 27 53 29"]
    ]
  ];

  function feed() {
    const notes = el("div", "feeds-container");
    const samples = [
      [t("沿海小城的落日", "Sunset by the sea"), t("海风日记", "Salt Air")],
      [t("书桌靠窗，下午也不反光", "A desk by the window"), t("小川的书房", "Window Seat")],
      [t("山里的橘子熟了", "Citrus season"), t("阿橙", "Clementine")]
    ];
    samples.forEach(([title, author], index) => {
      const art = svg("svg", { class: "art", viewBox: "0 0 200 250", preserveAspectRatio: "xMidYMid slice" });
      covers[index].forEach(([fill, d]) => art.append(svg("path", { fill, d })));
      notes.append(el("div", "note-item", art, el("b", "", title), el("small", "", author)));
    });
    const channel = el("div", "channel channel-container", el("b", "", t("推荐", "For you")),
      t("旅行　　家居　　生活　　美食　　学习", "Travel　　 Home　　 Life　　 Food　　 Study"));
    return el("div", "main", searchArea(), channel, notes);
  }


  function mount() {
    host = el("div", "");
    host.setAttribute("data-pure-xhs-guide", "");
    host.toggleAttribute("data-live", live);
    host.setAttribute("aria-hidden", "true");
    host.lang = language === "en" ? "en" : "zh-CN";
    const shadow = host.attachShadow({ mode: "open" });
    const dynamicStyle = el("style", "");
    const stage = el("div", "stage");
    stage.inert = true;
    if (!live) stage.append(el("div", "sample", sidebar(), feed()));
    // The dropdown is fictional even over the real input. Never focus a
    // field or ask the site to load the user's own recent searches.
    const panel = (live ? searchArea() : stage).querySelector(".ai-dropdown-panel");
    const shade = el("div", "shade");
    const spot = el("div", "spotlight");
    const mono = Array.from({ length: 4 }, () => el("div", "mono"));
    const screen = el("div", live ? "screen live" : "screen", stage, ...mono, shade, spot);
    if (live) screen.prepend(panel);
    const kicker = el("span", "");
    const title = el("strong", "");
    const hint = el("p", "");
    const coach = el("div", "coach", el("div", "kicker", el("i", ""), kicker), title, hint);
    coach.hidden = true;
    shadow.append(el("style", "", css), dynamicStyle, screen, coach);
    doc.documentElement.append(host);
    surface = { screen, stage, dynamicStyle, panel, coach, kicker, title, hint, shade, spot, mono };
    if (live) {
      surface.positionStyle = el("style", "");
      doc.head.append(surface.positionStyle);
      surface.scroll = [global.scrollX, global.scrollY];
      global.addEventListener("scroll", scheduleSpot, true);
      // Watch the active page only for the lifetime of the guide.
      surface.observer = new global.MutationObserver(scheduleSpot);
      surface.observer.observe(doc.body, { childList: true, subtree: true });
    }
  }

  const demoKeys = new Set(Settings.SETTING_DEFINITIONS.filter(item =>
    item.group === "search" || item.group === "sidebar").map(item => item.key));
  demoKeys.add("hideHomeFeed");

  function render(scene, settings) {
    if (!host) mount();
    const { screen, stage, dynamicStyle, panel } = surface;
    screen.dataset.scene = host.dataset.scene = scene;
    const context = { settings, location: { pathname: "/explore" } };
    const styles = global.PureXHSRuleRegistry.RULES
      .filter(rule => demoKeys.has(rule.key) && rule.shouldApply(context))
      .map(rule => rule.cssText).join("\n");
    if (styles !== dynamicStyle.textContent) dynamicStyle.textContent = styles;
    panel.hidden = scene === "home" || (live && scene !== "search")
      || (settings.hideSearchHistory && settings.hideSuggestedSearches);
    if (!live) {
      stage.firstElementChild.classList.toggle("only", Boolean(settings.searchOnly));
      return;
    }
    const practice = { ...settings, searchOnly: Boolean(settings.searchOnly), hideHomeFeed: Boolean(settings.hideHomeFeed),
      hideSearchHistory: true, hideSuggestedSearches: true };
    const signature = JSON.stringify(practice);
    if (surface.signature !== signature) {
      surface.signature = signature;
      global.PureXHSLifecycle.previewTour(practice);
    }
    scheduleSpot();
  }

  function painted(element) {
    if (!element || !element.getClientRects().length) return false;
    const r = element.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.right > 0 && r.left < global.innerWidth
      && r.top < global.innerHeight && r.bottom > 0 && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  }

  function eligibility() {
    const exists = selector => Boolean(doc.querySelector(selector));
    const shown = selector => [...doc.querySelectorAll(selector)].some(painted);
    const login = shown(".login-container, .login-modal, .login-btn, #login-btn, .side-bar .login, .login-mask");
    const signedIn = !login && exists('.side-bar .user a[href^="/user/profile"] .reds-avatar, .side-bar .user.side-bar-component a.link-wrapper[href^="/user/profile/"], .side-bar .user a.link-wrapper .reds-avatar');
    const live = signedIn && global.PureXHSRuleRegistry.isHomepage(global.location)
      && global.innerWidth >= 760 && global.innerHeight >= 500 && global.scrollY < 60 && !!doc.head && !!doc.body
      && !shown('dialog[open], [aria-modal="true"], .note-detail-mask, .note-container, .ai-dropdown-panel')
      && exists('#global .side-bar a:is([href^="/red_video"],[href^="/livelist"],[href^="/notification"],[href^="/chat"],[href^="/ai_chat"])')
      && exists("#global .feeds-container")
      && shown("#global .input-box :is(#search-input-in-feeds, #search-input, #search-input-ai)");
    return { signedIn, login, live };
  }

  // A cut-out in a desaturated veil lets the page paint the real target.
  // Never copy page text, an image or the contents of an input into the tour.
  function spotlight(rect, bounds) {
    const { spot, shade } = surface;
    const w = global.innerWidth, h = global.innerHeight;
    const x = Math.round(Math.max(bounds.left + 6, rect.left - 6));
    const y = Math.round(Math.max(bounds.top + 6, rect.top - 6));
    const right = Math.round(Math.min(bounds.right - 6, rect.right + 6));
    const bottom = Math.round(Math.min(bounds.bottom - 6, rect.bottom + 6));
    if (right <= x || bottom <= y) {
      spot.hidden = true;
      shade.style.clipPath = "";
      return;
    }
    // Chromium can desaturate even the cut-out of a clip-path. Restrict the
    // actual filter to four strips, leaving the highlighted page in color.
    const strips = [[0, 0, w, y], [0, bottom, w, h-bottom], [0, y, x, bottom-y], [right, y, w-right, bottom-y]];
    strips.forEach(([left, top, width, height], i) => Object.assign(surface.mono[i].style, {
      left: left + "px", top: top + "px", width: width + "px", height: height + "px"
    }));
    spot.hidden = false;
    const r = Math.min(17, (right - x) / 2, (bottom - y) / 2);
    Object.assign(spot.style, { left: x + "px", top: y + "px", width: right - x + "px", height: bottom - y + "px" });
    shade.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z M${x+r} ${y}H${right-r}Q${right} ${y} ${right} ${y+r}V${bottom-r}Q${right} ${bottom} ${right-r} ${bottom}H${x+r}Q${x} ${bottom} ${x} ${bottom-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z")`;
  }

  function scheduleSpot() {
    if (!surface || surface.frame) return;
    surface.frame = global.requestAnimationFrame(() => {
      if (!surface) return;
      surface.frame = 0;
      updateSpot();
    });
  }

  function updateSpot() {
    if (!surface || !lastCue) return;
    const { stage, panel, positionStyle } = surface;
    const scene = host.dataset.scene;
    const bounds = stage.getBoundingClientRect();
    const root = live ? doc : stage;
    const visible = selector => [...root.querySelectorAll(selector)].filter(painted);
    const box = visible(live ? "#global .input-box:has(:is(#search-input-in-feeds,#search-input,#search-input-ai))" : ".input-box")[0];
    if (live) {
      if (visible(".login-container, .login-modal, dialog[open], .note-detail-mask").length) {
        dismiss();
        return;
      }
      // Leave the real input in its DOM tree. Keep it in the exposed part of
      // the window when the toolbar covers the center of a small screen.
      const only = Boolean(lastCue.settings?.searchOnly);
      const sidebar = visible("#global .side-bar")[0]?.getBoundingClientRect();
      const left = !only && sidebar && bounds.right - sidebar.right >= 340
        ? Math.max(bounds.left, sidebar.right) : bounds.left;
      const center = (left + bounds.right) / 2;
      const size = Math.max(120, Math.min(bounds.right - left - 42, 580));
      const position = scene === "search" || lastCue.settings?.hideHomeFeed || only
        ? `#global .input-box:has(:is(#search-input-in-feeds,#search-input,#search-input-ai)) {
          position:fixed !important; left:${center}px !important; width:${size}px !important;
          top:${only ? bounds.height / 2 : 24}px !important; right:auto !important; bottom:auto !important;
          transform:translate(-50%, ${only ? "-50%" : "0"}) !important; margin:0 !important;
          z-index:100 !important; transition:none !important;
        }` : scene === "sidebar" && bounds.left > 0
          ? `#global .side-bar { position: fixed !important; left:${bounds.left + 18}px !important; z-index:100 !important; background: white !important; }` : "";
      if (position !== positionStyle.textContent) positionStyle.textContent = position;
      if (box && !panel.hidden) {
        const b = box.getBoundingClientRect();
        Object.assign(panel.style, { left: b.left + "px", top: b.bottom + 8 + "px", width: b.width + "px" });
      }
    }
    let targets;
    if (scene === "sidebar") {
      targets = visible(".side-bar a").filter(link => link.matches(
        '[href^="/red_video"],[href^="/livelist"],[href^="/notification"],[href^="/chat"],[href^="/ai_chat"],.link-wrapper,[href^="/explore"],[href^="/publish"]'));
    } else if (scene === "home" && !lastCue.settings?.hideHomeFeed && !lastCue.settings?.searchOnly) {
      targets = visible(".feeds-container");
    } else {
      targets = [box, !panel.hidden && panel].filter(Boolean);
    }
    if (!targets.length && box) targets = [box];
    if (!targets.length) return;
    const rects = targets.map(node => node.getBoundingClientRect());
    const rect = {
      left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)),
      top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom))
    };
    spotlight(rect, bounds);
  }

  function positionCoach() {
    if (!lastCue || !surface) return;
    const { coach, stage } = surface;
    const a = lastCue.anchor;
    const width = global.innerWidth, height = global.innerHeight;
    // Toolbar and document may have different zoom or device scale factors.
    // The viewport/window ratio also covers a page-only emulated pixel ratio.
    const ratio = a.toolbar ? Math.max((a.scale || 1) / (global.devicePixelRatio || 1),
      width / (global.outerWidth || width)) : 1;
    const x = (a.x - global.screenX) * ratio;
    const y = (a.y - global.screenY + Math.max(0, a.height - a.viewport) / 2) * ratio;
    const chromeTop = Math.max(0, global.outerHeight * ratio - height);
    const center = (a.toolbar ? y - chromeTop : 0) + (a.top + a.h / 2) * ratio;
    // A native popup is a separate window. Keep space for its frame, shadow
    // and the difference between Chrome's reported and painted window edge.
    const inset = a.toolbar ? Math.max(64 * ratio, global.outerWidth * ratio - width) + 18 : 16;
    const left = a.toolbar ? x : width;
    const right = a.toolbar ? width - x - Math.max(a.width, a.innerWidth || 0) * ratio : 0;
    const flip = right > left;
    const space = Math.max(0, Math.floor(Math.min(width, Math.max(left, right)) - inset));
    const below = space < 690 || (live && (lastCue.scene === 'search' || lastCue.settings?.hideHomeFeed));
    coach.classList.toggle("flip", flip);
    coach.classList.toggle("below", below);
    const bubbleWidth = Math.min(below ? 380 : 248, Math.max(0, space - 16));
    coach.style.width = bubbleWidth + "px";
    const bubbleHeight = coach.offsetHeight;
    const top = below ? Math.max(8, height - bubbleHeight - 16)
      : Math.min(height - bubbleHeight - 12, Math.max(12, center - bubbleHeight / 2));
    const edge = flip ? width - space : space;
    const offset = below ? (space - bubbleWidth) / 2 : 0;
    coach.style.left = (flip ? edge + offset : edge - offset - bubbleWidth) + "px";
    coach.style.top = top + "px";
    coach.style.setProperty("--tip", Math.max(18, Math.min(bubbleHeight - 18, center - top)) + "px");
    const stageWidth = below ? space : space - bubbleWidth - 10;
    stage.style.width = stageWidth + "px";
    stage.style.marginLeft = (flip ? width - stageWidth : 0) + "px";
    stage.style.height = (below ? Math.max(0, height - Math.max(bubbleHeight + 28, 144)) : height) + "px";
    updateSpot();
  }

  function showCoach(message) {
    if (!surface) return;
    const { kicker, title, hint, coach } = surface;
    lastCue = message;
    kicker.textContent = (live ? t("首页练习", "Live preview") : t("新手教程", "Quick tour")) + "　" + message.step + " / 3";
    title.textContent = message.title;
    hint.textContent = message.hint;
    coach.hidden = false;
    positionCoach();
  }

  function dismiss() {
    if (standalone && host) {
      doc.getElementById("intro").hidden = true;
      doc.getElementById("ended").hidden = false;
    }
    if (surface?.frame) global.cancelAnimationFrame(surface.frame);
    if (live && surface) {
      global.removeEventListener("scroll", scheduleSpot, true);
      surface.observer.disconnect();
      surface.positionStyle.remove();
      global.PureXHSLifecycle.previewTour(null);
      global.scrollTo(...surface.scroll);
    }
    live = false;
    host?.remove();
    host = surface = lastCue = null;
    const old = connection;
    connection = null;
    old?.disconnect();
  }

  const standalone = global.location?.protocol === "chrome-extension:";
  if (!standalone) global.chrome.runtime.onMessage?.addListener((message, sender, reply) => {
    if (sender.id === global.chrome.runtime.id && message?.type === "pure-xhs:guide-status") reply(eligibility());
  });
  let portName = standalone ? null : Settings.GUIDE_MESSAGE;
  global.chrome.runtime.onConnect.addListener(port => {
    if (port.sender?.id !== global.chrome.runtime.id || port.name !== portName) return;
    dismiss();
    live = !standalone && eligibility().live;
    connection = port;
    port.onDisconnect.addListener(() => {
      if (connection !== port) return;
      connection = null;
      dismiss();
    });
    port.onMessage.addListener(message => {
      if (port !== connection || !message) return;
      language = message.language === "en" ? "en" : "zh";
      if (["sidebar", "search", "home"].includes(message.scene)) render(message.scene, message.settings || {});
      if (message.anchor) showCoach(message);
    });
    port.postMessage({ ready: true, live });
  });
  if (standalone) {
    // Only the packaged demo tab needs this branch. It never runs inside a
    // website, and does not require permission to read any other tab's URL.
    void global.chrome.tabs.getCurrent().then(async tab => {
      if (!Number.isInteger(tab?.id)) return;
      portName = Settings.GUIDE_MESSAGE + ":" + tab.id;
      if (global.location.hash !== "#start") return;
      global.history.replaceState(null, "", global.location.pathname);
      if (tab.active && !doc.hidden) await global.chrome.action?.openPopup?.({ windowId: tab.windowId });
    }).catch(() => {
      // A browser may decline to open the toolbar. The tab explains how to
      // open it manually, with no imitation controls in the document.
    });
  }
  global.addEventListener("resize", positionCoach);
  global.addEventListener("pagehide", dismiss);
  global.PureXHSGuide = Object.freeze({ dismiss });
})(globalThis);
