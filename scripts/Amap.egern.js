// Amap.egern.js — 高德地图全版本兼容去广告脚本（完整内置 Kelee updatable.jq 与 search_poi_detail.jq 逻辑）
// 兼容所有版本 Egern / Surge / Loon（不依赖 response_jq），含 64 位长整数无损解析与异常放行兜底
(() => {
  const url = (typeof $request !== "undefined" && $request && $request.url) || "";
  const rawBody = (typeof $response !== "undefined" && $response && $response.body) || "";
  if (typeof rawBody !== "string" || rawBody.length < 2) {
    $done({});
    return;
  }

  const HAS_BIGINT_RE = /\d{16}/;
  const JSON_TOKEN_BIGINT_RE = /"[^"\\]*(?:\\.[^"\\]*)*"|(-?\d{16,})(?!\s*[.eE\d])/g;
  const BIGINT_UNQUOTE_RE = /"__AMAP_BI_(-?\d{16,})__"/g;
  let hasBigInt = false;

  function parseSafe(str) {
    if (!HAS_BIGINT_RE.test(str)) return JSON.parse(str);
    const safe = str.replace(JSON_TOKEN_BIGINT_RE, (m, num) => {
      if (num) { hasBigInt = true; return `"__AMAP_BI_${num}__"`; }
      return m;
    });
    return JSON.parse(safe);
  }
  function stringifySafe(obj) {
    const out = JSON.stringify(obj);
    return hasBigInt ? out.replace(BIGINT_UNQUOTE_RE, "$1") : out;
  }
  function isObj(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function delKeys(obj, keys) {
    if (!isObj(obj)) return false;
    let hit = false;
    for (let i = 0; i < keys.length; i++) {
      if (Object.prototype.hasOwnProperty.call(obj, keys[i])) {
        delete obj[keys[i]];
        hit = true;
      }
    }
    return hit;
  }
  function editJsonField(holder, fn) {
    if (!isObj(holder) || typeof holder.value !== "string") return false;
    let inner;
    try { inner = parseSafe(holder.value); } catch (_) { return false; }
    if (!isObj(inner)) return false;
    if (fn(inner)) {
      holder.value = stringifySafe(inner);
      return true;
    }
    return false;
  }

  // 1. /ws/shield/frogserver/aocs/updatable/1
  function handleUpdatable(root) {
    if (!isObj(root.data)) return false;
    const d = root.data;
    let changed = delKeys(d, [
      "adStatementConfig", "adCustomerRetainArchitecture", "adImEntryConfig", "adVenueConfig", "adPerfSwitch",
      "EndNaviC3AdCard", "infoCpcReport", "hotsaleConfig", "marketing_resource_config", "coupon_risk_asac",
      "commonCouponSceneLog", "sug_coupon_opt", "giftEntryConfig", "splashscreen", "SplashScreenControl",
      "splashview_config", "feedback_banner", "TrainOrderBanner", "nearby_business_popup",
      "shortcut_popup_frequency", "tel_retention_popup", "hotel_activity", "taxi_activity", "hotel_privilege",
      "sportsActivityConfig", "activity_qingke_contry_control", "920bestwishes", "free_ride",
      "homepage_resource_config", "home_message_guide", "hotel_tipsicon", "sur_bar", "nearby_map_entry_guide",
      "comment_info", "small_biz_index", "small_biz_fun", "setpagesearch", "wallet"
    ]);
    if (isObj(d.custom_consultdata) && "widget_guide" in d.custom_consultdata) {
      delete d.custom_consultdata.widget_guide;
      changed = true;
    }
    if (editJsonField(d.sportsGroupConfig, (o) => delKeys(o, ["group_banner"]))) changed = true;
    if (editJsonField(d.sportsRouteConfig, (o) => delKeys(o, ["group_banner"]))) changed = true;
    if (editJsonField(d.his_input_tip, (o) => {
      delKeys(o, ["channel_zhitiao"]);
      o.his_recommend_bangdan = 0;
      if (!isObj(o.nearby_hotword)) o.nearby_hotword = {};
      o.nearby_hotword.search_detail = 0;
      return true;
    })) changed = true;
    if (editJsonField(d.navi_end, (o) => delKeys(o, ["operator_btns"]))) changed = true;
    if (editJsonField(d.engine_render, (o) => delKeys(o, ["can_show_advert", "advert_note_num"]))) changed = true;
    if (editJsonField(d.detail_config, (o) => {
      delKeys(o, ["shelf_coupon_refresh"]);
      o.isGoodsShelfPerfV2 = 0;
      o.NearbySearchOptimization = 0;
      if (!isObj(o.poiDetailScreenCacheConfig)) o.poiDetailScreenCacheConfig = {};
      o.poiDetailScreenCacheConfig.secondScreenAnchorModule = "";
      if (!isObj(o.poiDetailScreenCacheOtherConfig)) o.poiDetailScreenCacheOtherConfig = {};
      o.poiDetailScreenCacheOtherConfig.secondScreenAnchorModule = "";
      return true;
    })) changed = true;
    if (editJsonField(d.amap_basemap_config, (o) => delKeys(o, [
      "splash", "ai_splash", "ipSquare_window_video_config",
      "usercenter_lottery_switch", "coins_lottery", "coins_wish",
      "newYearLotteryTips", "mileage_coin_scene", "licheng_coin_mine_entry",
      "member_grabbing", "vip_checkout_welfare_dialog_config", "task_poi_card_coupon_switch",
      "jay_act", "pointExchangeCenter", "pointExchangeGoCommentUrl",
      "batchCheckIn", "batchCheckIn_new", "fireworks",
      "fireworkFeatureCodes", "setFireworksNightMode", "fireworks_click_change_night",
      "2024greetingTofireworks", "greeting_widget_switch", "newYearSystemScreenRecordListenSwitch",
      "ugcActivityH5", "study_create_url", "asset_space_pilot",
      "ipSquare_goods_tab_desc", "vip_member_config", "recently_activity",
      "business_position", "carLogos", "voiceLogos",
      "increase_product_name_account", "invite_poi_share_pic", "block_increase_product_detail_share_button",
      "mainIcon", "mainBubble", "blueBar",
      "presetWord", "homepage_tabguide", "suit_set_popup",
      "pop_selection", "ipsqure_free_pop_hours", "desk_card_footprint_check_in",
      "desk_card_searchtool", "arLayerDialogConfig", "geochoBackConfirmDialogConfig",
      "followGuidePopupConfig", "growth_bubble_guide_config", "bottom_login_guide_config",
      "frequent_location_login_guide_config", "login_guide_show_rules", "show_landmark_exploration_card",
      "reachFrequency", "reachTaskFrequency", "msgbox_show_popwindow",
      "aiqs_pull_up_guide", "new_aiqs_pull_up_guide", "full_screen_guide_video_config",
      "ai_guideo_video_map", "feature_guide_switch", "geoechoGuideLottieConfig",
      "level_page_slide", "level_page_tips", "garage_top_button",
      "ThemeSquareSwiperCanJumpUrlList"
    ]))) changed = true;
    if (editJsonField(d.navi_cloud, (o) => {
      delKeys(o, [
        "long_trip_service_coupon", "long_trip_service_coupon_enter", "long_trip_service_coupon_links",
        "QQMusicVipText", "QQMusicMembershipVoice", "ETCGuide", "etc_banner", "music_config",
        "music_sdk_recommend_title", "music_ai_guide_fatigue", "music_ai_next_login_rate", "music_source",
        "DownloadQQplayerSDK", "voicePlayground", "route_search_Starbucks", "Starbucksfinish",
        "H5guidelottie", "route_search_guide_lottie", "via_result_bottomtext", "planHomeGuideConfig",
        "energy_add_plate_list", "operation_consumer_bubble", "bubble_priority", "desk_card_commute",
        "consumeAfterPopup_days", "Rescue_popup_service", "smart_drive_tips", "city_drive_tips",
        "BackCar", "customized_navigation", "TabRecommend", "newTabRecommendSwitch",
        "ExtremelyRecommendCount", "tab_recommend_filter", "tab_recommend_switch_third_schema",
        "dropby_scroll", "gas_path_bubble", "carowner", "operation_chat_add_group", "noInternetCardSwitch"
      ]);
      o.end_auto_foot_explore = 0;
      o.ExtremelyRecommendCount = 0;
      return true;
    })) changed = true;
    if (editJsonField(d.taxi, (o) => {
      delKeys(o, [
        "denghuo_ad", "banner_picture_url", "carpool_city", "carpool_intercity",
        "intercity_index_page_header", "skin_show", "hq_112background",
        "chauffeurBannerSort", "hitch_other_tab", "hitch_other_tab_v2",
        "dache_toolbox_promo", "dache_toolbox_marketing", "dache_toolbox_remote",
        "dache_toolbox_carpool", "dache_toolbox_chauffeur",
        "PaymentOneClickLayerInfo", "s_reward_center_config",
        "taxi_personal_virtual_gold_url", "student_url", "student_icon",
        "student_title", "student_describe", "chauffeurTabKingToolConfig_left",
        "chauffeurTabBubbleText", "discount_bubble", "coupon_traction_bubble_v3",
        "intercity_entrance_tag", "long-dis_preferential", "taxi_shortcut_manager",
        "vip_88_guide_fatigue", "vip-h5", "taxi_commercialization",
        "isUseChauffeurNewMarketingSlot", "operation_module_render_new",
        "retainPopupDiscount", "taxi_coupon_entry_new",
        "thailandCouponRedirectAimap", "isChauffeurUseNewCouponCenter",
        "chauffeurComboCouponSwitch", "couponNewStyleV730", "is_favorable_show",
        "taxi_personal_virtual_gold", "taxi_personal_virtual_gold_title",
        "student_entry", "unionvip_white_list", "premium_customer_card_config",
        "chauffeurTabKingToolConfig_alternative", "chauffeurTabKingToolConfig_right",
        "chauffeur_fatigue_config", "hitch_101_popup_polling", "ChauffeurViaPoisConfig",
        "driveDiversionCardHitchTab", "pinzhi_daoliu", "CancelRetentionTec",
        "intercity_atmosphere_config", "carpool_waiting_config"
      ]);
      o.recommend_point_optimization = 0;
      o.recommend_point_service_overview = 0;
      o.end_point_optimization = 0;
      o.hitch_way_point_nav_default = 0;
      return true;
    })) changed = true;
    const KEEP_SHELF = new Set(["enhanceIMQuestions", "platformCustomerCommonModule", "platformCustomerComplianceInfo", "evaluateVO"]);
    if (editJsonField(d.poi_folder_modules, (o) => {
      let hit = false;
      for (const k of ["folder_modules", "newFolderModules"]) {
        if (Array.isArray(o[k])) {
          const next = o[k].filter((x) => KEEP_SHELF.has(x));
          if (next.length !== o[k].length) { o[k] = next; hit = true; }
        }
      }
      return hit;
    })) changed = true;
    if (editJsonField(d.favorites_info, (o) => { o.nearby_picture_on = 0; o.nearby_picture_distance = 0; return true; })) changed = true;
    if (editJsonField(d.container_isolation, (o) => { o.nearby_feed_poi_card_v2_multi_img = 0; return true; })) changed = true;
    if (editJsonField(d.nore_rec, (o) => { o.recommend = 0; return true; })) changed = true;
    if (editJsonField(d.engine_eyrie, (o) => delKeys(o, ["poi_area_bubble"]))) changed = true;
    if (editJsonField(d.WIA, (o) => delKeys(o, ["orgGuideVideoConfig"]))) changed = true;
    return changed;
  }

  // 2. /ws/shield/dsp/profile/index/nodefaasv3
  function handleMine(root) {
    if (!isObj(root.data)) return false;
    const d = root.data;
    let changed = delKeys(d, ["tipData", "wallet"]);
    if (Array.isArray(d.cardList)) {
      const keepCards = new Set(["MineNewFootprintCard", "MineNewBEntranceCardV4", "MineNewBEntranceCardV3"]);
      const keep1 = new Set([7, 8, 10, 17]);
      const keep2 = new Set([32, 4, 9, 16, 14]);
      const before = d.cardList.length;
      d.cardList = d.cardList.filter((c) => isObj(c) && keepCards.has(c.dataKey));
      if (d.cardList.length !== before) changed = true;
      for (const c of d.cardList) {
        if (c.dataKey === "MineNewBEntranceCardV4" && isObj(c.content)) {
          if (Array.isArray(c.content.entranceList_1)) {
            const n1 = c.content.entranceList_1.filter((x) => isObj(x) && keep1.has(x.id));
            if (n1.length !== c.content.entranceList_1.length) { c.content.entranceList_1 = n1; changed = true; }
          }
          if (Array.isArray(c.content.entranceList_2)) {
            const n2 = c.content.entranceList_2.filter((x) => isObj(x) && keep2.has(x.id));
            if (n2.length !== c.content.entranceList_2.length) { c.content.entranceList_2 = n2; changed = true; }
          }
        }
      }
    }
    return changed;
  }

  // 3. /ws/shield/scene/recommend
  function handleSceneRecommend(root) {
    if (!isObj(root.data)) return false;
    let changed = delKeys(root.data, ["shadingWords"]);
    const def = root.data.toolsRecommend && root.data.toolsRecommend.data && root.data.toolsRecommend.data.default;
    if (Array.isArray(def)) {
      const keepIds = new Set([102, 103, 106, 151]);
      const next = def.filter((x) => isObj(x) && keepIds.has(x.id));
      if (next.length !== def.length) {
        root.data.toolsRecommend.data.default = next;
        changed = true;
      }
    }
    return changed;
  }

  // 4. /ws/opc/tools/list
  function handleToolsList(root) {
    if (!isObj(root.data) || !Array.isArray(root.data.category)) return false;
    let changed = false;
    for (const cat of root.data.category) {
      if (!isObj(cat) || !Array.isArray(cat.tools)) continue;
      const next = [];
      for (const t of cat.tools) {
        if (isObj(t)) {
          if (t.id === "547" || t.id === 547) { changed = true; continue; }
          if ("tips" in t) { delete t.tips; changed = true; }
        }
        next.push(t);
      }
      if (next.length !== cat.tools.length) cat.tools = next;
    }
    return changed;
  }

  // 5. /ws/c3frontend/af-search/search
  function handleAfSearch(root) {
    const list = root.data && root.data.modules && root.data.modules.quickLink && root.data.modules.quickLink.data && root.data.modules.quickLink.data.list;
    if (!Array.isArray(list)) return false;
    let changed = false;
    for (const item of list) {
      if (isObj(item) && isObj(item.badge) && "text" in item.badge && item.badge.text !== "") {
        item.badge.text = "";
        changed = true;
      }
    }
    return changed;
  }

  // 6. /ws/boss/car/order/content_info
  function handleCarContentInfo(root) {
    const ld = root.data && root.data.lubanData;
    if (!isObj(ld)) return false;
    let changed = delKeys(ld, ["skin", "kingToolBoxBubble", "popup"]);
    const KEEP_TOOLS = new Set([
      "dache_toolbox_GDIntercity", "dache_toolbox_hitch", "dache_toolbox_chauffeur",
      "dache_toolbox_quality", "dache_toolbox_charterCar"
    ]);
    if (isObj(ld.kingToolSort) && Array.isArray(ld.kingToolSort.dataList)) {
      for (const item of ld.kingToolSort.dataList) {
        if (isObj(item) && isObj(item.biz) && Array.isArray(item.biz.kingToolIdList)) {
          const next = item.biz.kingToolIdList.filter((id) => KEEP_TOOLS.has(id));
          if (next.length !== item.biz.kingToolIdList.length) { item.biz.kingToolIdList = next; changed = true; }
        }
      }
    }
    if (isObj(ld.kingToolBox) && Array.isArray(ld.kingToolBox.dataList)) {
      const next = ld.kingToolBox.dataList.filter((item) => isObj(item) && isObj(item.biz) && KEEP_TOOLS.has(item.biz.id));
      if (next.length !== ld.kingToolBox.dataList.length) { ld.kingToolBox.dataList = next; changed = true; }
    }
    return changed;
  }

  // 7. /ws/amap/hitch/passenger/content_info
  function handleHitch(root) {
    return isObj(root.data) && isObj(root.data.lubanData) ? delKeys(root.data.lubanData, ["banner"]) : false;
  }

  // 8. /ws/amc/server/conv/raise_list
  function handleRaiseList(root) {
    if (!isObj(root.data) || !Array.isArray(root.data.dataList)) return false;
    const next = root.data.dataList.filter((item) => isObj(item) && (Object.prototype.hasOwnProperty.call(item, "categoryId") || (isObj(item.data) && item.data.id === "M_100007")));
    if (next.length !== root.data.dataList.length) {
      root.data.dataList = next;
      return true;
    }
    return false;
  }

  // 9. /ws/shield/search_business/process/middleLayer/sug
  function handleSug(root) {
    if (!Array.isArray(root.tip_list)) return false;
    const next = root.tip_list.filter((x) => isObj(x) && isObj(x.tip) && (x.tip.task_tag === "common_content_general" || x.tip.task_tag === "sp"));
    if (next.length !== root.tip_list.length) {
      root.tip_list = next;
      return true;
    }
    return false;
  }

  // 10. /ws/shield/search/poi/detail (完整移植 search_poi_detail.jq 白名单裁剪)
  const KEEP_POI_MODULES = new Set([
    "baseInfo", "poiDetailCommonConfig", "navbarMore", "backToTop", "poiDetailBottomBar",
    "poiMapModule", "anchor", "reSortContentAndSimilar", "comprehensiveEditEntrance", "functionZone",
    "poiTipBar", "floatTelButton", "footer_tel_button", "footer_retain_button",
    "attractGalleryInfo", "combineReviews", "evaluateVO", "reviews", "inviteReview",
    "seriousPublicExperience", "societyPublicExperience", "poiDetailRankUpCard", "travelGuideAndQa",
    "poiDetailAQModule", "AIStreetTips", "expertNote", "recommend_food", "shopNews", "mallNews", "shopBaseCase",
    "wikiInfo", "wikiInfoBelow", "poiDetailNote", "poiDetailWikiAndLOI",
    "human_traffic", "floorGuideGbf", "houseEvaluationInfo", "residentialOwnersVO", "realtorRealStep",
    "houseOfficeInfo", "houseOfficeService", "houseOfficeBrandIntroduction", "houseOfficeNotice",
    "newHouseDetailInfo", "house_apart_info", "scenic_mustplay", "hotelGraphicDetail", "homestayGraphicDetail",
    "hotelFacilities", "hotelMustRead", "shoppingMallEvent",
    "enhanceIMQuestions", "enhanceCustomerServicePoiModule", "aiAgentFooterBar", "imBottomGuide",
    "enhanceCustomerServiceFixedBottom", "shopBasePerson", "shopServiceBffvo", "service_process",
    "shopCourseList", "poiDetailJobList", "jobRec", "shop_vip_card", "shopStdActivity",
    "privateSphereChannel", "kaShopService", "ka_not_enter", "company1688Info", "thirdparty_info",
    "expressEntryCard", "poi_intercept", "aiAgentEntry", "commonAiAgent", "poiCardAiAgentEntryV2",
    "storeDirections", "shopFindWayGuide",
    "shopQualifications", "businessQualifications", "legal_document", "home_legal_document",
    "rec_legal_document", "business_scope", "governmentInformation", "official_account",
    "merchantSettlement", "shop_settlement",
    "scenic_ticket", "movieBookingShelf", "hotelRooms", "ktvBookingShelf",
    "venueBookingShelfModule", "reserveShelf", "DinnerBottomBar", "poiDetailAppointmentRegister"
  ]);
  function filterRefs(arr) {
    if (!Array.isArray(arr)) return false;
    const next = arr.filter((el) => typeof el !== "string" || KEEP_POI_MODULES.has(el));
    if (next.length !== arr.length) {
      arr.length = 0;
      for (let i = 0; i < next.length; i++) arr.push(next[i]);
      return true;
    }
    return false;
  }
  function handlePoiDetail(root) {
    if (!isObj(root.data)) return false;
    const d = root.data;
    let changed = false;
    const wc = d.modules && d.modules.combineReviews && d.modules.combineReviews.data && d.modules.combineReviews.data.write_comment;
    if (delKeys(wc, ["btnRightTag", "title"])) changed = true;
    if (isObj(d.regions)) {
      for (const rk of Object.keys(d.regions)) {
        if (filterRefs(d.regions[rk])) changed = true;
      }
    }
    if (isObj(d.modules)) {
      for (const mk of Object.keys(d.modules)) {
        if (!KEEP_POI_MODULES.has(mk)) {
          delete d.modules[mk];
          changed = true;
        }
      }
    }
    if (isObj(d.meta) && filterRefs(d.meta.half_hidden_modules)) changed = true;
    const userObj = d.modules && d.modules.baseInfo && d.modules.baseInfo.data && d.modules.baseInfo.data.user;
    if (delKeys(userObj, ["userLocRgeo", "homeInfo", "companyInfo"])) changed = true;
    const anchorItems = d.modules && d.modules.anchor && d.modules.anchor.data && d.modules.anchor.data.items;
    if (Array.isArray(anchorItems)) {
      const next = anchorItems.filter((it) => isObj(it) && Array.isArray(it.anchor) && it.anchor.some((a) => typeof a === "string" && KEEP_POI_MODULES.has(a)));
      if (next.length !== anchorItems.length) { d.modules.anchor.data.items = next; changed = true; }
    }
    const swipeList = d.modules && d.modules.poiDetailCommonConfig && d.modules.poiDetailCommonConfig.data &&
      d.modules.poiDetailCommonConfig.data.swipeUpPanelConfig && d.modules.poiDetailCommonConfig.data.swipeUpPanelConfig.swipeUpPanelTextList;
    if (Array.isArray(swipeList)) {
      const next = swipeList.filter((it) => {
        if (isObj(it) && Array.isArray(it.modulesMap)) {
          return it.modulesMap.some((m) => typeof m === "string" && KEEP_POI_MODULES.has(m));
        }
        return true;
      });
      if (next.length !== swipeList.length) {
        d.modules.poiDetailCommonConfig.data.swipeUpPanelConfig.swipeUpPanelTextList = next;
        changed = true;
      }
    }
    return changed;
  }

  // 11. /ws/smartui/near_recommend
  function handleNearRecommend(root) {
    return isObj(root.data) ? delKeys(root.data, ["operation_activity"]) : false;
  }

  try {
    const obj = parseSafe(rawBody);
    if (!isObj(obj)) { $done({}); return; }
    let changed = false;
    if (url.includes("/ws/shield/frogserver/aocs/updatable/1")) changed = handleUpdatable(obj);
    else if (url.includes("/ws/shield/dsp/profile/index/nodefaasv3")) changed = handleMine(obj);
    else if (url.includes("/ws/shield/scene/recommend")) changed = handleSceneRecommend(obj);
    else if (url.includes("/ws/opc/tools/list")) changed = handleToolsList(obj);
    else if (url.includes("/ws/c3frontend/af-search/search")) changed = handleAfSearch(obj);
    else if (url.includes("/ws/boss/car/order/content_info")) changed = handleCarContentInfo(obj);
    else if (url.includes("/ws/amap/hitch/passenger/content_info")) changed = handleHitch(obj);
    else if (url.includes("/ws/amc/server/conv/raise_list")) changed = handleRaiseList(obj);
    else if (url.includes("/ws/shield/search_business/process/middleLayer/sug")) changed = handleSug(obj);
    else if (url.includes("/ws/shield/search/poi/detail")) changed = handlePoiDetail(obj);
    else if (url.includes("/ws/smartui/near_recommend")) changed = handleNearRecommend(obj);
    $done(changed ? { body: stringifySafe(obj) } : {});
  } catch (_) {
    $done({});
  }
})();
