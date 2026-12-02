/* 可嵌入的 RM 价格组件。价格只读本站 data.json 的池内隐含价，不写死汇率。
   第三方页面通过本脚本的 src 推断 data.json 地址。 */
(function () {
  const script = document.currentScript;
  const src = (script && script.src) || "";
  const base = src.replace(/assets\/rm-widget\.js.*$/, "");

  function shanghai(raw) {
    if (raw == null || raw === "") return "未获取到";
    const ms = Date.parse(String(raw));
    if (Number.isNaN(ms)) return String(raw);
    const fmt = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    return fmt.format(new Date(ms)).replace(/\//g, "-") + " 上海时间（UTC+8）";
  }

  function paint(el, data, err) {
    const rm = (data && data.ave_rm) || {};
    const raw = rm.pool_implied_price_usdt_per_rm;
    const n = raw == null ? NaN : Number(raw);
    const hourly = (((data || {}).klines || {}).hourly || {}).price_latest || {};
    const chg = hourly.change_24h_pct_derived;
    const price = Number.isNaN(n) ? "未获取到" : n.toLocaleString("zh-CN", { maximumFractionDigits: 8, minimumFractionDigits: 2 });
    let chgText = "24小时 未获取到";
    let chgColor = "#5c564c";
    if (chg != null && !Number.isNaN(Number(chg))) {
      const v = Number(chg);
      let text = v.toFixed(4).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
      if (!text.includes(".")) text += ".00";
      chgText = "24小时 " + (v > 0 ? "+" : "") + text + "%（小时线推算）";
      chgColor = v >= 0 ? "#1b6b3d" : "#b42318";
    }
    const when = shanghai(rm.pool_implied_at);
    el.innerHTML = `
      <div style="font:600 11px/1.4 'Noto Sans SC','PingFang SC',sans-serif;letter-spacing:.14em;color:#7a5520">ANUBIS · RM</div>
      <div style="font:500 28px/1.1 'IBM Plex Mono',ui-monospace,monospace;color:#1c1914;margin:4px 0">${err ? "未获取到" : price}<span style="font-size:12px;color:#5c564c;margin-left:6px">USDT / RM</span></div>
      <div style="font:12px/1.4 'IBM Plex Mono',ui-monospace,monospace;color:${chgColor}">${err ? "" : chgText}</div>
      <div style="font:11px/1.4 'Noto Sans SC','PingFang SC',sans-serif;color:#5c564c;margin-top:4px">${err ? esc(err) : "池内隐含价 · " + when}</div>
      <a href="${base || "https://linzhaoli8431-ship-it.github.io/anubis-nav/"}" style="font:12px/1.4 'Noto Sans SC',sans-serif;color:#14635c">打开数据站</a>`;
  }

  function esc(s) {
    return String(s).replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
  }

  const el = document.getElementById("anubis-rm-price") || document.querySelector("[data-anubis-rm]");
  if (!el) return;
  el.style.display = "block";
  el.style.boxSizing = "border-box";
  el.style.background = "#ffffff";
  el.style.color = "#1c1914";
  el.style.border = "1px solid rgba(122,85,32,.28)";
  el.style.boxShadow = "0 8px 22px rgba(60,42,16,.06)";
  el.style.borderRadius = "14px";
  el.style.padding = "12px 14px";
  el.style.maxWidth = "320px";
  paint(el, null, "");
  fetch(base + "data.json", { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error("读取 data.json 失败");
      return r.json();
    })
    .then((data) => paint(el, data, ""))
    .catch(() => paint(el, null, "价格未获取到"));
})();
