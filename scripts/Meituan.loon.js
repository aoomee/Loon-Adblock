// Meituan.loon.js — 美团去广告与界面精简脚本（基于 ZenmoFeiShi/Qx MT.js 适配 Loon & Egern）
// 优化：支持 Loon/Egern 参数独立开关、0ms 字符串预检直通、64 位长整数无损解析与异常放行兜底
(() => {
  const mtqxUrl = (typeof $request !== "undefined" && $request && $request.url) || "";
  const body = typeof $response !== "undefined" && $response ? $response.body : "";
  if (typeof body !== "string" || body.length < 2) {
    $done({});
    return;
  }

  const ARG_KEYS = ["hide_video_tab", "hide_ai_tab", "clean_search", "clean_cart_mine_feed"];
  function toBool(v, def) {
    if (v === undefined || v === null || v === "") return def;
    if (typeof v === "boolean") return v;
    const s = String(v).trim().toLowerCase();
    if (/^(?:\{\{\{.*\}\}\}|\$\{.*\}|\{.*\})$/.test(s)) return def;
    if (s === "true" || s === "1" || s === "yes" || s === "on") return true;
    if (s === "false" || s === "0" || s === "no" || s === "off") return false;
    return def;
  }
  function parseArgs() {
    const cfg = {
      hide_video_tab: true,
      hide_ai_tab: true,
      clean_search: true,
      clean_cart_mine_feed: true,
    };
    if (typeof $argument === "undefined" || $argument === null) return cfg;
    if (Array.isArray($argument)) {
      for (let i = 0; i < ARG_KEYS.length && i < $argument.length; i++) {
        cfg[ARG_KEYS[i]] = toBool($argument[i], cfg[ARG_KEYS[i]]);
      }
      return cfg;
    }
    if (typeof $argument === "object") {
      for (const k of ARG_KEYS) {
        if (k in $argument) cfg[k] = toBool($argument[k], cfg[k]);
      }
      return cfg;
    }
    if (typeof $argument === "string") {
      const s = $argument.trim();
      if (!s) return cfg;
      if (s.startsWith("{") && s.endsWith("}")) {
        try {
          const parsed = JSON.parse(s);
          if (parsed && typeof parsed === "object") {
            for (const k of ARG_KEYS) {
              if (k in parsed) cfg[k] = toBool(parsed[k], cfg[k]);
            }
            return cfg;
          }
        } catch (_) {}
      }
      if (s.startsWith("[") && s.endsWith("]")) {
        const parts = s.slice(1, -1).split(",");
        for (let i = 0; i < ARG_KEYS.length && i < parts.length; i++) {
          cfg[ARG_KEYS[i]] = toBool(parts[i].trim().replace(/^["']|["']$/g, ""), cfg[ARG_KEYS[i]]);
        }
        return cfg;
      }
      if (s.includes("=")) {
        for (const pair of s.split("&")) {
          const idx = pair.indexOf("=");
          if (idx > 0) {
            const k = decodeURIComponent(pair.slice(0, idx).trim());
            const v = decodeURIComponent(pair.slice(idx + 1).trim());
            if (k in cfg) cfg[k] = toBool(v, cfg[k]);
          }
        }
      }
    }
    return cfg;
  }

  const CFG = parseArgs();
  const mtqxHideTabs = [];
  if (CFG.hide_video_tab) mtqxHideTabs.push("video");
  if (CFG.hide_ai_tab) mtqxHideTabs.push("xiaotuan");
  const mtqxKeepTabs = ["homepage", "mine"];
  const mtqxFeedScenes = ["gwc_feed1_2265", "personalcenter_2154"];
  const mtqxMineHide = ["mine_cross_recommend"];
  const mtqxSearchHide = ["EntranceHotwordsV2Hotwords", "EntranceHotwordsV2ContentCard"];

  // 0ms 快速预检：开关关闭或响应不含目标特征时直接放行，避免无谓解析
  const isTab = /\/aggroup\/indexTab/.test(mtqxUrl);
  const isFeed = !isTab && /\/lycoris\/scene\//.test(mtqxUrl);
  const isMine = !isTab && !isFeed && /\/usercenter\/display/.test(mtqxUrl);
  const isDefaultWord = !isTab && !isFeed && !isMine && /\/searchpage\/defaultword/.test(mtqxUrl);
  const isHotRec = !isTab && !isFeed && !isMine && !isDefaultWord && /\/searchpage\/hotword\/city\/divide\/hotrecommend\//.test(mtqxUrl);
  const isAiSkill = !isTab && !isFeed && !isMine && !isDefaultWord && !isHotRec && /\/assistant\/getAppClientHornConfig/.test(mtqxUrl);
  const isCartBanner = !isTab && !isFeed && !isMine && !isDefaultWord && !isHotRec && !isAiSkill && /\/mop\/entry\/shoppingCartEntry/.test(mtqxUrl);
  const isSplash = !isTab && !isFeed && !isMine && !isDefaultWord && !isHotRec && !isAiSkill && !isCartBanner && /\/entryModule\/startupPicture/.test(mtqxUrl);

  if (isTab && (!mtqxHideTabs.length || !body.includes("tabArea"))) { $done({}); return; }
  if (isFeed && !CFG.clean_cart_mine_feed) { $done({}); return; }
  if (isMine && (!CFG.clean_cart_mine_feed || !body.includes("mine_cross_recommend"))) { $done({}); return; }
  if ((isDefaultWord || isHotRec) && !CFG.clean_search) { $done({}); return; }
  if (isAiSkill && (!CFG.hide_ai_tab || !body.includes("skills"))) { $done({}); return; }
  if (isCartBanner && (!CFG.clean_cart_mine_feed || !body.includes("topBannerArea"))) { $done({}); return; }
  if (isSplash && !body.includes("startupPicArea")) { $done({}); return; }
  if (!isTab && !isFeed && !isMine && !isDefaultWord && !isHotRec && !isAiSkill && !isCartBanner && !isSplash) {
    $done({});
    return;
  }

  // 64 位长整数无损解析与序列化（无长整数时 0ms 直通原生 JSON.parse）
  const HAS_BIGINT_RE = /\d{16}/;
  const JSON_TOKEN_BIGINT_RE = /"[^"\\]*(?:\\.[^"\\]*)*"|(-?\d{16,})(?!\s*[.eE\d])/g;
  const BIGINT_UNQUOTE_RE = /"__MT_BI_(-?\d{16,})__"/g;
  let hasBigInt = false;
  function parseSafe(str) {
    if (!HAS_BIGINT_RE.test(str)) return JSON.parse(str);
    const safeStr = str.replace(JSON_TOKEN_BIGINT_RE, (match, num) => {
      if (num) { hasBigInt = true; return `"__MT_BI_${num}__"`; }
      return match;
    });
    return JSON.parse(safeStr);
  }
  function stringifySafe(obj) {
    const out = JSON.stringify(obj);
    return hasBigInt ? out.replace(BIGINT_UNQUOTE_RE, "$1") : out;
  }

  function mtqxIsObj(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function mtqxTab(obj) {
    const res = obj && obj.data && obj.data.resource;
    if (!mtqxIsObj(res) || !Array.isArray(res.tabArea)) return false;
    const names = res.tabArea.map((t) => (mtqxIsObj(t) ? t.tabName : ""));
    if (!mtqxKeepTabs.every((n) => names.indexOf(n) >= 0)) return false;
    const kept = res.tabArea.filter((t) => !(mtqxIsObj(t) && mtqxHideTabs.indexOf(t.tabName) >= 0));
    if (kept.length === res.tabArea.length) return false;
    res.tabArea = kept;
    return true;
  }

  function mtqxFeed(obj) {
    const m = mtqxUrl.match(/\/lycoris\/scene\/([A-Za-z0-9_]+)/);
    if (!m || mtqxFeedScenes.indexOf(m[1]) < 0) return false;
    if (!mtqxIsObj(obj) || !Array.isArray(obj.data)) return false;
    obj.data = [];
    obj.bottom = true;
    if (!mtqxIsObj(obj.ext)) obj.ext = {};
    obj.ext.forbidByExp = true;
    return true;
  }

  function mtqxMine(obj) {
    if (!mtqxIsObj(obj) || !Array.isArray(obj.children)) return false;
    const kept = obj.children.filter((c) => !(mtqxIsObj(c) && mtqxMineHide.indexOf(c.name) >= 0));
    if (kept.length === obj.children.length) return false;
    obj.children = kept;
    return true;
  }

  function mtqxDefaultWord(obj) {
    const res = obj && obj.searchIntroduceResponse;
    if (!mtqxIsObj(res)) return false;
    let changed = false;
    const dw = res.defaultWordRes;
    if (mtqxIsObj(dw) && Array.isArray(dw.defaultWordItems) && dw.defaultWordItems.length) {
      dw.defaultWordItems = [];
      changed = true;
    }
    if (Array.isArray(res.HotWordInfos) && res.HotWordInfos.length) {
      res.HotWordInfos = [];
      changed = true;
    }
    return changed;
  }

  function mtqxHotRecommend(obj) {
    const d = obj && obj.data;
    if (!mtqxIsObj(d) || !Array.isArray(d.segmentsV2)) return false;
    let changed = false;
    const kept = [];
    d.segmentsV2.forEach((s) => {
      if (!mtqxIsObj(s) || !Array.isArray(s.hotwordSegments)) {
        kept.push(s);
        return;
      }
      const hs = s.hotwordSegments.filter((h) => !(mtqxIsObj(h) && mtqxSearchHide.indexOf(h.pageName) >= 0));
      if (hs.length === s.hotwordSegments.length) {
        kept.push(s);
        return;
      }
      changed = true;
      if (hs.length) {
        s.hotwordSegments = hs;
        kept.push(s);
      }
    });
    if (changed) d.segmentsV2 = kept;
    const b = d.aiSearchBubble;
    if (mtqxIsObj(b) && Array.isArray(b.bubbleTexts) && b.bubbleTexts.length) {
      b.bubbleTexts = [];
      changed = true;
    }
    return changed;
  }

  function mtqxAiSkill(obj) {
    if (!mtqxIsObj(obj) || typeof obj.data !== "string") return false;
    const d = parseSafe(obj.data);
    if (!mtqxIsObj(d) || !mtqxIsObj(d.skills) || !Object.keys(d.skills).length) return false;
    d.skills = {};
    obj.data = stringifySafe(d);
    return true;
  }

  function mtqxClearArea(root, key) {
    const holders = [root, root && root.data];
    let changed = false;
    holders.forEach((h) => {
      if (!mtqxIsObj(h)) return;
      [h.resourcesMap, h.resource].forEach((r) => {
        if (mtqxIsObj(r) && Array.isArray(r[key]) && r[key].length) {
          r[key] = [];
          changed = true;
        }
      });
    });
    return changed;
  }

  let obj;
  try {
    obj = parseSafe(body);
  } catch (_) {
    $done({});
    return;
  }

  let changed = false;
  try {
    if (isTab) changed = mtqxTab(obj);
    else if (isFeed) changed = mtqxFeed(obj);
    else if (isMine) changed = mtqxMine(obj);
    else if (isDefaultWord) changed = mtqxDefaultWord(obj);
    else if (isHotRec) changed = mtqxHotRecommend(obj);
    else if (isAiSkill) changed = mtqxAiSkill(obj);
    else if (isCartBanner) changed = mtqxClearArea(obj, "topBannerArea");
    else if (isSplash) changed = mtqxClearArea(obj, "startupPicArea");
  } catch (_) {
    changed = false;
  }

  $done(changed ? { body: stringifySafe(obj) } : {});
})();
