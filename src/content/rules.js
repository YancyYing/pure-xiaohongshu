(function initializePureXHSRuleRegistry(global) {
  "use strict";

  function isHomepage(locationLike) {
    const pathname = locationLike && typeof locationLike.pathname === "string"
      ? locationLike.pathname
      : "/";
    return pathname === "/" || /^\/explore\/?$/.test(pathname);
  }

  function rule(key, cssText, options) {
    const settings = options || {};
    return Object.freeze({
      key,
      styleId: `pure-xhs-style-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      cssText,
      shouldApply(context) {
        return Boolean(context.settings[key]) && (!settings.homepageOnly || isHomepage(context.location));
      }
    });
  }

  function sidebarLink(path) {
    // Match the route itself, including its query, but not similarly named links.
    return `a:is([href="${path}"], [href^="${path}?"], [href^="${path}/"], [href^="${path}#"])`;
  }

  function sidebarRule(key, path) {
    const link = sidebarLink(path);
    return rule(key, [
      // Keep a link-only fallback for older layouts and browsers without :has().
      `.side-bar ${link}, .bottom-menu-ai ${link}, .bottom-menu ${link} { display: none !important; }`,
      // The outer popover owns the row margin, while the li owns the height.
      `.side-bar .channel-list-content > .popover-container:has(> .popover-trigger > li > ${link}),`,
      `.side-bar li:has(> ${link}),`,
      `:is(.bottom-menu-ai, .bottom-menu) .channel-list > .bottom-channel:has(> ${link}, > li > ${link}) { display: none !important; }`
    ].join("\n"));
  }

  // On collapsed search navigation the avatar can be the entire visible link.
  const avatarOnlyLink = ".side-bar.side-bar-collapse .user.side-bar-component > div > a.link-wrapper:has(> .reds-avatar:only-child)";

  const RULES = Object.freeze([
    rule(
      "hideHomeFeed",
      [
        ".feeds-container#exploreFeeds,",
        ".feeds-container,",
        ".reds-sticky-box,",
        ".channel-container { display: none !important; }"
      ].join("\n"),
      { homepageOnly: true }
    ),
    rule(
      "hideGlobalImages",
      [
        "img,",
        "picture,",
        "video,",
        "[style*=\"background-image\"] { visibility: hidden !important; }"
      ].join("\n")
    ),
    sidebarRule("hideDiandianSidebar", "/ai_chat"),
    sidebarRule("hideRedVideoSidebar", "/red_video"),
    sidebarRule("hideLiveSidebar", "/livelist"),
    sidebarRule("hideMessagesSidebar", "/notification"),
    rule("hideMessageBadge", [
      `:is(.side-bar, .bottom-menu-ai, .bottom-menu) ${sidebarLink("/chat")}`,
      " :is(.reds-badge-dot, .reds-badge-count, .reds-badge-content, .reds-badge-num,",
      " .badge-dot, .badge-count, .notification-badge, .unread-count, .unread-dot, .red-dot, .dot,",
      " .badge, .reds-badge, .reds-badge > sup):not(:has(svg, img, a, button, [role=img]))",
      " { display: none !important; }"
    ].join("")),
    rule(
      "hideAccountAvatar",
      [
        ".side-bar .user.side-bar-component > div > a.link-wrapper > .reds-avatar { visibility: hidden !important; }",
        `${avatarOnlyLink} { position: relative; }`,
        `${avatarOnlyLink}::after {`,
        '  content: "我";',
        "  position: absolute; inset: 0; display: grid; place-items: center;",
        "  font-size: 14px; font-weight: 600; pointer-events: none;",
        "}",
        `${avatarOnlyLink}:lang(en)::after { content: "Me"; }`
      ].join("\n")
    ),
    rule(
      "hideSearchDiscovery",
      [
        "#search-input::placeholder,",
        "#search-input-ai::placeholder,",
        "#search-input-in-feeds::placeholder {",
        "  color: transparent !important;",
        "  opacity: 0 !important;",
        "}"
      ].join("\n")
    ),
    rule(
      "hideSuggestedSearches",
      [
        ".ai-dropdown-panel .suggestion-section,",
        ".sug-box { display: none !important; }"
      ].join("\n")
    ),
    rule(
      "hideSearchHistory",
      [
        ".ai-dropdown-panel .history-section,",
        ".search-history,",
        ".history-list { display: none !important; }"
      ].join("\n")
    ),
    rule(
      "hideAskDiandian",
      [
        ".ai-dropdown-panel .wendian-btn,",
        ".search-region .wendian-btn,",
        ".search-area .wendian-btn,",
        ".search-area-in-header .wendian-btn,",
        ".search-box-in-content .wendian-btn,",
        ".input-box .wendian-btn { display: none !important; }",
        // Limit the split view to search results. Leave standalone chats alone.
        ".ai-feeds-page > .search-layout-wrapper #ask_diandian,",
        // Narrow layouts move the summary above notes, next to the filters.
        ".ai-feeds-page > .search-layout-wrapper .search-layout__middle > .xhs-ai-message-card,",
        ".ai-feeds-page > .search-layout-wrapper ~ .ai-chat-section-divider,",
        ".ai-feeds-page > .search-layout-wrapper ~ .ai-chat-section { display: none !important; }",
        ".ai-feeds-page.with-ai-chat:has(> .ai-chat-section) > .search-layout-wrapper { padding-right: 0 !important; }"
      ].join("\n")
    )
  ]);

  // Apply this style only after locating a usable native search box. Keeping
  // the original input in its DOM tree preserves IME, Enter and site listeners.
  const searchOnly = rule("searchOnly", `
    #global :is(.side-bar, .bottom-menu, .bottom-menu-ai, .channel-container,
      .feeds-content__feed-layer, .feeds-container, .feeds-loading, .reds-sticky-box,
      .floating-btn-sets, .min-width-search-icon, #link-guide),
    #global header > .right, #global .header-dual header > :is(.logo, .left):not(:has([data-pure-xhs-search])),
    #global .input-box:not([data-pure-xhs-search]):has(:is(#search-input, #search-input-ai, #search-input-in-feeds)),
    [data-pure-xhs-search] :is(.ai-input-action-btn, .wendian-btn) {
      display: none !important;
    }
    #global :is(.main-content, .with-side-bar) { margin-left: 0 !important; padding-left: 0 !important; }
    #global :is(.header-container, .ai-header-container, .search-area, header.mask-paper) {
      background: transparent !important; border: none !important; box-shadow: none !important;
      overflow: visible !important;
    }
    #global .input-box[data-pure-xhs-search] {
      position: fixed !important;
      inset: 50% auto auto 50% !important;
      transform: translate(-50%, -50%) !important;
      margin: 0 !important;
      width: min(640px, calc(100vw - 48px)) !important;
      min-width: 0 !important; max-width: none !important;
      box-sizing: border-box !important;
      z-index: 10 !important;
      transition: none !important;
    }
    [data-pure-xhs-search] :is(input, textarea) { caret-color: #ff2442 !important; }
    [data-pure-xhs-search] .single-line-left:has(> .ai-input-action-btn:only-child) { display: none !important; }
  `, { homepageOnly: true });

  // Only reflow a note grid. In particular, leave note viewers, carousels,
  // profile headers and images in the article itself untouched.
  const list = ".feeds-container:has(> .note-item a.cover):not(:is(.note-detail-mask, .note-container, .note-detail) *)";
  const card = list + " > .note-item";
  const textOnly = rule("textOnly", `
    ${list} {
      display: flex !important; flex-direction: column !important;
      gap: 0 !important; height: auto !important; min-height: 0 !important;
      width: 100% !important; max-width: 760px !important; margin-inline: auto !important;
      box-sizing: border-box !important;
    }
    ${card} {
      position: relative !important; inset: auto !important; transform: none !important;
      transition: none !important; width: 100% !important; height: auto !important;
      padding: 14px 4px !important; margin: 0 !important; box-sizing: border-box !important;
      border-bottom: 1px solid color-mix(in srgb, currentColor 11%, transparent) !important;
    }
    ${card}:has(.query-note-wrapper),
    ${card}:has(.footer a.title[href]:not(:empty, [href=""], [aria-disabled="true"], [data-pure-xhs-empty-title])) a.cover,
    ${card} a.cover > *,
    ${card} .footer :is(img, picture, video, .avatar-container, .time, .like-wrapper, .tag-wrapper, .note-tag, .desc) {
      display: none !important;
    }
    ${card} .footer, ${card} .footer :is(.card-bottom-wrapper, .author-wrapper, .author, .name-time-wrapper) {
      padding: 0 !important; margin: 0 !important; height: auto !important;
    }
    ${card} .footer { display: block !important; }
    ${card} .footer a.title, ${card} a.cover {
      display: block !important; height: auto !important; min-height: 0 !important;
      padding: 0 !important; margin: 0 0 4px !important; background: none !important;
      border-radius: 0 !important; font-size: 16px !important; line-height: 1.5 !important;
      color: inherit !important; font-weight: 600 !important; white-space: normal !important;
      overflow-wrap: anywhere !important; aspect-ratio: auto !important;
    }
    ${card} a.cover::after { display: none !important; }
    ${card} a.cover::before {
      content: "查看笔记"; display: block !important; position: static !important;
      height: auto !important; opacity: 1 !important; background: none !important;
    }
    ${card} a.cover:lang(en)::before { content: "View note"; }
    ${card} :is(a.title, a.cover, a.author):is(:hover, :focus-visible) { text-decoration: underline !important; }
  `);

  const MODE_RULES = Object.freeze([searchOnly, textOnly]);
  global.PureXHSRuleRegistry = Object.freeze({ RULES, MODE_RULES, isHomepage });
})(globalThis);
