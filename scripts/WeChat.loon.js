/*
 * WeChat.loon.js — 微信公众号文章广告与推广精细清理脚本 (mulanshan, Loon 适配版)
 *
 * 边界说明：
 * - 仅处理白名单接口 mp.weixin.qq.com/mp/{getappmsgad,getappmsgext,cps_product_info,masonryfeed,relatedarticle}
 * - 完整保留阅读数、点赞、评论、打赏、合集及 base_resp，异常或未知结构原样放行
 * - 兼容 Loon [Argument] 对象传参、JSON 字符串及 & 键值参数
 */
(() => {
  const DEFAULTS = {
    cleanAds: true,
    hideBottomFeed: false,
    debug: false,
  };

  const ARTICLE_AD_ARRAY_KEYS = [
    "advertisement_info",
    "promotion_info",
    "cps_ad_info",
    "drama_advertisement_info",
  ];

  const CPS_ARRAY_KEYS = [
    "product_list",
    "goods_list",
    "cps_list",
    "item_list",
    "card_list",
    "appmsg_cps_list",
  ];

  const CPS_OBJECT_KEYS = [
    "product_info",
    "cps_info",
    "goods_info",
    "product",
    "card_info",
    "appmsg_cps_info",
  ];

  const CPS_COUNT_KEYS = ["total_count", "count", "product_num", "goods_num"];

  const BOTTOM_FEED_ARRAY_KEYS = [
    "list",
    "article_list",
    "related_article_list",
    "related_article",
    "feed_list",
    "items",
    "recommend_list",
  ];

  const BOTTOM_FEED_FLAG_KEYS = [
    "continue_flag",
    "is_continue",
    "has_more",
    "can_load_more",
  ];

  const BOTTOM_FEED_COUNT_KEYS = ["total_count", "count", "article_count"];

  const CLIENT = typeof $loon !== "undefined" ? "Loon" : "WeChat";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function hasOwn(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }

  function parseBool(v, fallback) {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    if (typeof v === "string") {
      const s = v.trim();
      if (!s || s.startsWith("{") || s.startsWith("${") || s.startsWith("{{{")) return fallback;
      const lower = s.toLowerCase();
      if (lower === "true" || lower === "1" || lower === "on" || lower === "yes") return true;
      if (lower === "false" || lower === "0" || lower === "off" || lower === "no") return false;
    }
    return fallback;
  }

  function parseArgument() {
    const cfg = Object.assign({}, DEFAULTS);
    const KEY_MAP = {
      cleanAds: "cleanAds",
      "清理明确广告": "cleanAds",
      hideBottomFeed: "hideBottomFeed",
      "隐藏文末推荐流": "hideBottomFeed",
      debug: "debug",
      "启用调试模式": "debug",
    };
    const applyObj = (obj) => {
      if (!isPlainObject(obj)) return;
      for (const k of Object.keys(obj)) {
        const mapped = KEY_MAP[k.trim()];
        if (!mapped) continue;
        cfg[mapped] = parseBool(obj[k], cfg[mapped]);
      }
    };
    try {
      if (typeof $argument === "undefined" || $argument === null) return cfg;
      if (typeof $argument === "object") {
        applyObj($argument);
        return cfg;
      }
      if (typeof $argument === "string") {
        const s = $argument.trim();
        if (!s) return cfg;
        if (s.startsWith("{") && s.endsWith("}")) {
          applyObj(JSON.parse(s));
          return cfg;
        }
        for (const pair of s.split("&")) {
          const eq = pair.indexOf("=");
          if (eq <= 0) continue;
          let k = pair.slice(0, eq).trim();
          let v = pair.slice(eq + 1).trim();
          try { k = decodeURIComponent(k); } catch (_) {}
          try { v = decodeURIComponent(v); } catch (_) {}
          const mapped = KEY_MAP[k];
          if (mapped) cfg[mapped] = parseBool(v, cfg[mapped]);
        }
      }
    } catch (_) {
      return Object.assign({}, DEFAULTS);
    }
    return cfg;
  }

  const config = parseArgument();

  function debug(message) {
    if (config.debug) console.log(`[WeChat ${CLIENT}] ${message}`);
  }

  function bodyText(body) {
    if (typeof body === "string") return body;
    if (body instanceof Uint8Array) return new TextDecoder().decode(body);
    if (body instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(body));
    return "";
  }

  function jsonText(body) {
    const text = bodyText(body);
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  }

  function classifyEndpoint(request) {
    const url = String(request && request.url ? request.url : "");
    if (!url || url.includes("#")) return "";
    const match = url.match(
      /^https:\/\/mp\.weixin\.qq\.com\/mp\/(getappmsgad|getappmsgext|cps_product_info|masonryfeed|relatedarticle)(?:\?[^#]*)?$/i
    );
    return match ? match[1].toLowerCase() : "";
  }

  function isSuccessfulResponse(response) {
    const status = response && response.status;
    return typeof status !== "number" || (status >= 200 && status < 300);
  }

  function isNonNegativeCount(value) {
    if (typeof value === "number") return Number.isSafeInteger(value) && value >= 0;
    if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return false;
    return Number.isSafeInteger(Number(value.trim()));
  }

  function zeroOfSameType(value) {
    return typeof value === "string" ? "0" : 0;
  }

  function isBackendErrorEnvelope(payload) {
    if (!hasOwn(payload, "base_resp")) return false;
    if (!isPlainObject(payload.base_resp)) return true;
    if (!hasOwn(payload.base_resp, "ret")) return false;
    const ret = payload.base_resp.ret;
    if (typeof ret === "number") return ret !== 0;
    if (typeof ret === "string" && /^-?\d+$/.test(ret.trim())) return Number(ret.trim()) !== 0;
    return true;
  }

  function resetTruthyFlag(obj, key) {
    if (!hasOwn(obj, key)) return false;
    const val = obj[key];
    if (val === true) {
      obj[key] = false;
      return true;
    }
    if (typeof val === "number" && Number.isSafeInteger(val) && val > 0) {
      obj[key] = 0;
      return true;
    }
    if (typeof val === "string" && /^\d+$/.test(val.trim()) && Number(val.trim()) > 0) {
      obj[key] = "0";
      return true;
    }
    return false;
  }

  function cleanArticleAdPayload(payload) {
    const stats = { recognized: 0, validSchema: false, resetCount: false, removedItems: 0 };
    if (!isPlainObject(payload) || isBackendErrorEnvelope(payload)) return stats;

    const hasCount = hasOwn(payload, "advertisement_num");
    const presentArrays = ARTICLE_AD_ARRAY_KEYS.filter((key) => hasOwn(payload, key));
    stats.recognized = Number(hasCount) + presentArrays.length;
    if (!stats.recognized) return stats;

    const validCount = !hasCount || isNonNegativeCount(payload.advertisement_num);
    const validArrays = presentArrays.every((key) => {
      const val = payload[key];
      if (key === "advertisement_info") return Array.isArray(val);
      return Array.isArray(val) || val === null;
    });
    if (!validCount || !validArrays) return stats;
    stats.validSchema = true;

    if (hasCount && Number(payload.advertisement_num) !== 0) {
      payload.advertisement_num = zeroOfSameType(payload.advertisement_num);
      stats.resetCount = true;
    }
    for (const key of presentArrays) {
      if (Array.isArray(payload[key]) && payload[key].length > 0) {
        stats.removedItems += payload[key].length;
        payload[key] = [];
      }
    }
    return stats;
  }

  function cleanCpsProductPayload(payload) {
    const stats = { recognized: 0, validSchema: false, resetCount: false, removedItems: 0 };
    if (!isPlainObject(payload) || isBackendErrorEnvelope(payload)) return stats;

    for (const key of CPS_ARRAY_KEYS) {
      if (hasOwn(payload, key) && !Array.isArray(payload[key]) && payload[key] !== null) {
        stats.recognized = 1;
        return stats;
      }
    }
    for (const key of CPS_COUNT_KEYS) {
      if (hasOwn(payload, key) && !isNonNegativeCount(payload[key])) {
        stats.recognized = 1;
        return stats;
      }
    }

    stats.recognized = 1;
    stats.validSchema = true;

    if (!hasOwn(payload, "base_resp")) {
      payload.base_resp = { ret: 0 };
      stats.resetCount = true;
    }
    for (const key of CPS_ARRAY_KEYS) {
      if (Array.isArray(payload[key]) && payload[key].length > 0) {
        stats.removedItems += payload[key].length;
        payload[key] = [];
      }
    }
    for (const key of CPS_OBJECT_KEYS) {
      if (hasOwn(payload, key) && payload[key] !== null) {
        delete payload[key];
        stats.removedItems += 1;
      }
    }
    for (const key of CPS_COUNT_KEYS) {
      if (hasOwn(payload, key) && Number(payload[key]) !== 0) {
        payload[key] = zeroOfSameType(payload[key]);
        stats.resetCount = true;
      }
    }
    return stats;
  }

  function cleanBottomFeedPayload(payload) {
    const stats = { recognized: 0, validSchema: false, resetCount: false, removedItems: 0 };
    if (!isPlainObject(payload) || isBackendErrorEnvelope(payload)) return stats;

    const presentArrays = BOTTOM_FEED_ARRAY_KEYS.filter((key) => hasOwn(payload, key));
    stats.recognized = presentArrays.length;
    if (!stats.recognized) return stats;

    if (!presentArrays.every((key) => Array.isArray(payload[key]))) return stats;
    for (const key of BOTTOM_FEED_COUNT_KEYS) {
      if (hasOwn(payload, key) && !isNonNegativeCount(payload[key])) return stats;
    }
    stats.validSchema = true;

    for (const key of presentArrays) {
      if (payload[key].length > 0) {
        stats.removedItems += payload[key].length;
        payload[key] = [];
      }
    }
    for (const key of BOTTOM_FEED_FLAG_KEYS) {
      if (resetTruthyFlag(payload, key)) stats.resetCount = true;
    }
    for (const key of BOTTOM_FEED_COUNT_KEYS) {
      if (hasOwn(payload, key) && Number(payload[key]) !== 0) {
        payload[key] = zeroOfSameType(payload[key]);
        stats.resetCount = true;
      }
    }
    return stats;
  }

  try {
    const endpoint = classifyEndpoint(typeof $request !== "undefined" ? $request : null);
    if (!endpoint) {
      return $done({});
    }
    if (
      (endpoint === "getappmsgad" || endpoint === "getappmsgext" || endpoint === "cps_product_info") &&
      !config.cleanAds
    ) {
      debug(`pass-through: cleanAds disabled on ${endpoint}`);
      return $done({});
    }
    if ((endpoint === "masonryfeed" || endpoint === "relatedarticle") && !config.hideBottomFeed) {
      debug(`pass-through: hideBottomFeed disabled on ${endpoint}`);
      return $done({});
    }
    if (!isSuccessfulResponse(typeof $response !== "undefined" ? $response : null)) {
      debug("pass-through: non-success response");
      return $done({});
    }

    const text = jsonText(typeof $response !== "undefined" && $response ? $response.body : "");
    if (!text) {
      debug("pass-through: empty body");
      return $done({});
    }

    const payload = JSON.parse(text);
    let stats;
    if (endpoint === "cps_product_info") {
      stats = cleanCpsProductPayload(payload);
    } else if (endpoint === "masonryfeed" || endpoint === "relatedarticle") {
      stats = cleanBottomFeedPayload(payload);
    } else {
      stats = cleanArticleAdPayload(payload);
    }

    const changed = stats.resetCount || stats.removedItems > 0;
    if (!stats.recognized || !stats.validSchema || !changed) {
      debug(`pass-through: ${endpoint}`);
      return $done({});
    }
    debug(`cleaned ${endpoint}; reset_count=${stats.resetCount ? 1 : 0}; removed_items=${stats.removedItems}`);
    return $done({ body: JSON.stringify(payload) });
  } catch (_) {
    return $done({});
  }
})();
