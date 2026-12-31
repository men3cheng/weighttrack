// ===== 数据管理 =====
const STORAGE_KEY = 'weighttrack_entries';
const STORAGE_KEY_UNIT = 'weighttrack_unit';
const STORAGE_KEY_HEIGHT = 'weighttrack_height';

function loadEntries() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
}
function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}
function getEntries() {
    return loadEntries().sort((a, b) => new Date(b.date) - new Date(a.date));
}
function getEntriesAsc() {
    return loadEntries().sort((a, b) => new Date(a.date) - new Date(b.date));
}
function addEntry(entry) {
    const entries = loadEntries();
    entry.id = Date.now().toString() + Math.random().toString(36).slice(2, 8);
    entries.push(entry);
    saveEntries(entries);
}
function updateEntry(id, updates) {
    const entries = loadEntries();
    const idx = entries.findIndex(e => e.id === id);
    if (idx !== -1) { entries[idx] = { ...entries[idx], ...updates }; saveEntries(entries); }
}
function deleteEntry(id) {
    saveEntries(loadEntries().filter(e => e.id !== id));
}

// ===== 单位管理 (内部统一用kg存储) =====
function getDisplayUnit() { return localStorage.getItem(STORAGE_KEY_UNIT) || 'kg'; }
function setDisplayUnit(unit) { localStorage.setItem(STORAGE_KEY_UNIT, unit); }
function getUnitLabel() { return getDisplayUnit() === 'jin' ? '斤' : 'kg'; }
function kgToDisplay(kg) { return getDisplayUnit() === 'jin' ? kg * 2 : kg; }
function displayToKg(val) { return getDisplayUnit() === 'jin' ? val / 2 : val; }
function formatWeight(kg) { return kgToDisplay(kg).toFixed(1); }

// ===== 身高管理 =====
function getHeight() { const h = localStorage.getItem(STORAGE_KEY_HEIGHT); return h ? parseFloat(h) : null; }
function setHeight(cm) { localStorage.setItem(STORAGE_KEY_HEIGHT, cm.toString()); }

// ===== 日期工具 =====
function formatDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function formatShortDate(date) {
    const d = new Date(date);
    const thisYear = new Date().getFullYear();
    const yearPrefix = d.getFullYear() !== thisYear ? `${d.getFullYear()}/` : '';
    return `${yearPrefix}${d.getMonth()+1}/${d.getDate()}`;
}
function getRelativeDate(date) {
    const d = new Date(date), today = new Date(), yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return '今天';
    if (d.toDateString() === yesterday.toDateString()) return '昨天';
    const diff = Math.floor((today - d) / 86400000);
    if (diff < 7) return ['周日','周一','周二','周三','周四','周五','周六'][d.getDay()];
    // 非本年日期自动带年份
    return formatShortDate(date);
}
function toLocalISO(date) {
    const tz = date.getTimezoneOffset() * 60000;
    return new Date(date - tz).toISOString().slice(0, 16);
}

// ===== 页面切换 =====
let currentPage = 'records';
function switchPage(page) {
    currentPage = page;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    const activeTab = document.querySelector(`.tab-item[data-page="${page}"]`);
    if (activeTab) activeTab.classList.add('active');
    if (page === 'records') renderRecords();
    else if (page === 'chart') renderChart();
    else if (page === 'stats') renderStats();
    else if (page === 'settings') renderSettings();
}

// ===== 记录列表 =====
function renderRecords() {
    const container = document.getElementById('records-content');
    const entries = getEntries();
    const ul = getUnitLabel();
    if (entries.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">⚖️</div><div class="title">还没有记录</div><div class="desc">点击右上方按钮添加第一条体重记录</div><button class="btn" onclick="openAddModal()">添加记录</button></div>';
        return;
    }
    let html = '<div class="record-list">';
    entries.forEach(e => {
        html += `<div class="record-item" data-id="${e.id}"><div class="record-content" onclick="openEditModal('${e.id}')"><div class="record-date"><span class="rel">${getRelativeDate(e.date)}</span><span class="abs">${formatShortDate(e.date)}</span></div><div class="record-divider"></div><div class="record-info"><div class="record-weight"><span class="val">${formatWeight(e.weight)}</span><span class="unit">${ul}</span></div>${e.note ? `<div class="record-note">${escapeHtml(e.note)}</div>` : ''}</div><span class="record-chevron">›</span></div><div class="record-delete" onclick="handleDelete('${e.id}')">删除</div></div>`;
    });
    html += '</div>';
    container.innerHTML = html;
    bindSwipeToDelete();
}
function escapeHtml(text) { const d = document.createElement('div'); d.textContent = text; return d.innerHTML; }

// ===== 滑动删除 =====
function bindSwipeToDelete() {
    document.querySelectorAll('.record-item').forEach(item => {
        let startX = 0, currentX = 0, isDragging = false;
        const content = item.querySelector('.record-content');
        content.addEventListener('touchstart', (e) => {
            if (e.target.closest('.record-delete')) return;
            startX = e.touches[0].clientX; isDragging = true;
        }, { passive: true });
        content.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            currentX = e.touches[0].clientX - startX;
            if (currentX < 0 && currentX > -80) content.style.transform = `translateX(${currentX}px)`;
        }, { passive: true });
        content.addEventListener('touchend', () => {
            if (!isDragging) return;
            isDragging = false;
            if (currentX < -40) item.classList.add('swiped'); else item.classList.remove('swiped');
            content.style.transform = ''; currentX = 0;
        });
    });
}
function handleDelete(id) { deleteEntry(id); renderRecords(); showToast('已删除'); }

// ===== 添加/编辑弹窗 =====
let editingId = null;
let inputUnit = 'kg';

