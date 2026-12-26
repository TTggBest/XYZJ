(() => {
  "use strict";

  const auth = window.ZhijuAuthState;
  const accountCenter = window.ZhijuAccountCenter;
  const { localDate, resetDateToToday, shouldShowScrollTop } = window.ZhijuRuntimeViewState;
  const MEDIA_GROUPS_PER_PAGE = 20;
  const NODE_TYPES = ["search", "title", "cover_scene", "cover", "description", "community_scene", "community", "merge"];
  const NODE_LABELS = { search: "搜索", title: "标题", cover_scene: "封面场景规划", community_scene: "社群场景规划", cover: "封面", description: "说明", community: "社群", merge: "合成" };
  const STATUS_LABELS = {
    active: "启用", enabled: "启用", inactive: "停用", suspended: "停用", revoked: "已撤销", retired: "已退役", new: "待配置", archived: "已归档", paused: "已暂停", authorized: "已授权", connected: "已接入", analyzed: "已分析", branded: "已装修", configured: "已配置", scheduled: "已排期",
    pending_dispatch: "待下发", dispatched: "已下发", running: "进行中", completed: "已完成", failed: "失败", cancelled: "已取消", pending: "待处理",
    reserved: "已预留", confirmed: "已确认", published: "已发布", draft: "草稿", ready: "已就绪", review_pending: "待审核", approved: "已通过",
    changes_requested: "需重做", delivered: "已交付", waiting: "等待中", in_progress: "进行中", succeeded: "已完成", skipped: "已跳过", retrying: "重试中",
    private: "私享", public: "公开", unlisted: "不公开", upload: "已上传", processed: "已处理", disabled: "停用", deprecated: "已弃用",
    missing: "缺失", partial: "部分就绪", expired: "已过期", reauthorization_required: "需重新授权", blocked: "禁用", calibrated: "已校准",
    processing: "处理中", classified: "分类完成", partially_classified: "部分匹配", logo_ready: "Logo 已生成", partially_generated: "部分生成",
    not_started: "未开始", not_producing: "不制作", queued: "已排队", interrupted: "执行中断", heartbeat_delayed: "连接待确认", needs_user_review: "生成失败", text_ready: "文本已完成"
  };
  const DRAMA_PRODUCTION_NODES = [
    ["cloud_download_status", "网盘下载"],
    ["parameter_normalization_status", "统一参数"],
    ["youtube_upload_status", "上传 YouTube"],
    ["copyright_verification_status", "版权验证"],
    ["subtitle_extraction_status", "字幕提取"],
    ["guishou_upload_status", "鬼手上传"],
    ["role_extraction_status", "角色提取"],
    ["tts_status", "TTS"],
    ["production_completion_status", "制作完成"]
  ];
  const VIEW_META = {
    channelLedger: ["频道", "剧目台账"],
    todayReleases: ["排期", "今日上线"], xiaowuSync:["运营资料","同步小五"], scheduleProgress:["排期","排期进度"], channelAnalysis: ["频道", "频道分析"], dashboard: ["总览", "运营总览"], channels: ["频道", "频道管理"], dramas: ["剧库", "本地剧库"], dramaProgress: ["剧库", "制剧进度"], schedules: ["排期", "频道排期"], publishSlots: ["排期", "频道档期表"], channelCadence: ["排期", "频道更新配置"],
    workorders: ["工单", "工单列表"], packages: ["运营包", "运营包列表"], youtube: ["YouTube", "YouTube 数据"],
    media: ["素材", "素材资产"], skills: ["Skills", "Skills 管理"], logs: ["系统日志", "状态与审计日志"], settings: ["设置", "系统设置"], accounts: ["账号", "账号中心"]
  };
  const BUILDER_ONLY_VIEWS = new Set(["skills", "logs", "settings"]);
  const state = { view: "dashboard", deviceRole: "", deployment: "local", runtimeConfigFailed: false, date: localDate(), dateManuallySet: false, channels: [], channelAudience: "", channelLanguage: "", channelDetail: null, channelDetailId: "", channelDetailTab: "basic", channelImport: null, dramas: [], dramaLibrary: null, dramaLibraryPage: 1, dramaLibraryPageSize: 50, dramaLibrarySortBy: "drama_number", dramaLibrarySortOrder: "asc", dramaLibrarySearch: "", dramaLibraryStatus: "", dramaLibraryBatch: "", dramaProgress: null, dramaProgressPage: 1, dramaProgressPageSize: 50, dramaProgressSortOrder: "asc", dramaProgressSearch: "", dramaProgressBatch: "", dramaProgressStatus: "", dramaProgressNode: "", dramaProgressNodeStatus: "", dramaDetail: null, dramaDetailTab: "basic", schedules: [], scheduleChannelId: "", scheduleViewMode: "day", scheduleFullPage: 1, scheduleFullPageSize: 50, scheduleFullSortOrder: "asc", scheduleFullSearch: "", scheduleFull: null, publishSlots: [], cadenceTemplates: [], tasks: [], workorders: [], packageItems: [], packageWorkOrderTotal: 0, packageChannel: "", packageStatus: "", packageSearch: "", packageInspectionLastIndex: { generated: -1, images: -1, completed: -1 }, packageInspectionHighlightTimer: null, packageDetailOrigin: null, events: [], demo: null, copyValues: new Map(), logoProfiles: [], imageRuns: [], imageRunHistoryTotal: 0, mediaRunHistoryExpanded: false, mediaRunHistoryPage: 1, imageBatches: [], mediaAssets: [], mediaContexts: [], mediaCoverage: [], mediaGroups: [], visibleMediaGroups: [], mediaBatchId: "", mediaLanguage: "", mediaChannel: "", mediaStatus: "", mediaPackageId: "", mediaMissingPackageId: "", mediaPage: 1, mediaViewer: null, mediaStripHideTimer: null, channelDramaTypes: [], v14Config: null, settingsTab: "cadence", realtimeSource: null, realtimeConnecting: false, realtimeRefreshTimer: null };
  const el = id => document.getElementById(id);
  Object.assign(state, {dramaLibraryKind:"live_action"});
  Object.assign(state, { ledgerChannelId: "", ledgerSearch: "", ledgerVisibility: "", ledgerScheduled: "",
    ledgerSortBy: "drama_code", ledgerSortOrder: "asc", ledgerPage: 1, ledgerPageSize: 50, ledgerReturnY: 0 });
  const root = el("viewRoot");
  Object.assign(state, {xiaowuKind:"binding", xiaowuPreviews:{binding:null,cid:null}, xiaowuFiles:{binding:[],cid:[]}, xiaowuBusy:{binding:false,cid:false}, xiaowuErrors:{binding:"",cid:""}});
  Object.assign(state, {packageCopyConfirmations:new Map(), packageSelectedIds:new Set(), packageSelectionScope:"", packageViewMode:"date", packageHistoryChannel:""});
  const emptyPageState = structuredClone(state);
  const youtubeReauthorizationChannels = new Set();
  let channelAvatarSyncRevision = null;
  let realtimeRetryTimer = null;
  let realtimeGeneration = 0;
  let dramaPackageHistory = null, dramaPackageSelected = new Set(), dramaPackageDetails = new Map();
  let workProgressTimer = null, workProgressBusy = false, drawerGeneration = 0;
  state.workDetailId = "";

  function renderYouTubeReauthorizationNotice() {
    const notice = el("youtubeReauthorizationNotice");
    notice.hidden = youtubeReauthorizationChannels.size === 0;
    const canManage = auth.can("channel.manage") || auth.current()?.platform_role === "super_admin";
    notice.innerHTML = [...youtubeReauthorizationChannels].map(id => {
      const channel = state.channels.find(item => item.channel_id === id);
      return `<div><span>${esc(channel?.display_name || channel?.original_name || "当前频道")}：YouTube 授权已失效或权限不足，请重新授权后重试。</span>${canManage ? `<button class="button button-secondary button-small" data-action="authorize-youtube-channel" data-id="${esc(id)}">${icon("key-round")} 重新授权</button>` : "<span>请联系频道管理员重新授权。</span>"}</div>`;
    }).join("");
    renderIcons();
    syncTopbarHeight();
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
  }
  function channelAuthorizationStatus(channel) {
    return channel.youtube_authorization_status || (channel.authorized_account_count > 0 ? "authorized" : "pending");
  }
  function sourceLanguageBadge(language) {
    const code = String(language || "").trim().toLowerCase();
    const text = code === "zh" ? "中文" : code === "en" ? "英语" : "";
    return text ? `<span class="tag source-language-badge" title="剧目原始语言">原片·${text}</span>` : "";
  }
  function fmt(value, dateOnly = false) {
    if (!value) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return esc(value);
    return dateOnly ? date.toLocaleDateString("zh-CN") : date.toLocaleString("zh-CN", { hour12: false });
  }
  function fmtUtc(value, dateOnly = false) {
    if (!value) return "—";
    const text = String(value);
    const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(text) ? text : `${text}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return esc(value);
    const options = { timeZone: "Asia/Shanghai" };
    return dateOnly
      ? date.toLocaleDateString("zh-CN", options)
      : date.toLocaleString("zh-CN", { ...options, hour12: false });
  }
  function shortId(value) { return value ? `${String(value).slice(0, 8)}…` : "—"; }
  function label(value) { return STATUS_LABELS[value] || value || "—"; }
  function statusClass(value) {
    if (["active", "authorized", "connected", "completed", "succeeded", "approved", "published", "ready", "delivered", "confirmed", "calibrated", "classified", "logo_ready", "text_ready"].includes(value)) return "is-green";
    if (["failed", "cancelled", "blocked", "changes_requested", "expired", "reauthorization_required", "not_producing", "interrupted", "needs_user_review"].includes(value)) return "is-red";
    if (["running", "in_progress", "dispatched", "review_pending", "retrying"].includes(value)) return "is-blue";
    if (["pending", "pending_dispatch", "reserved", "draft", "partial", "partially_classified", "partially_generated", "waiting", "heartbeat_delayed"].includes(value)) return "is-amber";
    return "";
  }
  function tag(value) { return `<span class="tag ${statusClass(value)}">${esc(label(value))}</span>`; }
  function scheduleDramaCell(item, channel) {
    const dramaName = item.chinese_title;
    const language = String(channel?.default_language || "").trim();
    const uploadLanguage = {
      pt: "葡萄牙语", "pt-br": "葡萄牙语", "pt-pt": "葡萄牙语",
      "巴西葡萄牙语": "葡萄牙语", "欧洲葡萄牙语": "葡萄牙语",
      id: "印尼语", "印度尼西亚语": "印尼语", vi: "越南语", zh: "中文"
    }[language.toLowerCase()] || (language ? languageLabel(language).split("（")[0] : "");
    const uploadTitle = dramaName && uploadLanguage ? `${dramaName}_${uploadLanguage}` : "";
    const name = dramaName
      ? `<button type="button" class="cell-main schedule-copy-name" data-action="copy-schedule-text" data-label="剧名" data-value="${esc(dramaName)}" title="复制剧名：${esc(dramaName)}">${esc(dramaName)}</button>`
      : '<span class="cell-main">—</span>';
    const copyTitle = uploadTitle
      ? `<button type="button" class="schedule-copy-title" data-action="copy-schedule-text" data-label="标题" data-value="${esc(uploadTitle)}" title="复制标题：${esc(uploadTitle)}">复制标题</button>`
      : "";
    return `<div class="schedule-drama-main">${name}${copyTitle}</div>${scheduleDramaCode(item)}`;
  }
  function scheduleDramaCode(item) {
    const status = item.drama_production_status || "not_started";
    const text = { completed: "完成", in_progress: "未完成", not_started: "未开始" }[status];
    return `<span class="cell-sub"><span class="mono">${esc(item.drama_code)}</span> <span class="tag ${statusClass(status)}" title="剧库制作状态">${esc(text)}</span> ${sourceLanguageBadge(item.source_language)}</span>`;
  }
  function icon(name) { return `<i data-lucide="${name}"></i>`; }
  function renderIcons() { if (window.lucide) window.lucide.createIcons({ attrs: { "aria-hidden": "true" } }); }
  function query(params) {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== "") search.set(key, value); });
    return search.toString() ? `?${search}` : "";
  }
  async function api(path, options = {}) {
    try {
      const result = await auth.request(fetch, path, options);
      return path.split("?")[0] === "/channels/overview"
        ? window.ZhijuOperationsPageData.sortChannels(result) : result;
    } catch (error) {
      if (error.detail?.code === "youtube_reauthorization_required" && error.detail.channel_id) {
        youtubeReauthorizationChannels.add(error.detail.channel_id);
        renderYouTubeReauthorizationNotice();
      }
      throw error;
    }
  }
  function notify(message, isError = false) {
    if (!auth.current()) return;
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " is-error" : ""}`;
    toast.textContent = message;
    el("toastStack").appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }
  function updateScrollTopButton() {
    el("scrollTopButton").hidden = !auth.current() || !shouldShowScrollTop(window.scrollY, window.innerHeight);
  }
  function loading() { root.innerHTML = `<div class="loading"><div><div class="spinner"></div><p>正在读取数据库</p></div></div>`; }
  function empty(title, description, action = "", actionLabel = "") {
    return `<div class="empty-state"><div><div class="empty-icon">${icon("database")}</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${action ? `<button class="button button-primary" data-action="${action}">${icon("plus")} ${esc(actionLabel)}</button>` : ""}</div></div>`;
  }
  function section(title, subtitle, body, actions = "", subtitleIsHtml = false) {
    return `<section class="section"><header class="section-head"><div class="section-title"><h2>${esc(title)}</h2>${subtitle ? `<p>${subtitleIsHtml ? subtitle : esc(subtitle)}</p>` : ""}</div>${actions}</header>${body}</section>`;
  }
  function table(headers, rows, minWidth = 760, wrapClass = "") {
    return `<div class="table-wrap ${wrapClass}"><table class="data-table" style="min-width:${minWidth}px"><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  }
  function progress(value) {
    const safe = Math.max(0, Math.min(100, Number(value || 0)));
    return `<div class="progress"><div class="progress-row"><span>总进度</span><strong>${safe}%</strong></div><div class="progress-track"><div class="progress-bar" style="width:${safe}%"></div></div></div>`;
  }
  function nodesStrip(nodes = {}) {
    const types = NODE_TYPES.filter(type => !type.endsWith("_scene") || type in nodes);
    return `<div class="node-strip" title="${types.map(type => NODE_LABELS[type]).join(" · ")}">${types.map(type => {
      const status = nodes[type]?.status;
      const cls = ["completed", "succeeded"].includes(status) ? "is-done" : ["running", "in_progress"].includes(status) ? "is-active" : status === "failed" ? "is-failed" : "";
      return `<span class="node-dot ${cls}" title="${NODE_LABELS[type]}：${label(status)}"></span>`;
    }).join("")}</div>`;
  }
  let modalGeneration=0;
  function openModal(title, body) { modalGeneration++;el("modalTitle").textContent = title; el("modalBody").innerHTML = body; el("modalBackdrop").hidden = false; renderIcons(); }
  function closeModal() { modalGeneration++;el("modalBackdrop").hidden = true; el("modalBody").innerHTML = ""; }
  function openDrawer(title, body, workId = "") { drawerGeneration++; state.workDetailId = workId; el("drawerTitle").textContent = title; el("drawerBody").innerHTML = body; el("drawerBackdrop").hidden = false; renderIcons(); }
  function closeDrawer() { drawerGeneration++; state.workDetailId = ""; el("drawerBackdrop").hidden = true; }
  function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
  function idempotency(prefix, ...parts) { return `${prefix}:${parts.join(":")}:${Date.now()}`.slice(0, 160); }
  async function copyText(value) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
    const textarea = document.createElement("textarea"); textarea.value = value; textarea.style.position = "fixed"; textarea.style.opacity = "0"; document.body.appendChild(textarea); textarea.select(); document.execCommand("copy"); textarea.remove();
  }
  function readFileDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("图标文件读取失败"));
      reader.readAsDataURL(file);
    });
  }

  function setLoginBusy(busy, message = "") {
    for (const id of ["loginName", "loginPassword", "loginSubmit"]) el(id).disabled = busy;
    el("loginStatus").textContent = message;
  }
  function closeAccountMenu() { el("accountMenu").hidden = true; el("accountButton").setAttribute("aria-expanded", "false"); }
  let sessionHeartbeatTimer;
  function scheduleSessionHeartbeat(revision = auth.capture()) {
    clearTimeout(sessionHeartbeatTimer);
    sessionHeartbeatTimer = setTimeout(async () => {
      if (!auth.current() || !auth.isCurrent(revision)) return;
      try {
        await api("/auth/me", { expectedRevision: revision });
      } catch {
        // The shared API handler clears an expired session. Transient failures retry.
      }
      if (auth.current() && auth.isCurrent(revision)) scheduleSessionHeartbeat(revision);
    }, 5 * 60 * 1000);
  }
  function clearPageSession() {
    clearTimeout(sessionHeartbeatTimer);
    clearTimeout(releaseReminderTimer);
    clearTimeout(releaseRefreshTimer);
    el("releaseReminderCount").hidden = true;
    dramaPackageHistory = null; dramaPackageSelected = new Set(); dramaPackageDetails = new Map();
    youtubeReauthorizationChannels.clear();
    el("youtubeReauthorizationNotice").hidden = true;
    el("youtubeReauthorizationNotice").innerHTML = "";
    closeRealtime(); closeMediaViewer();
    clearTimeout(state.realtimeRefreshTimer); clearTimeout(state.packageInspectionHighlightTimer);
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, structuredClone(emptyPageState), { date: localDate() });
    for (const id of ["viewRoot", "modalBody", "drawerBody", "toastStack", "tenantSelect"]) el(id).innerHTML = "";
    for (const id of ["accountIdentity", "accountContext", "accountDevice", "tenantBanner", "modalTitle", "drawerTitle", "tenantSwitchError"]) el(id).textContent = "";
    for (const id of ["modalBackdrop", "drawerBackdrop", "tenantBanner", "tenantSwitchForm", "accountManage", "scrollTopButton"]) el(id).hidden = true;
    el("appShell").classList.remove("mobile-nav-open", "is-workspace-scroll-locked");
    root.classList.remove("is-workspace-scroll-locked");
    closeAccountMenu();
    el("appShell").hidden = true; el("loginShell").hidden = false;
    el("loginPassword").value = ""; el("loginError").hidden = true;
    setLoginBusy(false); el("loginName").focus();
  }
  function renderAccount() {
    const user = auth.current(); if (!user) return;
    const rights = auth.access();
    el("accountIdentity").textContent = user.display_name;
    el("accountContext").textContent = `${user.current_tenant?.company_name || "未选择主账号"} · ${auth.roleLabel(user.platform_role || user.membership_role)}`;
    el("accountDevice").textContent = user.device ? `当前设备：${user.device.display_name}` : "当前设备未登记";
    el("accountManage").hidden = !(rights.users || rights.tenants || rights.devices);
    el("tenantBanner").hidden = !rights.superAdmin;
    el("tenantBanner").textContent = rights.superAdmin ? `超级管理员模式 · 当前管理：${user.current_tenant?.company_name || "请选择主账号"}` : "";
    el("tenantSwitchForm").hidden = !rights.switchTenant;
    el("tenantSelect").innerHTML = rights.switchTenant ? `<option value="">请选择公司</option>${(user.switchable_tenants || []).map(item => `<option value="${esc(item.id)}" ${item.id === user.tenant_id ? "selected" : ""}>${esc(item.company_name)}（${esc(item.short_name)}）</option>`).join("")}` : "";
    syncTopbarHeight();
  }

  function syncTopbarHeight() {
    const height = Math.ceil(document.querySelector(".topbar")?.getBoundingClientRect().height || 0);
    if (height) document.documentElement.style.setProperty("--topbar-height", `${height}px`);
  }
  async function startApplication() {
    if (!auth.current()) return;
    scheduleSessionHeartbeat();
    el("loginShell").hidden = true; el("appShell").hidden = false; renderAccount(); renderIcons();
    await Promise.all([checkHealth(), connectRealtime()]);
    if (!auth.current()) return;
    if (!auth.current().tenant_id) {
      if (auth.current().platform_role === "super_admin" && state.runtimeConfigFailed) {
        root.innerHTML = empty("系统配置读取失败", "请刷新重试；在配置读取成功前不会进入平台管理。", "", "");
      } else if (auth.current().platform_role === "super_admin" && auth.canView("accounts", state.deviceRole)) {
        await loadView("accounts");
      } else {
        root.innerHTML = empty("没有可管理的公司", "当前账号未获得公司成员权限，请联系超级管理员。", "", "");
        el("accountMenu").hidden = false; el("accountButton").setAttribute("aria-expanded", "true");
      }
      return;
    }
    await loadView("dashboard");
    pollReleaseReminders(auth.capture());
  }
  async function bootstrapAuth() {
    setLoginBusy(true, "正在确认登录状态…");
    try { if (await auth.resolveBootstrap(api)) await startApplication(); }
    catch (error) { if (error.name !== "AbortError") { el("loginError").textContent = error.message; el("loginError").hidden = false; } }
    finally { setLoginBusy(false); }
  }
  async function showAccounts() {
    const rights = auth.access();
    const tenants = rights.tenants ? await api("/platform/tenants") : [auth.current().current_tenant].filter(Boolean);
    const tenantId = tenants.find(item => item.id === (state.accountTenantId || auth.current().tenant_id))?.id || tenants[0]?.id || "";
    const [users, bindings] = await Promise.all([
      rights.users && tenantId ? api(auth.usersPath(tenantId)) : [],
      rights.devices && tenantId ? api(`/platform/device-bindings?tenant_id=${encodeURIComponent(tenantId)}`) : [],
    ]);
    const model = { tenants, tenantId, users, bindings };
    state.accountModel = model; state.accountTenantId = model.tenantId;
    if (!rights.tenants) { root.innerHTML = accountCenter.render(model); return; }
    const companies = tenants.map(item => `<button type="button" class="account-company ${item.id === tenantId ? "is-active" : ""}" data-account-action="select-tenant" data-id="${esc(item.id)}"><span>${esc(item.company_name)}</span><small>${esc(item.short_name)}</small></button>`).join("");
    const company = tenants.find(item => item.id === tenantId);
    const memberRows = users.map(user => `<tr><td><span class="cell-main">${esc(user.display_name)}</span><span class="cell-sub">${esc(user.login_name)}</span></td><td>${esc(auth.roleLabel(user.role_code))}</td><td>${tag(user.membership_status)}</td><td>${user.lease_expires_at ? fmtUtc(user.lease_expires_at) : "继承公司"}</td><td><div class="account-row-actions">${auth.canManageUser(user) ? `<button type="button" class="button button-secondary button-small" data-account-action="edit-user" data-id="${esc(user.id)}">编辑</button><button type="button" class="button button-secondary button-small" data-account-action="reset-password" data-id="${esc(user.id)}">重置密码</button>` : "—"}</div></td></tr>`);
    const bindingRows = bindings.map(binding => `<tr><td><span class="cell-main">${esc(binding.device_name)}</span><span class="cell-sub mono">${esc(binding.device_id)}</span></td><td><span class="cell-main">${esc(binding.user_display_name)}</span><span class="cell-sub">${esc(binding.login_name)}</span></td><td>${esc(binding.tenant_name)}</td><td>${tag(binding.device_status)}</td><td>${binding.login_mode === "auto_login" ? "免登录" : "账号密码"}</td><td>${binding.expires_at ? fmtUtc(binding.expires_at) : "随账号有效期"}</td><td>${binding.binding_status !== "revoked" ? `<button type="button" class="button button-danger button-small" data-account-action="revoke-binding" data-id="${esc(binding.id)}">撤销绑定</button>` : "—"}</td></tr>`);
    root.innerHTML = `<div class="page-stack account-center account-hierarchy"><section class="section"><header class="section-head"><div class="section-title"><h2>公司 → 成员</h2><p>先选择公司，再管理该公司的成员和客户访问设备。</p></div><button type="button" class="button button-primary" data-account-action="new-tenant">创建公司</button></header><div class="account-company-picker">${companies}</div></section><section class="section"><header class="section-head"><div class="section-title"><h2>成员 · ${esc(company?.company_name || "请选择公司")}</h2><p>账号租约与成员关系共同决定登录有效期。</p></div><div class="account-row-actions"><button type="button" class="button button-secondary" data-account-action="new-user">创建成员</button><button type="button" class="button button-secondary" data-account-action="transfer-owner" data-id="${esc(tenantId)}">转交负责人</button></div></header>${table(["成员 / 登录名", "角色", "状态", "有效期", "操作"], memberRows, 820)}</section><section class="section"><header class="section-head"><div class="section-title"><h2>客户访问设备</h2><p>用于客户登录与会话审计，不是 AI Worker；绑定需在超级代码机本地完成。</p></div></header>${table(["设备名称 / 设备 ID", "用户 / 登录名", "公司", "设备状态", "登录方式", "有效期", "操作"], bindingRows, 1080)}</section></div>`;
  }

  auth.subscribe(user => { if (user) renderAccount(); else clearPageSession(); });

  async function checkHealth() {
    if (!auth.current()) return;
    try {
      const health = await api("/api/health");
      const ok = Boolean(health.ok && health.database?.ok);
      const production = health.environment === "production";
      const environmentState = el("environmentState");
      environmentState.hidden = false;
      environmentState.className = `environment-state ${production ? "is-production" : "is-development"}`;
      environmentState.textContent = production ? "生产环境" : "开发环境";
      el("dbState").innerHTML = `<span class="status-dot ${ok ? "is-ok" : "is-error"}"></span><span>${ok ? "MySQL 已连接" : "MySQL 异常"}</span>`;
      el("sideStatusDot").className = `status-dot ${ok ? "is-ok" : "is-error"}`;
      el("sideStatusText").textContent = ok ? "数据库已连接" : "数据库异常";
      el("sideRuntimePort").textContent = `Web · ${health.web_port}`;
    } catch (error) {
      if (!auth.current() || error.name === "AbortError") return;
      el("dbState").innerHTML = `<span class="status-dot is-error"></span><span>服务不可用</span>`;
      el("sideStatusDot").className = "status-dot is-error";
      el("sideStatusText").textContent = "服务不可用";
    }
  }

  async function showDashboard() {
    const [channels, tasks, workorders, events] = await Promise.all([
      api("/channels/overview"), api(`/tasks/overview${query({ task_date: state.date })}`), api("/work-orders/overview"), auth.canView("logs", state.deviceRole) ? api("/system-events?limit=8") : Promise.resolve([])
    ]);
    Object.assign(state, { channels, tasks, workorders, events });
    const todayOrders = workorders.filter(item => item.production_date === state.date);
    const pendingPackages = workorders.filter(item => ["review_pending", "changes_requested"].includes(item.package_status));
    const rows = todayOrders.slice(0, 8).map(item => `<tr><td><span class="cell-main">${esc(item.chinese_title)}</span><span class="cell-sub mono">${esc(item.business_drama_id)}</span></td><td>${esc(item.channel_name)}</td><td>${nodesStrip(item.nodes)}</td><td>${progress(item.progress_percent)}</td><td>${tag(item.work_order_status)}</td><td><button class="button button-secondary button-small" data-action="work-detail" data-id="${item.work_order_id}">${icon("arrow-right")} 详情</button></td></tr>`);
    const activity = events.length ? `<div class="section-body activity-list">${events.map(item => `<div class="activity"><div><strong>${esc(item.entity_type)} · ${esc(label(item.new_status))}</strong><p>${esc(item.reason)}<br>${fmtUtc(item.occurred_at)}</p></div></div>`).join("")}</div>` : empty("暂无系统动态", "数据库中尚无状态变更记录。", "", "");
    root.innerHTML = `<div class="page-stack">
      <div class="kpi-grid">
        ${kpi("radio-tower", "运营频道", channels.filter(x => !x.deleted_at).length, `${channels.filter(x => x.authorized_account_count > 0).length} 个已绑定授权`)}
        ${kpi("clipboard-list", "今日工单", tasks.length, `${tasks.filter(x => x.task_status === "pending_dispatch").length} 条待生产`)}
        ${kpi("list-checks", "进行中工单", todayOrders.filter(x => ["running", "dispatched"].includes(x.work_order_status)).length, `${todayOrders.length} 条当日工单`)}
        ${kpi("package-check", "待审核运营包", pendingPackages.length, "生产完成后统一审核")}
      </div>
      <div class="dashboard-grid">
        ${section("今日生产进度", `${state.date} · 按所选流程显示生产节点`, rows.length ? table(["剧目", "频道", "节点", "进度", "状态", ""], rows, 850) : empty("今日还没有生产工单", "工单开始生产后，对应流程的生产节点会在这里显示。", "go-workorders", "进入工单"), `<button class="button button-secondary button-small" data-action="go-workorders">查看全部 ${icon("arrow-right")}</button>`)}
        ${auth.canView("logs", state.deviceRole) ? section("系统动态", "最近 8 条数据库状态事件", activity) : ""}
      </div>
    </div>`;
  }
  function kpi(iconName, title, value, foot) { return `<article class="kpi"><div class="kpi-head"><span>${esc(title)}</span>${icon(iconName)}</div><div class="kpi-value">${Number(value || 0)}</div><div class="kpi-foot">${esc(foot)}</div></article>`; }

  const languageNames = {
    ar: "阿拉伯语", bn: "孟加拉语", en: "英语", es: "西班牙语", fil: "菲律宾语", fr: "法语",
    hi: "印地语", id: "印度尼西亚语", "pt-BR": "巴西葡萄牙语", ru: "俄语", th: "泰语", tr: "土耳其语"
  };
  function languageLabel(code) {
    if (!code) return "—";
    const canonical = Object.keys(languageNames).find(key => key.toLowerCase() === String(code).toLowerCase());
    return canonical ? `${languageNames[canonical]}（${code}）` : String(code);
  }
  function channelIdentity(item) {
    const initial = (item.original_name || "频").slice(0, 1);
    const avatar = item.youtube_avatar_url
      ? `<span class="avatar"><img class="avatar-image" src="${esc(item.youtube_avatar_url)}" alt="${esc(initial)}"></span>`
      : `<span class="avatar">${esc(initial)}</span>`;
    const nickname = item.operational_name && item.operational_name !== item.original_name
      ? `<span class="cell-sub">${esc(item.operational_name)}</span>`
      : "";
    return `<div class="identity-cell">${avatar}<div><button type="button" class="channel-name-link cell-main" data-action="channel-detail" data-id="${esc(item.channel_id)}" data-value="${esc(item.original_name)}" title="查看频道详情" aria-label="查看频道详情：${esc(item.original_name)}">${esc(item.original_name)}</button>${nickname}</div></div>`;
  }

  function channelAudience(item) {
    for (const value of [item.channel_type, item.default_genre, item.operational_name, item.original_name]) {
      if (String(value || "").includes("男频")) return "male";
      if (String(value || "").includes("女频")) return "female";
    }
    return "";
  }

  function renderChannels() {
    const channels = state.channels || [];
    const logoProfiles = state.logoProfiles || [];
    const oauthStatus = state.oauthStatus || {};
    const languageOptions = [...new Set(channels.map(item => item.default_language).filter(Boolean))]
      .sort((left, right) => languageLabel(left).localeCompare(languageLabel(right), "zh-CN"));
    const visibleChannels = channels
      .filter(item => !state.channelAudience || channelAudience(item) === state.channelAudience)
      .filter(item => !state.channelLanguage || String(item.default_language || "").toLowerCase() === state.channelLanguage.toLowerCase());
    const orderedChannels = window.ZhijuOperationsPageData.sortChannels(visibleChannels);
    const profileByChannel = new Map(logoProfiles.map(profile => [profile.channel_id, profile]));
    const channelPositions = new Map(window.ZhijuOperationsPageData.sortChannels(channels).map((channel, index) => [channel.channel_id, index + 1]));
    const rows = orderedChannels.map(item => {
      const profile = profileByChannel.get(item.channel_id);
      const authorizationStatus = channelAuthorizationStatus(item);
      const authorized = authorizationStatus === "authorized";
      const audience = channelAudience(item);
      const recorded = fmtUtc(item.created_at).split(" ");
      const position = String(channelPositions.get(item.channel_id)).padStart(2, "0");
      const material = item.production_material_issues?.length
        ? `<button class="icon-button channel-material-warning" data-action="channel-material-issues" data-id="${esc(item.channel_id)}" title="资料未齐，点击查看缺项" aria-label="查看${esc(item.original_name)}的资料缺项">${icon("triangle-alert")}</button>`
        : Array.isArray(item.production_material_issues) ? `<span class="is-green channel-material-ready" title="生产资料已齐" aria-label="生产资料已齐">${icon("circle-check")}</span>` : "—";
      return `<tr data-channel-id="${esc(item.channel_id)}">
        <td class="channel-position-cell"><div class="channel-position"><span class="mono">${position}</span>${auth.can("channel.manage") ? `<button class="channel-move-button" data-action="move-channel" data-id="${esc(item.channel_id)}" title="移动位置" aria-label="移动${esc(item.original_name)}的位置">${icon("arrow-up-down")}</button>` : ""}</div></td>
        <td class="channel-identity-cell">${channelIdentity(item)}</td>
        <td class="channel-id-cell mono" title="${esc(item.youtube_channel_id)}">${esc(item.youtube_channel_id)}</td>
        <td class="channel-language-cell"><span>${esc(languageLabel(item.default_language).split("（")[0])}</span><span class="cell-sub">${esc(item.default_language || "—")}${audience ? ` · ${audience === "male" ? "男频" : "女频"}` : ""}</span></td>
        <td class="channel-created-cell"><span>${esc(recorded[0])}</span><span class="cell-sub mono">${esc(recorded.slice(1).join(" "))}</span></td>
        <td class="channel-count-cell mono">${item.daily_publish_count}</td>
        <td class="channel-status-cell">${(auth.can("channel.manage") || auth.current()?.platform_role === "super_admin") && oauthStatus.configured ? `<button class="tag ${statusClass(authorizationStatus)}" data-action="authorize-youtube-channel" data-id="${esc(item.channel_id)}" title="${authorized ? "重新授权 YouTube" : "授权 YouTube"}">${esc(label(authorizationStatus))}</button>` : tag(authorizationStatus)}</td>
        <td class="channel-status-cell"><button class="channel-logo-control" data-action="configure-channel-logo" data-id="${esc(item.channel_id)}" title="${profile ? "更新 Logo" : "配置 Logo"}">${profile ? tag(profile.status) : tag("missing")}</button></td>
        <td class="channel-status-cell">${tag(item.status === "authorized" ? "connected" : item.status)}</td>
        <td class="channel-material-cell">${material}</td>
        <td class="channel-ledger-cell"><button class="channel-ledger-link" data-action="channel-ledger" data-id="${esc(item.channel_id)}">${icon("list-checks")} 剧目台账</button></td>
        <td class="channel-action-cell"><div class="channel-actions"><button class="channel-detail-link" data-action="channel-detail" data-id="${esc(item.channel_id)}">详情</button><button class="icon-button channel-more-button" title="更多操作" aria-label="${esc(item.original_name)}的更多操作" data-action="channel-more" data-id="${esc(item.channel_id)}">${icon("ellipsis")}</button></div></td>
      </tr>`;
    });
    const filtersActive = Boolean(state.channelAudience || state.channelLanguage);
    const canSyncAvatars = (auth.can("channel.manage") || auth.current()?.platform_role === "super_admin") && oauthStatus.can_manage;
    const syncingAvatars = channelAvatarSyncRevision === auth.capture();
    const actions = `<div class="toolbar channel-list-toolbar">
      <label class="field channel-list-control"><span>频类</span><select class="select" id="channelAudienceFilter"><option value="">全部频类</option><option value="female" ${state.channelAudience === "female" ? "selected" : ""}>女频</option><option value="male" ${state.channelAudience === "male" ? "selected" : ""}>男频</option></select></label>
      <label class="field channel-list-control"><span>语言</span><select class="select" id="channelLanguageFilter"><option value="">全部语言</option>${languageOptions.map(code => `<option value="${esc(code)}" ${state.channelLanguage === code ? "selected" : ""}>${esc(languageLabel(code))}</option>`).join("")}</select></label>
      <button class="button button-secondary" data-action="apply-channel-list-filters">${icon("list-filter")} 筛选</button>
      ${filtersActive ? `<button class="button button-secondary" data-action="reset-channel-list-filters">重置</button>` : ""}
      ${canSyncAvatars ? `<button class="button button-secondary" data-action="sync-channel-avatars" title="从 YouTube 同步当前公司所有频道的头像" ${!channels.length || !oauthStatus.configured || syncingAvatars ? "disabled" : ""}>${icon("refresh-cw")} ${syncingAvatars ? "同步中…" : "同步头像"}</button>` : ""}
      <button class="button button-primary" data-action="start-youtube-channel-import" ${oauthStatus.configured ? "" : "disabled"}>${icon("key-round")} 新增频道</button>
    </div>`;
    const body = rows.length
      ? table(["排序", "频道", "YouTube Channel ID", "语言 / 频类", "录入时间", "日更", "授权", "Logo", "状态", "资料", "剧目台账", "操作"], rows, 0, "channel-list-table")
      : empty(channels.length ? "没有符合筛选条件的频道" : "还没有频道", channels.length ? "请调整频类或语言筛选条件。" : "先授权 Google 账号，再选择要导入的 YouTube 频道。", channels.length ? "reset-channel-list-filters" : "start-youtube-channel-import", channels.length ? "重置筛选" : "新增频道");
    root.innerHTML = `<div class="page-stack channel-list-page">${section("频道清单", `${channels.length} 个频道${visibleChannels.length !== channels.length ? ` · 当前显示 ${visibleChannels.length} 个` : ""} · 按已保存顺序排列，新频道追加在后`, body, actions)}</div>`;
  }

  async function showChannels() {
    const [channels, logoProfiles, oauthStatus] = await Promise.all([
      api("/channels/overview"),
      api("/channels/logo-profiles"),
      api("/settings/youtube-oauth").catch(error => {
        if (error.status === 501) return { unavailable: true, configured: false, can_manage: false };
        throw error;
      })
    ]);
    Object.assign(state, { channels, logoProfiles, oauthStatus });
    for (const channel of channels) {
      if (channelAuthorizationStatus(channel) === "reauthorization_required") youtubeReauthorizationChannels.add(channel.channel_id);
      else youtubeReauthorizationChannels.delete(channel.channel_id);
    }
    renderYouTubeReauthorizationNotice();
    renderChannels();
  }

  async function showLowViewCleanup(channelId) {
    const channel = state.channels.find(row => row.channel_id === channelId);
    state.lowViewCleanupPreview = null;
    openModal(`清理低播放剧目 · ${channel?.display_name || channel?.original_name || "当前频道"}`,
      '<p role="status">正在通过 YouTube API 获取最新播放量…</p>');
    const generation = modalGeneration, revision = auth.capture();
    try {
      const preview = await api(`/channels/${encodeURIComponent(channelId)}/low-view-cleanup/preview`, { method: "POST" });
      if (!auth.isCurrent(revision) || modalGeneration !== generation) return;
      state.lowViewCleanupPreview = preview;
      const rows = preview.candidates.map(row => `<tr><td>${esc(row.title)}<span class="cell-sub mono">${esc(row.youtube_video_id)}</span></td><td>${Number(row.age_days).toFixed(1)} 天</td><td>${row.views}</td><td>${row.baseline_views}</td><td>低于 ${row.threshold_views}</td><td>${row.sample_count}</td></tr>`);
      const pending = preview.pending_cleanup || [];
      const skipped = preview.skipped || [];
      openModal(`清理低播放剧目 · ${preview.channel_name}`, `<p>数据获取时间：${esc(fmtUtc(preview.fetched_at))} · 共读取 ${preview.fetched_count} 个视频。</p>
        <p>以整个频道所有已公开长剧的累计播放量中位数为正常水平。仅清理公开满 5 天、播放量低于频道正常水平 20% 的剧目。</p>
        <p>参与计算：${preview.sample_count} 部已公开长剧。${preview.baseline_views == null ? "全频道有效播放样本不足 5 个，暂不判断。" : `频道正常水平：${preview.baseline_views} 次播放，删除线：低于 ${preview.threshold_views} 次播放。`}</p>
        ${rows.length ? table(["视频", "上线时长", "当前播放", "频道正常水平", "删除线", "频道样本"], rows, 720) : '<p>本次没有符合删除条件的视频。</p>'}
        ${pending.length ? `<h3>YouTube 已删除，待清理本地记录 ${pending.length} 条</h3><ul>${pending.map(row => `<li>${esc(row.title)} · ${esc(row.youtube_video_id)}</li>`).join("")}</ul>` : ""}
        ${skipped.length ? `<details><summary>本次不删除 ${skipped.length} 条</summary><ul>${skipped.map(row => `<li>${esc(row.youtube_video_id)}：${esc(row.reason)}</li>`).join("")}</ul></details>` : ""}
        <p>确认后将永久删除清单中的 YouTube 视频，并清理对应排期、工单和运营包，让剧目可重新参与排期。剧库原始资料与其他频道保留。</p>
        <div class="form-actions"><button class="button button-secondary" data-action="low-view-cleanup" data-id="${esc(channelId)}">重新获取数据</button>
        <button class="button button-primary" data-action="execute-low-view-cleanup" data-id="${esc(channelId)}" ${rows.length || pending.length ? "" : "disabled"}>${rows.length ? `删除 ${rows.length} 个视频并清理记录` : "继续清理本地记录"}</button></div>`);
    } catch (error) {
      if (!auth.isCurrent(revision) || modalGeneration !== generation) return;
      openModal("获取播放数据失败", `<p>${esc(error.message)}</p><button class="button button-secondary" data-action="low-view-cleanup" data-id="${esc(channelId)}">重试</button>`);
    }
  }

  async function executeLowViewCleanup(channelId, button) {
    const preview = state.lowViewCleanupPreview;
    if (!preview || preview.channel_id !== channelId) return;
    const videoIds = [...preview.candidates, ...(preview.pending_cleanup || [])].map(row => row.video_id);
    if (!videoIds.length) return;
    button.disabled = true;
    button.textContent = "正在更新播放量并清理…";
    const revision = auth.capture();
    try {
      const result = await api(`/channels/${encodeURIComponent(channelId)}/low-view-cleanup/execute`, {
        method: "POST", body: JSON.stringify({ video_ids: videoIds })
      });
      if (!auth.isCurrent(revision)) return;
      state.lowViewCleanupPreview = null;
      const rows = [
        ...result.completed.map(row => `<tr><td>${esc(row.youtube_video_id)}</td><td>关联记录已清理</td></tr>`),
        ...result.failed.map(row => `<tr><td>${esc(row.youtube_video_id || row.video_id)}</td><td>${row.remote_deleted ? "YouTube 已删除，本地待清理。" : row.remote_deleted === null ? "远端结果待确认，重新获取清单可复查。" : "未完成删除。"}${esc(row.reason)}</td></tr>`),
        ...result.skipped.map(row => `<tr><td>${esc(row.video_id)}</td><td>${esc(row.reason)}</td></tr>`)
      ];
      openModal(`清理结果 · ${preview.channel_name}`, `<p>本次删除 YouTube 视频 ${result.deleted_count} 个，完成关联清理 ${result.cleaned_count} 条，失败 ${result.failed.length} 条，跳过 ${result.skipped.length} 条。</p>
        ${rows.length ? table(["视频", "处理结果"], rows, 600) : ""}
        <button class="button button-secondary" data-action="low-view-cleanup" data-id="${esc(channelId)}">重新获取清理清单</button>`);
      if (result.cleaned_count && ["schedules", "channelLedger", "workorders", "packages"].includes(state.view)) {
        await loadView(state.view, { preservePosition: true });
      }
    } finally {
      button.disabled = false;
      if (state.lowViewCleanupPreview) button.textContent = "重试清理";
    }
  }

  async function showChannelLedger() {
    const channelId = state.ledgerChannelId;
    if (!channelId) return loadView("channels");
    const actor = auth.current();
    const [data, channels] = await Promise.all([
      api(`/channels/${encodeURIComponent(channelId)}/drama-ledger${query({ query: state.ledgerSearch,
        visibility: state.ledgerVisibility, scheduled: state.ledgerScheduled, sort_by: state.ledgerSortBy,
        sort_order: state.ledgerSortOrder, page: state.ledgerPage, page_size: state.ledgerPageSize })}`),
      api("/channels/overview")
    ]);
    if (actor !== auth.current() || state.view !== "channelLedger" || channelId !== state.ledgerChannelId) return;
    state.channels = channels;
    el("pageTitle").textContent = `${data.channel_name} · 剧目台账`;
    const channel = channels.find(c => c.channel_id === channelId);
    const canSync = (state.deployment === "cloud" || state.deviceRole === "builder") && channel?.authorized_account_count > 0;
    const options = (choices, selected) => choices.map(([value, text]) => `<option value="${esc(value)}" ${String(selected) === String(value) ? "selected" : ""}>${esc(text)}</option>`).join("");
    const controls = `<div class="toolbar ledger-toolbar">
      <label class="field"><span>频道</span><select class="select" id="ledgerChannel">${options(channels.map(c => [c.channel_id, c.display_name || c.original_name]), channelId)}</select></label>
      <label class="field ledger-search"><span>搜索</span><input class="input" id="ledgerSearch" value="${esc(state.ledgerSearch)}" placeholder="剧名、我们的ID、videoId"></label>
      <label class="field"><span>公开范围</span><select class="select" id="ledgerVisibility">${options([["", "全部"], ["public", "公开"], ["private", "私享"], ["unlisted", "未列出"], ["scheduled", "预约"], ["not_uploaded", "未上传"], ["pending_match", "排期待关联"], ["failed", "上传/处理失败"], ["deleted", "已删除"], ["unavailable", "最近同步未发现"]], state.ledgerVisibility)}</select></label>
      <label class="field"><span>是否排期</span><select class="select" id="ledgerScheduled">${options([["", "全部"], ["true", "已排期"], ["false", "未排期"]], state.ledgerScheduled)}</select></label>
      <button class="button button-primary" data-action="apply-ledger-filters">查询</button>
      <button class="button button-secondary" data-action="ledger-show-unuploaded">查看未上传</button>
      <button class="button button-secondary" data-action="reset-ledger-filters">重置</button>
      <button class="button button-secondary" data-action="sync-ledger-videos" ${canSync ? "" : "disabled"} title="${canSync ? "读取 YouTube 最新视频状态，不上传或发布视频" : "需要已授权频道及代码机或云端同步环境"}">${icon("refresh-cw")} 同步频道视频</button>
    </div>`;
    const heading = (key, text) => `<button class="ledger-sort" data-action="sort-ledger" data-sort="${key}">${text} ${state.ledgerSortBy === key ? state.ledgerSortOrder === "asc" ? "↑" : "↓" : "↕"}</button>`;
    let previousGroup = null;
    const rows = data.items.map(row => {
      const groupStart = previousGroup !== row.group_id;
      previousGroup = row.group_id;
      const visibility = row.visibility === "scheduled" ? fmtUtc(row.scheduled_publish_at)
        : ({ public: "公开", private: "私享", unlisted: "未列出", failed: "上传/处理失败", deleted: "已删除", unavailable: "最近同步未发现", pending_match: "排期待关联" }[row.visibility] || "—");
      const processing = row.upload_status === "uploaded" ? `<span class="cell-sub">视频处理中</span>` : "";
      const schedule = row.is_public ? `<span class="ledger-public-check" title="已公开" aria-label="已公开">✓</span>` : fmtUtc(row.planned_at);
      return `<tr class="${groupStart ? "ledger-group-start" : ""} ${row.failed ? "ledger-row-failed" : ""}" data-ledger-group="${esc(row.group_id)}">
        <td><span class="cell-main">${esc(row.drama_title)}</span>${row.needs_matching ? `<span class="tag is-amber">待匹配剧库</span>` : ""}${row.failed ? `<span class="ledger-failure">${icon("triangle-alert")} ${esc(row.failure_message || "视频处理异常")}</span>` : ""}</td>
        <td class="mono">${esc(row.drama_code || "—")}</td>
        <td class="mono">${row.youtube_video_id ? `<a class="cell-link" href="https://www.youtube.com/watch?v=${encodeURIComponent(row.youtube_video_id)}" target="_blank" rel="noreferrer">${esc(row.youtube_video_id)}</a>` : "—"}</td>
        <td>${visibility}${processing}</td><td>${fmtUtc(row.uploaded_at)}</td><td>${schedule}</td></tr>`;
    });
    const tableBody = `<div class="table-wrap ledger-table-wrap"><table class="data-table ledger-table"><thead><tr>${[["drama_title", "剧名"], ["drama_code", "我们的ID"], ["youtube_video_id", "剧ID"], ["visibility", "公开范围"], ["uploaded_at", "上传日期"], ["planned_at", "排期"]].map(([key, text]) => `<th>${heading(key, text)}</th>`).join("")}</tr></thead><tbody>${rows.join("") || `<tr><td colspan="6">暂无符合条件的记录</td></tr>`}</tbody></table></div>`;
    const footer = `<div class="toolbar ledger-pagination"><span>共 ${data.total} 条记录 · ${data.drama_count} 个分组 · 第 ${data.page} / ${Math.max(1, data.pages)} 页（同剧不拆页）</span><button class="button button-secondary button-small" data-action="ledger-page" data-page="${data.page - 1}" ${data.page <= 1 ? "disabled" : ""}>上一页</button><button class="button button-secondary button-small" data-action="ledger-page" data-page="${data.page + 1}" ${data.page >= data.pages ? "disabled" : ""}>下一页</button></div>`;
    root.innerHTML = `<div class="page-stack channel-ledger-page"><div class="toolbar"><button class="button button-secondary" data-action="back-ledger-channels">${icon("arrow-left")} 返回频道</button><span>${esc(languageLabel(data.language))} · 时间均为北京时间</span></div>${section("剧目台账", data.inventory_basis, controls + `${data.inventory_warning ? `<p class="ledger-sync-note is-incomplete" role="status">${esc(data.inventory_warning)}</p>` : ""}<p class="ledger-sync-note ${data.sync_complete ? "" : "is-incomplete"}">最近同步：${fmtUtc(data.last_synced_at)}${data.sync_complete ? "" : " · 同步尚未完整，未上传仅表示当前本地没有上传记录"}</p>` + tableBody + footer)}</div>`;
  }
  function channelLogoForm(channel) {
    return `<form class="form-grid" id="channelLogoForm"><input type="hidden" name="channel_id" value="${esc(channel.channel_id)}"><div class="field field-wide"><label>频道</label><input class="input" value="${esc(channel.display_name)}" disabled></div><div class="field"><label>左 Logo</label><input class="input" type="file" name="left_logo" accept="image/png,image/jpeg,image/webp" required></div><div class="field"><label>右 Logo</label><input class="input" type="file" name="right_logo" accept="image/png,image/jpeg,image/webp" required></div><div class="field field-wide"><label>tem 模板图</label><input class="input" type="file" name="template" accept="image/png,image/jpeg,image/webp" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">${icon("wand-sparkles")} 上传并自动校准</button></div></form>`;
  }
  function channelForm() {
    return `<form class="form-grid" id="channelForm"><div class="field field-wide"><label>原始频道名称</label><input class="input" name="original_name" required maxlength="255"></div><div class="field"><label>运营昵称</label><input class="input" name="operational_name" maxlength="255"></div><div class="field"><label>YouTube Channel ID</label><input class="input mono" name="youtube_channel_id" required maxlength="64"></div><div class="field"><label>目标国家/地区</label><input class="input" name="country_name_zh" required maxlength="120" placeholder="孟加拉国"></div><div class="field"><label>国家/地区代码</label><input class="input mono" name="country_code" required minlength="2" maxlength="2" placeholder="BD"></div><div class="field"><label>默认语言</label><input class="input" name="default_language" required placeholder="bn"></div><div class="field"><label>时区</label><input class="input mono" name="timezone" value="Asia/Shanghai" required></div><div class="field field-wide"><label>默认题材</label><input class="input" name="default_genre"></div><input type="hidden" name="daily_publish_count" value="0"><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存频道</button></div></form>`;
  }
  function youtubeChannelImportForm(importData) {
    const countryOptions = (selectedCode => importData.countries.map(country => `<option value="${esc(country.code)}" ${country.code === selectedCode ? "selected" : ""}>${esc(country.name_zh)}（${esc(country.code)}）</option>`).join(""));
    const cards = importData.candidates.map((candidate, index) => {
      const selectedCountry = importData.countries.find(country => country.code === candidate.youtube_country_code);
      const avatar = candidate.avatar_url ? `<img src="${esc(candidate.avatar_url)}" alt="">` : `<span>${esc((candidate.title || "频").slice(0, 1))}</span>`;
      return `<section class="channel-import-card" data-import-row data-candidate-id="${esc(candidate.id)}"><header><label class="channel-import-check"><input type="checkbox" data-import-candidate checked> 导入</label><div class="channel-import-identity">${avatar}<div><strong>${esc(candidate.title)}</strong><span class="mono">${esc(candidate.youtube_channel_id)}</span></div></div></header><div class="form-grid"><div class="field"><label>运营昵称（可选）</label><input class="input" data-import-name maxlength="255"></div><div class="field"><label>目标国家/地区</label><select class="select" data-import-country><option value="">请选择目标国家/地区</option>${countryOptions(selectedCountry?.code)}</select></div><div class="field"><label>默认语言（自动推荐，可修改）</label><input class="input" data-import-language value="${esc(candidate.youtube_default_language || selectedCountry?.recommended_language || "")}" maxlength="20"></div><div class="field"><label>时区（自动推荐，可修改）</label><input class="input mono" data-import-timezone value="${esc(selectedCountry?.recommended_timezone || "")}" maxlength="64"></div><div class="field field-wide"><label>默认题材</label><input class="input" data-import-genre maxlength="120" placeholder="例如：女频·豪门爱情"></div></div></section>`;
    }).join("");
    return `<form id="youtubeChannelImportForm" data-import-session-id="${esc(importData.id)}"><div class="channel-import-intro">已从 YouTube 读取 ${importData.candidates.length} 个可管理频道。勾选要导入的频道，并补充运营信息。</div><div class="channel-import-list">${cards}</div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">${icon("download")} 导入所选频道</button></div></form>`;
  }
  async function openYouTubeChannelImport(importSessionId) {
    const importData = await api(`/youtube/channel-imports/${encodeURIComponent(importSessionId)}`);
    state.channelImport = importData;
    openModal("选择要导入的 YouTube 频道", youtubeChannelImportForm(importData));
  }
  function channelHubForm(detail) {
    const channel = detail.channel, profile = detail.profile || {};
    const typeOptions = detail.drama_types.map(item => `<option value="${esc(item.code)}" ${channel.drama_type === item.code ? "selected" : ""}>${esc(item.name)}</option>`).join("");
    const launchOptions = detail.playlists.filter(item => item.status === "active" || item.id === channel.launch_playlist_id)
      .map(item => `<option value="${esc(item.id)}" ${item.id === channel.launch_playlist_id ? "selected" : ""}>${esc(item.local_name)}</option>`).join("");
    const launchMissing = channel.launch_playlist_id && !detail.playlists.some(item => item.id === channel.launch_playlist_id);
    const launchPicker = `<div class="field"><label for="launchPlaylist">起号期固定播放列表</label><select id="launchPlaylist" class="select" name="launch_playlist_id"><option value="">不固定</option>${launchMissing ? `<option value="${esc(channel.launch_playlist_id)}" selected>已绑定的列表不可用</option>` : ""}${launchOptions}</select></div>`;
    const identity = `<div class="channel-hub-identity">${settingValue("频道名", channel.original_name)}${settingValue("YouTube Channel ID", channel.youtube_channel_id, true)}${settingValue("频道地址", channel.youtube_channel_url || "—", true)}</div>`;
    return `${identity}<form class="form-grid channel-hub-form" id="channelHubForm"><input type="hidden" name="channel_id" value="${esc(channel.id)}"><div class="field"><label>频道中文意思</label><input class="input" name="chinese_meaning" value="${esc(channel.chinese_meaning || "")}" maxlength="255"></div><div class="field"><label>初始题材</label><input class="input" name="default_genre" value="${esc(channel.default_genre || "")}" maxlength="120"></div><div class="field"><label>短剧类型</label><select class="select" name="drama_type"><option value="">暂未选择</option>${typeOptions}</select></div>${launchPicker}<div class="field field-wide"><label>频道说明</label><textarea class="textarea" name="description">${esc(profile.description || "")}</textarea></div><div class="field field-wide"><label>频道定位</label><textarea class="textarea" name="positioning">${esc(profile.positioning || "")}</textarea></div><div class="field field-wide"><label>头像出图词</label><textarea class="textarea" name="avatar_prompt">${esc(profile.avatar_prompt || "")}</textarea></div><div class="field field-wide"><label>横幅出图词</label><textarea class="textarea" name="banner_prompt">${esc(profile.banner_prompt || "")}</textarea></div><div class="field"><label>弹框方案</label><input class="input" name="popup_scheme" value="${esc(profile.popup_scheme || "")}" maxlength="120"></div><div class="field"><label>固定符号</label><input class="input" name="fixed_symbol" value="${esc(profile.fixed_symbol || "")}" maxlength="120"></div><div class="field field-wide"><label>标题模板</label><textarea class="textarea" name="title_template">${esc(profile.title_template || "")}</textarea></div><div class="form-actions"><button class="button button-primary" type="submit">${icon("save")} 保存频道资料</button></div></form>`;
  }
  function channelInitializationReadiness(readiness) {
    if (!readiness) return "";
    const inputMessage = readiness.missing_inputs.length ? `缺少基础资料：${readiness.missing_inputs.join("、")}` : "基础资料已齐全";
    const ruleMessage = readiness.missing_rule_modules.length ? `缺少已发布规则：${readiness.missing_rule_modules.join("、")}` : "初始化规则已齐全";
    return `<div class="detail-block"><h3>初始化准备 ${readiness.can_initialize ? tag("ready") : tag("pending")}</h3><p>${readiness.can_initialize ? "当前可以初始化" : "当前资料尚未齐全，仍可先编辑初始化草稿"}</p><p class="settings-muted">${esc(inputMessage)}</p><p class="settings-muted">${esc(ruleMessage)}</p><div class="row-actions"><button class="button button-primary" data-action="edit-channel-initialization" data-id="${esc(readiness.channel_id)}">${icon("wand-sparkles")} 初始化工作台</button><button class="button button-secondary" data-action="apply-channel-initialization" data-id="${esc(readiness.channel_id)}">${icon("check")} 应用草稿</button></div></div>`;
  }
  function channelInitializationDraftForm(channelId, draft, detail) {
    const output = draft?.output_draft || {};
    const profile = detail?.profile || {};
    const keywords = output.keywords || detail?.keywords?.filter(item => item.keyword_type === "keyword").map(item => item.keyword) || [];
    const tags = output.tags || detail?.keywords?.filter(item => item.keyword_type === "tag").map(item => item.keyword) || [];
    const value = (key, fallback = "") => output[key] ?? fallback ?? "";
    return `<form class="form-grid" id="channelInitializationDraftForm"><input type="hidden" name="channel_id" value="${esc(channelId)}"><div class="field field-wide"><label>频道说明</label><textarea class="textarea" name="description">${esc(value("description", profile.description))}</textarea></div><div class="field field-wide"><label>关键词（逗号或换行分隔）</label><textarea class="textarea" name="keywords">${esc(keywords.join("、"))}</textarea></div><div class="field field-wide"><label>标签（逗号或换行分隔）</label><textarea class="textarea" name="tags">${esc(tags.join("、"))}</textarea></div><div class="field field-wide"><label>头像出图词</label><textarea class="textarea" name="avatar_prompt">${esc(value("avatar_prompt", profile.avatar_prompt))}</textarea></div><div class="field field-wide"><label>横幅出图词</label><textarea class="textarea" name="banner_prompt">${esc(value("banner_prompt", profile.banner_prompt))}</textarea></div><div class="field field-wide"><label>置顶评论</label><textarea class="textarea" name="pinned_comment">${esc(value("pinned_comment"))}</textarea></div><div class="field field-wide"><label>标题模板</label><textarea class="textarea" name="title_template">${esc(value("title_template", profile.title_template))}</textarea></div><div class="field"><label>弹框方案</label><input class="input" name="popup_scheme" value="${esc(value("popup_scheme", profile.popup_scheme))}"></div><div class="field field-wide"><label>三条播放列表草稿（每行一条）</label><textarea class="textarea" name="playlists">${esc((output.playlists || []).join("\n"))}</textarea></div><div class="field field-wide"><label>初始用户画像</label><textarea class="textarea" name="initial_audience">${esc(value("initial_audience"))}</textarea></div><div class="field field-wide"><label>初始分析报告</label><textarea class="textarea" name="initial_analysis">${esc(value("initial_analysis"))}</textarea></div><div class="field field-wide"><label>频道运营参考</label><textarea class="textarea" name="operating_reference">${esc(value("operating_reference"))}</textarea></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">${icon("save")} 保存初始化草稿</button></div></form>`;
  }
  function channelKeywordForm(channel) {
    return `<form class="form-grid" id="channelKeywordForm"><input type="hidden" name="channel_id" value="${esc(channel.id)}"><div class="field"><label>类型</label><select class="select" name="keyword_type"><option value="keyword">关键词</option><option value="tag">标签</option></select></div><div class="field"><label>语言</label><input class="input" name="language" value="${esc(channel.default_language || "zh-CN")}" required></div><div class="field field-wide"><label>内容</label><input class="input" name="keyword" required maxlength="255"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存词条</button></div></form>`;
  }
  function channelPinnedCommentForm(channel) {
    return `<form class="form-grid" id="channelPinnedCommentForm"><input type="hidden" name="channel_id" value="${esc(channel.id)}"><div class="field"><label>语言</label><input class="input" name="language" value="${esc(channel.default_language || "zh-CN")}" required></div><div class="field"><label>保存后启用</label><select class="select" name="activate"><option value="false">仅保存草稿</option><option value="true">立即启用</option></select></div><div class="field field-wide"><label>置顶评论</label><textarea class="textarea" name="body" required></textarea></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存置顶评论</button></div></form>`;
  }
  function channelPlaylistForm(channelId, playlist = null) {
    const item = playlist || {};
    return `<form class="form-grid" id="channelPlaylistForm"><input type="hidden" name="channel_id" value="${esc(channelId)}"><input type="hidden" name="playlist_id" value="${esc(item.id || "")}"><div class="field"><label>播放列表名称</label><input class="input" name="local_name" value="${esc(item.local_name || "")}" required maxlength="255"></div><div class="field"><label>中文名称</label><input class="input" name="chinese_name" value="${esc(item.chinese_name || "")}" maxlength="255"></div><div class="field field-wide"><label>YouTube 链接</label><input class="input mono" name="url" value="${esc(item.url || "")}" maxlength="1000"></div><div class="field field-wide"><label>目标语言说明</label><textarea class="textarea" name="local_description">${esc(item.local_description || "")}</textarea></div><div class="field field-wide"><label>中文说明</label><textarea class="textarea" name="chinese_description">${esc(item.chinese_description || "")}</textarea></div><div class="field"><label>排序</label><input class="input" type="number" name="sort_order" min="0" value="${Number(item.sort_order || 0)}"></div><div class="field"><label>状态</label><select class="select" name="status">${[["draft", "草稿"], ["active", "启用"], ["paused", "暂停"], ["archived", "归档"]].map(([value, text]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${text}</option>`).join("")}</select></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存播放列表</button></div></form>`;
  }
  function channelDetailTabs(detail, tab) {
    return `<div class="detail-tabs channel-hub-tabs">${[["basic", "基础与装修"], ["operations", "运营配置"], ["analysis", "分析中心"], ["reference", "运营参考"], ["versions", "版本与规则"]].map(([key, text]) => `<button class="detail-tab ${tab === key ? "is-active" : ""}" data-action="channel-detail-tab" data-channel-detail-tab="${key}" data-id="${detail.channel.id}">${text}</button>`).join("")}</div>`;
  }
  async function loadChannelAnalysisCenter(channelId) {
    const [history, metrics] = await Promise.all([
      api(`/channels/${channelId}/analysis-history${query({page:state.analysisHistoryPage || 1,page_size:10})}`),
      api(`/youtube/channel-daily-metrics${query({ channel_id: channelId })}`)
    ]);
    return {history,metrics,runs:history.items};
  }
  const analysisActionPending = new Set();
  function analysisRunActions(run) {
    if (run.kind==="report") return `<button class="button button-secondary" data-action="view-legacy-analysis-report" data-id="${esc(run.id)}" data-channel-id="${esc(run.channel_id)}">查看历史报告</button>`;
    const busy=analysisActionPending.has(run.id);
    const action=run.status === "draft" ? "edit-analysis-materials"
      : ["failed","cancelled"].includes(run.status) ? "resume-channel-analysis"
      : run.status === "queued" ? "wake-channel-analysis" : "";
    const label=run.status === "draft" ? "上传材料并开始" : run.status === "cancelled" ? "恢复分析"
      : run.status === "failed" ? "继续分析" : run.status === "running" ? "分析中"
      : "重试唤起";
    return `<div class="analysis-run-actions"><div class="analysis-secondary-actions">${["queued","running","failed","draft"].includes(run.status) ? `<button class="button button-secondary analysis-cancel" data-action="cancel-channel-analysis" data-id="${run.id}">取消任务</button>` : ""}${["draft","failed","cancelled"].includes(run.status) ? `<button class="button button-secondary analysis-cancel" data-action="delete-channel-analysis" data-id="${run.id}" ${busy ? "disabled" : ""}>删除任务</button>` : ""}${run.result ? `<button class="button button-secondary" data-action="view-analysis-result" data-id="${run.id}">查看与下载结果</button>` : ""}${run.status === "ready" && run.can_apply!==false ? `<button class="button button-primary" data-action="apply-channel-analysis" data-id="${run.id}">应用此版本</button>` : ""}</div><div class="analysis-primary-slot">${action || run.status === "running" ? `<button class="button button-primary" ${action ? `data-action="${action}"` : ""} data-id="${run.id}" ${busy || run.status === "running" ? "disabled" : ""}>${busy ? "正在唤起…" : label}</button>` : ""}</div></div>`;
  }
  function analysisProgress(run) {
    const p=run.progress;
    const labels={collect:"准备与采集资料",screenshots:"逐张核验截图",profile:"生成长期档案",diagnosis:"生成当前诊断",generation_spec:"生成规范",delivery:"校验与交付"};
    const duration=seconds=>`${Math.floor(Number(seconds || 0)/60)}分${Number(seconds || 0)%60}秒`;
    const heartbeat=run.heartbeat_at ? Math.max(0,Math.floor((Date.now()-new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(run.heartbeat_at) ? run.heartbeat_at : run.heartbeat_at+"Z").getTime())/1000)) : null;
    const live=run.status==="running" ? (heartbeat==null ? "等待执行器心跳" : heartbeat>60 ? `已 ${heartbeat} 秒未收到心跳，请检查执行器连接` : `执行器在线 · ${heartbeat} 秒前收到心跳`) : "";
    if (!p) return live ? `<p class="cell-sub" role="status">${esc(live)}</p>` : "";
    const count=p.stage==="screenshots" ? `已完成 ${p.completed_items} / ${p.total_items} 张` : p.stage==="collect" ? "" : `文档已完成 ${Math.min(p.completed_items || 0,3)} / 3 份`;
    return `<div class="detail-block" role="status" aria-live="polite"><strong>${esc(labels[p.stage] || p.stage)}${count ? " · "+esc(count) : ""}</strong><p>${esc(p.current_item || "")} · 当前步骤 ${duration(p.stage_elapsed_seconds)} · 本次执行 ${duration(p.elapsed_seconds)}</p>${live ? `<p class="cell-sub">${esc(live)}${["screenshots","profile","diagnosis","generation_spec"].includes(p.stage) ? "；当前步骤等待模型返回" : ""}</p>` : ""}</div>`;
  }
  function analysisToolbar(detail) {
    return `<header class="settings-content-head analysis-toolbar"><h3>频道分析与版本</h3><div class="row-actions"><button class="button button-secondary" data-action="refresh-channel-analysis" data-id="${esc(detail.channel.id)}">刷新进度</button><button class="button button-primary" data-action="new-channel-analysis" data-id="${esc(detail.channel.id)}">开始分析</button><button class="button button-secondary" data-action="new-channel-analysis" data-mode="initial" data-id="${esc(detail.channel.id)}">新频道冷启动</button></div></header>`;
  }
  function analysisVersionName(run) {
    return run.report_version ? `报告 v${run.report_version}` : `未应用结果 · ${String(run.id).slice(0,8)}`;
  }
  function analysisState(run) {
    if (run.is_current) return "当前生产使用";
    return {legacy_report:"历史报告",applied:"曾应用，当前未使用",superseded:"已被新版替代",ready:"已完成，未应用",running:"分析中",queued:"排队中",draft:"待补材料",failed:"失败",cancelled:"已取消"}[run.status] || label(run.status);
  }
  function analysisRunCards(detail) {
    const h=detail.analysis_history || {items:detail.analysis_runs || [],page:1,pages:1,total:0};
    const current=h.current;
    if (h.items.some(run=>run.mode==="periodic" && run.status==="failed" && /授权|[Pp]ermission/.test(run.error || ""))) {
      youtubeReauthorizationChannels.add(detail.channel.id);renderYouTubeReauthorizationNotice();
    }
    const skill=run=>run.kind==="report" ? "分析 Skill 未记录" : `分析 Skill：${run.skill_label || run.skill_id || "名称未记录"} · 修订 ${run.skill_revision ?? "未记录"}`;
    const binding=current ? `<section class="analysis-current"><div><strong>当前生产使用：${esc(analysisVersionName(current))}</strong><p>分析任务创建于 ${fmtUtc(current.created_at)} · ${esc(skill(current))} · ${esc(current.input_snapshot.model)}</p><span class="cell-sub">后续新运营包使用此版本；分析结果保存在云端</span></div><button class="button button-secondary" data-action="view-analysis-result" data-id="${esc(current.id)}">查看当前版本</button></section>` : `<div class="hub-empty-note">尚未应用分析版本。完成分析后，需明确选择「应用此版本」。</div>`;
    const working=h.items.filter(run=>["queued","running","failed","draft"].includes(run.status)).map(run=>`<article class="hub-record analysis-working"><header><strong>${esc(analysisState(run))} · ${fmtUtc(run.created_at)}</strong></header>${analysisProgress(run)}${run.error ? `<p class="is-red">${esc(run.error)}</p>` : ""}${analysisRunActions(run)}</article>`).join("");
    const rows=h.items.map(run=>`<tr><td><strong>${esc(analysisVersionName(run))}</strong><span class="cell-sub">${run.mode==="initial" ? "冷启动 · 未经数据验证" : "正式数据分析"}</span></td><td>${fmtUtc(run.created_at)}</td><td>${esc(analysisState(run))}</td><td>${esc(skill(run))}</td><td>${analysisRunActions(run)}</td></tr>`);
    const pager=`<div class="pagination"><span>共 ${h.total ?? h.items.length} 条 · 第 ${h.page} / ${h.pages} 页 · 每页 10 条</span><button class="button button-secondary button-small" data-action="analysis-history-page" data-id="${esc(detail.channel.id)}" data-page="${h.page-1}" ${h.page<=1 ? "disabled" : ""}>上一页</button><button class="button button-secondary button-small" data-action="analysis-history-page" data-id="${esc(detail.channel.id)}" data-page="${h.page+1}" ${h.page>=h.pages ? "disabled" : ""}>下一页</button></div>`;
    return binding+working+`<section class="analysis-history"><h3>历史分析结果</h3><p class="cell-sub">报告版本在应用时生成；分析 Skill 修订是独立编号。选择「查看与下载结果」阅读任意历史结果。</p>${rows.length ? table(["分析结果 / 报告版本","任务创建时间","使用状态","分析规则","操作"],rows,820,"analysis-history-table") : `<p>暂无分析记录。</p>`}${pager}</section>`;
  }
  let analysisWorkspaceTimer=null,analysisWorkspaceRequest=0;
  async function showAnalysisWorkspace() {
    clearTimeout(analysisWorkspaceTimer);
    const request=++analysisWorkspaceRequest,revision=auth.capture();
    const view=state.analysisWorkspaceTab || "results",page=state.analysisWorkspacePage || 1;
    const data=await api(`/channel-analysis/workspace${query({view,page,page_size:20,search:state.analysisWorkspaceSearch || ""})}`);
    if(request!==analysisWorkspaceRequest || !auth.isCurrent(revision) || state.view!=="channelAnalysis") return;
    state.analysisWorkspaceData=data;state.analysisWorkspacePage=data.page;
    const stats=data.stats;
    const tabs=`<div class="detail-tabs analysis-workspace-tabs"><button class="detail-tab ${view==="results" ? "is-active" : ""}" data-action="analysis-workspace-tab" data-tab="results">分析结果</button><button class="detail-tab ${view==="progress" ? "is-active" : ""}" data-action="analysis-workspace-tab" data-tab="progress">分析进度</button></div>`;
    const header=`<header class="analysis-workspace-summary"><div class="analysis-workspace-metrics"><span>运行中 <strong>${stats.running}</strong></span><span>排队 <strong>${stats.queued}</strong></span><span class="${stats.failed ? "is-red" : ""}">失败 <strong>${stats.failed}</strong></span><span class="analysis-workspace-capacity">与排期、运营包共享 ${stats.worker_limit} 个执行名额</span></div><button class="button button-secondary button-small" data-action="refresh-analysis-workspace">${icon("refresh-cw")} 刷新</button></header>`;
    const channelLink=row=>`<button class="button button-secondary button-small" data-action="channel-detail-tab" data-channel-detail-tab="analysis" data-id="${esc(row.channel_id)}">分析内容与历史</button>`;
    let content,search="";
    if(view==="results") {
      const report=(run,emptyLabel,latest=false)=>run ? `<div class="analysis-result-inline"><strong>${esc(latest && !run.report_version ? (run.result ? "待应用结果" : "新分析任务") : analysisVersionName(run))}</strong><span class="tag ${run.is_current ? "is-green" : ""}">${esc(analysisState(run))}</span>${run.result ? `<button class="button button-secondary button-small" data-action="view-analysis-result" data-id="${esc(run.id)}">查看报告</button>` : ""}</div>` : `<span class="analysis-result-empty">${emptyLabel}</span>`;
      const rows=data.items.map(row=>{
        const latest=row.current && row.latest?.id===row.current.id ? `<span class="analysis-latest-same">${icon("check")} 与当前一致</span>` : report(row.latest,"尚无分析任务",true);
        return `<tr><td><strong class="analysis-channel-name" title="${esc(row.channel_name)}">${esc(row.channel_name)}</strong></td><td>${report(row.current,"尚未应用分析版本")}</td><td>${latest}</td><td>${channelLink(row)}</td></tr>`;
      });
      search=`<div class="analysis-workspace-search"><input class="input" id="analysisWorkspaceSearch" aria-label="搜索频道" placeholder="搜索频道" value="${esc(state.analysisWorkspaceSearch || "")}"><button class="button button-secondary button-small" data-action="query-analysis-workspace">查询</button></div>`;
      content=rows.length ? table(["频道","当前生产使用","最新分析任务","操作"],rows,1120,"analysis-workspace-results") : empty("暂无匹配的频道","调整搜索条件后重试。");
    } else {
      content=`<p class="cell-sub" id="analysisWorkspaceUpdated" role="status">每 5 秒自动刷新 · 只读取任务状态，不会重新启动分析。已完成任务可在「分析结果」中查看。</p><div class="analysis-monitor-grid">${data.items.map(row=>`<article class="hub-record"><header><strong>${esc(row.channel_name)}</strong>${tag(row.run.status)}</header><p>${fmtUtc(row.run.created_at)} · ${esc(row.run.input_snapshot.model)}</p>${row.run.status==="queued" ? `<p role="status">排队中，等待空闲分析槽位</p>` : analysisProgress(row.run)}${row.run.error ? `<p class="is-red">${esc(row.run.error)}</p>` : ""}${channelLink(row)}</article>`).join("") || empty("当前没有运行中、排队或失败的任务","可从分析结果页打开频道开始分析。")}</div>`;
    }
    const pager=`<div class="pagination"><span>共 ${data.total} 条 · 第 ${data.page} / ${data.pages} 页</span><button class="button button-secondary" data-action="analysis-workspace-page" data-page="${data.page-1}" ${data.page<=1 ? "disabled" : ""}>上一页</button><button class="button button-secondary" data-action="analysis-workspace-page" data-page="${data.page+1}" ${data.page>=data.pages ? "disabled" : ""}>下一页</button></div>`;
    root.innerHTML=`<section class="section analysis-workspace" aria-label="频道分析工作台">${header}<div class="analysis-workspace-controls">${tabs}${search}</div>${content}${pager}</section>`;renderIcons();
    scheduleAnalysisWorkspaceRefresh();
  }
  function scheduleAnalysisWorkspaceRefresh() {
    clearTimeout(analysisWorkspaceTimer);
    if(state.view!=="channelAnalysis" || state.analysisWorkspaceTab!=="progress") return;
    const revision=auth.capture();
    analysisWorkspaceTimer=setTimeout(async()=>{
      if(!auth.isCurrent(revision) || state.view!=="channelAnalysis" || state.analysisWorkspaceTab!=="progress") return;
      try {
        if(document.visibilityState==="visible" && el("modalBackdrop").hidden && el("drawerBackdrop").hidden) {
          const position=captureViewPosition();await showAnalysisWorkspace();restoreViewPosition(position);
        }
      } catch(error) {const status=el("analysisWorkspaceUpdated");if(status && error.name!=="AbortError") status.textContent="进度刷新失败："+error.message+"；将自动重试";}
      finally {if(auth.isCurrent(revision)) scheduleAnalysisWorkspaceRefresh();}
    },5000);
  }
  const SCHEDULE_STATES={queued:"排队中",running:"执行中",ready:"预览已就绪",failed:"失败",applied:"已保存",cancelled:"已取消"};
  function scheduleTaskProgress(plan,capacity=null) {
    if(plan.status==="queued") return `<span class="cell-sub">${capacity && capacity.running>=capacity.worker_limit ? "等待全局执行名额" : "等待执行器领取，可进入任务唤起"}</span>`;
    if(plan.status==="ready") return `<span class="is-green">预览已生成，等待确认保存</span>`;
    if(plan.status==="applied") return `<span class="is-green">排期已保存</span>`;
    const p=plan.progress,stages={preparing:"准备资料",assessing:"阅读与评估剧情",planning:"编排日期与档位",validating:"校验排期",delivery:"回传预览"};
    const heartbeat=plan.heartbeat_at ? Math.max(0,Math.floor((Date.now()-new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(plan.heartbeat_at)?plan.heartbeat_at:plan.heartbeat_at+"Z").getTime())/1000)) : null;
    const live=plan.status==="running" ? heartbeat===null ? "等待执行器心跳" : heartbeat>60 ? `连接待确认 · ${heartbeat} 秒未收到心跳` : `执行器在线 · ${heartbeat} 秒前收到心跳` : "";
    const count=p && p.total_items ? `已评估 ${p.completed_items} / ${p.total_items} 部` : "";
    const elapsed=p ? `本次执行 ${Math.floor((p.elapsed_seconds || 0)/60)}分${(p.elapsed_seconds || 0)%60}秒` : "";
    return `<div class="schedule-task-progress" role="status"><strong>${esc(p ? stages[p.stage] || p.stage : plan.status==="running" ? "执行中，等待分步进度" : SCHEDULE_STATES[plan.status] || plan.status)}</strong>${count ? `<span>${esc(count)}</span>` : ""}${p?.total_items ? `<progress max="${Number(p.total_items)}" value="${Math.min(Number(p.completed_items || 0),Number(p.total_items))}" aria-label="候选剧情评估进度"></progress>` : ""}${p?.current_item ? `<span class="cell-sub">${esc(p.current_item)}</span>` : ""}<span class="cell-sub">${esc([elapsed,live].filter(Boolean).join(" · "))}</span></div>`;
  }
  let scheduleMonitorTimer=null,scheduleMonitorRequest=0;
  async function showScheduleProgress() {
    clearTimeout(scheduleMonitorTimer);
    const revision=auth.capture(),request=++scheduleMonitorRequest;
    const data=await api(`/schedule-planning/workspace${query({page:state.scheduleMonitorPage || 1,page_size:20,status:state.scheduleMonitorStatus || "active",search:state.scheduleMonitorSearch || ""})}`,{expectedRevision:revision});
    if(request!==scheduleMonitorRequest || !auth.isCurrent(revision) || state.view!=="scheduleProgress") return;
    state.scheduleMonitorPage=data.page;
    const stats=data.stats,e=data.executor;
    const metrics=`<header class="analysis-workspace-summary"><div class="analysis-workspace-metrics"><span>执行中 <strong>${stats.running}</strong></span><span>排队 <strong>${stats.queued}</strong></span><span>待确认 <strong>${stats.ready}</strong></span><span class="${stats.failed ? "is-red" : ""}">失败 <strong>${stats.failed}</strong></span></div><button class="button button-secondary button-small" data-action="refresh-schedule-progress">${icon("refresh-cw")} 刷新</button></header>`;
    const kinds={operation_package:"运营包",channel_analysis:"频道分析",channel_scheduling:"AI 排期"};
    const capacity=`<div class="schedule-executor-summary"><strong>全局执行名额 ${e.running} / ${e.worker_limit}</strong><span>排队 ${e.queued}</span>${Object.entries(e.types || {}).map(([key,value])=>`<span>${kinds[key] || key}：执行 ${value.running} · 排队 ${value.queued}</span>`).join("")}</div>`;
    const filters=`<form id="scheduleMonitorFilterForm" class="schedule-monitor-filters"><input class="input" name="search" aria-label="搜索频道" placeholder="搜索频道" value="${esc(state.scheduleMonitorSearch || "")}"><select class="select" name="status" aria-label="任务状态">${[["active","进行中及待处理"],["all","全部任务"],...Object.entries(SCHEDULE_STATES)].map(([key,value])=>`<option value="${key}" ${(state.scheduleMonitorStatus || "active")===key ? "selected" : ""}>${value}</option>`).join("")}</select><button class="button button-secondary" type="submit">查询</button></form>`;
    const rows=data.items.map(plan=>`<tr><td><strong class="analysis-channel-name" title="${esc(plan.channel_name)}">${esc(plan.channel_name)}</strong><span class="cell-sub">${esc(plan.start_date)} ～ ${esc(plan.end_date)} · 每日 ${plan.daily_count} 更</span></td><td><span class="tag">${esc(SCHEDULE_STATES[plan.status])}</span></td><td>${scheduleTaskProgress(plan,e)}${plan.error ? `<p class="is-red">${esc(plan.error)}</p>` : ""}</td><td>${Number(plan.candidate_count || 0)} 部候选 · ${Number(plan.target_count || 0)} 个档位<span class="cell-sub">创建于 ${fmtUtc(plan.created_at)}</span></td><td><button class="button button-secondary button-small" data-action="schedule-plan-view" data-channel-id="${esc(plan.channel_id)}" data-id="${esc(plan.id)}">查看进度 / 预览</button></td></tr>`);
    const pager=`<div class="pagination"><span>共 ${data.total} 条 · 第 ${data.page} / ${data.pages} 页 · 每页 20 条</span><button class="button button-secondary" data-action="schedule-progress-page" data-page="${data.page-1}" ${data.page<=1 ? "disabled" : ""}>上一页</button><button class="button button-secondary" data-action="schedule-progress-page" data-page="${data.page+1}" ${data.page>=data.pages ? "disabled" : ""}>下一页</button></div>`;
    root.innerHTML=`<section class="section analysis-workspace" aria-label="排期任务进度">${metrics}${capacity}${filters}<p class="cell-sub schedule-monitor-note" id="scheduleMonitorUpdated" role="status">每 5 秒自动刷新 · 名额由分析、排期、运营包共享；查看进度不会重复启动任务。</p>${rows.length ? table(["频道 / 排期范围","状态","当前进度","任务规模","操作"],rows,1100,"schedule-monitor-table") : empty("暂无匹配的排期任务","可以调整筛选，或在频道排期中创建 AI 排期预览。")}${pager}</section>`;
    renderIcons();scheduleProgressRefresh();
  }
  function scheduleProgressRefresh() {
    clearTimeout(scheduleMonitorTimer);
    if(state.view!=="scheduleProgress") return;
    const revision=auth.capture();
    scheduleMonitorTimer=setTimeout(async()=>{
      if(!auth.isCurrent(revision) || state.view!=="scheduleProgress") return;
      try {
        if(document.visibilityState==="visible" && el("modalBackdrop").hidden && el("drawerBackdrop").hidden && !document.activeElement?.closest?.("#scheduleMonitorFilterForm")) {
          const position=captureViewPosition();await showScheduleProgress();restoreViewPosition(position);
        }
      } catch(error) {const note=el("scheduleMonitorUpdated");if(note && error.name!=="AbortError") note.textContent="进度刷新失败："+error.message+"；将自动重试";}
      finally {if(auth.isCurrent(revision)) scheduleProgressRefresh();}
    },5000);
  }
  function analysisMaterialsForm(run) {
    const dual=run.input_snapshot?.studio_input_contract==="dual-window-v1";
    const studio=run.materials.filter(m=>m.kind==="studio_zip");
    const long=studio.find(m=>m.period?.span_days===28);
    const roleOf=m=>m.studio_role || (m.period?.span_days===28 ? "recent_28d" : m.period?.end===long?.period?.end ? "recent_7d" : "previous_7d");
    const zipSlot=(role,title,window)=>({key:"studio_zip",role,title,accept:".zip",
      path:`YouTube Studio → 数据分析 → 高级模式 → 内容 → ${window} → 导出当前视图 → CSV`,
      help:"上传原始 ZIP，不用解压。程序按CSV实际日期识别周期。",
      detail:"观看次数、展示次数和CTR必需；两份导出保持相同截止日、内容筛选和指标列。保留标题、发布日期、时长、观看时长及平均观看百分比等可用列。"});
    const slots=[zipSlot("recent_28d","28天数据 · Studio 内容导出 ZIP","最近28天"),
      ...(dual ? [zipSlot("recent_7d","最近7天数据 · Studio 内容导出 ZIP（必需）","最近7天"),
        {...zipSlot("previous_7d","前7天数据 · Studio 内容导出 ZIP（可选）","自定义前7天"),
          detail:"截止日比最近7天提前7天。未提供时，展示量周环比和CTR百分点变化记为不可用；符合条件的历史原件可复用，不用每次多传第三份。"}] : []),
      {key:"videos",title:"截图 1 · 内容 → 视频",accept:"image/png,image/jpeg,image/webp",path:"YouTube Studio → 数据分析 → 内容 → 视频",help:"日期与28天ZIP一致，截取完整页面。",detail:"包含观看、展示、CTR、观看时长、开头留存、流量来源和热门视频。"},
      {key:"audience",title:"截图 2 · 观众",accept:"image/png,image/jpeg,image/webp",path:"YouTube Studio → 数据分析 → 观众",help:"日期与28天ZIP一致，截取完整页面和所有可见卡片。",detail:"保留卡片自己的7天、365天等周期。Studio数据不足照常截图，无需补数。"},
      {key:"posts",title:"截图 3 · 内容 → 帖子",accept:"image/png,image/jpeg,image/webp",path:"YouTube Studio → 数据分析 → 内容 → 帖子",help:"日期与28天ZIP一致，截取完整页面。",detail:"从未发帖时沿用创建任务时的不适用选项。"},
      {key:"ab",title:"已完成 A/B 测试截图（可多选）",accept:"image/png,image/jpeg,image/webp"}];
    const fields=slots.map(({key,role,title,accept,path,help,detail})=>{
      const saved=run.materials.filter(m=>m.kind===key && (!dual || key!=="studio_zip" || roleOf(m)===role));
      const id=role || key;
      return `<section class="field analysis-material-slot"><label for="analysis-material-${id}">${title}</label>${path ? `<p class="analysis-material-path"><strong>获取位置</strong>${path}</p><p class="analysis-material-help">${help}</p><p class="analysis-material-help">${detail}</p>` : ""}<input type="file" id="analysis-material-${id}" name="${key}" ${dual && role ? `data-studio-role="${role}"` : ""} accept="${accept}" ${key==="ab" ? "multiple" : ""}><span class="analysis-material-uploaded ${saved.length ? "is-green" : ""}" role="status" aria-live="polite" data-saved-names="${esc(JSON.stringify(saved.map(m=>m.name)))}">${saved.length ? `${icon("circle-check")} 已上传 · ${saved.map(m=>esc(m.name)).join("、")}` : "未选择文件"}</span></section>`;
    }).join("");
    return `<form id="channelAnalysisMaterialsForm" data-run-id="${run.id}" data-dual-window="${dual}">${run.mode==="initial" ? "<p>冷启动无需上传运营数据，初始定位已随任务保存。</p>" : `<div class="analysis-materials-intro"><strong>先准备：${dual ? "28天＋最近7天两份ZIP" : "1份28天ZIP"}及原28天分析截图</strong><p>全部来自同一频道。截图保持28天，不额外增加7天截图。每个文件最多32MB；图片支持PNG、JPG、WebP。</p>${dual ? `<label>导出筛选口径（可选）<input class="input" name="studio_filter_scope" value="${esc(studio.find(m=>m.filter_scope)?.filter_scope || "")}" placeholder="例如：内容=视频，其他筛选=无"></label><p>ZIP不保存完整筛选条件，程序不能自行验证。填写表示你确认本次各份导出使用同一口径；仅与口径、日期及指标完全匹配的历史7天原件复用。</p>` : ""}</div>${fields}`}<button class="button button-primary" type="submit">保存材料并开始</button></form>`;
  }
  function updateAnalysisMaterialStatus(input, stage = "selected") {
    const status = input.closest(".analysis-material-slot").querySelector(".analysis-material-uploaded");
    const saved = JSON.parse(status.dataset.savedNames || "[]");
    const files = Array.from(input.files || []);
    const names = files.map(file => file.name);
    const success = stage === "uploaded" || (stage === "selected" && (names.length || saved.length));
    status.classList.toggle("is-green", !!success);
    status.classList.toggle("is-red", stage === "failed");
    const message = stage === "uploading" ? `正在上传 · ${names.join("、")}`
      : stage === "failed" ? "上传失败，请重试；已成功保存的材料会保留"
      : stage === "uploaded" ? `已上传 · ${saved.join("、")}`
      : names.length ? `已选择 ${names.length} 个文件 · 点击下方按钮保存上传`
      : saved.length ? `已上传 · ${saved.join("、")}` : "未选择文件";
    status.innerHTML = `${success ? icon("circle-check") + " " : ""}${esc(message)}`;
    renderIcons();
  }
  function downloadAnalysisText(text, filename) {
    const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function loadChannelReferenceVersions(channelId) {
    return api(`/channels/${channelId}/dna-versions`);
  }
  function reportTypeLabel(value) {
    return value === "initial" ? "初始化运营假设" : value === "periodic" ? "真实数据周期报告" : value === "incident" ? "专项分析" : "人工分析报告";
  }
  function reportList(items, emptyText) {
    return items.length ? `<div class="hub-record-list">${items.map(item => `<article class="hub-record"><header><strong>${esc(item.segment_value || item.topic || item.keyword || item.recommendation || item.value)}</strong>${item.score != null ? `<span>${Math.round(Number(item.score) * 100)}%</span>` : ""}</header>${item.summary || item.evidence_summary || item.rationale ? `<p>${esc(item.summary || item.evidence_summary || item.rationale)}</p>` : ""}</article>`).join("")}</div>` : `<p class="settings-muted">${esc(emptyText)}</p>`;
  }
  function channelAnalysisPanel(detail) {
    const metrics=(detail.channel_metrics || []).slice(0,14);
    if (!metrics.length) return "";
    const rows=metrics.map(item=>`<tr><td>${fmt(item.metric_date,true)}</td><td>${Number(item.views || 0).toLocaleString()}</td><td>${Math.round(Number(item.watch_time_minutes || 0)).toLocaleString()}</td><td>+${Number(item.subscribers_gained || 0)} / -${Number(item.subscribers_lost || 0)}</td></tr>`);
    return `<details class="detail-block"><summary>频道日数据</summary>${table(["日期","播放量","观看分钟","订阅增减"],rows,680)}</details>`;
  }
  function analysisDocument(text) {
    // Escape all content; render document headings/paragraphs without executing embedded HTML.
    let inCode=false;
    return String(text || "").split(/\r?\n/).map(line=>{
      if (/^\s*(```|~~~)/.test(line)) {inCode=!inCode;return inCode ? '<pre class="analysis-code">' : '</pre>';}
      if (inCode) return esc(line)+"\n";
      const heading=line.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {const level=Math.min(heading[1].length+1,5);return `<h${level}>${esc(heading[2])}</h${level}>`;}
      return line.trim() ? `<p>${esc(line)}</p>` : "";
    }).join("")+(inCode ? '</pre>' : '');
  }
  function analysisReader(run,key="profile") {
    const titles=run.kind==="report" ? {profile:"报告正文",diagnosis:"报告建议",legacy_details:"原始报告数据"} : {profile:"长期档案",diagnosis:"当前诊断",generation_spec:"生成规范"};
    const buttons=Object.entries(titles).filter(([name])=>run.result[name]!=null).map(([name,title])=>`<button class="button ${name===key ? "button-primary" : "button-secondary"}" data-action="analysis-document-tab" data-key="${name}">${title}</button>`).join("");
    return `<div class="analysis-reader"><header class="analysis-reader-toolbar"><div class="row-actions">${buttons}</div><div class="row-actions"><button class="button button-secondary" data-action="${run.kind==="report" ? "download-legacy-analysis-document" : "download-analysis-document"}" data-id="${esc(run.id)}" data-key="${key}">下载当前文档</button>${run.result.normalized_snapshot ? `<button class="button button-secondary" data-action="download-analysis-document" data-id="${esc(run.id)}" data-key="normalized_snapshot">下载事实快照</button>` : ""}</div></header><p><strong>${esc(analysisVersionName(run))}</strong> · ${esc(analysisState(run))}</p><p class="cell-sub">${run.kind==="report" ? "报告" : "任务"}创建时间：${fmtUtc(run.created_at)} · ${run.kind==="report" ? "保留历史报告正文、建议和原始数据" : "三份文档与快照均保留本次分析结果"}</p><article class="analysis-document">${analysisDocument(run.result[key])}</article></div>`;
  }
  let analysisReaderLoading=null;
  async function loadAnalysisReader(id,kind,channelId,button) {
    const key=kind+":"+id;
    if (analysisReaderLoading?.key===key && analysisReaderLoading.generation===modalGeneration) return;
    const revision=auth.capture(),originalLabel=button.textContent;
    button.disabled=true;button.textContent="加载中…";
    openModal("加载分析报告",`<div class="analysis-reader-loading" role="status" aria-live="polite"><span class="analysis-loading-spinner" aria-hidden="true"></span><div><strong>正在加载报告…</strong><p>正在从云端读取已保存的分析结果，请稍候。</p></div></div>`);
    const request={key,generation:modalGeneration};analysisReaderLoading=request;
    const current=()=>analysisReaderLoading===request && request.generation===modalGeneration && auth.isCurrent(revision);
    try {
      const data=await api(kind==="report" ? `/channels/${channelId}/analysis-reports/${id}` : `/analysis-runs/${id}`,{expectedRevision:revision});
      if (!current()) return;
      if (kind==="report") {
        state.analysisReaderRun={id:data.id,kind:"report",report_version:data.version_number,status:"legacy_report",created_at:data.created_at,
          result:{profile:data.summary || "未填写报告正文",diagnosis:data.recommendations || "未填写诊断建议",legacy_details:"```json\n"+JSON.stringify(data,null,2)+"\n```"}};
      } else {
        const summary=(state.channelDetail?.analysis_history?.items || []).find(row=>row.id===id) || (state.channelDetail?.analysis_history?.current?.id===id ? state.channelDetail.analysis_history.current : null) || (state.analysisWorkspaceData?.items || []).flatMap(row=>[row.current,row.latest,row.run]).find(row=>row?.id===id) || {};
        state.analysisReaderRun={...data,...summary,result:data.result};
      }
      openModal(kind==="report" ? `历史报告 v${data.version_number}` : "频道分析结果",analysisReader(state.analysisReaderRun));
    } catch(error) {
      if (!current() || error.name==="AbortError") return;
      openModal("报告加载失败",`<div role="alert"><h3>加载失败</h3><p>${esc(error.message)}</p><button class="button button-primary" data-action="${kind==="report" ? "view-legacy-analysis-report" : "view-analysis-result"}" data-id="${esc(id)}" data-channel-id="${esc(channelId || "")}">重试</button></div>`);
    } finally {
      if (analysisReaderLoading===request) analysisReaderLoading=null;
      button.disabled=false;button.textContent=originalLabel;
    }
  }
  function channelReferencePanel(detail) {
    const versions = detail.dna_versions || [];
    const cards = versions.map(dna => `<article class="hub-report"><header><div><strong>运营参考 v${dna.version_number}</strong><span class="cell-sub">${esc(languageLabel(dna.language))} · ${fmtUtc(dna.created_at)}</span></div>${tag(dna.status)}</header><div class="detail-grid">${settingValue("主题材", dna.primary_genre)}${settingValue("辅题材", dna.secondary_genre || "—")}${settingValue("年龄倾向", dna.age_tendency || "—")}${settingValue("性别倾向", dna.gender_tendency || "—")}</div>${[["运营包参考", dna.reference_summary], ["用户画像", dna.audience_summary], ["情绪偏好", dna.emotion_preference], ["剧情偏好", dna.plot_preference], ["角色偏好", dna.character_preference], ["冲突偏好", dna.conflict_preference], ["标题风格", dna.title_style], ["封面风格", dna.cover_style], ["社群风格", dna.community_style], ["内容节奏", dna.content_pace]].map(([title, value]) => value ? `<div class="detail-block"><h3>${title}</h3><p>${esc(value)}</p></div>` : "").join("")}${(dna.signals || []).length ? `<div class="detail-block"><h3>高低表现信号</h3>${reportList(dna.signals, "")}</div>` : ""}</article>`).join("");
    const active = detail.operating_reference;
    const titles = {positioning:"频道定位",topics:"主辅题材与边界",empathy:"观众共情点",reusable_patterns:"可复用模式",
      title:"目标语标题方案",cover:"封面方案",selection_guidance:"选剧指导",validation:"待验证方向"};
    const states = {data_supported:"本期数据支持",retest:"待复验",cold_start_hypothesis:"冷启动假设"};
    const sections = active ? Object.entries(titles).map(([key, label]) => {
      const item = active.sections[key];
      if (!item) return "";
      const lines = key === "topics"
        ? ["主题材 · "+item.primary.join(" / "), "辅题材 · "+item.secondary.join(" / "),
           item.boundary, "反例 · "+item.counterexamples.join(" / ")]
        : [item.conclusion, ...(item.examples || []), item.boundary_only ? "旧版仅提供题材边界，缺少选剧理由及试验方向。" : ""].filter(Boolean);
      return `<article class="hub-record"><h4>${esc(label)} · ${esc(states[item.status])}</h4>${lines.map(line => `<p>${esc(line)}</p>`).join("")}<p class="cell-sub">${esc(item.evidence.join(" / "))}</p></article>`;
    }).join("") : "";
    const current = active ? `<section class="detail-block"><h3>当前已应用运营参考 · 报告 v${esc(active.version)}</h3>${sections}</section>`
      : '<div class="hub-empty-note">当前没有已应用的八栏运营参考。旧版本可在下方查看。</div>';
    return current + `<div class="detail-block"><h3>运营参考历史版本</h3>${cards || `<div class="hub-empty-note">尚无频道运营参考版本。</div>`}</div>`;
  }
  function channelDetailBody(detail, tab = "basic") {
    let body = "";
    if (tab === "operations") {
      const comments = detail.pinned_comment_templates.map(item => `<article class="hub-record"><header><strong>${esc(item.language)} · v${item.version_number}</strong><div class="row-actions">${tag(item.status)}${item.status !== "active" ? `<button class="button button-quiet button-small" data-action="activate-pinned-comment" data-id="${item.id}" data-channel-id="${detail.channel.id}">启用</button>` : ""}</div></header><button class="channel-pinned-copy" type="button" data-action="copy-channel-comment" data-id="${esc(item.id)}" title="点击复制置顶评论">${esc(item.body)}</button></article>`).join("");
      const playlists = detail.playlists.map(item => `<article class="hub-record"><header><strong>${esc(item.local_name)}</strong><div class="row-actions">${tag(item.status)}${!item.youtube_playlist_id ? `<button class="button button-secondary button-small" data-action="create-youtube-playlist" data-id="${item.id}" data-channel-id="${detail.channel.id}">创建到 YouTube</button>` : ""}<button class="button button-quiet button-small" data-action="edit-channel-playlist" data-id="${item.id}" data-channel-id="${detail.channel.id}">编辑</button></div></header><p>${esc(item.local_description || "尚未填写播放列表说明")}</p>${item.chinese_description ? `<p class="cell-sub">中文：${esc(item.chinese_description)}</p>` : ""}${item.url ? `<a class="cell-link mono" href="${esc(item.url)}" target="_blank" rel="noreferrer">${esc(item.url)}</a>` : `<span class="cell-sub">尚未绑定 YouTube 播放列表</span>`}</article>`).join("");
      body = `<div class="detail-grid">${settingValue("弹框方案", detail.profile?.popup_scheme || "待完善")}${settingValue("固定符号", detail.profile?.fixed_symbol || "待完善")}</div><div class="detail-block"><h3>标题模板</h3><p>${esc(detail.profile?.title_template || "待完善")}</p></div><div class="hub-columns"><section><header class="settings-content-head"><h3>置顶评论</h3><button class="button button-secondary button-small" data-action="add-pinned-comment" data-id="${detail.channel.id}">${icon("plus")} 新增</button></header>${comments || `<p class="settings-muted">待完善</p>`}</section><section><header class="settings-content-head"><h3>播放列表</h3><button class="button button-secondary button-small" data-action="add-channel-playlist" data-id="${detail.channel.id}">${icon("plus")} 新增</button></header>${playlists || `<p class="settings-muted">待完善</p>`}</section></div>`;
    } else if (tab === "analysis") {
      body = `<div id="channelAnalysisRuns">${analysisRunCards(detail)}</div>` + channelAnalysisPanel(detail);
    } else if (tab === "reference") {
      body = channelReferencePanel(detail);
    } else if (tab === "versions") {
      const skills = detail.relevant_skills.map(item => `<article class="hub-record"><header><strong>${esc(item.name)}</strong>${item.version_number ? tag(item.version_status) : `<span class="tag">未发布规则</span>`}</header><p class="mono">${esc(item.code)}</p><span class="cell-sub">${item.version_number ? `规则 v${item.version_number}` : "尚未发布生成规则"}</span></article>`).join("");
      const assets = detail.branding_assets.map(item => `<article class="hub-record"><header><strong>${item.role === "avatar" ? "频道头像" : item.role === "banner" ? "频道横幅" : esc(item.role)}</strong>${tag(item.status)}</header><p class="mono">素材 ${esc(item.asset_id)}</p></article>`).join("");
      const profile=detail.profile || {};
      const materialRows=[["频道说明",profile.description],["头像出图词",profile.avatar_prompt],["横幅出图词",profile.banner_prompt],["弹框方案",profile.popup_scheme],["标题模板",profile.title_template],["标题固定符号",profile.fixed_symbol],["关键词",(detail.keywords || []).filter(x=>x.keyword_type==="keyword").length],["标签",(detail.keywords || []).filter(x=>x.keyword_type==="tag").length],["置顶评论",detail.pinned_comment_templates.filter(x=>x.status==="active").length],["播放列表",detail.playlists.filter(x=>x.status==="active").length]];
      const materials=materialRows.map(([label,value])=>`<tr><td>${esc(label)}</td><td>${value ? `<span class="is-green">已配置</span>` : `<span class="settings-muted">尚未填写</span>`}</td><td>${typeof value==="number" ? value+" 条" : esc(value || "—")}</td></tr>`);
      body = `<section class="detail-block"><h3>当前频道资料</h3><p class="settings-muted">与基础与装修、运营配置读取同一份数据库资料。资料存在与否和生成 Skill 是否发布分别展示。</p>${table(["资料项目","配置状态","当前内容"],materials,600)}</section><details class="detail-block"><summary>生成规则（Skill）版本</summary><p class="settings-muted">以下是生成新资料时使用的规则，不是已同步频道资料的版本；未发布规则不表示已有资料缺失。</p>${skills || `<p class="settings-muted">尚未配置生成规则</p>`}</details><section class="detail-block"><h3>装修素材登记历史</h3>${assets || `<p class="settings-muted">尚无在智矩登记的装修素材历史；这不代表频道没有头像或横幅。</p>`}</section>`;
    } else {
      const keywordCards = type => detail.keywords.filter(item => item.keyword_type === type).map(item => `<article class="hub-record"><header><strong>${esc(item.keyword)}</strong><button class="button button-quiet button-small" data-action="delete-channel-keyword" data-id="${item.id}" data-channel-id="${detail.channel.id}">移除</button></header><span class="cell-sub">${esc(item.language)} · ${esc(item.source)}</span></article>`).join("");
      body = `${channelInitializationReadiness(detail.initialization_readiness)}${channelHubForm(detail)}<div class="hub-columns"><section><header class="settings-content-head"><h3>关键词</h3><button class="button button-secondary button-small" data-action="add-channel-keyword" data-id="${detail.channel.id}">${icon("plus")} 新增</button></header>${keywordCards("keyword") || `<p class="settings-muted">待完善</p>`}</section><section><header class="settings-content-head"><h3>标签</h3><button class="button button-secondary button-small" data-action="add-channel-keyword" data-id="${detail.channel.id}">${icon("plus")} 新增</button></header>${keywordCards("tag") || `<p class="settings-muted">待完善</p>`}</section></div>`;
    }
    return `<div class="channel-hub ${tab==="analysis" ? "channel-hub-analysis" : ""}"><div class="channel-hub-fixed"><button class="button button-secondary" data-action="channel-ledger" data-id="${esc(detail.channel.id)}">${icon("list-checks")} 剧目台账</button>${channelDetailTabs(detail, tab)}${tab==="analysis" ? analysisToolbar(detail) : ""}</div><div class="channel-hub-panel">${body}</div></div>`;
  }
  let analysisRefreshTimer = null,channelDetailRequest=0;
  async function showChannelDetail(id, tab = "basic") {
    const request=++channelDetailRequest,revision=auth.capture();
    clearTimeout(analysisRefreshTimer);
    if (state.channelDetailId!==id) state.analysisHistoryPage=1;
    const detail = state.channelDetailId === id && state.channelDetail ? state.channelDetail : await api(`/channels/${id}`);
    if (tab === "basic") {
      detail.initialization_readiness = await api(`/channels/${id}/initialization-readiness`);
    } else if (tab === "analysis") {
      const analysis = await loadChannelAnalysisCenter(id);
      if(request!==channelDetailRequest || !auth.isCurrent(revision)) return;
      detail.analysis_history=analysis.history;state.analysisHistoryPage=analysis.history.page;
      detail.channel_metrics = analysis.metrics;
      detail.analysis_runs = analysis.runs;
    } else if (tab === "reference") {
      detail.dna_versions = await loadChannelReferenceVersions(id);
    }
    if(request!==channelDetailRequest || !auth.isCurrent(revision)) return;
    state.channelDetail = detail; state.channelDetailId = id; state.channelDetailTab = tab;
    openDrawer(detail.channel.operational_name || detail.channel.original_name || "频道详情", channelDetailBody(detail, tab));
    if (tab === "analysis") scheduleAnalysisRefresh(id);

  }

  function dramaExpiryValue(value) { return value ? String(value).slice(0, 10) : ""; }
  function scheduleAnalysisRefresh(id) {
    clearTimeout(analysisRefreshTimer);
    const revision=auth.capture(),generation=drawerGeneration;
    const current=()=>generation===drawerGeneration && auth.isCurrent(revision) && !el("drawerBackdrop").hidden && state.channelDetailId===id && state.channelDetailTab==="analysis";
    if (!current()) return;
    analysisRefreshTimer=setTimeout(async()=>{
      if (!current()) return;
      try {
        if (document.visibilityState==="visible" && el("modalBackdrop").hidden && !analysisActionPending.size) {
          const requestedPage=state.analysisHistoryPage || 1;
          const history=await api(`/channels/${id}/analysis-history${query({page:requestedPage,page_size:10})}`);
          if (!current() || requestedPage!==(state.analysisHistoryPage || 1)) return;
          state.channelDetail.analysis_history=history;state.channelDetail.analysis_runs=history.items;state.analysisHistoryPage=history.page;
          const container=el("channelAnalysisRuns");
          if (container) {container.innerHTML=analysisRunCards(state.channelDetail);renderIcons();}
        }
      } catch(error) {if(error.name!=="AbortError") console.warn("频道分析进度读取失败",error);}
      finally {if(current()) scheduleAnalysisRefresh(id);}
    },5000);
  }

  function dramaStatusOptions(current = "active") {
    return [["active", "启用"], ["expired", "已到期"], ["blocked", "禁用"], ["archived", "已归档"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
  }
  function dramaSortOrderOptions(current = "asc") {
    return [["asc", "正序"], ["desc", "倒序"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
  }
  function dramaSortByOptions(current = "drama_number") {
    return [["drama_number", "序号"], ["comprehensive_score", "综合评分"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
  }
  function dramaPageSizeOptions(current = 50) {
    return [50, 100, 150].map(value => `<option value="${value}" ${Number(current) === value ? "selected" : ""}>${value} 条</option>`).join("");
  }
  const dramaKindLabels = {ai_live_action:"AI 真人剧",live_action:"真人剧"};
  function dramaKindOptions(current = "ai_live_action") {
    return Object.entries(dramaKindLabels).map(([value,label]) => `<option value="${value}" ${value === current ? "selected" : ""}>${label}</option>`).join("");
  }
  function dramaKindTabs() {
    return `<div class="drama-kind-tabs" role="tablist" aria-label="剧种">${Object.entries(dramaKindLabels).map(([kind,label]) => `<button type="button" role="tab" aria-selected="${kind === state.dramaLibraryKind}" class="drama-kind-tab ${kind === state.dramaLibraryKind ? "is-active" : ""}" data-action="drama-kind-tab" data-kind="${kind}">${label}</button>`).join("")}</div>`;
  }
  async function showDramas() {
    const kind = state.dramaLibraryKind;
    const params = { drama_kind: kind, page: state.dramaLibraryPage, page_size: state.dramaLibraryPageSize, sort_by: state.dramaLibrarySortBy, sort_order: state.dramaLibrarySortOrder, search: state.dramaLibrarySearch, status: state.dramaLibraryStatus, batch_name: state.dramaLibraryBatch };
    const data = await api(`/dramas/library${query(params)}`); if (kind !== state.dramaLibraryKind) return; state.dramaLibrary = data;
    const rows = data.items.map(item => `<tr class="drama-library-row ${item.status === "archived" ? "is-not-producing" : ""}"><td class="serial-cell">${item.drama_number}</td><td><span class="cell-main">${esc(item.chinese_title)}</span><span class="cell-sub mono">${esc(item.drama_code)}${sourceLanguageBadge(item.source_language)} · ${item.source_row_number ? `飞书第 ${item.source_row_number} 行` : "手工录入"}</span></td><td>${item.comprehensive_score == null ? "—" : Number(item.comprehensive_score)}</td><td>${esc(item.batch_name || "—")}</td><td>${fmt(item.expires_at, true)}</td><td>${item.episode_count ?? "—"}</td><td class="mono">${formatDuration(item.total_duration_seconds)}</td><td><span class="cell-summary">${esc(item.content_summary || "尚未录入")}</span></td><td>${item.language_count}</td><td>${item.published_channel_count}</td><td>${tag(item.status)}</td><td><button class="icon-button" title="查看剧目" aria-label="查看剧目" data-action="drama-detail" data-id="${item.id}">${icon("arrow-right")}</button></td></tr>`);
    const filters = `<div class="drama-library-toolbar"><div class="field search-field"><label>搜索</label><input class="input" id="dramaLibrarySearch" value="${esc(state.dramaLibrarySearch)}" placeholder="剧名或剧库 ID"></div><div class="field"><label>状态</label><select class="select" id="dramaLibraryStatus"><option value="">全部状态</option>${dramaStatusOptions(state.dramaLibraryStatus)}</select></div><div class="field"><label>批次</label><input class="input" id="dramaLibraryBatch" value="${esc(state.dramaLibraryBatch)}" placeholder="全部批次"></div><div class="field"><label>排序字段</label><select class="select" id="dramaLibrarySortBy">${dramaSortByOptions(state.dramaLibrarySortBy)}</select></div><div class="field"><label>排序</label><select class="select" id="dramaLibrarySortOrder">${dramaSortOrderOptions(state.dramaLibrarySortOrder)}</select></div><div class="field"><label>每页</label><select class="select" id="dramaLibraryPageSize">${dramaPageSizeOptions(state.dramaLibraryPageSize)}</select></div><button class="button button-secondary" data-action="apply-drama-library-filters">${icon("search")} 查询</button><div class="toolbar-spacer"></div><button class="button button-secondary" data-action="completed-drama-packages">${icon("package")} 已完成剧目</button><button class="button button-secondary" data-action="go-drama-progress">${icon("workflow")} 制剧进度</button><button class="button button-secondary" data-action="sync-feishu-dramas">${icon("refresh-cw")} 同步飞书</button><button class="button button-secondary" data-action="bulk-add-dramas">${icon("file-up")} 批量录入</button><button class="button button-primary" data-action="add-drama">${icon("plus")} 新增剧目</button></div>`;
    const pager = data.pages > 1 ? `<div class="pagination"><button class="button button-secondary button-small" data-action="drama-library-page" data-page="${data.page - 1}" ${data.page <= 1 ? "disabled" : ""}>${icon("chevron-left")} 上一页</button><span>第 ${data.page} / ${data.pages} 页 · ${data.total} 条</span><button class="button button-secondary button-small" data-action="drama-library-page" data-page="${data.page + 1}" ${data.page >= data.pages ? "disabled" : ""}>下一页 ${icon("chevron-right")}</button></div>` : "";
    const tableContent = rows.length
      ? table(["序号", "剧目", "综合评分", "批次", "到期时间", "剧集数", "合集总时长", "内容概述", "语言", "频道", "状态", ""], rows, 1540, "drama-library-table")
      : empty("没有符合条件的剧目", "调整筛选条件，或从飞书同步剧库。");
    const libraryContent = `<div class="section-body drama-filter-body">${filters}</div>${tableContent}${pager}`;
    const summary = `${kpi("library", "总剧目", data.summary.total, "MySQL 剧目主档")}${kpi("circle-check", "启用", data.summary.active, "可用于新排期")}${kpi("calendar-clock", "30 天内到期", data.summary.expiring, "按北京时间计算")}${kpi("archive", "归档", data.summary.archived, "保留历史关系")}`;
    root.innerHTML = `<div class="page-stack">${dramaKindTabs()}<div class="drama-kpis">${summary}</div>${section("剧库总表", "飞书增量同步 · 剧目主档、语言覆盖与频道分布", libraryContent)}</div>`;
  }
  function productionStatusOptions(current = "") {
    return [["", "全部状态"], ["not_started", "未开始"], ["in_progress", "进行中"], ["completed", "已完成"], ["completed_or_in_progress", "已完成＋进行中"], ["not_producing", "不制作"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
  }
  function productionNodeOptions(current = "") {
    return `<option value="">全部节点</option>${DRAMA_PRODUCTION_NODES.map(([field, text]) => { const value = field.replace(/_status$/, ""); return `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`; }).join("")}`;
  }
  function productionNodeStatusOptions(current = "") {
    return [["", "全部状态"], ["not_started", "未开始"], ["in_progress", "进行中"], ["completed", "已完成"], ["completed_or_in_progress", "已完成＋进行中"], ["failed", "失败"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
  }
  function formatDuration(seconds) {
    if (seconds == null) return "—";
    const total = Math.max(0, Number(seconds) || 0);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  }
  function compactDramaBatch(value) {
    const match = String(value || "").match(/\d+/);
    return match ? match[0] : "—";
  }
  function dramaProgressUpdatedAt(value) {
    const [date, ...timeParts] = fmt(value).split(/\s+/);
    const time = timeParts.join(" ");
    return `<span>${date}</span>${time ? `<span>${time}</span>` : ""}`;
  }
  function dramaProgressRowClass(item) {
    if (item.overall_status === "not_producing") return "is-not-producing";
    if (item.overall_status === "completed") return "is-completed";
    if (item.overall_status === "not_started") return "";
    return "is-in-progress";
  }
  function dramaProgressNodeCell(item, field) {
    if (field !== "cloud_download_status" || item.is_production_excluded || item[field] === "completed") return tag(item[field]);
    return `<button class="status-action" data-action="complete-cloud-download" data-id="${item.drama_id}" title="点击确认网盘下载完成">${tag(item[field])}</button>`;
  }
  function dramaProductionAction(item) {
    if (item.is_production_excluded) return `<button class="button button-secondary button-small" data-action="restore-drama-production" data-id="${item.drama_id}" data-title="${esc(item.chinese_title)}">恢复制作</button>`;
    return `<button class="button button-danger button-small" data-action="exclude-drama-production" data-id="${item.drama_id}" data-title="${esc(item.chinese_title)}">不制作</button>`;
  }
  async function showDramaProgress() {
    const kind = state.dramaLibraryKind;
    const params = { drama_kind: kind, page: state.dramaProgressPage, page_size: state.dramaProgressPageSize, sort_order: state.dramaProgressSortOrder, search: state.dramaProgressSearch, batch_name: state.dramaProgressBatch, overall_status: state.dramaProgressStatus, node: state.dramaProgressNode, node_status: state.dramaProgressNodeStatus };
    const data = await api(`/drama-production${query(params)}`); if (kind !== state.dramaLibraryKind) return; state.dramaProgress = data;
    const showPackageUsage = state.dramaProgressStatus === "completed";
    const rows = data.items.map(item => {
      const nodeCells = item.is_production_excluded
        ? `<td class="drama-progress-excluded-cell" colspan="${DRAMA_PRODUCTION_NODES.length}">${tag("not_producing")}</td>`
        : DRAMA_PRODUCTION_NODES.map(([field]) => `<td class="drama-progress-node-cell">${dramaProgressNodeCell(item, field)}</td>`).join("");
      return `<tr class="drama-progress-row ${dramaProgressRowClass(item)}" data-drama-progress-id="${item.drama_id}"><td class="serial-cell">${item.drama_number}</td><td class="drama-progress-title-cell"><span class="cell-main">${esc(item.chinese_title)}</span><span class="cell-sub mono">${esc(item.drama_code)}${sourceLanguageBadge(item.source_language)}</span></td><td class="drama-progress-batch-cell">${compactDramaBatch(item.batch_name)}</td>${nodeCells}<td class="drama-progress-spec-cell"><span>${item.episode_count == null ? "—" : `${item.episode_count} 集`}</span><span class="mono">${formatDuration(item.total_duration_seconds)}</span></td><td class="drama-progress-overall-cell">${item.is_production_excluded ? "—" : progress(item.progress_percent)}</td><td class="drama-progress-updated-cell">${dramaProgressUpdatedAt(item.updated_at)}</td>${showPackageUsage ? `<td class="drama-progress-packages-cell"><strong>${item.package_channel_count || 0} 个频道 · ${item.package_count || 0} 个运营包</strong><span>${item.latest_package_production_date ? `最近生产 ${esc(item.latest_package_production_date)}` : "尚未生产"}</span><button class="button button-secondary button-small" data-action="drama-package-history" data-id="${esc(item.drama_id)}">查看运营包</button></td>` : ""}<td class="drama-progress-actions-cell"><div class="row-actions"><button class="icon-button" title="编辑制剧进度" aria-label="编辑制剧进度" data-action="edit-drama-progress" data-id="${item.drama_id}" ${item.is_production_excluded ? "disabled" : ""}>${icon("pencil")}</button>${dramaProductionAction(item)}</div></td></tr>`;
    });
    const filters = `<div class="drama-library-toolbar"><button class="button button-secondary" data-action="back-drama-library">${icon("arrow-left")} 返回剧库</button><button class="button button-secondary" data-action="completed-drama-packages">已完成剧目</button><div class="field search-field"><label>搜索</label><input class="input" id="dramaProgressSearch" value="${esc(state.dramaProgressSearch)}" placeholder="剧名或剧库 ID"></div><div class="field"><label>批次</label><input class="input" id="dramaProgressBatch" value="${esc(state.dramaProgressBatch)}" placeholder="全部批次"></div><div class="field"><label>整剧状态</label><select class="select" id="dramaProgressStatus">${productionStatusOptions(state.dramaProgressStatus)}</select></div><div class="field"><label>制作节点</label><select class="select" id="dramaProgressNode">${productionNodeOptions(state.dramaProgressNode)}</select></div><div class="field"><label>节点状态</label><select class="select" id="dramaProgressNodeStatus">${productionNodeStatusOptions(state.dramaProgressNodeStatus)}</select></div><div class="field"><label>排序</label><select class="select" id="dramaProgressSortOrder">${dramaSortOrderOptions(state.dramaProgressSortOrder)}</select></div><div class="field"><label>每页</label><select class="select" id="dramaProgressPageSize">${dramaPageSizeOptions(state.dramaProgressPageSize)}</select></div><button class="button button-primary" data-action="apply-drama-progress-filters">${icon("search")} 查询</button><button class="button button-secondary" data-action="sync-zhihe-progress">${icon("refresh-cw")} 同步智核</button></div>`;
    const pager = data.pages > 1 ? `<div class="pagination"><button class="button button-secondary button-small" data-action="drama-progress-page" data-page="${data.page - 1}" ${data.page <= 1 ? "disabled" : ""}>${icon("chevron-left")} 上一页</button><span>第 ${data.page} / ${data.pages} 页 · ${data.total} 条</span><button class="button button-secondary button-small" data-action="drama-progress-page" data-page="${data.page + 1}" ${data.page >= data.pages ? "disabled" : ""}>下一页 ${icon("chevron-right")}</button></div>` : "";
    const columns = ["序号", "剧目", "批次", ...DRAMA_PRODUCTION_NODES.map(([, text]) => text), "规格", "整体进度", "最后更新", ...(showPackageUsage ? ["已生产运营包"] : []), ""];
    const content = `<div class="section-body drama-filter-body">${filters}<p class="field-help" role="status" aria-live="polite">筛选结果：共 <strong>${data.total}</strong> 条 · 本页 ${data.items.length} 条</p></div>${rows.length ? (showPackageUsage ? table(columns, rows, 1500, "drama-progress-table has-package-usage") : table(columns, rows, 1320, "drama-progress-table")) : empty("没有符合条件的剧目", "调整筛选条件后重试。")}${pager}`;
    root.innerHTML = `<div class="page-stack drama-progress-page">${dramaKindTabs()}${section(showPackageUsage ? "已完成剧目" : "制剧进度", showPackageUsage ? "按剧查看已生产运营包 · 覆盖所有频道与生产日期" : "每部剧唯一一套进度 · 与语言覆盖无关", content)}</div>`;
  }
  function renderDramaPackageHistory() {
    el("drawerBody").innerHTML = window.ZhijuDramaPackages.renderHistory(dramaPackageHistory, dramaPackageSelected, label);
    renderIcons();
  }
  async function showDramaPackageHistory(dramaId) {
    dramaPackageHistory = null; dramaPackageSelected = new Set(); dramaPackageDetails = new Map();
    openDrawer("剧目运营包", '<p role="status">正在读取这部剧的运营包记录…</p>');
    const generation = drawerGeneration, revision = auth.capture();
    try {
      const history = await api(`/dramas/${encodeURIComponent(dramaId)}/packages`);
      if (generation !== drawerGeneration || !auth.isCurrent(revision)) return;
      dramaPackageHistory = history;
      renderDramaPackageHistory();
    } catch (error) {
      if (generation === drawerGeneration && auth.isCurrent(revision)) {
        el("drawerBody").innerHTML = `<div class="drama-package-view"><p role="alert">运营包记录读取失败：${esc(error.message)}</p><button class="button button-secondary" data-action="drama-package-history" data-id="${esc(dramaId)}">重新读取</button></div>`;
      }
      throw error;
    }
  }
  async function showDramaPackageDetails(ids) {
    const history = dramaPackageHistory;
    if (!history) return;
    const generation = drawerGeneration, revision = auth.capture();
    const details = await Promise.all(ids.map(id => dramaPackageDetails.get(id) || api(`/dramas/${encodeURIComponent(history.drama_id)}/packages/${encodeURIComponent(id)}`)));
    if (generation !== drawerGeneration || history !== dramaPackageHistory || !auth.isCurrent(revision)) return;
    details.forEach((detail, index) => dramaPackageDetails.set(ids[index], detail));
    el("drawerBody").innerHTML = window.ZhijuDramaPackages.renderDetails(history, details, label);
    renderIcons();
    el("drawerBody").scrollTop = 0;
  }
  function dramaForm(drama = null) {
    const aliases = (drama?.aliases || []).map(item => item.alias).join("，");
    const terms = (drama?.core_terms || []).map(item => item.term).join("，");
    return `<form class="form-grid" id="dramaForm"><input type="hidden" name="drama_id" value="${esc(drama?.id || "")}"><div class="field"><label>剧种</label><select class="select" name="drama_kind">${dramaKindOptions(drama?.drama_kind || state.dramaLibraryKind)}</select></div><div class="field field-wide"><label>中文剧名</label><input class="input" name="chinese_title" value="${esc(drama?.chinese_title || "")}" required maxlength="255"></div><div class="field"><label>批次</label><input class="input" name="batch_name" value="${esc(drama?.batch_name || "")}" maxlength="120"></div><div class="field"><label>到期时间</label><input class="input" type="date" name="expires_at" value="${esc(dramaExpiryValue(drama?.expires_at))}"></div><div class="field field-wide"><label>百度网盘链接</label><input class="input" name="baidu_cloud_url" value="${esc(drama?.baidu_cloud_url || "")}" maxlength="1000"></div><div class="field field-wide"><label>内容概述</label><textarea class="textarea" name="content_summary">${esc(drama?.content_summary || "")}</textarea></div><div class="field field-wide"><label>剧情档案</label><textarea class="textarea textarea-tall" name="plot_archive">${esc(drama?.plot_archive || "")}</textarea></div><div class="field field-wide"><label>剧情套路</label><textarea class="textarea" name="plot_pattern">${esc(drama?.plot_pattern || "")}</textarea></div><div class="field field-wide"><label>核心人设</label><textarea class="textarea" name="core_personas">${esc(drama?.core_personas || "")}</textarea></div><div class="field field-wide"><label>别名（逗号分隔）</label><input class="input" name="aliases" value="${esc(aliases)}"></div><div class="field field-wide"><label>核心词（逗号分隔）</label><input class="input" name="core_terms" value="${esc(terms)}"></div><div class="field"><label>状态</label><select class="select" name="status">${dramaStatusOptions(drama?.status || "active")}</select></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存剧目</button></div></form>`;
  }
  function dramaBulkForm() {
    return `<form class="form-grid" id="dramaBulkForm"><div class="field"><label>新增剧目的剧种</label><select class="select" name="drama_kind">${dramaKindOptions(state.dramaLibraryKind)}</select></div><p class="field-help field-wide">已有剧目保留原剧种；CSV 可增加“剧种”列明确指定或修改分类。</p><div class="field field-wide"><label>CSV 文件</label><input class="input" type="file" name="csv_file" accept=".csv,text/csv" required><span class="field-help">表头：作品名称、百度网盘链接、内容概述、剧情档案、剧情套路、核心人设、到期时间、批次、状态</span></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">开始录入</button></div></form>`;
  }
  function progressEditForm(dramaId, productionState) {
    const options = current => [["not_started", "未开始"], ["in_progress", "进行中"], ["completed", "已完成"], ["failed", "失败"]].map(([value, text]) => `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`).join("");
    return `<form class="form-grid" id="dramaProgressForm"><input type="hidden" name="drama_id" value="${esc(dramaId)}">${DRAMA_PRODUCTION_NODES.map(([field, text]) => `<div class="field"><label>${text}</label><select class="select" name="${field}">${options(productionState[field])}</select></div>`).join("")}<div class="field"><label>剧集数</label><input class="input" type="number" min="0" name="episode_count" value="${esc(productionState.episode_count ?? "")}"></div><div class="field"><label>合集总时长（秒）</label><input class="input" type="number" min="0" name="total_duration_seconds" value="${esc(productionState.total_duration_seconds ?? "")}"></div><div class="field field-wide"><label>失败原因</label><textarea class="textarea" name="last_error">${esc(productionState.last_error || "")}</textarea></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">${icon("save")} 保存进度</button></div></form>`;
  }
  function dramaDetailBody(drama, tab) {
    const tabs = `<div class="detail-tabs"><button class="detail-tab ${tab === "basic" ? "is-active" : ""}" data-drama-tab="basic" data-action="drama-tab" data-id="${drama.id}">基本资料</button><button class="detail-tab ${tab === "production" ? "is-active" : ""}" data-drama-tab="production" data-action="drama-tab" data-id="${drama.id}">制剧进度</button><button class="detail-tab ${tab === "languages" ? "is-active" : ""}" data-drama-tab="languages" data-action="drama-tab" data-id="${drama.id}">语言覆盖</button><button class="detail-tab ${tab === "channels" ? "is-active" : ""}" data-drama-tab="channels" data-action="drama-tab" data-id="${drama.id}">频道分布</button></div>`;
    let body = "";
    if (tab === "languages") {
      const groups = ["S", "A", "B", "C"].map(tier => {
        const items = drama.languages.filter(item => item.priority_tier === tier);
        return `<section class="language-tier"><header><strong>${tier} 级语言</strong><span>${items.filter(item => item.translation_status !== "missing" || item.asset_status !== "missing").length} / ${items.length}</span></header><div class="language-grid">${items.map(item => { const covered = item.translation_status !== "missing" || item.asset_status !== "missing"; const feishuOwned = covered && item.source_type === "feishu"; return `<button class="language-toggle ${covered ? "is-covered" : ""}" ${feishuOwned ? "disabled title=\"飞书同步覆盖，请在飞书语言表修改\"" : `data-action="toggle-drama-language" data-id="${drama.id}" data-language-id="${item.language_id}" data-covered="${covered ? "1" : "0"}"`}><span>${esc(item.language_name_zh)}</span><span class="mono">${esc(item.language_code)}</span><strong>${covered ? "已完成" : "未完成"}</strong>${item.source_type ? `<small>${item.source_type === "feishu" ? "飞书" : "人工"}</small>` : ""}</button>`; }).join("")}</div></section>`;
      }).join("");
      body = `<div class="detail-actions"><button class="button button-secondary button-small" data-action="sync-feishu-drama-languages" data-id="${drama.id}">${icon("refresh-cw")} 同步飞书语言</button></div>${groups || empty("尚未配置语言", "先同步飞书语言表。")}`;
    } else if (tab === "production") {
      const productionState = drama.production_state;
      body = `<div class="detail-actions"><button class="button button-primary button-small" data-action="edit-drama-progress" data-id="${drama.id}" ${productionState.is_production_excluded ? "disabled" : ""}>${icon("pencil")} 编辑进度</button></div><div class="production-node-grid">${DRAMA_PRODUCTION_NODES.map(([field, text]) => `<div class="detail-item"><span>${text}</span><strong>${tag(productionState[field])}</strong></div>`).join("")}</div><div class="detail-grid"><div class="detail-item"><span>整体状态</span><strong>${productionState.is_production_excluded ? tag("not_producing") : `${productionState.progress_percent}%`}</strong></div><div class="detail-item"><span>剧集数</span><strong>${productionState.episode_count ?? "—"}</strong></div><div class="detail-item"><span>合集总时长</span><strong>${formatDuration(productionState.total_duration_seconds)}</strong></div><div class="detail-item"><span>数据来源</span><strong>${productionState.source_type === "zhihe" ? "智核" : "人工"}</strong></div><div class="detail-item"><span>最近同步</span><strong>${fmt(productionState.source_synced_at)}</strong></div><div class="detail-item"><span>最后更新</span><strong>${fmt(productionState.updated_at)}</strong></div></div>${productionState.last_error ? `<div class="detail-block"><h3>失败原因</h3><p>${esc(productionState.last_error)}</p></div>` : ""}`;
    } else if (tab === "channels") {
      const rows = drama.channels.map(item => `<tr><td>${esc(item.channel_name)}</td><td class="mono">${esc(item.youtube_video_id)}</td><td><span class="cell-summary">${esc(item.video_title)}</span></td><td>${fmt(item.published_at)}</td><td>${tag(item.publish_status)}</td></tr>`);
      body = rows.length ? table(["频道", "Video ID", "视频标题", "发布时间", "状态"], rows, 760) : empty("尚无频道发布记录", "YouTube 同步并关联剧目后会在这里显示。");
    } else {
      body = `<div class="detail-actions"><button class="button button-primary button-small" data-action="edit-drama" data-id="${drama.id}">${icon("pencil")} 编辑</button></div><div class="detail-grid"><div class="detail-item"><span>剧种</span><strong>${esc(dramaKindLabels[drama.drama_kind])}</strong></div><div class="detail-item"><span>剧库编号</span><strong class="mono">${esc(drama.drama_code)}</strong></div><div class="detail-item"><span>批次</span><strong>${esc(drama.batch_name || "—")}</strong></div><div class="detail-item"><span>到期时间</span><strong>${fmt(drama.expires_at, true)}</strong></div><div class="detail-item"><span>状态</span><strong>${tag(drama.status)}</strong></div><div class="detail-item"><span>来源</span><strong>${drama.source_type === "feishu" ? `飞书第 ${drama.source_row_number} 行` : "手工录入"}</strong></div><div class="detail-item"><span>最后同步</span><strong>${fmt(drama.source_synced_at)}</strong></div></div>${[["百度网盘链接", drama.baidu_cloud_url], ["内容概述", drama.content_summary], ["剧情档案", drama.plot_archive], ["剧情套路", drama.plot_pattern], ["核心人设", drama.core_personas]].map(([title, value]) => `<div class="detail-block"><h3>${title}</h3><p>${esc(value || "尚未录入")}</p></div>`).join("")}<div class="detail-block"><h3>别名</h3><p>${esc(drama.aliases.map(item => item.alias).join("、") || "—")}</p></div>`;
    }
    return `${tabs}<div class="drama-detail-content">${body}</div>`;
  }
  async function showDramaDetail(id, tab = "basic") {
    const drama = await api(`/dramas/${id}`); state.dramaDetail = drama; state.dramaDetailTab = tab;
    openDrawer(drama.chinese_title, dramaDetailBody(drama, tab));
  }

  function videoWarningClass(warnings) {
    return warnings.some(w => w.severity === "error") ? "is-red" : "is-amber";
  }
  function sourceVideoCell(item, entityType) {
    const targetId = entityType === "task" ? item.task_id : item.schedule_id;
    const review = item.video_sync;
    const uploads = review?.sync_complete ? (review.videos || []).filter(v => !["unavailable", "deleted"].includes(v.state)) : [];
    const link = item.source_video_url
      ? `<a class="schedule-video-id mono" href="${esc(item.source_video_url)}" target="_blank" rel="noreferrer">${esc(item.source_video_id || "打开链接")}</a>`
      : !item.source_video_id && uploads.length ? uploads.map(v => `<a class="schedule-video-id mono" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.video_id)}" target="_blank" rel="noreferrer">${esc(v.video_id)}</a><span class="cell-sub">${esc(videoStateLabel(v.state))} · 未绑定本次排期</span>`).join("")
      : `<span class="schedule-video-id ${item.source_video_id ? "mono" : "is-empty"}">${esc(item.source_video_id || review?.empty_label || "待补充")}</span>`;
    const warnings = review?.warnings || [];
    const identityErrors = (review?.selected?.warnings ?? warnings)
      .filter(w => w.code === "language_error" || w.code === "identity_conflict")
      .map(w => w.message);
    const warning = warnings.length ? `<button class="video-warning ${videoWarningClass(warnings)}" data-action="schedule-video-review" data-id="${item.schedule_id}" aria-label="查看视频同步警告" title="${esc([...new Set(warnings.map(w => w.message))].join('；'))}">${icon("circle-alert")}</button>` : "";
    const status = [...new Set(identityErrors)].join("；") || (review?.selected ? videoStateLabel(review.selected.state) : "");
    const details = review ? `<div class="schedule-video-meta">${status ? `<span class="schedule-video-status ${identityErrors.length ? "video-error" : ""}">${esc(status)}${review.selected?.scheduled_at ? ` · ${videoTime(review.selected.scheduled_at, "Asia/Shanghai")}` : ""}</span>` : ""}<button class="video-review-link" data-action="schedule-video-review" data-id="${item.schedule_id}">查看视频</button></div>` : "";
    return `<div class="schedule-video-cell"><div class="schedule-video-main">${link}${warning}<button class="video-cell-action" data-action="edit-${entityType}-video" data-id="${targetId}" aria-label="编辑视频信息" title="编辑视频信息">${icon("pencil")}<span>编辑</span></button></div>${details}</div>`;
  }

  function videoStateLabel(status) {
    return ({ public: "已公开", private: "私享 · 未定时", unlisted: "非公开 · 链接可访问", scheduled: "已定时 · 尚未公开", processing: "视频处理中", error: "视频处理异常", unavailable: "无法确认视频状态", deleted: "已删除", unknown: "处理状态未知" })[status] || "未知状态";
  }
  function scheduleVideoStatusTag(item, field) {
    const review = item.video_sync;
    if (review && (!review.sync_complete || (item.source_video_id && (!review.selected || review.selected.state === "unavailable")))) return '<span class="tag">待核实</span>';
    if (field === "is_uploaded" && review) {
      const uploads = review.selected ? [review.selected] : (review.videos || []);
      const uploaded = uploads.some(v => !["unavailable", "deleted"].includes(v.state));
      return `<span class="tag ${uploaded ? "is-green" : ""}">${uploaded ? "已上传" : "未上传"}</span>`;
    }
    if (field === "is_published" && review?.selected?.state === "scheduled") return '<span class="tag is-blue">已预约</span>';
    const yes = field === "is_published" && review?.selected ? review.selected.state === "public" : item[field];
    const text = field === "is_uploaded" ? (yes ? "已上传" : "未上传") : (yes ? "已上线" : "未上线");
    return `<span class="tag ${yes ? "is-green" : ""}">${text}</span>`;
  }
  function videoTime(value, timeZone) {
    if (!value) return "未知";
    const date = new Date(/[Zz]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
    return esc(date.toLocaleString("zh-CN", { timeZone, hour12: false }));
  }
  function packageScheduleTime(value, timeZone) {
    if (!value) return "未设置发布时间（请先核实排期，勿据此预约）";
    const date = new Date(/[Zz]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
    const format = (zone, label, kind) => {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("zh-CN", { timeZone: zone, hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
        .formatToParts(date).map(part => [part.type, part.value]));
      return `<span class="schedule-zone schedule-zone-${kind}">${label} ${esc(`${parts.year}/${parts.month}/${parts.day}`)} <strong class="schedule-clock">${esc(`${parts.hour}:${parts.minute}`)}</strong></span>`;
    };
    return `<span class="schedule-times">${format("Asia/Shanghai", "北京时间", "beijing")}${timeZone ? ` ／ ${format(timeZone, "当地时间", "local")}` : ""}</span>`;
  }
  async function showScheduleVideoReview(scheduleId) {
    const review = await api(`/schedules/${scheduleId}/youtube-review`);
    state.scheduleVideoReview = { scheduleId, ...review };
    const issues = [...new Set((review.warnings || []).map(w => w.message))];
    const issueSummary = issues.length ? `<div class="video-review-issues ${videoWarningClass(review.warnings)}" role="alert">${issues.map(message => `<p>${esc(message)}</p>`).join("")}</div>` : '<p class="field-help">未发现冲突</p>';
    function cards(videos) {
      return videos.map(v => `<article class="video-candidate ${v.language_check === "mismatch" || v.language_check === "conflict" ? "has-error" : ""}"><div class="video-candidate-heading">${v.thumbnail_url ? `<img src="${esc(v.thumbnail_url)}" alt="视频缩略图" loading="lazy">` : ""}<div><strong>${esc(v.title)}</strong><div class="video-file-name">原文件：${esc(v.file_name || "无法读取")}</div><div><a href="${esc(v.url || `https://www.youtube.com/watch?v=${v.video_id}`)}" target="_blank" rel="noreferrer">${esc(v.video_id)}</a> ${v.selected ? '<span class="tag is-green">当前绑定</span>' : ""}</div></div></div><div class="video-candidate-meta">${esc(videoStateLabel(v.state))} · 文件名语言：${esc(v.language || "未知")}（非音轨验证）<br>上传记录时间：${videoTime(v.uploaded_at, "Asia/Shanghai")}（北京）${v.scheduled_at ? `<br>YouTube 定时：${videoTime(v.scheduled_at, "Asia/Shanghai")}（北京）／${videoTime(v.scheduled_at, review.channel_timezone)}（频道当地）` : ""}${v.published_at ? `<br>公开时间：${videoTime(v.published_at, "Asia/Shanghai")}（北京）` : ""}</div>${(v.warnings || []).map(w => `<p class="video-error">${esc(w.message)}</p>`).join("")}${v.selectable ? `<button class="button button-primary button-small" data-action="select-schedule-youtube" data-id="${scheduleId}" data-video-id="${esc(v.video_id)}">${v.selected ? "确认保留此视频" : "确认使用此视频"}</button>` : '<span class="field-help">当前不可绑定</span>'}</article>`).join("") || '<p class="field-help">没有相关视频</p>';
    }
    const history = review.videos.filter(v => v.state === "public" || v.previously_public);
    const pending = review.videos.filter(v => v.state !== "public" && !v.previously_public);
    openModal("频道视频核对与选择", `<div class="video-review"><p>频道语言：${esc(review.channel_language)} · 最近成功同步：${videoTime(review.last_synced_at, "Asia/Shanghai")}（北京）</p><p>本次排期：${videoTime(review.planned_at, "Asia/Shanghai")}（北京）／${videoTime(review.planned_at, review.channel_timezone)}（频道当地）</p>${issueSummary}<h3>未公开视频／异常候选</h3>${cards(pending)}<h3>已公开记录</h3>${cards(history)}<p class="field-help">仅更新系统中的视频绑定，不修改 YouTube 视频、公开状态或定时时间。</p></div>`);
  }

  function openSourceVideoForm(entityType, item) {
    const entityId = entityType === "task" ? item.task_id : item.schedule_id;
    openModal("编辑视频信息", `<form class="form-grid" id="sourceVideoForm"><input type="hidden" name="entity_type" value="${entityType}"><input type="hidden" name="entity_id" value="${entityId}"><div class="field"><label>剧目</label><input class="input" value="${esc(item.chinese_title)}" disabled></div><div class="field"><label>YouTube 链接</label><input class="input" name="source_video_url" value="${esc(item.source_video_url || "")}" placeholder="可留空，后续补充"></div><div class="field"><label>Video ID</label><input class="input mono" name="source_video_id" value="${esc(item.source_video_id || "")}" maxlength="32" placeholder="填链接时可自动识别"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存视频信息</button></div></form>`);
  }

  function canCreateScheduleTask(item) {
    return !item.task_id && ["planned", "reserved", "confirmed"].includes(item.schedule_status);
  }
  function updateScheduleSelectionCount() {
    const checks = [...document.querySelectorAll(".schedule-task-check")].filter(item => !item.disabled);
    const selected = checks.filter(item => item.checked).length;
    const count = document.getElementById("scheduleSelectedCount");
    if (count) count.textContent = `已选 ${selected} 条`;
    const batch = document.getElementById("scheduleBatchCommunity");
    if (batch) batch.disabled = selected === 0;
    const all = document.getElementById("scheduleTaskSelectAll");
    if (all) {
      all.checked = checks.length > 0 && selected === checks.length;
      all.indeterminate = selected > 0 && selected < checks.length;
    }
  }
  function scheduleTaskCheckbox(item) {
    return `<td><input type="checkbox" class="schedule-task-check" value="${esc(item.schedule_id)}" aria-label="选择排期：${esc(item.chinese_title)}" ${canCreateScheduleTask(item) ? "" : "disabled"}></td>`;
  }
  const calendarLabels = {
    schedule: ["没有排期", "部分频道排期", "全部频道排期", "排期报错"],
    workorder: ["没有工单", "工单未全部完成", "全部工单完成", "工单报错"],
    package: ["没有运营包", "运营包未全部完成", "全部运营包已完成", "运营包报错"],
  };
  const calendarStates = ["empty", "partial", "complete", "error"];
  function operationalDatePicker(kind, label, id) {
    const widthClass = kind === "package" ? "package-filter-item package-filter-date" : "field";
    return `<div class="${widthClass} day-picker">
      <span class="day-picker-label">${label}</span>
      <button type="button" class="input day-picker-trigger" id="${id}" data-action="day-calendar-open"
              data-kind="${kind}" aria-expanded="false" aria-controls="dayStatusCalendar" aria-label="${label} ${state.date}">
        ${state.date.replaceAll("-", "/")} ${icon("calendar-days")}
      </button>
      <div id="dayStatusCalendar" class="day-calendar" popover aria-label="${label}月历"></div>
    </div>`;
  }
  async function showDayCalendar(panel, kind, month) {
    panel.dataset.month = month;
    const first = new Date(month + "-01T00:00:00");
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const monthText = `${first.getFullYear()}年${first.getMonth() + 1}月`;
    const names = calendarLabels[kind];
    const draw = (statuses, message) => {
      panel.innerHTML = `<div class="day-calendar-header">
        <button type="button" data-action="day-calendar-month" data-step="-1" aria-label="上个月">‹</button>
        <strong>${monthText}</strong>
        <button type="button" data-action="day-calendar-month" data-step="1" aria-label="下个月">›</button>
      </div><div class="day-calendar-grid">
        ${[..."日一二三四五六"].map(day => `<span aria-hidden="true">${day}</span>`).join("")}
        ${"<span></span>".repeat(first.getDay())}
        ${Array.from({ length: last.getDate() }, (_, index) => {
          const day = month + "-" + String(index + 1).padStart(2, "0");
          const statusIndex = calendarStates.indexOf(statuses[day]);
          const status = statusIndex >= 0 ? calendarStates[statusIndex] : "unknown";
          const label = names[statusIndex] || "状态未知";
          return `<button type="button" class="day-calendar-day is-${status}" data-action="day-calendar-select"
                  data-date="${day}" aria-pressed="${day === state.date}" aria-label="${day} ${label}" title="${label}">${index + 1}</button>`;
        }).join("")}
      </div>
      <div class="day-calendar-legend">${names.map((name, index) => `<span class="is-${calendarStates[index]}">${name}</span>`).join("")}</div>
      <div class="day-calendar-footer"><span role="status">${message}</span><button type="button" data-action="day-calendar-select" data-date="${localDate()}">今天</button></div>`;
    };
    draw({}, "正在读取状态…");
    const revision = auth.capture();
    try {
      const statuses = await api(`/calendar-status${query({ kind, start: month + "-01", end: localDate(last) })}`);
      if (panel.isConnected && panel.dataset.month === month && auth.isCurrent(revision)) draw(statuses, "");
    } catch {
      if (panel.isConnected && panel.dataset.month === month && auth.isCurrent(revision)) draw({}, "状态读取失败，仍可选择日期");
    }
  }
  async function openDayCalendar(button) {
    const panel = el("dayStatusCalendar");
    if (panel.matches(":popover-open")) { panel.hidePopover(); return; }
    const { left, bottom } = button.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(left, window.innerWidth - 358))}px`;
    panel.style.top = `${Math.max(8, Math.min(bottom + 4, window.innerHeight - 440))}px`;
    panel.dataset.kind = button.dataset.kind;
    panel.ontoggle = () => button.setAttribute("aria-expanded", String(panel.matches(":popover-open")));
    panel.showPopover();
    await showDayCalendar(panel, panel.dataset.kind, state.date.slice(0, 7));
  }

  async function showSchedules() {
    const channels = await api("/channels/overview");
    if (!channels.some(channel => channel.channel_id === state.scheduleChannelId)) state.scheduleChannelId = channels[0]?.channel_id || "";
    const date = state.date;
    const fullMode = state.scheduleViewMode === "full";
    const allDayMode = state.scheduleViewMode === "all-day";
    const schedules = !fullMode && (allDayMode || state.scheduleChannelId) ? await api(`/schedules/overview${query({ channel_id: allDayMode ? null : state.scheduleChannelId, date_from: date, date_to: date })}`) : [];
    const full = fullMode && state.scheduleChannelId ? await api(`/schedules/channel-view${query({ channel_id: state.scheduleChannelId, query: state.scheduleFullSearch, sort_order: state.scheduleFullSortOrder, page: state.scheduleFullPage, page_size: state.scheduleFullPageSize })}`) : { page: 1, page_size: state.scheduleFullPageSize, total: 0, items: [] };
    Object.assign(state, { schedules, channels, scheduleFull: full });
    const selectedChannel = channels.find(channel => channel.channel_id === state.scheduleChannelId);
    const channelsById = new Map(channels.map(channel => [channel.channel_id, channel]));
    const listItems = fullMode ? full.items : schedules;
    const selectionHeader = "选择";
    const batchAction = `<label class="schedule-batch-select"><input type="checkbox" id="scheduleTaskSelectAll" aria-label="全选当前列表可生成工单的排期" title="仅全选当前列表，不包含其他页">全选本页</label><span id="scheduleSelectedCount" role="status" aria-live="polite">已选 0 条</span><button class="button button-secondary" data-action="create-selected-tasks" title="工单日期：${date}；仅处理当前列表选中排期" ${listItems.some(canCreateScheduleTask) ? "" : "disabled"}>${icon("list-checks")} 批量生成选中工单</button>${canRunV14() ? '<button type="button" class="button button-secondary" id="scheduleBatchCommunity" data-action="schedule-community-batch" disabled>批量调整社群</button>' : ""}`;
    const channelOptions = channels.map(channel => `<option value="${channel.channel_id}" ${channel.channel_id === state.scheduleChannelId ? "selected" : ""}>${esc(channel.display_name)}</option>`).join("");
    const viewSwitch = `<div class="schedule-view-switch" role="group" aria-label="排期视图"><button class="button ${!fullMode && !allDayMode ? "button-primary" : "button-secondary"}" data-action="schedule-view-mode" data-mode="day">按日查看</button><button class="button ${fullMode ? "button-primary" : "button-secondary"}" data-action="schedule-view-mode" data-mode="full">频道完整排期</button><button class="button ${allDayMode ? "button-primary" : "button-secondary"}" data-action="schedule-view-mode" data-mode="all-day">全部频道当日</button></div>`;
    const cleanupAction = !allDayMode && state.scheduleChannelId && (auth.can("channel.manage") || auth.current()?.platform_role === "super_admin") ? `<button class="button button-secondary" data-action="low-view-cleanup" data-id="${esc(state.scheduleChannelId)}">清理低播放剧目</button>` : "";
    const commonActions = `${cleanupAction}${batchAction}${allDayMode ? "" : `<button class="button button-secondary" data-action="sync-schedule-channel" ${state.scheduleChannelId ? "" : "disabled"}>${icon("refresh-cw")} 同步频道视频</button>`}<button class="button button-secondary" data-action="go-publish-slots">${icon("clock-3")} 频道档期表</button>${allDayMode ? "" : `<button class="button button-primary" data-action="add-schedule" ${state.scheduleChannelId ? "" : "disabled"}>${icon("plus")} 新建排期</button><button class="button button-secondary" data-action="schedule-planning" ${state.scheduleChannelId ? "" : "disabled"}>AI 排期</button>`}`;
    if (fullMode) {
      const rows = full.items.map(item => `<tr>${scheduleTaskCheckbox(item)}<td>${fmt(item.planned_beijing_time)}</td><td><span class="cell-main">${item.slot_type === "main" ? "主档" : "辅档"}</span><span class="cell-sub">档位 ${item.slot_number}</span></td><td>${scheduleDramaCell(item, channelsById.get(item.channel_id))}</td><td>${sourceVideoCell(item, "schedule")}</td><td>${scheduleVideoStatusTag(item, "is_uploaded")}</td><td>${scheduleVideoStatusTag(item, "is_published")}</td><td>${item.is_task_written ? '<span class="tag is-green">已生成</span>' : '<span class="tag">未生成</span>'}</td><td>${item.source_type === "feishu" ? "飞书" : item.source_type === "system" ? "系统" : "人工"}</td><td>${fmtUtc(item.source_synced_at)}</td><td>${tag(item.schedule_status)}</td><td>${item.task_id ? tag(item.task_status) : "—"}</td></tr>`);
      const pages = Math.max(1, Math.ceil(full.total / full.page_size));
      const pager = full.total > full.page_size ? `<div class="pagination"><button class="button button-secondary button-small" data-action="schedule-full-page" data-page="${full.page - 1}" ${full.page <= 1 ? "disabled" : ""}>${icon("chevron-left")} 上一页</button><span>第 ${full.page} / ${pages} 页 · ${full.total} 条</span><button class="button button-secondary button-small" data-action="schedule-full-page" data-page="${full.page + 1}" ${full.page >= pages ? "disabled" : ""}>下一页 ${icon("chevron-right")}</button></div>` : "";
      const tools = `<div class="toolbar schedule-toolbar">${viewSwitch}<div class="field"><label>频道</label><select class="select" id="scheduleChannelFilter" ${channels.length ? "" : "disabled"}>${channelOptions || `<option>暂无频道</option>`}</select></div><div class="field search-field"><label>搜索</label><input class="input" id="scheduleFullSearch" value="${esc(state.scheduleFullSearch)}" placeholder="剧名、剧库 ID 或 Video ID"></div><div class="field"><label>排序</label><select class="select" id="scheduleFullSortOrder"><option value="asc" ${state.scheduleFullSortOrder === "asc" ? "selected" : ""}>正序</option><option value="desc" ${state.scheduleFullSortOrder === "desc" ? "selected" : ""}>倒序</option></select></div><div class="field"><label>每页</label><select class="select" id="scheduleFullPageSize"><option value="50" ${state.scheduleFullPageSize === 50 ? "selected" : ""}>50 条</option><option value="100" ${state.scheduleFullPageSize === 100 ? "selected" : ""}>100 条</option><option value="150" ${state.scheduleFullPageSize === 150 ? "selected" : ""}>150 条</option></select></div><button class="button button-primary" data-action="apply-schedule-full-filters">${icon("search")} 查询</button><div class="toolbar-spacer"></div>${commonActions}</div>`;
      const body = rows.length ? `${table([selectionHeader, "北京时间", "主 / 辅档", "剧目", "Video ID / 链接", "已上传", "发布状态", "任务生成", "数据来源", "同步时间", "排期状态", "智矩任务"], rows, 1380, "channel-schedule-table")}${pager}` : empty("该频道暂无完整排期", "先从飞书只读同步现有排期，或在智矩中新建排期。");
      const updated = full.video_updated_at ? `${fmtUtc(full.video_updated_at)}（北京时间）` : "尚未成功同步";
      root.innerHTML = `<div class="page-stack">${section("频道完整排期", `${esc(selectedChannel?.display_name || "尚未选择频道")} · 共 ${full.total} 条 · 覆盖历史与未来<br>频道数据最新同步时间：${updated}`, body, tools)}</div>`;
      return;
    }
    const rows = window.ZhijuOperationsPageData.sortChannelRecords(schedules, channels).map(item => `<tr>${scheduleTaskCheckbox(item)}${allDayMode ? `<td><span class="cell-main">${esc(item.channel_name)}</span><span class="cell-sub mono">${esc(item.youtube_channel_id)}</span></td>` : ""}<td>${scheduleDramaCell(item, channelsById.get(item.channel_id))}</td><td>${sourceVideoCell(item, "schedule")}</td><td>${esc(item.slot_type === "main" ? "主档" : "辅档")} ${String(item.slot_local_time).slice(0, 5)}</td><td>${fmt(item.planned_beijing_time)}</td><td>${esc(item.playlist_name || "—")}</td><td>${communityCountCell(item, "schedules")}</td><td>${tag(item.schedule_status)}</td><td><div class="row-actions">${item.task_id ? tag(item.task_status) : `<button class="button button-quiet button-small" data-action="create-task" data-id="${item.schedule_id}">生成工单</button>`}</div></td></tr>`);
    const channelFilter = allDayMode ? "" : `<div class="field"><label>频道</label><select class="select" id="scheduleChannelFilter" ${channels.length ? "" : "disabled"}>${channelOptions || `<option>暂无频道</option>`}</select></div>`;
    const tools = `<div class="toolbar schedule-toolbar">${viewSwitch}${channelFilter}${operationalDatePicker("schedule", "排期日期", "scheduleDate")}<div class="toolbar-spacer"></div>${commonActions}</div>`;
    const headers = [selectionHeader, ...(allDayMode ? ["频道"] : []), "剧目", "Video ID / 链接", "档位", "北京时间", "播放列表", "社群", "排期状态", "工单"];
    const title = allDayMode ? "全部频道当日排期" : "频道排期";
    const subtitle = allDayMode ? `${date} · ${schedules.length} 条安排 · 时间统一展示北京时间 · 排序：频道自定义顺序 → 计划发布时间` : `${esc(selectedChannel?.display_name || "尚未选择频道")} · ${schedules.length} 条当日安排 · 时间统一展示北京时间`;
    const noData = allDayMode ? empty("当天所有频道都没有排期", "可切换到单频道当日视图创建排期。") : empty("该频道当天没有排期", "只能从最终合成已完成的剧目中创建排期。", "add-schedule", "新建排期");
    root.innerHTML = `<div class="page-stack">${section(title, subtitle, rows.length ? table(headers, rows, allDayMode ? 1220 : 1080, "channel-schedule-table") : noData, tools)}</div>`;
  }
  let scheduleTaskCreating = false;
  function selectedSchedulesForTask() {
    const checked = new Set([...document.querySelectorAll(".schedule-task-check:checked")].map(item => item.value));
    const items = state.scheduleViewMode === "full" ? state.scheduleFull?.items || [] : state.schedules || [];
    return items.filter(item => checked.has(item.schedule_id) && canCreateScheduleTask(item));
  }
  function openScheduleCommunityBatch() {
    const ids = selectedSchedulesForTask().map(item => item.schedule_id);
    if (!ids.length) return notify("请先勾选排期", true);
    openModal("批量调整社群", `<form class="form-grid" id="scheduleCommunityBatchForm">
      <input type="hidden" name="schedule_ids" value="${esc(JSON.stringify(ids))}">
      <div class="field field-wide"><label for="scheduleBatchCount">将选中的 ${ids.length} 条排期统一设为</label>
      <input class="input" id="scheduleBatchCount" type="number" name="community_count" min="0" max="20" step="1" placeholder="社群套数（0–20）" required></div>
      <div class="form-actions"><button type="button" class="button button-secondary" data-close-modal>取消</button><button type="submit" class="button button-primary">批量保存</button></div>
    </form>`);
  }
  async function createSelectedScheduleTasks(button) {
    if (scheduleTaskCreating) return;
    const selected = selectedSchedulesForTask();
    if (!selected.length) return notify("请先勾选尚未生成工单的排期", true);
    const revision = auth.capture(), taskDate = state.date;
    const initialLabel = button.innerHTML;
    let done = 0;
    const failures = [];
    scheduleTaskCreating = true;
    button.disabled = true;
    try {
      for (const item of selected) {
        if (!auth.isCurrent(revision)) return;
        button.textContent = `正在生成 ${done + failures.length + 1} / ${selected.length}`;
        try {
          const task = await api("/tasks", { method: "POST", expectedRevision: revision, body: JSON.stringify({ schedule_id: item.schedule_id, task_date: taskDate, idempotency_key: `task:${item.schedule_id}:${taskDate}` }) });
          if (!auth.isCurrent(revision)) return;
          item.task_id = task.id;
          done += 1;
        } catch (error) {
          if (!auth.isCurrent(revision) || error.status === 401 || error.name === "AbortError") return;
          failures.push(`${item.chinese_title}：${error.message}`);
        }
      }
      if (state.view === "schedules") await loadView("schedules");
      if (auth.isCurrent(revision)) {
        notify(`批量生成完成：成功 ${done} 条${failures.length ? `，失败 ${failures.length} 条` : ""}`, failures.length > 0);
        if (failures.length) openModal("批量生成结果", `<p>成功 ${done} 条，失败 ${failures.length} 条；成功项不会撤销，可重试失败项。</p><ul>${failures.map(message => `<li>${esc(message)}</li>`).join("")}</ul>`);
      }
    } finally {
      scheduleTaskCreating = false;
      button.disabled = false;
      button.innerHTML = initialLabel;
    }
  }
  function publishSlotItems(channel, slotType) {
    const slots = channel.slots.filter(item => item.slot_type === slotType);
    if (!slots.length) return `<span class="cell-sub">未设置</span>`;
    return `<div class="row-actions">${slots.map(slot => `<button class="button button-secondary button-small" data-action="edit-publish-slot" data-id="${slot.id}" data-channel-id="${channel.channel_id}">${slotType === "main" ? "主档" : "辅档"}${slot.slot_number} · ${String(slot.local_time).slice(0, 5)} · ${esc(label(slot.status))}</button>`).join("")}</div>`;
  }
  function dateTimeCell(date, timeValue) {
    return `<span class="cell-main mono">${esc(timeValue)}</span><span class="cell-sub">${esc(date)}</span>`;
  }
  function cadenceSlotStack(slots, render) {
    return `<div class="cadence-slot-stack">${slots.map((slot, index) => `<div class="cadence-slot-item${index ? " has-divider" : ""}">${render(slot)}</div>`).join("")}</div>`;
  }
  async function showPublishSlots() {
    const channels = await api(`/cadence-overview${query({ on_date: state.date })}`);
    state.publishSlots = channels;
    const rows = [];
    channels.forEach((channel, channelIndex) => {
      if (!channel.slots.length) {
        rows.push(`<tr><td class="serial-cell">${channelIndex + 1}</td><td><span class="cell-main">${esc(channel.display_name)}</span><span class="cell-sub">${esc(channel.youtube_channel_id)}</span></td><td><span class="cell-main">${esc(channel.country_name_zh || "未设置国家")}</span><span class="cell-sub">${esc(channel.default_language || "未设置语言")} · ${esc(channel.timezone)}</span></td><td>${[1, 2, 3, 4, 5].includes(channel.daily_publish_count) ? `${channel.daily_publish_count}更` : "未配置"}</td><td colspan="5"><span class="cell-sub">请先配置该频道每日几更</span></td></tr>`);
        return;
      }
      rows.push(`<tr><td class="serial-cell">${channelIndex + 1}</td><td><span class="cell-main">${esc(channel.display_name)}</span><span class="cell-sub">${esc(channel.youtube_channel_id)}</span></td><td><span class="cell-main">${esc(channel.country_name_zh || "未设置国家")}</span><span class="cell-sub">${esc(channel.default_language || "未设置语言")} · ${esc(channel.timezone)}</span></td><td>${channel.daily_publish_count}更</td><td>${cadenceSlotStack(channel.slots, slot => `<span class="tag ${slot.slot_type === "main" ? "is-green" : ""}">${slot.slot_type === "main" ? "主档" : "辅档"}</span><span class="cell-sub">档位 ${slot.slot_number}</span>`)}</td><td class="cadence-time-cell"><div class="cadence-time-box is-local">${cadenceSlotStack(channel.slots, slot => dateTimeCell(slot.local_video_date, slot.local_video_time))}</div></td><td class="cadence-time-cell"><div class="cadence-time-box is-beijing">${cadenceSlotStack(channel.slots, slot => dateTimeCell(slot.beijing_video_date, slot.beijing_video_time))}</div></td><td class="cadence-time-cell"><div class="cadence-time-box is-local">${cadenceSlotStack(channel.slots, slot => dateTimeCell(slot.local_engagement_date, slot.local_engagement_time))}</div></td><td class="cadence-time-cell"><div class="cadence-time-box is-beijing">${cadenceSlotStack(channel.slots, slot => dateTimeCell(slot.beijing_engagement_date, slot.beijing_engagement_time))}</div></td></tr>`);
    });
    const tools = `<div class="toolbar"><button class="button button-secondary" data-action="back-schedules">${icon("arrow-left")} 返回频道排期</button><div class="field"><label>展示日期</label><input class="input" type="date" id="cadenceDate" value="${state.date}"></div><button class="button button-primary" data-action="go-channel-cadence">${icon("sliders-horizontal")} 频道更新配置</button></div>`;
    root.innerHTML = `<div class="page-stack">${section("频道档期表", `${channels.length} 个频道 · 当地时间与北京时间按所选日期换算`, rows.length ? table(["序号", "频道", "国家 / 语言", "日更", "档位", "当地视频", "北京时间视频", "当地社群发布", "北京时间社群发布"], rows, 1320, "cadence-table-wrap") : empty("暂无频道", "请先录入频道，再配置每日更新时间。"), tools)}</div>`;
  }
  async function showChannelCadence() {
    const channels = await api("/channels/overview");
    state.channels = channels;
    const rows = channels.map((channel, index) => `<tr><td class="serial-cell">${index + 1}</td><td><span class="cell-main">${esc(channel.display_name)}</span><span class="cell-sub">${esc(channel.youtube_channel_id)}</span></td><td>${esc(channel.country_name_zh || "未设置")}</td><td><span class="cell-main">${esc(channel.default_language || "未设置")}</span></td><td class="mono">${esc(channel.timezone)}</td><td><select class="select cadence-count-select" id="cadence-count-${channel.channel_id}" aria-label="${esc(channel.display_name)}每日更新次数"><option value="">未配置</option>${[1,2,3,4,5].map(count => `<option value="${count}" ${channel.daily_publish_count === count ? "selected" : ""}>每日 ${count} 更</option>`).join("")}</select></td><td><button class="button button-primary button-small" data-action="save-channel-cadence" data-id="${channel.channel_id}">${icon("save")} 保存</button></td></tr>`);
    const tools = `<div class="row-actions"><button class="button button-secondary" data-action="go-publish-slots">${icon("clock-3")} 查看档期表</button></div>`;
    root.innerHTML = `<div class="page-stack">${section("频道更新配置", "国家、语言与时区读取频道资料，只配置每日更新次数", rows.length ? table(["序号", "频道", "国家 / 地区", "语言", "时区", "日更模板", ""], rows, 1050) : empty("暂无频道", "请先创建频道。"), tools)}</div>`;
  }
  function publishSlotForm(channel, slot = null) {
    return `<form class="form-grid" id="publishSlotForm"><input type="hidden" name="channel_id" value="${esc(channel.channel_id)}"><input type="hidden" name="publish_slot_id" value="${esc(slot?.id || "")}"><div class="field field-wide"><label>频道</label><input class="input" value="${esc(channel.display_name)}" disabled></div><div class="field"><label>档期类型</label><select class="select" name="slot_type" required><option value="main" ${slot?.slot_type === "main" ? "selected" : ""}>主档</option><option value="aux" ${slot?.slot_type === "aux" ? "selected" : ""}>辅档</option></select></div><div class="field"><label>同类档位编号</label><input class="input" type="number" name="slot_number" min="0" max="24" value="${slot?.slot_number ?? 1}" required></div><div class="field"><label>频道当地更新时间</label><input class="input" type="time" name="local_time" value="${slot ? String(slot.local_time).slice(0, 5) : "20:00"}" required></div><div class="field"><label>频道时区</label><input class="input mono" name="timezone" value="${esc(channel.timezone)}" readonly required></div><div class="field field-wide"><label>状态</label><select class="select" name="status"><option value="active" ${slot?.status !== "inactive" ? "selected" : ""}>启用</option><option value="inactive" ${slot?.status === "inactive" ? "selected" : ""}>停用</option></select></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存档期</button></div></form>`;
  }
  function communityCountCell(item, kind) {
    const id = kind === "schedules" ? item.schedule_id : item.task_id;
    return `<span>${item.community_count} 套</span><button class="button button-quiet button-small" data-action="edit-community-count" data-kind="${kind}" data-id="${esc(id)}" data-count="${item.community_count}" data-work="${esc(item.work_order_id || (item.task_status === "completed" ? item.task_id : "") || "")}">调整社群</button>`;
  }
  function openCommunityForm(button) {
    openModal("调整社群生产数量", `<form class="form-grid" id="communityRequirementForm"><input type="hidden" name="entity_kind" value="${esc(button.dataset.kind)}"><input type="hidden" name="entity_id" value="${esc(button.dataset.id)}"><input type="hidden" name="has_work" value="${button.dataset.work ? "1" : ""}"><div class="field field-wide"><label>社群套数（每套包含文案、中文对照和 1:1 图片提示词）</label><input class="input" type="number" name="community_count" min="0" max="20" value="${Number(button.dataset.count)}" required><p>V14 默认单更每条 2 套、双更每条 1 套。生产前可设 0–20 套；已完成的零社群工单可补产，不重做搜索、标题、封面和说明。已有社群或已审核运营包不会被覆盖。</p></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存并补产缺失社群</button></div></form>`);
  }
  function scheduleDramaOptions(kind) {
    const dramas = state.dramas.filter(drama => drama.drama_kind === kind);
    return `<option value="">${dramas.length ? "选择剧目" : "当前剧种暂无最终合成已完成的剧目"}</option>${dramas.map(drama => `<option value="${esc(drama.id)}">${esc(drama.chinese_title)}</option>`).join("")}`;
  }
  async function openScheduleForm() {
    const channel = state.channels.find(item => item.channel_id === state.scheduleChannelId);
    if (!channel) return notify("请先选择频道", true);
    const revision = auth.capture();
    const [dramas, config] = await Promise.all([api("/schedules/eligible-dramas", {expectedRevision:revision}), api("/schedule-planning/defaults", {expectedRevision:revision})]);
    if (!auth.isCurrent(revision)) return;
    state.dramas = dramas;
    const kind = config?.drama_kind || "ai_live_action";
    if (!state.dramas.length) return notify("当前没有最终合成已完成的可排期剧目", true);
    openModal("新建频道排期", `<form class="form-grid" id="scheduleForm"><input type="hidden" name="channel_id" value="${channel.channel_id}"><div class="field"><label>频道</label><input class="input" value="${esc(channel.display_name)}" disabled></div><div class="field"><label for="scheduleDramaKind">本次排期剧种</label><select class="select" id="scheduleDramaKind" name="drama_kind" required>${dramaKindOptions(kind)}</select></div><div class="field"><label for="scheduleDramaId">剧目（最终合成已完成）</label><select class="select" id="scheduleDramaId" name="drama_id" required>${scheduleDramaOptions(kind)}</select></div><div class="field"><label>发布日期</label><input class="input" type="date" name="publish_date" value="${state.date}" required></div><div class="field"><label>发布档位</label><select class="select" name="publish_slot_id" id="scheduleSlot" required disabled><option value="">正在读取档位</option></select></div><div class="field"><label>播放列表</label><select class="select" name="playlist_id" id="schedulePlaylist" disabled><option value="">不指定</option></select></div><div class="field"><label>社群数量</label><input class="input" type="number" name="community_count" value="0" min="0" max="20"></div><div class="field"><label>优先级</label><input class="input" type="number" name="priority" value="100" min="0"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存排期</button></div></form>`);
    await loadChannelScheduling(channel.channel_id);
  }
  let schedulePlanTemplates = [];
  const scheduleTopicLabels = {primary: "主题材", secondary: "辅题材"};
  function scheduleTopicSlots(slots) {
    const ordered = [...slots].sort((a, b) =>
      Number(b.slot_type === "main") - Number(a.slot_type === "main") || a.slot_number - b.slot_number);
    let auxNumber = 0;
    return ordered.map(slot => ({...slot, label: slot.slot_type === "main" ? "主档" : `辅档 ${++auxNumber}`}));
  }
  function scheduleTopicFields(count, previous = {}) {
    const slots = schedulePlanTemplates.find(template => template.daily_publish_count === count)?.slots || [];
    if (slots.length !== count) return '<p class="field-help field-wide">此更新次数的档期模板尚未配齐，请先在频道档期表中配置。</p>';
    return scheduleTopicSlots(slots).map(slot => `<div class="field"><label for="schedule-topic-${esc(slot.id)}">${slot.label} · 当地 ${esc(slot.local_video_time.slice(0, 5))}</label><select class="select" id="schedule-topic-${esc(slot.id)}" name="slot_topic_${esc(slot.id)}" data-topic-slot="${slot.label}" required><option value="">选择题材</option>${Object.entries(scheduleTopicLabels).map(([value, label]) => `<option value="${value}" ${previous[slot.label] === value ? "selected" : ""}>${label}</option>`).join("")}</select></div>`).join("");
  }

  async function openSchedulePlanning(channelId = state.scheduleChannelId, planId = null) {
    const revision=auth.capture();
    if(!state.channels.some(c=>c.channel_id===channelId)) {
      const channels=await api('/channels/overview',{expectedRevision:revision});
      if(!auth.isCurrent(revision)) return;
      state.channels=channels;
    }
    const channel=state.channels.find(c=>c.channel_id===channelId);
    if(!channel) return notify("请先选择频道",true);
    const [plans, templates, config] = await Promise.all([
      api(`/channels/${channelId}/schedule-plans`, {expectedRevision:revision}),
      api("/cadence-templates", {expectedRevision:revision}),
      api("/schedule-planning/defaults", {expectedRevision:revision}),
    ]);
    if (!auth.isCurrent(revision)) return;
    const selected = planId ? await api(`/schedule-plans/${planId}`, {expectedRevision:revision}) : null;
    if (!auth.isCurrent(revision)) return;
    schedulePlanTemplates = templates;
    const kind = selected?.input_snapshot.drama_kind || config?.drama_kind || "ai_live_action";
    const dailyCount = templates.some(template => template.daily_publish_count === channel.daily_publish_count)
      ? channel.daily_publish_count : 2;
    const countOptions = templates.map(template => `<option value="${template.daily_publish_count}" ${template.daily_publish_count === dailyCount ? "selected" : ""}>${template.daily_publish_count} 更</option>`).join("");
    const end = new Date(`${state.date}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 13);
    const labels = {queued:"排队中",running:"规划中",ready:"待确认",applied:"已保存",failed:"失败",cancelled:"已取消"};
    const history = plans.map(p => `<div class="detail-block"><strong>${esc(p.input_snapshot.start_date)} ～ ${esc(p.input_snapshot.end_date)} · ${p.input_snapshot.date_basis === "beijing" ? "北京时间" : "频道当地日期"}</strong> · ${esc(labels[p.status] || p.status)}${p.input_snapshot.drama_kind ? ` · ${esc(dramaKindLabels[p.input_snapshot.drama_kind])}` : ""} <button class="button button-secondary button-small" data-action="schedule-plan-view" data-channel-id="${channelId}" data-id="${p.id}">查看进度 / 预览</button></div>`).join("");
    let preview = "";
    if (selected) {
      const guidance = selected.input_snapshot.guidance;
      const heartbeat = selected.heartbeat_at ? new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(selected.heartbeat_at) ? selected.heartbeat_at : `${selected.heartbeat_at}Z`).getTime() : 0;
      const connectionDelayed = selected.status === "running" && heartbeat && Date.now() - heartbeat > 150000;
      const rows = selected.result?.rows || [];
      const slotTopics = selected.input_snapshot.slot_topics;
      const slots = slotTopics ? scheduleTopicSlots(selected.input_snapshot.slots) : [];
      const slotLabels = Object.fromEntries(slots.map(slot => [slot.id, `${slot.label} · ${scheduleTopicLabels[slotTopics[slot.id]]}`]));
      const topicSummary = slots.length ? `<p>本次题材 · ${esc(Object.values(slotLabels).join(" / "))}</p>` : "";
      const analysisTopics = selected.input_snapshot.analysis_topics;
      let reportTopics = analysisTopics ? Object.entries(scheduleTopicLabels).map(([kind, label]) =>
        `<p>${esc(label)}报告建议 · ${esc(analysisTopics[kind].join(" / ") || "报告未给出方向")}</p>`).join("") : "";
      const selectionEvidence = selected.input_snapshot.selection_evidence;
      const continuityReview = selected.result?.planning_review;
      if (selectionEvidence) {
        const windows = Object.entries(selectionEvidence.analytics || {}).map(([name, value]) =>
          `${name}：${value.window?.start || "—"}～${value.window?.end || "—"} / ${value.status === "available" ? `${value.rows.length} 条逐视频记录` : "未取得，非0"}`);
        reportTopics += `<p>本次表现读取 · ${esc(selectionEvidence.collected_at)}<br>${windows.map(esc).join("<br>")}</p>`;
      }
      if (continuityReview) {
        reportTopics += `<section class="detail-block"><h4>细分承接与全候选对比</h4>${Object.entries(continuityReview.viewer_promises || {}).filter(([, value]) => value).map(([kind, value]) => `<p>${esc(scheduleTopicLabels[kind] || kind)} · ${esc(value)}</p>`).join("")}<p>已比较 ${esc(continuityReview.compared_candidates)} / ${esc(continuityReview.total_candidates)} 部候选</p><p>${esc(continuityReview.evidence_review)}</p><p>上次排期反馈 · ${esc(continuityReview.feedback_review)}</p><p>包装核对边界 · ${esc(continuityReview.packaging_review)}</p>${(continuityReview.missing_evidence || []).map(value => `<p>缺失证据 · ${esc(value)}</p>`).join("")}</section>`;
        if (continuityReview.next_actions?.length) {
          reportTopics += `<section class="detail-block"><h4>下一轮验证</h4>${continuityReview.next_actions.map(value => `<p>${esc(value)}</p>`).join("")}</section>`;
        }
      }
      const topicProtocol = slotTopics ? `data-slot-topics="true" data-reference-plan="${Boolean(selected.input_snapshot.batch)}" data-sequence-plan="${selected.input_snapshot.selection_method === "audience-sequence-v2"}"` : "";
      const playlists = Object.fromEntries((selected.input_snapshot.playlists || []).map(item => [item.id, item]));
      const candidateTitles = Object.fromEntries(selected.input_snapshot.candidates.map(item => [item.id, item.chinese_title || item.id]));
      const manualPreview = selected.status === "ready" && rows.length ? `<details class="detail-block"><summary>人工指定剧目</summary>
        <p>逐档选择剧目并保存待确认预览。AI 题材仅供参考。</p>
        <form id="scheduleManualPreviewForm" class="form-grid" data-plan-id="${esc(selected.id)}" data-channel-id="${esc(channelId)}">
          ${rows.map((row, index) => `<div class="field"><label for="manualDrama${index}">${esc(row.publish_date)} · ${esc(slotLabels[row.publish_slot_id]?.split(" · ")[0] || row.slot_type || "档位")}</label>
            <select id="manualDrama${index}" class="select" name="manualDrama${index}" data-preview-slot="${esc(row.publish_slot_id)}" data-date="${esc(row.publish_date)}">
              ${row.drama_id ? "" : '<option value="">保留缺口</option>'}
              ${selected.input_snapshot.candidates.map(drama => `<option value="${esc(drama.id)}" ${drama.id === row.drama_id ? "selected" : ""}>${esc(drama.chinese_title)}</option>`).join("")}
            </select></div>`).join("")}
          <div class="form-actions"><button class="button button-secondary" type="submit">保存待确认预览</button></div>
        </form></details>` : "";
      const choiceDetails = row => {
        if (row.selection_source === "manual") {
          const ai = scheduleTopicLabels[row.actual_theme] || (row.actual_theme === "neither" ? "其他题材" : "");
          const playlist = playlists[row.playlist_id];
          return `<p>人工指定${ai ? `<br>AI 题材参考 · ${esc(ai)}${row.actual_direction ? ` · ${esc(row.actual_direction)}` : ""}` : ""}${playlist ? `<br>播放列表 · ${esc(playlist.name)}` : ""}</p>`;
        }
        if (!row.target_theme) return "";
        const target = [scheduleTopicLabels[row.target_theme], row.target_direction].filter(Boolean).join(" · ");
        const actual = row.actual_direction ? [scheduleTopicLabels[row.actual_theme] || "其他题材", row.actual_direction].join(" · ") : "未入选";
        const playlist = playlists[row.playlist_id];
        const sequence = row.media_verification === "unverified" ? `<p>承接前档 · ${esc(candidateTitles[row.predecessor_drama_id] || "本次首档")}<br>相近替代 · ${esc(candidateTitles[row.alternative_drama_id] || "无其他有效强匹配候选")}<br>取舍 · ${esc(row.comparison_reason)}<br>拟包装承诺 · ${esc(row.packaging_promise)}<br>开场待查 · ${esc(row.opening_check)}<br>封面、开场、语种音频与正片 · 未核验</p>` : "";
        return `<p>目标 · ${esc(target)}<br>实际 · ${esc(actual)}${row.fallback_reason ? `<br>补位 · ${esc(row.fallback_reason)}` : ""}${playlist ? `<br>播放列表 · ${esc(playlist.name)} <span class="mono">${esc(playlist.youtube_playlist_id)}</span>` : ""}</p>${sequence}`;
      };
      preview = `<section class="detail-block"><h3>本次规划 · ${esc(connectionDelayed ? "连接待确认" : labels[selected.status] || selected.status)}</h3>${selected.input_snapshot.drama_kind ? `<p>本次剧种 · ${esc(dramaKindLabels[selected.input_snapshot.drama_kind])}</p>` : ""}<p>资料：${guidance.mode === "periodic" ? "已生效正式分析" : "冷启动定位（未经数据验证）"} · 已按完整频道历史去重 · ${selected.input_snapshot.candidates.length} 部可用候选</p>${topicSummary}${reportTopics}${scheduleTaskProgress(selected)}<p>${esc(selected.error || (connectionDelayed ? "超过150秒未收到心跳，暂时无法确认执行状态；请先检查本机进程，确认停止后再恢复。" : selected.status === "running" ? "正在阅读剧情并编排，点击刷新可查看进度。" : ""))}</p>${rows.length ? table(["当地日期 / 档位","北京时间","剧目 / 时长","剧情依据与编排理由"], rows.map(r => `<tr><td>${esc(r.planned_local_time?.slice(0, 10) || (selected.input_snapshot.date_basis === "beijing" ? "—" : r.publish_date))}<br>${esc(slotLabels[r.publish_slot_id] || (r.slot_type === "main" ? "主档" : r.slot_type === "aux" ? "辅档" : "待补档位"))}</td><td>${esc(r.planned_beijing_time?.replace("T"," ") || (selected.input_snapshot.date_basis === "beijing" ? r.publish_date : "—"))}</td><td>${esc(r.chinese_title || "缺少合格剧目")}<br>${r.duration_seconds ? Math.round(r.duration_seconds/60)+" 分钟" : "时长未验证"}</td><td>${esc(r.reason)}<br>${esc(r.plot_evidence || "")}<br>${esc(r.pairing_reason || "")}${r.theme_basis ? `<p>分析依据 · ${esc(r.theme_basis)}</p>` : ""}${choiceDetails(r)}${(r.warnings || []).map(w => `<p>${esc(w)}</p>`).join("")}</td></tr>`), 900) : ""}${manualPreview}<div class="form-actions"><button class="button button-secondary" data-action="schedule-plan-view" data-channel-id="${channelId}" data-id="${selected.id}">刷新进度</button>${selected.status === "ready" ? `<button class="button button-primary" data-action="schedule-plan-apply" data-channel-id="${channelId}" data-id="${selected.id}">确认并保存排期</button>` : ""}${selected.status === "queued" ? `<button class="button button-secondary" data-action="schedule-plan-wake" data-channel-id="${channelId}" data-id="${selected.id}" ${topicProtocol}>唤起执行器</button>` : ""}${["failed","cancelled","running"].includes(selected.status) ? `<button class="button button-secondary" data-action="schedule-plan-resume" data-channel-id="${channelId}" data-id="${selected.id}" ${topicProtocol}>确认停止后恢复</button>` : ""}${["queued","running","ready","failed"].includes(selected.status) ? `<button class="button button-secondary" data-action="schedule-plan-cancel" data-channel-id="${channelId}" data-id="${selected.id}">取消本次规划</button>` : ""}</div></section>`;
    }
    openModal(`AI 排期 · ${channel.display_name}`, `<p>依据本频道冷启动定位或已生效分析，阅读真实剧情选剧。仅填空档位，保留已有排期；生成预览后确认保存。</p><form class="form-grid" id="schedulePlanForm" data-channel-id="${channelId}"><div class="field"><label>本次排期剧种</label><select class="select" name="drama_kind" required>${dramaKindOptions(kind)}</select><span class="field-help">本次选择不改变设置中的默认剧种。</span></div><div class="field"><label>开始日期（北京时间）</label><input class="input" name="start_date" type="date" value="${state.date}" required></div><div class="field"><label>结束日期（北京时间，最多31天）</label><input class="input" name="end_date" type="date" value="${end.toISOString().slice(0,10)}" required></div><div class="field"><label for="schedulePlanDailyCount">每日更新数量</label><select class="select" id="schedulePlanDailyCount" name="daily_count" required>${countOptions}</select></div><p class="field-help field-wide">逐档选择频道的主题材或辅题材。AI 按已生效频道资料选剧，预览会说明入选理由、补位或缺口。</p><div id="schedulePlanTopics" class="form-grid field-wide">${scheduleTopicFields(dailyCount)}</div><div class="form-actions"><button class="button button-primary" type="submit">生成排期预览</button></div></form>${preview}<h3>最近规划</h3>${history || "暂无规划"}`);
  }

  async function loadChannelScheduling(channelId) {
    const [slots, playlists, config] = await Promise.all([api(`/channels/${channelId}/publish-slots`), api(`/channels/${channelId}/playlists`), api(`/schedule-planning/defaults${query({channel_id:channelId})}`)]);
    const slot = el("scheduleSlot"), playlist = el("schedulePlaylist");
    slot.disabled = false; slot.innerHTML = `<option value="">选择档位</option>${slots.filter(x => x.status === "active").map(x => `<option value="${x.id}">${x.slot_type === "main" ? "主档" : "辅档"} ${String(x.local_time).slice(0, 5)} · ${esc(x.timezone)}</option>`).join("")}`;
    const launchId = config?.launch_playlist_id;
    const options = playlists.filter(item => item.status === "active" && (!launchId || item.id === launchId));
    playlist.disabled = false;
    playlist.required = Boolean(launchId);
    playlist.innerHTML = (launchId ? (options.length ? "" : '<option value="">起号播放列表不可用</option>') : '<option value="">不指定</option>')
      + options.map(item => `<option value="${esc(item.id)}">${esc(item.local_name)}</option>`).join("");
  }

  async function showTasks() {
    const [items, channels] = await Promise.all([
      api(`/tasks/overview${query({ task_date: state.date })}`), api("/channels/overview"),
    ]);
    state.channels = channels;
    const tasks = window.ZhijuOperationsPageData.sortChannelRecords(items, channels);
    state.tasks = tasks;
    const rows = tasks.map(item => `<tr><td><input type="checkbox" class="task-check" value="${item.task_id}" ${item.task_status !== "pending_dispatch" ? "disabled" : ""}></td><td><span class="cell-main">${esc(item.chinese_title)}</span><span class="cell-sub">${esc(item.drama_code)}${sourceLanguageBadge(item.source_language)}</span></td><td>${esc(item.channel_name)}</td><td>${fmt(item.planned_beijing_time)}</td><td>${communityCountCell(item, "tasks")}</td><td>${tag(item.task_status)}</td><td>${item.work_order_id ? progress(item.progress_percent) : "—"}</td><td><div class="row-actions">${item.task_status === "pending_dispatch" ? `<button class="button button-primary button-small" data-action="dispatch-task" data-id="${item.task_id}">下发</button>` : item.work_order_id ? `<button class="button button-secondary button-small" data-action="work-detail" data-id="${item.work_order_id}">工单</button>` : ""}</div></td></tr>`);
    const tools = `<div class="toolbar"><div class="field"><label>任务日期</label><input class="input" type="date" id="taskDate" value="${state.date}"></div><button class="button button-secondary" data-action="dispatch-selected">下发选中</button><button class="button button-primary" data-action="dispatch-all">${icon("send")} 一键下发待下发</button></div>`;
    root.innerHTML = `<div class="page-stack">${section("数据库任务列表", `${tasks.length} 条任务 · 默认只下发状态为“待下发”的任务`, rows.length ? table(["", "剧目", "频道", "计划发布", "社群", "状态", "生产进度", ""], rows, 980) : empty("当天没有任务", "请先在排期页面为当天排期生成任务。", "go-schedules", "进入排期"), tools)}</div>`;
  }
  let taskStartingV14 = false;
  function workflowLabel(version) {
    return version ? `${version.label} · 修订 ${version.revision}` : "旧版运行（未登记 Skills 版本）";
  }
  function workflowError(run) {
    const message = String(run.error || "");
    return run.workflow_version
      ? message.replace(/^V14 (?=验收失败:|结构或输入不完整:)/, () => `${workflowLabel(run.workflow_version)} `)
      : message;
  }
  async function workflowPicker() {
    const registry = await api('/workflow-versions');
    state.workflowRegistry = registry;
    const versions = registry.versions.filter(v => v.status === 'published');
    if (!versions.some(v => v.id === state.workflowVersionId)) state.workflowVersionId = registry.default_id;
    return `<div class="field"><label>本次生产流程版本（完整 Skills）</label><select class="select" data-workflow-selector>${versions.map(v => `<option value="${esc(v.id)}" ${state.workflowVersionId === v.id ? 'selected' : ''}>${esc(workflowLabel(v))}${v.id === registry.default_id ? '（默认）' : ''}</option>`).join('')}</select></div>`;
  }
  function productionVersionBody() {
    return JSON.stringify({workflow_version_id: state.workflowVersionId || 'builtin-v14'});
  }
  async function localV14Request(path, config) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`http://127.0.0.1:19733${path}`, {method: "POST",
        headers: {"Content-Type": "application/json"}, body: JSON.stringify(config),
        credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal});
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "本机 V14 启动失败");
      return result;
    } catch (error) {
      if (error.name === "TypeError" || error.name === "AbortError") {
        throw new Error("无法连接本机 V14 唤起组件：请确认已安装，并允许浏览器访问本地网络");
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  async function prepareV14Executor(expectedRevision, requireSlotTopics = false, requireReferencePlan = false, requireSequencePlan = false) {
    const session = await api("/v14/executor-session", {method: "POST", expectedRevision});
    if (!auth.isCurrent(expectedRevision)) throw new DOMException("账号已切换", "AbortError");
    const config = {...session, base_url: window.location.origin};
    const ready = await localV14Request("/prepare", config);
    if (!ready.ready || ready.host_id !== config.host_id || ready.tenant_id !== config.tenant_id) {
      throw new Error("本机 V14 唤起组件与当前公司或执行主机不匹配，请检查安装");
    }
    if (requireSequencePlan && Number(ready.executor_protocol || 0) < 16) {
      throw new Error("频道排期v2需要包含序列编排的本机执行器（协议16）");
    }
    if (requireReferencePlan && Number(ready.executor_protocol || 0) < 10) {
      throw new Error("请先更新本机执行器至支持排期修订 3 的版本");
    }
    if (requireSlotTopics && Number(ready.executor_protocol || 0) < 9) {
      throw new Error("请先更新本机执行器至支持按档位选题材的版本");
    }
    if (Number(ready.executor_protocol || 0)<5) throw new Error("本机执行器需要更新：请安装支持全局 10 个执行名额的版本后重新唤起");
    if (!auth.isCurrent(expectedRevision)) throw new DOMException("账号已切换", "AbortError");
    return {...config, executor_protocol: ready.executor_protocol};
  }
  async function wakeV14Executor(config, expectedRevision) {
    if (!auth.isCurrent(expectedRevision)) throw new DOMException("账号已切换", "AbortError");
    try {
      await localV14Request("/start", config);
    } catch (error) {
      throw new Error(`V14 已排队，但本机唤起失败：${error.message}。可在工单详情点击“重试唤起执行器”`);
    }
  }
  async function dispatchMany(ids) {
    if (taskStartingV14) return;
    if (!ids.length) return notify("没有待生产的工单", true);
    const expectedRevision = auth.capture();
    const versionBody = productionVersionBody();
    const startDate = state.date;
    let done = 0;
    let failed = 0;
    taskStartingV14 = true;
    try {
      const config = await prepareV14Executor(expectedRevision);
      for (const id of new Set(ids)) {
        if (!auth.isCurrent(expectedRevision)) return;
        if (state.date !== startDate) break;
        try {
          await api(`/tasks/${id}/start-v14`, { method: "POST", body: versionBody, expectedRevision });
          if (!auth.isCurrent(expectedRevision)) return;
          done += 1;
        } catch (error) {
          if (!auth.isCurrent(expectedRevision) || error.status === 401 || error.name === "AbortError") return;
          failed += 1;
          notify(error.message, true);
        }
      }
      if (done) await wakeV14Executor(config, expectedRevision);
      notify(`运营包已排队 ${done} 条工单${failed ? `，失败 ${failed} 条` : ""}${done ? "；已唤起本机执行器，处理完队列后自动退出" : ""}`, !!failed);
      if (state.date === startDate) await loadView("workorders");
    } finally {
      taskStartingV14 = false;
    }
  }

  async function localExecutorHealth() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch("http://127.0.0.1:19733/health", {method: "GET",
        credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal});
      return response.ok ? await response.json() : null;
    } catch (_) { return null; }
    finally { clearTimeout(timer); }
  }
  function interruptedWorkorders() {
    return [...new Map(state.tasks.filter(item => item.execution_status === "interrupted" &&
      item.execution_run_id && item.work_order_id).map(item => [item.execution_run_id, item])).values()];
  }
  async function resumeMany(ids, startDate) {
    if (taskStartingV14) return;
    if (state.date !== startDate) throw new Error("工单日期已切换，请重新选择一键恢复");
    const selected = new Set(ids);
    const items = interruptedWorkorders().filter(item => selected.has(item.execution_run_id));
    if (!items.length) return notify("当前日期没有可恢复的中断工单", true);
    const expectedRevision = auth.capture();
    let done = 0, failed = 0, wakeError = "";
    taskStartingV14 = true;
    try {
      const config = await prepareV14Executor(expectedRevision);
      for (const item of items) {
        if (!auth.isCurrent(expectedRevision)) return;
        if (state.date !== startDate) break;
        try {
          await api(`/v14/runs/${item.execution_run_id}/resume`, {method: "POST",
            body: JSON.stringify({stopped_confirmed: true, retry_content: false}), expectedRevision});
          if (!auth.isCurrent(expectedRevision)) return;
          done += 1;
        } catch (error) {
          if (!auth.isCurrent(expectedRevision) || error.status === 401 || error.name === "AbortError") return;
          failed += 1;
          notify(`${item.chinese_title || "工单"}：${error.message}`, true);
        }
      }
      if (done) {
        try { await wakeV14Executor(config, expectedRevision); }
        catch (error) { wakeError = error.message; }
      }
      if (!auth.isCurrent(expectedRevision)) return;
      notify(`已恢复排队 ${done} 条工单${failed ? `，失败 ${failed} 条` : ""}${wakeError ? `；${wakeError}` : done ? "；已唤起本机执行器" : ""}`, !!failed || !!wakeError);
      closeModal();
      if (state.view === "workorders" && state.date === startDate) await loadView("workorders");
    } finally {
      taskStartingV14 = false;
    }
  }
  function localExecutorError(health, hostId, status) {
    return ["queued", "running", "heartbeat_delayed"].includes(status) && health?.tenant_id === auth.current()?.tenant_id &&
      health.host_id === hostId && health.running === false && health.last_error ? health.last_error : "";
  }
  function workorderState(item, launcherError = "") {
    if (launcherError) return '<span class="tag is-red">本机执行器已退出</span>';

    if (item.execution_status === "heartbeat_delayed") return tag("heartbeat_delayed");
    if (item.execution_status === "interrupted") return '<span class="tag is-red">已中断</span>';
    if (["queued", "running", "cancelled", "needs_user_review"].includes(item.execution_status)) return tag(item.execution_status);
    return tag(item.work_order_status || item.task_status);
  }
  function workorderWarning(item, launcherError = "") {
    const error = launcherError || (["interrupted", "needs_user_review"].includes(item.execution_status) ? item.execution_error : "");
    return error ? `<button class="video-warning is-red" data-action="workorder-error" data-id="${esc(item.task_id)}" aria-label="查看工单错误" title="查看完整错误">${icon("circle-alert")}</button>` : "";
  }
  function workorderActions(item, launcherError = "") {
    if (item.task_status === "pending_dispatch") return `<button class="button button-primary button-small" data-action="dispatch-task" data-id="${esc(item.task_id)}">${icon("play")} 开始生产</button>`;
    if (!item.work_order_id) return "";
    if (launcherError && canRunV14()) return `<button class="button button-primary button-small" data-action="v14-wake" data-id="${esc(item.work_order_id)}">重试唤起执行器</button><button class="button button-secondary button-small" data-action="work-detail" data-id="${esc(item.work_order_id)}">详情</button>`;
    const interrupted = item.execution_status === "interrupted";
    const retryContent = item.execution_status === "needs_user_review";
    const resume = (interrupted || retryContent) && item.execution_run_id && canRunV14() ? `<button class="button button-primary button-small" data-action="v14-resume" data-id="${esc(item.execution_run_id)}" data-work-id="${esc(item.work_order_id)}"${retryContent ? ' data-retry-content="true"' : ''}>恢复生产</button>` : "";
    const label = interrupted || retryContent ? "详情" : item.work_order_status === "completed" || item.execution_status === "text_ready" ? "查看结果" : "查看进度";
    return `${resume}<button class="button button-secondary button-small" data-action="work-detail" data-id="${esc(item.work_order_id)}">${label}</button>`;
  }

  async function showWorkorders() {
    const actor = auth.current(), date = state.date;
    const versionPicker = canRunV14() ? await workflowPicker() : '';
    const [items, channels] = await Promise.all([
      api(`/tasks/overview${query({ task_date: state.date })}`), api("/channels/overview"),
    ]);
    state.channels = channels;
    const tasks = window.ZhijuOperationsPageData.sortChannelRecords(items, channels);
    const launcherHealth = canRunV14() && tasks.some(item => ["queued", "running", "heartbeat_delayed"].includes(item.execution_status)) ? await localExecutorHealth() : null;
    if (actor !== auth.current() || state.view !== "workorders" || date !== state.date) return;
    state.tasks = tasks;
    const wakeable = tasks.filter(item => ["queued", "running", "heartbeat_delayed"].includes(item.execution_status));
    const executorRunning = launcherHealth?.tenant_id === actor?.tenant_id && launcherHealth.running === true &&
      wakeable.some(item => item.execution_host_id === launcherHealth.host_id);
    const wakeButton = canRunV14() ? `<button class="button button-secondary" data-action="v14-wake-all" ${!wakeable.length || executorRunning ? "disabled" : ""}>${icon("play")} ${executorRunning ? "执行器运行中" : "一键唤醒"}</button>` : "";
    const rows = tasks.map((item, index) => { const launcherError = localExecutorError(launcherHealth, item.execution_host_id, item.execution_status); return `<tr><td class="serial-cell">${index + 1}</td><td><input type="checkbox" class="task-check" value="${item.task_id}" ${item.task_status !== "pending_dispatch" ? "disabled" : ""}></td><td><span class="cell-main">${esc(item.chinese_title)}</span><span class="cell-sub mono">${esc(item.drama_code)}${sourceLanguageBadge(item.source_language)}</span></td><td>${sourceVideoCell(item, "task")}</td><td><span class="cell-main">${esc(item.channel_name)}</span><span class="cell-sub mono">${esc(item.batch_number || "未分批")}</span></td><td>${fmt(item.planned_beijing_time || item.target_publish_date)}</td><td>${communityCountCell(item, "tasks")}</td><td>${workorderState(item, launcherError)}${["running", "heartbeat_delayed"].includes(item.execution_status) && item.execution_heartbeat_at ? `<span class="cell-sub" title="超过 150 秒未收到心跳只表示连接待确认，不代表任务已停止；请先查看详情">最近心跳：${fmt(item.execution_heartbeat_at)}</span>` : ""}${workorderWarning(item, launcherError)}</td><td>${item.work_order_id ? `${nodesStrip(item.nodes)}${progress(item.progress_percent)}` : `<span class="cell-sub">等待开始生产</span>`}</td><td><div class="row-actions">${workorderActions(item, launcherError)}</div></td></tr>`; });
    const tools = `<div class="toolbar">${operationalDatePicker("workorder", "工单日期", "workDate")}<button class="button button-secondary" data-action="sync-feishu-workorders">${icon("refresh-cw")} 一键同步飞书</button><button class="button button-secondary" data-action="dispatch-selected">开始生产选中</button><button class="button button-primary" data-action="dispatch-all">${icon("play")} 一键开始待生产</button>${canRunV14() ? `<button class="button button-secondary" data-action="v14-resume-all" ${interruptedWorkorders().length ? "" : "disabled"}>${icon("rotate-ccw")} 一键恢复（${interruptedWorkorders().length}）</button>` : ""}${wakeButton}</div>`;
    const subtitle = window.ZhijuOperationsPageData.workOrderSubtitle(tasks) + " · 排序：频道自定义顺序 → 计划发布时间";
    root.innerHTML = `<div class="page-stack">${versionPicker ? `<section class="section"><div class="toolbar">${versionPicker}${auth.canView("settings", state.deviceRole) ? '<button class="button button-secondary" data-action="workflow-settings">管理运营包流程版本</button>' : ""}<span class="settings-muted">生成运营包时使用所选版本；已有成品不变。</span></div></section>` : ''}${section("工单列表", subtitle, rows.length ? table(["序号", "", "剧目", "Video ID / 链接", "频道 / 批次", "计划发布", "社群", "状态", "生产进度", ""], rows, 1240) : empty("当天没有工单", "可从飞书同步，或先在排期页面生成工单。", "sync-feishu-workorders", "一键同步飞书"), tools)}</div>`;
  }
  function canRunV14() {
    const actor = auth.current();
    return actor?.platform_role === "super_admin" || ["owner", "admin"].includes(actor?.membership_role);
  }
  async function workDetail(id, refresh = false) {
    const generation = drawerGeneration, actor = auth.current();
    const scroll = el("drawerBody").scrollTop;
    const detail = await api(`/work-orders/${id}`);
    const w = detail.work_order, p = detail.package;
    const run = canRunV14() ? await api(`/work-orders/${id}/v14-runs/current`) : null;
    const launcherHealth = run && ["queued", "running", "heartbeat_delayed"].includes(run.status) ? await localExecutorHealth() : null;
    const launcherError = run ? localExecutorError(launcherHealth, run.host_id, run.status) : "";
    const versionPicker = !run && canRunV14() ? await workflowPicker() : '';
    if (actor !== auth.current() || generation !== drawerGeneration || (refresh && (state.workDetailId !== id || el("drawerBackdrop").hidden))) return;
    const packageStatus = p.status === 'text_ready' && run && run.status !== 'text_ready' ? '<span class="tag is-blue">说明已完成 · 文本生产中</span>' : tag(p.status);
    const buttons = !run ? `<button class="button button-primary" data-action="v14-start" data-id="${esc(id)}">生成运营包</button>`
      : ["queued", "running", "heartbeat_delayed"].includes(run.status) ? `${run.status === "heartbeat_delayed" ? `<button class="button button-secondary" data-action="v14-resume" data-id="${esc(run.run_id)}" data-work-id="${esc(id)}">确认停止后恢复</button>` : ""}${(run.status === "queued" || launcherError) ? `<button class="button button-primary" data-action="v14-wake" data-id="${esc(id)}">重试唤起执行器</button>` : ""}<button class="button button-secondary" data-action="v14-cancel" data-id="${esc(run.run_id)}" data-work-id="${esc(id)}">取消执行</button>`
      : ["interrupted", "cancelled", "needs_user_review"].includes(run.status) ? `<button class="button button-primary" data-action="v14-resume" data-id="${esc(run.run_id)}" data-work-id="${esc(id)}"${run.status === "needs_user_review" ? ' data-retry-content="true"' : ''}>恢复生产</button>` : "";
    const v14 = canRunV14() ? `<div class="detail-block v14-panel"><h3>运营包本机执行</h3><p>新增执行通道；飞书同步继续保留。文本完成不代表图片或交付完成。</p>${run ? `<div class="row-actions">${tag(run.status)}${run.heartbeat_at ? `<span>最近心跳：${fmt(run.heartbeat_at)}</span>` : ""}<span>主机：${esc(run.host_id)}</span><span>模型：${esc(run.model)}</span></div>${run.status === "heartbeat_delayed" ? `<p class="hint">已超过 150 秒未收到心跳，暂时无法确认执行状态，不代表任务已停止。不要重复恢复；先核对本机执行器，确认原进程已停止后再恢复。</p>` : ""}${launcherError ? `<p class="v14-error">本机执行器已退出：${esc(launcherError)}。云端任务仍保留，可重试唤起执行器。</p>` : ""}${run.error ? `<p class="v14-error">${esc(workflowError(run))}</p>` : ""}` : ""}<div class="row-actions">${buttons}<button class="button button-secondary" data-action="work-detail" data-id="${esc(id)}">刷新状态</button><button class="button button-secondary" data-action="v14-settings">执行主机设置</button></div></div>` : "";
    openDrawer("工单详情", `<div class="detail-block">${versionPicker || `<span>生产流程版本：${esc(workflowLabel(run?.workflow_version))}</span>`}</div><div class="detail-grid"><div class="detail-item"><span>工单状态</span><strong>${tag(w.status)}</strong></div><div class="detail-item"><span>运营包状态</span><strong>${packageStatus}</strong></div><div class="detail-item"><span>生产日期</span><strong>${fmt(w.production_date)}</strong></div><div class="detail-item"><span>目标发布日期</span><strong>${fmt(w.target_publish_date)}</strong></div></div>${v14}<div class="detail-block"><h3>生产节点</h3>${table(["节点", "状态", "尝试", "执行器", "开始", "完成"], detail.nodes.map(n => `<tr><td>${esc(NODE_LABELS[n.node_type] || n.node_type)}</td><td>${tag(n.status)}</td><td>${n.attempt_number}</td><td>${esc(n.worker_key || "—")}</td><td>${fmtUtc(n.started_at)}</td><td>${fmtUtc(n.completed_at)}</td></tr>`), 620)}</div><div class="detail-block"><button class="button button-secondary" data-action="package-detail" data-id="${p.id}">${icon("package-open")} 查看运营包结果</button></div>`, id);
    if (refresh) el("drawerBody").scrollTop = scroll;
    scheduleWorkProgressRefresh();
  }

  function copyKey(packageId, field, value) {
    if (!value) return "";
    const key = `${packageId}:${field}`;
    state.copyValues.set(key, String(value));
    return key;
  }
  function copyCell(labelText, packageId, field, value, note = "", className = "", progress = null) {
    const key = copyKey(packageId, field, value);
    const tracked = progress?.type && progress?.id;
    return `<button class="copy-cell ${className} ${progress?.copied ? "is-copy-complete" : ""}" type="button" data-action="copy-package-field" data-copy-key="${esc(key)}" ${tracked ? `data-package-id="${esc(packageId)}" data-output-type="${esc(progress.type)}" data-output-id="${esc(progress.id)}"` : ""} ${key ? "" : "disabled"}><span class="copy-cell-label">${esc(labelText)}</span>${note ? `<span class="copy-cell-value">${esc(note)}</span>` : ""}<span class="copy-hint">${icon(key ? "copy" : "minus")}</span></button>`;
  }
  function readCell(labelText, value, className = "") {
    return `<div class="read-cell ${className}"><span class="read-cell-label">${esc(labelText)}</span><div class="read-cell-value">${esc(value || "暂无内容")}</div></div>`;
  }
  function mediaLocationLabel() {
    return state.deployment === "cloud" ? "下载原图" : "打开文件夹";
  }
  const packageImages = window.ZhijuPackageImageDownloads;
  let packageImageDirectory;
  const packageImageDirectoryReady = window.showDirectoryPicker && window.indexedDB
    ? packageImages.storedDirectory(window.indexedDB).then(directory => {
        packageImageDirectory ||= directory;
      }).catch(() => {})
    : Promise.resolve();
  function packageImageDirectoryButton() {
    return state.deployment === "cloud" && window.showDirectoryPicker
      ? '<button class="button button-secondary button-small" type="button" data-action="set-package-image-directory" title="下载和清理共用此目录">设置图片目录</button> <button class="button button-secondary button-small" type="button" data-action="migrate-package-image-records">迁移旧下载记录</button>'
      : "";
  }
  async function choosePackageImageDirectory() {
    if (!window.confirm("下载和清理共用同一目录。请选择「下载」下的普通子文件夹，图片将直接保存到选中的文件夹。")) return;
    try {
      packageImageDirectory = await packageImages.selectDirectory(window.showDirectoryPicker.bind(window));
    } catch (error) {
      if (error.name !== "AbortError") {
        notify("无法使用这个目录。请在「下载」下新建并选择一个普通子文件夹。", true);
      }
      return;
    }
    try {
      await packageImages.storedDirectory(window.indexedDB, packageImageDirectory);
      notify("图片目录已保存，下载和清理将使用同一个目录");
    } catch {
      notify("本页已设置图片目录，刷新后需要重新设置。", true);
    }
  }
  async function getPackageImageDirectory() {
    if (!window.showDirectoryPicker) throw new Error("请使用支持选择本地目录的 Chrome 或 Edge");
    await packageImageDirectoryReady;
    if (!packageImageDirectory) throw new Error("请先点击「设置图片目录」，下载和清理将使用同一个目录");
    if (await packageImageDirectory.queryPermission({ mode: "readwrite" }) !== "granted") {
      throw new Error("图片目录需要重新授权，请点击「设置图片目录」");
    }
    return packageImageDirectory;
  }
  function packageSlot(item) {
    const name = packageImages.slotName(item.slot_type, item.slot_number);
    return item.slot_type ? `${name}档` : "未定档";
  }
  function packageImageClearButton(item) {
    if (state.deployment !== "cloud" || !(item.media_assets || []).length) return "";
    return `<button class="button button-secondary button-small" type="button" data-action="clear-package-images" data-id="${esc(item.package_id)}" data-title="${esc(item.chinese_title)}">一键清理图片</button>`;
  }
  function packageAssetTile(asset, labelText, item, downloadLabel = labelText) {
    if (!asset) return `<div class="package-asset-missing"><span>${esc(labelText)}</span><strong>待出图</strong></div>`;
    return `<button class="package-asset-link" type="button" data-action="reveal-media-asset" data-id="${esc(asset.id)}" data-package-id="${esc(item.package_id)}" data-channel-name="${esc(item.channel_original_name || item.channel_name)}" data-slot-name="${esc(packageImages.slotName(item.slot_type, item.slot_number))}" data-download-label="${esc(downloadLabel)}" title="${mediaLocationLabel()}"><img src="/api/v3/media-assets/${encodeURIComponent(asset.id)}/thumbnail" alt="${esc(labelText)}" loading="lazy"><span>${icon(state.deployment === "cloud" ? "image" : "folder-open")} ${esc(labelText)} · ${mediaLocationLabel()}</span><span class="asset-download-status" ${asset.downloaded_at ? "" : "hidden"} title="已下载过原图" aria-label="已下载过原图">${icon("circle-check")}</span></button>`;
  }
  function mergePackageCopyProgress(item) {
    const confirmed = state.packageCopyConfirmations.get(item.package_id);
    if (!confirmed) return;
    const targets = (item.titles || []).map(row => `title:${row.id}`);
    for (const cover of item.covers || []) {
      if (cover.creative_prompt) targets.push(`cover:${cover.id}`);
    }
    if (item.description?.localized_text) targets.push(`description:${item.description.id}`);
    for (const post of item.community_posts || []) {
      if (post.localized_text) targets.push(`community_text:${post.id}`);
      if (post.image_prompt) targets.push(`community_image:${post.id}`);
    }
    const copied = new Set([...(item.copied_keys || []), ...confirmed]);
    item.copied_keys = targets.filter(key => copied.has(key));
    item.copied_count = item.copied_keys.length;
    item.copy_total = targets.length;
    item.copy_status = !item.copied_count ? "not_started" : item.copied_count === item.copy_total ? "completed" : "in_progress";
  }
  function applyCopyProgress(progress) {
    const confirmed = new Set([...(state.packageCopyConfirmations.get(progress.package_id) || []), ...progress.copied_keys]);
    state.packageCopyConfirmations.set(progress.package_id, confirmed);
    const item = state.packageItems.find(row => row.package_id === progress.package_id);
    if (item) mergePackageCopyProgress(item);
    document.querySelectorAll(".package-card").forEach(card => {
      if (card.dataset.packageId !== progress.package_id || !item) return;
      card.classList.remove("copy-not_started", "copy-in_progress", "copy-completed");
      card.classList.add(`copy-${item.copy_status}`);
    });
    document.querySelectorAll("[data-output-type][data-output-id]").forEach(node => {
      if (node.dataset.packageId !== progress.package_id) return;
      if (confirmed.has(`${node.dataset.outputType}:${node.dataset.outputId}`)) node.classList.add("is-copy-complete");
    });
  }
  function filteredPackageItems() {
    const search = state.packageSearch.trim().toLowerCase();
    return state.packageItems.filter(item => (state.packageViewMode === "channel" || !state.packageChannel || item.channel_id === state.packageChannel) && (!state.packageStatus || item.package_status === state.packageStatus) && (!search || `${item.chinese_title} ${item.business_drama_id} ${item.batch_number || ""} ${item.channel_name}`.toLowerCase().includes(search)));
  }
  function selectedPackageItems() {
    return state.packageItems.filter(item => state.packageSelectedIds.has(item.package_id));
  }
  function packageSelectionMarkup() {
    const selected = selectedPackageItems().length;
    return `<div class="package-selection-bar"><label><input type="checkbox" id="packageSelectAll" ${filteredPackageItems().length ? '' : 'disabled'}> 全选当前列表</label><span id="packageSelectionCount" role="status" aria-live="polite">已选 ${selected} 个</span><button type="button" class="button button-secondary button-small" data-action="clear-package-selection" ${selected ? '' : 'disabled'}>清空选择</button><button type="button" class="button button-primary button-small" data-action="download-selected-packages" ${selected ? '' : 'disabled'}>${icon('download')} 下载选中内容（MD）</button></div>`;
  }
  function renderPackageSelection() {
    const visible = filteredPackageItems(), selected = selectedPackageItems();
    const visibleSelected = visible.filter(item => state.packageSelectedIds.has(item.package_id)).length;
    const all = el('packageSelectAll');
    if (all) {
      all.checked = visible.length > 0 && visibleSelected === visible.length;
      all.indeterminate = visibleSelected > 0 && visibleSelected < visible.length;
      all.disabled = !visible.length;
    }
    const count = el('packageSelectionCount');
    if (count) count.textContent = `已选 ${selected.length} 个${selected.length > visibleSelected ? `（当前筛选内 ${visibleSelected} 个）` : ''}`;
    document.querySelectorAll('.package-selectable-card').forEach(card => {
      const checked = state.packageSelectedIds.has(card.dataset.selectionPackageId);
      card.classList.toggle('is-selected', checked);
      card.querySelector('.package-select-check').checked = checked;
    });
    document.querySelectorAll('[data-action="clear-package-selection"], [data-action="download-selected-packages"]').forEach(button => { button.disabled = !selected.length; });
  }
  function changePackageSelection(target) {
    if (target.id === 'packageSelectAll') {
      for (const item of filteredPackageItems()) {
        if (target.checked) state.packageSelectedIds.add(item.package_id);
        else state.packageSelectedIds.delete(item.package_id);
      }
    } else if (target.classList.contains('package-select-check')) {
      if (target.checked) state.packageSelectedIds.add(target.value);
      else state.packageSelectedIds.delete(target.value);
    } else return;
    renderPackageSelection();
  }
  function downloadSelectedPackages() {
    const items = selectedPackageItems();
    if (!items.length) return;
    const productionDate = state.packageViewMode === "channel" ? null : state.date;
    const markdown = window.ZhijuPackagePresentation.buildPackagesMarkdown(items, productionDate);
    const blob = new Blob([markdown], {type:'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `运营包_${productionDate || "频道全部日期"}_${items.length}个.md`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`已下载 ${items.length} 个运营包的 Markdown 文档`);
  }

  function packageProgressSummaryMarkup(current) {
    const summary = window.ZhijuPackagePresentation.summarizePackageProgress(state.packageItems, state.packageWorkOrderTotal);
    return `<span class="package-progress-row">${window.ZhijuPackagePresentation.renderPackageProgressSummary(summary, current)}<button class="package-summary-refresh" type="button" data-action="refresh-package-summary" title="从数据库刷新统计">${icon("refresh-cw")}<span>刷新统计</span></button></span>`;
  }
  function renderPackageProgressSummary() {
    const current = el("packageProgressSummary");
    if (!current) return;
    const summary = window.ZhijuPackagePresentation.summarizePackageProgress(state.packageItems, state.packageWorkOrderTotal);
    current.outerHTML = window.ZhijuPackagePresentation.renderPackageProgressSummary(summary, filteredPackageItems().length);
  }
  function renderPackageListResults() {
    const container = el("packageListResults");
    if (!container) return;
    const filtered = filteredPackageItems();
    state.copyValues.clear();
    container.innerHTML = filtered.length
      ? `<div class="package-list">${filtered.map(packageCard).join("")}</div>`
      : empty("没有匹配的运营包", "调整日期、频道、状态或搜索条件。");
    renderPackageProgressSummary();
    renderPackageSelection();
    renderIcons();
  }
  function resetPackageInspection() {
    state.packageInspectionLastIndex = { generated: -1, images: -1, completed: -1 };
  }
  function revealPackageInspectionTarget(stage) {
    const targets = window.ZhijuPackagePresentation.listPackageInspectionTargets(state.packageItems, stage);
    if (!targets.length) return;
    const lastIndex = state.packageInspectionLastIndex[stage] ?? -1;
    const ordered = targets.map(target => ({
      ...target,
      itemIndex: state.packageItems.findIndex(item => item.package_id === target.package_id),
    }));
    const target = ordered.find(item => item.itemIndex > lastIndex) || ordered[0];
    state.packageInspectionLastIndex[stage] = target.itemIndex;
    const visibleIds = new Set(filteredPackageItems().map(item => item.package_id));
    if (!visibleIds.has(target.package_id)) {
      if (state.packageViewMode === "date") state.packageChannel = "";
      state.packageStatus = "";
      state.packageSearch = "";
      const channel = el("packageChannel"), status = el("packageStatus"), search = el("packageSearch"), clear = document.querySelector('[data-action="clear-package-search"]');
      if (channel && state.packageViewMode === "date") channel.value = "";
      if (status) status.value = "";
      if (search) search.value = "";
      if (clear) clear.hidden = true;
      renderPackageListResults();
    }
    if (state.packageInspectionHighlightTimer) clearTimeout(state.packageInspectionHighlightTimer);
    document.querySelectorAll(".is-inspection-target").forEach(node => node.classList.remove("is-inspection-target"));
    document.querySelectorAll(".is-inspection-card").forEach(node => node.classList.remove("is-inspection-card"));
    const card = document.querySelector(`.package-card[data-package-id="${CSS.escape(target.package_id)}"]`);
    if (!card) return;
    let node = card;
    if (target.kind === "output") node = card.querySelector(`[data-output-type="${CSS.escape(target.output_type)}"][data-output-id="${CSS.escape(target.output_id)}"]`) || card;
    if (target.kind === "cover_module") node = card.querySelector(".package-module-cover") || card;
    if (target.kind === "community_module") node = card.querySelector(".package-module-community") || card;
    if (target.kind === "logo") node = card.querySelector(".package-module-cover .package-asset-missing") || card;
    card.classList.add("is-inspection-card");
    node.classList.add("is-inspection-target");
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    state.packageInspectionHighlightTimer = setTimeout(() => {
      card.classList.remove("is-inspection-card");
      node.classList.remove("is-inspection-target");
      state.packageInspectionHighlightTimer = null;
    }, 1800);
  }
  function packageCard(item, index) {
    const sourceIncomplete = item.source_complete === false;
    const copiedKeys = new Set(item.copied_keys || []);
    const tracked = (type, id) => id ? { type, id, copied: copiedKeys.has(`${type}:${id}`) } : null;
    const titleMap = Object.fromEntries((item.titles || []).map(title => [title.variant_number, title]));
    const coverMap = new Map((item.covers || []).map(cover => [`${cover.title_id}:${cover.aspect_ratio}`, cover]));
    const mediaMap = new Map((item.media_assets || []).map(asset => [asset.id, asset]));
    const titleCells = [1, 2, 3].map(number => {
      const title = titleMap[number];
      return `<div class="title-pair">${copyCell("原标题", item.package_id, `title-${number}`, title?.localized_title, title?.localized_title, "copy-cell-full", tracked("title", title?.id))}${readCell("标题翻译", title?.chinese_translation)}</div>`;
    }).join("");
    const coverCells = [1, 2, 3].map(number => {
      const title = titleMap[number];
      const cover45 = title ? coverMap.get(`${title.id}:4:5`) : null;
      const cover169 = title ? coverMap.get(`${title.id}:16:9`) : null;
      const hasPortrait = window.ZhijuPackagePresentation.hasCoverPrompt(cover45);
      return `<div class="cover-pair${hasPortrait ? "" : " is-wide-only"}"><strong>标题 ${number}<span>${esc(title?.core_phrase || "无核心词")}</span></strong>${hasPortrait ? copyCell("4:5", item.package_id, `cover-${number}-45`, cover45?.creative_prompt, "", "", tracked("cover", cover45?.id)) : ""}${copyCell("16:9", item.package_id, `cover-${number}-169`, cover169?.creative_prompt, "", "", tracked("cover", cover169?.id))}${packageAssetTile(mediaMap.get(cover169?.asset_id), `封面${number}`, item, `标题${number}`)}</div>`;
    }).join("");
    const description = item.description;
    const presentation = window.ZhijuPackagePresentation.buildPackagePresentation(item);
    const communityCells = (item.community_posts || []).map(post => {
      const imageAssets = (post.asset_ids || []).map(assetId => mediaMap.get(assetId)).filter(Boolean);
      return `<div class="community-pair"><div class="community-schedule"><span>社群排期 ${post.sequence_number}</span><strong>${packageScheduleTime(post.planned_utc_time, item.channel_timezone)}</strong></div>${copyCell(`社群文案 ${post.sequence_number}`, item.package_id, `community-${post.sequence_number}`, post.localized_text, post.localized_text, "copy-cell-full", tracked("community_text", post.id))}${readCell(`社群中文对照 ${post.sequence_number}`, post.chinese_translation)}${copyCell(`社群图 ${post.sequence_number}`, item.package_id, `community-image-${post.sequence_number}`, post.image_prompt, "", "", tracked("community_image", post.id))}<div class="package-asset-list">${imageAssets.length ? imageAssets.map((asset, assetIndex) => packageAssetTile(asset, `社群${post.sequence_number}${imageAssets.length > 1 ? `-${assetIndex + 1}` : ""}`, item)).join("") : packageAssetTile(null, `社群${post.sequence_number}`)}</div></div>`;
    }).join("");
    const videoCell = item.youtube_video_id ? copyCell("Video ID", item.package_id, "video-id", item.youtube_video_id, item.youtube_video_id, "video-copy-cell") : "";
    const incompleteNote = sourceIncomplete ? `<span class="source-incomplete-note" title="${esc(item.source_incomplete_reason || "飞书源数据不完整")}">数据不完整</span>` : "";
    const channelOriginal = presentation.channel_secondary ? `<span class="channel-secondary">${esc(presentation.channel_secondary)}</span>` : "";
    const channelIdentity = `<div class="package-channel-identity" title="${esc(presentation.channel_title)}"><span class="channel-label">频道</span><span class="channel-primary">${esc(presentation.channel_primary)}</span>${channelOriginal}</div>`;
    const descriptionCell = copyCell("频道语言说明", item.package_id, "description", description?.localized_text, presentation.localized_description, "copy-cell-full description-copy-cell", tracked("description", description?.id));
    const playlistRows = presentation.playlists.map((playlist, playlistIndex) => `<div class="package-playlist-row ${playlist.selected ? "is-selected" : ""}"><span class="playlist-order">${playlistIndex + 1}</span><span class="playlist-names"><strong>${esc(playlist.name)}</strong>${playlist.chinese_name && playlist.chinese_name !== playlist.name ? `<small>中文：${esc(playlist.chinese_name)}</small>` : ""}</span>${playlist.selected ? `<span class="playlist-selected">本剧已选</span>` : ""}</div>`).join("");
    const playlistList = `<div class="package-playlist-list"><div class="package-playlist-head"><strong>频道播放列表</strong><span>${presentation.playlists.length} 个</span></div>${playlistRows || `<span class="module-empty">暂无播放列表</span>`}</div>`;
    return `<div class="package-selectable-card" data-selection-package-id="${esc(item.package_id)}"><label class="package-select-label"><input type="checkbox" class="package-select-check" value="${esc(item.package_id)}" aria-label="选择 ${esc(item.channel_name)} · ${esc(item.chinese_title)}" ${state.packageSelectedIds.has(item.package_id)?"checked":""}></label><article class="package-card copy-${esc(item.copy_status || "not_started")} ${sourceIncomplete ? "source-incomplete" : ""}" data-package-id="${item.package_id}" ${sourceIncomplete ? "inert aria-disabled=\"true\"" : ""}><header class="package-card-head"><span class="package-sequence">${index + 1}</span><div class="package-head-meta">${channelIdentity}<span class="tag">${esc(packageSlot(item))}</span><span>视频预约：${packageScheduleTime(item.planned_utc_time, item.channel_timezone)} · 生产日期 ${esc(item.production_date || "—")}</span><strong>${esc(item.chinese_title)}</strong>${sourceLanguageBadge(item.source_language)}<span class="mono">${esc(item.business_drama_id)}</span><span class="mono">${esc(item.batch_number || "未分批")}</span><span class="package-version" title="同一工单重新生成或修订时版本号递增">${esc(presentation.version_label)}</span></div><div class="package-card-actions">${incompleteNote}${tag(item.package_status)}${videoCell}${packageImageClearButton(item)}${(item.media_assets || []).length ? `<button class="button button-secondary button-small" type="button" data-action="package-assets" data-id="${item.package_id}">${icon("images")} 查看素材 ${(item.media_assets || []).length}</button>` : ""}<button class="icon-button detail-icon-button" title="查看完整详情" aria-label="查看完整详情" data-action="package-page-detail" data-id="${item.package_id}">${icon("maximize-2")}</button></div></header><div class="package-modules"><section class="package-module package-module-title"><h3>标题</h3><div class="title-list">${titleCells}</div></section><section class="package-module package-module-cover"><h3>封面提示词与成品</h3><div class="cover-list">${coverCells}</div></section><section class="package-module package-module-text"><h3>发布说明与播放列表</h3><div class="description-pair">${descriptionCell}${readCell("中文对照", presentation.chinese_description, "description-translation-cell")}</div>${playlistList}</section><section class="package-module package-module-community"><h3>社群文案与成品</h3><div class="community-list">${communityCells || `<span class="module-empty">${item.community_count > 0 ? `社群待生成（${item.community_count} 套）` : "无需社群内容"}</span>`}</div></section></div></article></div>`;
  }
  async function showPackages() {
    const actor = auth.current();
    const byChannel = state.packageViewMode === "channel";
    const productionDate = byChannel ? null : state.date;
    const channelId = byChannel ? state.packageHistoryChannel : state.packageChannel;
    const pageData = window.ZhijuOperationsPageData;
    const [{ items, workOrderTotal }, channelList] = await Promise.all([
      pageData.loadPackagePageData(api, productionDate, channelId), api("/channels/overview"),
    ]);
    if (actor !== auth.current() || state.view !== "packages" ||
        byChannel !== (state.packageViewMode === "channel") ||
        (byChannel ? channelId !== state.packageHistoryChannel : productionDate !== state.date || channelId !== state.packageChannel)) return;
    state.copyValues.clear();
    state.channels = channelList;
    items.forEach(mergePackageCopyProgress);
    state.packageItems = pageData.sortChannelRecords(items, channelList);
    if (byChannel) {
      state.packageItems.sort((a, b) => (b.production_date || "").localeCompare(a.production_date || ""));
    }
    const scope = byChannel ? `channel:${channelId}` : `date:${productionDate}`;
    if (state.packageSelectionScope !== scope) state.packageSelectedIds.clear();
    state.packageSelectionScope = scope;
    const available = new Set(state.packageItems.map(item => item.package_id));
    state.packageSelectedIds = new Set([...state.packageSelectedIds].filter(id => available.has(id)));
    state.packageWorkOrderTotal = workOrderTotal;
    resetPackageInspection();
    const channels = byChannel
      ? pageData.sortChannels(channelList).map(channel => [channel.channel_id, channel.display_name])
      : [...new Map(state.packageItems.map(item => [item.channel_id, item.channel_name])).entries()];
    const mode = `<div class="package-view-modes" role="group" aria-label="运营包查看方式">${[["date", "按日期查看"], ["channel", "按频道查看"]].map(([value, title]) => `<button type="button" class="button button-small ${state.packageViewMode === value ? "button-primary" : "button-secondary"}" data-action="package-view-mode" data-mode="${value}" aria-pressed="${state.packageViewMode === value}">${title}</button>`).join("")}</div>`;
    const filtered = filteredPackageItems();
    const summaryMarkup = packageProgressSummaryMarkup(filtered.length);
    const clearSearch = `<button class="package-search-clear" type="button" data-action="clear-package-search" title="清空搜索" aria-label="清空搜索" ${state.packageSearch ? "" : "hidden"}>${icon("x")}</button>`;
    const tools = `<div class="package-filter-bar${byChannel ? " is-channel-history" : ""}" role="search">${mode}<div class="package-filter-item package-filter-search"><div class="package-search-control">${icon("search")}<input class="input" id="packageSearch" aria-label="搜索" value="${esc(state.packageSearch)}" placeholder="搜索剧名、剧目 ID、批次或频道">${clearSearch}</div></div>${byChannel ? "" : operationalDatePicker("package", "生产日期", "packageDate")}<label class="package-filter-item package-filter-channel"><span class="package-filter-label">${icon("radio-tower")} 频道</span><select class="select" id="packageChannel"><option value="">${byChannel ? "请选择频道" : "全部频道"}</option>${channels.map(([id, name]) => `<option value="${esc(id)}" ${channelId === id ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label><label class="package-filter-item package-filter-status"><span class="package-filter-label">${icon("list-filter")} 状态</span><select class="select" id="packageStatus"><option value="">全部状态</option>${["review_pending", "changes_requested", "approved", "delivered"].map(status => `<option value="${status}" ${state.packageStatus === status ? "selected" : ""}>${label(status)}</option>`).join("")}</select></label>${byChannel ? "" : `<button class="button button-primary package-filter-sync" data-action="sync-feishu-packages">${icon("refresh-cw")}<span>一键同步飞书</span></button>`}</div>`;
    const results = `${packageSelectionMarkup()}<div id="packageListResults">${filtered.length ? `<div class="package-list">${filtered.map(packageCard).join("")}</div>` : byChannel && !channelId ? empty("请选择频道", "查看该频道所有生产日期的运营包。") : empty("没有匹配的运营包", byChannel ? "调整频道、状态或搜索条件。" : "调整日期、频道、状态或搜索条件。")}</div>`;
    root.innerHTML = `<div class="page-stack package-list-page">${section("运营包操作列表", summaryMarkup + packageImageDirectoryButton() + `<span class="cell-sub">${byChannel ? "全部生产日期 · 最新日期在前" : "排序：频道自定义顺序 → 计划发布时间"}</span>`, results, tools, true)}</div>`;
    renderPackageSelection();
  }
  function fullOutputField(title, value, packageId, field, copyable = true, progress = null, emptyText = "暂无内容") {
    const key = copyable ? copyKey(packageId, field, value) : "";
    const content = `<div class="full-output-head"><h3>${esc(title)}</h3>${copyable && key ? `<span class="copy-hint">${icon("copy")}</span>` : ""}</div><div class="full-output-body">${esc(value || emptyText)}</div>`;
    const tracked = progress?.type && progress?.id;
    return copyable ? `<button class="full-output full-output-copy ${progress?.copied ? "is-copy-complete" : ""}" type="button" data-action="copy-package-field" data-copy-key="${esc(key)}" ${tracked ? `data-package-id="${esc(packageId)}" data-output-type="${esc(progress.type)}" data-output-id="${esc(progress.id)}"` : ""} ${key ? "" : "disabled"}>${content}</button>` : `<section class="full-output">${content}</section>`;
  }
  function focusMissingPackagePrompt(role, behavior = "smooth") {
    const target = document.querySelector(`[data-missing-role="${CSS.escape(role)}"]`);
    if (!target) return;
    if (state.packageInspectionHighlightTimer) clearTimeout(state.packageInspectionHighlightTimer);
    document.querySelectorAll(".is-missing-prompt-target").forEach(node => node.classList.remove("is-missing-prompt-target"));
    target.classList.add("is-missing-prompt-target");
    target.scrollIntoView({ behavior, block: "center" });
    state.packageInspectionHighlightTimer = setTimeout(() => {
      target.classList.remove("is-missing-prompt-target");
      state.packageInspectionHighlightTimer = null;
    }, 2400);
  }
  async function showPackagePageDetail(id, missingRoles = []) {
    let item = state.packageItems.find(row => row.package_id === id);
    if (!item) item = (await api("/packages/operations-overview")).find(row => row.package_id === id);
    if (!item) throw new Error("运营包不存在");
    mergePackageCopyProgress(item);
    const missingTargets = window.ZhijuPackagePresentation.resolveMissingImageTargets(missingRoles);
    state.copyValues.clear();
    el("breadcrumbText").textContent = "运营包 / 详情"; el("pageTitle").textContent = item.chinese_title;
    const titleMap = Object.fromEntries((item.titles || []).map(title => [title.variant_number, title]));
    const coverMap = new Map((item.covers || []).map(cover => [`${cover.title_id}:${cover.aspect_ratio}`, cover]));
    const mediaMap = new Map((item.media_assets || []).map(asset => [asset.id, asset]));
    const copiedKeys = new Set(item.copied_keys || []);
    const tracked = (type, outputId) => outputId ? { type, id: outputId, copied: copiedKeys.has(`${type}:${outputId}`) } : null;
    const titleGroups = [1, 2, 3].map(number => {
      const title = titleMap[number], cover45 = title ? coverMap.get(`${title.id}:4:5`) : null, cover169 = title ? coverMap.get(`${title.id}:16:9`) : null;
      return `<div class="detail-result-group"><h2>标题 ${number}${title?.core_phrase ? `<span>${esc(title.core_phrase)}</span>` : ""}</h2>${fullOutputField("标题", title?.localized_title, id, `detail-title-${number}`, true, tracked("title", title?.id))}${fullOutputField("标题翻译", title?.chinese_translation, id, `detail-title-translation-${number}`, false)}<div class="package-image-prompt-target" data-missing-role="封面${number}">${window.ZhijuPackagePresentation.hasCoverPrompt(cover45) ? fullOutputField("4:5 封面提示词", cover45?.creative_prompt, id, `detail-cover-${number}-45`, true, tracked("cover", cover45?.id)) : ""}${fullOutputField("16:9 封面提示词", cover169?.creative_prompt, id, `detail-cover-${number}-169`, true, tracked("cover", cover169?.id), "出图词未生成")}<div class="package-detail-assets">${packageAssetTile(mediaMap.get(cover169?.asset_id), `封面${number}`, item, `标题${number}`)}</div></div></div>`;
    }).join("");
    const community = (item.community_posts || []).map(post => {
      const imageAssets = (post.asset_ids || []).map(assetId => mediaMap.get(assetId)).filter(Boolean);
      return `<div class="detail-result-group"><h2>社群 ${post.sequence_number}</h2><p>社群预约：${packageScheduleTime(post.planned_utc_time, item.channel_timezone)}</p>${fullOutputField("社群文案", post.localized_text, id, `detail-community-${post.sequence_number}`, true, tracked("community_text", post.id))}${fullOutputField("社群文案中文对照", post.chinese_translation, id, `detail-community-translation-${post.sequence_number}`, false)}<div class="package-image-prompt-target" data-missing-role="社群${post.sequence_number}">${fullOutputField("社群图提示词", post.image_prompt, id, `detail-community-image-${post.sequence_number}`, true, tracked("community_image", post.id), "出图词未生成")}<div class="package-detail-assets">${imageAssets.length ? imageAssets.map((asset, assetIndex) => packageAssetTile(asset, `社群${post.sequence_number}${imageAssets.length > 1 ? `-${assetIndex + 1}` : ""}`, item)).join("") : packageAssetTile(null, `社群${post.sequence_number}`)}</div></div></div>`;
    }).join("");
    const returnAction = state.packageDetailOrigin?.view === "media" ? "back-media-assets" : "back-packages";
    const returnLabel = state.packageDetailOrigin?.view === "media" ? "返回素材列表" : "返回运营包列表";
    const missingBanner = missingTargets.length ? `<section class="package-missing-linkage"><div><strong>当前缺图</strong><span>点击缺图项可定位对应出图词</span></div><div class="package-missing-linkage-actions">${missingTargets.map(target => `<button class="media-missing-status" type="button" data-action="focus-missing-prompt" data-role="${esc(target.role)}">${esc(target.role)}</button>`).join("")}</div></section>` : "";
    root.innerHTML = `<div class="page-stack"><div class="detail-page-toolbar"><button class="button button-secondary" data-action="${returnAction}">${icon("arrow-left")} ${returnLabel}</button><div class="toolbar-spacer"></div>${packageImageDirectoryButton()}${packageImageClearButton(item)}${(item.media_assets || []).length ? `<button class="button button-secondary" data-action="package-assets" data-id="${item.package_id}">${icon("images")} 查看全部素材 ${(item.media_assets || []).length}</button>` : ""}${tag(item.package_status)}</div>${missingBanner}<section class="package-summary"><div><span>频道</span><strong>${esc(item.channel_name)}</strong></div><div><span>档位 / Video ID</span><strong>${esc(packageSlot(item))} · ${esc(item.youtube_video_id || "—")}</strong></div><div><span>视频预约（生产日期 ${esc(item.production_date || "—")}）</span><strong>${packageScheduleTime(item.planned_utc_time, item.channel_timezone)}</strong></div><div><span>播放列表</span><strong>${esc(item.playlist_name || "—")}</strong></div></section>${titleGroups}<div class="detail-result-group"><h2>说明与播放列表</h2>${fullOutputField("播放列表", item.playlist_name, id, "detail-playlist", false)}${fullOutputField("说明", item.description?.localized_text, id, "detail-description", true, tracked("description", item.description?.id))}${fullOutputField("说明翻译", item.description?.chinese_translation, id, "detail-description-translation", false)}${fullOutputField("置顶评论", item.description?.pinned_comment, id, "detail-pinned-comment")}</div>${community || `<div class="section">${empty(item.community_count > 0 ? "社群待生成" : "无需社群内容", item.community_count > 0 ? `正在补产 ${item.community_count} 套社群内容。` : "此运营包没有社群生产要求。")}</div>`}</div>`;
    renderIcons();
    if (missingTargets[0]) requestAnimationFrame(() => focusMissingPackagePrompt(missingTargets[0].role, "auto"));
  }

  async function loadDemoStatus() {
    state.demo = await api("/demo-data/feishu-first20");
  }

  function injectDemoBar() {
    if (!state.demo.active || !state.demo.batch) return;
    const stack = root.querySelector(".page-stack");
    if (!stack) return;
    const batch = state.demo.batch, counts = state.demo.entity_counts || {};
    stack.insertAdjacentHTML("afterbegin", `<div class="demo-banner"><div class="demo-banner-copy"><strong>飞书前 20 条演示数据</strong><span>${fmt(batch.start_date)} 至 ${fmt(batch.end_date)} · ${batch.row_count} 条工单 · ${counts.channel || 0} 个频道 · ${counts.package || 0} 个运营包</span></div><div class="demo-banner-actions"><button class="button button-secondary button-small" data-action="view-demo-workorders">查看演示工单</button><button class="button button-danger button-small" data-action="delete-demo">一键删除演示数据</button></div></div>`);
  }

  async function showYoutube() {
    const [videos, comments, watermarks, quota, dramas] = await Promise.all([api("/youtube/videos"), api("/youtube/comments"), api("/youtube/sync-watermarks"), api("/youtube/quota-usage/summary"), api("/dramas")]);
    Object.assign(state, { youtubeVideos: videos, dramas });
    const dramaById = new Map(dramas.map(drama => [drama.id, drama]));
    const videoRows = videos.map(v => { const drama = dramaById.get(v.drama_id); const binding = drama ? `<span class="cell-main">${esc(drama.chinese_title)}</span><span class="cell-sub mono">${esc(drama.drama_code)}</span>` : `<span class="tag">未关联排期</span>`; return `<tr><td><span class="cell-main">${esc(v.title || v.youtube_video_id)}</span><span class="cell-sub mono">${esc(v.youtube_video_id)}</span></td><td>${shortId(v.channel_id)}</td><td>${binding}</td><td>${tag(v.publish_status)}</td><td>${tag(v.privacy_status)}</td><td>${fmt(v.scheduled_publish_at || v.published_at)}</td></tr>`; });
    const unmatched = videos.filter(video => !video.drama_id).length;
    root.innerHTML = `<div class="page-stack"><div class="kpi-grid">${kpi("video", "视频", videos.length, "已落库 YouTube 视频")}${kpi("link", "未关联排期", unmatched, "等待频道排期或运营任务关联")}${kpi("message-square", "评论", comments.length, "默认排除频道自身评论")}${kpi("refresh-cw", "同步水位", watermarks.length, "按频道和数据类型隔离")}${kpi("gauge", "配额记录", quota.length, "数据库聚合")}</div>${section("YouTube 视频", "视频通过频道排期或运营任务关联剧目，不直接绑定公共剧库", videoRows.length ? table(["视频", "频道 ID", "排期剧目", "发布状态", "隐私状态", "发布时间"], videoRows, 980) : empty("还没有 YouTube 视频数据", "频道授权并同步后，视频数据会按频道落库。"))}</div>`;
  }

  function mediaAssetPosition(asset) {
    const source = `${asset.storage_key || ""}/${asset.original_filename || ""}`;
    const cover = source.match(/(?:02|04|06)_标题([123])_16x9(?:_logo)?\.[^/]+$/);
    if (cover) return { kind: "cover", number: Number(cover[1]), label: `封面${cover[1]}` };
    const community = source.match(/\d+_社群(\d+)_1x1\.[^/]+$/);
    if (community) return { kind: "community", number: Number(community[1]), label: `社群${community[1]}` };
    return { kind: "other", number: 999, label: asset.original_filename || "其他图片" };
  }

  function mediaFallbackMeta(asset) {
    const parts = String(asset.storage_key || "").split("/");
    const rootName = parts.includes("Logo成品") ? "Logo成品" : parts.includes("图片导入") ? "图片导入" : "";
    const rootIndex = rootName ? parts.indexOf(rootName) : -1;
    return {
      chinese_title: rootIndex >= 0 ? parts[rootIndex + 5] || asset.original_filename || "未命名素材" : asset.original_filename || "未命名素材",
      channel_name: rootIndex >= 0 ? parts[rootIndex + 3] || "未关联频道" : "未关联频道",
      batch_number: rootIndex >= 0 ? parts[rootIndex + 1] || "未分批" : "未分批",
      planned_local_time: rootIndex >= 0 ? parts[rootIndex + 4] || "未排期" : "未排期",
    };
  }

  function buildMediaGroups(assets, packages, channels) {
    const packageById = new Map(packages.map(item => [item.package_id, item]));
    const channelById = new Map(channels.map(item => [item.channel_id, item]));
    const channelByName = new Map(channels.flatMap(item => [item.original_name, item.operational_name, item.display_name].filter(Boolean).map(name => [name, item])));
    const groups = new Map();
    packages.forEach(item => {
      if (!item.package_id) return;
      const channel = channelById.get(item.channel_id) || channelByName.get(item.channel_name);
      groups.set(item.package_id, {
        key: item.package_id,
        meta: { ...item, language_code: item.language_code || channel?.default_language || "" },
        assets: [],
      });
    });
    assets.filter(asset => asset.asset_type === "image").forEach(asset => {
      const fallback = mediaFallbackMeta(asset);
      const packageMeta = packageById.get(asset.operation_package_id);
      const sourceMeta = packageMeta || fallback;
      const channel = channelById.get(sourceMeta.channel_id) || channelByName.get(sourceMeta.channel_name);
      const meta = { ...sourceMeta, channel_id: sourceMeta.channel_id || channel?.channel_id || "", language_code: channel?.default_language || "" };
      const fallbackKey = String(asset.storage_key || "").split("/").slice(0, -1).join("/");
      const key = asset.operation_package_id || fallbackKey || asset.id;
      if (!groups.has(key)) groups.set(key, { key, meta, assets: [] });
      groups.get(key).assets.push({ ...asset, ...mediaAssetPosition(asset), contentUrl: `/api/v3/media-assets/${encodeURIComponent(asset.id)}/content` });
    });
    const prepared = [...groups.values()].map(group => {
      group.assets.sort((left, right) => {
        const kindOrder = { cover: 0, community: 1, other: 2 };
        return kindOrder[left.kind] - kindOrder[right.kind] || left.number - right.number || String(left.original_filename || "").localeCompare(String(right.original_filename || ""));
      });
      group.createdAt = group.assets.reduce((latest, asset) => !latest || new Date(asset.created_at) > new Date(latest) ? asset.created_at : latest, null);
      const hasCoverage = Array.isArray(group.meta.expected_roles);
      group.complete = hasCoverage ? Boolean(group.meta.complete) : null;
      group.missingRoles = hasCoverage ? group.meta.missing_roles || [] : [];
      group.status = hasCoverage
        ? group.complete ? "ready" : "missing"
        : group.assets.every(asset => asset.status === "ready") ? "ready" : group.assets.some(asset => asset.status === "failed") ? "failed" : group.assets[0]?.status;
      return group;
    });
    return window.ZhijuOperationsPageData.sortChannelRecords(
      prepared.map(group => ({ ...group.meta, key: group.key, group })), channels,
    ).map(item => item.group);
  }

  function mediaAssetCard(asset, groupIndex, assetIndex) {
    const thumbnailUrl = `/api/v3/media-assets/${encodeURIComponent(asset.id)}/thumbnail`;
    return `<article class="media-gallery-item"><button class="media-gallery-thumb" type="button" data-action="open-media-viewer" data-group-index="${groupIndex}" data-asset-index="${assetIndex}" aria-label="查看${esc(asset.label)}大图"><img src="${thumbnailUrl}" alt="${esc(asset.label)}" loading="lazy"></button><button class="media-gallery-name" type="button" data-action="reveal-media-asset" data-id="${esc(asset.id)}" title="${mediaLocationLabel()}">${icon("folder-open")}<span>${esc(asset.label)}</span></button></article>`;
  }

  function mediaGroupCard(group, groupIndex) {
    const meta = group.meta;
    const schedule = meta.planned_local_time || meta.target_publish_date || "未排期";
    const coverageClass = group.complete === true ? " is-complete" : group.complete === false ? " is-incomplete" : "";
    const coverageStatus = group.complete === true
      ? `<span class="tag is-green">图片齐全 · ${meta.present_count}/${meta.expected_count}</span>`
      : group.complete === false
        ? `<span class="media-missing-actions"><button class="media-missing-status" type="button" data-action="show-media-package-missing" data-id="${esc(meta.package_id)}">缺图 · ${meta.present_count}/${meta.expected_count}</button>${meta.package_id ? `<button class="media-missing-link" type="button" data-action="open-missing-prompts" data-id="${esc(meta.package_id)}" aria-label="查看${esc(group.missingRoles.join("、"))}的出图词" title="查看缺图出图词">${icon("arrow-right")}</button>` : ""}</span>`
        : tag(group.status);
    const assetsMarkup = group.assets.length
      ? group.assets.map((asset, assetIndex) => mediaAssetCard(asset, groupIndex, assetIndex)).join("")
      : `<div class="media-gallery-empty">尚未导入图片 · 缺少 ${esc(group.missingRoles.join("、") || "全部图片")}</div>`;
    const lookupId = meta.video_id || meta.drama_code || meta.drama_id || "未登记";
    const lookupLabel = meta.video_id ? "Video ID" : "剧 ID";
    return `<article class="media-gallery-group${coverageClass}" data-media-package-id="${esc(meta.package_id || "")}"><div class="media-gallery-meta"><div><span>剧名 · 剧 ID</span><strong>${esc(meta.chinese_title || "未命名素材")}</strong><small class="media-video-id">${lookupLabel} · ${esc(lookupId)}</small></div><div><span>频道</span><strong>${esc(meta.channel_name || "未关联频道")}</strong></div><div><span>批次·档期</span><strong>${esc(meta.batch_number || "未分批")} · ${fmt(schedule)}</strong></div><div><span>状态</span>${coverageStatus}</div><div><span>时间</span><strong>${fmtUtc(group.createdAt)}</strong></div><div class="row-actions">${meta.package_id ? `<button class="button button-secondary button-small" type="button" data-action="view-media-package" data-id="${esc(meta.package_id)}">查看运营包</button>` : ""}${group.assets[0] ? `<button class="button button-secondary button-small" type="button" data-action="reveal-media-asset" data-id="${esc(group.assets[0].id)}">${icon("folder-open")} ${mediaLocationLabel()}</button>` : ""}</div></div><div class="media-gallery-assets">${assetsMarkup}</div></article>`;
  }

  function renderMediaBatchProgress() {
    const target = el("mediaBatchProgress");
    if (!target) return;
    if (!state.mediaBatchId) {
      target.hidden = true;
      target.innerHTML = "";
      return;
    }
    const batch = state.imageBatches.find(item => item.id === state.mediaBatchId);
    const groups = state.mediaGroups.filter(group => group.complete !== null);
    const completed = groups.filter(group => group.complete).length;
    const incomplete = groups.length - completed;
    const missingImages = groups.reduce((total, group) => total + group.missingRoles.length, 0);
    const expectedPackages = Number(batch?.package_count || groups.length);
    const allComplete = groups.length === expectedPackages && incomplete === 0;
    const status = allComplete
      ? `<span class="media-batch-status is-complete">全部完成</span>`
      : `<button class="media-batch-status is-incomplete" type="button" data-action="show-missing-media">待补 ${incomplete} 个运营包 · ${missingImages} 张图</button>`;
    target.hidden = false;
    target.innerHTML = `<div><span>当前批次</span><strong>${esc(batch?.batch_number || "未命名批次")}</strong></div><div><span>工单</span><strong>${expectedPackages}</strong></div><div><span>图片齐全</span><strong>${completed}</strong></div><div><span>未完成</span><strong>${incomplete}</strong></div>${status}`;
  }

  function jumpToMissingMediaGroup(packageId = "") {
    const targetGroup = packageId
      ? state.mediaGroups.find(group => group.meta.package_id === packageId && group.complete === false)
      : window.ZhijuMediaGallery.nextIncompleteGroup(state.mediaGroups, state.mediaMissingPackageId);
    if (!targetGroup) return;
    state.mediaPackageId = "";
    state.mediaLanguage = "";
    state.mediaChannel = "";
    state.mediaStatus = "incomplete";
    state.mediaMissingPackageId = targetGroup.meta.package_id;
    const filteredGroups = window.ZhijuMediaGallery.filterGroups(state.mediaGroups, { status: state.mediaStatus });
    const targetIndex = filteredGroups.indexOf(targetGroup);
    state.mediaPage = Math.floor(targetIndex / MEDIA_GROUPS_PER_PAGE) + 1;
    renderMediaGallery();
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-media-package-id="${CSS.escape(targetGroup.meta.package_id)}"]`);
      const fixedPanel = document.querySelector(".media-assets-fixed-panel");
      if (row) {
        const rowBox = row.getBoundingClientRect();
        const fixedPanelBottom = fixedPanel?.getBoundingClientRect().bottom || 78;
        window.scrollBy({
          top: rowBox.top - fixedPanelBottom - 12,
          behavior: "smooth",
        });
      }
      row?.classList.add("is-missing-target");
      setTimeout(() => row?.classList.remove("is-missing-target"), 1800);
    });
    notify(`${targetGroup.meta.video_id || targetGroup.meta.drama_code || targetGroup.meta.chinese_title} 缺少：${targetGroup.missingRoles.join("、")}`, true);
  }

  function renderMediaGallery() {
    const languageSelect = el("mediaLanguageFilter");
    const channelSelect = el("mediaChannelFilter");
    const statusSelect = el("mediaStatusFilter");
    const content = el("mediaGalleryContent");
    const summary = el("mediaGallerySummary");
    const pagination = el("mediaGalleryPagination");
    if (!languageSelect || !channelSelect || !statusSelect || !content || !summary || !pagination) return;

    const focusedGroups = state.mediaGroups.filter(group => !state.mediaPackageId || group.meta.package_id === state.mediaPackageId);
    const languageGroups = focusedGroups.filter(group => !state.mediaLanguage || group.meta.language_code === state.mediaLanguage);
    const channelRank = new Map(state.channels.map((channel, index) => [channel.channel_id, index]));
    const channels = [...new Map(languageGroups.map(group => {
      const key = group.meta.channel_id || group.meta.channel_name;
      return [key, { key, channel_id: group.meta.channel_id, name: group.meta.channel_name || "未关联频道" }];
    })).values()].sort((left, right) => {
      return (channelRank.get(left.channel_id) ?? state.channels.length) - (channelRank.get(right.channel_id) ?? state.channels.length)
        || String(left.key).localeCompare(String(right.key));
    });
    if (state.mediaChannel && !channels.some(channel => channel.key === state.mediaChannel)) state.mediaChannel = "";
    channelSelect.innerHTML = `<option value="">全部频道</option>${channels.map(channel => `<option value="${esc(channel.key)}" ${channel.key === state.mediaChannel ? "selected" : ""}>${esc(channel.name)}</option>`).join("")}`;

    const filteredGroups = window.ZhijuMediaGallery.filterGroups(languageGroups, {
      channel: state.mediaChannel,
      status: state.mediaStatus,
    });
    statusSelect.value = state.mediaStatus;
    const page = window.ZhijuMediaGallery.paginateGroups(filteredGroups, state.mediaPage, MEDIA_GROUPS_PER_PAGE);
    state.mediaPage = page.page;
    state.visibleMediaGroups = page.items;
    const imageCount = filteredGroups.reduce((total, group) => total + group.assets.length, 0);
    summary.textContent = `${filteredGroups.length} 个剧目 · ${imageCount} 张可验收图片 · 第 ${page.page}/${page.totalPages} 页 · 排序：频道自定义顺序 → 计划发布时间`;
    renderMediaBatchProgress();
    const focus = el("mediaPackageFocus");
    const focusMeta = state.visibleMediaGroups[0]?.meta || focusedGroups[0]?.meta;
    if (focus) {
      focus.innerHTML = state.mediaPackageId ? `<div><strong>正在查看运营包素材：${esc(focusMeta?.chinese_title || state.mediaPackageId)}</strong><span>封面和社群图已集中到同一剧目下</span></div><button class="button button-secondary button-small" type="button" data-action="show-all-media">查看全部素材</button>` : "";
      focus.hidden = !state.mediaPackageId;
    }
    content.innerHTML = state.visibleMediaGroups.length
      ? `<div class="media-gallery">${state.visibleMediaGroups.map(mediaGroupCard).join("")}</div>`
      : empty("没有符合条件的素材", "请调整语言、频道或状态筛选条件。");
    pagination.innerHTML = page.totalPages > 1
      ? `<button class="button button-secondary button-small" type="button" data-action="media-page" data-page="${page.page - 1}" ${page.page === 1 ? "disabled" : ""}>上一页</button><span>第 ${page.page} / ${page.totalPages} 页</span><button class="button button-secondary button-small" type="button" data-action="media-page" data-page="${page.page + 1}" ${page.page === page.totalPages ? "disabled" : ""}>下一页</button>`
      : "";
    renderIcons();
  }

  async function loadMediaGalleryAssets() {
    const [assets, packages] = await Promise.all([
      api(`/media-assets${query({ limit: 500, batch_id: state.mediaBatchId })}`),
      state.mediaBatchId
        ? api(`/image-processing/batches/${encodeURIComponent(state.mediaBatchId)}/asset-coverage`)
        : Promise.resolve(state.mediaContexts),
    ]);
    state.mediaAssets = assets;
    state.mediaCoverage = state.mediaBatchId ? packages : [];
    state.mediaGroups = buildMediaGroups(assets, packages, state.channels);
    state.mediaPage = 1;
    const languages = [...new Set(state.mediaGroups.map(group => group.meta.language_code).filter(Boolean))].sort((left, right) => languageLabel(left).localeCompare(languageLabel(right), "zh-CN"));
    if (state.mediaLanguage && !languages.includes(state.mediaLanguage)) state.mediaLanguage = "";
    el("mediaLanguageFilter").innerHTML = `<option value="">全部语言</option>${languages.map(code => `<option value="${esc(code)}" ${code === state.mediaLanguage ? "selected" : ""}>${esc(languageLabel(code))}</option>`).join("")}`;
    renderMediaGallery();
  }

  function closeMediaViewer() {
    if (state.mediaStripHideTimer) clearTimeout(state.mediaStripHideTimer);
    state.mediaStripHideTimer = null;
    document.getElementById("mediaViewer")?.remove();
    state.mediaViewer = null;
  }

  function bindMediaViewerStrip() {
    const viewerNode = el("mediaViewer");
    const strip = viewerNode?.querySelector(".media-viewer-strip");
    if (!viewerNode || !strip || !state.mediaViewer) return;
    const openStrip = () => {
      if (state.mediaStripHideTimer) clearTimeout(state.mediaStripHideTimer);
      state.mediaStripHideTimer = null;
      if (state.mediaViewer) state.mediaViewer.stripOpen = true;
      viewerNode.classList.add("is-strip-open");
    };
    const scheduleClose = () => {
      if (state.mediaStripHideTimer) clearTimeout(state.mediaStripHideTimer);
      state.mediaStripHideTimer = setTimeout(() => {
        if (strip.matches(":hover") || strip.contains(document.activeElement)) return;
        if (state.mediaViewer) state.mediaViewer.stripOpen = false;
        viewerNode.classList.remove("is-strip-open");
        state.mediaStripHideTimer = null;
      }, 900);
    };
    strip.addEventListener("mouseenter", openStrip);
    strip.addEventListener("mouseleave", scheduleClose);
    strip.addEventListener("focusin", openStrip);
    strip.addEventListener("focusout", scheduleClose);
  }

  function renderMediaViewer() {
    const viewer = state.mediaViewer;
    if (!viewer) return closeMediaViewer();
    if (state.mediaStripHideTimer) clearTimeout(state.mediaStripHideTimer);
    state.mediaStripHideTimer = null;
    const group = state.visibleMediaGroups[viewer.groupIndex];
    const asset = group?.assets[viewer.assetIndex];
    if (!asset) return closeMediaViewer();
    document.getElementById("mediaViewer")?.remove();
    document.body.insertAdjacentHTML("beforeend", `<div class="media-viewer ${viewer.stripOpen ? "is-strip-open" : ""}" id="mediaViewer" role="dialog" aria-modal="true" aria-label="图片大图预览"><header><div><strong>${esc(group.meta.chinese_title || "素材预览")}</strong><span>${viewer.assetIndex + 1} / ${group.assets.length} · ${esc(asset.label)}</span></div><button class="media-viewer-close" type="button" data-action="close-media-viewer" aria-label="关闭">${icon("x")}</button></header><div class="media-viewer-stage"><button class="media-viewer-arrow is-left" type="button" data-action="step-media-viewer" data-step="-1" aria-label="上一张">${icon("chevron-left")}</button><img src="${asset.contentUrl}" alt="${esc(asset.label)}原始图"><button class="media-viewer-arrow is-right" type="button" data-action="step-media-viewer" data-step="1" aria-label="下一张">${icon("chevron-right")}</button></div><footer class="media-viewer-strip"><button class="media-viewer-strip-handle" type="button" data-action="toggle-media-strip" aria-label="展开或收起缩略图">${icon("chevron-up")}<span>移至底部查看缩略图</span></button><div class="media-viewer-strip-content">${group.assets.map((item, index) => `<article class="${index === viewer.assetIndex ? "is-active" : ""}"><button class="media-viewer-mini" type="button" data-action="select-media-viewer" data-asset-index="${index}"><img src="/api/v3/media-assets/${encodeURIComponent(item.id)}/thumbnail" alt="${esc(item.label)}" loading="lazy"></button><button class="media-viewer-filename" type="button" data-action="reveal-media-asset" data-id="${esc(item.id)}" title="${mediaLocationLabel()}">${esc(item.label)}</button></article>`).join("")}</div></footer></div>`);
    renderIcons();
    bindMediaViewerStrip();
  }

  function renderMediaRunHistory() {
    const target = el("mediaRunHistory");
    const subtitle = el("mediaRunHistorySubtitle");
    const actions = el("mediaRunHistoryActions");
    const pagination = el("mediaRunHistoryPagination");
    if (!target || !subtitle || !actions || !pagination) return;
    const runs = state.imageRuns;
    const total = state.imageRunHistoryTotal;
    const totalPages = state.mediaRunHistoryExpanded ? Math.max(1, Math.ceil(total / 10)) : 1;
    subtitle.textContent = `${total} 次${state.mediaBatchId ? "当前批次" : "全部批次"}导入记录 · ${state.mediaRunHistoryExpanded ? `第 ${state.mediaRunHistoryPage}/${totalPages} 页` : "默认显示最近 1 条"}`;
    actions.innerHTML = total > 1
      ? `<button class="button button-secondary button-small" type="button" data-action="toggle-media-run-history">${state.mediaRunHistoryExpanded ? `${icon("chevron-up")} 收起` : `${icon("history")} 查看全部历史（${total}）`}</button>`
      : "";
    const rows = runs.map(run => `<tr><td><span class="cell-main mono">${esc(run.batch_number)}</span><span class="cell-sub">${fmtUtc(run.created_at)}</span></td><td>${tag(run.status)}</td><td>${run.total_files}</td><td>${run.matched_files}</td><td>${run.unmatched_files}</td><td>${run.generated_files}</td><td><div class="row-actions">${run.matched_files ? `<button class="button button-primary button-small" data-action="generate-run-logo" data-id="${run.id}">${icon("stamp")} 生成 Logo 图</button>` : ""}<button class="icon-button" title="查看处理明细" aria-label="查看处理明细" data-action="image-run-detail" data-id="${run.id}">${icon("list-tree")}</button></div></td></tr>`);
    target.innerHTML = rows.length
      ? table(["批次", "状态", "导入", "已匹配", "未匹配", "Logo 成品", ""], rows, 920)
      : empty("当前批次还没有处理记录", "导入所选批次的图片后，记录会显示在这里。");
    pagination.innerHTML = state.mediaRunHistoryExpanded && totalPages > 1
      ? `<button class="button button-secondary button-small" type="button" data-action="media-run-history-page" data-page="${state.mediaRunHistoryPage - 1}" ${state.mediaRunHistoryPage === 1 ? "disabled" : ""}>上一页</button><span>第 ${state.mediaRunHistoryPage} / ${totalPages} 页</span><button class="button button-secondary button-small" type="button" data-action="media-run-history-page" data-page="${state.mediaRunHistoryPage + 1}" ${state.mediaRunHistoryPage === totalPages ? "disabled" : ""}>下一页</button>`
      : "";
    renderIcons();
  }

  async function loadMediaRunHistory() {
    const page = await window.ZhijuMediaGallery.loadRunHistory(api, {
      batchId: state.mediaBatchId,
      expanded: state.mediaRunHistoryExpanded,
      page: state.mediaRunHistoryPage,
    });
    state.imageRuns = page.items;
    state.imageRunHistoryTotal = page.total;
    state.mediaRunHistoryPage = page.page;
    renderMediaRunHistory();
  }

  async function showMedia() {
    const [workspace, batches] = await Promise.all([api("/settings/image-workspace"), api("/image-processing/batches")]);
    state.imageBatches = batches;
    state.mediaRunHistoryExpanded = false;
    state.mediaRunHistoryPage = 1;
    if (state.mediaBatchId && !batches.some(batch => batch.id === state.mediaBatchId)) state.mediaBatchId = "";
    const batchOptions = batches.map(batch => `<option value="${batch.id}" ${batch.id === state.mediaBatchId ? "selected" : ""}>${esc(batch.batch_number)} · ${esc(batch.production_date)} · ${batch.package_count} 个运营包</option>`).join("");
    const importPanel = workspace ? `<form id="imageImportForm" class="image-import-panel"><div class="field"><label>生产批次</label><select class="select" id="mediaBatchFilter" name="batch_id" required><option value="">选择批次</option>${batchOptions}</select></div><div class="field"><label>选择文件夹</label><input class="input" type="file" name="folder_files" accept="image/*" webkitdirectory multiple></div><div class="field"><label>选择多张图片</label><input class="input" type="file" name="image_files" accept="image/*" multiple></div><button class="button button-primary" type="submit">${icon("folder-input")} 导入并分类</button><div class="operation-progress" role="status" aria-live="polite"></div></form>` : `<div class="workspace-required"><span>${icon("folder-cog")}</span><div><strong>请先配置图片根目录</strong><p>根目录配置后，系统才能保存频道素材和用户产物。</p></div><button class="button button-primary" data-action="go-image-settings">前往设置</button></div>`;
    const filters = `<div class="media-gallery-filters"><label><span>状态</span><select class="select" id="mediaStatusFilter"><option value="">全部状态</option><option value="complete" ${state.mediaStatus === "complete" ? "selected" : ""}>图片齐全</option><option value="incomplete" ${state.mediaStatus === "incomplete" ? "selected" : ""}>缺图</option></select></label><label><span>语言</span><select class="select" id="mediaLanguageFilter"><option value="">全部语言</option></select></label><label><span>频道</span><select class="select" id="mediaChannelFilter"><option value="">全部频道</option></select></label><button class="button button-secondary" type="button" data-action="reconcile-media-assets">${icon("refresh-cw")} 校准素材关联</button></div>`;
    const mediaAssetsSection = `<section class="section media-assets-section"><div class="media-assets-fixed-panel"><header class="section-head"><div class="section-title"><h2>素材资产</h2></div>${filters}</header><div class="media-batch-progress" id="mediaBatchProgress" hidden></div><div class="media-package-focus" id="mediaPackageFocus" hidden></div><div class="media-gallery-summary" id="mediaGallerySummary">正在读取素材…</div></div><div id="mediaGalleryContent"><div class="loading-inline">素材列表加载中</div></div><div class="pagination" id="mediaGalleryPagination"></div></section>`;
    const runHistory = section("处理历史", '<span id="mediaRunHistorySubtitle"></span>', '<div id="mediaRunHistory"></div><div class="pagination" id="mediaRunHistoryPagination"></div>', '<div id="mediaRunHistoryActions"></div>', true);
    root.innerHTML = `<div class="page-stack media-page">${section("批次图片处理", workspace ? `${esc(workspace.resolved_root)} · 按批次、语言、频道、排期、剧名存储` : "尚未配置图片根目录", importPanel)}${runHistory}${mediaAssetsSection}</div>`;
    renderIcons();
    await loadMediaRunHistory();
    try {
      const [contexts, channels] = await Promise.all([api("/media-assets/contexts"), api("/channels/overview")]);
      state.mediaContexts = contexts;
      state.channels = channels;
      await loadMediaGalleryAssets();
    } catch (error) {
      el("mediaGallerySummary").textContent = "素材列表读取失败";
      el("mediaGalleryContent").innerHTML = empty("素材读取失败", error.message);
      notify(error.message, true);
    }
  }

  async function showSkills() {
    state.skillCategories = await api('/skill-categories');
    const categories = state.skillCategories;
    if (!categories.some(c => c.id === state.skillCategoryId)) state.skillCategoryId = categories[0]?.id;
    const current = categories.find(c => c.id === state.skillCategoryId);
    const production = categories.find(c => c.id === 'package-production');
    if (production) state.workflowRegistry = {versions: production.versions, default_id: production.default_id};
    const admin = auth.current()?.platform_role === 'super_admin';
    const sidebar = categories.map(c => `<button class="skill-category ${c.id === current?.id ? 'is-active' : ''}" data-action="skill-category" data-id="${esc(c.id)}">${icon(c.id === 'package-production' ? 'package' : c.id === 'channel-analysis' ? 'chart-no-axes-combined' : 'folder')}<span><strong>${esc(c.name)}</strong><small>${c.modules ? c.modules.length + " 项规则" : c.versions.length + " 个版本"}</small></span>${icon('chevron-right')}</button>`).join('');
    const rows = (current?.versions || []).map(v => `<tr><td><strong>${esc(v.label)}</strong><span class="cell-sub">修订 ${v.revision}${v.id === current.default_id ? ' · 当前默认' : ''}</span></td><td>${tag(v.status)}</td><td class="skill-change-summary">${esc(v.change_summary || '—')}</td><td><div class="row-actions"><button class="button button-secondary button-small" data-action="catalog-files" data-id="${esc(v.id)}">${current.id === 'package-production' ? '查看 Skills / 差异' : '查看文件'}</button><a class="button button-secondary button-small" href="/api/v3/skill-categories/${encodeURIComponent(current.id)}/versions/${encodeURIComponent(v.id)}/download" download>下载</a>${v.status === 'published' ? v.id === current.default_id ? '<span class="skill-default-badge">'+icon('circle-check')+'当前默认</span>' : `<button class="button button-secondary button-small" data-action="catalog-default" data-id="${esc(v.id)}">设为默认</button>` : admin ? `<button class="button button-primary button-small" data-action="catalog-publish" data-id="${esc(v.id)}">发布版本</button>` : ''}</div></td></tr>`);
    let content = current ? `<header class="skill-category-head"><div><h3>${esc(current.name)}</h3><p>${esc(current.description)}${!current.execution ? ' · 尚未绑定业务执行入口' : ''}</p></div>${admin ? `<button class="button button-primary" data-action="catalog-add-version">${icon('plus')} 添加版本</button>` : ''}</header><p class="skill-version-hint">指定默认版本后，仅之后新建的任务使用该版本；已有任务与成品保留原版本。</p>${current.id === 'channel-analysis' ? '<p class="skill-version-hint">已收录完整 xy-yt-report-v2。频道分析执行链路仍待原流程一致性验收。</p>' : ''}${rows.length ? table(['版本', '状态', '变更说明', '操作'], rows, 780) : empty('尚无版本', '上传包含 SKILL.md 的完整 ZIP，发布后即可指定默认版本。')}` : '';
    if (current?.modules) {
      const moduleRows = current.modules.map(m => `<tr><td><strong>${esc(m.module_name)}</strong><span class="cell-sub mono">${esc(m.skill_code)}</span></td><td>${esc(m.output_description)}</td><td>${m.current_version_number ? 'v' + m.current_version_number : '—'}</td><td>${m.readiness === 'ready' ? tag('ready') : '<span class="tag">待配置</span>'}</td><td><button class="button button-secondary button-small" data-action="initialization-skill-detail" data-id="${esc(m.skill_code)}">管理规则 / 版本</button></td></tr>`);
      content = `<header class="skill-category-head"><div><h3>频道初始化</h3><p>9 项基础规则；初始分析报告、运营参考已由频道分析管理，不重复收录。</p></div></header><p class="skill-version-hint">没有正文的模块保留为待配置。每项规则单独维护版本，发布后供频道初始化使用。</p>${table(['规则模块','输出内容','当前版本','状态','操作'], moduleRows, 780)}`;
    }
    root.innerHTML = `<div class="page-stack">${section('Skills 管理', '按业务分类管理完整技能包、版本与默认选择', `<div class="skill-catalog"><nav class="skill-category-nav" aria-label="技能分类">${sidebar}</nav><div class="skill-category-content">${content}</div></div>`, admin ? `<button class="button button-secondary" data-action="catalog-add-category">${icon('folder-plus')} 新增分类</button>` : '')}</div>`;
    renderIcons();
  }
  async function catalogFiles(id, path = '') {
    state.catalogFileVersionId = id;
    const base = `/skill-categories/${encodeURIComponent(state.skillCategoryId)}/versions/${encodeURIComponent(id)}`;
    const detail = await api(base + query({path: path || null}));
    const chosen = path || detail.files[0];
    if (!path && chosen) return catalogFiles(id, chosen);
    openModal('Skill 版本文件', `<div class="field"><label>文件</label><select class="select" id="catalogFileSelect">${detail.files.map(name => `<option value="${esc(name)}" ${name === chosen ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></div><pre class="skill-source-preview">${esc(detail.content ?? '此文件为二进制资源，请下载完整技能包查看。')}</pre>`);
  }
  function skillVersionForm(skillId, version = {}) {
    return `<form class="form-grid" id="skillVersionForm"><input type="hidden" name="skill_id" value="${esc(skillId)}"><input type="hidden" name="version_id" value="${esc(version.id || "")}"><div class="field field-wide"><label>中文正文</label><textarea class="textarea code-preview" name="body_zh_cn" required>${esc(version.body_zh_cn || "")}</textarea></div><div class="field field-wide"><label>正式执行原文</label><textarea class="textarea code-preview" name="body_original" required>${esc(version.body_original || "")}</textarea></div><div class="field field-wide"><label>变更说明</label><textarea class="textarea" name="change_summary">${esc(version.change_summary || "")}</textarea></div><div class="field field-wide"><label>创建人</label><input class="input" name="created_by" value="${esc(version.created_by || "")}" maxlength="120"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存草稿</button></div></form>`;
  }
  async function skillDetail(id) {
    const skill = await api(`/skills/${id}`), versions = await api(`/skills/${id}/versions`);
    const current = skill.current_version;
    const versionRows = versions.map(version => `<article class="hub-record"><header><div><strong>v${version.version_number}</strong><span class="cell-sub">${fmtUtc(version.created_at)}</span></div>${tag(version.status)}</header><p>${esc(version.change_summary || "未填写变更说明")}</p>${version.status === "draft" ? `<div class="row-actions"><button class="button button-secondary button-small" data-action="edit-skill-version" data-skill-id="${esc(id)}" data-id="${esc(version.id)}">编辑草稿</button><button class="button button-primary button-small" data-action="publish-skill-version" data-skill-id="${esc(id)}" data-id="${esc(version.id)}">发布版本</button></div>` : ""}</article>`).join("");
    openDrawer(skill.name, `<div class="detail-grid"><div class="detail-item"><span>代码</span><strong class="mono">${esc(skill.code)}</strong></div><div class="detail-item"><span>状态</span><strong>${tag(skill.status)}</strong></div><div class="detail-item"><span>分类</span><strong>${esc(skill.category)}</strong></div><div class="detail-item"><span>版本数量</span><strong>${versions.length}</strong></div></div><div class="detail-block"><h3>当前中文正文</h3><pre class="code-preview">${esc(current?.body_zh_cn || "尚未发布版本")}</pre></div><div class="detail-block"><h3>当前原文</h3><pre class="code-preview">${esc(current?.body_original || "尚未发布版本")}</pre></div><div class="detail-block"><header class="settings-subhead"><h3>版本历史</h3><button class="button button-primary button-small" data-action="add-skill-version" data-skill-id="${esc(id)}">${icon("plus")} 新建版本</button></header>${versionRows || `<p class="settings-muted">尚未创建版本</p>`}</div>`);
  }

  async function showLogs() {
    const [events, audits] = await Promise.all([api("/system-events?limit=100"), api("/audit-events?limit=100")]);
    const body = `<div class="segmented"><button class="segment is-active" data-log-tab="status">状态事件 ${events.length}</button><button class="segment" data-log-tab="audit">审计事件 ${audits.length}</button></div><div id="logTable" data-events='${esc(JSON.stringify(events))}' data-audits='${esc(JSON.stringify(audits))}'>${logTable(events, "status")}</div>`;
    root.innerHTML = `<div class="page-stack">${section("系统与审计日志", "所有状态流转、操作审计均读取数据库", `<div class="section-body">${body}</div>`)}</div>`;
  }
  function logTable(items, type) {
    const rows = items.map(item => type === "status" ? `<tr><td>${fmtUtc(item.occurred_at)}</td><td>${esc(item.entity_type)}</td><td class="mono">${shortId(item.entity_id)}</td><td>${tag(item.new_status)}</td><td>${esc(item.reason)}</td><td>${esc(item.actor_type)}</td></tr>` : `<tr><td>${fmtUtc(item.occurred_at)}</td><td>${esc(item.action)}</td><td>${esc(item.entity_type)}</td><td class="mono">${shortId(item.entity_id)}</td><td>${esc(item.change_summary || "—")}</td><td>${esc(item.actor_type)}</td></tr>`);
    return items.length ? table(type === "status" ? ["时间", "实体", "实体 ID", "新状态", "原因", "执行者"] : ["时间", "动作", "实体", "实体 ID", "变更摘要", "执行者"], rows, 900) : empty("暂无日志", "数据库中尚无对应记录。");
  }

  const SETTINGS_TABS = [["workflowVersions", "运营包流程版本", "git-branch"], ["v14", "执行主机", "bot"], ["cadence", "档期配置", "clock-3"], ["dramaTypes", "短剧类型", "list-tree"], ["channelInitialization", "初始化规则", "wand-sparkles"], ["images", "图片目录", "folder-cog"], ["runtime", "运行环境", "server-cog"], ["devices", "设备管理", "monitor-cog"], ["packages", "运行包打包", "package-plus"], ["credentials", "第三方凭证", "key-round"]];

  async function workflowVersionsPanel() {
    const registry = await api('/workflow-versions');
    state.workflowRegistry = registry;
    const admin = auth.current()?.platform_role === 'super_admin';
    const rows = registry.versions.map(v => `<tr><td>${esc(workflowLabel(v))}${v.id === registry.default_id ? ' · 默认' : ''}</td><td>${tag(v.status)}</td><td>${esc(v.change_summary)}</td><td><div class="row-actions"><button class="button button-secondary button-small" data-action="workflow-files" data-id="${esc(v.id)}">查看 Skills / 差异</button><a class="button button-secondary button-small" href="/api/v3/workflow-versions/${encodeURIComponent(v.id)}/download" download>下载整套 Skills</a>${v.status === 'published' ? `<button class="button button-secondary button-small" data-action="workflow-default" data-id="${esc(v.id)}">设为默认</button>` : admin ? `<button class="button button-secondary button-small" data-action="workflow-replace" data-id="${esc(v.id)}">替换草稿 ZIP</button><button class="button button-primary button-small" data-action="workflow-publish" data-id="${esc(v.id)}">发布</button>` : ''}</div></td></tr>`);
    return `<header class="settings-content-head"><div><h2>运营包流程版本</h2><p>每版是一整套 Skills 文件。发布不自动切换默认；已启动任务与已有成品不变。修复已发布版本请上传同名的新修订。</p></div></header>${table(['流程版本', '状态', '变更说明', '操作'], rows, 850)}${admin ? `<form class="form-grid section-body" id="workflowUploadForm"><div class="field"><label>版本名称（例如 V14 / V15）</label><input class="input" name="label" required maxlength="80"></div><div class="field"><label>完整 Skills ZIP</label><input class="input" type="file" name="file" accept=".zip" required></div><div class="field field-wide"><label>变更说明</label><textarea class="textarea" name="change_summary" required></textarea></div><p class="settings-muted field-wide">从现有版本下载整套文件，修改后整体上传。保留根目录 zhiju-workflow.json 及智矩接入入口；提示词、规则、校验脚本均从包内加载。</p><div class="form-actions"><button class="button button-primary" type="submit">上传为新草稿 / 修订</button></div></form>` : ''}`;
  }
  async function workflowSkills(id, skill = '', compare = '') {
    const generation = ++drawerGeneration;
    const base = `/skill-categories/package-production/versions/${encodeURIComponent(id)}`;
    const review = await api(base + query({skill: skill || null, compare_to: compare || null}));
    if (generation !== drawerGeneration) return;
    const versions = state.workflowRegistry?.versions || [];
    const selectedVersion = versions.find(v => v.id === id);
    const options = versions.filter(v => v.id !== id).map(v =>
      `<option value="${esc(v.id)}" ${v.id === compare ? 'selected' : ''}>${esc(workflowLabel(v))}</option>`).join('');
    const buttons = review.skills.map(name => {
      const selected = name === review.skill;
      return `<button type="button" class="button ${selected ? 'button-primary' : 'button-secondary'} button-small" aria-pressed="${selected}" data-action="workflow-skill" data-id="${esc(id)}" data-skill="${esc(name)}" data-compare="${esc(compare)}">${esc(name)}</button>`;
    }).join('');
    const comparison = compare ? `<section class="detail-block"><h3>Skill 正文差异</h3>${review.compared_skill
      ? `<p>对照 Skill：${esc(review.compared_skill)}</p>${review.diff ? `<pre class="skill-source-preview">${esc(review.diff)}</pre>` : '<p>两版正文相同。</p>'}`
      : '<p>对照版本中没有对应的 Skill。</p>'}</section>` : '';
    const comparisonOnly = review.comparison_only.length
      ? `<p class="settings-muted">仅对照版本包含：${esc(review.comparison_only.join('、'))}</p>` : '';
    openDrawer(selectedVersion ? `${workflowLabel(selectedVersion)} · Skills` : '运营包 Skills', `
      <div class="field"><label for="workflowSkillCompare">对照版本</label><select id="workflowSkillCompare" class="select" data-workflow-compare data-id="${esc(id)}" data-skill="${esc(review.skill)}"><option value="">不对照</option>${options}</select></div>
      <section class="detail-block"><h3>本版 Skills（${review.skills.length}）</h3><div class="workflow-skill-list">${buttons}</div>${comparisonOnly}</section>
      <section class="detail-block"><h3>${esc(review.skill)} · 正文</h3><pre class="skill-source-preview">${esc(review.content)}</pre></section>${comparison}`);
  }
  function settingsLayout(body) {
    const tabs = SETTINGS_TABS.map(([key, name, iconName]) => `<button class="settings-tab ${state.settingsTab === key ? "is-active" : ""}" data-settings-tab="${key}">${icon(iconName)}<span>${name}</span></button>`).join("");
    return `<div class="settings-layout"><aside class="settings-tabs">${tabs}</aside><div class="settings-content">${body}</div></div>`;
  }
  function settingValue(name, value, mono = false) {
    return `<div class="setting-value"><span>${esc(name)}</span><strong class="${mono ? "mono" : ""}">${esc(value ?? "—")}</strong></div>`;
  }
  const EXECUTOR_MODEL_OPTIONS = ["gpt-6.1-sol", "gpt-6.2-sol"];
  const CUSTOM_EXECUTOR_MODEL = "__custom__";

  function v14SettingsForm(config = {}, { modal = false } = {}) {
    const models = [...new Set([config.default_model, ...(config.available_models || []), ...EXECUTOR_MODEL_OPTIONS].filter(Boolean))];
    const heading = modal ? "" : `<header class="settings-content-head"><div><h2>运营包执行主机设置</h2></div></header>`;
    return `${heading}
      <form id="v14SettingsForm" class="form-grid executor-settings-form">
        <div class="field">
          <label for="executorHostId">执行主机设备 ID</label>
          <input class="input mono" id="executorHostId" name="host_id" value="${esc(config.host_id || auth.current()?.device?.id || "")}" required maxlength="36">
        </div>
        <div class="field">
          <label for="executorAccountProfile">本机账号配置名</label>
          <input class="input" id="executorAccountProfile" name="account_profile" value="${esc(config.account_profile || "current")}" required>
        </div>
        <div class="field">
          <label for="executorDefaultModel">模型</label>
          <select class="select mono" id="executorDefaultModel" name="default_model" required aria-describedby="executorModelHelp">
            <option value="" disabled ${config.default_model ? "" : "selected"}>选择模型</option>
            ${models.map(model => `<option value="${esc(model)}" ${model === config.default_model ? "selected" : ""}>${esc(model)}</option>`).join("")}
            <option value="${CUSTOM_EXECUTOR_MODEL}">手动输入模型</option>
          </select>
          <label for="executorCustomModel" id="executorCustomModelLabel" hidden>自定义模型名</label>
          <input class="input mono" id="executorCustomModel" name="custom_model" hidden disabled>
          <span class="field-help" id="executorModelHelp">执行账号需有模型使用权限。</span>
        </div>
        <div class="field">
          <label for="executorScheduleKind">默认排期剧种</label>
          <select class="select" id="executorScheduleKind" name="default_schedule_drama_kind">${dramaKindOptions(config.default_schedule_drama_kind || "ai_live_action")}</select>
          <span class="field-help">排期时可临时选择其他剧种。</span>
        </div>
        <div class="field field-wide executor-settings-material">
          <label for="executorChannelsFile">频道材料 JSON</label>
          <input class="input" id="executorChannelsFile" type="file" name="channels_file" accept="application/json,.json" ${config.channel_inputs ? "" : "required"}>
          <span class="field-help">${config.channel_inputs ? "已配置，重新上传可替换。材料按频道内部 ID 对应。" : "上传按频道内部 ID 对应的材料。"}</span>
        </div>
        <div class="form-actions executor-settings-actions">
          <p class="settings-muted">配置保存到当前公司，供新运行使用。Codex 凭据保存在执行主机。</p>
          <div class="executor-settings-buttons">
            <button class="button button-secondary" type="button" data-action="v14-authorize">授权本机执行并下载配置</button>
            <button class="button button-primary" type="submit">保存执行配置</button>
          </div>
        </div>
      </form>`;
  }
  async function showV14Settings() {
    state.v14Config = await api("/v14/settings");
    openModal("执行主机设置", v14SettingsForm(state.v14Config || {}, { modal: true }));
  }
  function deviceForm(device = {}) {
    const value = (key, fallback = "") => esc(device[key] ?? fallback);
    return `<form class="form-grid" id="deviceForm"><div class="field"><label>设备标识</label><input class="input mono" name="device_key" required maxlength="120" value="${value("device_key")}" placeholder="fleet:m4-2"></div><div class="field"><label>显示名称</label><input class="input" name="name" required maxlength="120" value="${value("name")}"></div><div class="field"><label>运营别名</label><input class="input" name="alias" maxlength="120" value="${value("alias")}"></div><div class="field"><label>Hostname</label><input class="input mono" name="hostname" required maxlength="255" value="${value("hostname")}" placeholder="M4-2.local"></div><div class="field"><label>设备角色</label><select class="select" name="device_role"><option value="builder" ${device.device_role === "builder" ? "selected" : ""}>代码机</option><option value="studio" ${device.device_role === "studio" ? "selected" : ""}>Studio</option><option value="worker" ${!device.device_role || device.device_role === "worker" ? "selected" : ""}>生产设备</option></select></div><div class="field"><label>状态</label><select class="select" name="status"><option value="active" ${!device.status || device.status === "active" ? "selected" : ""}>启用</option><option value="inactive" ${device.status === "inactive" ? "selected" : ""}>停用</option><option value="retired" ${device.status === "retired" ? "selected" : ""}>退役</option></select></div><div class="field"><label>登录用户</label><input class="input mono" name="login_user" maxlength="120" value="${value("login_user")}"></div><div class="field"><label>操作系统</label><input class="input" name="os_type" required maxlength="40" value="${value("os_type", "macOS")}"></div><div class="field"><label>雷电地址</label><input class="input mono" name="thunderbolt_address" maxlength="45" value="${value("thunderbolt_address")}"></div><div class="field"><label>局域网地址</label><input class="input mono" name="lan_address" maxlength="45" value="${value("lan_address")}"></div><div class="field field-wide"><label>SSH 密钥路径</label><input class="input mono" name="ssh_key_path" maxlength="500" value="${value("ssh_key_path")}"></div><div class="field field-wide"><label>设备用途</label><input class="input" name="purpose" maxlength="255" value="${value("purpose")}"></div><input type="hidden" name="ip_address" value="${value("ip_address")}"><input type="hidden" name="ssh_address" value="${value("ssh_address")}"><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存设备</button></div></form>`;
  }
  function cadenceTemplateForm(template) {
    const count = template.daily_publish_count;
    const slots = [...template.slots].sort((a, b) => a.slot_number - b.slot_number);
    return `<form class="cadence-template-form" data-cadence-count="${count}"><header><div><h3>每日 ${count} 更</h3><span>当地视频发布时间</span></div><button class="button button-primary button-small" type="submit">${icon("save")} 保存</button></header><div class="cadence-template-slots">${slots.map(slot => `<div class="cadence-template-slot"><strong>档位 ${slot.slot_number}</strong><div class="field"><label>视频时间</label><input class="input" type="time" name="slot_${slot.slot_number}_time" value="${String(slot.local_video_time).slice(0, 5)}" required></div><div class="field"><label>档位类型</label><select class="select" name="slot_${slot.slot_number}_type"><option value="aux" ${slot.slot_type === "aux" ? "selected" : ""}>辅档</option><option value="main" ${slot.slot_type === "main" ? "selected" : ""}>主档</option></select></div><div class="field"><label>社群发布延迟</label><div class="input-suffix"><input class="input" type="number" name="slot_${slot.slot_number}_offset" value="${slot.engagement_offset_minutes}" min="0" max="1440" required><span>分钟</span></div></div></div>`).join("")}</div></form>`;
  }
  function channelDramaTypeForm(item = {}) {
    const editing = Boolean(item.id);
    return `<form class="form-grid" id="channelDramaTypeForm"><input type="hidden" name="type_id" value="${esc(item.id || "")}"><div class="field"><label>稳定编码</label><input class="input mono" name="code" value="${esc(item.code || "")}" required maxlength="80" ${editing ? "disabled" : ""}></div><div class="field"><label>显示名称</label><input class="input" name="name" value="${esc(item.name || "")}" required maxlength="120"></div><div class="field field-wide"><label>业务说明</label><textarea class="textarea" name="description">${esc(item.description || "")}</textarea></div><div class="field"><label>排序</label><input class="input" type="number" name="sort_order" value="${Number(item.sort_order || 0)}" min="0" required></div><div class="field"><label>状态</label><select class="select" name="status"><option value="active" ${item.status !== "disabled" ? "selected" : ""}>启用</option><option value="disabled" ${item.status === "disabled" ? "selected" : ""}>停用</option></select></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存类型</button></div></form>`;
  }
  async function showSettings() {
    if (!auth.current()?.tenant_id) {
      await loadView("accounts");
      return;
    }
    let body;
    if (state.settingsTab === "workflowVersions") {
      body = `<header class="settings-content-head"><div><h2>运营包流程版本</h2><p>版本管理已统一到 Skills → 运营包生产。</p></div><button class="button button-primary" data-action="workflow-settings">管理 Skills 版本</button></header>`;
    } else if (state.settingsTab === "v14") {
      state.v14Config = await api("/v14/settings");
      body = v14SettingsForm(state.v14Config || {});
    } else if (state.settingsTab === "cadence") {
      const templates = await api("/cadence-templates");
      state.cadenceTemplates = templates;
      body = `<header class="settings-content-head"><div><h2>档期配置</h2><p>统一维护1更至5更的当地视频时间、主辅档及社群发布间隔；单更仅使用主档。</p></div></header><div class="cadence-template-list">${templates.map(cadenceTemplateForm).join("")}</div>`;
    } else if (state.settingsTab === "dramaTypes") {
      const items = await api("/settings/channel-drama-types?include_disabled=true");
      state.channelDramaTypes = items;
      const rows = items.map(item => `<tr><td><span class="cell-main">${esc(item.name)}</span><span class="cell-sub mono">${esc(item.code)}</span></td><td>${esc(item.description || "—")}</td><td>${item.sort_order}</td><td>${tag(item.status)}</td><td><button class="button button-secondary button-small" data-action="edit-channel-drama-type" data-id="${item.id}">编辑</button></td></tr>`);
      body = `<header class="settings-content-head"><div><h2>频道短剧类型</h2><p>维护频道可选择的男频、女频、AI 等运营类型；停用不会删除频道已有数据。</p></div><button class="button button-primary" data-action="add-channel-drama-type">${icon("plus")} 新增类型</button></header>${items.length ? table(["类型", "说明", "排序", "状态", ""], rows, 760) : empty("还没有短剧类型", "新增后可在频道详情中选择。", "add-channel-drama-type", "新增类型")}`;
    } else if (state.settingsTab === "channelInitialization") {
      const rules = await api("/settings/channel-initialization-rules");
      const rows = rules.map(item => `<tr><td><span class="cell-main">${esc(item.module_name)}</span><span class="cell-sub mono">${esc(item.module_key)}</span></td><td>${esc(item.output_description)}</td><td class="mono">${esc(item.skill_code)}</td><td>${item.current_version_number ? `v${item.current_version_number}` : "—"}</td><td>${item.readiness === "ready" ? tag("ready") : item.readiness === "missing_skill" ? tag("missing") : tag("draft")}</td></tr>`);
      const ready = rules.filter(item => item.readiness === "ready").length;
      body = `<header class="settings-content-head"><div><h2>频道初始化规则</h2><p>初始化生成只使用当前已发布版本；模板正文与版本在 Skills 中维护。</p></div><button class="button button-primary" data-action="go-initialization-skills">${icon("arrow-right")} 进入 Skills</button></header><div class="setting-grid">${settingValue("模块总数", rules.length)}${settingValue("已就绪", ready)}${settingValue("待配置", rules.length - ready)}</div>${table(["初始化模块", "输出内容", "Skill 代码", "当前版本", "状态"], rows, 900)}`;
    } else if (state.settingsTab === "images") {
      const workspace = await api("/settings/image-workspace");
      const defaultRoot = `tenants/${auth.current().tenant_id}/images`;
      body = `<header class="settings-content-head"><div><h2>图片目录</h2><p>目录以服务端 ZHJ_SHARED_ROOT 为根，必须以 tenants/当前公司ID/ 开头；云端上传保存在服务器，不是浏览器所在电脑。</p></div></header><form id="imageWorkspaceForm" class="workspace-settings-form"><div class="field"><label>根目录</label><input class="input mono" name="root_path" value="${esc(workspace?.root_path || defaultRoot)}" required maxlength="1000"></div><button class="button button-primary" type="submit">${icon("save")} 保存目录</button></form>${workspace ? `<div class="setting-grid">${settingValue("服务端解析路径", workspace.resolved_root, true)}${settingValue("系统素材（不随产物清理）", workspace.persistent_root, true)}${settingValue("用户产物（可重新生成）", workspace.output_root, true)}</div>` : ""}`;
    } else if (state.settingsTab === "runtime") {
      const data = await api("/settings/runtime");
      const environmentSwitch = data.can_switch_environment ? `<section class="environment-switch-panel"><div><strong>数据库环境</strong><span>代码机可直接切换；切换后立即影响后续读取和写入，重启后按本机启动配置连接。</span></div><div class="environment-segmented" role="group" aria-label="数据库环境"><button class="environment-segment ${data.environment === "development" ? "is-active" : ""}" data-action="switch-database-environment" data-environment="development" ${data.environment === "development" ? "disabled" : ""}>开发环境</button><button class="environment-segment ${data.environment === "production" ? "is-active is-production" : ""}" data-action="switch-database-environment" data-environment="production" ${data.environment === "production" ? "disabled" : ""}>生产环境</button></div></section>` : "";
      body = `<header class="settings-content-head"><div><h2>运行环境</h2><p>当前进程、数据库和本机运行信息，只展示真实运行状态。</p></div>${tag(data.database_ok ? "active" : "failed")}</header>${environmentSwitch}<div class="setting-grid">${settingValue("系统", `${data.system} ${data.version}`)}${settingValue("当前数据库环境", data.environment === "production" ? "生产环境" : "开发环境")}${settingValue("启动模式", data.base_environment)}${settingValue("设备角色", data.device_role)}${settingValue("SSE 中心", data.realtime_hub_url, true)}${settingValue("Web 服务", `${data.host}:${data.port}`, true)}${settingValue("MySQL", `${data.database_host}:${data.database_port}/${data.database_name}`, true)}${settingValue("当前设备", data.hostname)}${settingValue("操作系统", data.operating_system)}${settingValue("处理器架构", data.architecture)}${settingValue("Python", data.python_version, true)}${settingValue("项目目录", data.project_root, true)}${settingValue("运营包产物目录", data.artifact_root, true)}</div>`;
    } else if (state.settingsTab === "devices") {
      const devices = await api("/devices");
      state.devices = devices;
      const rows = devices.map(device => `<tr><td><span class="cell-main">${esc(device.alias || device.name)}</span><span class="cell-sub mono">ID：${esc(device.id)}</span><span class="cell-sub mono">标识：${esc(device.device_key)}</span></td><td><span class="cell-main mono">${esc(device.hostname)}</span><span class="cell-sub">${esc(device.login_user || "—")}</span></td><td>${tag(device.device_role)}</td><td><span class="cell-main mono">${esc(device.thunderbolt_address || "—")}</span><span class="cell-sub mono">${esc(device.lan_address || "—")}</span></td><td>${esc(device.purpose || "—")}</td><td>${tag(device.status)}</td><td>${fmtUtc(device.last_seen_at)}</td><td><button class="button button-secondary button-small" data-action="edit-device" data-id="${device.id}">编辑</button></td></tr>`);
      body = `<header class="settings-content-head"><div><h2>平台设备总表</h2><p>平台登记设备的运维配置（非 AI Worker）；设备 ID 和状态与客户访问绑定共用同一设备记录。</p></div><div class="row-actions"><button class="button button-secondary" data-action="register-current-device">${icon("monitor-up")} 登记当前设备</button><button class="button button-primary" data-action="add-device">${icon("plus")} 新增设备</button></div></header>${devices.length ? table(["设备", "主机名 / 用户", "当前运行角色", "雷电 / 局域网", "用途", "状态", "最后在线", ""], rows, 1120) : empty("还没有登记设备", "先新增设备，运行包才能在对应电脑上自动识别并启动。", "add-device", "新增设备")}`;
    } else if (state.settingsTab === "packages") {
      const [packages, appIcon] = await Promise.all([api("/runtime-packages"), api("/settings/app-icon")]);
      const currentPackage = packages[0];
      const rows = packages.map(item => {
        const download = item.id === currentPackage?.id && item.status === "succeeded"
          ? `<a class="button button-secondary button-small" href="/api/v3/runtime-packages/${encodeURIComponent(item.id)}/download">${icon("download")} 下载当前版本</a>`
          : `<span class="cell-sub">${item.status === "failed" ? esc(item.error_message || "构建失败") : "仅保留系统记录"}</span>`;
        return `<tr><td><span class="cell-main mono">${esc(item.version)}</span><span class="cell-sub">构建号 ${item.build_number}</span></td><td>${tag(item.status)}</td><td>${esc(item.target_environment)}</td><td>${item.file_count}</td><td>${item.size_bytes ? `${(item.size_bytes / 1048576).toFixed(2)} MB` : "—"}</td><td>${fmtUtc(item.completed_at || item.started_at)}</td><td>${download}</td></tr>`;
      });
      const iconPanel = `<section class="app-icon-panel"><img src="${esc(appIcon.preview_url)}" alt="当前智矩应用图标"><div class="app-icon-copy"><h3>应用图标</h3><p>当前来源：${appIcon.source_type === "custom" ? "自定义上传" : "系统默认"} · 更新于 ${fmtUtc(appIcon.applied_at)}</p><p class="mono">${esc(appIcon.desktop_app_path)}</p><form id="appIconForm" class="app-icon-form"><input class="input" type="file" name="icon_file" accept="image/png,image/jpeg" required><button class="button button-primary" type="submit">${icon("upload")} 上传并应用</button><button class="button button-secondary" type="button" data-action="restore-default-icon">恢复默认图标</button></form><span class="settings-muted">请选择至少 512×512 的正方形 PNG 或 JPEG，最大 10 MB。系统会自动生成透明圆角、安全边距和桌面阴影。</span></div></section>`;
      const supportedIconPanel = state.deployment === "cloud"
        ? `<section class="app-icon-panel"><p class="settings-muted">云端不支持修改 macOS 桌面图标，请在本机应用中操作；频道 Logo 和运营图片仍可上传。</p></section>`
        : iconPanel;
      body = `<header class="settings-content-head"><div><h2>运行包打包</h2><p>构建不含业务数据和密钥的仅代码生产运行包；所有运行包固定为 production。</p></div><button class="button button-primary" data-action="build-runtime-package">${icon("package-plus")} 构建生产运行包</button></header>${supportedIconPanel}<div class="settings-subhead"><h3>构建历史</h3></div>${packages.length ? table(["版本", "状态", "目标环境", "文件", "大小", "完成时间", "下载"], rows, 980) : empty("还没有运行包", "点击构建后，只保留版本和构建结果记录。", "build-runtime-package", "构建生产运行包")}`;
    } else {
      const [integrations, googleAccounts, oauthGrants, youtubeOAuth] = await Promise.all([
        api("/integrations"),
        api("/accounts"),
        api("/oauth-grants"),
        api("/settings/youtube-oauth").catch(error => {
          if (error.status === 501) return { unavailable: true, configured: false, can_manage: false, legacy_file_available: false };
          throw error;
        }),
      ]);
      const integrationCards = await Promise.all(integrations.map(async integration => {
        const accounts = await api(`/integrations/${integration.id}/accounts`);
        const accountCards = await Promise.all(accounts.map(async account => {
          const credentials = await api(`/integration-accounts/${account.id}/credentials`);
          const credentialRows = credentials.map(item => `<div class="credential-row"><div><strong>${esc(item.credential_type)}</strong><span class="mono">${esc(item.secret_reference)}</span></div>${tag(item.status)}</div>`).join("");
          return `<div class="integration-account"><div class="integration-account-head"><div><strong>${esc(account.display_name)}</strong><span>${esc(account.external_account_id || account.account_key)}</span></div>${tag(account.status)}</div>${credentialRows || `<p class="settings-muted">尚未登记凭证引用</p>`}<button class="button button-secondary button-small" data-action="add-credential" data-id="${account.id}">${icon("key-round")} 添加凭证引用</button></div>`;
        }));
        return `<section class="integration-card"><header><div><h3>${esc(integration.name)}</h3><p>${esc(integration.provider_type)} · ${esc(integration.code)}</p></div>${tag(integration.status)}</header>${accountCards.join("") || `<p class="settings-muted">尚未绑定账号</p>`}<button class="button button-secondary button-small" data-action="add-integration-account" data-id="${integration.id}">${icon("user-plus")} 添加账号</button></section>`;
      }));
      const youtubeRows = googleAccounts.map(account => `<div class="credential-row"><div><strong>${esc(account.nickname)}</strong><span>${esc(account.google_email)} · ${oauthGrants.filter(grant => grant.account_id === account.id).length} 个授权</span></div>${tag(account.authorization_status)}</div>`).join("");
      const clientDetails = youtubeOAuth.unavailable
        ? `<p class="settings-muted">云端 YouTube OAuth 尚未接入；其他第三方凭证可继续正常管理。</p>`
        : youtubeOAuth.configured
          ? `<div class="credential-row"><div><strong>Google OAuth 客户端</strong><span>${esc(youtubeOAuth.project_id || "未命名项目")} · ${esc(youtubeOAuth.client_type || "—")}</span><span class="mono">${esc(youtubeOAuth.redirect_uri || "—")}</span><span class="mono">${esc(youtubeOAuth.credential_ref || "—")}</span></div>${tag("active")}</div>`
          : `<p class="settings-muted">尚未导入 Google OAuth 客户端凭证</p>`;
      const importButton = youtubeOAuth.can_manage && youtubeOAuth.legacy_file_available ? `<button class="button button-secondary button-small" data-action="import-legacy-youtube-oauth">${icon("download")} ${youtubeOAuth.configured ? "重新导入旧版凭证" : "导入旧版凭证"}</button>` : "";
      body = `<header class="settings-content-head"><div><h2>第三方凭证</h2><p>统一管理外部服务账号与 Secret 引用，不保存或显示密钥明文。</p></div><button class="button button-primary" data-action="add-integration">${icon("plus")} 新增服务</button></header><div class="integration-grid"><section class="integration-card"><header><div><h3>YouTube OAuth</h3><p>Google OAuth 客户端、主账号与频道授权</p></div>${tag(youtubeOAuth.configured ? "active" : "pending")}</header>${clientDetails}${importButton}${youtubeRows || `<p class="settings-muted">尚未登记 YouTube 授权账号</p>`}</section>${integrationCards.join("")}</div>`;
    }
    root.innerHTML = `<div class="page-stack">${settingsLayout(body)}</div>`;
  }
  function integrationForm() {
    return `<form class="form-grid" id="integrationForm"><div class="field"><label>服务代码</label><input class="input mono" name="code" required placeholder="feishu / telegram / deepseek"></div><div class="field"><label>服务名称</label><input class="input" name="name" required placeholder="飞书"></div><div class="field field-wide"><label>提供方类型</label><input class="input" name="provider_type" required placeholder="api / oauth / bot"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存服务</button></div></form>`;
  }
  function integrationAccountForm(integrationId) {
    return `<form class="form-grid" id="integrationAccountForm"><input type="hidden" name="integration_id" value="${esc(integrationId)}"><div class="field"><label>账号稳定标识</label><input class="input mono" name="account_key" required></div><div class="field"><label>显示名称</label><input class="input" name="display_name" required></div><div class="field field-wide"><label>外部账号 ID</label><input class="input mono" name="external_account_id"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存账号</button></div></form>`;
  }
  function credentialForm(accountId) {
    return `<form class="form-grid" id="credentialForm"><input type="hidden" name="account_id" value="${esc(accountId)}"><div class="field"><label>凭证类型</label><input class="input mono" name="credential_type" required placeholder="oauth / bot_token / api_key"></div><div class="field field-wide"><label>Secret 引用</label><input class="input mono" name="secret_reference" required placeholder="keychain://zhiju/feishu/main"></div><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存引用</button></div></form>`;
  }

  const cidFields = [
    ["video_id", "视频 ID", "*视频ID/Video ID"],
    ["channel_id", "频道 ID", "*频道ID/Channel ID"],
    ["video_title", "视频标题", "视频标题/Video title"],
    ["claimant", "版权方", "*版权冲突方/Copyright claimant"],
    ["series", "短剧名", "*短剧名/Series name"],
  ];
  function cidPreviewCells(row, index, busy) {
    return row.values.map((value, field) => {
      const label = cidFields[field][1];
      const copy = value ? `<button type="button" class="xiaowu-cell-copy" data-action="xiaowu-copy" data-value="${esc(value)}" data-label="${label}" title="复制${label}">${esc(value)}</button>` : "—";
      const edit = field === 4 ? ` <button type="button" class="xiaowu-text-button" data-action="xiaowu-cid-edit" data-index="${index}" ${busy ? "disabled" : ""}>编辑</button>` : "";
      return `<td>${copy}${edit}</td>`;
    }).join("");
  }
  let cidEditorChannels = [];
  function cidVideoId(link) {
    const url = new URL(link.includes("://") ? link : `https://${link}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    const host = url.hostname.toLowerCase();
    const [route, pathId] = url.pathname.split("/").filter(Boolean);
    if (host === "youtu.be") return route || "";
    if (!/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host)) return "";
    if (url.pathname === "/watch") return url.searchParams.get("v") || "";
    return ["shorts", "embed", "live"].includes(route) ? pathId || "" : "";
  }
  function cidChannelOptions(channels, search = "", selected = "") {
    const query = search.trim().toLowerCase();
    const visible = channels.filter(channel =>
      [channel.display_name, channel.original_name, channel.operational_name, channel.default_language]
        .some(value => value?.toLowerCase().includes(query))
    );
    const placeholder = visible.length ? "请选择频道" : "没有匹配的频道";
    return `<option value="">${placeholder}</option>` + visible.map(channel =>
      `<option value="${esc(channel.channel_id)}" ${channel.channel_id === selected ? "selected" : ""}>${esc(channel.display_name)}</option>`
    ).join("");
  }
  async function openCidRecordEditor(index) {
    if (state.xiaowuBusy.cid) return;
    const row = index === undefined ? null : state.xiaowuPreviews.cid?.rows[index];
    if (index !== undefined && !row) return;
    if (!row) {
      const revision = auth.capture(), generation = modalGeneration;
      const channels = await api("/channels/overview", { expectedRevision: revision });
      if (!auth.isCurrent(revision) || generation !== modalGeneration ||
          state.view !== "xiaowuSync" || state.xiaowuKind !== "cid" || state.xiaowuBusy.cid) return;
      cidEditorChannels = channels.filter(channel => /^UC[A-Za-z0-9_-]{22}$/.test(channel.youtube_channel_id));
    }
    const fields = row ? [cidFields[4]] : cidFields.slice(2);
    const sourceFields = row ? `<input type="hidden" name="index" value="${index}">` : `
      <div class="field field-wide"><label for="xiaowuCid-video-link">视频链接</label>
        <input class="input" name="video_link" id="xiaowuCid-video-link" inputmode="url" placeholder="粘贴 YouTube 视频链接" required>
      </div>
      <div class="field field-wide"><label for="xiaowuCid-channel-search">筛选频道</label>
        <input class="input" id="xiaowuCid-channel-search" type="search" placeholder="输入频道名称">
      </div>
      <div class="field field-wide"><label for="xiaowuCid-channel">频道</label>
        <select class="select" name="channel_key" id="xiaowuCid-channel" required>${cidChannelOptions(cidEditorChannels)}</select>
      </div>`;
    openModal(row ? "编辑短剧名" : "人工添加版权记录", `<form class="form-grid" id="xiaowuCidForm">
      ${sourceFields}
      ${fields.map(([key, label]) => `<div class="field field-wide"><label for="xiaowuCid-${key}">${label}</label><input class="input" name="${key}" id="xiaowuCid-${key}" value="${row ? esc(row.values[4]) : ""}" ${key === "video_title" ? "" : "required"}></div>`).join("")}
      <div class="form-actions"><button type="button" class="button button-secondary" data-close-modal>取消</button><button type="submit" class="button button-primary">${row ? "保存短剧名" : "添加到预览"}</button></div>
    </form>`);
  }
  function saveCidRecord(data) {
    if (state.xiaowuBusy.cid) return;
    const series = data.series.trim();
    if (!series) throw new Error("请填写短剧名");
    const preview = state.xiaowuPreviews.cid || {
      kind: "cid", file_count: 0, headers: cidFields.map(field => field[2]),
      rows: [], legacy: { rows: [] },
    };
    if (data.index !== undefined) {
      const row = preview.rows[Number(data.index)];
      if (!row) return;
      const matching = preview.rows.find(other => other !== row && other.values[0] === row.values[0] && !other.issues.length);
      row.series = row.values[4] = series;
      row.issues = row.issues.filter(issue => !["短剧名为空", "未找到唯一的剧库短剧名，请人工核对", "同一视频的频道 ID 或短剧名不一致"].includes(issue));
      if (matching && (matching.values[1] !== row.values[1] || matching.values[4] !== series)) {
        row.issues.push("同一视频的频道 ID 或短剧名不一致");
      }
      for (const index of row.legacy_indices) {
        const legacy = preview.legacy.rows[index];
        legacy.values[2] = series;
        legacy.issues = legacy.issues.filter(issue => issue !== "片单名为空");
      }
      if (matching && !row.issues.length) {
        const indices = [...matching.legacy_indices, ...row.legacy_indices].sort((a, b) => a - b);
        matching.values[3] = [...new Set(indices.map(index => preview.legacy.rows[index].values[4]))].join(",");
        matching.values[2] ||= row.values[2];
        matching.legacy_indices = indices;
        preview.rows.splice(Number(data.index), 1);
      }
    } else {
      const link = data.video_link.trim();
      let videoId;
      try { videoId = cidVideoId(link); } catch { videoId = ""; }
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) throw new Error("请填写有效的 YouTube 视频链接");
      const channel = cidEditorChannels.find(item => item.channel_id === data.channel_key);
      if (!channel) throw new Error("请从列表中选择频道");
      const channelId = channel.youtube_channel_id;
      const videoTitle = data.video_title.trim(), claimant = data.claimant.trim();
      if (!claimant) throw new Error("请填写版权方");
      const values = [videoId, channelId, videoTitle, claimant, series];
      const existing = preview.rows.find(row => row.values[0] === videoId && !row.issues.length);
      if (existing && (existing.values[1] !== channelId || existing.values[4] !== series)) {
        throw new Error("同一视频的频道 ID 或短剧名与预览不一致");
      }
      const index = preview.legacy.rows.length;
      const source = { file: "人工添加", issues: [] };
      if (existing) {
        const claims = existing.legacy_indices.map(i => preview.legacy.rows[i].values[4]);
        if (!claims.includes(claimant)) existing.values[3] += "," + claimant;
        existing.values[2] ||= values[2];
        existing.legacy_indices.push(index);
      } else {
        preview.rows.push({ ...source, values, legacy_indices: [index] });
      }
      preview.legacy.rows.push({ ...source, values: ["", "", series, (link.includes("://") ? link : `https://${link}`), claimant, ""] });
    }
    preview.total = preview.rows.length;
    preview.issue_count = preview.rows.filter(row => row.issues.length).length;
    preview.legacy.issue_count = preview.legacy.rows.filter(row => row.issues.length).length;
    state.xiaowuPreviews.cid = preview;
    closeModal();
    showXiaowuSync();
    notify(data.index === undefined ? "版权记录已添加" : "短剧名已保存");
  }

  function showXiaowuSync() {
    const kind=state.xiaowuKind, binding=kind==='binding';
    const preview=state.xiaowuPreviews[kind], files=state.xiaowuFiles[kind], busy=state.xiaowuBusy[kind];
    const legacy=preview?.legacy;
    const exportButton=(label, isLegacy=false) => {
      const blocked=busy || (isLegacy ? !legacy || legacy.issue_count : preview.issue_count);
      return `<button type="button" class="button button-${isLegacy?'secondary':'primary'}" data-action="xiaowu-export" ${isLegacy?'data-template="legacy"':''} ${blocked?'disabled':''}>${icon('download')} ${label}</button>`;
    };
    const copyCards=[['合同编号','DM-2609LLJ153'],['公司名称','上海诣星智能科技有限公司']].map(([label,value])=>`<button type="button" class="xiaowu-copy-card" data-action="xiaowu-copy" data-value="${esc(value)}" data-label="${label}" aria-label="复制${label}：${esc(value)}"><span class="xiaowu-copy-label">${label}</span><strong>${esc(value)}</strong><span class="xiaowu-copy-hint">${icon('copy')} 点击复制</span></button>`).join('');
    const addCid = binding ? "" : `<button type="button" class="button button-secondary" data-action="xiaowu-cid-add" ${busy ? "disabled" : ""}>${icon("plus")} 人工添加</button>`;
    const body=preview ? `<div class="xiaowu-preview-summary"><div><h3>数据预览 <span>${preview.total} 条</span></h3><p class="${preview.issue_count?'xiaowu-error':'settings-muted'}">${preview.file_count} 个文件 · ${preview.issue_count ? `${preview.issue_count} 条需要核对，${binding?'暂不能导出':'暂不能下载剧老板版'}` : '全部通过，可以下载'}</p>${!binding ? `<p class="settings-muted">点击字段复制。编辑与人工添加保存在当前预览，重新汇总会重置。</p>` : ""}${legacy?.issue_count ? `<p class="xiaowu-error">旧版有 ${legacy.issue_count} 条记录缺少片单名、视频链接或禁播方</p>` : ''}</div><div class="xiaowu-export-actions">${addCid}${exportButton(binding?'下载 Excel':'下载剧老板版')}${legacy?exportButton('下载旧版',true):''}</div></div>${table(['来源',...preview.headers,'匹配 / 核对结果'],preview.rows.map((row,index)=>`<tr><td>${esc(row.file)}${row.line ? `<br><span class="settings-muted">第 ${row.line} 行</span>` : ""}</td>${binding ? row.values.map(value=>`<td>${esc(value)}</td>`).join('') : cidPreviewCells(row,index,busy)}<td class="${row.issues.length?'xiaowu-error':''}">${esc(row.issues.length?row.issues.join('；'):(row.source || '已汇总'))}</td></tr>`),binding?1100:1500)}` : `<div class="xiaowu-preview-empty">${icon('table-2')}<div><strong>预览将在这里显示</strong><p>选择文件并${binding?'匹配':'汇总'}后，核对数据，再下载登记表。</p></div>${addCid}</div>`;
    root.innerHTML=`<div class="page-stack xiaowu-workspace"><div class="xiaowu-reference">${copyCards}</div><section class="section"><header class="xiaowu-head"><div><h2>同步小五</h2><p>整理登记文件，核对后导出 Excel</p></div><span class="xiaowu-flow">上传文件 <span>→</span> 核对预览 <span>→</span> 下载表格</span></header><div class="xiaowu-tabs" role="tablist" aria-label="登记类型">${[['binding','视频绑定','file-check-2'],['cid','解 CID','files']].map(([key,label,glyph])=>`<button type="button" role="tab" aria-selected="${kind===key}" aria-controls="xiaowuPanel" id="xiaowuTab-${key}" class="xiaowu-tab ${kind===key?'is-active':''}" data-action="xiaowu-tab" data-kind="${key}">${icon(glyph)}${label}</button>`).join('')}</div><div id="xiaowuPanel" role="tabpanel" aria-labelledby="xiaowuTab-${kind}"><form id="xiaowuUploadForm" class="xiaowu-upload"><div class="xiaowu-upload-heading"><div><h3>${binding?'上传频道视频数据':'上传版权记录'}</h3><p>${binding?'按视频 ID 匹配上架信息与排期中的剧名':'支持多个频道的 CSV，汇总为一张解 CID 登记表'}</p></div>${files.length?`<button type="button" class="xiaowu-text-button" data-action="xiaowu-clear" ${busy?'disabled':''}>清空文件</button>`:''}</div><label class="xiaowu-dropzone ${busy?'is-busy':''}" id="xiaowuDropzone">${icon('upload-cloud')}<strong>${files.length?(binding?'重新选择文件':'继续添加 CSV'):'点击选择文件，或拖放到此处'}</strong><span>${binding?'XLSX 格式 · 每次 1 个文件':'CSV 格式 · 支持多选和追加'}</span><input class="xiaowu-file-input" id="xiaowuFiles" type="file" name="files" aria-label="${binding?'选择视频数据 XLSX':'选择版权 CSV 文件'}" accept="${binding?'.xlsx':'.csv'}" ${binding?'':'multiple'} ${busy?'disabled':''}></label>${files.length?`<ul class="xiaowu-file-list">${files.map((file,index)=>`<li>${icon('file-spreadsheet')}<span title="${esc(file.name)}">${esc(file.name)}</span><small>${Math.max(1,Math.ceil(file.size/1024))} KB</small><button type="button" class="xiaowu-remove" aria-label="移除 ${esc(file.name)}" data-action="xiaowu-remove" data-index="${index}" ${busy?'disabled':''}>${icon('x')}</button></li>`).join('')}</ul>`:''}<div class="xiaowu-upload-footer"><p>${files.length?`已选择 ${files.length} 个文件`:'尚未选择文件'}</p><button class="button button-primary" type="submit" ${!files.length || busy?'disabled':''}>${icon(busy?'loader-circle':'arrow-right')}${busy?'正在处理…':(binding?'匹配并预览':'汇总并预览')}</button></div><p id="xiaowuFeedback" class="${state.xiaowuErrors[kind]?'xiaowu-error':''}" role="status" aria-live="polite">${esc(state.xiaowuErrors[kind] || (busy?'正在读取文件并处理，请稍候…':''))}</p><div class="xiaowu-rules">${icon('info')}<p>${binding?'运作套餐固定为“译制代运营”，发布语种取对应频道。匹配异常会标明来源行。':'按视频 ID 查询所属频道和剧库短剧名。同一视频有多个版权冲突方时，用英文逗号合并。'}</p></div></form><div id="xiaowuPreview" class="xiaowu-preview">${body}</div></div></section></div>`;
    renderIcons();
  }
  function selectXiaowuFiles(incoming) {
    const kind=state.xiaowuKind;
    if(state.xiaowuBusy[kind])return;
    const files=Array.from(incoming),suffix=kind==='binding'?'.xlsx':'.csv';
    if(!files.length)return;
    if(files.some(file=>!file.name.toLowerCase().endsWith(suffix)) || (kind==='binding' && files.length!==1)) {
      notify(kind==='binding'?'请选择一个 XLSX 文件':'请选择 CSV 文件',true);return;
    }
    state.xiaowuFiles[kind]=kind==='binding'?files:[...state.xiaowuFiles[kind],...files];
    state.xiaowuPreviews[kind]=null;state.xiaowuErrors[kind]='';
    showXiaowuSync();
  }
  async function copyXiaowuValue(button) {
    await copyText(button.dataset.value);
    notify(`${button.dataset.label}已复制`);
  }
  async function uploadXiaowu(form) {
    const kind=state.xiaowuKind, revision=auth.capture();
    if(state.xiaowuBusy[kind] || !state.xiaowuFiles[kind].length)return;
    const payload=new FormData();
    state.xiaowuFiles[kind].forEach(file=>payload.append('files',file));
    state.xiaowuBusy[kind]=true;state.xiaowuErrors[kind]='';showXiaowuSync();
    try {
      const result=await api(`/xiaowu-sync/preview/${kind}`,{method:'POST',body:payload,expectedRevision:revision});
      state.xiaowuPreviews[kind]=result;
      notify(`已处理 ${result.total} 条，${result.issue_count} 条待核对`,Boolean(result.issue_count));
    }catch(error){
      if(auth.isCurrent(revision))state.xiaowuErrors[kind]=error.message;
    }finally{
      if(auth.isCurrent(revision)){
        state.xiaowuBusy[kind]=false;
        if(state.view==='xiaowuSync' && state.xiaowuKind===kind)showXiaowuSync();
      }
    }
  }
  async function downloadXiaowu(button) {
    const kind=state.xiaowuKind,preview=state.xiaowuPreviews[kind];
    const legacy=kind==='cid' && button.dataset?.template==='legacy';
    const exportData=legacy ? preview?.legacy : preview;
    if(!exportData || exportData.issue_count || state.xiaowuBusy[kind])return;
    const originalLabel=button.innerHTML;
    button.disabled=true;button.textContent='正在生成 Excel…';
    try {
      const {blob}=await api('/xiaowu-sync/export',{method:'POST',body:JSON.stringify({kind:legacy?'cid-legacy':kind,rows:exportData.rows}),responseType:'blob'});
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=legacy?'小五解CID汇总（旧版）.xlsx':(kind==='binding'?'小五视频绑定.xlsx':'小五解CID汇总.xlsx');document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      notify('Excel 已生成并开始下载');
    }finally{button.disabled=false;button.innerHTML=originalLabel;}
  }

  let releaseRefreshTimer;
  let releaseReminderTimer;
  async function pollReleaseReminders(revision, previous = 0) {
    clearTimeout(releaseReminderTimer);
    if (!auth.isCurrent(revision) || !auth.current()?.tenant_id) return;
    try {
      const { pending_pins: pending } = await api("/release-comments/pending", { expectedRevision: revision });
      if (!auth.isCurrent(revision)) return;
      const badge = el("releaseReminderCount");
      badge.hidden = !pending;
      badge.textContent = String(pending);
      if (pending > previous) notify(`有 ${pending} 条评论待置顶，可在「今日上线」处理`);
      previous = pending;
    } catch {
      // The next poll will recover from a temporary service failure.
    }
    if (auth.isCurrent(revision)) {
      releaseReminderTimer = setTimeout(() => pollReleaseReminders(revision, previous), 60000);
    }
  }

  async function showTodayReleases() {
    const revision = auth.capture();
    const result = await api("/release-comments", { expectedRevision: revision });
    if (!auth.isCurrent(revision) || state.view !== "todayReleases") return;
    const labels = {
      pinned: "已置顶", needs_pin: "评论已发 · 待置顶", needs_check: "发送待核对",
      no_video: "未绑定视频", scheduled: "待上线", manual: "待人工处理",
      awaiting_check: "到点 · 待核验", not_public: "到点 · 待公开",
      video_blocked: "视频不可用", no_comment: "缺少评论文案",
    };
    const canManage = auth.current()?.platform_role === "super_admin" ||
      ["owner", "admin"].includes(auth.current()?.membership_role);
    const controls = result.available && canManage ?
      `<button class="button ${result.enabled ? "button-secondary" : "button-primary"}" data-action="release-comment-toggle" data-enabled="${!result.enabled}">${result.enabled ? "关闭自动评论" : "开启自动评论"}</button>` : "";
    const rows = [...result.items, ...result.older_pending].map(item => {
      const when = new Date(item.scheduled_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
      const url = item.video_id ? `https://www.youtube.com/watch?v=${encodeURIComponent(item.video_id)}${item.comment_id ? `&lc=${encodeURIComponent(item.comment_id)}` : ""}` : "";
      return `<tr><td>${esc(when)}</td><td>${esc(item.channel_name)}</td><td>${esc(item.drama_title || "此前上线 · 待置顶")}</td><td>${esc(labels[item.status])}${item.error ? `<span class="cell-sub">${esc(item.error)}</span>` : ""}</td><td><div class="row-actions">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${item.comment_id ? "打开评论" : "打开视频"}</a>` : ""}${canManage && item.status === "needs_pin" ? `<button class="button button-secondary button-small" data-action="release-comment-pinned" data-id="${esc(item.video_id)}">标记已置顶</button>` : ""}</div></td></tr>`;
    });
    const status = result.enabled ? "后台自动评论已开启" : "后台自动评论未开启";
    root.innerHTML = section("今日上线", `${esc(result.day)} · 北京时间 · 当天 ${result.items.length} 个排期 · 共 ${result.pending_pins} 条待置顶 · ${status}`,
      rows.length ? table(["预约时间", "频道", "剧目", "评论状态", "操作"], rows, 760) : empty("今天没有排期"), controls);
    renderIcons();
    clearTimeout(releaseRefreshTimer);
    releaseRefreshTimer = setTimeout(() => {
      if (auth.isCurrent(revision) && state.view === "todayReleases") {
        showTodayReleases().catch(error => notify(error.message, true));
      }
    }, 60000);
  }

  const renderers = { todayReleases: showTodayReleases, xiaowuSync:showXiaowuSync, dashboard: showDashboard, channels: showChannels, channelAnalysis:showAnalysisWorkspace, scheduleProgress:showScheduleProgress, dramas: showDramas, dramaProgress: showDramaProgress, schedules: showSchedules, publishSlots: showPublishSlots, channelCadence: showChannelCadence, workorders: showWorkorders, packages: showPackages, youtube: showYoutube, media: showMedia, skills: showSkills, logs: showLogs, settings: showSettings, accounts: showAccounts };
  renderers.channelLedger = showChannelLedger;
  function captureViewPosition() {
    const topbarBottom = document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
    const anchor = [...document.querySelectorAll(".package-card")].find(card => card.getBoundingClientRect().bottom > topbarBottom);
    return {
      scrollY: window.scrollY,
      packageId: anchor?.dataset.packageId || "",
      anchorTop: anchor?.getBoundingClientRect().top ?? null,
    };
  }
  function restoreViewPosition(position) {
    if (!position) return;
    requestAnimationFrame(() => {
      const anchor = position.packageId
        ? document.querySelector(`.package-card[data-package-id="${CSS.escape(position.packageId)}"]`)
        : null;
      if (anchor && position.anchorTop !== null) {
        window.scrollBy({ top: anchor.getBoundingClientRect().top - position.anchorTop, behavior: "auto" });
      } else {
        window.scrollTo({ top: position.scrollY, behavior: "auto" });
      }
    });
  }
  async function loadView(view = state.view, options = {}) {
    if (!auth.current()) return;
    if (!auth.canView(view, state.deviceRole)) {
      if (!auth.current().tenant_id) { root.innerHTML = empty("请选择主账号", "在右上角账号菜单中选择需要管理的公司。"); return; }
      view = "dashboard";
    }
    const actor = auth.current();
    const preservePosition = Boolean(options.preservePosition && view === state.view);
    const position = preservePosition ? captureViewPosition() : null;
    state.view = view;
    if (view !== "todayReleases") clearTimeout(releaseRefreshTimer);
    if(view!=="scheduleProgress") {clearTimeout(scheduleMonitorTimer);scheduleMonitorRequest++;}
    const meta = VIEW_META[view] || VIEW_META.dashboard;
    el("breadcrumbText").textContent = meta[0]; el("pageTitle").textContent = meta[1];
    el("appShell").classList.toggle("is-workspace-scroll-locked", view === "dramaProgress");
    root.classList.toggle("is-workspace-scroll-locked", view === "dramaProgress");
    document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("is-active", item.dataset.view === (view === "channelLedger" ? "channels" : view)));
    el("appShell").classList.remove("mobile-nav-open");
    if (!preservePosition) { loading(); renderIcons(); }
    try {
      if (view === "schedules") {
        await Promise.all([loadDemoStatus(), renderers[view]()]);
      } else {
        if (view !== "accounts") await loadDemoStatus();
        if (actor !== auth.current()) return;
        await renderers[view]();
      }
      if (actor !== auth.current()) return;
      if (["dashboard", "schedules", "workorders", "packages"].includes(view)) injectDemoBar();
      renderIcons();
      restoreViewPosition(position);
      updateScrollTopButton();
      scheduleWorkProgressRefresh();
    } catch (error) {
      if (actor !== auth.current() || error.status === 401 || error.name === "AbortError") return;
      root.innerHTML = `<div class="section">${empty("数据读取失败", error.message)}</div>`; renderIcons(); notify(error.message, true);
    }
  }

  function scheduleWorkProgressRefresh() {
    if (workProgressTimer || !auth.current()?.tenant_id || document.visibilityState !== "visible" ||
        (state.view !== "workorders" && !state.workDetailId)) return;
    workProgressTimer = setTimeout(async () => {
      workProgressTimer = null;
      if (workProgressBusy || !auth.current()?.tenant_id || document.visibilityState !== "visible") return;
      workProgressBusy = true;
      try { await refreshWorkProgress(); }
      catch (error) { if (error.name !== "AbortError") console.warn("工单进度读取失败", error); }
      finally { workProgressBusy = false; scheduleWorkProgressRefresh(); }
    }, 5000);
  }
  async function refreshWorkProgress() {
    if (!el("modalBackdrop").hidden) return;
    const id = state.workDetailId;
    const checked = new Set([...document.querySelectorAll(".task-check:checked")].map(node => node.value));
    if (state.view === "workorders") {
      await loadView(state.view, { preservePosition: true });
      document.querySelectorAll(".task-check").forEach(node => { if (!node.disabled) node.checked = checked.has(node.value); });
    }
    if (id && state.workDetailId === id && !el("drawerBackdrop").hidden) await workDetail(id, true);
  }
  function scheduleRealtimeRefresh() {
    if (!auth.current()?.tenant_id || document.visibilityState !== "visible" || state.view === "accounts" || state.view === "media" || state.realtimeRefreshTimer) return;
    state.realtimeRefreshTimer = setTimeout(() => {
      state.realtimeRefreshTimer = null;
      // Rebuilding the media gallery replaces thumbnails and clears file inputs.
      if (state.view === "media") return;
      return state.view === "workorders" || state.workDetailId ? refreshWorkProgress() : loadView(state.view, { preservePosition: true });
    }, 250);
  }
  function closeRealtime() {
    realtimeGeneration += 1;
    if (!auth.current() || document.visibilityState !== "visible") {
      clearTimeout(workProgressTimer); workProgressTimer = null;
    }
    clearTimeout(realtimeRetryTimer);
    realtimeRetryTimer = null;
    clearTimeout(state.realtimeRefreshTimer);
    state.realtimeRefreshTimer = null;
    state.realtimeConnecting = false;
    if (state.realtimeSource) state.realtimeSource.close();
    state.realtimeSource = null;
  }
  function retryRealtime() {
    if (!auth.current() || document.visibilityState !== "visible" || realtimeRetryTimer) return;
    realtimeRetryTimer = setTimeout(() => {
      realtimeRetryTimer = null;
      return connectRealtime();
    }, 3000);
  }
  function applyDeviceRole(deviceRole) {
    state.deviceRole = deviceRole || "worker";
    document.querySelectorAll("[data-builder-only]").forEach(item => { item.hidden = !auth.canView(item.dataset.view, state.deviceRole); });
  }
  async function connectRealtime() {
    if (!auth.current() || document.visibilityState !== "visible" || state.realtimeConnecting || state.realtimeSource) return;
    clearTimeout(realtimeRetryTimer);
    realtimeRetryTimer = null;
    const generation = realtimeGeneration;
    const actor = auth.current();
    state.realtimeConnecting = true;
    try {
      const config = await api("/realtime/config");
      if (generation !== realtimeGeneration || actor !== auth.current() || document.visibilityState !== "visible") return;
      state.runtimeConfigFailed = false;
      state.deployment = config.deployment || "local";
      auth.setDeployment(config.deployment);
      applyDeviceRole(config.device_role);
      renderAccount();
      if (!auth.current()?.tenant_id) return;
      if (!config.enabled || !config.stream_url) return;
      if (BUILDER_ONLY_VIEWS.has(state.view) && !auth.canView(state.view, state.deviceRole)) await loadView("dashboard");
      if (generation !== realtimeGeneration || actor !== auth.current() || document.visibilityState !== "visible") return;
      const source = new EventSource(config.stream_url);
      state.realtimeSource = source;
      const current = () => state.realtimeSource === source && generation === realtimeGeneration && actor === auth.current();
      source.addEventListener("data.changed", () => { if (current()) scheduleRealtimeRefresh(); });
      source.addEventListener("open", () => {
        // Also read on the first open: writes may occur before subscription.
        if (current()) scheduleRealtimeRefresh();
      });
      source.addEventListener("error", () => {
        if (!current()) return;
        // EventSource retries transient errors itself; a CLOSED source cannot.
        if (source.readyState === 2) { closeRealtime(); retryRealtime(); }
      });
    } catch (error) {
      if (generation === realtimeGeneration && actor === auth.current() && error.name !== "AbortError") {
        state.runtimeConfigFailed = true;
        console.warn("实时状态连接失败", error);
        retryRealtime();
      }
    } finally {
      if (generation === realtimeGeneration) state.realtimeConnecting = false;
    }
  }
  function restoreRealtime() {
    if (!auth.current() || document.visibilityState !== "visible") return;
    checkHealth();
    connectRealtime();
    scheduleRealtimeRefresh();
    scheduleWorkProgressRefresh();
  }

  document.addEventListener("change", event => {
    const id = event.target.dataset?.dramaPackageSelect;
    if (!id || !auth.current() || !dramaPackageHistory?.items.some(item => item.package_id === id)) return;
    if (event.target.checked) dramaPackageSelected.add(id); else dramaPackageSelected.delete(id);
    if (el("dramaPackageSelectedCount")) el("dramaPackageSelectedCount").textContent = `已选 ${dramaPackageSelected.size} 个运营包`;
    if (el("dramaPackageCompare")) el("dramaPackageCompare").disabled = dramaPackageSelected.size < 2;
  });
  document.addEventListener("error", event => {
    if (event.target.matches?.(".drama-package-image")) {
      event.target.hidden = true;
      if (event.target.nextElementSibling) event.target.nextElementSibling.hidden = false;
    }
  }, true);
  document.addEventListener("change", event => {
    if (!auth.current()) return;
    if (event.target.id === "scheduleDramaKind") {
      const choices = el("scheduleDramaId");
      if (choices) { choices.innerHTML = scheduleDramaOptions(event.target.value); choices.value = ""; }
      return;
    }
    if (event.target.matches('#channelAnalysisMaterialsForm input[type="file"]')) {
      updateAnalysisMaterialStatus(event.target);
      return;
    }
    if (event.target.id === "channelAudienceFilter") state.channelAudience = event.target.value || "";
    else if (event.target.id === "channelLanguageFilter") state.channelLanguage = event.target.value || "";
    else return;
    renderChannels();
    renderIcons();
  });

  document.addEventListener("click", async event => {
    const closeModalButton = event.target.closest("[data-close-modal]"); if (closeModalButton) return closeModal();
    const closeDrawerButton = event.target.closest("[data-close-drawer]"); if (closeDrawerButton) return closeDrawer();
    if (!auth.current()) return;
    if (!event.target.closest(".account-control")) closeAccountMenu();
    const accountAction = event.target.closest("[data-account-action]");
    if (accountAction) {
      const action = accountAction.dataset.accountAction, id = accountAction.dataset.id;
      try {
        if (action === "select-tenant") { state.accountTenantId = id; return await loadView("accounts"); }
        const model = state.accountModel;
        const record = action === "edit-tenant" ? model.tenants.find(item => item.id === id) : action === "revoke-binding" ? model.bindings.find(item => item.id === id) : model.users.find(item => item.id === id);
        openModal(accountCenter.titles[action], accountCenter.form(action, model, record));
        accountCenter.syncLeaseMode(el("accountAdminForm"));
        el("modalBody").querySelector("input:not([type=hidden]), select")?.focus();
      } catch (error) { notify(error.message, true); }
      return;
    }
    const nav = event.target.closest("[data-view]");
    if (nav) {
      if (nav.dataset.view === "media") state.mediaPackageId = "";
      return loadView(nav.dataset.view);
    }
    const settingsTab = event.target.closest("[data-settings-tab]");
    if (settingsTab) { state.settingsTab = settingsTab.dataset.settingsTab; return loadView("settings"); }
    const tab = event.target.closest("[data-log-tab]");
    if (tab) {
      document.querySelectorAll("[data-log-tab]").forEach(x => x.classList.toggle("is-active", x === tab));
      const box = el("logTable"), type = tab.dataset.logTab, items = JSON.parse(type === "status" ? box.dataset.events : box.dataset.audits); box.innerHTML = logTable(items, type); renderIcons(); return;
    }
    const channelRow = event.target.closest(".channel-list-table tr[data-channel-id]");
    if (channelRow && !event.target.closest("button, a, input, select, textarea, label, [role=button]")) {
      try { await showChannelDetail(channelRow.dataset.channelId); }
      catch (error) { if (error.name !== "AbortError") notify(error.message, true); }
      return;
    }
    const button = event.target.closest("[data-action]"); if (!button) return;
    if (button.closest(".source-incomplete")) return;
    const action = button.dataset.action, id = button.dataset.id;
    try {
      if (action === "add-channel") openModal("新增频道", channelForm());
      else if (action === "sync-channel-avatars") {
        const revision = auth.capture();
        if (channelAvatarSyncRevision === revision) return;
        channelAvatarSyncRevision = revision;
        renderChannels(); renderIcons();
        try {
          const result = await api("/channels/youtube-avatars/sync", {method: "POST", expectedRevision: revision});
          const summary = `头像同步完成，更新 ${result.updated} 个，已是最新 ${result.unchanged} 个`;
          notify(result.missing.length ? `${summary}，${result.missing.length} 个未返回头像` : summary);
          if (state.view === "channels") {
            state.channels = await api("/channels/overview", {expectedRevision: revision});
            if (state.view === "channels" && result.missing.length) {
              openModal("头像同步结果", `<p>${esc(summary)}。</p><p>以下频道未取得新头像，已保留原显示。</p><ul>${result.missing.map(name => `<li>${esc(name)}</li>`).join("")}</ul>`);
            }
          }
        } finally {
          if (channelAvatarSyncRevision === revision) channelAvatarSyncRevision = null;
          if (auth.isCurrent(revision) && state.view === "channels") { renderChannels(); renderIcons(); }
        }
      }
      else if (action === "start-youtube-channel-import") {
        if (!state.oauthStatus?.configured) throw new Error("YouTube OAuth 尚未配置，请联系超级管理员");
        button.disabled = true;
        const authorization = await api("/youtube/channel-imports/start", { method: "POST" });
        const authTab = window.open(authorization.authorization_url, "_blank");
        if (!authTab) { button.disabled = false; throw new Error("浏览器阻止了授权页面，请允许此站点打开新标签页"); }
        authTab.focus();
      }
      else if (action === "apply-channel-list-filters") {
        state.channelAudience = el("channelAudienceFilter")?.value || "";
        state.channelLanguage = el("channelLanguageFilter")?.value || "";
        renderChannels();
        renderIcons();
      }
      else if (action === "reset-channel-list-filters") {
        state.channelAudience = "";
        state.channelLanguage = "";
        renderChannels();
        renderIcons();
      }
      else if (action === "channel-material-issues") {
        const channel = state.channels.find(item => item.channel_id === id);
        if (channel) openModal(`${channel.original_name} · 生产资料缺项`, `<p>补齐以下资料后可用于生产：</p><ul class="channel-issue-list">${(channel.production_material_issues || []).map(issue => `<li>${esc(issue)}</li>`).join("")}</ul>`);
      }
      else if (action === "move-channel") {
        const channels = window.ZhijuOperationsPageData.sortChannels(state.channels);
        const index = channels.findIndex(item => item.channel_id === id);
        if (index < 0 || !auth.can("channel.manage")) return;
        openModal("移动频道位置", `<form id="channelOrderForm" class="form-grid"><input type="hidden" name="channel_id" value="${esc(id)}"><div class="field field-wide"><label>将“${esc(channels[index].original_name)}”移动到</label><select class="select" name="position">${channels.map((channel, position) => `<option value="${position}" ${position === index ? "selected" : ""}>第 ${position + 1} 位${position === index ? "（当前位置）" : ` · ${esc(channel.original_name)}所在位置`}</option>`).join("")}</select></div><p class="field-wide">保存后，排期、工单、运营包等统一使用此顺序；新频道追加在最后。</p><div class="form-actions"><button class="button button-secondary" type="button" data-close-modal>取消</button><button class="button button-primary" type="submit">保存顺序</button></div></form>`);
        state.channelOrderIds = channels.map(channel => channel.channel_id);
      }
      else if (action === "channel-more") {
        const channel = state.channels.find(item => item.channel_id === id);
        if (!channel) return;
        const profile = state.logoProfiles.find(item => item.channel_id === id);
        const authorized = channel.authorized_account_count > 0;
        const oauth = state.oauthStatus || {};
        openModal(`${channel.original_name} · 频道管理`, `<div class="channel-management-menu">
          ${(auth.can("channel.manage") || auth.current()?.platform_role === "super_admin") ? `<button class="channel-management-item is-danger" data-action="low-view-cleanup" data-id="${esc(id)}" ${authorized ? "" : "disabled"}>${icon("trash-2")}<span>清理低播放剧目</span>${icon("chevron-right")}</button>` : ""}
          <button class="channel-management-item" data-action="configure-channel-logo" data-id="${esc(id)}">${icon("image-up")}<span>${profile ? "更新 Logo" : "配置 Logo"}</span>${icon("chevron-right")}</button>
          <button class="channel-management-item" data-action="authorize-youtube-channel" data-id="${esc(id)}" ${oauth.can_manage && oauth.configured && (auth.can("channel.manage") || auth.current()?.platform_role === "super_admin") ? "" : "disabled"}>${icon("key-round")}<span>${channel.authorized_account_count > 0 ? "重新授权" : "授权 YouTube"}</span>${icon("chevron-right")}</button>${state.deployment === "cloud" ? "" : `<button class="channel-management-item" data-action="sync-youtube-videos" data-id="${esc(id)}" ${authorized ? "" : "disabled"}>${icon("refresh-cw")}<span>同步视频</span>${icon("chevron-right")}</button>`}
          ${auth.can("channel.delete") ? `<button class="channel-management-item is-danger" data-action="delete-channel" data-id="${esc(id)}">${icon("trash-2")}<span>删除频道</span>${icon("chevron-right")}</button>` : ""}
        </div>`);
      }
      else if (action === "configure-channel-logo") { const channel = state.channels.find(item => item.channel_id === id); if (channel) openModal("频道 Logo 配置", channelLogoForm(channel)); }
      else if (action === "add-drama") openModal("新增剧目", dramaForm());
      else if (action === "bulk-add-dramas") openModal("批量录入剧目", dramaBulkForm());
      else if (action === "drama-kind-tab") {
        if (!Object.hasOwn(dramaKindLabels, button.dataset.kind)) return;
        state.dramaLibraryKind = button.dataset.kind;
        state.dramaLibraryPage = 1; state.dramaProgressPage = 1;
        closeDrawer();
        await loadView(state.view === "dramaProgress" ? "dramaProgress" : "dramas");
      }
      else if (action === "apply-drama-library-filters") {
        state.dramaLibrarySearch = el("dramaLibrarySearch")?.value.trim() || "";
        state.dramaLibraryStatus = el("dramaLibraryStatus")?.value || "";
        state.dramaLibraryBatch = el("dramaLibraryBatch")?.value.trim() || "";
        state.dramaLibrarySortBy = el("dramaLibrarySortBy")?.value || "drama_number";
        state.dramaLibrarySortOrder = el("dramaLibrarySortOrder")?.value || "asc";
        state.dramaLibraryPageSize = Number(el("dramaLibraryPageSize")?.value || 50);
        state.dramaLibraryPage = 1;
        await loadView("dramas", { preservePosition: true });
      }
      else if (action === "drama-library-page") { state.dramaLibraryPage = Number(button.dataset.page); await loadView("dramas"); }
      else if (action === "sync-feishu-dramas") {
        button.disabled = true;
        const result = await api("/feishu-sync/dramas", { method: "POST" });
        notify(`飞书剧库同步完成：剧目新增 ${result.rows_inserted}，更新 ${result.rows_updated}；集数/时长新增 ${result.metadata_rows_inserted || 0}，更新 ${result.metadata_rows_updated || 0}`);
        await loadView("dramas", { preservePosition: true });
      }
      else if (action === "completed-drama-packages") {
        state.dramaProgressStatus = "completed"; state.dramaProgressNode = ""; state.dramaProgressNodeStatus = ""; state.dramaProgressPage = 1;
        await loadView("dramaProgress");
      }
      else if (action === "drama-package-history") await showDramaPackageHistory(id);
      else if (action === "drama-package-open") await showDramaPackageDetails([id]);
      else if (action === "drama-package-back") { if (dramaPackageHistory) renderDramaPackageHistory(); }
      else if (action === "drama-package-compare") {
        if (dramaPackageSelected.size < 2) return notify("请选择至少两个运营包", true);
        await showDramaPackageDetails([...dramaPackageSelected]);
      }
      else if (action === "go-drama-progress") await loadView("dramaProgress");
      else if (action === "back-drama-library") await loadView("dramas");
      else if (action === "apply-drama-progress-filters") {
        if (el("dramaProgressNodeStatus")?.value && !el("dramaProgressNode")?.value) {
          notify("请先选择制作节点", "error");
          return;
        }
        state.dramaProgressSearch = el("dramaProgressSearch")?.value.trim() || "";
        state.dramaProgressBatch = el("dramaProgressBatch")?.value.trim() || "";
        state.dramaProgressStatus = el("dramaProgressStatus")?.value || "";
        state.dramaProgressNode = el("dramaProgressNode")?.value || "";
        state.dramaProgressNodeStatus = el("dramaProgressNodeStatus")?.value || "";
        state.dramaProgressSortOrder = el("dramaProgressSortOrder")?.value || "asc";
        state.dramaProgressPageSize = Number(el("dramaProgressPageSize")?.value || 50);
        state.dramaProgressPage = 1;
        await loadView("dramaProgress", { preservePosition: true });
      }
      else if (action === "drama-progress-page") { state.dramaProgressPage = Number(button.dataset.page); await loadView("dramaProgress"); }
      else if (action === "sync-zhihe-progress") {
        button.disabled = true;
        const result = await api("/integrations/zhihe/drama-progress/sync", { method: "POST" });
        notify(`智核进度同步完成：获取 ${result.fetched}，更新 ${result.updated}，旧数据 ${result.skipped_stale}，未匹配 ${result.skipped_unmatched}，更新时间无效 ${result.skipped_invalid_timestamp}`);
        await loadView("dramaProgress", { preservePosition: true });
      }
      else if (action === "edit-drama-progress") {
        const productionState = await api(`/dramas/${id}/production-state`);
        openModal("编辑制剧进度", progressEditForm(id, productionState));
      }
      else if (action === "complete-cloud-download") {
        button.disabled = true;
        await api(`/dramas/${id}/production-state/cloud-download/complete`, { method: "POST" });
        notify("网盘下载已完成，统一参数已进入进行中");
        await loadView("dramaProgress", { preservePosition: true });
      }
      else if (action === "exclude-drama-production") {
        const title = button.dataset.title || "该剧";
        if (!window.confirm(`确认将《${title}》标记为不制作？\n\n剧目不会从剧库删除，已有进度也会保留。`)) return;
        await api(`/dramas/${id}/production-state/exclusion`, { method: "PUT", body: JSON.stringify({ excluded: true }) });
        notify("已标记为不制作");
        await loadView("dramaProgress", { preservePosition: true });
      }
      else if (action === "restore-drama-production") {
        const title = button.dataset.title || "该剧";
        if (!window.confirm(`确认恢复《${title}》的制作？\n\n恢复后将继续保留原有制剧进度。`)) return;
        await api(`/dramas/${id}/production-state/exclusion`, { method: "PUT", body: JSON.stringify({ excluded: false }) });
        notify("已恢复制作");
        await loadView("dramaProgress", { preservePosition: true });
      }
      else if (action === "sync-feishu-drama-languages") {
        button.disabled = true;
        const result = await api("/feishu-sync/drama-languages", { method: "POST" });
        notify(`飞书语言同步完成：新增 ${result.rows_inserted}，更新 ${result.rows_updated}，跳过 ${result.rows_skipped}`);
        await showDramaDetail(id, "languages");
      }
      else if (action === "toggle-drama-language") {
        const languageId = button.dataset.languageId;
        if (button.dataset.covered === "1") await api(`/dramas/${id}/languages/${languageId}`, { method: "DELETE" });
        else await api(`/dramas/${id}/languages/${languageId}`, { method: "PUT", body: JSON.stringify({ translation_status: "ready", asset_status: "ready" }) });
        await showDramaDetail(id, "languages");
      }
      else if (action === "add-skill") openModal("新建 Skill", skillForm());
      else if (action === "add-skill-version") openModal("新建 Skill 版本", skillVersionForm(button.dataset.skillId));
      else if (action === "edit-skill-version") {
        const skillId = button.dataset.skillId;
        const version = await api(`/skills/${skillId}/versions/${id}`);
        openModal(`编辑 Skill v${version.version_number}`, skillVersionForm(skillId, version));
      }
      else if (action === "publish-skill-version") {
        const skillId = button.dataset.skillId, versionId = id;
        if (!window.confirm("确认发布这个 Skill 版本？\n\n发布后正文不可覆盖，后续修改需要创建新版本。")) return;
        await api(`/skills/${skillId}/versions/${versionId}/publish`, { method: "POST" });
        notify("Skill 版本已发布"); await skillDetail(skillId);
      }
      else if (action === "day-calendar-open") await openDayCalendar(button);
      else if (action === "day-calendar-month") {
        const panel = el("dayStatusCalendar");
        const month = new Date(panel.dataset.month + "-01T00:00:00");
        month.setMonth(month.getMonth() + Number(button.dataset.step));
        await showDayCalendar(panel, panel.dataset.kind, localDate(month).slice(0, 7));
      }
      else if (action === "day-calendar-select") {
        el("dayStatusCalendar").hidePopover();
        state.date = button.dataset.date;
        state.dateManuallySet = true;
        await loadView(state.view);
      }
      else if (action === "xiaowu-tab") {state.xiaowuKind=button.dataset.kind;showXiaowuSync();}
      else if (action === "xiaowu-copy") await copyXiaowuValue(button);
      else if (["xiaowu-remove","xiaowu-clear"].includes(action)) {
        const kind=state.xiaowuKind;
        if(!state.xiaowuBusy[kind]) {
          if(action==='xiaowu-clear')state.xiaowuFiles[kind]=[];
          else state.xiaowuFiles[kind].splice(Number(button.dataset.index),1);
          state.xiaowuPreviews[kind]=null;state.xiaowuErrors[kind]='';showXiaowuSync();
        }
      }
      else if (action === "xiaowu-cid-add") await openCidRecordEditor();
      else if (action === "xiaowu-cid-edit") await openCidRecordEditor(Number(button.dataset.index));
      else if (action === "xiaowu-export") await downloadXiaowu(button);
      else if (action === "go-skills") await loadView("skills");
      else if (action === "add-channel-drama-type") openModal("新增短剧类型", channelDramaTypeForm());
      else if (action === "edit-channel-drama-type") {
        const item = state.channelDramaTypes.find(candidate => candidate.id === id);
        if (item) openModal("编辑短剧类型", channelDramaTypeForm(item));
      }
      else if (action === "add-schedule") await openScheduleForm();
      else if (action === "release-comment-toggle") {
        const enabled = button.dataset.enabled === "true";
        if (enabled && !window.confirm("开启后，后台会在视频确认公开后通过频道授权发送评论。是否开启？")) return;
        await api("/release-comments/settings", { method: "PUT", body: JSON.stringify({ enabled }) });
        await showTodayReleases();
      }
      else if (action === "release-comment-pinned") {
        await api(`/release-comments/${encodeURIComponent(id)}/pinned`, { method: "POST" });
        await showTodayReleases();
      }
      else if (action === "refresh-schedule-progress") await loadView("scheduleProgress",{preservePosition:true});
      else if (action === "schedule-progress-page") {state.scheduleMonitorPage=Number(button.dataset.page);await loadView("scheduleProgress");}
      else if (action === "schedule-planning") await openSchedulePlanning();
      else if (action === "schedule-plan-view") await openSchedulePlanning(button.dataset.channelId, id);
      else if (["schedule-plan-apply","schedule-plan-wake","schedule-plan-resume","schedule-plan-cancel"].includes(action)) {
        const channelId = button.dataset.channelId;
        const revision = auth.capture();
        button.disabled = true;
        try {
          if (action === "schedule-plan-apply") {
            const plan = await api(`/schedule-plans/${id}`, {expectedRevision:revision});
            const count = plan.result.rows.filter(r => r.drama_id).length;
            const blocked = plan.result.rows.length - count;
            if (!window.confirm(`保存预览中的 ${count} 条排期${blocked ? `，另有 ${blocked} 个缺口保持空缺` : ""}？已有排期会保留。`)) return;
            await api(`/schedule-plans/${id}/apply`, {method:"POST",expectedRevision:revision});
            notify("排期已保存，可在频道完整排期中查看");
          } else if (action === "schedule-plan-cancel") {
            if (!window.confirm("取消本次规划？已有正式排期会保留。")) return;
            await api(`/schedule-plans/${id}/cancel`, {method:"POST",expectedRevision:revision});
          } else {
            if (action === "schedule-plan-resume" && !window.confirm("请确认上次本机规划已停止。已完成的剧情评估会保留，继续本次规划？")) return;
            const config = {...await prepareV14Executor(revision, button.dataset.slotTopics === "true", button.dataset.referencePlan === "true", button.dataset.sequencePlan === "true"),task_type:"channel_scheduling"};
            if (action === "schedule-plan-resume") await api(`/schedule-plans/${id}/resume`, {method:"POST",body:JSON.stringify({stopped_confirmed:true}),expectedRevision:revision});
            await localV14Request("/start", config);
            notify("已唤起执行器，等待领取排期规划");
          }
          if (auth.isCurrent(revision)) await openSchedulePlanning(channelId,id);
        } finally { if (button.isConnected) button.disabled = false; }
      }
      else if (action === "edit-community-count") openCommunityForm(button);
      else if (action === "edit-schedule-video") {
        const item = [...(state.schedules || []), ...(state.scheduleFull?.items || [])].find(candidate => candidate.schedule_id === id);
        if (item) openSourceVideoForm("schedule", item);
      }
      else if (action === "edit-task-video") {
        const item = state.tasks.find(candidate => candidate.task_id === id);
        if (item) openSourceVideoForm("task", item);
      }
      else if (action === "schedule-view-mode") {
        state.scheduleViewMode = ["day", "full", "all-day"].includes(button.dataset.mode) ? button.dataset.mode : "day";
        state.scheduleFullPage = 1;
        await loadView("schedules");
      }
      else if (action === "apply-schedule-full-filters") {
        state.scheduleFullSearch = el("scheduleFullSearch")?.value.trim() || "";
        state.scheduleFullSortOrder = el("scheduleFullSortOrder")?.value || "asc";
        state.scheduleFullPageSize = Number(el("scheduleFullPageSize")?.value || 50);
        state.scheduleFullPage = 1;
        await loadView("schedules", { preservePosition: true });
      }
      else if (action === "schedule-full-page") {
        state.scheduleFullPage = Number(button.dataset.page || 1);
        await loadView("schedules");
      }
      else if (action === "sync-feishu-channel-schedules") {
        if (!window.confirm("确认从飞书只读同步全部频道排期？\n\n只读取飞书并写入智矩，不会回写飞书，也不会自动创建智矩任务。")) return;
        button.disabled = true;
        const result = await api("/feishu-sync/channel-schedules", { method: "POST" });
        notify(`飞书排期同步完成：${result.sheets_read || 0} 个频道表，新增 ${result.rows_inserted}，更新 ${result.rows_updated}，跳过 ${result.rows_skipped}，修正 ${result.corrections || 0}`);
        await loadView("schedules", { preservePosition: true });
      }
      else if (action === "go-publish-slots") await loadView("publishSlots");
      else if (action === "go-channel-cadence") await loadView("channelCadence");
      else if (action === "save-channel-cadence") {
        const select = el(`cadence-count-${id}`);
        if (!select?.value) throw new Error("请选择每日更新次数");
        await api(`/channels/${id}/cadence`, { method: "PATCH", body: JSON.stringify({ daily_publish_count: Number(select.value) }) });
        notify("频道更新配置已保存");
        await loadView("channelCadence");
      }
      else if (action === "back-schedules") await loadView("schedules");
      else if (action === "add-publish-slot") { const channel = state.publishSlots.find(item => item.channel_id === button.dataset.channelId); if (channel) openModal("新增频道档期", publishSlotForm(channel)); }
      else if (action === "edit-publish-slot") { const channel = state.publishSlots.find(item => item.channel_id === button.dataset.channelId); const slot = channel?.slots.find(item => item.id === id); if (channel && slot) openModal("编辑频道档期", publishSlotForm(channel, slot)); }
      else if (action === "create-task") { await api("/tasks", { method: "POST", body: JSON.stringify({ schedule_id: id, task_date: state.date, idempotency_key: idempotency("task", id, state.date) }) }); notify("工单已生成"); await loadView("schedules"); }
      else if (action === "schedule-community-batch") openScheduleCommunityBatch();
      else if (action === "create-selected-tasks") await createSelectedScheduleTasks(button);
      else if (action === "dispatch-task") await dispatchMany([id]);
      else if (action === "dispatch-selected") await dispatchMany([...document.querySelectorAll(".task-check:checked")].map(x => x.value));
      else if (action === "dispatch-all") await dispatchMany(state.tasks.filter(x => x.task_status === "pending_dispatch").map(x => x.task_id));
      else if (action === "sync-feishu-workorders") {
        button.disabled = true;
        const result = await api("/feishu-sync/work-orders", { method: "POST" });
        if (result.latest_date) {
          state.date = result.latest_date;
          state.dateManuallySet = true;
        }
        notify(`飞书工单同步完成：新增 ${result.rows_inserted}，更新 ${result.rows_updated}`);
        await loadView("workorders");
      }
      else if (action === "package-view-mode" && state.packageViewMode !== button.dataset.mode) {
        state.packageViewMode = button.dataset.mode;
        if (state.packageViewMode === "channel" && !state.packageHistoryChannel) {
          state.packageHistoryChannel = state.packageChannel;
        }
        await loadView("packages");
      }
      else if (action === "sync-feishu-packages") {
        button.disabled = true;
        const result = await api("/feishu-sync/operation-packages", { method: "POST" });
        if (result.latest_date) {
          state.date = result.latest_date;
          state.dateManuallySet = true;
        }
        notify(`飞书运营包同步完成：新增 ${result.rows_inserted}，更新 ${result.rows_updated}，跳过 ${result.rows_skipped}`);
        await loadView("packages", { preservePosition: true });
      }
      else if (action === "download-selected-packages") downloadSelectedPackages();
      else if (action === "clear-package-selection") { state.packageSelectedIds.clear(); renderPackageSelection(); }
      else if (action === "refresh-package-summary") {
        button.disabled = true;
        await loadView("packages", { preservePosition: true });
        notify("统计数据已刷新");
      }
      else if (action === "inspect-package-progress") revealPackageInspectionTarget(button.dataset.stage);
      else if (action === "clear-package-search") {
        state.packageSearch = "";
        const input = el("packageSearch");
        if (input) input.value = "";
        button.hidden = true;
        renderPackageListResults();
      }
      else if (action === "work-detail") await workDetail(id);
      else if (action === 'workflow-settings') { state.skillCategoryId = 'package-production'; await loadView('skills'); }
      else if (action === 'workflow-files') await workflowSkills(id);
      else if (action === 'workflow-skill') await workflowSkills(id, button.dataset.skill, button.dataset.compare);
      else if (action === 'workflow-default') {
        await api('/workflow-versions/default', {method: 'POST', body: JSON.stringify({workflow_version_id: id})});
        state.workflowVersionId = id; notify('默认生产版本已更新；已有任务不变'); await loadView('settings');
      }
      else if (action === 'workflow-publish') {
        await api(`/workflow-versions/${id}/publish`, {method: 'POST'});
        notify('版本已发布，未自动切换默认版本'); await loadView('settings');
      }
      else if (action === 'workflow-replace') {
        openModal('替换未发布草稿', `<form id="workflowReplaceForm" class="form-grid"><input type="hidden" name="version_id" value="${esc(id)}"><div class="field field-wide"><label>完整 Skills ZIP</label><input class="input" type="file" name="file" accept=".zip" required></div><div class="form-actions"><button class="button button-primary" type="submit">保存草稿文件</button></div></form>`);
      }
      else if (action === "v14-start") {
        button.disabled = true;
        const revision = auth.capture();
        const config = await prepareV14Executor(revision);
        await api(`/work-orders/${id}/v14-runs`, { method: "POST", body: productionVersionBody(), expectedRevision: revision });
        await wakeV14Executor(config, revision);
        notify("已唤起本机 V14 执行器，处理完队列后自动退出"); await workDetail(id);
      }
      else if (action === "v14-wake-all") {
        if (taskStartingV14) return;
        if (!state.tasks.some(item => ["queued", "running", "heartbeat_delayed"].includes(item.execution_status))) return notify("没有等待执行器处理的工单");
        taskStartingV14 = true;
        button.disabled = true;
        try {
          const revision = auth.capture();
          const config = await prepareV14Executor(revision);
          const health = await localExecutorHealth();
          if (health?.tenant_id === config.tenant_id && health.host_id === config.host_id && health.running) {
            notify("执行器正在运行，无需重复唤醒");
          } else {
            await wakeV14Executor(config, revision);
            notify("已一键唤醒本机执行器，保留各工单已完成阶段");
          }
          if (auth.isCurrent(revision) && state.view === "workorders") await loadView("workorders", {preservePosition: true});
        } finally {
          taskStartingV14 = false;
          button.disabled = false;
        }
      }
      else if (action === "v14-wake") {
        button.disabled = true;
        const revision = auth.capture();
        const config = await prepareV14Executor(revision);
        await wakeV14Executor(config, revision);
        notify("已唤起本机 V14 执行器"); await workDetail(id);
      }
      else if (action === "v14-settings") await showV14Settings();
      else if (action === "v14-authorize") {
        button.disabled = true;
        const config = await api("/v14/executor-session", {method: "POST"});
        const blob = new Blob([JSON.stringify({...config, base_url: window.location.origin}, null, 2)], {type: "application/json"});
        const url = URL.createObjectURL(blob), link = document.createElement("a");
        link.href = url; link.download = "zhiju-v14-executor.json"; link.click();
        URL.revokeObjectURL(url); link.remove();
        notify("本机执行配置已下载，请仅保存在本机私有目录；会话到期后重新授权");
      }
      else if (action === "v14-cancel") {
        await api(`/v14/runs/${id}/cancel`, { method: "POST" });
        notify("已取消，既有结果保留"); await workDetail(button.dataset.workId);
      }
      else if (action === "workorder-error") {
        const item = state.tasks.find(row => row.task_id === id);
        if (item) {
          const health = await localExecutorHealth();
          const message = localExecutorError(health, item.execution_host_id, item.execution_status) || item.execution_error || "暂无错误记录";
          openModal("工单错误详情", `<p>${esc(item.chinese_title || "")}</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(message)}</pre>`);
        }
      }
      else if (action === "v14-resume-all") {
        if (!canRunV14() || taskStartingV14) return;
        const items = interruptedWorkorders();
        if (!items.length) return notify("当前日期没有可恢复的中断工单", true);
        openModal("一键恢复运营包生产", `<form class="form-grid" id="v14BatchResumeForm"><input type="hidden" name="batch_date" value="${esc(state.date)}"><input type="hidden" name="run_ids" value="${esc(JSON.stringify(items.map(item => item.execution_run_id)))}"><p class="field-wide">恢复 ${esc(state.date)} 的 ${items.length} 条已中断工单，保留各工单的流程版本和已完成阶段，不重置内容重试次数；统一唤起一次本机执行器。</p><label class="field-wide"><input type="checkbox" name="stopped_confirmed" required> 我已确认原执行器与 Codex 子进程停止</label><div class="form-actions"><button class="button button-primary" type="submit">确认一键恢复</button></div></form>`);
      }
      else if (action === "v14-resume") {
        const retryContent = button.dataset.retryContent === "true";
        openModal("继续运营包生产", `<form class="form-grid" id="v14ResumeForm"><input type="hidden" name="retry_content" value="${retryContent ? "true" : "false"}"><input type="hidden" name="run_id" value="${esc(id)}"><input type="hidden" name="work_id" value="${esc(button.dataset.workId)}"><p class="field-wide">${retryContent ? "保留已完成阶段和全部失败记录，仅对未通过阶段再尝试，最多3次；仍未通过会再次暂停。" : "继续会保留已完成阶段，不重置内容重试次数。"}</p><label class="field-wide"><input type="checkbox" name="stopped_confirmed" required> 我已确认原执行器与 Codex 子进程停止</label><div class="form-actions"><button class="button button-primary" type="submit">确认继续</button></div></form>`);
      }
      else if (action === "package-detail" || action === "package-page-detail") {
        state.packageDetailOrigin = null;
        await showPackagePageDetail(id);
      }
      else if (action === "package-assets") {
        state.mediaPackageId = id;
        state.mediaLanguage = "";
        state.mediaChannel = "";
        state.mediaPage = 1;
        await loadView("media");
      }
      else if (action === "back-packages") await loadView("packages");
      else if (action === "back-media-assets") {
        const origin = state.packageDetailOrigin;
        state.packageDetailOrigin = null;
        await loadView("media");
        requestAnimationFrame(() => {
          window.scrollTo({ top: origin?.scrollY || 0, behavior: "auto" });
          const row = origin?.packageId ? document.querySelector(`[data-media-package-id="${CSS.escape(origin.packageId)}"]`) : null;
          row?.classList.add("is-missing-target");
          setTimeout(() => row?.classList.remove("is-missing-target"), 1800);
        });
      }
      else if (action === "focus-missing-prompt") focusMissingPackagePrompt(button.dataset.role);
      else if (action === "copy-schedule-text") {
        const revision = auth.capture();
        await copyText(button.dataset.value);
        if (auth.isCurrent(revision)) notify(`已复制${button.dataset.label}`);
      }
      else if (action === "copy-channel-name") {
        const value = button.dataset.value;
        if (!value) return;
        await copyText(value);
        notify(`已复制频道名：${value}`);
      }
      else if (action === "copy-channel-comment") {
        const revision = auth.capture();
        const comment = state.channelDetail?.pinned_comment_templates.find(item => item.id === id);
        if (!comment?.body) return;
        await copyText(comment.body);
        if (!auth.isCurrent(revision)) return;
        notify("已复制置顶评论");
        button.classList.add("is-copied");
        setTimeout(() => button.classList.remove("is-copied"), 900);
      }
      else if (action === "copy-package-field") {
        const expectedRevision = auth.capture();
        const value = state.copyValues.get(button.dataset.copyKey);
        if (!value) return;
        await copyText(value);
        if (!auth.isCurrent(expectedRevision)) return;
        const fieldLabel = button.querySelector(".copy-cell-label")?.textContent || button.querySelector("h3")?.textContent || "内容";
        const { packageId, outputType, outputId } = button.dataset;
        if (outputType && outputId && packageId) {
          try {
            const copyProgress = await api(`/packages/${packageId}/copy-progress`, {
              method: "PUT", expectedRevision,
              body: JSON.stringify({ output_type: outputType, output_id: outputId })
            });
            if (!auth.isCurrent(expectedRevision)) return;
            applyCopyProgress(copyProgress);
            renderPackageProgressSummary();
          } catch (error) {
            if (auth.isCurrent(expectedRevision)) notify(`已复制${fieldLabel}，但复制进度未保存：${error.message}`, true);
            return;
          }
        } else {
          button.classList.add("is-copied");
          setTimeout(() => button.classList.remove("is-copied"), 900);
        }
        notify(`已复制${fieldLabel}`);
      }
      else if (action === "approve-package") { await api(`/packages/${id}/review`, { method: "POST", body: JSON.stringify({ decision: "approved", note: "运营台审核通过" }) }); notify("运营包已通过审核"); await loadView("packages", { preservePosition: true }); }
      else if (action === "delete-channel") {
        const channel = state.channels.find(item => item.channel_id === id);
        if (!channel || !auth.can("channel.delete")) return;
        if (!window.confirm(`确认从智矩中删除频道“${channel.original_name}”？\n\n该操作会停止此频道后续任务并从正常列表隐藏；历史数据会保留。`)) return;
        await api(`/channels/${id}${query({ reason: "用户在频道管理页删除频道" })}`, { method: "DELETE" });
        closeModal();
        notify("频道已从智矩列表删除，历史数据已保留");
        await loadView("channels");
      }
      else if (action === "channel-ledger") {
        if (state.view === "channels") state.ledgerReturnY = window.scrollY;
        state.ledgerChannelId = id; state.ledgerPage = 1;
        closeDrawer(); await loadView("channelLedger");
      }
      else if (action === "back-ledger-channels") { await loadView("channels"); window.scrollTo({ top: state.ledgerReturnY, behavior: "auto" }); }
      else if (action === "apply-ledger-filters") {
        state.ledgerSearch = el("ledgerSearch")?.value.trim() || "";
        state.ledgerVisibility = el("ledgerVisibility")?.value || "";
        state.ledgerScheduled = el("ledgerScheduled")?.value || "";
        state.ledgerPage = 1; await loadView("channelLedger", { preservePosition: true });
      }
      else if (action === "ledger-show-unuploaded") {
        state.ledgerSearch = ""; state.ledgerVisibility = "not_uploaded"; state.ledgerScheduled = "";
        state.ledgerPage = 1; await loadView("channelLedger", { preservePosition: true });
      }
      else if (action === "reset-ledger-filters") {
        state.ledgerSearch = ""; state.ledgerVisibility = ""; state.ledgerScheduled = "";
        state.ledgerPage = 1; await loadView("channelLedger", { preservePosition: true });
      }
      else if (action === "sort-ledger") {
        state.ledgerSortOrder = state.ledgerSortBy === button.dataset.sort && state.ledgerSortOrder === "asc" ? "desc" : "asc";
        state.ledgerSortBy = button.dataset.sort; state.ledgerPage = 1; await loadView("channelLedger", { preservePosition: true });
      }
      else if (action === "ledger-page") { state.ledgerPage = Number(button.dataset.page); await loadView("channelLedger"); }
      else if (action === "sync-ledger-videos") {
        button.disabled = true;
        const channelId = state.ledgerChannelId;
        try {
          const result = await api(`/channels/${encodeURIComponent(channelId)}/youtube-videos/sync`, { method: "POST" });
          notify(`频道视频同步完成：读取 ${result.fetched} 条`);
          if (state.view === "channelLedger" && state.ledgerChannelId === channelId) await loadView("channelLedger", { preservePosition: true });
        } finally { button.disabled = false; }
      }
      else if (action === "low-view-cleanup") await showLowViewCleanup(id || state.scheduleChannelId);
      else if (action === "execute-low-view-cleanup") await executeLowViewCleanup(id, button);
      else if (action === "channel-detail") await showChannelDetail(id);
      else if (action === "new-channel-analysis") {
        openModal("开始频道分析", `<form id="channelAnalysisCreateForm" data-channel-id="${esc(id)}"><div class="field"><label>分析类型</label><select name="mode" class="select"><option value="periodic" ${button.dataset.mode !== "initial" ? "selected" : ""}>正式数据分析（已运营）</option><option value="initial" ${button.dataset.mode === "initial" ? "selected" : ""}>新频道冷启动 · channel-initial-audience</option></select></div><div class="field"><label>初始题材或定位（冷启动选填）</label><textarea name="positioning" class="textarea">${esc(state.channelDetail?.profile?.positioning || "")}</textarea></div><div class="field"><label>频道中文含义（冷启动选填）</label><input class="input" name="chinese_meaning" value="${esc(state.channelDetail?.channel?.chinese_meaning || "")}"></div><div class="field"><label>目标语言（可补充，否则读取本机注册资料）</label><input class="input" name="language" value="${esc(state.channelDetail?.channel?.default_language || "")}"></div><div class="field"><label>目标市场（可补充，否则读取本机注册资料）</label><input class="input" name="market" value="${esc(state.channelDetail?.channel?.country_name_zh || "")}"></div><div data-periodic-material-flags ${button.dataset.mode === "initial" ? "hidden" : ""}><label><input type="checkbox" name="posts_not_applicable"> 从未使用帖子，帖子截图不适用</label><br><label><input type="checkbox" name="ab_not_applicable"> 没有已完成的 A/B 测试，测试截图不适用</label></div><p>正式分析需授权和 Studio 材料；新频道冷启动无需 OAuth、API、ZIP 或截图。冷启动完成后交付三份文档和事实快照；应用生产策略仍需单独操作。</p><button class="button button-primary" type="submit">建立分析任务</button></form>`);
      }
      else if (action === "edit-analysis-materials") {
        const run=await api(`/analysis-runs/${id}`);openModal("分析材料",analysisMaterialsForm(run));
      }
      else if (action === "analysis-workspace-tab") {
        state.analysisWorkspaceTab=button.dataset.tab;state.analysisWorkspacePage=1;await loadView("channelAnalysis");
      }
      else if (action === "refresh-analysis-workspace") await loadView("channelAnalysis",{preservePosition:true});
      else if (action === "query-analysis-workspace") {
        state.analysisWorkspaceSearch=el("analysisWorkspaceSearch").value;state.analysisWorkspacePage=1;await loadView("channelAnalysis");
      }
      else if (action === "analysis-workspace-page") {
        state.analysisWorkspacePage=Number(button.dataset.page);await loadView("channelAnalysis");
      }
      else if (action === "analysis-history-page") {
        state.analysisHistoryPage=Number(button.dataset.page);await showChannelDetail(id,"analysis");
      }
      else if (action === "analysis-document-tab") {
        if (state.analysisReaderRun && ["profile","diagnosis","generation_spec","legacy_details"].includes(button.dataset.key))
          openModal("频道分析结果",analysisReader(state.analysisReaderRun,button.dataset.key));
      }
      else if (action === "refresh-channel-analysis") await showChannelDetail(id,"analysis");
      else if (action === "delete-channel-analysis") {
        if (analysisActionPending.has(id)) return;
        if (!window.confirm("确定删除这条分析任务？删除后将从列表移除，不能再恢复分析；已保存材料和历史记录保留，生产配置不受影响。")) return;
        const revision=auth.capture(),channelId=state.channelDetailId;
        analysisActionPending.add(id);button.disabled=true;
        try {
          await api(`/analysis-runs/${id}`,{method:"DELETE",expectedRevision:revision});
          if (auth.isCurrent(revision) && state.channelDetailId===channelId) {
            await showChannelDetail(channelId,"analysis");notify("分析任务已删除");
          }
        } finally {analysisActionPending.delete(id);button.disabled=false;}
      }
      else if (action === "cancel-channel-analysis") {
        if (analysisActionPending.has(id)) return;
        if (!window.confirm("确定取消这条分析任务？已上传材料会保留，可稍后恢复。")) return;
        await api(`/analysis-runs/${id}/cancel`,{method:"POST"});await showChannelDetail(state.channelDetailId,"analysis");
      }
      else if (action === "apply-channel-analysis") {
        if (analysisActionPending.has(id)) return;
        const revision=auth.capture(),channelId=state.channelDetailId,generation=drawerGeneration,label=button.textContent;
        analysisActionPending.add(id);
        button.disabled=true;button.textContent="正在应用版本…";
        notify("正在保存云端生产版本，请稍候…");
        try {
          await api(`/analysis-runs/${id}/apply`,{method:"POST",expectedRevision:revision});
          if (!auth.isCurrent(revision)) return;
          notify("云端版本已生效，后续新运营包使用此版本");
          if (generation===drawerGeneration && state.channelDetailId===channelId && state.channelDetailTab==="analysis") {
            await showChannelDetail(channelId,"analysis");
          }
        } finally {
          analysisActionPending.delete(id);
          if (button.isConnected) {button.disabled=false;button.textContent=label;}
        }
      }
      else if (["resume-channel-analysis","wake-channel-analysis"].includes(action)) {
        if (analysisActionPending.has(id)) return;
        if (action === "resume-channel-analysis" && !window.confirm("请确认上次本机分析已停止，再继续。已保存的数据会保留。")) return;
        analysisActionPending.add(id);
        const label=button.textContent;
        button.disabled=true;button.textContent="正在处理…";
        try {
          const revision = auth.capture();
          if (action === "resume-channel-analysis") {
            const restored=await api(`/analysis-runs/${id}/resume`,{method:"POST",expectedRevision:revision,body:JSON.stringify({stopped_confirmed:true})});
            state.analysisHistoryPage=1;
            if (restored.status === "draft") {openModal("分析材料",analysisMaterialsForm(restored));return;}
            if (restored.status === "ready") {
              notify("已恢复原分析结果，可查看报告");
              await showChannelDetail(state.channelDetailId,"analysis");
              return;
            }
          }
          const config={...await prepareV14Executor(revision),task_type:"channel_analysis"};
          await localV14Request("/start",config);
          const current=await api(`/analysis-runs/${id}`);
          notify(current.status === "running" ? "分析已在执行，可点击刷新进度查看" : "已唤起本机执行器，等待领取任务；无需重复点击");
        } finally {
          analysisActionPending.delete(id);
          if (button.isConnected) {button.disabled=false;button.textContent=label;}
        }
        await showChannelDetail(state.channelDetailId,"analysis");
      }
      else if (action === "view-legacy-analysis-report") {
        await loadAnalysisReader(id,"report",button.dataset.channelId,button);
      }
      else if (action === "download-legacy-analysis-document") {
        const key=button.dataset.key,run=state.analysisReaderRun;
        if(run?.kind==="report" && ["profile","diagnosis","legacy_details"].includes(key)) downloadAnalysisText(run.result[key],`历史报告_${key}.md`);
      }
      else if (action === "view-analysis-result") {
        await loadAnalysisReader(id,"task",state.channelDetailId,button);
      }
      else if (action === "download-analysis-document") {
        const run=await api(`/analysis-runs/${id}`),key=button.dataset.key;
        const names={profile:"频道用户画像与长期经营档案.md",diagnosis:"频道当前运营诊断与运营包指导.md",generation_spec:run.input_snapshot.channel.original_name+"_生成规范.md",normalized_snapshot:"频道Analytics原始快照.json"};
        downloadAnalysisText(typeof run.result[key] === "string" ? run.result[key] : JSON.stringify(run.result[key],null,2),names[key]);
      }
      else if (action === "channel-detail-tab") await showChannelDetail(id, button.dataset.channelDetailTab);
      else if (action === "edit-channel-initialization") {
        const draft = await api(`/channels/${id}/initialization-draft`);
        openModal("频道初始化工作台", channelInitializationDraftForm(id, draft, state.channelDetail));
      }
      else if (action === "apply-channel-initialization") {
        if (!window.confirm("确认把初始化草稿应用到正式频道配置？已有同名关键词、标签和播放列表不会重复创建。")) return;
        const result = await api(`/channels/${id}/initialization-draft/apply`, { method: "POST" });
        notify(`已应用 ${result.applied_modules.length} 个模块；新增词条 ${result.created_keywords}、置顶评论 ${result.created_pinned_comments}、播放列表 ${result.created_playlists}`);
        state.channelDetail = null;
        await showChannelDetail(id, "basic");
      }
      else if (action === "add-channel-keyword") openModal("新增关键词或标签", channelKeywordForm(state.channelDetail.channel));
      else if (action === "delete-channel-keyword") {
        if (!window.confirm("确认从当前频道移除此关键词或标签？")) return;
        await api(`/channels/${button.dataset.channelId}/keywords/${id}`, { method: "DELETE" });
        state.channelDetail = null; await showChannelDetail(button.dataset.channelId, "basic");
      }
      else if (action === "add-pinned-comment") openModal("新增置顶评论", channelPinnedCommentForm(state.channelDetail.channel));
      else if (action === "activate-pinned-comment") {
        await api(`/channels/${button.dataset.channelId}/pinned-comment-templates/${id}/activate`, { method: "POST" });
        state.channelDetail = null; await showChannelDetail(button.dataset.channelId, "operations");
      }
      else if (action === "add-channel-playlist") openModal("新增播放列表", channelPlaylistForm(id));
      else if (action === "edit-channel-playlist") {
        const playlist = state.channelDetail.playlists.find(item => item.id === id);
        if (playlist) openModal("编辑播放列表", channelPlaylistForm(button.dataset.channelId, playlist));
      }
      else if (action === "create-youtube-playlist") {
        if (!window.confirm("确认在当前授权的 YouTube 频道创建这个播放列表？")) return;
        await api(`/channels/${button.dataset.channelId}/playlists/${id}/create-youtube`, { method: "POST" });
        notify("已创建 YouTube 播放列表并回填链接");
        state.channelDetail = null; await showChannelDetail(button.dataset.channelId, "operations");
      }
      else if (action === "drama-detail") await showDramaDetail(id);
      else if (action === "drama-tab") await showDramaDetail(id, button.dataset.dramaTab);
      else if (action === "edit-drama") { const drama = state.dramaDetail?.id === id ? state.dramaDetail : await api(`/dramas/${id}`); openModal("编辑剧目", dramaForm(drama)); }
      else if (action === 'initialization-skill-detail') {
        let module = state.skillCategories.find(c => c.id === 'channel-initialization')?.modules.find(m => m.skill_code === id);
        if (!module?.skill_id) {
          const modules = await api('/skill-categories/channel-initialization/sync', {method:'POST'});
          module = modules.find(m => m.skill_code === id);
          await showSkills();
        }
        if (module?.skill_id) await skillDetail(module.skill_id);
      }
      else if (action === 'skill-category') { state.skillCategoryId = id; await showSkills(); }
      else if (action === 'catalog-files') { if (state.skillCategoryId === 'package-production') await workflowSkills(id); else await catalogFiles(id); }
      else if (action === 'catalog-add-category') {
        openModal('新增 Skill 分类', `<form id="skillCategoryCreateForm" class="form-grid"><div class="field field-wide"><label>分类名称</label><input class="input" name="name" maxlength="80" required></div><div class="field field-wide"><label>用途说明</label><textarea class="textarea" name="description" maxlength="2000"></textarea></div><div class="form-actions"><button class="button button-primary" type="submit">创建分类</button></div></form>`);
      }
      else if (action === 'catalog-add-version') {
        openModal('添加 Skill 版本', `<form id="skillCatalogVersionForm" class="form-grid" data-category-id="${esc(state.skillCategoryId)}"><div class="field"><label>版本名称</label><input class="input" name="label" maxlength="80" placeholder="例如 V18 或 xy-yt-report-v3" required></div><div class="field"><label>完整 Skills ZIP</label><input class="input" name="file" type="file" accept=".zip" required></div><div class="field field-wide"><label>变更说明</label><textarea class="textarea" name="change_summary" required></textarea></div><p class="settings-muted field-wide">${state.skillCategoryId === 'package-production' ? '沿用运营包完整技能包格式，保留 zhiju-workflow.json。' : 'ZIP 根目录包含 SKILL.md，以及引用的 references、scripts 等完整文件。'} 新版本先保存为草稿，发布后再指定默认。</p><div class="form-actions"><button class="button button-primary" type="submit">保存为草稿</button></div></form>`);
      }
      else if (action === 'catalog-default') {
        await api(`/skill-categories/${state.skillCategoryId}/default`, {method:'POST', body:JSON.stringify({version_id:id})});
        if (state.skillCategoryId === 'package-production') state.workflowVersionId = id;
        notify('默认版本已更新；已有任务不变'); await showSkills();
      }
      else if (action === 'catalog-publish') {
        await api(`/skill-categories/${state.skillCategoryId}/versions/${id}/publish`, {method:'POST'});
        notify('版本已发布，请按需指定默认版本'); await showSkills();
      }
      else if (action === 'go-initialization-skills') { state.skillCategoryId = 'channel-initialization'; await loadView('skills'); }
      else if (action === "skill-detail") await skillDetail(id);
      else if (action === "view-demo-workorders") { state.date = state.demo?.batch?.start_date || localDate(); state.dateManuallySet = true; await loadView("workorders"); }
      else if (action === "delete-demo") { if (window.confirm("确认删除飞书前 20 条演示数据？正式数据不会被删除。")) { await api("/demo-data/feishu-first20", { method: "DELETE" }); state.demo = null; state.date = localDate(); state.dateManuallySet = false; closeDrawer(); notify("演示数据已全部删除"); await loadView("dashboard"); } }
      else if (action === "go-tasks") await loadView("workorders");
      else if (action === "go-image-settings") { state.settingsTab = "images"; await loadView("settings"); }
      else if (action === "open-media-viewer") {
        state.mediaViewer = { groupIndex: Number(button.dataset.groupIndex), assetIndex: Number(button.dataset.assetIndex) };
        renderMediaViewer();
      }
      else if (action === "close-media-viewer") closeMediaViewer();
      else if (action === "toggle-media-strip") {
        if (state.mediaViewer) {
          state.mediaViewer.stripOpen = !state.mediaViewer.stripOpen;
          el("mediaViewer")?.classList.toggle("is-strip-open", state.mediaViewer.stripOpen);
        }
      }
      else if (action === "step-media-viewer") {
        const group = state.visibleMediaGroups[state.mediaViewer?.groupIndex];
        if (group?.assets.length) {
          state.mediaViewer.assetIndex = (state.mediaViewer.assetIndex + Number(button.dataset.step) + group.assets.length) % group.assets.length;
          renderMediaViewer();
        }
      }
      else if (action === "select-media-viewer") {
        if (state.mediaViewer) {
          state.mediaViewer.assetIndex = Number(button.dataset.assetIndex);
          renderMediaViewer();
        }
      }
      else if (action === "set-package-image-directory") await choosePackageImageDirectory();
      else if (action === "migrate-package-image-records") {
        const revision = auth.capture();
        const directory = await getPackageImageDirectory();
        button.disabled = true;
        try {
          const result = await navigator.locks.request("zhiju-package-images", () => {
            if (auth.isCurrent(revision)) return packageImages.migrateLegacyRecords(window.indexedDB, directory);
          });
          if (result && auth.isCurrent(revision)) {
            const { migrated, skipped } = result;
            notify(migrated || skipped
              ? `已迁移并清除 ${migrated} 个旧记录${skipped ? `，保留 ${skipped} 个无法迁移的记录` : ""}。图片已保留。`
              : "没有旧下载记录需要迁移");
          }
        } finally { button.disabled = false; }
      }
      else if (action === "clear-package-images") {
        const revision = auth.capture();
        button.disabled = true;
        try {
          const directory = await getPackageImageDirectory();
          if (!auth.isCurrent(revision)) return;
          const count = await navigator.locks.request("zhiju-package-images", () =>
            packageImages.clear(window.indexedDB, directory, id, total => auth.isCurrent(revision) &&
              window.confirm(`清理《${button.dataset.title}》下载的 ${total} 张图片？`)));
          if (count !== null) notify(count ? `已清理 ${count} 张本地图片` : "此运营包没有可清理的本地下载图片");
        } finally { button.disabled = false; }
      }
      else if (action === "reveal-media-asset") {
        if (state.deployment === "cloud") {
          const revision = auth.capture();
          button.disabled = true;
          try {
            const packageTile = Boolean(button.dataset.downloadLabel);
            const directory = packageTile ? await getPackageImageDirectory() : null;
            if (!auth.isCurrent(revision)) return;
            const { blob, contentDisposition } = await api(`/media-assets/${encodeURIComponent(id)}/content?download=true`, {responseType: "blob", expectedRevision: revision});
            if (!blob.size) throw new Error("下载失败：原图内容为空");
            const encodedName = contentDisposition.match(/filename\*=utf-8''([^;]+)/i)?.[1];
            const originalName = encodedName ? decodeURIComponent(encodedName) : contentDisposition.match(/filename="([^"]+)"/i)?.[1] || `${id}.${blob.type.split("/")[1] || "png"}`;
            const filename = packageTile ? packageImages.downloadFilename(
              button.dataset.channelName, button.dataset.slotName, button.dataset.downloadLabel, originalName,
            ) : originalName;
            if (directory) {
              let saved;
              try {
                saved = await navigator.locks.request("zhiju-package-images", () => {
                  if (!auth.isCurrent(revision)) return null;
                  return packageImages.save(window.indexedDB, directory, button.dataset.packageId, id, filename, blob);
                });
              } catch (error) {
                if (!["NotAllowedError", "SecurityError", "NotFoundError"].includes(error.name)) throw error;
                throw new Error("无法写入图片目录，请点击「设置图片目录」重新授权");
              }
              if (!saved || !auth.isCurrent(revision)) return;
              notify(`已保存到「${directory.name}」：${saved}`);
            } else {
              const url = URL.createObjectURL(blob), link = document.createElement("a");
              link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 60000);
              notify("原图已交给浏览器下载");
            }
            try {
              const result = await api(`/media-assets/${encodeURIComponent(id)}/download-complete`, {method: "POST", expectedRevision: revision});
              state.packageItems.forEach(item => (item.media_assets || []).forEach(asset => { if (asset.id === id) asset.downloaded_at = result.downloaded_at; }));
              document.querySelectorAll('.package-asset-link[data-id]').forEach(tile => {
                if (tile.dataset.id === id) { const status = tile.querySelector(".asset-download-status"); if (status) status.hidden = false; }
              });
            } catch (error) { if (auth.isCurrent(revision)) notify(`原图已下载，但下载状态未保存：${error.message}`, true); }
          } finally { button.disabled = false; }
          return;
        }
        const result = await api(`/media-assets/${id}/reveal`, { method: "POST" });
        notify(`已打开文件夹：${result.folder}`);
      }
      else if (action === "view-media-package") {
        state.packageDetailOrigin = { view: "media", packageId: id, scrollY: window.scrollY };
        await showPackagePageDetail(id);
      }
      else if (action === "open-missing-prompts") {
        const group = state.mediaGroups.find(item => item.meta.package_id === id);
        state.packageDetailOrigin = { view: "media", packageId: id, scrollY: window.scrollY };
        await showPackagePageDetail(id, group?.missingRoles || []);
      }
      else if (action === "show-all-media") {
        state.mediaPackageId = "";
        state.mediaPage = 1;
        renderMediaGallery();
      }
      else if (action === "show-missing-media") jumpToMissingMediaGroup();
      else if (action === "show-media-package-missing") jumpToMissingMediaGroup(id);
      else if (action === "media-page") {
        state.mediaPage = Number(button.dataset.page);
        renderMediaGallery();
        el("mediaGallerySummary")?.scrollIntoView({ block: "start", behavior: "auto" });
      }
      else if (action === "toggle-media-run-history") {
        state.mediaRunHistoryExpanded = !state.mediaRunHistoryExpanded;
        state.mediaRunHistoryPage = 1;
        await loadMediaRunHistory();
      }
      else if (action === "media-run-history-page") {
        state.mediaRunHistoryPage = Number(button.dataset.page);
        await loadMediaRunHistory();
        el("mediaRunHistorySubtitle")?.scrollIntoView({ block: "center", behavior: "auto" });
      }
      else if (action === "reconcile-media-assets") {
        if (button.dataset.busy === "true") return;
        const originalContent = button.innerHTML;
        button.dataset.busy = "true";
        button.disabled = true;
        button.innerHTML = `<span class="inline-spinner inline-spinner-dark"></span> 正在校准…`;
        try {
          const result = await api("/image-processing/assets/reconcile", { method: "POST" });
          notify(`素材关联完成：新增 ${result.registered_assets}，绑定 ${result.bound_assets}，缺失文件 ${result.missing_files}`);
          await loadView("media", { preservePosition: true });
        } catch (error) {
          delete button.dataset.busy;
          button.disabled = false;
          button.innerHTML = originalContent;
          renderIcons();
          throw error;
        }
      }
      else if (action === "generate-run-logo") {
        if (button.dataset.busy === "true") return;
        const originalContent = button.innerHTML;
        button.dataset.busy = "true";
        button.disabled = true;
        button.innerHTML = `<span class="inline-spinner"></span> 正在生成…`;
        try {
          const run = await api(`/image-processing/runs/${id}/generate-logo`, { method: "POST" });
          notify(`已生成 ${run.generated_files} 张 Logo 图，并登记到素材资产`);
          await loadView("media", { preservePosition: true });
        } catch (error) {
          delete button.dataset.busy;
          button.disabled = false;
          button.innerHTML = originalContent;
          renderIcons();
          throw error;
        }
      }
      else if (action === "image-run-detail") {
        const run = state.imageRuns.find(item => item.id === id);
        if (run) {
          const rows = run.items.map(item => `<tr><td>${esc(item.original_filename)}</td><td>${tag(item.match_status)}</td><td>${esc(item.image_role || "—")}</td><td class="mono">${esc(item.output_path || item.stored_path)}</td><td>${esc(item.error_message || "—")}</td></tr>`);
          openDrawer(`${run.batch_number} 处理明细`, table(["原文件", "匹配", "图片位", "文件路径", "说明"], rows, 820));
        }
      }
      else if (action === "go-workorders") await loadView("workorders");
      else if (action === "go-schedules") await loadView("schedules");
      else if (action === "add-device") openModal("新增设备", deviceForm());
      else if (action === "edit-device") { const device = (state.devices || []).find(item => item.id === id); if (device) openModal("编辑设备", deviceForm(device)); }
      else if (action === "register-current-device") { await api("/devices/register-current", { method: "POST" }); notify("当前设备已登记"); await loadView("settings"); }
      else if (action === "switch-database-environment") {
        button.disabled = true;
        const environment = button.dataset.environment;
        await api("/settings/runtime/environment", { method: "PUT", body: JSON.stringify({ environment }) });
        auth.clear();
        el("loginStatus").textContent = environment === "production"
          ? "已切换到生产数据库，请使用生产账号登录。"
          : "已切换到开发数据库，请使用开发账号登录。";
      }
      else if (action === "build-runtime-package") { button.disabled = true; await api("/runtime-packages/build", { method: "POST" }); notify("运行包构建完成"); await loadView("settings"); }
      else if (action === "restore-default-icon") { await api("/settings/app-icon/restore-default", { method: "POST" }); notify("默认应用图标已恢复"); await loadView("settings"); }
      else if (action === "import-legacy-youtube-oauth") {
        button.disabled = true;
        await api("/settings/youtube-oauth/import-legacy", { method: "POST" });
        notify("旧版 Google OAuth 凭证已导入钥匙串");
        await loadView("settings", { preservePosition: true });
      }
      else if (action === "authorize-youtube-channel") {
        const popup = window.open("about:blank", "zhiju-youtube-oauth", "popup,width=680,height=780");
        if (!popup) throw new Error("浏览器阻止了授权窗口，请允许此站点打开弹窗");
        button.disabled = true;
        try {
          const authorization = await api(`/channels/${id}/youtube-authorization/start`, { method: "POST" });
          popup.location.href = authorization.authorization_url;
          popup.focus();
        } catch (error) {
          popup.close();
          throw error;
        } finally { button.disabled = false; }
      }
      else if (action === "schedule-video-review") await showScheduleVideoReview(id);
      else if (action === "select-schedule-youtube") {
        const video = state.scheduleVideoReview?.videos.find(v => v.video_id === button.dataset.videoId);
        const confirmUnknown = video?.language_check === "unknown";
        if (confirmUnknown && !window.confirm("无法根据原始文件名确认语言。请先核对视频实际语言，确认它与频道语言一致后继续。")) return;
        button.disabled = true;
        try {
          await api(`/schedules/${id}/youtube-selection`, { method: "POST", body: JSON.stringify({ video_id: button.dataset.videoId, confirm_unknown_language: confirmUnknown }) });
          closeModal();
          await loadView(state.view, { preservePosition: true });
          notify("已保存本次视频选择，后续同步不会自动替换");
        } finally { button.disabled = false; }
      }
      else if (action === "sync-schedule-channel") {
        button.disabled = true;
        try {
          const result = await api(`/channels/${state.scheduleChannelId}/youtube-videos/sync`, { method: "POST" });
          await loadView("schedules", { preservePosition: true });
          notify(`频道视频同步完成：读取 ${result.fetched} 条`);
        } finally { button.disabled = false; }
      }
      else if (action === "sync-youtube-videos") {
        button.disabled = true;
        const result = await api(`/channels/${id}/youtube-videos/sync`, { method: "POST" });
        notify(`视频同步完成：拉取 ${result.fetched} 条，新增 ${result.inserted} 条，更新 ${result.updated} 条，已绑定 ${result.bound} 条，待绑定 ${result.unmatched} 条`);
        await loadView("channels", { preservePosition: true });
      }
      else if (action === "add-integration") openModal("新增第三方服务", integrationForm());
      else if (action === "add-integration-account") openModal("添加第三方账号", integrationAccountForm(id));
      else if (action === "add-credential") openModal("添加凭证引用", credentialForm(id));
    } catch (error) { notify(error.message, true); }
    finally {
      if (["v14-start", "v14-wake"].includes(action)) button.disabled = false;
    }
  });

  document.addEventListener("change", async event => {
    if (event.target.id === "executorDefaultModel") {
      const custom = event.target.value === CUSTOM_EXECUTOR_MODEL;
      const input = el("executorCustomModel");
      el("executorCustomModelLabel").hidden = !custom;
      input.hidden = input.disabled = !custom;
      input.required = custom;
      if (custom) input.focus();
      return;
    }
    if (event.target.id === "schedulePlanDailyCount") {
      const fields = el("schedulePlanTopics");
      const previous = Object.fromEntries([...fields.querySelectorAll("[data-topic-slot]")].map(select => [select.dataset.topicSlot, select.value]));
      fields.innerHTML = scheduleTopicFields(Number(event.target.value), previous);
      return;
    }
    if (event.target.id === "ledgerChannel") { state.ledgerChannelId = event.target.value; state.ledgerPage = 1; await loadView("channelLedger"); }
    if (event.target.name === 'mode' && event.target.closest('#channelAnalysisCreateForm')) {
      event.target.closest('form').querySelector('[data-periodic-material-flags]').hidden = event.target.value === 'initial';
    }
    if (event.target.id === 'catalogFileSelect') { await catalogFiles(state.catalogFileVersionId, event.target.value); return; }
    if (event.target.matches('[data-workflow-selector]')) state.workflowVersionId = event.target.value;
    if (event.target.matches('[data-workflow-compare]')) {
      try { await workflowSkills(event.target.dataset.id, event.target.dataset.skill, event.target.value); }
      catch (error) { notify(error.message, true); }
      return;
    }
    if (event.target.id === "scheduleTaskSelectAll") {
      document.querySelectorAll(".schedule-task-check").forEach(item => { if (!item.disabled) item.checked = event.target.checked; });
      updateScheduleSelectionCount();
    }
    if (event.target.matches(".schedule-task-check")) updateScheduleSelectionCount();
    if (event.target.name === "lease_mode") accountCenter.syncLeaseMode(event.target.form);
    if (event.target.matches("[data-import-country]")) {
      const country = state.channelImport?.countries?.find(item => item.code === event.target.value);
      const row = event.target.closest("[data-import-row]");
      if (country && row) {
        row.querySelector("[data-import-language]").value = country.recommended_language;
        row.querySelector("[data-import-timezone]").value = country.recommended_timezone;
      }
    }
    if (["scheduleDate", "cadenceDate", "taskDate", "workDate", "packageDate"].includes(event.target.id)) { state.date = event.target.value || localDate(); state.dateManuallySet = true; await loadView(state.view); }
    if (event.target.id === "scheduleChannelFilter") { state.scheduleChannelId = event.target.value; state.scheduleFullPage = 1; await loadView("schedules"); }
    if (event.target.id === "packageChannel") {
      if (state.packageViewMode === "channel") state.packageHistoryChannel = event.target.value;
      else state.packageChannel = event.target.value;
      await loadView("packages");
    }
    if (event.target.id === "packageStatus") { state.packageStatus = event.target.value; await loadView("packages"); }
    if (event.target.id === "mediaBatchFilter") {
      state.mediaBatchId = event.target.value;
      state.mediaPackageId = "";
      state.mediaLanguage = "";
      state.mediaChannel = "";
      state.mediaStatus = "";
      state.mediaMissingPackageId = "";
      state.mediaPage = 1;
      state.mediaRunHistoryExpanded = false;
      state.mediaRunHistoryPage = 1;
      el("mediaRunHistorySubtitle").textContent = "正在读取所选批次历史…";
      el("mediaRunHistory").innerHTML = `<div class="loading-inline">处理历史加载中</div>`;
      el("mediaGallerySummary").textContent = "正在读取所选批次素材…";
      el("mediaGalleryContent").innerHTML = `<div class="loading-inline">素材列表加载中</div>`;
      try { await Promise.all([loadMediaRunHistory(), loadMediaGalleryAssets()]); } catch (error) { notify(error.message, true); }
    }
    if (event.target.id === "mediaLanguageFilter") { state.mediaLanguage = event.target.value; state.mediaPage = 1; renderMediaGallery(); }
    if (event.target.id === "mediaChannelFilter") { state.mediaChannel = event.target.value; state.mediaPage = 1; renderMediaGallery(); }
    if (event.target.id === "mediaStatusFilter") { state.mediaStatus = event.target.value; state.mediaPage = 1; renderMediaGallery(); }
    if (event.target.id === "scheduleChannel" && event.target.value) { try { await loadChannelScheduling(event.target.value); } catch (error) { notify(error.message, true); } }
  });
  document.addEventListener("change", event => {
    changePackageSelection(event.target);
    if(event.target.id==='xiaowuFiles')selectXiaowuFiles(event.target.files);
  });
  for(const type of ['dragover','dragleave','drop'])document.addEventListener(type,event=>{
    const zone=event.target.closest?.('#xiaowuDropzone');
    if(!zone)return;
    event.preventDefault();zone.classList.toggle('is-dragover',type==='dragover');
    if(type==='drop')selectXiaowuFiles(event.dataTransfer.files);
  });
  document.addEventListener("input", event => {
    if (event.target.id === "xiaowuCid-channel-search") {
      const select = el("xiaowuCid-channel");
      select.innerHTML = cidChannelOptions(cidEditorChannels, event.target.value, select.value);
    }
    if (event.target.id === "packageSearch") {
      state.packageSearch = event.target.value;
      resetPackageInspection();
      const clearButton = document.querySelector('[data-action="clear-package-search"]');
      if (clearButton) clearButton.hidden = !state.packageSearch;
      renderPackageListResults();
    }
  });
  document.addEventListener("submit", async event => {
    if (["loginForm", "tenantSwitchForm"].includes(event.target.id)) return;
    if (!auth.current()) { event.preventDefault(); return; }
    event.preventDefault(); const expectedRevision = auth.capture(); const form = event.target; const data = formData(form);
    if (form.id === "scheduleCommunityBatchForm") {
      const submit = form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      const ids = JSON.parse(data.schedule_ids);
      submit.disabled = true;
      try {
        const result = await api("/schedules/community-batch", { method: "PATCH", expectedRevision,
          body: JSON.stringify({ schedule_ids: ids, community_count: Number(data.community_count) }) });
        if (!auth.isCurrent(expectedRevision)) return;
        if (form.isConnected) closeModal();
        if (state.view === "schedules") {
          const mode = state.scheduleViewMode, channel = state.scheduleChannelId, date = state.date, page = state.scheduleFullPage;
          await loadView("schedules", { preservePosition: true });
          if (state.view === "schedules" && state.scheduleViewMode === mode && state.scheduleChannelId === channel &&
              state.date === date && state.scheduleFullPage === page) {
            const selected = new Set(ids);
            document.querySelectorAll(".schedule-task-check").forEach(box => {
              if (!box.disabled && selected.has(box.value)) box.checked = true;
            });
            updateScheduleSelectionCount();
          }
        }
        notify(`已将 ${result.updated} 条排期统一设为 ${result.community_count} 套社群`);
      } catch (error) {
        if (auth.isCurrent(expectedRevision)) notify(error.message, true);
      } finally {
        submit.disabled = false;
      }
      return;
    }
    if (form.id === "xiaowuCidForm") {
      try { saveCidRecord(data); } catch (error) { notify(error.message, true); }
      return;
    }
    if (form.id === "xiaowuUploadForm") { await uploadXiaowu(form); return; }
    if (form.id === "channelOrderForm") {
      if (form.dataset.busy === "true") return;
      form.dataset.busy = "true";
      try {
        const ids = [...state.channelOrderIds];
        const index = ids.indexOf(data.channel_id);
        if (index < 0) throw new Error("频道清单已变化，请重新打开移动位置");
        const [id] = ids.splice(index, 1);
        ids.splice(Number(data.position), 0, id);
        await api("/channels/order", { method: "PUT", body: JSON.stringify({ channel_ids: ids }), expectedRevision });
        if (!auth.isCurrent(expectedRevision)) return;
        closeModal();
        await loadView("channels", { preservePosition: true });
        notify("频道顺序已保存，相关页面及后续待领取任务按新顺序执行");
      } catch (error) { notify(error.message, true); }
      finally { form.dataset.busy = "false"; }
      return;
    }
    if (form.id === "accountAdminForm") {
      if (form.dataset.busy === "true") return;
      const submit = form.querySelector('button[type="submit"]');
      const feedback = el("accountFormError");
      try {
        const command = accountCenter.command(form.dataset.accountForm, data, state.accountModel);
        for (const input of form.querySelectorAll('input[type="password"]')) input.value = "";
        form.dataset.busy = "true"; submit.disabled = true; feedback.hidden = true;
        const saved = await api(command.path, command.options);
        if (form.dataset.accountForm === "new-tenant") state.accountTenantId = saved.id;
        closeModal();
        await auth.resolveBootstrap(api);
        await loadView("accounts"); notify("账号资料已保存");
      } catch (error) {
        if (error.status !== 401 && error.name !== "AbortError" && auth.current()) { feedback.textContent = error.message; feedback.hidden = false; }
      } finally { delete form.dataset.busy; submit.disabled = false; }
      return;
    }
    try {
      if (form.id === 'skillCategoryCreateForm' || form.id === 'skillCatalogVersionForm') {
        if (form.dataset.busy) return;
        form.dataset.busy = 'true';
        const submit = form.querySelector('[type="submit"]'); submit.disabled = true;
        try {
          if (form.id === 'skillCategoryCreateForm') {
            const category = await api('/skill-categories', {method:'POST', body:JSON.stringify(data), expectedRevision});
            state.skillCategoryId = category.id;
          } else {
            await api(`/skill-categories/${encodeURIComponent(form.dataset.categoryId)}/versions`, {method:'POST', body:new FormData(form), expectedRevision});
          }
          closeModal(); await showSkills(); notify('已保存');
        } finally { delete form.dataset.busy; submit.disabled = false; }
        return;
      }
      if (form.id === "scheduleMonitorFilterForm") {
        const values=new FormData(form);state.scheduleMonitorSearch=String(values.get("search") || "").trim();state.scheduleMonitorStatus=String(values.get("status") || "active");state.scheduleMonitorPage=1;
        await loadView("scheduleProgress");return;
      }
      if (form.id === "channelAnalysisCreateForm") {
        if (form.dataset.busy) return; form.dataset.busy="true";
        try {
          if (data.mode === 'initial') {
            const config={...await prepareV14Executor(expectedRevision),task_type:'channel_analysis'};
            const run=await api(`/channels/${form.dataset.channelId}/cold-start`, {method:'POST',expectedRevision,
              body:JSON.stringify({chinese_meaning:data.chinese_meaning,positioning:data.positioning,language:data.language,market:data.market})});
            state.analysisHistoryPage=1;closeModal();
            try {await localV14Request('/start',config);} catch(error) {throw new Error(`冷启动已排队，但本机唤起失败：${error.message}，请重试唤起`);}
            await showChannelDetail(state.channelDetailId,'analysis');notify('新频道冷启动已排队，无需上传运营材料');
            return;
          }
          const run=await api(`/channels/${form.dataset.channelId}/analysis-runs`,{method:"POST",body:JSON.stringify({mode:data.mode,positioning:data.positioning,posts_not_applicable:!!form.elements.posts_not_applicable.checked,ab_not_applicable:!!form.elements.ab_not_applicable.checked}),expectedRevision});
          state.analysisHistoryPage=1;openModal("分析材料",analysisMaterialsForm(run));await showChannelDetail(state.channelDetailId,"analysis");
        } finally {delete form.dataset.busy;}
        return;
      }
      if (form.id === "channelAnalysisMaterialsForm") {
        if (form.dataset.busy) return; form.dataset.busy="true";
        try {
          const runId=form.dataset.runId;
          for (const input of form.querySelectorAll('input[type="file"]')) {
            if (!input.files.length) continue;
            const status=input.closest(".analysis-material-slot").querySelector(".analysis-material-uploaded");
            const saved=JSON.parse(status.dataset.savedNames || "[]");
            updateAnalysisMaterialStatus(input,"uploading");
            try {
              const pending=Array.from(input.files);
              for (let index=0;index<pending.length;index++) {
                const file=pending[index];
                const body=new FormData();body.append("kind",input.name);body.append("file",file);
                if(input.dataset.studioRole) {body.append("studio_role",input.dataset.studioRole);body.append("filter_scope",String(form.elements.studio_filter_scope?.value || "").trim());}
                await api(`/analysis-runs/${runId}/materials`,{method:"POST",body,expectedRevision});
                if(input.name!=="ab") saved.length=0;
                saved.push(file.name);status.dataset.savedNames=JSON.stringify(saved);
                const remaining=new DataTransfer();pending.slice(index+1).forEach(item=>remaining.items.add(item));input.files=remaining.files;
              }
              updateAnalysisMaterialStatus(input,"uploaded");
            } catch(error) {updateAnalysisMaterialStatus(input,"failed");throw error;}
          }
          const config={...await prepareV14Executor(expectedRevision),task_type:"channel_analysis"};
          if(form.dataset.dualWindow==="true" && Number(config.executor_protocol || 0)<15) throw new Error("双周期分析需要更新本机执行器，请安装新版后重新唤起");
          await api(`/analysis-runs/${runId}/start`,{method:"POST",expectedRevision});
          state.analysisHistoryPage=1;closeModal();
          try {await localV14Request("/start",config);} catch(error) {throw new Error(`分析已排队，但本机唤起失败：${error.message}。请重试唤起。`);}
          await showChannelDetail(state.channelDetailId,"analysis");notify("频道分析已开始");
        } finally {delete form.dataset.busy;}
        return;
      }
      if (form.id === 'workflowUploadForm' || form.id === 'workflowReplaceForm') {
        const body = new FormData(form);
        if (form.dataset.busy) return;
        form.dataset.busy = 'true';
        try {
          const replacing = form.id === 'workflowReplaceForm';
          await api(replacing ? `/workflow-versions/${data.version_id}` : '/workflow-versions', {method: replacing ? 'PUT' : 'POST', body, expectedRevision});
          notify('整套 Skills 已保存为草稿'); closeModal(); await loadView('settings');
        } finally { delete form.dataset.busy; }
        return;
      }
      if (form.id === "v14SettingsForm") {
        const previous = state.v14Config || {};
        async function readJsonFile(name, fallback) {
          const file = form.elements[name].files?.[0];
          if (!file) { if (!fallback) throw new Error("请上传规则和频道材料 JSON"); return fallback; }
          if (file.size > 5 * 1024 * 1024) throw new Error("配置 JSON 不能超过 5 MB");
          return JSON.parse(await file.text());
        }
        const rules = previous.rules || {}; // Only existing legacy snapshots use these rules.
        const channelInputs = await readJsonFile("channels_file", previous.channel_inputs);
        const model = (data.default_model === CUSTOM_EXECUTOR_MODEL ? data.custom_model : data.default_model)?.trim();
        if (!model) throw new Error("请选择模型或填写模型名");
        const payload = {host_id: data.host_id.trim(), account_profile: data.account_profile.trim(), default_model: model, available_models: [...new Set([...(previous.available_models || []), ...EXECUTOR_MODEL_OPTIONS, model])], rules, channel_inputs: channelInputs, default_schedule_drama_kind: data.default_schedule_drama_kind || previous.default_schedule_drama_kind || "ai_live_action"};
        await api("/v14/settings", {method: "PUT", body: JSON.stringify(payload), expectedRevision});
        state.v14Config = payload; notify("V14 配置已保存；旧运行快照不变"); closeModal();
        if (state.view === "settings") await loadView("settings");
        return;
      }
      if (form.id === "v14BatchResumeForm") {
        if (!form.elements.stopped_confirmed.checked) throw new Error("请先确认旧进程已停止");
        await resumeMany(JSON.parse(data.run_ids), data.batch_date);
        return;
      }
      if (form.id === "v14ResumeForm") {
        if (!form.elements.stopped_confirmed.checked) throw new Error("请先确认旧进程已停止");
        const config = await prepareV14Executor(expectedRevision);
        await api(`/v14/runs/${data.run_id}/resume`, {method: "POST", body: JSON.stringify({stopped_confirmed: true, retry_content: data.retry_content === "true"}), expectedRevision});
        await wakeV14Executor(config, expectedRevision);
        closeModal(); await workDetail(data.work_id); return;
      }
      if (form.id === "youtubeChannelImportForm") {
        const importSessionId = form.dataset.importSessionId;
        const selections = [...form.querySelectorAll("[data-import-row]")]
          .filter(row => row.querySelector("[data-import-candidate]").checked)
          .map(row => ({
            candidate_id: row.dataset.candidateId,
            operational_name: row.querySelector("[data-import-name]").value.trim() || null,
            target_country_code: row.querySelector("[data-import-country]").value,
            default_language: row.querySelector("[data-import-language]").value.trim() || null,
            timezone: row.querySelector("[data-import-timezone]").value.trim() || null,
            default_genre: row.querySelector("[data-import-genre]").value.trim(),
          }));
        if (!selections.length) throw new Error("请至少选择一个 YouTube 频道");
        if (selections.some(item => !item.default_genre)) throw new Error("请填写所选频道的默认题材");
        const result = await api(`/youtube/channel-imports/${encodeURIComponent(importSessionId)}/commit`, { method: "POST", body: JSON.stringify({ selections }) });
        const missing = result.channel_material_issues || [];
        notify(`已录入 ${result.channels.length} 个 YouTube 频道${missing.length ? `；${missing.length} 个频道生产资料未齐，请查看频道列表缺项` : "；生产资料已齐"}`);
        state.channelImport = null; closeModal(); await loadView("channels");
        return;
      }
      if (form.id === "channelForm") { data.daily_publish_count = Number(data.daily_publish_count); data.country_code = data.country_code.toUpperCase(); for (const key of ["operational_name", "default_genre"]) if (!data[key]) data[key] = null; await api("/channels", { method: "POST", body: JSON.stringify(data) }); notify("频道已保存"); closeModal(); await loadView("channels"); }
      if (form.id === "channelHubForm") {
        const channelId = data.channel_id; delete data.channel_id;
        for (const key of ["chinese_meaning", "default_genre", "drama_type", "description", "positioning", "avatar_prompt", "banner_prompt", "popup_scheme", "title_template", "fixed_symbol"]) data[key] = data[key].trim() || null;
        if ("launch_playlist_id" in data) data.launch_playlist_id = data.launch_playlist_id || null;
        state.channelDetail = await api(`/channels/${channelId}/hub`, { method: "PUT", body: JSON.stringify(data) });
        notify("频道资料已保存"); await showChannelDetail(channelId, state.channelDetailTab);
      }
      if (form.id === "channelInitializationDraftForm") {
        const channelId = data.channel_id; delete data.channel_id;
        const splitList = value => value.split(/[，,\n]/).map(item => item.trim()).filter(Boolean);
        data.keywords = splitList(data.keywords);
        data.tags = splitList(data.tags);
        data.playlists = data.playlists.split(/\n/).map(item => item.trim()).filter(Boolean);
        for (const key of ["description", "avatar_prompt", "banner_prompt", "pinned_comment", "title_template", "popup_scheme", "initial_audience", "initial_analysis", "operating_reference"]) data[key] = data[key].trim() || null;
        await api(`/channels/${channelId}/initialization-draft`, { method: "PUT", body: JSON.stringify(data) });
        notify("频道初始化草稿已保存"); closeModal();
      }
      if (form.id === "channelKeywordForm") {
        const channelId = data.channel_id; delete data.channel_id;
        await api(`/channels/${channelId}/keywords`, { method: "POST", body: JSON.stringify({ ...data, weight: 0.5, source: "manual" }) });
        notify("频道词条已保存"); closeModal(); state.channelDetail = null; await showChannelDetail(channelId, "basic");
      }
      if (form.id === "channelPinnedCommentForm") {
        const channelId = data.channel_id; delete data.channel_id; data.activate = data.activate === "true";
        await api(`/channels/${channelId}/pinned-comment-templates`, { method: "POST", body: JSON.stringify(data) });
        notify("置顶评论已保存"); closeModal(); state.channelDetail = null; await showChannelDetail(channelId, "operations");
      }
      if (form.id === "channelPlaylistForm") {
        const channelId = data.channel_id, playlistId = data.playlist_id; delete data.channel_id; delete data.playlist_id;
        data.sort_order = Number(data.sort_order);
        for (const key of ["chinese_name", "url", "local_description", "chinese_description"]) data[key] = data[key].trim() || null;
        await api(playlistId ? `/channels/${channelId}/playlists/${playlistId}` : `/channels/${channelId}/playlists`, { method: playlistId ? "PATCH" : "POST", body: JSON.stringify(data) });
        notify("播放列表已保存"); closeModal(); state.channelDetail = null; await showChannelDetail(channelId, "operations");
      }
      if (form.id === "channelLogoForm") {
        const payload = new FormData();
        payload.append("left_logo", form.elements.left_logo.files[0]);
        payload.append("right_logo", form.elements.right_logo.files[0]);
        payload.append("template", form.elements.template.files[0]);
        await api(`/channels/${data.channel_id}/logo-profile`, { method: "PUT", body: payload });
        notify("Logo 素材已上传并自动校准"); closeModal(); await loadView("channels");
      }
      if (form.id === "imageWorkspaceForm") { await api("/settings/image-workspace", { method: "PUT", body: JSON.stringify({ root_path: data.root_path }) }); notify("图片目录已保存"); await loadView("settings"); }
      if (form.id === "channelDramaTypeForm") {
        const typeId = data.type_id; delete data.type_id;
        data.sort_order = Number(data.sort_order); data.description = data.description.trim() || null;
        if (typeId) delete data.code;
        await api(typeId ? `/settings/channel-drama-types/${typeId}` : "/settings/channel-drama-types", { method: typeId ? "PUT" : "POST", body: JSON.stringify(data) });
        notify(typeId ? "短剧类型已更新" : "短剧类型已新增"); closeModal(); await loadView("settings");
      }
      if (form.id === "imageImportForm") {
        if (form.dataset.busy === "true") return;
        const files = window.ZhijuMediaGallery.filterImportFiles([
          ...form.elements.folder_files.files,
          ...form.elements.image_files.files,
        ]);
        if (!files.length) throw new Error("请选择图片；.DS_Store 已自动忽略");
        const submitButton = form.querySelector('button[type="submit"]');
        const progress = form.querySelector(".operation-progress");
        const originalContent = submitButton.innerHTML;
        form.dataset.busy = "true";
        submitButton.disabled = true;
        submitButton.innerHTML = `<span class="inline-spinner"></span> 正在导入…`;
        progress.textContent = `正在上传并分类 ${files.length} 张图片，完成前请勿重复操作`;
        const payload = new FormData(); payload.append("batch_id", data.batch_id);
        files.forEach(file => payload.append("files", file, file.name));
        try {
          const run = await api("/image-processing/import", { method: "POST", body: payload });
          notify(run.unmatched_files
            ? `分类完成：匹配 ${run.matched_files}，未匹配 ${run.unmatched_files}（图片已保留，可在处理明细查看）`
            : `分类完成：匹配 ${run.matched_files}，未匹配 0`);
          await loadView("media", { preservePosition: true });
        } catch (error) {
          delete form.dataset.busy;
          submitButton.disabled = false;
          submitButton.innerHTML = originalContent;
          progress.textContent = "导入失败，请根据提示修正后重试";
          renderIcons();
          throw error;
        }
      }
      if (form.matches(".cadence-template-form")) {
        const count = Number(form.dataset.cadenceCount), slots = [];
        for (let slotNumber = 1; slotNumber <= count; slotNumber += 1) slots.push({ slot_number: slotNumber, slot_type: data[`slot_${slotNumber}_type`], local_video_time: data[`slot_${slotNumber}_time`], engagement_offset_minutes: Number(data[`slot_${slotNumber}_offset`]) });
        await api(`/cadence-templates/${count}`, { method: "PUT", body: JSON.stringify({ slots }) });
        notify(`${count}更档期模板已保存`); await loadView("settings");
      }
      if (form.id === "dramaForm") {
        const dramaId = data.drama_id; delete data.drama_id;
        data.aliases = data.aliases.split(/[,，]/).map(x => x.trim()).filter(Boolean);
        data.core_terms = data.core_terms.split(/[,，]/).map((term, index) => ({ term_type: "keyword", term: term.trim(), weight: Math.max(.1, 1 - index * .1), source: "manual" })).filter(x => x.term);
        for (const key of ["batch_name", "baidu_cloud_url", "content_summary", "plot_archive", "plot_pattern", "core_personas"]) if (!data[key]) data[key] = null;
        data.expires_at = data.expires_at ? `${data.expires_at}T23:59:59` : null;
        await api(dramaId ? `/dramas/${dramaId}` : "/dramas", { method: dramaId ? "PATCH" : "POST", body: JSON.stringify(data) });
        notify(dramaId ? "剧目资料已更新" : "剧目已入库"); closeModal(); closeDrawer(); await loadView("dramas", { preservePosition: true });
      }
      if (form.id === "dramaBulkForm") {
        const file = form.elements.csv_file.files[0];
        if (!file) throw new Error("请选择 CSV 文件");
        const result = await api("/dramas/bulk-csv", { method: "POST", expectedRevision, body: JSON.stringify({ content: await file.text(), drama_kind: data.drama_kind }) });
        notify(`批量录入完成：新增 ${result.rows_inserted}，更新 ${result.rows_updated}，跳过 ${result.rows_skipped}`); closeModal(); await loadView("dramas", { preservePosition: true });
      }
      if (form.id === "dramaProgressForm") {
        const dramaId = data.drama_id; delete data.drama_id;
        data.episode_count = data.episode_count === "" ? null : Number(data.episode_count);
        data.total_duration_seconds = data.total_duration_seconds === "" ? null : Number(data.total_duration_seconds);
        data.last_error = data.last_error.trim() || null;
        await api(`/dramas/${dramaId}/production-state`, { method: "PUT", body: JSON.stringify(data) });
        notify("制剧进度已保存"); closeModal();
        if (!el("drawerBackdrop").hidden && state.dramaDetail?.id === dramaId) await showDramaDetail(dramaId, "production");
        if (state.view === "dramaProgress") await loadView("dramaProgress", { preservePosition: true });
      }
      if (form.id === "communityRequirementForm") {
        const count = Number(data.community_count);
        const config = data.has_work && count > 0 ? await prepareV14Executor(expectedRevision) : null;
        const result = await api(`/${data.entity_kind}/${data.entity_id}/community`, { method: "PATCH", expectedRevision, body: JSON.stringify({community_count: count}) });
        closeModal();
        await loadView(state.view, { preservePosition: true });
        if (result.run?.status === "queued" && config) await wakeV14Executor(config, expectedRevision);
        notify(result.run?.status === "queued" ? "社群已排队补产，已保留上游结果" : "社群数量已保存，排期与工单已联动");
      }
      if (form.id === "sourceVideoForm") {
        const entityType = data.entity_type, entityId = data.entity_id;
        const payload = { source_video_url: data.source_video_url.trim() || null, source_video_id: data.source_video_id.trim() || null };
        await api(`/${entityType === "task" ? "tasks" : "schedules"}/${entityId}/source-video`, { method: "PATCH", body: JSON.stringify(payload) });
        notify("视频信息已更新，排期与工单已联动"); closeModal(); await loadView(state.view, { preservePosition: true });
      }
      if (form.id === "skillForm") { await api("/skills", { method: "POST", body: JSON.stringify(data) }); notify("Skill 已创建"); closeModal(); await loadView("skills"); }
      if (form.id === "skillVersionForm") {
        const skillId = data.skill_id, versionId = data.version_id; delete data.skill_id; delete data.version_id;
        data.change_summary = data.change_summary.trim() || null; data.created_by = data.created_by.trim() || null;
        await api(versionId ? `/skills/${skillId}/versions/${versionId}` : `/skills/${skillId}/versions`, { method: versionId ? "PUT" : "POST", body: JSON.stringify(data) });
        notify(versionId ? "Skill 草稿已更新" : "Skill 版本草稿已创建"); closeModal(); await skillDetail(skillId);
      }
      if (form.id === "scheduleManualPreviewForm") {
        const submit = form.querySelector('[type="submit"]');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          const rows = Array.from(form.querySelectorAll("[data-preview-slot]"), select => ({
            publish_date: select.dataset.date,
            publish_slot_id: select.dataset.previewSlot,
            drama_id: select.value || null,
          }));
          await api(`/schedule-plans/${form.dataset.planId}/manual-preview`, {
            method: "PUT", body: JSON.stringify(rows), expectedRevision,
          });
          if (auth.isCurrent(expectedRevision)) {
            notify("人工选片已保存到待确认预览");
            await openSchedulePlanning(form.dataset.channelId, form.dataset.planId);
          }
        } finally { if (submit.isConnected) submit.disabled = false; }
        return;
      }
      if (form.id === "schedulePlanForm") {
        const revision=auth.capture(), channelId=form.dataset.channelId;
        const submit=form.querySelector('[type="submit"]'); submit.disabled=true;
        try {
          const {start_date, end_date} = data;
          const daily_count = Number(data.daily_count);
          const slot_topics = Object.fromEntries(Object.entries(data)
            .filter(([name]) => name.startsWith("slot_topic_"))
            .map(([name, topic]) => [name.slice("slot_topic_".length), topic]));
          if (Object.keys(slot_topics).length !== daily_count || Object.values(slot_topics).some(topic => !Object.hasOwn(scheduleTopicLabels, topic))) {
            throw new Error("请先为本次每个档位选择题材；档期模板未配齐时请先配置");
          }
          const config={...await prepareV14Executor(revision, true),task_type:"channel_scheduling"};
          const plan=await api(`/channels/${channelId}/schedule-plans`, {method:"POST",body:JSON.stringify({start_date,end_date,daily_count,slot_topics,drama_kind:data.drama_kind,executor_protocol:config.executor_protocol}),expectedRevision:revision});
          try { await localV14Request("/start",config); }
          catch (error) { notify(`规划已排队，本机唤起失败：${error.message}，可点击唤起执行器重试`,true); }
          if (auth.isCurrent(revision)) await openSchedulePlanning(channelId,plan.id);
        } finally { if (submit.isConnected) submit.disabled=false; }
      }
      if (form.id === "scheduleForm") { const channelId = data.channel_id; delete data.channel_id; data.community_count = Number(data.community_count); data.priority = Number(data.priority); if (!data.playlist_id) data.playlist_id = null; data.idempotency_key = idempotency("schedule", channelId, data.drama_id, data.publish_date); await api(`/channels/${channelId}/schedules`, { method: "POST", body: JSON.stringify(data) }); notify("排期已保存"); closeModal(); state.date = data.publish_date; state.scheduleChannelId = channelId; await loadView("schedules"); }
      if (form.id === "publishSlotForm") { const channelId = data.channel_id, slotId = data.publish_slot_id; delete data.channel_id; delete data.publish_slot_id; data.slot_number = Number(data.slot_number); const path = slotId ? `/channels/${channelId}/publish-slots/${slotId}` : `/channels/${channelId}/publish-slots`; await api(path, { method: slotId ? "PATCH" : "POST", body: JSON.stringify(data) }); notify("频道档期已保存"); closeModal(); await loadView("publishSlots"); }
      if (form.id === "integrationForm") { data.status = "active"; await api("/integrations", { method: "POST", body: JSON.stringify(data) }); notify("第三方服务已保存"); closeModal(); await loadView("settings"); }
      if (form.id === "integrationAccountForm") { const integrationId = data.integration_id; delete data.integration_id; data.status = "pending"; if (!data.external_account_id) data.external_account_id = null; await api(`/integrations/${integrationId}/accounts`, { method: "POST", body: JSON.stringify(data) }); notify("第三方账号已保存"); closeModal(); await loadView("settings"); }
      if (form.id === "credentialForm") { const accountId = data.account_id; delete data.account_id; data.status = "active"; await api(`/integration-accounts/${accountId}/credentials`, { method: "PUT", body: JSON.stringify(data) }); notify("凭证引用已保存"); closeModal(); await loadView("settings"); }
      if (form.id === "appIconForm") { const file = form.elements.icon_file.files[0]; if (!file) throw new Error("请选择图标文件"); const dataUrl = await readFileDataUrl(file); await api("/settings/app-icon", { method: "PUT", expectedRevision, body: JSON.stringify({ filename: file.name, data_url: dataUrl }) }); notify("应用图标已更新"); await loadView("settings"); }
      if (form.id === "deviceForm") { for (const key of ["alias", "login_user", "thunderbolt_address", "lan_address", "ssh_key_path", "ip_address", "ssh_address", "purpose"]) if (!data[key]) data[key] = null; await api("/devices/register", { method: "PUT", body: JSON.stringify(data) }); notify("设备配置已保存"); closeModal(); await loadView("settings"); }
    } catch (error) { if (auth.isCurrent(expectedRevision) && error.status !== 401 && error.name !== "AbortError") notify(error.message, true); }
  });

  el("sidebarToggle").addEventListener("click", () => { el("appShell").classList.toggle("is-collapsed"); localStorage.setItem("zhiju.nav.collapsed", el("appShell").classList.contains("is-collapsed") ? "1" : "0"); });
  el("loginForm").addEventListener("submit", async event => {
    event.preventDefault(); if (el("loginSubmit").disabled) return;
    setLoginBusy(true, "正在登录…"); el("loginError").hidden = true;
    const loginName = el("loginName").value.trim();
    const pending = auth.login(api, loginName, el("loginPassword").value);
    try {
      await pending;
      localStorage.setItem("zhiju.auth.login_name", loginName);
      await startApplication(); el("loginPassword").value = "";
    }
    catch (error) { if (error.name !== "AbortError") { el("loginError").textContent = error.message; el("loginError").hidden = false; } }
    finally { setLoginBusy(false); }
  });
  el("accountButton").addEventListener("click", () => {
    const show = el("accountMenu").hidden; el("accountMenu").hidden = !show;
    el("accountButton").setAttribute("aria-expanded", String(show));
    if (show) el("accountMenu").querySelector("select, button:not([hidden])")?.focus();
  });
  el("accountManage").addEventListener("click", () => { closeAccountMenu(); return loadView("accounts"); });
  el("logoutButton").addEventListener("click", async () => {
    const pending = auth.logout(api); setLoginBusy(true, "正在退出…");
    try { await pending; }
    catch (error) { el("loginError").textContent = `退出请求未完成：${error.message}`; el("loginError").hidden = false; }
    finally { setLoginBusy(false); }
  });
  el("tenantSwitchForm").addEventListener("submit", async event => {
    event.preventDefault(); if (el("tenantSwitchSubmit").disabled) return;
    const tenantId = el("tenantSelect").value;
    if (tenantId === auth.current()?.tenant_id) { closeAccountMenu(); return; }
    el("tenantSwitchSubmit").disabled = true; el("tenantSwitchError").hidden = true;
    try {
      const pending = auth.switchTenant(api, tenantId); setLoginBusy(true, "正在切换主账号…");
      await pending; await startApplication(); closeAccountMenu();
    } catch (error) {
      if (auth.current()) {
        await startApplication(); el("accountMenu").hidden = false; el("accountButton").setAttribute("aria-expanded", "true");
        el("tenantSwitchError").textContent = error.message; el("tenantSwitchError").hidden = false;
      } else if (error.name !== "AbortError") { el("loginError").textContent = error.message; el("loginError").hidden = false; }
    } finally { el("tenantSwitchSubmit").disabled = false; setLoginBusy(false); }
  });
  el("scrollTopButton").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  window.addEventListener("scroll", updateScrollTopButton, { passive: true });
  window.addEventListener("resize", () => { updateScrollTopButton(); syncTopbarHeight(); });
  const topbarObserver = "ResizeObserver" in window ? new ResizeObserver(syncTopbarHeight) : null;
  topbarObserver?.observe(document.querySelector(".topbar"));
  el("mobileMenu").addEventListener("click", () => el("appShell").classList.toggle("mobile-nav-open"));
  el("refreshView").addEventListener("click", async () => { await checkHealth(); await loadView(state.view, { preservePosition: true }); });
  el("modalBackdrop").addEventListener("click", event => { if (event.target === el("modalBackdrop")) closeModal(); });
  el("drawerBackdrop").addEventListener("click", event => { if (event.target === el("drawerBackdrop")) closeDrawer(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") { const menuOpen = !el("accountMenu").hidden; closeAccountMenu(); if (menuOpen) el("accountButton").focus(); closeMediaViewer(); closeModal(); closeDrawer(); el("appShell").classList.remove("mobile-nav-open"); return; }
    if (state.mediaViewer && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      const group = state.visibleMediaGroups[state.mediaViewer.groupIndex];
      if (group?.assets.length) {
        const step = event.key === "ArrowLeft" ? -1 : 1;
        state.mediaViewer.assetIndex = (state.mediaViewer.assetIndex + step + group.assets.length) % group.assets.length;
        renderMediaViewer();
      }
      return;
    }
    if (event.key !== "Enter") return;
    const libraryFilter = event.target.closest?.("#dramaLibrarySearch, #dramaLibraryBatch");
    const progressFilter = event.target.closest?.("#dramaProgressSearch, #dramaProgressBatch");
    const action = libraryFilter ? "apply-drama-library-filters" : progressFilter ? "apply-drama-progress-filters" : "";
    if (!action) return;
    event.preventDefault();
    document.querySelector(`[data-action="${action}"]`)?.click();
  });
  document.addEventListener("visibilitychange", () => {
    if (!auth.current()) return;
    if (document.visibilityState !== "visible") return closeRealtime();
    restoreRealtime();
  });
  window.addEventListener("pagehide", closeRealtime);
  window.addEventListener("pageshow", event => { if (event.persisted) restoreRealtime(); });
  window.addEventListener("online", restoreRealtime);
  window.addEventListener("message", async event => {
    if (!auth.current()) return;
    const oauthEvent = event.data?.type;
    if (event.origin !== window.location.origin || !["youtube-auth-complete", "youtube-auth-failed", "youtube-channel-import-ready"].includes(oauthEvent)) return;
    if (oauthEvent === "youtube-channel-import-ready") {
      notify(event.data.message || "已读取 YouTube 频道");
      await openYouTubeChannelImport(event.data.import_session_id);
    } else if (oauthEvent === "youtube-auth-complete") {
      if (event.data.channel_id) youtubeReauthorizationChannels.delete(event.data.channel_id);
      renderYouTubeReauthorizationNotice();
      notify(event.data.message || "YouTube频道授权完成");
      await loadView(state.view, { preservePosition: true });
    } else {
      notify(event.data.message || "YouTube频道授权失败", true);
    }
  });

  el("loginName").value = localStorage.getItem("zhiju.auth.login_name") || "";
  if (localStorage.getItem("zhiju.nav.collapsed") === "1" && window.innerWidth > 760) el("appShell").classList.add("is-collapsed");
  updateScrollTopButton();
  bootstrapAuth(); renderIcons();
})();
