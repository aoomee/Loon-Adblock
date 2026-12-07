/**
 * 黑料网去广告 Loon 响应净化脚本
 * 适配 https://heiliao.com / https://www.heiliao.com
 */
(function () {
  if (typeof $response === "undefined" || !$response || typeof $response.body !== "string") {
    $done({});
    return;
  }

  try {
    var headers = $response.headers || {};
    var contentType = "";
    for (var k in headers) {
      if (Object.prototype.hasOwnProperty.call(headers, k) && k.toLowerCase() === "content-type") {
        contentType = String(headers[k] || "");
        break;
      }
    }
    if (contentType && !/text\/html/i.test(contentType)) {
      $done({});
      return;
    }

    var body = $response.body;
    if (!body || !/<(?:!doctype|html|head|body)\b/i.test(body)) {
      $done({});
      return;
    }

    // 1. 关闭页面 SSP 广告总开关
    body = body.replace(/(window\.__SSP_ENABLED__\s*=\s*)true\b/g, "$1false");

    // 2. 删除带起止注释的广告、推广、公告、推荐轮播与评论区整块
    body = body.replace(
      /<!--\s*(顶部标签广告|详情推广按钮|重磅热瓜|官方公告|推荐轮播|评论区)\s+start\s*-->(?:(?!<!--\s*(?:顶部标签广告|详情推广按钮|重磅热瓜|官方公告|推荐轮播|评论区)\s+(?:start|end)\s*-->)[\s\S])*?<!--\s*\1\s+end\s*-->/gi,
      ""
    );

    // 3. 删除右下角评论回复悬浮入口（保留置顶按钮）
    body = body.replace(
      /<div\b[^>]*\bid=["']comment-notice-entry["'][^>]*>(?:<div\b[^>]*>(?:(?!<\/?div\b)[\s\S])*?<\/div\s*>|(?:(?!<\/?div\b)[\s\S]))*?<\/div\s*>/i,
      ""
    );

    // 4. 删除官方公告、最新入口、防失联、商务合作等独立 <blockquote>
    var bqTitleRe = /^(?:黑料网?最新入口|黑料网?官方公告|官方公告|重要公告|站内公告|官方通知|最新回家路?|防失联|防走丢)/;
    var bqStrongSignals = [
      "黑料网最新入口",
      "黑料网海外主站",
      "黑料网海外中转",
      "唯一官方商务合作",
      "telegram.me/nvfalao",
      "hlwi23.com",
      "heiliao88.com",
      "黑料司机站",
      "官方吃瓜圣地"
    ];
    body = body.replace(/<blockquote\b[^>]*>(?:(?!<\/?blockquote\b)[\s\S])*?<\/blockquote\s*>/gi, function (block) {
      if (/\bdetail-blockquote--official\b/i.test(block)) return "";
      if (/<(?:video|iframe)\b|\bdplayer\b/i.test(block)) return block;
      var plain = block.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!plain || plain.length > 3000) return block;
      var cleanHead = plain.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, "");
      if (bqTitleRe.test(cleanHead)) return "";
      var lower = (block + " " + plain).toLowerCase();
      var hits = 0;
      for (var i = 0; i < bqStrongSignals.length; i++) {
        if (lower.indexOf(bqStrongSignals[i]) !== -1) {
          hits++;
          if (hits >= 2) return "";
        }
      }
      return block;
    });

    // 5. 清空静态 HTML/JSON 中的播放器片头/暂停/片尾广告数组
    body = body.replace(
      /(&quot;|&#34;|&#x22;|")((?:pre|post|pause)_ads)\1\s*:\s*\[(?=\s*\{)/gi,
      "$1$2$1:[],$1loon_unused_$2$1:["
    );

    // 6. 在 player.js 初始化前同步清理 .dplayer[config] 广告字段
    body = body.replace(
      /(<script\b[^>]*?\ssrc\s*=\s*['"][^'"]*\/static\/v4\/__base\/js\/player\.js(?:\?[^'"]*)?['"][^>]*>)/gi,
      "<script>document.querySelectorAll('.dplayer[config]').forEach(function(el){try{var c=JSON.parse(el.getAttribute('config'));var ch=false;['pre_ads','post_ads','pause_ads'].forEach(function(k){if(Array.isArray(c[k])&&c[k].length){c[k]=[];ch=true;}});if(ch)el.setAttribute('config',JSON.stringify(c));}catch(e){}});</script>$1"
    );

    // 7. 预标记 APP 提示段与关键词段（兼容行内嵌套标签且不跨段）
    body = body.replace(
      /<p(\s[^<>]*)?>(?=\s*(?:<(?!\/?p\b)[^<>]+>\s*)*视频播放缓冲慢[？?]\s*(?:<(?!\/?p\b)[^<>]+>\s*)*画质不够清晰[？?]\s*(?:<(?!\/?p\b)[^<>]+>\s*)*下载黑料网\s*APP)/gi,
      "<p data-loon-app-tip$1>"
    );
    body = body.replace(
      /<p(\s[^<>]*)?>(?=\s*(?:<(?!\/?p\b)[^<>]+>\s*)*关键词\s*[：:]\s*(?:<(?!\/?p\b)[^<>]+>\s*)*#)/gi,
      "<p data-loon-keywords$1>"
    );

    // 8. 注入逐条隔离的清理样式与全局兜底脚本（兼容 SPA/异步挂载）
    var cssRules = [
      ".category-nav--sidebar>.nav-item:has(.nav-child a[href*='.ngazdwbw.cc']):has(.nav-child a[href*='.bqaiygzk.cc'])",
      ".category-nav--sidebar>.nav-item:has(.nav-child a[href$='/NVFALAO']):has(.nav-child a[href$='/hlwn1_com'])",
      ".category-nav--sidebar>.nav-item:has(>a[href='/archives/114481/'])",
      ".drawer-func>[data-menu-name^='黑料官方']",
      ".drawer-func>[data-menu-name='黑料最新回家路']",
      ".drawer-func>[data-menu-name='唯一商务']",
      ".sidemenu__list>.drawer-address-card",
      ".drawer-address-card",
      ".xqbj-footer .footer-desc",
      ".xqbj-footer .footer-list",
      ".xqbj-footer .footer-link>a:is([href='/archives/39668/'],[href='/archives/8146/'],[href='/archives/38757/'],[href$='/NVFALAO'])",
      ".home-faq-item:has(.home-faq-answer a[href='https://x.com/heiliao0'])",
      ".ssp-placement",
      "[data-ssp-slot-key]",
      ".component-advertises",
      ".component-advertises-0",
      ".component-advertises-1",
      ".addbox",
      "[aria-label='广告']",
      ".slider-banners:has([data-slot='float'])",
      ".slider-banners:has(img[src*='/icon-slider-close.png'])",
      "a[data-event='ad_click']",
      "a[rel~='sponsored']",
      ".pgx-slot",
      ".list-sec-top:has(>.pgx-slot:only-child)",
      ".detail-promo-actions",
      ".detail-promo-actions .detail-blockquote__btn--primary",
      "html body .detail-page .detail-blockquote--official",
      ".detail-blockquote--official",
      ".detail-blockquote:has(.detail-blockquote__btn--primary)",
      ".detail-blockquote__item:has(a[href*='.ngazdwbw.cc'])",
      ".detail-blockquote__item:has(a[href*='.bestebft.cc'])",
      ".detail-blockquote__item:has(a[href*='.bqaiygzk.cc'])",
      ".editormd-preview > blockquote:has(a[href*='hlwi23.com'])",
      ".editormd-preview > blockquote:has(a[href*='heiliao88.com'])",
      ".editormd-preview > blockquote:has(a[href*='telegram.me/NVFALAO'])",
      "a[href*='.ngazdwbw.cc']",
      "a[href*='.bestebft.cc']",
      "a[href*='.bqaiygzk.cc']",
      "[data-loon-notice]",
      ".editormd-preview > p[data-loon-app-tip]",
      ".editormd-preview > p:has(>a:only-child[href*='.ngazdwbw.cc'])",
      ".editormd-preview > p:has(>a:only-child[href*='.bestebft.cc'])",
      ".editormd-preview > p:has(>a:only-child[href*='.bqaiygzk.cc'])",
      ".editormd-preview [data-loon-related]",
      ".editormd-preview [data-loon-keywords]",
      ".editormd-preview > p[data-loon-keywords] ~ p:has(>a:only-child[href*='/archives/'])",
      ".editormd-preview > p[data-loon-keywords] ~ p:has(>a:only-child[href*='/archives/']) + p:has(>img:only-child)",
      ".editormd-preview > .article-tags",
      ".detail-hot-gossip",
      "#detail-comment",
      "#comment-bar",
      "html body .float_buttom > .float_reply",
      "#comment-notice-entry",
      "#comment-notice-modal",
      ".relation:has(#relationSwiper)"
    ];
    var styleTag =
      "<style id='loon-heiliao-clean'>" +
      cssRules.join("{display:none!important}") +
      "{display:none!important}</style>";

    var runtimeScript =
      "<script id='loon-heiliao-runtime'>(function(){" +
      "var currentPopup=null;" +
      "function closeActivePopup(){" +
      "var group=document.querySelector('.component-advertises');" +
      "if(!group)return;" +
      "var close=group.querySelector('.van-popup[role=dialog]:not(.hidden) .close-img > img.on-dialog-close, .van-popup[role=dialog]:not(.hidden) .on-dialog-close');" +
      "if(!close){currentPopup=null;return;}" +
      "if(close===currentPopup||close.closest('a'))return;" +
      "currentPopup=close;close.click();" +
      "}" +
      "var noticeTitleRe=/^(?:黑料网?最新入口|黑料网?官方公告|官方公告|重要公告|站内公告|官方通知|最新回家路?|防失联|防走丢)/;" +
      "var signals=['海外主站','海外中转','回家地址','回家路','永久域名','永久地址','永久入口','最新域名','最新地址','备用域名','备用地址','防走丢','防失联','官方群','吃瓜群','商务合作','唯一商务','官方tg','官方 tg','telegram','t.me/','x.com/heiliao','收藏本页','邮箱获取','官方app','官方 app','hlwi23.com','heiliao88.com','黑料司机站'];" +
      "var cardSelector='blockquote,.detail-blockquote,.detail-blockquote__item,.home-notice,.notice-card,.official-notice,[class*=notice],[class*=official],[class*=announce],[class*=bulletin],[class*=address-card]';" +
      "function hasSignal(text){var low=text.toLowerCase();for(var i=0;i<signals.length;i++){if(low.indexOf(signals[i])!==-1)return true;}return false;}" +
      "function isSafeToHide(el){if(!el||el.nodeType!==1)return false;if(el.matches('html,body,main,article,.editormd-preview,.content-wrap,.detail-content'))return false;if(el.querySelector('.editormd-preview,.dplayer,video'))return false;return true;}" +
      "function cleanNotices(scope){" +
      "if(!scope||!scope.querySelectorAll)return;" +
      "scope.querySelectorAll(cardSelector).forEach(function(el){" +
      "if(!el.isConnected||el.hasAttribute('data-loon-notice')||!isSafeToHide(el))return;" +
      "if(el.classList.contains('detail-blockquote--official')){el.setAttribute('data-loon-notice','');el.remove();return;}" +
      "var words=(el.textContent||'').replace(/\\s+/g,' ').trim();" +
      "if(!words||words.length>1500)return;" +
      "var head=words.replace(/^[^\\u4e00-\\u9fa5A-Za-z0-9]+/,'');" +
      "var isQuote=el.tagName==='BLOCKQUOTE'||el.classList.contains('detail-blockquote');" +
      "if(noticeTitleRe.test(head)&&(isQuote||hasSignal(words))){el.setAttribute('data-loon-notice','');el.remove();}" +
      "});}" +
      "function cleanArticle(root){" +
      "cleanNotices(root);" +
      "root.querySelectorAll('p').forEach(function(p){" +
      "var words=(p.textContent||'').replace(/\\s+/g,' ').trim();" +
      "if((words.indexOf('视频播放缓冲慢')===0&&words.indexOf('下载黑料网')!==-1)||((words==='官方App下载地址'||words==='立即下载官方 APP'||words==='立即下载官方APP')&&p.querySelector('a'))){p.remove();return;}" +
      "if(!/^关键词[ 　]*[：:][ 　]*#/.test(words))return;" +
      "p.setAttribute('data-loon-keywords','');" +
      "var cur=p.nextElementSibling;" +
      "while(cur&&cur.tagName==='P'&&cur.children.length===1){" +
      "var fc=cur.firstElementChild;" +
      "if(fc.tagName==='A'&&(fc.getAttribute('href')||'').indexOf('/archives/')!==-1&&cur.textContent.trim()===fc.textContent.trim()){" +
      "cur.setAttribute('data-loon-related','');" +
      "var pic=cur.nextElementSibling;" +
      "if(pic&&pic.tagName==='P'&&pic.children.length===1&&pic.firstElementChild.tagName==='IMG'&&!pic.textContent.trim()){pic.setAttribute('data-loon-related','');cur=pic.nextElementSibling;continue;}" +
      "cur=cur.nextElementSibling;continue;}break;}" +
      "});}" +
      "function cleanAll(){closeActivePopup();cleanNotices(document);document.querySelectorAll('.editormd-preview').forEach(cleanArticle);}" +
      "var timer=null;function schedule(){closeActivePopup();if(timer)return;timer=setTimeout(function(){timer=null;cleanAll();},60);}" +
      "function init(){if(!document.body)return;cleanAll();new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-open']});window.addEventListener('pageshow',function(){currentPopup=null;cleanAll();});}" +
      "if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init,{once:true});}else{init();}" +
      "})();</script>";

    if (/<\/head\s*>/i.test(body)) {
      body = body.replace(/<\/head\s*>/i, styleTag + runtimeScript + "</head>");
    } else {
      body = styleTag + runtimeScript + body;
    }

    $done({ body: body });
  } catch (e) {
    $done({});
  }
})();
