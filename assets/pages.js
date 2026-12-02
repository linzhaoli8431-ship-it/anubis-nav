(function (root) {
  const S = () => root.AnubisSite;

  function hero(data) {
    const s = S();
    const quote = s.impliedQuote(data);
    const chg = s.change24(data);
    const hourly = (((data.klines || {}).hourly || {}).price_latest) || {};
    const tvl = ((data.anubis_tvl || {}).defillama_chain_anubis) || {};
    const bridge = ((data.bridge || {}).defillama_overview) || {};
    const gas = ((data.network || {}).latest_stats || {}).gas || (data.network || {}).gas || {};
    const pools = data.top10_pools || {};
    const main = (pools.items || [])[0] || {};
    const depth = main.implied_tvl_usd_usdt_peg1;
    const tvlChg = (tvl.value_usd != null && tvl.prior_day_usd)
      ? ((tvl.value_usd - tvl.prior_day_usd) / tvl.prior_day_usd) * 100
      : null;
    const pair = main.address ? `https://browser.anubispace.org/address/${main.address}` : "";
    const rmToken = ((data.tokens || {}).items || []).find((t) => t.symbol === "RM");
    const tokenHref = rmToken && rmToken.contract ? `https://browser.anubispace.org/token/${rmToken.contract}` : "";
    return `
      <p class="kicker">ANUBIS · SPARTAN OS</p>
      <h1>一个 RM，公开数据现在怎么看</h1>
      <p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>
      <p class="hero-price">${quote ? s.fmtPrice(quote.usdtPerRm) : "未获取到"}<span class="hero-unit">USDT / RM</span></p>
      <p class="note">池内隐含价，观察 ${s.esc(s.shanghai(quote && quote.at))}。${s.esc((quote && quote.note) || "")}</p>
      <div class="row">
        <span class="chip ${chg ? s.clsPct(chg.pct) : ""}">24小时 ${chg ? s.fmtPct(chg.pct) : "未获取到"}（${s.esc(chg ? chg.label : "未获取到")}）</span>
        <span class="chip ${s.clsPct(hourly.change_7d_pct_derived)}">7日 ${s.fmtPct(hourly.change_7d_pct_derived)}</span>
      </div>
      <div class="grid section-gap">
        <section class="card"><div class="label">链上 TVL</div><div class="value-row"><div class="value">${s.fmtMoney(tvl.value_usd)}</div>${s.sparkSvg(s.sparkPoints((data.sparklines || {}).tvl))}</div><p class="note">DefiLlama 日切 ${s.esc(s.shanghai(tvl.as_of))}，较前日 ${s.fmtPct(tvlChg)}。浏览器 TVL：${s.esc(((data.anubis_tvl || {}).explorer || {}).status || "未获取到")}。</p></section>
        <section class="card"><div class="label">桥流量 24 小时</div><div class="value-row"><div class="value">${s.fmtMoney(bridge.total24h_usd)}</div>${s.sparkSvg(s.sparkPoints((data.sparklines || {}).bridge_volume))}</div><p class="note">汇总口径。1 日变化 ${s.fmtPct(bridge.change_1d_pct_aggregate)}。7 日 ${s.fmtMoney(bridge.total7d_usd)}。</p></section>
        <section class="card"><div class="label">主池深度</div><div class="value">${s.fmtMoney(depth)}</div><p class="note">${s.esc(main.pair || "RM/USDT")}。${s.esc(main.usd_note || pools.usd_note || "")}</p></section>
        <section class="card"><div class="label">Gas</div><div class="value">${gas.average_gwei != null ? s.fmtNum(gas.average_gwei, 2) + " gwei" : "未获取到"}</div><p class="note">慢 ${s.fmtNum(gas.slow_gwei, 2)} ／ 快 ${s.fmtNum(gas.fast_gwei, 2)}。观察 ${s.esc(s.shanghai(gas.observed_at || ((data.network || {}).latest_stats || {}).observed_at))}。</p></section>
      </div>
      <p class="note">来源标签：<a href="https://browser.anubispace.org" target="_blank" rel="noopener">Anubis 浏览器</a>
        ｜ ${tokenHref ? `<a href="${s.esc(tokenHref)}" target="_blank" rel="noopener">RM 合约</a>` : "RM 合约未获取到"}
        ｜ ${pair ? `<a href="${s.esc(pair)}" target="_blank" rel="noopener">主池</a>` : "主池未获取到"}
        ｜ ${s.safeUrl(tvl.source) ? `<a href="${s.esc(tvl.source)}" target="_blank" rel="noopener">TVL 来源</a>` : "TVL 来源未获取到"}
        ｜ ${s.safeUrl(bridge.source) ? `<a href="${s.esc(bridge.source)}" target="_blank" rel="noopener">桥流量来源</a>` : "桥流量来源未获取到"}</p>`;
  }

  async function home() {
    const s = S();
    const data = await s.loadData();
    const host = document.getElementById("hero");
    if (host) host.innerHTML = hero(data);
    const box = document.getElementById("converter");
    if (box) {
      box.insertAdjacentHTML("beforeend", s.converterHtml());
      s.bindConverter(box, data);
    }
    const flags = root.AnubisAnomaly.judgeCrossChain(data);
    const slot = document.getElementById("flag-count");
    if (slot) {
      slot.textContent = flags.items.length
        ? `本轮有 ${flags.items.length} 项越过异常阈值。`
        : "本轮没有越过异常阈值的项。";
    }
  }

  const WENDA = {
    "rm-u": function (data) {
      const s = S();
      const q = s.impliedQuote(data);
      const snap = ((data.ave_rm || {}).main_snapshot) || {};
      return `
        <h1>一个 RM 能买多少 U？</h1>
        <p>这里的 U 按抓取文件里的池内 USDT 计。1 RM 对应的 USDT 数量，就是最新池内隐含价。</p>
        <p class="hero-price">${q ? s.fmtPrice(q.usdtPerRm) : "未获取到"}<span class="hero-unit">USDT</span></p>
        <p class="note">观察 ${s.esc(s.shanghai(q && q.at))}。${s.esc((q && q.note) || "隐含价未获取到，本页不使用写死汇率。")}</p>
        <p class="note">GeckoTerminal 另给 USDT/RM ${snap.geckoterminal_usdt_per_rm != null ? s.fmtPrice(snap.geckoterminal_usdt_per_rm) : "未获取到"}，USD/RM ${snap.geckoterminal_usd_per_rm != null ? s.fmtPrice(snap.geckoterminal_usd_per_rm) : "未获取到"}。两套数字不一致时原样并列。这不是成交价，不含税和滑点。</p>
        <div id="converter" class="card section-gap"><h2>自己输入数量</h2>${s.converterHtml()}</div>`;
    },
    "u-rm": function (data) {
      const s = S();
      const q = s.impliedQuote(data);
      const one = q ? s.fmtPrice(1 / q.usdtPerRm) : "未获取到";
      return `
        <h1>多少 U 能买一个 RM？</h1>
        <p>按同一份池内隐含价，1 USDT 对应的 RM 数量如下。反过来，买 1 个 RM 需要的 USDT 就是隐含价本身。</p>
        <p class="hero-price">${one}<span class="hero-unit">RM / 1 USDT</span></p>
        <p class="note">${q ? "1 RM 对应 " + s.fmtPrice(q.usdtPerRm) + " USDT。" : "隐含价未获取到。"} 观察 ${s.esc(s.shanghai(q && q.at))}。</p>
        <div id="converter" class="card section-gap"><h2>自己输入数量</h2>${s.converterHtml()}</div>`;
    },
    price: function (data) {
      const s = S();
      const q = s.impliedQuote(data);
      const chg = s.change24(data);
      const hourly = (((data.klines || {}).hourly || {}).price_latest) || {};
      const dash = ((data.anubis_tvl || {}).spartan_dashboard_daily) || {};
      const ph = data.phalanx || {};
      return `
        <h1>RM 现在的价格是多少？</h1>
        <p class="hero-price">${q ? s.fmtPrice(q.usdtPerRm) : "未获取到"}<span class="hero-unit">USDT / RM</span></p>
        <ul>
          <li>池内隐含价：${q ? s.fmtPrice(q.usdtPerRm) : "未获取到"}，${s.esc(s.shanghai(q && q.at))}</li>
          <li>24 小时：${chg ? s.fmtPct(chg.pct) : "未获取到"}（${s.esc(chg ? chg.label : "")}）</li>
          <li>7 日：${s.fmtPct(hourly.change_7d_pct_derived)}。${s.esc(hourly.change_7d_basis || "")}</li>
          <li>小时线最新收盘：${hourly.close_usdt != null ? s.fmtPrice(hourly.close_usdt) : "未获取到"}，${s.esc(hourly.time_utc8 || "未获取到")}，${s.esc(hourly.kind || "")}</li>
          <li>官方仪表盘日点：${dash.price_usd != null ? s.fmtPrice(dash.price_usd) : "未获取到"}，日期 ${s.esc(dash.as_of_date || "未获取到")}。${s.esc(dash.kind || "")}</li>
          <li>Phalanx 印刷价：${ph.rm_price_usd != null ? s.fmtPrice(ph.rm_price_usd) : "未获取到"}。${s.esc(ph.note || ph.rm_price_note || "")}</li>
        </ul>
        <p class="note">市值字段：${(data.ave_rm || {}).mcap_usd_display != null ? s.esc(String((data.ave_rm || {}).mcap_usd_display)) : s.esc((data.ave_rm || {}).mcap_status || "未获取到")}。</p>`;
    },
    chain: function (data) {
      const s = S();
      const net = data.network || {};
      const latest = net.latest_stats || {};
      const tvl = (data.anubis_tvl || {}).defillama_chain_anubis || {};
      const tps = net.official_tps || {};
      const derived = (net.tps_derived || [])[0] || {};
      return `
        <h1>Anubis 链上数据现在有哪些？</h1>
        <p>下面只列本轮 data.json 里已经发布的字段。对不上的口径保持并列。</p>
        <ul>
          <li>区块高度 RPC ${net.height && net.height.rpc != null ? s.fmtNum(net.height.rpc, 0) : "未获取到"}，${s.esc(s.shanghai(net.height && net.height.observed_at))}。浏览器接口高度 ${latest.height != null ? s.fmtNum(latest.height, 0) : "未获取到"}。</li>
          <li>Chain ID ${net.height && net.height.chain_id != null ? s.esc(net.height.chain_id) : "未获取到"}。</li>
          <li>平均出块 ${latest.average_block_time_ms != null ? s.fmtNum(latest.average_block_time_ms, 0) + " 毫秒" : "未获取到"}。</li>
          <li>总交易 ${latest.total_transactions != null ? s.fmtNum(latest.total_transactions, 0) : "未获取到"}，总地址 ${latest.total_addresses != null ? s.fmtNum(latest.total_addresses, 0) : "未获取到"}。</li>
          <li>官方 TPS：${s.esc(tps.status || "未获取到")}。${s.esc(tps.reason || "")}</li>
          <li>推算 TPS：${derived.tps != null ? s.fmtNum(derived.tps, 2) : "未获取到"}。${s.esc(derived.formula || "")}</li>
          <li>DefiLlama 链 TVL ${s.fmtMoney(tvl.value_usd)}，日切 ${s.esc(s.shanghai(tvl.as_of))}。</li>
          <li>浏览器 TVL：${s.esc(((data.anubis_tvl || {}).explorer || {}).status || "未获取到")}。</li>
        </ul>
        <p><a href="${s.siteRoot()}shuju.html">打开完整数据页</a></p>`;
    },
    origin: function (data) {
      const s = S();
      const items = ((data.tokens || {}).items) || [];
      const rows = items.map((t) => {
        const ex = t.explorer || {};
        const href = t.contract ? `https://browser.anubispace.org/token/${t.contract}` : "";
        return `<tr><td>${s.esc(t.symbol || "未获取到")}</td><td class="mono">${href ? `<a href="${href}" target="_blank" rel="noopener">${s.esc(t.contract)}</a>` : "未获取到"}</td><td class="num">${ex.price_usd != null ? s.fmtPrice(ex.price_usd) : s.esc(ex.status || t.status || "未获取到")}</td></tr>`;
      }).join("");
      return `
        <h1>Origin 代币的公开数据在哪里？</h1>
        <p>在本仓库的 data.json、01-anubis-data.json、02-anubis-data.json 和短视频大纲里，没有名为 Origin 的代币记录。价格、供应量、合约地址都是未获取到。</p>
        <p>下面只列出这次抓取里实际出现的代币，避免把别的币说成 Origin。</p>
        <div class="scroll"><table>
          <thead><tr><th>符号</th><th>合约</th><th class="num">浏览器价格</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="3">未获取到</td></tr>`}</tbody>
        </table></div>`;
    },
    explorer: function (data) {
      const s = S();
      const pools = data.top10_pools || {};
      const main = (pools.items || [])[0] || {};
      const rm = ((data.tokens || {}).items || []).find((t) => t.symbol === "RM") || {};
      const links = [
        ["浏览器首页", "https://browser.anubispace.org"],
        ["统计接口", (data.network || {}).gas && (data.network || {}).gas.source],
        ["RM 代币", rm.contract ? `https://browser.anubispace.org/token/${rm.contract}` : ""],
        ["主池", main.address ? `https://browser.anubispace.org/address/${main.address}` : ""],
        ["Gas 追踪页（01-anubis-data.json 记录过）", "https://browser.anubispace.org/gas-tracker"]
      ];
      return `
        <h1>Anubis 浏览器在哪里看链上数据？</h1>
        <p>公开浏览器是 <a href="https://browser.anubispace.org" target="_blank" rel="noopener">https://browser.anubispace.org</a>。下面的合约和池地址都来自已抓取数据，没有新编地址。</p>
        <ul>${links.map(([label, url]) => `<li>${s.esc(label)}：${s.safeUrl(url) ? `<a href="${s.esc(url)}" target="_blank" rel="noopener">${s.esc(url)}</a>` : "未获取到"}</li>`).join("")}</ul>
        <p class="note">RPC：${s.esc((data.network && data.network.height && data.network.height.rpc_url) || "未获取到")}。Chain ID ${data.network && data.network.height ? s.esc(data.network.height.chain_id) : "未获取到"}。</p>`;
    },
    gas: function (data) {
      const s = S();
      const latest = ((data.network || {}).latest_stats) || {};
      const gas = latest.gas || (data.network || {}).gas || {};
      const spark = (data.sparklines || {}).gas || {};
      return `
        <h1>Anubis 链上 Gas 现在是多少？</h1>
        <p class="hero-price">${gas.average_gwei != null ? s.fmtNum(gas.average_gwei, 2) : "未获取到"}<span class="hero-unit">gwei 平均</span></p>
        <ul>
          <li>慢 ${s.fmtNum(gas.slow_gwei, 2)} ／ 平均 ${s.fmtNum(gas.average_gwei, 2)} ／ 快 ${s.fmtNum(gas.fast_gwei, 2)} gwei</li>
          <li>利用率 ${gas.utilization_pct != null ? s.fmtNum(gas.utilization_pct, 2) + "%" : "未获取到"}</li>
          <li>观察 ${s.esc(s.shanghai(gas.observed_at || latest.observed_at))}</li>
          <li>美元手续费标签：${s.esc((gas.usd_fee_label && (gas.usd_fee_label.status || gas.usd_fee_label.value)) || "未获取到")}</li>
          <li>近七日 Gas 序列：${s.esc(spark.status || "未获取到")}。${s.esc(spark.reason || "")}</li>
        </ul>
        <p>来源 ${s.safeUrl(gas.source) ? `<a href="${s.esc(gas.source)}" target="_blank" rel="noopener">${s.esc(gas.source)}</a>` : "未获取到"}。页面：<a href="https://browser.anubispace.org/gas-tracker" target="_blank" rel="noopener">gas-tracker</a>（仓库 01-anubis-data.json 记录过这条地址）。</p>`;
    }
  };

  async function wenda() {
    const s = S();
    const topic = document.body.dataset.topic;
    const fn = WENDA[topic];
    const host = document.getElementById("content");
    if (!fn || !host) return;
    const data = await s.loadData();
    host.innerHTML = `<p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>` + fn(data);
    s.bindConverter(host.querySelector("#converter"), data);
  }

  function whaleFacts(data) {
    const top = ((data.whales || {}).top50) || {};
    const items = top.items || [];
    const byKind = {};
    const buckets = { up: 0, down: 0, flat: 0, missing: 0 };
    let net = 0;
    let counted = 0;
    const movers = [];
    items.forEach((w) => {
      const kind = w.kind || "未标注";
      if (!byKind[kind]) byKind[kind] = { net: 0, n: 0, missing: 0 };
      const raw = w.change_rm;
      const n = raw == null || raw === "未获取到" ? NaN : Number(raw);
      if (Number.isNaN(n)) {
        buckets.missing += 1;
        byKind[kind].missing += 1;
        return;
      }
      counted += 1;
      net += n;
      byKind[kind].net += n;
      byKind[kind].n += 1;
      if (n > 0) buckets.up += 1;
      else if (n < 0) buckets.down += 1;
      else buckets.flat += 1;
      movers.push({ rank: w.rank, kind, n, status: w.change_status || "", address: w.address });
    });
    movers.sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
    const statuses = [...new Set(items.map((w) => w.change_status).filter(Boolean))];
    return { top, items, byKind, buckets, net, counted, movers, statuses };
  }

  async function analysis() {
    const s = S();
    const topic = document.body.dataset.topic || "index";
    const host = document.getElementById("content");
    if (!host || topic === "index") return;
    const data = await s.loadData();
    if (topic === "whales") {
      const f = whaleFacts(data);
      const kindLines = Object.entries(f.byKind).map(([k, v]) => `${s.esc(k)}：有数字的 ${v.n} 个地址合计 ${s.fmtNum(v.net, 4)} RM，另有 ${v.missing} 个未获取到`).join("。");
      const moverRows = f.movers.slice(0, 8).map((m) => `<tr><td class="num">${s.esc(m.rank)}</td><td>${s.esc(m.kind)}</td><td class="mono">${s.esc(m.address)}</td><td class="num ${s.clsPct(m.n)}">${(m.n > 0 ? "+" : "") + s.fmtNum(m.n, 4)}</td><td>${s.esc(m.status)}</td></tr>`).join("");
      host.innerHTML = `
        <p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>
        <h1>最近一周大户是净增持吗？</h1>
        <p class="hero-price" style="font-size:2rem">最近 7 日净增持：未获取到</p>
        <p>前五十的变化字段只对照上一份已发布快照，数据里没有七日前的持仓序列。周度净增持因此不计算，也不把短窗口合计说成一周。</p>
        <p>已发布对照的原文是：${f.statuses.length ? f.statuses.map((t) => s.esc(t)).join("；") : "未获取到"}。观察 ${s.esc(s.shanghai(f.top.observed_at))}。${s.esc(f.top.note || "")}</p>
        <p>在这个短窗口里，有数字的 ${f.counted} 个地址 change_rm 相加为 ${s.fmtNum(f.net, 4)} RM。增加 ${f.buckets.up} 个，减少 ${f.buckets.down} 个，无变化 ${f.buckets.flat} 个，未获取到 ${f.buckets.missing} 个。${kindLines}。</p>
        <p>变化原因：未获取到。数据没有写明这些增减是转入、转出、复利还是别的动作。绝对值较大的记录多标成合约，这只是地址类型，不是原因。</p>
        <div class="scroll"><table>
          <thead><tr><th class="num">#</th><th>类型</th><th>地址</th><th class="num">change_rm</th><th>原文</th></tr></thead>
          <tbody>${moverRows || `<tr><td colspan="5">未获取到</td></tr>`}</tbody>
        </table></div>`;
      return;
    }
    if (topic === "bridge") {
      const judged = root.AnubisAnomaly.judgeCrossChain(data);
      const ids = ["bridge-chart", "bridge-agg", "bridge-proto"];
      const lines = ids.map((id) => {
        const hit = judged.byId[id];
        if (!hit) return `<li>${s.esc(id)}：未获取到</li>`;
        const day = hit.dayPct == null ? "日环比未获取到" : "日环比 " + s.fmtPct(hit.dayPct);
        return `<li>${s.esc(hit.label)}：${day}。${hit.flagged ? "越过阈值，记为异常。" : "没有越过阈值，不标记。"} ${s.esc(hit.magnitude || "")}</li>`;
      }).join("");
      const pts = (((data.sparklines || {}).bridge_volume || {}).points) || [];
      const rows = pts.map((p) => `<tr><td>${s.esc(p.t || "")}</td><td>${s.esc(s.shanghai(p.as_of))}</td><td class="num">${s.fmtMoney(p.v)}</td></tr>`).join("");
      const overview = ((data.bridge || {}).defillama_overview) || {};
      const proto = overview.protocol_anubis_bridge || {};
      const last = pts[pts.length - 1];
      const same = last && proto.total24h_usd != null && Number(last.v) === Number(proto.total24h_usd);
      host.innerHTML = `
        <p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>
        <h1>桥流量有没有越过异常阈值？</h1>
        <ul>${lines}</ul>
        <p>汇总 24h ${s.fmtMoney(overview.total24h_usd)}，已发布 1 日变化 ${s.fmtPct(overview.change_1d_pct_aggregate)}。协议 ${s.esc(proto.name || "Anubis Bridge")} 24h ${s.fmtMoney(proto.total24h_usd)}，已发布 1 日变化 ${s.fmtPct(proto.change_1d_pct)}。日切序列最后一点 ${last ? s.fmtMoney(last.v) : "未获取到"}（${s.esc(last && last.t || "")}）。${same ? "本轮这一点的数字与协议 24h 相同，与汇总 24h 不同。" : "本轮三个口径的数字关系以表为准，不互相改写。"}</p>
        <p>这些日切点在上海时间 08:00 附近，不是 06:00 / 14:00 / 22:00 抓取轮次，所以连续轮次规则用不上。页面没有写明流量变化的原因，这里也不补原因。</p>
        <div class="scroll"><table><thead><tr><th>日</th><th>时间</th><th class="num">日切序列</th></tr></thead><tbody>${rows || `<tr><td colspan="3">未获取到</td></tr>`}</tbody></table></div>
        <p class="note">${s.esc(root.AnubisAnomaly.anomalyRulesNote())}</p>`;
    }
  }

  async function shuju() {
    const data = await S().loadData();
    root.AnubisDash.render(document.getElementById("content"), data, { scope: "public" });
  }

  function gateHtml() {
    return `
      <div class="banner" id="member-gate">
        <strong>真实登录还没有接上。</strong>
        <p>仓库里没有站长账号系统、微信或收件邮箱。下面的用户名和密码不会被核验，也不会发到服务器。要看会员页里的池子、前五十和历史序列，只能在这台浏览器留下一个本地标记。</p>
        <form id="login-form">
          <label class="field">用户名<input name="user" autocomplete="off" placeholder="尚未配置" /></label>
          <label class="field section-gap">密码<input name="pass" type="password" autocomplete="off" placeholder="尚未配置" /></label>
          <p class="row"><button class="btn" type="submit">提交登录</button> <button class="btn ghost" type="button" id="enter-local">用本地标记进入</button></p>
          <p class="note" id="login-msg"></p>
        </form>
      </div>`;
  }

  async function members() {
    const s = S();
    const host = document.getElementById("content");
    const paint = async () => {
      if (!s.memberMarked()) {
        host.innerHTML = `<h1>会员数据</h1>${gateHtml()}`;
        const form = document.getElementById("login-form");
        form.addEventListener("submit", (ev) => {
          ev.preventDefault();
          document.getElementById("login-msg").textContent = "未配置真实校验。这次提交没有被核验，也没有离开这台浏览器。";
        });
        document.getElementById("enter-local").addEventListener("click", () => {
          s.markMember();
          paint();
        });
        return;
      }
      const data = await s.loadData();
      host.innerHTML = `
        <div class="banner"><strong>当前是本地标记，不是已验证账号。</strong>
          <p>池深度、前五十和历史序列都来自公开 data.json。标记不会解锁额外未公开数据。站长接入真实登录之前，这里一直这样标明。</p>
          <p class="row"><a class="btn" href="${s.siteRoot()}members/tiwen.html">提问</a> <a class="btn ghost" href="${s.siteRoot()}members/wenda.html">问答墙</a> <button class="btn ghost" type="button" id="leave-local">清除本地标记</button></p>
        </div>`;
      const mountPoint = document.createElement("div");
      host.appendChild(mountPoint);
      root.AnubisDash.render(mountPoint, data, { scope: "member" });
      document.getElementById("leave-local").addEventListener("click", () => {
        s.clearMember();
        paint();
      });
    };
    await paint();
  }

  async function qa() {
    const s = S();
    const host = document.getElementById("content");
    let file;
    try {
      const res = await fetch(s.siteRoot() + "qa/questions.json", { cache: "no-store" });
      if (!res.ok) throw new Error("读取 qa/questions.json 失败");
      file = await res.json();
    } catch (err) {
      host.innerHTML = `<h1>问答墙</h1><p class="err">未获取到。${s.esc(err.message)}</p>`;
      return;
    }
    const items = Array.isArray(file.items) ? file.items : [];
    const cards = items.length ? items.map((item) => `
      <article class="qa-item">
        <h3>${s.esc(item.question || "未获取到")}</h3>
        <p class="note">提问时间 ${s.esc(s.shanghai(item.asked_at))}。${s.esc(item.source || "")}</p>
        <p>${s.esc(item.answer || "未获取到")}</p>
        <p class="note">回答时间 ${item.answered_at ? s.esc(s.shanghai(item.answered_at)) : "未获取到"}</p>
      </article>`).join("") : `<p>暂无已发布问答。站长把条目写进 qa/questions.json 之后，这里才会出现。</p>`;
    host.innerHTML = `
      <h1>问答墙</h1>
      <div class="banner"><strong>收件箱：${s.esc(file.inbox_status || "未获取到")}</strong><p>${s.esc(file.inbox_note || "")}</p></div>
      ${cards}
      <p><a class="btn" href="${s.siteRoot()}members/tiwen.html">去提问</a></p>`;
  }

  function ask() {
    const s = S();
    const kind = document.body.dataset.ask || "question";
    const host = document.getElementById("content");
    const title = kind === "consult" ? "咨询" : "向站长提问";
    const key = "anubis-nav-draft-questions";
    const read = () => {
      try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { return []; }
    };
    const write = (rows) => {
      try { localStorage.setItem(key, JSON.stringify(rows.slice(0, 20))); } catch (e) { /* ignore */ }
    };
    const renderDrafts = () => {
      const rows = read();
      const box = document.getElementById("drafts");
      if (!box) return;
      box.innerHTML = rows.length
        ? `<h2>只存在这台浏览器里的草稿</h2><p class="note">站长看不到这些草稿。</p>` + rows.map((r) => `<article class="qa-item"><h3>${s.esc(r.question)}</h3><p class="note">${s.esc(r.at)}</p></article>`).join("")
        : `<p class="note">这台浏览器里还没有草稿。</p>`;
    };
    host.innerHTML = `
      <h1>${title}</h1>
      <div class="banner"><strong>微信、邮箱和表单投递地址都未获取到。</strong><p>提交不会送到任何收件箱。你可以复制备注，等站长公布联系方式后再发。已公开的回答只来自 qa/questions.json。</p></div>
      <form id="ask-form" class="card">
        <label class="field">怎么称呼（可空）<input name="name" autocomplete="off" /></label>
        <label class="field section-gap">问题<textarea name="question" required></textarea></label>
        <p class="row"><button class="btn" type="submit">生成可复制的文本</button></p>
        <p class="note" id="ask-msg"></p>
        <textarea id="ask-copy" readonly hidden></textarea>
      </form>
      <div id="drafts"></div>`;
    renderDrafts();
    document.getElementById("ask-form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const data = new FormData(ev.target);
      const question = String(data.get("question") || "").trim();
      if (!question) return;
      const name = String(data.get("name") || "").trim();
      const at = s.shanghai(new Date().toISOString());
      const text = `【Anubis 导航站${kind === "consult" ? "咨询" : "提问"}】\n称呼：${name || "未留"}\n时间：${at}\n内容：${question}\n（此文本尚未送达站长，因为站内没有收件地址。）`;
      const copy = document.getElementById("ask-copy");
      copy.hidden = false;
      copy.value = text;
      const rows = read();
      rows.unshift({ question, at });
      write(rows);
      document.getElementById("ask-msg").textContent = "没有送出。文本已放在下面，可自行复制。草稿只留在这台浏览器。";
      renderDrafts();
    });
  }

  async function videos() {
    const s = S();
    const host = document.getElementById("outline-list");
    if (!host) return;
    try {
      const res = await fetch(s.siteRoot() + "短视频/index.md", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const text = await res.text();
      const links = [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)];
      if (!links.length) {
        host.innerHTML = "<p>未获取到</p>";
        return;
      }
      const cards = [];
      for (const [, label, href] of links) {
        const path = "短视频/" + href.replace(/^\.\//, "");
        let title = "未获取到";
        try {
          const file = await fetch(s.siteRoot() + path, { cache: "no-store" });
          if (file.ok) {
            const md = await file.text();
            const found = md.match(/\*\*标题：\*\*\s*(.+)/);
            title = found ? found[1].trim() : "未获取到";
          }
        } catch (e) { title = "未获取到"; }
        cards.push(`<article class="card summary-card"><h3>${s.esc(title)}</h3><p class="note">${s.esc(label)}</p><p><a href="${s.siteRoot()}${s.esc(path)}">打开大纲原文</a></p><div class="summary-slot"><span>图文摘要卡预留位</span></div></article>`);
      }
      host.innerHTML = cards.join("");
    } catch (err) {
      host.innerHTML = `<p>未获取到（${s.esc(err.message)}）</p>`;
    }
  }

  async function community() {
    const s = S();
    const host = document.getElementById("content");
    const data = await s.loadData();
    const community = data.community || {};
    const tg = (community.telegram || []).map((g) => `<li>${s.safeUrl(g.url) ? `<a href="${s.esc(g.url)}" target="_blank" rel="noopener">${s.esc(g.title || g.url)}</a>` : s.esc(g.title || "未获取到")} ｜ ${s.esc(g.kind || "未获取到")} ｜ ${g.members != null ? s.fmtNum(g.members, 0) + " 人" : "人数未获取到"}<div class="note">${s.esc(g.listed_from || "")}</div></li>`).join("");
    const discord = community.discord || {};
    const x = (community.x_accounts || []).map((a) => `<li>${s.safeUrl(a.profile_url) ? `<a href="${s.esc(a.profile_url)}" target="_blank" rel="noopener">@${s.esc(a.handle)}</a>` : s.esc(a.handle || "未获取到")} ｜ 粉丝 ${a.followers == null ? s.esc(a.status || "未获取到") : s.fmtNum(a.followers, 0)}</li>`).join("");
    host.innerHTML = `
      <p class="sub" id="metaLine">${s.esc(s.metaLine(data))}</p>
      <h1>社群入口</h1>
      <p>只放 data.json 里已经抓到的公开链接。没有的入口留空，不编网址。</p>
      <section class="card section-gap"><h2>Telegram</h2><ul>${tg || "<li>未获取到</li>"}</ul></section>
      <section class="card section-gap"><h2>Discord</h2><p>${s.esc(discord.status || "未获取到")}</p><p class="note">${s.esc(discord.reason || "")}</p><div class="qr-slot"><strong>Discord 预留位</strong><span>未获取到邀请链接，这里不放假地址。</span></div></section>
      <section class="card section-gap"><h2>X 账号</h2><ul>${x || "<li>未获取到</li>"}</ul><p class="note">观察 ${s.esc(s.shanghai(community.x_observed_at || community.observed_at))}。</p></section>`;
  }

  const pages = S().pages;
  pages.home = home;
  pages.wenda = wenda;
  pages.analysis = analysis;
  pages.shuju = shuju;
  pages.members = members;
  pages.qa = qa;
  pages.ask = ask;
  pages.videos = videos;
  pages.community = community;
})(typeof globalThis !== "undefined" ? globalThis : this);