function openAddModal() {
    editingId = null;
    inputUnit = getDisplayUnit();
    document.getElementById('modal-title').textContent = '添加记录';
    updateModalUnitUI();
    setModalWeight(65);
    document.getElementById('date-input').value = toLocalISO(new Date());
    document.getElementById('note-input').value = '';
    document.getElementById('modal-overlay').classList.add('show');
}
function openEditModal(id) {
    const entry = loadEntries().find(e => e.id === id);
    if (!entry) return;
    editingId = id;
    inputUnit = getDisplayUnit();
    document.getElementById('modal-title').textContent = '编辑记录';
    updateModalUnitUI();
    setModalWeight(entry.weight);
    document.getElementById('date-input').value = toLocalISO(new Date(entry.date));
    document.getElementById('note-input').value = entry.note || '';
    document.getElementById('modal-overlay').classList.add('show');
}
function closeModal(event) {
    if (event && event.target.id !== 'modal-overlay') return;
    document.getElementById('modal-overlay').classList.remove('show');
}
function switchInputUnit(unit) {
    const currentKg = getModalWeightKg();
    inputUnit = unit;
    updateModalUnitUI();
    setModalWeight(currentKg);
}
function updateModalUnitUI() {
    document.getElementById('unit-kg').classList.toggle('active', inputUnit === 'kg');
    document.getElementById('unit-jin').classList.toggle('active', inputUnit === 'jin');
    document.getElementById('weight-unit-label').textContent = inputUnit === 'jin' ? '斤' : 'kg';
    const slider = document.getElementById('weight-slider');
    if (inputUnit === 'jin') { slider.min = 60; slider.max = 400; } else { slider.min = 30; slider.max = 200; }
    const btns = document.querySelectorAll('.quick-btn');
    const steps = inputUnit === 'jin' ? ['-1','-0.2','+0.2','+1'] : ['-0.5','-0.1','+0.1','+0.5'];
    btns.forEach((btn, i) => { if (steps[i]) btn.textContent = steps[i]; });
}
function getModalWeightKg() {
    const val = parseFloat(document.getElementById('weight-input').value);
    if (isNaN(val)) return 65;
    return inputUnit === 'jin' ? val / 2 : val;
}
function setModalWeight(kg) {
    const dv = inputUnit === 'jin' ? kg * 2 : kg;
    const slider = document.getElementById('weight-slider');
    slider.value = Math.max(parseFloat(slider.min), Math.min(parseFloat(slider.max), dv));
    document.getElementById('weight-val').textContent = dv.toFixed(1);
    document.getElementById('weight-input').value = dv.toFixed(1);
}
function onSliderChange() {
    const val = parseFloat(document.getElementById('weight-slider').value);
    document.getElementById('weight-val').textContent = val.toFixed(1);
    document.getElementById('weight-input').value = val.toFixed(1);
}
function onInputChange() {
    const val = parseFloat(document.getElementById('weight-input').value);
    if (isNaN(val)) return;
    const slider = document.getElementById('weight-slider');
    slider.value = Math.max(parseFloat(slider.min), Math.min(parseFloat(slider.max), val));
    document.getElementById('weight-val').textContent = val.toFixed(1);
}
function adjustWeight(delta) {
    const slider = document.getElementById('weight-slider');
    let val = parseFloat(slider.value) + delta;
    val = Math.max(parseFloat(slider.min), Math.min(parseFloat(slider.max), val));
    slider.value = val; onSliderChange();
}
function saveEntry() {
    const kg = getModalWeightKg();
    if (!kg || kg < 15 || kg > 200) { showToast('请输入有效的体重值'); return; }
    const dateInput = document.getElementById('date-input').value;
    const date = dateInput ? new Date(dateInput).toISOString() : new Date().toISOString();
    const note = document.getElementById('note-input').value.trim();
    if (editingId) { updateEntry(editingId, { weight: kg, date, note }); showToast('已保存'); }
    else { addEntry({ date, weight: kg, note }); showToast('已添加'); }
    document.getElementById('modal-overlay').classList.remove('show');
    switchPage(currentPage);
}

// ===== 趋势图表 =====
let currentRange = 'month';
let chartViewMode = 'chart'; // 'chart' | 'calendar'
let calendarMonth = new Date();

function renderChart() {
    const container = document.getElementById('chart-content');
    const all = getEntriesAsc();
    if (all.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">📊</div><div class="title">暂无数据</div><div class="desc">请先在「记录」页面添加数据</div></div>';
        return;
    }

    let html = renderViewToggle();
    if (chartViewMode === 'calendar') {
        container.innerHTML = html + renderCalendarHTML();
        bindViewToggle();
        bindCalendarNav();
        return;
    }

    const now = new Date(); let startDate;
    switch (currentRange) {
        case 'week': startDate = new Date(now.getTime() - 7*86400000); break;
        case 'month': startDate = new Date(now.getTime() - 30*86400000); break;
        case 'quarter': startDate = new Date(now.getTime() - 90*86400000); break;
        case 'all': startDate = new Date(0); break;
    }
    const entries = all.filter(e => new Date(e.date) >= startDate);
    if (entries.length === 0) {
        container.innerHTML = html + '<div class="empty-state"><div class="icon">📊</div><div class="title">该时间范围内暂无数据</div><div class="desc">试试切换其他时间范围</div></div>' + renderRangePicker();
        bindViewToggle();
        bindRangePicker();
        return;
    }
    const ul = getUnitLabel();
    const weights = entries.map(e => e.weight);
    const avg = weights.reduce((a,b)=>a+b,0) / weights.length;
    const change = weights[weights.length-1] - weights[0];
    const cc = change > 0 ? 'var(--red)' : (change < 0 ? 'var(--green)' : 'var(--text-secondary)');
    const cs = change > 0 ? '+' : '';
    html += renderRangePicker();
    html += `<div class="chart-summary"><div class="summary-card" style="background:rgba(0,122,255,0.1)"><div class="label">平均</div><div class="value" style="color:var(--blue)">${formatWeight(avg)}<span class="unit"> ${ul}</span></div></div><div class="summary-card" style="background:${change>0?'rgba(255,59,48,0.1)':(change<0?'rgba(52,199,89,0.1)':'rgba(142,142,147,0.1)')}"><div class="label">变化</div><div class="value" style="color:${cc}">${cs}${formatWeight(change)}<span class="unit"> ${ul}</span></div></div></div>`;
    html += `<div class="chart-container"><canvas id="weight-chart" height="220"></canvas></div>`;
    html += `<div class="stat-section-title" style="margin-top:20px">详细数据</div><div class="detail-list">`;
    [...entries].reverse().forEach(e => {
        html += `<div class="detail-item"><span>${getRelativeDate(e.date)} · ${formatShortDate(e.date)}</span><span class="weight">${formatWeight(e.weight)} ${ul}</span></div>`;
    });
    html += '</div>';
    container.innerHTML = html;
    drawChart(entries);
    bindRangePicker();
    bindViewToggle();
}

