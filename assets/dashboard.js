(function (root) {
  const S = () => root.AnubisSite;
  const A = () => root.AnubisAnomaly;

  function srcNote(source, time, extra) {
    const s = S();
    const bits = [];
    const url = s.safeUrl(source);
    if (url) bits.push(`<a href="${s.esc(url)}" target="_blank" rel="noopener">来源</a>`);
    else if (source) bits.push(s.esc(source));
    if (time) bits.push(s.esc(s.shanghai(time)));
    if (extra) bits.push(s.esc(extra));
    if (!bits.length) return "";
    return `<div class="note" style="margin:0">${bits.join(" ｜ ")}</div>`;
  }

  function fmtFeeNum(n) {
    const s = S();
    if (n == null || Number.isNaN(Number(n))) return "未获取到";
    const v = Number(n);
    const abs = Math.abs(v);
    let d = 2;
    if (abs > 0 && abs < 0.000001) d = 9;
    else if (abs < 0.0001) d = 8;
    else if (abs < 0.01) d = 6;
    else if (abs < 1) d = 5;
    return s.fmtNum(v, d);
  }

  function gasCell(c) {
    const s = S();
    const g = c.gas || {};
    const parts = [];
    const ex = g.explorer;
    if (ex) {
      if (ex.status === "未获取到") {
        parts.push(`<div class="cross-metric">链上 gas 价：未获取到${srcNote(ex.source, ex.as_of || ex.fetched_at, ex.reason || "")}</div>`);
      } else if (ex.model === "gwei") {
        parts.push(`<div class="cross-metric">慢 ${s.fmtNum(ex.slow, 2)} / 平均 ${s.fmtNum(ex.average, 2)} / 快 ${s.fmtNum(ex.fast, 2)} gwei${srcNote(ex.source, ex.as_of, ex.unit || "gwei")}</div>`);
      } else if (ex.model === "polygon_gasstation_v2") {
        parts.push(`<div class="cross-metric">标准 maxFee ${fmtFeeNum(ex.standard_maxFee)} / 预估 baseFee ${fmtFeeNum(ex.estimatedBaseFee)} gwei（Gas Station 文档口径）${srcNote(ex.source, ex.as_of, "maxPriorityFee " + fmtFeeNum(ex.standard_maxPriorityFee))}</div>`);
      } else if (ex.model === "gasoracle_raw_unlabeled_unit") {
        parts.push(`<div class="cross-metric">ProposeGasPrice ${s.esc(ex.ProposeGasPrice)}（接口未标注单位，未换算）${srcNote(ex.source, ex.as_of, "Safe/Fast " + ex.SafeGasPrice + " ｜ suggestBaseFee " + ex.suggestBaseFee)}</div>`);
      } else if (ex.model === "tron_energy_bandwidth") {
        parts.push(`<div class="cross-metric">能量/带宽模型：getEnergyFee=${s.esc(ex.getEnergyFee)}，getTransactionFee=${s.esc(ex.getTransactionFee)}（原样，未换算）${srcNote(ex.params_source, ex.params_fetched_at, "")}</div>`);
      } else {
        parts.push(`<div class="cross-metric">链上 gas：已获取但未分类${srcNote(ex.source, ex.as_of || ex.fetched_at, ex.note || "")}</div>`);
      }
    }
    const fee = g.chainspect_avg_tx_fee;
    if (fee) {
      if (fee.status === "未获取到") {
        parts.push(`<div class="cross-metric">Chainspect 平均交易费：未获取到${srcNote(fee.source, fee.page_observed_at, fee.reason || "")}</div>`);
      } else {
        const tok = fee.native_token ? (" " + fee.native_token) : "（页面未给出 tokens 字段）";
        const usd = fee.usd_value != null ? (" ／ $" + fmtFeeNum(fee.usd_value)) : "";
        parts.push(`<div class="cross-metric">平均交易费 ${fmtFeeNum(fee.native_value)}${s.esc(tok)}${usd}${srcNote(fee.source, fee.page_observed_at, "Chainspect avgTxFee，不是 gas price")}</div>`);
      }
    }
    return parts.length ? parts.join("") : "未获取到";
  }

  function tpsCell(c) {
    const s = S();
    if (c.name === "Anubis") {
      if (c.tps_official_status === "未获取到" || c.tps == null) {
        return `官方未获取到<div class="note" style="margin:0">推算 ${s.fmtNum(c.tps_derived, 2)}（${s.esc(c.tps_derived_formula || "日交易数/86400")}）</div>${srcNote(c.tps_derived_source, c.tps_derived_fetched_at || c.tps_derived_as_of, c.tps_derived_as_of || "")}`;
      }
      return s.fmtNum(c.tps, 2);
    }
    if (c.tps != null) {
      const chg = c.tps_change_1h_pct != null ? ` ｜ <span class="${s.clsPct(c.tps_change_1h_pct)}">${s.fmtPct(c.tps_change_1h_pct)}</span>` : "";
      return `${s.fmtNum(c.tps, 2)}<div class="note" style="margin:0">${s.esc(c.tps_kind || "")}${chg}。1 小时变化不拿来做日环比异常标记。</div>${srcNote(c.tps_source, c.tps_as_of)}`;
    }
    return `未获取到${c.tps_official_reason ? srcNote(c.tps_source, c.tps_as_of, c.tps_official_reason) : ""}`;
  }

  function shortAddr(a) {
    if (!a || String(a).length < 12) return a || "—";
    const t = String(a);
    return t.slice(0, 6) + "…" + t.slice(-4);
  }

  function hourLabel(t) {
    if (!t) return "";
    const m = String(t).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    return m ? `${m[2]}-${m[3]} ${m[4]}:${m[5]}` : String(t);
  }

  function drawCandles(canvas, candles) {
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 800;
    const cssH = canvas.clientHeight || 320;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (!candles || !candles.length) return;
    const pad = { l: 64, r: 12, t: 16, b: 36 };
    const w = cssW - pad.l - pad.r;
    const h = cssH - pad.t - pad.b;
    const highs = candles.map((c) => Number(c.h));
    const lows = candles.map((c) => Number(c.l));
    const min = Math.min(...lows);
    const max = Math.max(...highs);
    const span = max - min || 1;
    const yOf = (v) => pad.t + (1 - (v - min) / span) * h;
    const slot = w / candles.length;
    ctx.strokeStyle = "rgba(214,178,94,0.2)";
    ctx.fillStyle = "#b3aa98";
    ctx.font = "11px sans-serif";
    for (let i = 0; i <= 4; i++) {
      const val = min + (span * i) / 4;
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(cssW - pad.r, y);
      ctx.stroke();
      ctx.fillText(val.toFixed(2), 4, y + 4);
    }
    candles.forEach((c, i) => {
      const o = Number(c.o), hgt = Number(c.h), l = Number(c.l), cl = Number(c.c);
      const x = pad.l + slot * i + slot / 2;
      const up = cl >= o;
      ctx.strokeStyle = ctx.fillStyle = up ? "#8fd0a4" : "#e58b7a";
      ctx.beginPath();
      ctx.moveTo(x, yOf(hgt));
      ctx.lineTo(x, yOf(l));
      ctx.stroke();
      const top = yOf(Math.max(o, cl));
      const bot = yOf(Math.min(o, cl));
      const bw = Math.max(2, slot * 0.55);
      ctx.fillRect(x - bw / 2, top, bw, Math.max(1, bot - top));
    });
    ctx.fillStyle = "#b3aa98";
    const lastIdx = candles.length - 1;
    [0, Math.floor(lastIdx / 2), lastIdx].forEach((i, idx, arr) => {
      const text = hourLabel(candles[i].time_utc8 || candles[i].date);
      const tw = ctx.measureText(text).width;
      let x = pad.l + slot * i + slot / 2 - tw / 2;
      if (idx === 0) x = pad.l;
      if (idx === arr.length - 1) x = cssW - pad.r - tw;
      ctx.fillText(text, x, cssH - 12);
    });
  }

  function o2Html(data) {
    const s = S();
    const tax = data.o2_tax || {};
    const tier = tax.current_tier || {};
    const header = tax.ave_header_tax || {};
    const audit = tax.ave_audit_tax || {};
    const mech = tax.mechanism_from_phalanx_not_live_tier || {};
    const chain = tax.onchain_rm_view || {};
    const buy = chain.buyFeeRatio || {};
    const fee = chain.feeRatio || {};
    const prec = chain.PRECISION || {};
    const sell = chain.sellFeeRatio || {};
    return `
      <section class="card wide section-gap" id="o2">
        <h2>O2 税档</h2>
        <div class="hint">官方当前档位和链上只读方法分开写。链上比值不叫官方活档。</div>
        <p><span class="label">官方当前档位</span><br /><span class="value">${s.esc(tier.status || "未获取到")}</span></p>
        <p class="note">${s.esc(tier.reason || "")}</p>
        <p class="note">Ave 页眉税率（沿用快照，不是官方当前税档）：买入 ${header.buy_pct != null ? s.esc(header.buy_pct) + "%" : "未获取到"} ／ 卖出 ${header.sell_pct != null ? s.esc(header.sell_pct) + "%" : "未获取到"}。时间 ${s.esc(s.shanghai(header.at))}。${s.esc(header.fallback_note || "")}</p>
        <p class="note">Ave AUDIT（不是官方当前税档）：买入 ${audit.buy_pct != null ? s.esc(audit.buy_pct) + "%" : "未获取到"} ／ 卖出 ${audit.sell_pct != null ? s.esc(audit.sell_pct) + "%" : "未获取到"}。${s.esc(audit.note || "")} ${s.esc(audit.fallback_note || "")}</p>
        <p class="note">链上只读方法（${s.esc(chain.kind || "onchain_view")}，不是官方当前税档）。buyFeeRatio raw=${s.esc(buy.raw)}，div_PRECISION_pct=${s.esc(buy.raw == null ? "未获取到" : buy.div_PRECISION_pct)}。feeRatio raw=${s.esc(fee.raw)}，div_PRECISION_pct=${s.esc(fee.raw == null ? "未获取到" : fee.div_PRECISION_pct)}。PRECISION raw=${s.esc(prec.raw)}。sellFeeRatio：${s.esc(sell.status || "未获取到")}。观察 ${s.esc(s.shanghai(chain.observed_at))}。${s.esc(chain.note || "")}</p>
        <p class="note">Phalanx 机制说明（不是当前档位）：${s.esc(mech.trigger || "未获取到")}。来源 ${s.safeUrl(mech.source) ? `<a href="${s.esc(mech.source)}" target="_blank" rel="noopener">${s.esc(mech.source)}</a>` : "未获取到"}。观察 ${s.esc(s.shanghai(mech.observed_at))}。</p>
      </section>`;
  }

  function crossHtml(data, judged) {
    const s = S();
    const a = A();
    const cross = data.cross_chain || {};
    const rows = (cross.chains || []).map((c) => {
      const spark = (c.tvl_spark || []).map((p) => Number(p.v));
      const proj = c.projects || {};
      return `<tr>
        <td>${s.esc(c.display_name || c.name)}</td>
        <td class="num">${s.fmtMoney(c.tvl_usd)}${a.anomalyMarker(judged.byId, "tvl:" + c.name)}${srcNote(c.tvl_source, c.tvl_as_of, "")}</td>
        <td class="num ${s.clsPct(c.tvl_change_1d_pct)}">${s.fmtPct(c.tvl_change_1d_pct)}</td>
        <td>${s.sparkSvg(spark.length >= 2 ? spark : null)}</td>
        <td>${tpsCell(c)}${a.anomalyMarker(judged.byId, "tps:" + c.name)}</td>
        <td>${gasCell(c)}${a.anomalyMarker(judged.byId, "gas-price:" + c.name)}${a.anomalyMarker(judged.byId, "gas-fee:" + c.name)}</td>
        <td class="num">${proj.count != null ? s.fmtNum(proj.count, 0) : "未获取到"}${a.anomalyMarker(judged.byId, "projects:" + c.name)}</td>
      </tr>`;
    }).join("");
    const overview = (data.bridge || {}).defillama_overview || {};
    const proto = overview.protocol_anubis_bridge || {};
    const chart = ((data.sparklines || {}).bridge_volume || {});
    const last = (chart.points || [])[(chart.points || []).length - 1];
    return `
      <section class="card wide section-gap" id="cross">
        <h2>跨链对比</h2>
        <p class="hint">TVL 用 DefiLlama 日切。TPS、Gas 和交易费的来源、单位不同，不能当成同一个数来比。其他链的桥流量若没有发布，就写未获取到，不算异常。</p>
        ${a.anomalyListHtml(judged.items)}
        <div class="bridge-strip">
          <div class="line">桥日切序列最新 ${last ? s.fmtMoney(last.v) + "（" + s.esc(last.t || "") + "）" : "未获取到"}${a.anomalyMarker(judged.byId, "bridge-chart")}</div>
          <div class="line">汇总 24h ${s.fmtMoney(overview.total24h_usd)}，1 日变化 ${s.fmtPct(overview.change_1d_pct_aggregate)}${a.anomalyMarker(judged.byId, "bridge-agg")}</div>
          <div class="line">协议 ${s.esc(proto.name || "Anubis Bridge")} 24h ${s.fmtMoney(proto.total24h_usd)}，1 日变化 ${s.fmtPct(proto.change_1d_pct)}${a.anomalyMarker(judged.byId, "bridge-proto")}</div>
        </div>
        <div class="scroll">
          <table class="cross-table">
            <thead><tr><th>链</th><th class="num">TVL</th><th class="num">较前日</th><th>近七日 TVL</th><th>TPS</th><th>Gas / 交易费</th><th class="num">生态项目数</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="7">未获取到</td></tr>`}</tbody>
          </table>
        </div>
        <p class="note">${s.esc(a.anomalyRulesNote())}</p>
      </section>`;
  }

  function chartHtml(data) {
    const s = S();
    const hourly = ((data.klines || {}).hourly) || {};
    const hourAll = hourly.candles || [];
    const hourWin = hourAll.slice(-(hourly.chart_window_bars || 72));
    const gaps = hourly.gap_details || [];
    const gapText = gaps.length
      ? gaps.map((g) => `${g.from || ""} → ${g.to || ""}`).join("；")
      : "未获取到";
    const rows = hourWin.slice(-12).reverse().map((c) => `<tr>
      <td>${s.esc(String(c.time_utc8 || "").replace(" UTC+8", ""))} 上海时间（UTC+8）</td>
      <td class="num">${s.fmtPrice(c.o)}</td>
      <td class="num">${s.fmtPrice(c.h)}</td>
      <td class="num">${s.fmtPrice(c.l)}</td>
      <td class="num">${s.fmtPrice(c.c)}</td>
      <td class="num">${c.vol != null ? s.fmtNum(c.vol, 2) : "未获取到"}</td>
    </tr>`).join("");
    return `
      <section class="card wide section-gap">
        <h2>RM 小时 K 线</h2>
        <p class="hint">时间轴为上海时间（UTC+8）。最后一根若数据标明未走完，就不是完整小时。</p>
        <canvas class="kline" id="kline" height="320"></canvas>
        <p class="note">图中 ${hourWin.length} 根，接口共 ${hourly.candle_count != null ? hourly.candle_count : hourAll.length} 根。缺口：${s.esc(gapText)}。来源 ${s.esc(hourly.source_label || hourly.api_url || "未获取到")}。抓取 ${s.esc(s.shanghai(hourly.fetched_at))}。</p>
        <div class="scroll">
          <table>
            <thead><tr><th>时间</th><th class="num">开</th><th class="num">高</th><th class="num">低</th><th class="num">收</th><th class="num">量</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="6">未获取到</td></tr>`}</tbody>
          </table>
        </div>
      </section>`;
  }

  function communityHtml(data) {
    const s = S();
    const community = data.community || {};
    const xFeed = data.x_feed || {};
    const xPostRows = (xFeed.posts || []).map((p) => `<tr>
      <td>${p.handle ? "@" + s.esc(p.handle) : s.esc(p.author || "未获取到")}<div class="note" style="margin:0">${s.esc(s.shanghai(p.time_shanghai || p.time))}</div></td>
      <td>${s.esc(p.summary_zh || "未获取到")}</td>
      <td class="num">赞 ${p.likes != null ? s.fmtNum(p.likes, 0) : "未获取到"} ｜ 转发 ${p.reposts != null ? s.fmtNum(p.reposts, 0) : "未获取到"}</td>
      <td>${s.safeUrl(p.url) ? `<a href="${s.esc(p.url)}" target="_blank" rel="noopener">原帖</a>` : "未获取到"}</td>
    </tr>`).join("");
    const xRows = (community.x_accounts || []).map((acc) => `<tr>
      <td>${s.safeUrl(acc.profile_url) ? `<a href="${s.esc(acc.profile_url)}" target="_blank" rel="noopener">@${s.esc(acc.handle)}</a>` : s.esc(acc.handle || "未获取到")}</td>
      <td class="num">${acc.followers == null ? s.esc(acc.status || "未获取到") : s.fmtNum(acc.followers, 0)}</td>
      <td>${s.esc(acc.growth_status || "增长未获取到")}</td>
    </tr>`).join("");
    const tgRows = (community.telegram || []).map((g) => `<tr>
      <td>${s.safeUrl(g.url) ? `<a href="${s.esc(g.url)}" target="_blank" rel="noopener">${s.esc(g.title || g.handle)}</a>` : s.esc(g.title || "未获取到")}</td>
      <td>${s.esc(g.kind || "未获取到")}</td>
      <td class="num">${g.members != null ? s.fmtNum(g.members, 0) : "未获取到"}</td>
    </tr>`).join("");
    const discord = community.discord || {};
    return `
      <section class="card wide section-gap">
        <h2>X 上已抓到的帖</h2>
        <p class="hint">${s.esc(xFeed.note || "")} 观察 ${s.esc(s.shanghai(xFeed.observed_at))}。</p>
        <div class="scroll"><table>
          <thead><tr><th>作者</th><th>摘要</th><th class="num">互动</th><th>链接</th></tr></thead>
          <tbody>${xPostRows || `<tr><td colspan="4">未获取到</td></tr>`}</tbody>
        </table></div>
      </section>
      <section class="card wide section-gap">
        <h2>公开社群快照</h2>
        <div class="scroll"><table>
          <thead><tr><th>X 账号</th><th class="num">粉丝</th><th>增长</th></tr></thead>
          <tbody>${xRows || `<tr><td colspan="3">未获取到</td></tr>`}</tbody>
        </table></div>
        <div class="scroll section-gap"><table>
          <thead><tr><th>Telegram</th><th>类型</th><th class="num">人数</th></tr></thead>
          <tbody>${tgRows || `<tr><td colspan="3">未获取到</td></tr>`}</tbody>
        </table></div>
        <p class="note">Discord：${s.esc(discord.status || "未获取到")}。${s.esc(discord.reason || "")}</p>
      </section>`;
  }

  function reservesText(res) {
    const s = S();
    if (Array.isArray(res)) {
      return res.map((r) => `${s.fmtNum(r.amount, 4)} ${r.symbol || ""}`.trim()).join(" ＋ ") || "未获取到";
    }
    if (res && typeof res === "object") {
      return Object.entries(res).map(([k, v]) => `${s.fmtNum(v, 4)} ${k}`).join(" ＋ ");
    }
    return "未获取到";
  }

  function poolUsd(p) {
    const s = S();
    if (p.implied_tvl_usd_usdt_peg1 != null) return s.fmtMoney(p.implied_tvl_usd_usdt_peg1);
    if (p.implied_tvl_usd != null) return s.fmtMoney(p.implied_tvl_usd);
    if (p.full_usd && p.full_usd.status) return s.esc(p.full_usd.status);
    return "未获取到";
  }

  function poolsHtml(data) {
    const s = S();
    const pools = data.top10_pools || {};
    const dex = pools.dex_volume_defillama || {};
    const rows = (pools.items || []).map((p) => {
      const href = p.address ? `https://browser.anubispace.org/address/${p.address}` : "";
      return `<tr>
        <td>${s.esc(p.rank)} ${s.esc(p.pair || "未获取到")}</td>
        <td class="mono">${href ? `<a href="${href}" target="_blank" rel="noopener">${s.esc(shortAddr(p.address))}</a>` : "未获取到"}</td>
        <td>${s.esc(reservesText(p.reserves))}</td>
        <td class="num">${poolUsd(p)}</td>
        <td class="num">${p.lp_holders != null ? s.fmtNum(p.lp_holders, 0) : "未获取到"}<div class="note" style="margin:0">${s.esc(p.lp_holders_status || "")}</div></td>
      </tr>`;
    }).join("");
    return `
      <section class="card wide section-gap" id="pools">
        <h2>流动性池</h2>
        <p class="hint">${s.esc(pools.usd_note || "")} 工厂 ${s.esc(pools.factory || "未获取到")}，全部交易对数量 ${pools.allPairsLength != null ? s.fmtNum(pools.allPairsLength, 0) : "未获取到"}。观察 ${s.esc(s.shanghai(pools.observed_from))} 至 ${s.esc(s.shanghai(pools.observed_to))}。</p>
        <p class="note">全链 DEX 24h ${s.fmtMoney(dex.total24h)}，1 日变化 ${s.fmtPct(dex.change_1d)}，7 日 ${s.fmtMoney(dex.total7d)}。来源 ${s.safeUrl(dex.source) ? `<a href="${s.esc(dex.source)}" target="_blank" rel="noopener">DefiLlama</a>` : "未获取到"}，抓取 ${s.esc(s.shanghai(dex.fetched_at))}。</p>
        <div class="scroll"><table>
          <thead><tr><th>池</th><th>地址</th><th>储备</th><th class="num">已发布美元口径</th><th class="num">LP 持有</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5">未获取到</td></tr>`}</tbody>
        </table></div>
      </section>`;
  }

  function whalesHtml(data) {
    const s = S();
    const top = ((data.whales || {}).top50) || {};
    const rows = (top.items || []).map((w) => {
      const names = (w.implementations || []).map((im) => im.name).filter(Boolean).join("、");
      const label = [w.name, names].filter(Boolean).join(" · ");
      const href = s.safeUrl(w.explorer);
      let chg = "未获取到";
      let cls = "";
      if (w.change_rm != null && w.change_rm !== "未获取到" && !Number.isNaN(Number(w.change_rm))) {
        const n = Number(w.change_rm);
        cls = s.clsPct(n);
        chg = (n > 0 ? "+" : "") + s.fmtNum(n, 6);
      }
      return `<tr>
        <td class="num">${s.esc(w.rank)}</td>
        <td>${s.esc(w.kind || "未获取到")}${label ? `<div class="note" style="margin:0">${s.esc(label)}</div>` : ""}</td>
        <td class="mono">${href ? `<a href="${s.esc(href)}" target="_blank" rel="noopener">${s.esc(shortAddr(w.address))}</a>` : s.esc(shortAddr(w.address))}</td>
        <td class="num">${s.fmtNum(w.rm, 4)}</td>
        <td class="num">${w.share_pct != null ? s.fmtNum(w.share_pct, 4) + "%" : "未获取到"}</td>
        <td class="num ${cls}">${chg}<div class="note" style="margin:0">${s.esc(w.change_status || "")}</div></td>
      </tr>`;
    }).join("");
    const tape = (data.whales || {}).ave_tape || {};
    const transfers = (data.whales || {}).explorer_rm_transfers || {};
    const big = transfers.largest_in_latest_50 || {};
    return `
      <section class="card wide section-gap" id="whales">
        <h2>大户持仓（前五十）</h2>
        <p class="hint">${s.esc(top.note || "")} 持有人 ${top.holders_count != null ? s.fmtNum(top.holders_count, 0) : "未获取到"}，总供应 ${top.total_supply_rm != null ? s.fmtNum(top.total_supply_rm, 4) : "未获取到"} RM。观察 ${s.esc(s.shanghai(top.observed_at))}。</p>
        <p class="note">Ave 成交带：${s.esc(tape.status || "未获取到")}。${s.esc(tape.reason || "")} 最近一页转账最大一笔 ${big.rm != null ? s.fmtNum(big.rm, 4) + " RM" : "未获取到"}，时间 ${s.esc(s.shanghai(big.time || transfers.observed_at))}。</p>
        <div class="scroll"><table>
          <thead><tr><th class="num">#</th><th>类型</th><th>地址</th><th class="num">持仓 RM</th><th class="num">占比</th><th class="num">已发布变化</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="6">未获取到</td></tr>`}</tbody>
        </table></div>
      </section>`;
  }

  function historyHtml(data) {
    const s = S();
    const sparks = data.sparklines || {};
    const blocks = ["rm_price", "tvl", "bridge_volume", "tps"].map((key) => {
      const series = sparks[key] || {};
      const rows = (series.points || []).map((p) => `<tr><td>${s.esc(p.t || p.as_of || "")}</td><td class="num">${s.fmtNum(p.v, 4)}</td><td>${s.esc(s.shanghai(p.as_of))}</td></tr>`).join("");
      return `<h3>${s.esc(key)}</h3><p class="note">${s.esc(series.note || series.kind || series.formula || series.status || "")}</p>
        <div class="scroll"><table><thead><tr><th>点</th><th class="num">数值</th><th>时间</th></tr></thead><tbody>${rows || `<tr><td colspan="3">${s.esc(series.status || "未获取到")}</td></tr>`}</tbody></table></div>`;
    }).join("");
    const gas = sparks.gas || {};
    const height = sparks.height || {};
    const tax = sparks.o2_tax || {};
    return `
      <section class="card wide section-gap" id="history">
        <h2>已发布历史序列</h2>
        <p class="hint">下面只列 data.json 的 sparklines。没有序列的项保持未获取到，不补点。</p>
        ${blocks}
        <p class="note">Gas 序列：${s.esc(gas.status || "未获取到")}。${s.esc(gas.reason || "")}</p>
        <p class="note">区块高度序列：${s.esc(height.status || "未获取到")}。${s.esc(height.reason || "")}</p>
        <p class="note">O2 税档序列：${s.esc(tax.status || "未获取到")}。${s.esc(tax.reason || "")}</p>
      </section>`;
  }

  function conflictsHtml(data) {
    const s = S();
    const items = data.unreconciled_conflicts || [];
    if (!items.length) return `<section class="card wide section-gap"><h2>未调和说明</h2><p>未获取到</p></section>`;
    return `<section class="card wide section-gap"><h2>数据文件里的未调和说明</h2><ul>${items.map((t) => `<li>${s.esc(t)}</li>`).join("")}</ul></section>`;
  }

  function render(el, data, opts) {
    const s = S();
    const scope = (opts && opts.scope) || "public";
    const judged = A().judgeCrossChain(data);
    const rm = data.ave_rm || {};
    const snap = rm.main_snapshot || {};
    const tvl = (data.anubis_tvl || {}).defillama_chain_anubis || {};
    const dash = (data.anubis_tvl || {}).spartan_dashboard_daily || {};
    const phalanx = (data.anubis_tvl || {}).phalanx_printed_tvl_usd || {};
    const chg = s.change24(data);
    const quote = s.impliedQuote(data);
    const hourly = ((data.klines || {}).hourly) || {};
    const price7 = (hourly.price_latest || {}).change_7d_pct_derived;
    const cards = `
      <div class="grid">
        <section class="card">
          <div class="label">池内隐含价</div>
          <div class="value">${quote ? s.fmtPrice(quote.usdtPerRm) : "未获取到"}</div>
          <p class="note">USDT/RM。${s.esc(s.shanghai(quote && quote.at))}。GeckoTerminal USDT/RM ${snap.geckoterminal_usdt_per_rm != null ? s.fmtPrice(snap.geckoterminal_usdt_per_rm) : "未获取到"}，USD/RM ${snap.geckoterminal_usd_per_rm != null ? s.fmtPrice(snap.geckoterminal_usd_per_rm) : "未获取到"}。</p>
        </section>
        <section class="card">
          <div class="label">24 小时</div>
          <div class="value ${chg ? s.clsPct(chg.pct) : ""}">${chg ? s.fmtPct(chg.pct) : "未获取到"}</div>
          <p class="note">${s.esc(chg ? chg.label : "")} ${s.esc(chg ? chg.basis : "")}</p>
        </section>
        <section class="card">
          <div class="label">7 日（小时线推算）</div>
          <div class="value ${s.clsPct(price7)}">${s.fmtPct(price7)}</div>
          <p class="note">${s.esc((hourly.price_latest || {}).change_7d_basis || "")}</p>
        </section>
        <section class="card">
          <div class="label">DefiLlama 链 TVL</div>
          <div class="value">${s.fmtMoney(tvl.value_usd)}</div>
          <p class="note">日切 ${s.esc(s.shanghai(tvl.as_of))}，较前日 ${s.fmtPct(tvl.value_usd != null && tvl.prior_day_usd ? (tvl.value_usd - tvl.prior_day_usd) / tvl.prior_day_usd * 100 : null)}。官方仪表盘当日 ${s.fmtMoney(dash.value_usd)}（${s.esc(dash.as_of_date || "未获取到")}）。Phalanx 印刷 ${s.fmtMoney(phalanx.value)}，日期 ${s.esc(phalanx.as_of || "未获取到")}，${s.esc(phalanx.note || "")}</p>
        </section>
      </div>`;
    const base = s.siteRoot();
    const more = scope === "member"
      ? poolsHtml(data) + whalesHtml(data) + historyHtml(data)
      : `<section class="card wide section-gap"><h2>池深度与前五十</h2><p>主池与前五十持仓在<a href="${base}members/">会员页</a>展开。用的仍是同一份公开 data.json，本地标记不会多出未公开数字。</p></section>`;
    el.innerHTML = `<p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>${cards}${chartHtml(data)}${crossHtml(data, judged)}${o2Html(data)}${scope === "public" ? communityHtml(data) : ""}${more}${conflictsHtml(data)}`;
    const canvas = el.querySelector("#kline");
    const hourAll = hourly.candles || [];
    const hourWin = hourAll.slice(-(hourly.chart_window_bars || 72));
    if (canvas) {
      const paint = () => drawCandles(canvas, hourWin);
      paint();
      window.addEventListener("resize", paint);
    }
  }

  root.AnubisDash = { render };
})(typeof globalThis !== "undefined" ? globalThis : this);
