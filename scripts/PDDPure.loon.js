// PDDPure.loon.js — 拼多多去广告与底栏/首页(含长辈版)/百亿补贴页/个人中心极致精简脚本 (Hey-sayiwanna, Loon 适配版 v11+)
// 基于 PDDPure.v11.js 适配 Loon：内置「个人中心 → 去广告设置」面板，新增独立「拼小圈」开关（默认隐藏）、$persistentStore.write(null, k) 彻底清键
(() => {
  const url = (typeof $request !== "undefined" && $request && $request.url) || "";
  const IS_LOON = typeof $loon !== "undefined";
  const IS_QX = !IS_LOON && (typeof $task !== "undefined" || (typeof $prefs !== "undefined" && typeof $persistentStore === "undefined"));
  const CLIENT = IS_LOON ? "Loon" : "代理软件";

  const SET_KEY = "PDDPure_settings";
  const SET_URL = "https://m.pinduoduo.net/pddpure/settings.html";
  const SET_ICON = "https://raw.githubusercontent.com/aoomee/Loon-Adblock/main/icons/pddpure-settings.png";
  const REPO_URL = "https://github.com/Hey-sayiwanna/Surge-Modules";

  const rStore = (k) => { try { return IS_QX ? $prefs.valueForKey(k) : $persistentStore.read(k); } catch (_) { return null; } };
  const wStore = (v, k) => {
    try {
      if (IS_QX) return v ? $prefs.setValueForKey(v, k) : $prefs.removeValueForKey(k);
      return $persistentStore.write(IS_LOON && (v === "" || v == null) ? null : v, k);
    } catch (_) { return false; }
  };
  const getCfg = () => { try { const o = JSON.parse(rStore(SET_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (_) { return {}; } };

  // 所有开关的默认值（show_* 为 true = 显示）
  const DEFAULTS = { show_icons: false, show_subsidy: false, show_timeline: false, top_opts: 2, show_ai: true };
  const normCfg = (o) => {
    o = o && typeof o === "object" ? o : {};
    const t = Number(o.top_opts);
    return {
      show_icons: o.show_icons === true,
      show_subsidy: o.show_subsidy === true,
      show_timeline: o.show_timeline === true,
      top_opts: t === 0 || t === 1 || t === 2 ? t : DEFAULTS.top_opts,
      show_ai: o.show_ai !== false
    };
  };
  // 0. 请求阶段：弹窗/红点/消息页底部推荐流 0ms 极速秒回（不读持久化存储，降低延迟并消除消息页闪现）
  if (typeof $response === "undefined") {
    if (/^https?:\/\/(?:m\.pinduoduo\.net|mobile\.yangkeduo\.com|mobile\.pinduoduo\.com)\/pddpure\//.test(url)) {
      const cfg = normCfg(getCfg());
      return settingsPage(cfg);
    }
    const LOCAL = [
      [/\/api\/growth\/nagato\/app\/index\/gather(?:\?|$)/, '{"newer_index_banner":{"valid_data":false},"push_banner":{"valid_data":false}}'],
      [/\/api\/light\/live_tab\/query\/live_red_dot(?:\?|$)/, '{"success":true,"error_code":1000000,"result":{"red_dot_result_list":[]}}'],
      [/\/api\/(?:aquarius|flow)\/hungary\/(?:window\/)?global\//, '{"result":{"list":[]},"list":[]}'],
      [/\/api\/zaire_biz\/chat\/resource\/get_list_data(?:\?|$)/, '{"success":true,"error_code":1000000,"result":{"list":[]},"data":[],"list":[]}'],
      [/\/api\/caterham\/v\d+\/query\//, '{"success":true,"error_code":1000000,"data":[],"list":[],"goods_list":[],"has_more":false,"result":{"list":[],"goods_list":[],"has_more":false}}'],
      [/\/api\/(?:oak\/integration\/render\/banner_popup|goods_detail_lego_pages\/get_config\/banner_popup)(?:\?|$)/, '{}']
    ];
    for (const [re, b] of LOCAL) {
      if (re.test(url)) {
        const headers = { "Content-Type": "application/json" };
        return IS_QX
          ? $done({ status: "HTTP/1.1 200 OK", headers, body: b })
          : $done({ response: { status: 200, headers, body: b } });
      }
    }
    return $done({});
  }
  if (!$response || typeof $response.body !== "string" || $response.body.length < 2) {
    return $done({});
  }
  const rawBody = $response.body;
  const cfg = normCfg(getCfg());

  // 1. 开关：全部来自 App 内「去广告设置」
  const args = {
    keep_chat: 1,
    keep_cat_tab: 0,
    clean_top_opts: cfg.top_opts,
    hide_icon_set: cfg.show_icons ? 0 : 1,
    hide_banners: 1,
    keep_subsidy: cfg.show_subsidy ? 1 : 0,
    hide_timeline: cfg.show_timeline ? 0 : 1,
    clean_personal: 1,
    clean_feed_ad: 1,
    hide_ai: cfg.show_ai ? 0 : 1
  };

  // 2. 词法级 64 位长整数无损 JSON 解析与序列化（无回溯正则 + 无长整数快路径，大幅降低大包解析耗时）
  const HAS_BIGINT_RE = /\d{16}/;
  const JSON_TOKEN_BIGINT_RE = /"[^"\\]*(?:\\.[^"\\]*)*"|(-?\d{16,})(?!\s*[.eE\d])/g;
  const BIGINT_UNQUOTE_RE = /"__PDD_BI_(-?\d{16,})__"/g;
  let hasProtectedBigInt = false;
  function parseSafe(str) {
    if (!HAS_BIGINT_RE.test(str)) return JSON.parse(str);
    const safeStr = str.replace(JSON_TOKEN_BIGINT_RE, (match, num) => {
      if (num) { hasProtectedBigInt = true; return `"__PDD_BI_${num}__"`; }
      return match;
    });
    return JSON.parse(safeStr);
  }
  function stringifySafe(obj) {
    const out = JSON.stringify(obj);
    return hasProtectedBigInt ? out.replace(BIGINT_UNQUOTE_RE, "$1") : out;
  }

  function cleanLinkPage(link) {
    return String(link || "").split("?")[0].split("#")[0].replace(/^\/+/, "");
  }

  function isTimelineKey(name) {
    const s = String(name || "").toLowerCase();
    return s.includes("timeline") || s.includes("pxq");
  }

  try {
    // 百亿补贴页悬浮挂件（惊喜券）、页面弹窗、退出挽留弹窗与底部条（预检直通）
    if (url.includes("/api/brand-hermes-special-api/widget/getall")) {
      if (!/(?:widget|pop|float|bar|notify|atmosphere|group)/i.test(rawBody)) return $done({});
      const w = parseSafe(rawBody);
      let hit = false;
      if (w && w.result && typeof w.result === "object" && !Array.isArray(w.result)) {
        for (const k of Object.keys(w.result)) {
          if (/widget|pop|float|bar|notify|atmosphere|group/i.test(k)) { delete w.result[k]; hit = true; }
        }
      }
      return $done(hit ? { body: stringifySafe(w) } : {});
    }

    // 快递包裹红包推广秒空
    if (url.includes("/waybill/red_packet/goods_list")) {
      return $done({ body: rawBody.replace(/"list"\s*:\s*\[[\s\S]*\]/, '"list":[]') });
    }

    // 首页与分类瀑布流 (/api/alexa/cells/hub/v3) 0ms 零解析直通预检：无广告角标、无 card_type 且无非 0 type 时直接放行，避免整包解析卡顿
    if (url.includes("/api/alexa/cells/hub/")) {
      if (!args.clean_feed_ad) return $done({});
      if (!rawBody.includes('"need_ad_logo":true') && !rawBody.includes('"card_type"') && !/"type"\s*:\s*[1-9]/.test(rawBody)) {
        return $done({});
      }
    }

    // 商品详情页、订单页与搜索页大响应 0ms 零解析预检
    if (url.includes("/api/oak/integration/render")) {
      const needAi = args.hide_ai && rawBody.includes('"ai_entrance"');
      if (!needAi && !rawBody.includes('"bottom_section_list"') && !rawBody.includes('"bottom_section"') && !rawBody.includes('"float_info"')) {
        return $done({});
      }
    } else if (url.includes("/api/aristotle/order_list_v")) {
      if (!rawBody.includes("order_growth_tip")) return $done({});
    } else if (url.includes("/order/")) {
      if (!rawBody.includes("marketing_banner_vo") && !rawBody.includes("banner_above_recommend")) return $done({});
    } else if (/\/search(?:\?|$)/.test(url)) {
      if (!rawBody.includes('"expansion"')) return $done({});
    }

    const obj = parseSafe(rawBody);
    if (!obj || typeof obj !== "object") return $done({});
    let modified = false;

    // 3. 首页核心布局与底栏/顶栏配置
    if (url.includes("/api/alexa/homepage/hub")) {
      const res = obj.result || obj;
      if (res && typeof res === "object") {
        // (a) 底栏精简
        const allowedLinks = new Set(["index.html", "personal.html"]);
        if (args.keep_chat) allowedLinks.add("chat_list.html");
        if (args.keep_cat_tab) allowedLinks.add("classification.html");

        for (const tabKey of ["bottom_tabs", "buffer_bottom_tabs"]) {
          if (Array.isArray(res[tabKey])) {
            const nextTabs = res[tabKey]
              .filter((t) => t && allowedLinks.has(cleanLinkPage(t.link)))
              .map((t) => {
                const copy = Object.assign({}, t);
                copy.gif_image = "";
                copy.gif_image_selected = "";
                delete copy.badge;
                delete copy.red_spot;
                delete copy.corner_flag;
                return copy;
              });
            if (nextTabs.length >= 2) {
              res[tabKey] = nextTabs;
              modified = true;
            }
          }
        }

        // 清除底栏与顶栏大促皮肤
        for (const skinKey of ["bottom_skin", "selected_bottom_skin", "top_skin", "icon_set_skin", "home_screen_skin"]) {
          if (skinKey in res) {
            delete res[skinKey];
            modified = true;
          }
        }
        res.is_default_skin = true;

        // (b) 首页顶部分类标签净化
        if (Array.isArray(res.all_top_opts)) {
          if (args.clean_top_opts === 1) {
            const onlyRec = res.all_top_opts.filter(
              (o) => o && (o.tab_id === 1 || o.id === 0 || o.opt_name === "推荐" || cleanLinkPage(o.url) === "index.html")
            );
            if (onlyRec.length > 0) {
              for (const item of onlyRec) {
                delete item.image;
                delete item.selected_image;
                delete item.width;
                delete item.height;
              }
              res.all_top_opts = onlyRec;
              res.preload_top_tab_id_list = [];
              res.top_opt_preload_num = 0;
              modified = true;
            }
          } else if (args.clean_top_opts === 2) {
            for (const item of res.all_top_opts) {
              if (item && typeof item === "object") {
                if ("image" in item || "selected_image" in item) {
                  delete item.image;
                  delete item.selected_image;
                  delete item.width;
                  delete item.height;
                  modified = true;
                }
              }
            }
          }
        }

        // (c) 首页中部十宫格与 8.34.0 横滑金刚区去除
        if (args.hide_icon_set) {
          for (const ik of ["icon_set", "slide_icon_set", "icon_fold_zone"]) {
            if (ik in res) { delete res[ik]; modified = true; }
          }
        }

        // (d) 独立控制首页「拼小圈」动态入口（不受百亿补贴或顶部横栏开关影响）
        if (args.hide_timeline) {
          for (const flagKey of ["timeline_visible", "show_timeline", "is_show_timeline"]) {
            if (res[flagKey]) {
              res[flagKey] = false;
              modified = true;
            }
          }
          if (res.template_ext && typeof res.template_ext === "object") {
            for (const tk of ["timeline_visible", "show_timeline", "is_show_timeline"]) {
              if (res.template_ext[tk]) {
                res.template_ext[tk] = false;
                modified = true;
              }
            }
          }
          for (const k of Object.keys(res)) {
            if (k !== "timeline_visible" && k !== "show_timeline" && k !== "is_show_timeline" && isTimelineKey(k)) {
              delete res[k];
              modified = true;
            }
          }
          if (res.dy_module && typeof res.dy_module === "object") {
            for (const dk of Object.keys(res.dy_module)) {
              if (isTimelineKey(dk)) {
                delete res.dy_module[dk];
                modified = true;
              }
            }
          }
          if (Array.isArray(res.module_order)) {
            const beforeTl = res.module_order.length;
            res.module_order = res.module_order.filter((m) => m && m.module_name && !isTimelineKey(m.module_name));
            if (res.module_order.length !== beforeTl) modified = true;
          }
        }

        // (e) 去除首页顶部大促横幅、新老用户专区与搜索框预填广告词；开启「百亿补贴专区」时兼容放行单卡与百亿补贴/多多买菜双列共享容器
        if (args.hide_banners) {
          const isSubsidyOrDual = (name) => /billion_subsidy|subsidy|bybt|fresh_info|maicai|mai_cai|double_card|dual_card/i.test(String(name || ""));
          res.carousel_banner_visible = false;
          if (!args.keep_subsidy && res.template_ext && typeof res.template_ext === "object" && res.template_ext.is_show_mc) {
            res.template_ext.is_show_mc = false;
            modified = true;
          }
          for (const directKey of [
            "recommend_fresh_info",
            "recommend_fresh_info_lite",
            "irregular_banner",
            "irregular_banner_dy",
            "new_user_zone",
            "new_user_zone_dy",
            "new_user_zone_v2",
            "old_user_zone",
            "old_user_zone_dy",
            "old_user_zone_v2",
            "ad_module"
          ]) {
            if (args.keep_subsidy && /fresh_info/i.test(directKey)) continue;
            if (directKey in res) {
              delete res[directKey];
              modified = true;
            }
          }
          if (!args.keep_subsidy) {
            for (const subKey of ["billion_subsidy_entrance", "billion_subsidy_entrance_dy", "billion_subsidy_entrance_lite"]) {
              if (subKey in res) {
                delete res[subKey];
                modified = true;
              }
            }
          }
          const keptDyKeys = new Set();
          const deletedDyKeys = new Set();
          if (res.dy_module && typeof res.dy_module === "object") {
            const isPromoDyKey = (name) => /irregular_banner|new_user_zone|old_user_zone|ad_module|jiyun|community_goods/i.test(String(name || ""));
            for (const dk of Object.keys(res.dy_module)) {
              if (!args.hide_timeline && isTimelineKey(dk)) { keptDyKeys.add(dk); continue; }
              if (args.keep_subsidy && !isPromoDyKey(dk) && !(args.hide_timeline && isTimelineKey(dk))) {
                if (isSubsidyOrDual(dk)) { keptDyKeys.add(dk); continue; }
                let rawVal = "";
                try { rawVal = JSON.stringify(res.dy_module[dk]) || ""; } catch (_) {}
                const hasSubsidyContent = rawVal.includes("百亿补贴") || /billion_subsidy|brand_activity|bybt/i.test(rawVal);
                const isTimelineContent = args.hide_timeline && rawVal.includes("拼小圈") && !rawVal.includes("百亿补贴");
                if (hasSubsidyContent && !isTimelineContent) { keptDyKeys.add(dk); continue; }
              }
              delete res.dy_module[dk];
              deletedDyKeys.add(dk);
              modified = true;
            }
          }
          if (Array.isArray(res.module_order)) {
            const dropModules = new Set([
              "irregular_banner_dy",
              "irregular_banner",
              "new_user_zone",
              "new_user_zone_dy",
              "new_user_zone_v2",
              "old_user_zone",
              "old_user_zone_dy",
              "old_user_zone_v2",
              "ad_module",
              "jiyun_entrance",
              "community_goods"
            ]);
            if (args.hide_icon_set) {
              dropModules.add("icon_set");
              dropModules.add("slide_icon_set");
              dropModules.add("icon_fold_zone");
            }
            if (!args.keep_subsidy) {
              dropModules.add("billion_subsidy_entrance");
              dropModules.add("billion_subsidy_entrance_dy");
              dropModules.add("billion_subsidy_entrance_lite");
              dropModules.add("recommend_fresh_info");
              dropModules.add("recommend_fresh_info_lite");
              dropModules.add("fresh_info");
              dropModules.add("maicai_entrance");
            }
            const beforeLen = res.module_order.length;
            res.module_order = res.module_order.filter((m) => {
              if (!m || !m.module_name) return false;
              const mn = String(m.module_name);
              if (keptDyKeys.has(mn)) return true;
              if (deletedDyKeys.has(mn)) return false;
              if (dropModules.has(mn)) return false;
              if (!args.keep_subsidy && isSubsidyOrDual(mn)) return false;
              return true;
            });
            if (res.module_order.length !== beforeLen) modified = true;
          }
          if (res.search_bar_hot_query && typeof res.search_bar_hot_query === "object") {
            res.search_bar_hot_query.hotqs = [];
            res.search_bar_hot_query.items = [];
            delete res.search_bar_hot_query.shade;
            res.search_bar_hot_query.title = "搜索商品";
            modified = true;
          }
        }
      }
    }

    // 4. 首页信息流瀑布流精准去显式广告卡
    else if (url.includes("/api/alexa/cells/hub/")) {
      if (args.clean_feed_ad && obj.data && Array.isArray(obj.data.goods_list)) {
        const before = obj.data.goods_list.length;
        obj.data.goods_list = obj.data.goods_list.filter((item) => {
          if (!item) return false;
          const d = item.data || {};
          if (item.need_ad_logo === true || d.need_ad_logo === true) return false;
          if (item.type !== undefined && item.type !== 0 && !d.goods_id) return false;
          if (item.card_type && item.card_type !== "goods" && /ad|banner|subject|marketing/i.test(String(item.card_type))) return false;
          return true;
        });
        if (obj.data.goods_list.length !== before) modified = true;
      } else {
        return $done({});
      }
    }

    // 5. 个人中心精简 (/api/philo/personal/hub 及 /elder) + 注入「去广告设置」入口
    else if (url.includes("/api/philo/personal/hub")) {
      if (args.clean_personal) {
        for (const k of [
          "monthly_card_entrance", "personal_center_style_v2_vo",
          "activity_section", "floating_window", "marketing_banner_vo",
          "irregular_banner", "new_user_zone", "recommend_header",
          "personal_banner"
        ]) {
          if (k in obj) { delete obj[k]; modified = true; }
          if (obj.result && k in obj.result) { delete obj.result[k]; modified = true; }
        }
        const target = obj.result || obj;
        if (target.icon_set && typeof target.icon_set === "object") {
          if ("icons" in target.icon_set) {
            delete target.icon_set.icons;
            modified = true;
          }
          if ("service_section" in target.icon_set) {
            delete target.icon_set.service_section;
            modified = true;
          }
          if (Array.isArray(target.icon_set.top_personal_icons) && target.icon_set.top_personal_icons.length > 0) {
            const junkNames = /(果园|牧场|视频|消消乐|短剧|火车票|买菜|抽奖|领现金|省钱月卡|大转盘|免单)/;
            target.icon_set.top_personal_icons = target.icon_set.top_personal_icons
              .filter((ic) => ic && !junkNames.test(String(ic.title || ic.name || "")))
              .map((ic) => {
                const copy = Object.assign({}, ic);
                delete copy.red_spot;
                delete copy.corner_flag;
                delete copy.sub_title;
                delete copy.badge;
                return copy;
              });
            modified = true;
          }
        }
        if (target.order_section && typeof target.order_section === "object") {
          for (const ok of ["banner", "order_banner", "promotion_banner", "marketing_tip", "foot_banner"]) {
            if (ok in target.order_section) {
              delete target.order_section[ok];
              modified = true;
            }
          }
        }
      }
      const pt = obj.result || obj;
      if (pt.icon_set && Array.isArray(pt.icon_set.third_personal_icons) &&
          !pt.icon_set.third_personal_icons.some((ic) => ic && ic.app_name === "pddpure_settings")) {
        pt.icon_set.third_personal_icons.push({
          title: "去广告设置", image: SET_ICON, link: SET_URL, log_sn: 99981, app_name: "pddpure_settings"
        });
        modified = true;
      }
    }

    // 6. 商品详情页、搜索页与订单列表去冗余推荐
    else if (url.includes("/api/oak/integration/render")) {
      if ("bottom_section_list" in obj) { delete obj.bottom_section_list; modified = true; }
      if (obj.ui && typeof obj.ui === "object") {
        if ("bottom_section" in obj.ui) { delete obj.ui.bottom_section; modified = true; }
        if (obj.ui.live_section && "float_info" in obj.ui.live_section) {
          delete obj.ui.live_section.float_info;
          modified = true;
        }
      }
      if (args.hide_ai && obj.control && typeof obj.control === "object" && "ai_entrance" in obj.control) {
        delete obj.control.ai_entrance;
        obj.control.ai_assistant_enable = false;
        modified = true;
      }
    } else if (url.includes("/api/aristotle/order_list_v")) {
      if (Array.isArray(obj.orders)) {
        for (const ord of obj.orders) {
          if (ord && Array.isArray(ord.order_buttons)) {
            for (const btn of ord.order_buttons) {
              if (btn && "order_growth_tip" in btn) {
                delete btn.order_growth_tip;
                modified = true;
              }
            }
          }
        }
      }
    } else if (url.includes("/order/")) {
      if ("marketing_banner_vo" in obj) { delete obj.marketing_banner_vo; modified = true; }
      if (obj.shipping && "banner_above_recommend" in obj.shipping) {
        delete obj.shipping.banner_above_recommend;
        modified = true;
      }
    } else if (/\/search(?:\?|$)/.test(url)) {
      if ("expansion" in obj) { delete obj.expansion; modified = true; }
    }

    return $done(modified ? { body: stringifySafe(obj) } : {});
  } catch (_) {
    return $done({});
  }

  // App 内「去广告设置」页面（本地生成，不经过拼多多服务器）
  function settingsPage(cfg) {
    const reply = (status, type, body) => {
      const headers = { "Content-Type": type, "Cache-Control": "no-store" };
      return IS_QX
        ? $done({ status: "HTTP/1.1 " + status + " OK", headers, body })
        : $done({ response: { status, headers, body } });
    };
    if (/\/pddpure\/reset/.test(url)) {
      wStore("", SET_KEY);
      return reply(200, "application/json; charset=utf-8", '{"ok":true}');
    }
    if (/\/pddpure\/save/.test(url)) {
      const m = url.match(/[?&]d=([^&#]+)/);
      let inc = {};
      try { inc = JSON.parse(decodeURIComponent((m && m[1]) || "") || "{}"); } catch (_) { return reply(400, "application/json; charset=utf-8", '{"ok":false}'); }
      wStore(JSON.stringify(normCfg(inc)), SET_KEY);
      return reply(200, "application/json; charset=utf-8", '{"ok":true}');
    }
    const D = JSON.stringify(cfg);
    const DF = JSON.stringify(DEFAULTS);
    const issues = REPO_URL + "/issues";
    const sw = (key, title, desc) => '<div class="row" data-k="' + key + '"><div><span>' + title + '</span><small>' + desc + '</small></div><div class="sw"></div></div>';
    const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>去广告设置</title><style>' +
      ':root{--bg:#f2f2f7;--card:#fff;--fg:#1c1c1e;--sub:#8e8e93;--line:#e5e5ea;--seg:#e3e3e8;--segon:#fff;--acc:#e02e24}' +
      '@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--fg:#f2f2f7;--sub:#98989f;--line:#38383a;--seg:#2c2c2e;--segon:#636366}}' +
      '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:var(--bg);color:var(--fg);font:16px -apple-system,"PingFang SC",sans-serif;padding:12px 16px calc(96px + env(safe-area-inset-bottom))}' +
      '.sec{font-size:13px;color:var(--sub);margin:18px 4px 8px}.sec:first-child{margin-top:6px}.card{background:var(--card);border-radius:12px;overflow:hidden}' +
      '.row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 16px}.row+.row,.row+.blk,.blk+.row{border-top:.5px solid var(--line)}.row span,.blk span{font-size:15px}.row small,.blk small{display:block;font-size:12px;color:var(--sub);margin-top:3px;line-height:1.4}' +
      '.sw{position:relative;flex:none;width:51px;height:31px;border-radius:16px;background:var(--line);transition:background .2s}.sw:after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:transform .2s}.on .sw{background:#34c759}.on .sw:after{transform:translateX(20px)}' +
      '.blk{padding:13px 16px}.seg{display:flex;margin-top:10px;padding:2px;border-radius:9px;background:var(--seg)}.seg button{flex:1;height:32px;border:0;border-radius:7px;background:transparent;color:var(--fg);font-size:13px;white-space:nowrap}.seg button.on{background:var(--segon);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}' +
      '.tip{padding:13px 16px;font-size:14px;line-height:1.6}.tip a{color:var(--acc);word-break:break-all}.tip button{margin-top:10px;height:32px;padding:0 12px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--fg);font-size:13px}' +
      '.note{font-size:12px;color:var(--sub);margin:10px 4px;line-height:1.5}#toast{position:fixed;left:50%;top:42%;transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;padding:10px 18px;border-radius:10px;font-size:14px;display:none;z-index:99;white-space:nowrap}' +
      '.bar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:10px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:var(--bg);border-top:.5px solid var(--line)}' +
      '.bar button{flex:1;height:46px;border:0;border-radius:12px;font-size:16px;font-weight:600}.save{background:var(--acc);color:#fff}.reset{background:var(--card);color:var(--fg)}' +
      '</style></head><body>' +
      '<div class="sec">首页</div><div class="card">' +
      sw("show_icons", "顶部横栏", "搜索框下面「限时秒杀 · 9块9特卖 …」那一排图标。打开：显示；关闭（默认）：不显示") +
      sw("show_subsidy", "「百亿补贴」专区", "横栏下面「百亿补贴 · 官方补贴 100%正品」那一块商品。打开：显示；关闭（默认）：不显示") +
      sw("show_timeline", "「拼小圈」动态入口", "独立控制首页「拼小圈 · 看看好友的动态」。关闭（默认）：彻底隐藏，不受百亿补贴或顶部横栏影响") +
      '<div class="blk"><span>顶部分类栏</span><small>「推荐 · 食品 · 水果 · 女装」那一排</small><div class="seg" id="topSeg"><button type="button" data-v="2">去掉图标（默认）</button><button type="button" data-v="1">只留推荐</button><button type="button" data-v="0">原样</button></div></div>' +
      '</div>' +
      '<div class="sec">商品页</div><div class="card">' +
      sw("show_ai", "右下角「问一问」按钮", "打开（默认）：显示 AI 助手按钮；关闭：不显示") +
      '</div>' +
      '<div class="sec">广告又出现了？</div><div class="card"><div class="tip">拼多多的广告有一部分走自己的加密长连接，本模块目前是<b>按 IP 拦截</b>的。如果又出现广告，可查一下未拦截的长连接 IP/域名并上报：<br><a href="' + issues + '">' + issues + '</a><br>仓库地址：<a href="' + REPO_URL + '">' + REPO_URL + '</a><br><button type="button" id="copy">复制 Issues 地址</button></div></div>' +
      '<div class="note">保存后把拼多多从后台划掉重新打开生效。所有开关统一在此页面控制，无需在 ' + CLIENT + ' 插件参数里重复配置。</div>' +
      '<div class="bar"><button type="button" class="reset" id="reset">恢复默认</button><button type="button" class="save" id="save">保存</button></div><div id="toast"></div>' +
      '<script>var S=' + D + ',DF=' + DF + ';' +
      'var rows=document.querySelectorAll(".row[data-k]"),segs=document.querySelectorAll("#topSeg button");' +
      'function r(){for(var i=0;i<rows.length;i++){rows[i].className=S[rows[i].getAttribute("data-k")]?"row on":"row"}for(var j=0;j<segs.length;j++){segs[j].className=String(S.top_opts)===segs[j].getAttribute("data-v")?"on":""}}' +
      'for(var i=0;i<rows.length;i++){rows[i].onclick=function(){var k=this.getAttribute("data-k");S[k]=!S[k];r()}}' +
      'for(var j=0;j<segs.length;j++){segs[j].onclick=function(){S.top_opts=Number(this.getAttribute("data-v"));r()}}r();' +
      'function toast(m){var t=document.getElementById("toast");t.textContent=m;t.style.display="block";setTimeout(function(){t.style.display="none"},1700)}' +
      'function req(u,cb){try{var x=new XMLHttpRequest();x.open("GET",u,true);x.timeout=8000;x.onload=function(){var j=null;try{j=JSON.parse(x.responseText)}catch(e){}cb(j)};x.onerror=x.ontimeout=function(){cb(null)};x.send()}catch(e){cb(null)}}' +
      'document.getElementById("save").onclick=function(){req("/pddpure/save?d="+encodeURIComponent(JSON.stringify(S))+"&t="+Date.now(),function(j){toast(j&&j.ok?"已保存，重开拼多多生效":"保存失败：' + CLIENT + ' 没接管这个页面")})};' +
      'var armed=0;document.getElementById("reset").onclick=function(){var b=this;if(!armed){armed=1;b.textContent="再点一次确认";setTimeout(function(){armed=0;b.textContent="恢复默认"},2500);return}' +
      'req("/pddpure/reset?t="+Date.now(),function(j){toast(j&&j.ok?"已恢复默认":"恢复失败：' + CLIENT + ' 没接管这个页面");if(j&&j.ok){S=JSON.parse(JSON.stringify(DF));r()}})};' +
      'document.getElementById("copy").onclick=function(){var u="' + issues + '";function ok(){toast("已复制")}function fb(){var ta=document.createElement("textarea");ta.value=u;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");ok()}catch(e){toast("复制失败，长按上面的地址复制")}document.body.removeChild(ta)}' +
      'if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(ok,fb)}else fb()};' +
      '</script></body></html>';
    return reply(200, "text/html; charset=utf-8", html);
  }
})();
