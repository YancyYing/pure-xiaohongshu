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
    rule(
      "hideDiandianSidebar",
      "a[href^=\"/ai_chat\"] { display: none !important; }"
    ),
    rule(
      "hideRedVideoSidebar",
      "a[href^=\"/red_video\"] { display: none !important; }"
    ),
    rule(
      "hideLiveSidebar",
      "a[href^=\"/livelist\"] { display: none !important; }"
    ),
    rule(
      "hideMessagesSidebar",
      "a[href^=\"/notification\"] { display: none !important; }"
    ),
    rule(
      "hideAccountAvatar",
      ".side-bar .user.side-bar-component > div > a.link-wrapper > .reds-avatar { visibility: hidden !important; }"
    ),
    rule(
      "hideSearchDiscovery",
      [
        "#search-input::placeholder,",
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
        ".input-box .wendian-btn { display: none !important; }"
      ].join("\n")
    )
  ]);

  global.PureXHSRuleRegistry = Object.freeze({ RULES, isHomepage });
})(globalThis);
