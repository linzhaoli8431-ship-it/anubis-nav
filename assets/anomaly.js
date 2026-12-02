/* ANOMALY_CONFIG
   跨链对比与桥流量解读共用这一组阈值。
   只根据 data.json 里已经发布的数字计算，不改源数据，也不补造历史。
   未获取到 / null 不是异常。刚好等于阈值不标记（严格大于）。
   某条规则历史不够评价时不标记。
*/
(function (root) {
  const ANOMALY_CONFIG = {
    timezone: "Asia/Shanghai",
    dayChangePct: 20,
    roundDeviationPct: 10,
    consecutiveRounds: 3,
    baselineDays: 7,
    minBaselineSamples: 3,
    weekOverWeekDays: 7,
    weekOverWeekPct: 20,
    weekOverWeekFlipsFlag: false,
    scrapeSlots: [6, 14, 22],
    slotToleranceHours: 1.5,
    maxRoundGapHours: 12
  };

  const fmtPct = (n) => {
    if (n == null || Number.isNaN(Number(n))) return "未获取到";
    const v = Number(n);
    const sign = v > 0 ? "+" : "";
    return sign + v.toFixed(2) + "%";
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[ch]));

  function addDays(dateStr, delta) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d + delta));
    const y2 = utc.getUTCFullYear();
    const m2 = String(utc.getUTCMonth() + 1).padStart(2, "0");
    const d2 = String(utc.getUTCDate()).padStart(2, "0");
    return `${y2}-${m2}-${d2}`;
  }

  function dateDiffDays(a, b) {
    const [ay, am, ad] = a.split("-").map(Number);
    const [by, bm, bd] = b.split("-").map(Number);
    return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
  }

  function shanghaiParts(raw) {
    if (raw == null) return null;
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { date: s, hour: null, minute: 0, hasClock: false };
    let ms = NaN;
    const clock = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (clock && /UTC\+8\s*$/.test(s)) {
      ms = Date.parse(`${clock[1]}T${clock[2]}:${clock[3]}:${clock[4] || "00"}+08:00`);
    } else {
      ms = Date.parse(s);
    }
    if (Number.isNaN(ms)) return null;
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: ANOMALY_CONFIG.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    });
    const map = {};
    for (const part of fmt.formatToParts(new Date(ms))) map[part.type] = part.value;
    let hour = Number(map.hour);
    if (hour === 24) hour = 0;
    return { date: `${map.year}-${map.month}-${map.day}`, hour, minute: Number(map.minute), hasClock: true };
  }

  function slotOf(parts) {
    if (!parts || !parts.hasClock || parts.hour == null) return null;
    const h = parts.hour + (parts.minute || 0) / 60;
    let best = null;
    let bestDiff = Infinity;
    for (const slot of ANOMALY_CONFIG.scrapeSlots) {
      let diff = Math.abs(h - slot);
      if (diff > 12) diff = 24 - diff;
      if (diff < bestDiff) { bestDiff = diff; best = slot; }
    }
    return bestDiff <= ANOMALY_CONFIG.slotToleranceHours ? best : null;
  }

  function pointTimeMs(parts, raw) {
    if (parts.hasClock && raw != null) {
      const text = String(raw);
      const clock = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
      if (clock && /UTC\+8/.test(text)) {
        const parsed = Date.parse(`${clock[1]}T${clock[2]}:${clock[3]}:${clock[4] || "00"}+08:00`);
        if (!Number.isNaN(parsed)) return parsed;
      }
      const parsed = Date.parse(text);
      if (!Number.isNaN(parsed)) return parsed;
    }
    const hh = parts.hasClock && parts.hour != null ? String(parts.hour).padStart(2, "0") : "00";
    const mm = parts.hasClock ? String(parts.minute || 0).padStart(2, "0") : "00";
    return Date.parse(`${parts.date}T${hh}:${mm}:00+08:00`);
  }

  function toPoints(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const p of arr) {
      if (p == null || typeof p !== "object") continue;
      if (p.status === "未获取到") continue;
      const rawV = p.v != null ? p.v : (p.value != null ? p.value : p.usd);
      if (rawV == null || rawV === "未获取到") continue;
      const v = Number(rawV);
      if (Number.isNaN(v)) continue;
      const stamp = p.as_of || p.observed_at || p.time || p.t || p.date;
      if (stamp == null) continue;
      const parts = shanghaiParts(stamp);
      if (!parts) continue;
      out.push({
        v,
        date: parts.date,
        hour: parts.hour,
        minute: parts.minute,
        hasClock: parts.hasClock,
        slot: slotOf(parts),
        timeMs: pointTimeMs(parts, stamp)
      });
    }
    return out;
  }

  function firstSeries(...candidates) {
    for (const candidate of candidates) {
      const pts = toPoints(candidate);
      if (pts.length) return pts;
    }
    return [];
  }

  function pairFromPrior(current, prior, asOf) {
    if (current == null || prior == null || current === "未获取到" || prior === "未获取到") return [];
    const cur = Number(current);
    const prev = Number(prior);
    if (Number.isNaN(cur) || Number.isNaN(prev)) return [];
    const parts = shanghaiParts(asOf);
    if (!parts) return [];
    const prevParts = { date: addDays(parts.date, -1), hour: parts.hour, minute: parts.minute, hasClock: parts.hasClock };
    const curPoint = {
      v: cur, date: parts.date, hour: parts.hour, minute: parts.minute,
      hasClock: parts.hasClock, slot: slotOf(parts), timeMs: pointTimeMs(parts, asOf)
    };
    const prevPoint = {
      v: prev, date: prevParts.date, hour: prevParts.hour, minute: prevParts.minute,
      hasClock: prevParts.hasClock, slot: slotOf(prevParts), timeMs: pointTimeMs(prevParts, null)
    };
    return [prevPoint, curPoint];
  }

  function dedupeByDate(points) {
    const map = new Map();
    for (const p of points) {
      const prev = map.get(p.date);
      if (!prev || p.timeMs >= prev.timeMs) map.set(p.date, p);
    }
    return [...map.values()].sort((a, b) => a.timeMs - b.timeMs);
  }

  function dedupeSlots(points) {
    const map = new Map();
    for (const p of points) {
      if (p.slot == null) continue;
      const key = p.date + "@" + p.slot;
      const prev = map.get(key);
      if (!prev || p.timeMs >= prev.timeMs) map.set(key, p);
    }
    return [...map.values()].sort((a, b) => a.timeMs - b.timeMs);
  }

  function finitePct(n) {
    const v = Number(n);
    return Number.isNaN(v) ? null : v;
  }

  function analyzeSeries(rawPoints, cfg = ANOMALY_CONFIG) {
    const reasons = [];
    let wowPct = null;
    let dayCompared = false;
    let dayPct = null;
    const points = (rawPoints || []).slice().sort((a, b) => a.timeMs - b.timeMs);
    if (!points.length) return { reasons, wowPct, dayCompared, dayPct };
    const latest = points[points.length - 1];
    const windowPoints = dedupeByDate(points.filter((p) => p.slot === latest.slot));
    const latestInWindow = windowPoints[windowPoints.length - 1];
    const prior = windowPoints.find((p) => p.date === addDays(latestInWindow.date, -1));
    if (prior && prior.v !== 0) {
      dayCompared = true;
      dayPct = (latestInWindow.v - prior.v) / Math.abs(prior.v) * 100;
      if (Math.abs(dayPct) > cfg.dayChangePct) reasons.push(`日环比 ${fmtPct(dayPct)}`);
    } else if (prior && prior.v === 0) {
      dayCompared = true;
    }
    const wow = windowPoints.find((p) => p.date === addDays(latestInWindow.date, -cfg.weekOverWeekDays));
    if (wow && wow.v !== 0) {
      wowPct = (latestInWindow.v - wow.v) / Math.abs(wow.v) * 100;
      if (cfg.weekOverWeekFlipsFlag && Math.abs(wowPct) > cfg.weekOverWeekPct) {
        reasons.push(`周环比 ${fmtPct(wowPct)}`);
      }
    }
    const slotPoints = dedupeSlots(points);
    if (slotPoints.length >= cfg.consecutiveRounds) {
      const lastN = slotPoints.slice(-cfg.consecutiveRounds);
      const newestSlot = slotPoints[slotPoints.length - 1];
      let consecutive = Math.abs(dateDiffDays(newestSlot.date, latest.date)) <= 1;
      for (let i = 1; consecutive && i < lastN.length; i++) {
        const gapH = (lastN[i].timeMs - lastN[i - 1].timeMs) / 36e5;
        if (!(gapH > 0 && gapH <= cfg.maxRoundGapHours)) consecutive = false;
      }
      if (consecutive) {
        const devs = [];
        let ok = true;
        for (const round of lastN) {
          const start = addDays(round.date, -cfg.baselineDays);
          const end = addDays(round.date, -1);
          const samples = [];
          for (const p of slotPoints) {
            if (p.slot !== round.slot) continue;
            if (p.date < start || p.date > end) continue;
            samples.push(p.v);
          }
          if (samples.length < cfg.minBaselineSamples) { ok = false; break; }
          const base = samples.reduce((sum, n) => sum + n, 0) / samples.length;
          if (base === 0) { ok = false; break; }
          devs.push((round.v - base) / Math.abs(base) * 100);
        }
        if (ok) {
          const thresh = cfg.roundDeviationPct;
          const sameUp = devs.every((d) => d > thresh);
          const sameDown = devs.every((d) => d < -thresh);
          if (sameUp || sameDown) {
            reasons.push(`连续${cfg.consecutiveRounds}轮较基线 ${fmtPct(devs[devs.length - 1])}`);
          }
        }
      }
    }
    return { reasons, wowPct, dayCompared, dayPct };
  }

  function judgeMetric(metric, cfg = ANOMALY_CONFIG) {
    const empty = { id: metric.id, label: metric.label, flagged: false, reasons: [], wowPct: null, magnitude: "", dayPct: null };
    if (metric.missing) return empty;
    const reasons = [];
    let wowPct = null;
    let dayPct = null;
    const points = metric.points || [];
    if (points.length) {
      const series = analyzeSeries(points, cfg);
      reasons.push(...series.reasons);
      wowPct = series.wowPct;
      dayPct = series.dayPct;
      if (!series.dayCompared) {
        const pct = finitePct(metric.publishedDayChangePct);
        if (pct != null && Math.abs(pct) > cfg.dayChangePct) reasons.push(`日环比 ${fmtPct(pct)}`);
        if (pct != null) dayPct = pct;
      }
    } else {
      const pct = finitePct(metric.publishedDayChangePct);
      if (pct != null && Math.abs(pct) > cfg.dayChangePct) reasons.push(`日环比 ${fmtPct(pct)}`);
      dayPct = pct;
    }
    const flagged = reasons.length > 0;
    let magnitude = reasons.join("；");
    if (flagged && wowPct != null && !reasons.some((r) => r.startsWith("周环比"))) {
      magnitude += `（周环比 ${fmtPct(wowPct)}）`;
    }
    return { id: metric.id, label: metric.label, flagged, reasons, wowPct, magnitude, dayPct };
  }

  function numOrNull(n) {
    return (n == null || n === "未获取到" || Number.isNaN(Number(n))) ? null : Number(n);
  }

  function collectCrossChainMetrics(data) {
    const metrics = [];
    const cross = (data && data.cross_chain) || {};
    const sparks = (data && data.sparklines) || {};
    for (const c of cross.chains || []) {
      const name = c.display_name || c.name || "链";
      if (numOrNull(c.tvl_usd) != null) {
        let points = toPoints(c.tvl_spark);
        if (points.length < 2) {
          const paired = pairFromPrior(c.tvl_usd, c.tvl_prior_day_usd, c.tvl_as_of);
          if (paired.length >= 2) points = paired;
        }
        metrics.push({
          id: `tvl:${c.name}`,
          label: `${name} TVL`,
          points,
          publishedDayChangePct: c.tvl_change_1d_pct
        });
      }
      if (c.name === "Anubis") {
        const points = firstSeries(c.tps_spark, c.tps_history, c.tps_points, sparks.tps && sparks.tps.points);
        if (numOrNull(c.tps_derived) != null || numOrNull(c.tps) != null || points.length) {
          metrics.push({ id: `tps:${c.name}`, label: `${name} TPS`, points, publishedDayChangePct: null });
        }
      } else if (numOrNull(c.tps) != null) {
        metrics.push({
          id: `tps:${c.name}`,
          label: `${name} TPS`,
          points: firstSeries(c.tps_spark, c.tps_history, c.tps_points),
          publishedDayChangePct: null
        });
      }
      const gas = c.gas || {};
      const ex = gas.explorer;
      if (ex && ex.status !== "未获取到") {
        const hasPrice = ["average", "standard_maxFee", "ProposeGasPrice", "getEnergyFee"].some((key) => numOrNull(ex[key]) != null);
        if (hasPrice) {
          let points = firstSeries(ex.history, ex.spark, ex.points, c.gas_price_spark, c.gas_spark);
          if (!points.length && c.name === "Anubis") points = toPoints(sparks.gas && sparks.gas.points);
          metrics.push({ id: `gas-price:${c.name}`, label: `${name} Gas`, points, publishedDayChangePct: null });
        }
      }
      const fee = gas.chainspect_avg_tx_fee;
      if (fee && fee.status !== "未获取到" && (numOrNull(fee.usd_value) != null || numOrNull(fee.native_value) != null)) {
        metrics.push({
          id: `gas-fee:${c.name}`,
          label: `${name} 平均交易费`,
          points: firstSeries(fee.history, fee.spark, fee.points, c.tx_fee_spark),
          publishedDayChangePct: null
        });
      }
      const proj = c.projects || {};
      if (numOrNull(proj.count) != null) {
        metrics.push({
          id: `projects:${c.name}`,
          label: `${name} 生态项目数`,
          points: firstSeries(proj.history, proj.spark, proj.points, c.projects_spark),
          publishedDayChangePct: null
        });
      }
      if (numOrNull(c.bridge_volume_usd) != null || toPoints(c.bridge_spark || c.bridge_volume_spark).length) {
        let points = firstSeries(c.bridge_spark, c.bridge_volume_spark, c.bridge_history);
        if (points.length < 2) {
          const paired = pairFromPrior(c.bridge_volume_usd, c.bridge_volume_prior_day_usd, c.bridge_as_of || c.bridge_volume_as_of);
          if (paired.length >= 2) points = paired;
        }
        metrics.push({
          id: `bridge:${c.name}`,
          label: `${name} 桥流量`,
          points,
          publishedDayChangePct: c.bridge_change_1d_pct
        });
      }
    }
    const chartPts = toPoints(sparks.bridge_volume && sparks.bridge_volume.points);
    if ((sparks.bridge_volume || {}).status !== "未获取到" && chartPts.length) {
      metrics.push({
        id: "bridge-chart",
        label: "Anubis 桥流量（日切序列）",
        points: chartPts,
        publishedDayChangePct: null
      });
    }
    const overview = ((data || {}).bridge || {}).defillama_overview || {};
    if (numOrNull(overview.total24h_usd) != null) {
      metrics.push({
        id: "bridge-agg",
        label: "Anubis 桥流量（汇总 24h）",
        points: [],
        publishedDayChangePct: overview.change_1d_pct_aggregate
      });
    }
    const proto = overview.protocol_anubis_bridge || {};
    if (numOrNull(proto.total24h_usd) != null) {
      metrics.push({
        id: "bridge-proto",
        label: `Anubis 桥流量（协议 ${proto.name || "Anubis Bridge"} 24h）`,
        points: [],
        publishedDayChangePct: proto.change_1d_pct
      });
    }
    return metrics;
  }

  function judgeCrossChain(data, cfg = ANOMALY_CONFIG) {
    const all = [];
    const items = [];
    for (const metric of collectCrossChainMetrics(data)) {
      const judged = judgeMetric(metric, cfg);
      all.push(judged);
      if (judged.flagged) items.push(judged);
    }
    const byId = {};
    for (const item of all) byId[item.id] = item;
    return { items, byId, all };
  }

  function anomalyMarker(byId, id) {
    const hit = byId && byId[id];
    if (!hit || !hit.flagged) return "";
    const mag = esc(hit.magnitude);
    return `<span class="anomaly-tag" data-anomaly="${esc(id)}" title="${mag}" aria-label="异常：${mag}">！异常</span>`;
  }

  function anomalyListHtml(items) {
    if (!items || !items.length) return `<div class="note">本轮按阈值计算，没有越过线的异常项。</div>`;
    const lis = items.map((it) => `<li>${esc(it.label)} <span class="anomaly-mag">${esc(it.magnitude)}</span></li>`).join("");
    return `<div class="anomaly-list" id="anomaly-list"><div class="label">异常项</div><ul>${lis}</ul></div>`;
  }

  function anomalyRulesNote(cfg = ANOMALY_CONFIG) {
    const slots = cfg.scrapeSlots.map((h) => String(h).padStart(2, "0") + ":00").join(" / ");
    const wowLine = cfg.weekOverWeekFlipsFlag
      ? `超过 ±${cfg.weekOverWeekPct}% 也会标记`
      : "默认不单独触发标记";
    return `异常标记只根据已发布数字计算，不改写源数据，也不把缺的历史补上。阈值在 assets/anomaly.js 的 ANOMALY_CONFIG：同一时段（${cfg.timezone}）相对前一日变化超过 ±${cfg.dayChangePct}%，或连续 ${cfg.consecutiveRounds} 个抓取轮次（${slots}，前后 ${cfg.slotToleranceHours} 小时内）都比过去 ${cfg.baselineDays} 日同一整点的平均值同向偏离超过 ${cfg.roundDeviationPct}%，才显示「！异常」。刚好等于阈值不算。有恰好 ${cfg.weekOverWeekDays} 日前同一时段的点时会计算周环比，${wowLine}。未获取到和空值不是异常。历史不够就不判断。TVL 和桥流量日切（例如 08:00）不是 06:00 / 14:00 / 22:00 抓取轮次，用不上连续轮次。同一整点的基线样本少于 ${cfg.minBaselineSamples} 个也不判断连续轮次。页面/API 原样，未校正。数据仅供展示，不替代用户判断，也不构成投资建议。`;
  }

  root.AnubisAnomaly = {
    ANOMALY_CONFIG,
    toPoints,
    analyzeSeries,
    judgeMetric,
    judgeCrossChain,
    anomalyMarker,
    anomalyListHtml,
    anomalyRulesNote,
    fmtPct
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
