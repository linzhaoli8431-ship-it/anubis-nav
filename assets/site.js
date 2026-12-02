(function (root) {
  const DISCLAIMER = "页面/API 原样，未校正。数据仅供展示，不替代用户判断，也不构成投资建议。";
  const MARK = "anubis-nav-local-mark";
  const PAGES = {};
  const NAV = [
    ["home", "首页", ""],
    ["data", "数据", "shuju.html"],
    ["analysis", "解读", "fenxi/"],
    ["wenda", "问答", "wenda/"],
    ["members", "会员", "members/"],
    ["community", "社群", "shequn/"],
    ["video", "短视频", "duanshipin/"],
    ["widget", "组件", "widget/"]
  ];

  function siteRoot() {
    const nodes = document.querySelectorAll("script[src]");
    for (const node of nodes) {
      const src = node.getAttribute("src") || "";
      const i = src.indexOf("assets/site.js");
      if (i >= 0) return src.slice(0, i);
    }
    return "";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  function fmtMoney(n, digits = 0) {
    if (n == null || n === "未获取到" || Number.isNaN(Number(n))) return "未获取到";
    const abs = Math.abs(Number(n));
    const opts = abs >= 1000
      ? { maximumFractionDigits: digits, minimumFractionDigits: digits }
      : { maximumFractionDigits: 2 };
    return "$" + Number(n).toLocaleString("zh-CN", opts);
  }

  function fmtNum(n, digits = 2) {
    if (n == null || n === "未获取到" || Number.isNaN(Number(n))) return "未获取到";
    return Number(n).toLocaleString("zh-CN", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }

  function fmtPrice(n) {
    if (n == null || n === "未获取到" || Number.isNaN(Number(n))) return "未获取到";
    return Number(n).toLocaleString("zh-CN", { maximumFractionDigits: 8, minimumFractionDigits: 2 });
  }

  function fmtPct(n) {
    if (n == null || n === "未获取到" || Number.isNaN(Number(n))) return "未获取到";
    const v = Number(n);
    let text = v.toFixed(4).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
    if (!text.includes(".")) text += ".00";
    else if (text.split(".")[1].length === 1) text += "0";
    const sign = v > 0 ? "+" : "";
    return sign + text + "%";
  }

  function clsPct(n) {
    if (n == null || Number.isNaN(Number(n))) return "";
    return Number(n) >= 0 ? "up" : "down";
  }

  function shanghai(raw) {
    if (raw == null || raw === "") return "未获取到";
    const s = String(raw).trim();
    let ms = NaN;
    const clock = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (clock && /UTC\+8\s*$/.test(s)) {
      ms = Date.parse(`${clock[1]}T${clock[2]}:${clock[3]}:${clock[4] || "00"}+08:00`);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      return s + "（日期，上海时间 UTC+8）";
    } else {
      ms = Date.parse(s);
    }
    if (Number.isNaN(ms)) return esc(s);
    const fmt = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });
    return fmt.format(new Date(ms)).replace(/\//g, "-") + " 上海时间（UTC+8）";
  }

  function safeUrl(u) {
    return typeof u === "string" && /^https:\/\//.test(u) ? u : "";
  }

  function impliedQuote(data) {
    const rm = (data && data.ave_rm) || {};
    if (rm.pool_implied_price_usdt_per_rm == null) return null;
    const n = Number(rm.pool_implied_price_usdt_per_rm);
    if (Number.isNaN(n) || n === 0) return null;
    const snap = rm.main_snapshot || {};
    return {
      usdtPerRm: n,
      at: rm.pool_implied_at || snap.onchain_at || null,
      note: rm.pool_implied_note || "",
      source: snap.onchain_source || ""
    };
  }

  function change24(data) {
    const hourly = (((data || {}).klines || {}).hourly || {}).price_latest || {};
    if (hourly.change_24h_pct_derived != null && !Number.isNaN(Number(hourly.change_24h_pct_derived))) {
      return {
        pct: Number(hourly.change_24h_pct_derived),
        basis: hourly.change_24h_basis || "",
        label: "小时线收盘对收盘推算"
      };
    }
    const rm = (data || {}).ave_rm || {};
    if (rm.change_24h_pct != null && !Number.isNaN(Number(rm.change_24h_pct))) {
      return { pct: Number(rm.change_24h_pct), basis: rm.change_24h_note || "", label: "ave_rm.change_24h_pct" };
    }
    return null;
  }

  function sparkSvg(values) {
    if (!values || values.length < 2) return `<div class="spark-miss">近七日走势未获取到</div>`;
    const w = 96, h = 32, p = 2;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => {
      const x = p + i * (w - 2 * p) / (values.length - 1);
      const y = p + (1 - (v - min) / span) * (h - 2 * p);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    const up = values[values.length - 1] >= values[0];
    const color = up ? "#1b6b3d" : "#b42318";
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/></svg>`;
  }

  function sparkPoints(obj) {
    if (!obj || obj.status === "未获取到") return null;
    const pts = (obj.points || []).map((p) => Number(p.v)).filter((v) => !Number.isNaN(v));
    return pts.length >= 2 ? pts : null;
  }

  async function loadData() {
    const res = await fetch(siteRoot() + "data.json", { cache: "no-store" });
    if (!res.ok) throw new Error("读取 data.json 失败：" + res.status);
    return res.json();
  }

  function metaLine(data) {
    const meta = (data && data.meta) || {};
    const update = meta.page_update || {};
    const apiFrom = update.observed_from || (meta.api_window || {}).from || "";
    const apiTo = update.observed_to || (meta.api_window || {}).to || "";
    const bits = [
      `数据时区 ${meta.timezone || "Asia/Shanghai"}（UTC+8）`,
      meta.run_label || "",
      meta.makeup_note || "",
      apiFrom ? `本页更新抓取 ${shanghai(apiFrom)} 至 ${shanghai(apiTo)}` : ""
    ].filter(Boolean);
    return bits.join(" ｜ ");
  }

  function memberMarked() {
    try { return sessionStorage.getItem(MARK) === "1"; } catch (e) { return false; }
  }
  function markMember() {
    try { sessionStorage.setItem(MARK, "1"); } catch (e) { /* 私密模式可能拒绝写入 */ }
  }
  function clearMember() {
    try { sessionStorage.removeItem(MARK); } catch (e) { /* ignore */ }
  }

  function mount(active) {
    const base = siteRoot();
    const header = document.getElementById("site-header");
    const links = NAV.map(([key, label, href]) => {
      const current = key === active ? ` aria-current="page"` : "";
      return `<a href="${base}${href}"${current}>${label}</a>`;
    }).join("");
    const headerHtml = `
      <a class="skip" href="#content">跳到正文</a>
      <div class="topbar">
        <a class="brand" href="${base}">
          <span class="brand-mark">ANUBIS</span>
          <span class="brand-sub">公开数据 · SPARTAN OS</span>
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">菜单</button>
        <nav class="site-nav" id="site-nav">${links}</nav>
      </div>
      <p class="disclaimer-bar">${DISCLAIMER}</p>`;
    if (header) header.innerHTML = headerHtml;
    const btn = header && header.querySelector(".nav-toggle");
    const nav = header && header.querySelector(".site-nav");
    if (btn && nav) {
      btn.addEventListener("click", () => {
        const open = nav.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
    const footer = document.getElementById("site-footer");
    if (footer) {
      footer.classList.add("site-footer");
      footer.innerHTML = `
        <nav>
          <a href="${base}data.json">data.json</a>
          <a href="${base}02-anubis-data.json">02-anubis-data.json</a>
          <a href="${base}01-anubis-data.json">01-anubis-data.json</a>
          <a href="https://browser.anubispace.org" target="_blank" rel="noopener">Anubis 浏览器</a>
          <a href="https://linzhaoli8431-ship-it.github.io/spartan-os-data/" target="_blank" rel="noopener">Spartan OS 数据站</a>
          <a href="${base}短视频/index.md">短视频大纲索引</a>
        </nav>
        <p>${DISCLAIMER}</p>
        <p>版面用安努比斯的深色与金色，并借用 Spartan OS / Phalanx 的铜金和 Ave.ai 行情站的等宽数字。这里没有绘制非官方标志。</p>`;
    }
    if (!document.getElementById("consult-bar")) {
      const bar = document.createElement("aside");
      bar.id = "consult-bar";
      bar.className = "consult-bar";
      bar.innerHTML = `
        <p><strong>咨询</strong>微信未获取到。这里只打开占位表单。</p>
        <a class="btn" href="${base}zixun/">打开咨询</a>`;
      document.body.appendChild(bar);
    }
  }

  function bindConverter(rootEl, data) {
    if (!rootEl) return;
    const quote = impliedQuote(data);
    const note = rootEl.querySelector("[data-rate]");
    const usdt = rootEl.querySelector("[data-usdt]");
    const rm = rootEl.querySelector("[data-rm]");
    const outRm = rootEl.querySelector("[data-out-rm]");
    const outUsdt = rootEl.querySelector("[data-out-usdt]");
    if (!quote) {
      if (note) note.textContent = "换算用的池内隐含价未获取到。本页不使用写死汇率。";
      [usdt, rm].forEach((el) => { if (el) el.disabled = true; });
      return;
    }
    if (note) {
      note.textContent = `按池内隐含价 ${fmtPrice(quote.usdtPerRm)} USDT/RM 估算。观察 ${shanghai(quote.at)}。${quote.note || ""} 这不是成交报价，不含税，也不含滑点。来源：${quote.source || "data.json ave_rm.pool_implied_price_usdt_per_rm"}`;
    }
    const paint = () => {
      const u = usdt && usdt.value.trim() !== "" ? Number(usdt.value) : null;
      const r = rm && rm.value.trim() !== "" ? Number(rm.value) : null;
      if (outRm) {
        outRm.textContent = u == null ? "输入 USDT 数量后，这里显示对应的 RM。"
          : (Number.isNaN(u) ? "数量无法计算" : fmtPrice(u / quote.usdtPerRm) + " RM");
      }
      if (outUsdt) {
        outUsdt.textContent = r == null ? "输入 RM 数量后，这里显示对应的 USDT。"
          : (Number.isNaN(r) ? "数量无法计算" : fmtPrice(r * quote.usdtPerRm) + " USDT");
      }
    };
    if (usdt) usdt.addEventListener("input", paint);
    if (rm) rm.addEventListener("input", paint);
    paint();
  }

  function converterHtml() {
    return `
      <div class="converter">
        <label class="field">USDT 数量
          <input data-usdt inputmode="decimal" autocomplete="off" placeholder="例如 100" />
          <p class="out" data-out-rm></p>
        </label>
        <div class="swap-mark">↔</div>
        <label class="field">RM 数量
          <input data-rm inputmode="decimal" autocomplete="off" placeholder="例如 1" />
          <p class="out" data-out-usdt></p>
        </label>
      </div>
      <p class="note" data-rate>正在读取最新抓取价…</p>`;
  }

  function showError(err) {
    const host = document.getElementById("content") || document.querySelector("main");
    if (!host) return;
    const p = document.createElement("p");
    p.className = "err";
    p.textContent = err && err.message ? err.message : "数据加载失败";
    host.prepend(p);
  }

  function boot() {
    const body = document.body;
    mount(body.dataset.nav || body.dataset.page || "");
    const fn = PAGES[body.dataset.page];
    if (!fn) return;
    Promise.resolve(fn()).catch((err) => {
      const line = document.getElementById("metaLine");
      if (line) line.textContent = "数据加载失败";
      showError(err);
    });
  }

  root.AnubisSite = {
    DISCLAIMER,
    pages: PAGES,
    siteRoot,
    esc,
    fmtMoney,
    fmtNum,
    fmtPrice,
    fmtPct,
    clsPct,
    shanghai,
    safeUrl,
    impliedQuote,
    change24,
    sparkSvg,
    sparkPoints,
    loadData,
    metaLine,
    memberMarked,
    markMember,
    clearMember,
    bindConverter,
    converterHtml,
    mount,
    boot
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