function renderViewToggle() {
    return `
        <div class="view-toggle">
            <button class="view-btn ${chartViewMode==='chart'?'active':''}" data-view="chart" onclick="switchChartView('chart')">趋势图</button>
            <button class="view-btn ${chartViewMode==='calendar'?'active':''}" data-view="calendar" onclick="switchChartView('calendar')">日历</button>
        </div>
    `;
}
function bindViewToggle() {
    // no-op, onclick handles it
}
function switchChartView(mode) {
    chartViewMode = mode;
    renderChart();
}

function renderRangePicker() {
    const ranges = [{key:'week',label:'本周'},{key:'month',label:'本月'},{key:'quarter',label:'近三月'},{key:'all',label:'全部'}];
    let html = '<div class="range-picker">';
    ranges.forEach(r => { html += `<button class="range-btn ${currentRange===r.key?'active':''}" data-range="${r.key}">${r.label}</button>`; });
    html += '</div>'; return html;
}
function bindRangePicker() {
    document.querySelectorAll('.range-btn').forEach(btn => {
        btn.addEventListener('click', () => { currentRange = btn.dataset.range; renderChart(); });
    });
}

// ===== 日历视图 =====
function renderCalendarHTML() {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    const startOffset = firstDay.getDay(); // 0=Sun
    const daysInMonth = lastDay.getDate();

    const entries = getEntriesAsc();
    const dailyMap = {};
    entries.forEach(e => {
        const d = new Date(e.date);
        const key = `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
        if (!dailyMap[key]) dailyMap[key] = [];
        dailyMap[key].push(e.weight);
    });

    const monthNames = ['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
    const weekDays = ['日','一','二','三','四','五','六'];

    let html = `
        <div class="calendar-header">
            <button class="cal-nav" onclick="changeCalendarMonth(-1)">‹</button>
            <div class="cal-title">${y}年 ${monthNames[m]}</div>
            <button class="cal-nav" onclick="changeCalendarMonth(1)">›</button>
        </div>
        <div class="calendar-card">
            <div class="calendar-weekdays">
                ${weekDays.map(wd => `<div class="weekday">${wd}</div>`).join('')}
            </div>
            <div class="calendar-grid">
    `;

    // empty cells before the 1st
    for (let i = 0; i < startOffset; i++) {
        html += '<div class="calendar-day empty"></div>';
    }

    const today = new Date();
    for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = `${y}-${m+1}-${day}`;
        const weights = dailyMap[dateKey];
        const isToday = y === today.getFullYear() && m === today.getMonth() && day === today.getDate();
        let cellClass = 'calendar-day' + (isToday ? ' today' : '');
        let content = `<div class="day-number">${day}</div>`;
        if (weights && weights.length > 0) {
            const avg = weights.reduce((a,b)=>a+b,0) / weights.length;
            content += `<div class="day-weight">${formatWeight(avg)}</div>`;
        }
        html += `<div class="${cellClass}">${content}</div>`;
    }

    html += '</div></div>';
    return html;
}
function changeCalendarMonth(delta) {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + delta, 1);
    renderChart();
}
function bindCalendarNav() {
    // no-op, onclick handles it
}

// ===== Canvas 图表 =====
function drawChart(entries) {
    const canvas = document.getElementById('weight-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr; canvas.height = 220 * dpr;
    ctx.scale(dpr, dpr);
    const W = rect.width, H = 220;
    const pad = { top: 30, right: 20, bottom: 30, left: 48 };
    const cW = W - pad.left - pad.right, cH = H - pad.top - pad.bottom;
    const dws = entries.map(e => kgToDisplay(e.weight));
    const minW = Math.min(...dws) - 2, maxW = Math.max(...dws) + 2;
    const wRange = maxW - minW || 1;
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const tc = '#8E8E93', gc = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)', ac = '#FF9500';
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = gc; ctx.lineWidth = 1; ctx.font = '11px -apple-system, sans-serif';
    ctx.fillStyle = tc; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + (cH/4)*i, val = maxW - (wRange/4)*i;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W-pad.right, y); ctx.stroke();
        ctx.fillText(val.toFixed(1), pad.left-8, y);
    }
    const points = entries.map((e, i) => {
        const x = entries.length === 1 ? pad.left + cW/2 : pad.left + (cW/(entries.length-1))*i;
        const y = pad.top + cH - ((kgToDisplay(e.weight)-minW)/wRange)*cH;
        return { x, y, entry: e };
    });
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top+cH);
    grad.addColorStop(0, 'rgba(255,149,0,0.3)'); grad.addColorStop(1, 'rgba(255,149,0,0.02)');
    ctx.beginPath(); ctx.moveTo(points[0].x, pad.top+cH);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length-1].x, pad.top+cH); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath(); points.forEach((p,i) => { if(i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y); });
    ctx.strokeStyle = ac; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    points.forEach(p => {
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI*2);
        ctx.fillStyle = ac; ctx.fill();
        ctx.strokeStyle = isDark ? '#1C1C1E' : '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
    });
    const li = Math.ceil(points.length / 6);
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    points.forEach((p, i) => {
        if (points.length <= 8 || i % li === 0 || i === points.length-1) {
            ctx.fillStyle = tc; ctx.fillText(formatWeight(p.entry.weight), p.x, p.y-10);
        }
    });
    ctx.textBaseline = 'top';
    const di = Math.ceil(points.length / 5);
    const thisYear = new Date().getFullYear();
    points.forEach((p, i) => {
        if (i % di === 0 || i === points.length-1) {
            const d = new Date(p.entry.date);
            const label = d.getFullYear() !== thisYear
                ? `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`
                : formatShortDate(p.entry.date);
            ctx.fillStyle = tc; ctx.fillText(label, p.x, H-pad.bottom+6);
        }
    });
}

// ===== 统计页 =====
function renderStats() {
    const container = document.getElementById('stats-content');
    const entries = getEntries(), entriesAsc = getEntriesAsc();
    const ul = getUnitLabel();
    if (entries.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">📋</div><div class="title">暂无统计数据</div><div class="desc">添加体重记录后将显示统计信息</div></div>';
        return;
    }
    const latest = entries[0], first = entriesAsc[0];
    const totalChange = latest.weight - first.weight;
    const weights = entries.map(e => e.weight);
    const avg = weights.reduce((a,b)=>a+b,0) / weights.length;
    const maxW = Math.max(...weights), minW = Math.min(...weights);
    const weekAgo = new Date(Date.now() - 7*86400000);
    const recent = entriesAsc.filter(e => new Date(e.date) >= weekAgo);
    let weeklyChange = recent.length > 1 ? recent[recent.length-1].weight - recent[0].weight : null;
    const totalDays = Math.floor((Date.now() - new Date(first.date)) / 86400000);

    // BMI - 使用用户身高
    const heightCm = getHeight();
    const hasHeight = heightCm !== null && heightCm > 0;
    let bmi = 0, bmiCat = '', bmiColor = '';
    if (hasHeight) {
        const h = heightCm / 100;
        bmi = latest.weight / (h * h);
        if (bmi < 18.5) { bmiCat = '偏瘦'; bmiColor = '#007AFF'; }
        else if (bmi < 24) { bmiCat = '正常'; bmiColor = '#34C759'; }
        else if (bmi < 28) { bmiCat = '超重'; bmiColor = '#FF9500'; }
        else { bmiCat = '肥胖'; bmiColor = '#FF3B30'; }
    }

    const cc = totalChange > 0 ? 'var(--red)' : (totalChange < 0 ? 'var(--green)' : 'var(--text-secondary)');
    const ca = totalChange > 0 ? '↑' : (totalChange < 0 ? '↓' : '—');
    const cs = totalChange > 0 ? '+' : '';
    const wc = weeklyChange === null ? 'var(--text-secondary)' : (weeklyChange > 0 ? 'var(--red)' : (weeklyChange < 0 ? 'var(--green)' : 'var(--text-secondary)'));
    const wa = weeklyChange === null ? '—' : (weeklyChange > 0 ? '↑' : (weeklyChange < 0 ? '↓' : '—'));
    const ws = weeklyChange !== null && weeklyChange > 0 ? '+' : '';
    const wv = weeklyChange !== null ? `${ws}${formatWeight(weeklyChange)}` : '--';

    let html = '';
    const reportYears = getReportYears();
    if (reportYears.length > 0) {
        html += `<div class="report-entry" onclick="openReport()"><div><div class="label">年度报告</div><div class="desc">查看 ${reportYears[0]} 年体重回顾</div></div><span class="arrow">›</span></div>`;
    }
    html += `<div class="stat-current"><div class="label">当前体重</div><div class="weight">${formatWeight(latest.weight)}<span class="unit"> ${ul}</span></div><div class="date">最后记录于 ${getRelativeDate(latest.date)}</div></div>`;
    html += `<div class="stat-section"><div class="stat-section-title">变化趋势</div><div class="stat-card"><div class="change-row"><div class="change-item"><div class="label">总变化</div><div class="val" style="color:${cc}">${ca} ${cs}${formatWeight(totalChange)}<span class="unit"> ${ul}</span></div></div><div class="change-divider"></div><div class="change-item"><div class="label">近7天</div><div class="val" style="color:${wc}">${wa} ${wv}<span class="unit"> ${ul}</span></div></div></div></div></div>`;

    if (hasHeight) {
        html += `<div class="stat-section"><div class="stat-section-title">BMI 指数</div><div class="stat-card" style="display:flex;align-items:center;justify-content:space-between"><div><div style="font-size:32px;font-weight:700">${bmi.toFixed(1)}</div><div style="font-size:12px;color:var(--text-secondary);margin-top:4px">身高 ${heightCm}cm</div></div><div><span class="bmi-badge" style="background:${bmiColor}22;color:${bmiColor}">${bmiCat}</span></div></div></div>`;
    } else {
        html += `<div class="stat-section"><div class="stat-section-title">BMI 指数</div><div class="stat-card" style="text-align:center;padding:24px"><div style="font-size:15px;color:var(--text-secondary);margin-bottom:8px">请先在「设置」中填写身高</div><button class="settings-btn" style="display:inline-block;width:auto;padding:8px 24px" onclick="switchPage('settings')">去设置</button></div></div>`;
    }

    html += `<div class="stat-section"><div class="stat-section-title">详细统计</div><div class="stat-grid"><div class="stat-cell" style="background:rgba(0,122,255,0.08)"><div class="icon">📊</div><div class="label">平均体重</div><div class="value" style="color:var(--blue)">${formatWeight(avg)}<span class="unit"> ${ul}</span></div></div><div class="stat-cell" style="background:rgba(255,59,48,0.08)"><div class="icon">↑</div><div class="label">最高体重</div><div class="value" style="color:var(--red)">${formatWeight(maxW)}<span class="unit"> ${ul}</span></div></div><div class="stat-cell" style="background:rgba(52,199,89,0.08)"><div class="icon">↓</div><div class="label">最低体重</div><div class="value" style="color:var(--green)">${formatWeight(minW)}<span class="unit"> ${ul}</span></div></div><div class="stat-cell" style="background:rgba(175,82,222,0.08)"><div class="icon">📝</div><div class="label">记录次数</div><div class="value" style="color:#AF52DE">${entries.length}<span class="unit"> 次</span></div></div></div></div>`;

    html += `<div class="stat-section"><div class="stat-section-title">记录信息</div><div class="stat-card"><div class="info-row"><span class="label">首次记录</span><span class="value">${formatDate(first.date)}</span></div><div class="info-row"><span class="label">最近记录</span><span class="value">${formatDate(latest.date)}</span></div><div class="info-row"><span class="label">记录天数</span><span class="value">${totalDays} 天</span></div><div class="info-row"><span class="label">记录总数</span><span class="value">${entries.length} 条</span></div></div></div>`;

    container.innerHTML = html;
}

// ===== 年度报告 =====
let reportYear = null;
let reportScrollRaf = 0;
let reportScrollBound = false;

function getReportYears() {
    const years = new Set();
    loadEntries().forEach(e => {
        const y = new Date(e.date).getFullYear();
        if (!isNaN(y)) years.add(y);
    });
    return [...years].sort((a, b) => b - a);
}

function computeReport(year) {
    const entries = getEntriesAsc().filter(e => new Date(e.date).getFullYear() === year);
    if (entries.length === 0) return null;
    const weights = entries.map(e => e.weight);
    const start = entries[0].weight;
    const end = entries[entries.length - 1].weight;
    const maxW = Math.max(...weights);
    const minW = Math.min(...weights);
    const avg = weights.reduce((a, b) => a + b, 0) / weights.length;

    const monthly = Array.from({ length: 12 }, () => ({ sum: 0, n: 0 }));
    const daySet = new Set();
    entries.forEach(e => {
        const d = new Date(e.date);
        const m = d.getMonth();
        monthly[m].sum += e.weight;
        monthly[m].n++;
        daySet.add(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
    });
    const monthlyAvg = monthly.map(x => x.n ? x.sum / x.n : null);

    const monthDayCount = Array.from({ length: 12 }, () => 0);
    [...daySet].forEach(k => {
        const m = Number(k.split('-')[1]);
        monthDayCount[m - 1]++;
    });

    const dayTimes = [...daySet].map(k => {
        const [y, m, d] = k.split('-').map(Number);
        return new Date(y, m - 1, d).getTime();
    }).sort((a, b) => a - b);
    let longest = 0, cur = 0;
    for (let i = 0; i < dayTimes.length; i++) {
        if (i > 0 && Math.round((dayTimes[i] - dayTimes[i - 1]) / 86400000) === 1) cur++;
        else cur = 1;
        longest = Math.max(longest, cur);
    }

    const h = getHeight();
    let bmiStart = null, bmiEnd = null;
    if (h && h > 0) {
        const hm = h / 100;
        bmiStart = start / (hm * hm);
        bmiEnd = end / (hm * hm);
    }

    return {
        year, count: entries.length, recordDays: daySet.size, longest,
        start, end, maxW, minW, avg, change: end - start,
        monthlyAvg, monthDayCount, bmiStart, bmiEnd,
        firstDate: entries[0].date, lastDate: entries[entries.length - 1].date
    };
}

function openReport() {
    const years = getReportYears();
    if (years.length === 0) { showToast('暂无年度数据'); return; }
    if (!reportYear || !years.includes(reportYear)) reportYear = years[0];
    const story = document.getElementById('report-story');
    story.classList.add('show');
    renderReport();
    story.scrollTop = 0;
    updateReportActive();
    bindReportScroll();
}

function closeReport() {
    document.getElementById('report-story').classList.remove('show');
}

function bindReportScroll() {
    if (reportScrollBound) return;
    reportScrollBound = true;
    const story = document.getElementById('report-story');
    story.addEventListener('scroll', () => {
        if (reportScrollRaf) return;
        reportScrollRaf = requestAnimationFrame(() => {
            reportScrollRaf = 0;
            updateReportActive();
        });
    }, { passive: true });
}

function updateReportActive() {
    const story = document.getElementById('report-story');
    const slides = story.querySelectorAll('.report-slide');
    if (!slides.length) return;
    const h = slides[0].offsetHeight || story.clientHeight || 1;
    let idx = Math.round(story.scrollTop / h);
    idx = Math.max(0, Math.min(slides.length - 1, idx));
    slides.forEach((s, i) => { if (i <= idx) s.classList.add('in'); });
    const dots = document.getElementById('report-dots');
    if (dots) {
        [...dots.children].forEach((d, i) => d.classList.toggle('active', i === idx));
    }
}

function renderReport() {
    const years = getReportYears();
    if (years.length === 0) return;
    if (!reportYear || !years.includes(reportYear)) reportYear = years[0];
    const r = computeReport(reportYear);
    if (!r) return;

    const ul = getUnitLabel();
    const sign = r.change > 0 ? '+' : (r.change < 0 ? '−' : '');
    const up = r.change > 0;
    const flat = r.change === 0;
    const changeColor = '#ffffff';
    const pillBg = 'rgba(255,255,255,0.22)';

    let pills = '';
    if (years.length > 1) {
        pills = '<div class="rs-year-pills">' + years.map(y =>
            `<button class="rs-year-pill ${y === reportYear ? 'active' : ''}" onclick="changeReportYear(${y})">${y}</button>`
        ).join('') + '</div>';
    }

    const vals = r.monthlyAvg.filter(v => v !== null);
    const mn = Math.min(...vals), mx = Math.max(...vals), range = mx - mn;
    const maxMonthIdx = r.monthlyAvg.findIndex(v => v === mx);
    const minMonthIdx = r.monthlyAvg.findIndex(v => v === mn);
    let bars = '';
    r.monthlyAvg.forEach((v, i) => {
        if (v === null) {
            bars += `<div class="rs-bar-col"><div class="rs-bar empty" style="height:6px;--d:${i * 45}ms"></div></div>`;
            return;
        }
        const pct = range === 0 ? 60 : 15 + ((v - mn) / range) * 85;
        let tag = '';
        if (range > 0 && i === maxMonthIdx) tag = `<span class="rs-bar-tag">最高</span>`;
        else if (range > 0 && i === minMonthIdx) tag = `<span class="rs-bar-tag">最低</span>`;
        const hi = (range > 0 && (i === maxMonthIdx || i === minMonthIdx)) ? ' hi' : '';
        bars += `<div class="rs-bar-col">${tag}<div class="rs-bar${hi}" style="height:${pct.toFixed(0)}%;--d:${i * 45}ms"></div></div>`;
    });
    let barLabels = '';
    for (let i = 0; i < 12; i++) barLabels += `<span>${i % 2 === 0 ? (i + 1) + '月' : ''}</span>`;

    const maxDays = Math.max(...r.monthDayCount, 1);
    let heat = '';
    r.monthDayCount.forEach(n => {
        const on = n > 0;
        const op = on ? (0.35 + (n / maxDays) * 0.65).toFixed(2) : '';
        heat += `<div class="rs-heat-cell ${on ? 'on' : ''}" ${on ? `style="opacity:${op}"` : ''}></div>`;
    });

    // 起止在全年区间中的位置
    const span = mx - mn;
    const posOf = (w) => span === 0 ? 50 : ((w - mn) / span) * 100;
    const ps = posOf(r.start), pe = posOf(r.end);
    const segLeft = Math.min(ps, pe), segWidth = Math.max(Math.abs(pe - ps), 4);

    // 封面日期范围
    const fmtMD = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}月${d.getDate()}日`; };
    const coverRange = `${fmtMD(r.firstDate)} — ${fmtMD(r.lastDate)}`;

    // 月度趋势的平均线位置（与柱子同一零点）
    const pctOfVal = (w) => range === 0 ? 60 : 15 + ((w - mn) / range) * 85;
    const avgLinePct = Math.min(100, Math.max(16, pctOfVal(r.avg)));

    // 热力图月份数字
    let heatNums = '';
    for (let i = 0; i < 12; i++) heatNums += `<span>${i + 1}</span>`;

    // 结尾总结句
    let summaryLine = '';
    if (r.change < 0) summaryLine = `这一年，你轻了 ${formatWeight(Math.abs(r.change))} ${ul}`;
    else if (r.change > 0) summaryLine = `这一年，你重了 ${formatWeight(r.change)} ${ul}`;
    else summaryLine = '这一年，你的体重稳如磐石';

    let bmiRow = '';
    if (r.bmiStart !== null) {
        bmiRow = `<div class="rs-row"><span class="k">BMI 变化</span><span class="v">${r.bmiStart.toFixed(1)} → ${r.bmiEnd.toFixed(1)}</span></div>`;
    }

    const slides = [
        `<section class="report-slide rs1">
            <div class="rs-x rs-d1">
                <div class="rs-cover-badge">WeightTrack 年度报告</div>
                <div class="rs-cover-year">${r.year}</div>
                <div class="rs-cover-desc">这一年，你记录了 <b>${r.count}</b> 条体重<br>覆盖 <b>${r.recordDays}</b> 天</div>
                <div class="rs-cover-range">${coverRange}</div>
                ${pills}
            </div>
            <div class="rs-hint">上滑继续</div>
        </section>`,
        `<section class="report-slide rs2">
            <div class="rs-x rs-d1 rs-kicker">全年体重变化</div>
            <div class="rs-x rs-d2 rs-bignum" style="color:${changeColor}">${sign}${formatWeight(Math.abs(r.change))}<span class="u">${ul}</span></div>
            <div class="rs-x rs-d3"><span class="rs-pill" style="background:${pillBg};color:${changeColor}">${flat ? '全年持平' : (up ? '↑ 全年增重' : '↓ 全年减重')} ${formatWeight(Math.abs(r.change))} ${ul}</span></div>
            <div class="rs-x rs-d4 rs-sub">从 <b>${formatWeight(r.start)} ${ul}</b> 到 <b>${formatWeight(r.end)} ${ul}</b></div>
        </section>`,
        `<section class="report-slide rs3">
            <div class="rs-x rs-d1 rs-kicker">起点 · 终点 · 平均</div>
            <div class="rs-x rs-d2 rs-stats">
                <div class="rs-stat"><div class="k">开始</div><div class="v">${formatWeight(r.start)}<span class="u">${ul}</span></div></div>
                <div class="rs-stat"><div class="k">结束</div><div class="v">${formatWeight(r.end)}<span class="u">${ul}</span></div></div>
                <div class="rs-stat"><div class="k">平均</div><div class="v">${formatWeight(r.avg)}<span class="u">${ul}</span></div></div>
            </div>
            <div class="rs-x rs-d3" style="margin-top:30px">
                <div class="rs-range">
                    <div class="rs-range-fill" style="left:${segLeft.toFixed(1)}%;width:${segWidth.toFixed(1)}%"></div>
                    <div class="rs-range-dot" style="left:${ps.toFixed(1)}%"></div>
                    <div class="rs-range-dot" style="left:${pe.toFixed(1)}%"></div>
                </div>
                <div class="rs-range-cap"><span>最低 ${formatWeight(r.minW)}</span><span>最高 ${formatWeight(r.maxW)}</span></div>
            </div>
            <div class="rs-x rs-d4 rs-sub">全年波动 ${formatWeight(r.maxW - r.minW)} ${ul}</div>
        </section>`,
        `<section class="report-slide rs4">
            <div class="rs-x rs-d1 rs-kicker">月度趋势 · 每月平均</div>
            <div class="rs-x rs-d2 rs-bars">${bars}<div class="rs-avgline" style="bottom:${avgLinePct}%"><span>全年平均 ${formatWeight(r.avg)}</span></div></div>
            <div class="rs-x rs-d3 rs-bar-labels">${barLabels}</div>
        </section>`,
        `<section class="report-slide rs5">
            <div class="rs-x rs-d1 rs-kicker">坚持记录</div>
            <div class="rs-x rs-d2 rs-bignum">${r.recordDays}<span class="u">天</span></div>
            <div class="rs-x rs-d3 rs-stats">
                <div class="rs-stat"><div class="k">最长连续</div><div class="v">${r.longest}<span class="u">天</span></div></div>
                <div class="rs-stat"><div class="k">记录次数</div><div class="v">${r.count}<span class="u">条</span></div></div>
            </div>
            <div class="rs-x rs-d3 rs-heat">${heat}</div>
            <div class="rs-x rs-d4 rs-heat-nums">${heatNums}</div>
        </section>`,
        `<section class="report-slide rs6">
            <div class="rs-x rs-d1 rs-kicker">${r.year} · 年度回顾</div>
            <div class="rs-x rs-d2 rs-bignum" style="color:${changeColor};font-size:clamp(52px,15vw,72px)">${sign}${formatWeight(Math.abs(r.change))}<span class="u">${ul}</span></div>
            <div class="rs-x rs-d3 rs-headline">${summaryLine}</div>
            <div class="rs-x rs-d3 rs-card">
                <div class="rs-row"><span class="k">记录次数</span><span class="v">${r.count} 条</span></div>
                <div class="rs-row"><span class="k">记录天数</span><span class="v">${r.recordDays} 天</span></div>
                <div class="rs-row"><span class="k">最长连续</span><span class="v">${r.longest} 天</span></div>
                ${bmiRow}
            </div>
            <div class="rs-x rs-d4 rs-actions">
                <button class="rs-btn-share" onclick="exportReportImage()">生成分享图</button>
                <button class="rs-btn-ghost" onclick="closeReport()">关闭</button>
            </div>
        </section>`
    ];

    const indexed = slides.map((html, i) =>
        html.replace('</section>', `<div class="rs-index">0${i + 1} / 0${slides.length}</div></section>`)
    );
    const slidesEl = document.getElementById('report-slides');
    slidesEl.innerHTML = indexed.join('');

    const dotsEl = document.getElementById('report-dots');
    dotsEl.innerHTML = slides.map((_, i) => `<span class="report-dot ${i === 0 ? 'active' : ''}"></span>`).join('');

    updateReportActive();
}

function changeReportYear(y) {
    reportYear = y;
    renderReport();
    const story = document.getElementById('report-story');
    if (story) story.scrollTop = 0;
    updateReportActive();
}

function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function exportReportImage() {
    const r = computeReport(reportYear);
    if (!r) return;
    const ul = getUnitLabel();
    const W = 720, H = 1080, scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const text = '#FFFFFF';
    const sub = 'rgba(255,255,255,0.55)';
    const dim = 'rgba(255,255,255,0.72)';
    const accent = '#FF9500';
    const sign = r.change > 0 ? '+' : (r.change < 0 ? '−' : '');
    const changeColor = r.change > 0 ? '#ff5a4d' : (r.change < 0 ? '#34d17a' : '#ffffff');

    // 深色渐变背景
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#1a1206');
    bgGrad.addColorStop(0.55, '#0d0b08');
    bgGrad.addColorStop(1, '#07070b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 顶部暖光
    const glow = ctx.createRadialGradient(W / 2, -60, 0, W / 2, -60, W * 0.9);
    glow.addColorStop(0, 'rgba(255,150,0,0.42)');
    glow.addColorStop(1, 'rgba(255,150,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H * 0.55);

    ctx.textAlign = 'center';
    ctx.fillStyle = sub;
    ctx.font = '700 22px -apple-system, sans-serif';
    ctx.fillText('WEIGHTTRACK · ANNUAL', W / 2, 84);

    ctx.fillStyle = text;
    ctx.font = '800 96px -apple-system, sans-serif';
    ctx.fillText(String(r.year), W / 2, 190);

    ctx.fillStyle = dim;
    ctx.font = '400 20px -apple-system, sans-serif';
    ctx.fillText(`记录 ${r.count} 条 · 覆盖 ${r.recordDays} 天 · 最长连续 ${r.longest} 天`, W / 2, 240);

    // 全年变化
    ctx.fillStyle = changeColor;
    ctx.font = '800 88px -apple-system, sans-serif';
    ctx.fillText(`${sign}${formatWeight(Math.abs(r.change))}`, W / 2, 380);
    ctx.fillStyle = sub;
    ctx.font = '400 20px -apple-system, sans-serif';
    ctx.fillText(`全年体重变化（${ul}）`, W / 2, 418);

    // 开始/结束/最高/最低 四宫格
    const metrics = [
        ['开始', formatWeight(r.start)],
        ['结束', formatWeight(r.end)],
        ['最高', formatWeight(r.maxW)],
        ['最低', formatWeight(r.minW)]
    ];
    const cardW = (W - 80 - 3 * 16) / 4;
    metrics.forEach(([label, val], i) => {
        const x = 40 + i * (cardW + 16);
        roundRect(ctx, x, 470, cardW, 96, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fill();
        ctx.fillStyle = sub;
        ctx.font = '400 17px -apple-system, sans-serif';
        ctx.fillText(label, x + cardW / 2, 506);
        ctx.fillStyle = text;
        ctx.font = '700 30px -apple-system, sans-serif';
        ctx.fillText(val, x + cardW / 2, 546);
    });

    // 月度趋势
    ctx.textAlign = 'left';
    ctx.fillStyle = dim;
    ctx.font = '600 19px -apple-system, sans-serif';
    ctx.fillText('月度趋势 · 每月平均', 56, 626);

    const vals = r.monthlyAvg.filter(v => v !== null);
    const mn = Math.min(...vals), mx = Math.max(...vals), range = mx - mn || 1;
    const bx = 56, by = 654, bw = W - 112, bh = 160;
    const slot = bw / 12;
    const barW = slot * 0.58;
    r.monthlyAvg.forEach((v, i) => {
        const x = bx + i * slot + (slot - barW) / 2;
        if (v === null) {
            roundRect(ctx, x, by + bh - 6, barW, 6, 3);
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fill();
            return;
        }
        const pct = (15 + ((v - mn) / range) * 85) / 100;
        const h = bh * pct;
        const g = ctx.createLinearGradient(0, by + bh - h, 0, by + bh);
        g.addColorStop(0, '#6aa8ff');
        g.addColorStop(1, '#2f6df6');
        roundRect(ctx, x, by + bh - h, barW, h, 6);
        ctx.fillStyle = g;
        ctx.fill();
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = sub;
    ctx.font = '400 15px -apple-system, sans-serif';
    for (let i = 0; i < 12; i += 2) {
        ctx.fillText(`${i + 1}月`, bx + i * slot + slot / 2, by + bh + 26);
    }

    // 底部亮点
    const hl = [
        ['平均体重', `${formatWeight(r.avg)} ${ul}`],
        ['BMI 变化', r.bmiStart !== null ? `${r.bmiStart.toFixed(1)} → ${r.bmiEnd.toFixed(1)}` : '—']
    ];
    let ry = 900;
    hl.forEach(([k, v]) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = dim;
        ctx.font = '400 21px -apple-system, sans-serif';
        ctx.fillText(k, 56, ry);
        ctx.textAlign = 'right';
        ctx.fillStyle = text;
        ctx.font = '600 21px -apple-system, sans-serif';
        ctx.fillText(v, W - 56, ry);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(56, ry + 16);
        ctx.lineTo(W - 56, ry + 16);
        ctx.stroke();
        ry += 52;
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '400 17px -apple-system, sans-serif';
    const today = new Date();
    ctx.fillText(`体重记录 · 生成于 ${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, W / 2, H - 44);

    canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `weighttrack-${r.year}-report.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('分享图已生成');
    }, 'image/png');
}

// ===== 设置页 =====
function renderSettings() {
    const container = document.getElementById('settings-content');
    const unit = getDisplayUnit();
    const heightCm = getHeight();
    const entryCount = loadEntries().length;

    let html = '';

    // 偏好设置
    html += `<div class="settings-group"><div class="settings-group-title">偏好设置</div><div class="settings-card">`;
    html += `<div class="settings-row"><span class="label">体重单位</span><div class="settings-segment"><button class="${unit==='kg'?'active':''}" onclick="changeUnit('kg')">kg</button><button class="${unit==='jin'?'active':''}" onclick="changeUnit('jin')">斤</button></div></div>`;
    html += `<div class="settings-row"><span class="label">身高</span><div class="height-input-wrap"><input type="number" id="height-input" placeholder="未设置" value="${heightCm || ''}" step="1" min="50" max="250"><span class="suffix">cm</span></div></div>`;
    html += `</div></div>`;

    // 数据管理
    html += `<div class="settings-group"><div class="settings-group-title">数据管理</div><div class="settings-card">`;
    html += `<div class="settings-row" onclick="exportData()"><div><div class="label">导出数据</div><div class="desc">将所有记录保存为文件，用于备份或迁移</div></div><span style="color:var(--accent);font-size:20px">›</span></div>`;
    html += `<div class="settings-row" onclick="document.getElementById('import-file-input').click()"><div><div class="label">导入数据</div><div class="desc">从备份文件恢复记录（将覆盖现有数据）</div></div><span style="color:var(--accent);font-size:20px">›</span></div>`;
    html += `</div></div>`;

    // 数据统计
    html += `<div class="settings-group"><div class="settings-group-title">数据统计</div><div class="settings-card"><div class="settings-row"><span class="label">记录总数</span><span class="label" style="color:var(--text-secondary)">${entryCount} 条</span></div></div></div>`;

    // 关于
    html += `<div class="settings-group"><div class="settings-group-title">关于</div><div class="settings-card"><div class="settings-row"><span class="label">应用名称</span><span class="label" style="color:var(--text-secondary)">体重记录</span></div><div class="settings-row"><span class="label">版本</span><span class="label" style="color:var(--text-secondary)">1.2.0</span></div></div></div>`;

    container.innerHTML = html;

    // 绑定身高输入保存
    const heightInput = document.getElementById('height-input');
    if (heightInput) {
        heightInput.addEventListener('change', () => {
            const val = parseFloat(heightInput.value);
            if (val && val >= 50 && val <= 250) {
                setHeight(val);
                showToast('身高已保存');
            } else if (!heightInput.value) {
                localStorage.removeItem(STORAGE_KEY_HEIGHT);
                showToast('身高已清除');
            } else {
                showToast('请输入 50-250 之间的数值');
                heightInput.value = heightCm || '';
            }
        });
    }
}

function changeUnit(unit) {
    setDisplayUnit(unit);
    renderSettings();
    showToast(unit === 'jin' ? '已切换为斤' : '已切换为 kg');
}

// ===== 数据导出导入 =====
function exportData() {
    const entries = loadEntries();
    const height = getHeight();
    const unit = getDisplayUnit();
    const data = {
        version: '1.1.0',
        exportDate: new Date().toISOString(),
        unit: unit,
        height: height,
        entries: entries
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weighttrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('数据已导出');
}

function handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.entries || !Array.isArray(data.entries)) {
                showToast('文件格式不正确');
                return;
            }
            if (confirm(`确定导入 ${data.entries.length} 条记录吗？这将覆盖当前所有数据。`)) {
                saveEntries(data.entries);
                if (data.height) setHeight(data.height);
                if (data.unit) setDisplayUnit(data.unit);
                showToast('数据导入成功');
                switchPage('records');
            }
        } catch (err) {
            showToast('文件解析失败');
        }
    };
    reader.readAsText(file);
    event.target.value = ''; // 重置以便重复导入
}

// ===== Toast =====
let toastTimer;
function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

// ===== Service Worker =====
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.log('SW failed:', err));
    });
}

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => { renderRecords(); });