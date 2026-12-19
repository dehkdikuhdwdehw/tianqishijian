/*!
 * 朝暮天气 · Weather Diary
 * 纯前端静态天气站，数据来自 Open-Meteo（无需 API Key）
 */
(function () {
  'use strict';

  const REFRESH_MS = 15 * 60 * 1000;
  const RETRY_MS = 2 * 60 * 1000;
  const CACHE_MAX_AGE = 3 * 60 * 60 * 1000;
  const CITY_KEY = 'zhaomu.city.v2';
  const CACHE_PREFIX = 'zhaomu.weather.v2.';
  const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
  const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
  const QUOTE_URL = './data/quotes.json';
  const QUOTE_CACHE_KEY = 'zhaomu.quote-pool.v1';

  const DEFAULT_CITY = {
    id: 'default-hefei',
    name: '合肥',
    admin1: '安徽省',
    country: '中国',
    country_code: 'CN',
    latitude: 31.8206,
    longitude: 117.2272,
    timezone: 'Asia/Shanghai'
  };

  const QUICK_CITIES = [
    { id: 'quick-hefei', name: '合肥', admin1: '安徽省', country: '中国', country_code: 'CN', latitude: 31.8206, longitude: 117.2272, timezone: 'Asia/Shanghai' },
    { id: 'quick-beijing', name: '北京', admin1: '北京市', country: '中国', country_code: 'CN', latitude: 39.9042, longitude: 116.4074, timezone: 'Asia/Shanghai' },
    { id: 'quick-shanghai', name: '上海', admin1: '上海市', country: '中国', country_code: 'CN', latitude: 31.2304, longitude: 121.4737, timezone: 'Asia/Shanghai' },
    { id: 'quick-guangzhou', name: '广州', admin1: '广东省', country: '中国', country_code: 'CN', latitude: 23.1291, longitude: 113.2644, timezone: 'Asia/Shanghai' },
    { id: 'quick-shenzhen', name: '深圳', admin1: '广东省', country: '中国', country_code: 'CN', latitude: 22.5431, longitude: 114.0579, timezone: 'Asia/Shanghai' },
    { id: 'quick-hangzhou', name: '杭州', admin1: '浙江省', country: '中国', country_code: 'CN', latitude: 30.2741, longitude: 120.1551, timezone: 'Asia/Shanghai' },
    { id: 'quick-nanjing', name: '南京', admin1: '江苏省', country: '中国', country_code: 'CN', latitude: 32.0603, longitude: 118.7969, timezone: 'Asia/Shanghai' },
    { id: 'quick-chengdu', name: '成都', admin1: '四川省', country: '中国', country_code: 'CN', latitude: 30.5728, longitude: 104.0668, timezone: 'Asia/Shanghai' },
    { id: 'quick-wuhan', name: '武汉', admin1: '湖北省', country: '中国', country_code: 'CN', latitude: 30.5928, longitude: 114.3055, timezone: 'Asia/Shanghai' },
    { id: 'quick-xian', name: '西安', admin1: '陕西省', country: '中国', country_code: 'CN', latitude: 34.3416, longitude: 108.9398, timezone: 'Asia/Shanghai' },
    { id: 'quick-chongqing', name: '重庆', admin1: '重庆市', country: '中国', country_code: 'CN', latitude: 29.5630, longitude: 106.5516, timezone: 'Asia/Shanghai' },
    { id: 'quick-xiamen', name: '厦门', admin1: '福建省', country: '中国', country_code: 'CN', latitude: 24.4798, longitude: 118.0894, timezone: 'Asia/Shanghai' },
    { id: 'quick-qingdao', name: '青岛', admin1: '山东省', country: '中国', country_code: 'CN', latitude: 36.0671, longitude: 120.3826, timezone: 'Asia/Shanghai' },
    { id: 'quick-sanya', name: '三亚', admin1: '海南省', country: '中国', country_code: 'CN', latitude: 18.2528, longitude: 109.5119, timezone: 'Asia/Shanghai' },
    { id: 'quick-harbin', name: '哈尔滨', admin1: '黑龙江省', country: '中国', country_code: 'CN', latitude: 45.8038, longitude: 126.5349, timezone: 'Asia/Shanghai' },
    { id: 'quick-urumqi', name: '乌鲁木齐', admin1: '新疆维吾尔自治区', country: '中国', country_code: 'CN', latitude: 43.8256, longitude: 87.6168, timezone: 'Asia/Shanghai' },
    { id: 'quick-hongkong', name: '香港', admin1: '香港特别行政区', country: '中国', country_code: 'CN', latitude: 22.3193, longitude: 114.1694, timezone: 'Asia/Hong_Kong' },
    { id: 'quick-tianjin', name: '天津', admin1: '天津市', country: '中国', country_code: 'CN', latitude: 39.3434, longitude: 117.3616, timezone: 'Asia/Shanghai' },
    { id: 'quick-kunming', name: '昆明', admin1: '云南省', country: '中国', country_code: 'CN', latitude: 25.0389, longitude: 102.7183, timezone: 'Asia/Shanghai' },
    { id: 'quick-tokyo', name: '东京', admin1: '东京都', country: '日本', country_code: 'JP', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo' }
  ];

  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  const LUNAR_MONTH_NAMES = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '腊月'];

  /* WMO 天气代码：kind 决定背景主题与特效，icon 决定天气图标。 */
  const WEATHER = {
    0: { label: '晴', kind: 'clear', icon: 'clear' },
    1: { label: '晴间多云', kind: 'partly', icon: 'partly' },
    2: { label: '多云', kind: 'cloudy', icon: 'partly' },
    3: { label: '阴', kind: 'overcast', icon: 'cloudy' },
    45: { label: '雾', kind: 'fog', icon: 'fog' },
    48: { label: '冻雾', kind: 'fog', icon: 'fog' },
    51: { label: '毛毛雨', kind: 'drizzle', icon: 'drizzle' },
    53: { label: '小雨', kind: 'drizzle', icon: 'drizzle' },
    55: { label: '浓毛毛雨', kind: 'drizzle', icon: 'rain' },
    56: { label: '冻毛毛雨', kind: 'drizzle', icon: 'sleet' },
    57: { label: '冻毛毛雨', kind: 'drizzle', icon: 'sleet' },
    61: { label: '小雨', kind: 'rain', icon: 'rain' },
    63: { label: '中雨', kind: 'rain', icon: 'rain' },
    65: { label: '大雨', kind: 'rain', icon: 'rain' },
    66: { label: '冻雨', kind: 'rain', icon: 'sleet' },
    67: { label: '强冻雨', kind: 'rain', icon: 'sleet' },
    71: { label: '小雪', kind: 'snow', icon: 'snow' },
    73: { label: '中雪', kind: 'snow', icon: 'snow' },
    75: { label: '大雪', kind: 'snow', icon: 'snow' },
    77: { label: '米雪', kind: 'snow', icon: 'snow' },
    80: { label: '阵雨', kind: 'rain', icon: 'rain' },
    81: { label: '中阵雨', kind: 'rain', icon: 'rain' },
    82: { label: '强阵雨', kind: 'rain', icon: 'rain' },
    85: { label: '小阵雪', kind: 'snow', icon: 'snow' },
    86: { label: '大阵雪', kind: 'snow', icon: 'snow' },
    95: { label: '雷阵雨', kind: 'thunder', icon: 'thunder' },
    96: { label: '雷暴伴冰雹', kind: 'thunder', icon: 'thunder' },
    99: { label: '强雷暴伴冰雹', kind: 'thunder', icon: 'thunder' }
  };

  /* ---------- 小工具 ---------- */
  const $ = (id) => document.getElementById(id);

  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function roundInt(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    const r = Math.round(n);
    return Object.is(r, -0) ? 0 : r;
  }
  function finite(value) { const n = Number(value); return Number.isFinite(n) ? n : null; }
  function fmtInt(value, fallback = '--') { const n = roundInt(value); return n === null ? fallback : String(n); }
  function fmtOne(value, fallback = '--') { const n = finite(value); return n === null ? fallback : (Math.round(n * 10) / 10).toFixed(1); }
  function fmtTemp(value) { const n = roundInt(value); return n === null ? '--°' : `${n}°`; }
  function fmtMinutes(mins) {
    if (!Number.isFinite(mins)) return '--:--';
    const m = ((Math.round(mins) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  }
  function timeToMinutes(iso) {
    if (typeof iso !== 'string') return NaN;
    const m = iso.match(/T(\d{2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }
  function clockTextFromIso(iso) { const m = timeToMinutes(iso); return Number.isFinite(m) ? fmtMinutes(m) : '--:--'; }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function setText(id, value) { const el = $(id); if (el) el.textContent = value; }
  function show(el, visible) { if (el) el.hidden = !visible; }

  function zonedParts(date, timeZone) {
    let parts;
    try {
      parts = new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).formatToParts(date);
    } catch (err) {
      parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).formatToParts(date);
    }
    const out = {};
    for (const p of parts) if (p.type !== 'literal') out[p.type] = p.value;
    return {
      year: Number(out.year), month: Number(out.month), day: Number(out.day),
      hour: Number(out.hour) % 24, minute: Number(out.minute), second: Number(out.second)
    };
  }
  function dateKeyOf(parts) { return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`; }
  function weekdayFromDateKey(key) {
    const m = String(key).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()];
  }
  function weekdayIndexFromParts(parts) {
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  }
  function monthDay(key) {
    const m = String(key).match(/^\d{4}-(\d{2})-(\d{2})/);
    return m ? `${Number(m[1])}月${Number(m[2])}日` : '--';
  }
  function shortMonthDay(key) {
    const m = String(key).match(/^\d{4}-(\d{2})-(\d{2})/);
    return m ? `${Number(m[1])}/${Number(m[2])}` : '--';
  }
  function lunarLabel(dateKey, date, timeZone) {
    const holidayApi = window.ZhaomuHolidays;
    if (holidayApi && typeof holidayApi.getLunarInfo === 'function') {
      const info = holidayApi.getLunarInfo(dateKey);
      if (info) {
        const month = `${info.leap ? '闰' : ''}${LUNAR_MONTH_NAMES[info.month] || `${info.month}月`}`;
        const day = LUNAR_DAYS[info.day - 1] || `${info.day}日`;
        return `农历 ${month}${day}`;
      }
    }
    try {
      const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { timeZone, month: 'long', day: 'numeric' }).formatToParts(date);
      const month = parts.find((p) => p.type === 'month')?.value || '';
      const dayRaw = parts.find((p) => p.type === 'day')?.value || '';
      const d = parseInt(dayRaw, 10);
      const day = Number.isFinite(d) ? (LUNAR_DAYS[d - 1] || `${d}日`) : dayRaw.replace(/日$/, '');
      return month && day ? `农历 ${month}${day}` : '';
    } catch (err) {
      return '';
    }
  }

  function storageGet(key) { try { return window.localStorage.getItem(key); } catch (err) { return null; } }
  function storageSet(key, value) { try { window.localStorage.setItem(key, value); } catch (err) { /* 隐私模式下不保存，不影响使用 */ } }

  function shortAdmin(value) {
    return String(value || '').replace(/(壮族自治区|回族自治区|维吾尔自治区|特别行政区|自治区|省|市)$/, '').trim();
  }
  function shortCityName(value) { return String(value || '').replace(/(市|特别行政区)$/, '').trim(); }
  function regionLabel(city) {
    if (!city) return '合肥';
    const name = shortCityName(city.name) || '我的位置';
    const admin = shortAdmin(city.admin1);
    const cn = city.country_code === 'CN' || city.country === '中国';
    if (cn) return admin && admin !== name ? `${admin} · ${name}` : name;
    return city.country ? `${name} · ${city.country}` : name;
  }
  function normalizeCity(raw) {
    const latitude = Number(raw && raw.latitude);
    const longitude = Number(raw && raw.longitude);
    return {
      id: String(raw && raw.id != null ? raw.id : `${latitude.toFixed(3)},${longitude.toFixed(3)}`),
      name: String((raw && raw.name) || '我的位置'),
      admin1: String((raw && raw.admin1) || ''),
      country: String((raw && raw.country) || ''),
      country_code: String((raw && raw.country_code) || ''),
      latitude, longitude,
      timezone: String((raw && raw.timezone) || '')
    };
  }
  function isValidCity(city) {
    return city && Number.isFinite(city.latitude) && Number.isFinite(city.longitude) &&
      city.latitude >= -90 && city.latitude <= 90 && city.longitude >= -180 && city.longitude <= 180;
  }
  function loadSavedCity() {
    try {
      const raw = storageGet(CITY_KEY);
      if (!raw) return null;
      const parsed = normalizeCity(JSON.parse(raw));
      return isValidCity(parsed) ? parsed : null;
    } catch (err) { return null; }
  }

  function getWeatherInfo(code) {
    return WEATHER[Number(code)] || { label: '多云', kind: 'cloudy', icon: 'partly' };
  }
  function effectIntensity(code) {
    switch (Number(code)) {
      case 51: return 0.46; case 53: return 0.58; case 55: return 0.74;
      case 61: return 0.66; case 63: return 0.88; case 65: return 1.12;
      case 80: return 0.74; case 81: return 0.94; case 82: return 1.16;
      case 95: return 1.04; case 96: return 1.17; case 99: return 1.24;
      case 71: return 0.68; case 73: return 0.86; case 75: return 1.04; case 77: return 0.6;
      case 85: return 0.78; case 86: return 1.0;
      default: return 0.82;
    }
  }
  function windDirection(deg) {
    const n = finite(deg);
    if (n === null) return '';
    return ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round((((n % 360) + 360) % 360) / 45) % 8];
  }
  function windLabel(deg, fallback = '风') { const d = windDirection(deg); return d ? `${d}风` : fallback; }
  function beaufort(kmh) {
    const n = finite(kmh);
    if (n === null) return null;
    const table = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
    for (let i = 0; i < table.length; i++) if (n < table[i]) return i;
    return 12;
  }
  function uvLevel(uv) {
    const n = finite(uv);
    if (n === null) return { label: '暂无', advice: '暂无数据' };
    if (n < 3) return { label: '低', advice: '防护压力小' };
    if (n < 6) return { label: '中等', advice: '外出注意防晒' };
    if (n < 8) return { label: '高', advice: '涂防晒、戴帽子' };
    if (n < 11) return { label: '很高', advice: '尽量避开午后暴晒' };
    return { label: '极高', advice: '做好全面防晒' };
  }
  function aqiInfo(aqi) {
    const n = finite(aqi);
    if (n === null) return { label: '暂无数据', level: 'unknown' };
    if (n <= 50) return { label: '优', level: 'good' };
    if (n <= 100) return { label: '良', level: 'moderate' };
    if (n <= 150) return { label: '轻度污染', level: 'poor' };
    if (n <= 200) return { label: '中度污染', level: 'unhealthy' };
    if (n <= 300) return { label: '重度污染', level: 'very-unhealthy' };
    return { label: '严重污染', level: 'very-unhealthy' };
  }
  function humidityNote(h) {
    const n = finite(h); if (n === null) return '暂无数据';
    if (n < 30) return '空气偏干，注意补水'; if (n < 60) return '体感较舒适'; if (n < 80) return '略显潮湿'; return '湿度较高';
  }
  function pressureNote(p) {
    const n = finite(p); if (n === null) return '暂无数据';
    if (n < 1000) return '气压偏低'; if (n <= 1020) return '气压平稳'; return '气压偏高';
  }
  function visibilityNote(km) {
    const n = finite(km); if (n === null) return '暂无数据';
    if (n < 2) return '能见度较低'; if (n < 10) return '能见度一般'; if (n < 20) return '能见度良好'; return '视野通透';
  }
  function feelsNote(apparent, actual) {
    const a = finite(apparent), b = finite(actual);
    if (a === null || b === null) return '暂无数据';
    const d = a - b;
    if (d <= -2.5) return '比实际气温更冷'; if (d >= 2.5) return '比实际气温更暖'; return '与实际气温接近';
  }
  function fmtDaylight(seconds) {
    const n = finite(seconds); if (n === null) return '--';
    const total = Math.max(0, Math.round(n / 60));
    return `${Math.floor(total / 60)} 小时 ${total % 60} 分`;
  }
  function durationWords(mins) {
    const total = Math.max(0, Math.round(mins));
    return total >= 60 ? `${Math.floor(total / 60)} 小时 ${total % 60} 分钟` : `${total} 分钟`;
  }

  /* ---------- 天气图标（内联 SVG，全部本地绘制） ---------- */
  const CLOUD_PATH = 'M34 78h60a17 17 0 0 0 3.5-33.6 26 26 0 0 0-49.8-6.1A20.5 20.5 0 0 0 34 78Z';

  function installWeatherDefs() {
    if ($('wiSharedDefs')) return;
    const holder = document.createElement('div');
    holder.innerHTML = '<svg id="wiSharedDefs" class="svg-sprite" aria-hidden="true" focusable="false"><defs>' +
      '<radialGradient id="wiSun" cx="35%" cy="30%" r="78%"><stop offset="0" stop-color="#fff7d6"/><stop offset=".52" stop-color="#ffd46f"/><stop offset="1" stop-color="#f3a444"/></radialGradient>' +
      '<linearGradient id="wiMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff9df"/><stop offset="1" stop-color="#e2c484"/></linearGradient>' +
      '<linearGradient id="wiCloud" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".56" stop-color="#dceaf5"/><stop offset="1" stop-color="#aac4d9"/></linearGradient>' +
      '<linearGradient id="wiBolt" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff8c6"/><stop offset="1" stop-color="#ffbd3f"/></linearGradient>' +
      '</defs></svg>';
    document.body.appendChild(holder.firstElementChild);
  }

  function cloudShape() {
    return `<path class="wi-cloud" d="${CLOUD_PATH}"/><path class="wi-cloud-line" d="M45 55c8-11 23-15 37-10"/>`;
  }
  function cloudGroup(transform = '', extraClass = '', opacity = 1) {
    return `<g class="wi-cloud-group ${extraClass}" opacity="${opacity}"><g transform="${transform}">${cloudShape()}</g></g>`;
  }
  function sunRays(count, inner, outer, cx = 64, cy = 64) {
    let out = '';
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      out += `<line x1="${(cx + Math.cos(a) * inner).toFixed(1)}" y1="${(cy + Math.sin(a) * inner).toFixed(1)}" x2="${(cx + Math.cos(a) * outer).toFixed(1)}" y2="${(cy + Math.sin(a) * outer).toFixed(1)}"/>`;
    }
    return out;
  }
  function starShape(x, y, s, delay = 0) {
    return `<path class="wi-star" style="animation-delay:${delay}s" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z"/>`;
  }
  function dropShape(x, y, s = 1, delay = 0) {
    return `<path class="wi-drop" style="animation-delay:${delay}s" transform="translate(${x} ${y}) scale(${s})" d="M0 0c-2.8 5.3-4.6 7.8-4.6 10.2a4.6 4.6 0 0 0 9.2 0C4.6 7.8 2.8 5.3 0 0Z"/>`;
  }
  function snowShape(x, y, s = 1, delay = 0) {
    return `<g class="wi-snow" style="animation-delay:${delay}s" transform="translate(${x} ${y}) scale(${s})"><path d="M0-8V8M-6.9-4 6.9 4M-6.9 4 6.9-4"/></g>`;
  }

  const ICON_BUILDERS = {
    'clear-day': () => `<circle cx="64" cy="64" r="49" fill="rgba(255,223,158,.14)"/><g class="wi-rays">${sunRays(12, 38, 50)}</g><circle class="wi-sun-core" cx="64" cy="64" r="28"/><circle cx="55" cy="54" r="8" fill="rgba(255,255,255,.25)"/>`,
    'clear-night': () => `<circle class="wi-moon-halo" cx="68" cy="63" r="46"/><circle class="wi-moon" cx="70" cy="62" r="29"/><circle cx="61" cy="53" r="6" fill="rgba(141,119,76,.18)"/><circle cx="79" cy="72" r="4.2" fill="rgba(141,119,76,.15)"/><circle cx="76" cy="48" r="2.6" fill="rgba(141,119,76,.13)"/>${starShape(28, 36, 6, 0)}${starShape(102, 32, 4.5, -1.3)}${starShape(104, 86, 3.6, -2.1)}${starShape(25, 83, 3.3, -0.7)}`,
    'partly-day': () => `<circle cx="48" cy="45" r="31" fill="rgba(255,223,158,.15)"/><g class="wi-rays">${sunRays(10, 28, 37, 48, 45)}</g><circle class="wi-sun-core" cx="48" cy="45" r="19"/><circle cx="43" cy="39" r="5" fill="rgba(255,255,255,.25)"/>${cloudGroup('translate(4 12) scale(.92)')}`,
    'partly-night': () => `<circle class="wi-moon-halo" cx="44" cy="42" r="29"/><circle class="wi-moon" cx="45" cy="41" r="19"/><circle cx="39" cy="35" r="4" fill="rgba(141,119,76,.18)"/>${starShape(88, 28, 4.5, 0)}${starShape(104, 48, 3.2, -1.1)}${cloudGroup('translate(4 12) scale(.92)')}`,
    'cloudy': () => `${cloudGroup('translate(19 -12) scale(.74)', 'wi-cloud-group--back', .56)}${cloudGroup('translate(-4 13) scale(.92)')}`,
    'overcast': () => `${cloudGroup('translate(16 -11) scale(.82)', 'wi-cloud-group--back', .64)}${cloudGroup('translate(-7 16) scale(.96)')}`,
    'fog': () => `${cloudGroup('translate(0 -7) scale(.9)')}<g class="wi-fog-group"><path class="wi-fog-line" d="M28 92h69"/><path class="wi-fog-line" d="M38 102h55"/><path class="wi-fog-line" d="M25 112h70"/></g>`,
    'drizzle': () => `${cloudGroup('translate(0 -7) scale(.9)')}${dropShape(41, 82, .72, 0)}${dropShape(64, 85, .72, -.45)}${dropShape(87, 82, .72, -.9)}`,
    'rain': () => `${cloudGroup('translate(0 -7) scale(.9)')}${dropShape(40, 82, 1, 0)}${dropShape(64, 84, 1, -.46)}${dropShape(88, 82, 1, -.92)}`,
    'snow': () => `${cloudGroup('translate(0 -7) scale(.9)')}${snowShape(40, 94, 1.05, 0)}${snowShape(65, 99, 1.1, -.8)}${snowShape(89, 93, 1, -1.6)}`,
    'sleet': () => `${cloudGroup('translate(0 -7) scale(.9)')}${dropShape(37, 84, .86, 0)}${snowShape(65, 96, 1.05, -.8)}${dropShape(90, 84, .86, -.9)}`,
    'thunder': () => `${cloudGroup('translate(0 -8) scale(.9)')}${dropShape(31, 84, .72, -.2)}${dropShape(97, 83, .72, -.8)}<path class="wi-bolt" d="M68 76 49 103h16l-6 25 26-34H69l10-18Z"/>`
  };

  function weatherIcon(code, isDay = true, className = '') {
    const info = getWeatherInfo(code);
    let variant = info.icon;
    if (variant === 'clear') variant = isDay ? 'clear-day' : 'clear-night';
    else if (variant === 'partly') variant = isDay ? 'partly-day' : 'partly-night';
    const builder = ICON_BUILDERS[variant] || ICON_BUILDERS['partly-day'];
    return `<svg class="wicon ${className}" viewBox="0 0 128 128" aria-hidden="true" focusable="false">${builder()}</svg>`;
  }

  /* ---------- 全屏天气粒子引擎 ---------- */
  class SkyFX {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.kind = 'partly'; this.isDay = true; this.wind = 0; this.intensity = 0.7;
      this.w = 0; this.h = 0; this.dpr = 1; this.t = 0; this.key = '';
      this.particles = []; this.ripples = []; this.stars = []; this.puffs = []; this.gusts = [];
      this.shooting = null; this.bolts = []; this.nextFlash = 5; this.nextShoot = 5;
      this.running = false; this.raf = 0; this.last = 0;
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.mq = mq; this.reduced = mq.matches;
      this._frame = this.frame.bind(this);
      this._resize = () => this.resize();
      this._visibility = () => {
        if (document.hidden) { this.stop(); }
        else if (!this.reduced) { this.last = performance.now(); this.start(); }
      };
      this._motionChange = (event) => {
        this.reduced = event.matches;
        if (this.reduced) { this.stop(); this.draw(); }
        else { this.build(); this.last = performance.now(); this.start(); }
      };
      window.addEventListener('resize', this._resize, { passive: true });
      document.addEventListener('visibilitychange', this._visibility);
      if (mq.addEventListener) mq.addEventListener('change', this._motionChange);
      this.resize();
    }

    resize() {
      this.w = window.innerWidth; this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.round(this.w * this.dpr));
      this.canvas.height = Math.max(1, Math.round(this.h * this.dpr));
      this.canvas.style.width = `${this.w}px`; this.canvas.style.height = `${this.h}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.build();
      if (this.reduced) this.draw(); else this.start();
    }

    set(kind, isDay, opts = {}) {
      const intensity = opts.intensity == null ? 0.7 : opts.intensity;
      const wind = finite(opts.wind) == null ? 0 : Number(opts.wind);
      const key = `${kind}|${isDay ? 'day' : 'night'}|${Math.round(intensity * 20)}|${Math.round(wind / 5)}`;
      if (key === this.key) return;
      this.key = key; this.kind = kind; this.isDay = !!isDay; this.intensity = intensity; this.wind = wind;
      this.t = 0; this.nextFlash = 5 + Math.random() * 5; this.nextShoot = 2 + Math.random() * 4; this.bolts = []; this.shooting = null;
      this.build();
      if (this.reduced) this.draw(); else { this.last = performance.now(); this.start(); }
    }

    build() {
      const w = this.w, h = this.h, kind = this.kind;
      const rand = (a, b) => a + Math.random() * (b - a);
      this.particles = []; this.ripples = []; this.stars = []; this.puffs = []; this.gusts = []; this.bolts = []; this.shooting = null;
      const rainLike = ['rain', 'drizzle', 'thunder', 'sleet'].includes(kind);
      const snowLike = kind === 'snow' || kind === 'sleet';

      if (rainLike) {
        let count = Math.round(clamp((w / 7.5) * this.intensity, 46, 220));
        if (kind === 'drizzle') count = Math.round(clamp((w / 15) * this.intensity * 1.7, 30, 100));
        if (kind === 'thunder') count = Math.round(clamp((w / 7.2) * this.intensity, 66, 230));
        if (kind === 'sleet') count = Math.round(count * 0.58);
        for (let i = 0; i < count; i++) this.particles.push(this.makeDrop(true));
      }
      if (snowLike) {
        let count = Math.round(clamp((w / 13) * this.intensity, 35, 115));
        if (kind === 'sleet') count = Math.round(count * 0.7);
        for (let i = 0; i < count; i++) this.particles.push(this.makeSnow(true));
      }
      if (!this.isDay && (kind === 'clear' || kind === 'partly')) {
        const count = Math.round(clamp(w / (kind === 'clear' ? 9 : 16), 32, 145));
        for (let i = 0; i < count; i++) this.stars.push({
          x: rand(0, w), y: rand(0, h * 0.64), r: rand(0.45, 1.65),
          alpha: rand(0.25, 0.85), phase: rand(0, Math.PI * 2), speed: rand(0.5, 1.8)
        });
      }
      if (this.isDay && (kind === 'clear' || kind === 'partly')) {
        const count = kind === 'clear' ? 28 : 16;
        for (let i = 0; i < count; i++) this.particles.push({
          type: 'mote', x: rand(0, w), y: rand(h * 0.08, h * 0.85), r: rand(0.9, 2.9),
          vx: rand(4, 12), vy: rand(-7, -1.5), phase: rand(0, Math.PI * 2), alpha: rand(0.14, 0.36)
        });
      }
      if (['partly', 'cloudy', 'overcast', 'fog'].includes(kind)) {
        const count = kind === 'fog' ? 5 : kind === 'partly' ? 3 : 4;
        for (let i = 0; i < count; i++) this.puffs.push({
          x: rand(-0.1 * w, w * 1.05), y: rand(h * 0.08, h * 0.55), rx: rand(160, 350), ry: rand(36, 86),
          vx: rand(6, 16), phase: rand(0, Math.PI * 2), alpha: kind === 'fog' ? rand(0.1, 0.17) : rand(0.055, 0.105)
        });
      }
      if (this.wind >= 18 && ['clear', 'partly', 'cloudy', 'overcast'].includes(kind)) {
        for (let i = 0; i < 6; i++) this.gusts.push({
          x: rand(-0.2 * w, w), y: rand(h * 0.13, h * 0.76), len: rand(70, 180), vx: 34 + this.wind * 2.6 + rand(0, 20), phase: rand(0, 6.28), alpha: rand(0.05, 0.13)
        });
      }
    }

    makeDrop(initial = false) {
      const w = this.w, h = this.h;
      const drizzle = this.kind === 'drizzle';
      const vy = (drizzle ? 390 : 690) + Math.random() * 470;
      const slant = 0.055 + Math.random() * 0.15 + Math.min(this.wind, 50) * 0.004;
      return {
        type: 'rain', x: Math.random() * (w + 180) - 90,
        y: initial ? Math.random() * h : -30 - Math.random() * 130,
        len: (drizzle ? 7 : 15) + Math.random() * (drizzle ? 8 : 21),
        vy: vy * (0.8 + this.intensity * 0.3), slant,
        alpha: 0.23 + Math.random() * 0.46, width: Math.random() < 0.3 ? 1.55 : 1.05
      };
    }

    makeSnow(initial = false) {
      return {
        type: 'snow', x: Math.random() * this.w, y: initial ? Math.random() * this.h : -14 - Math.random() * this.h * 0.25,
        r: 1 + Math.random() * 2.7, vy: 26 + Math.random() * 55, vx: 4 + Math.min(this.wind, 40) * 0.22 + Math.random() * 9,
        phase: Math.random() * Math.PI * 2, wobble: 8 + Math.random() * 19,
        alpha: 0.34 + Math.random() * 0.56, spin: Math.random() * Math.PI * 2
      };
    }

    start() {
      if (this.running || this.reduced || document.hidden) return;
      this.running = true; this.last = performance.now();
      this.raf = window.requestAnimationFrame(this._frame);
    }
    stop() {
      this.running = false;
      if (this.raf) window.cancelAnimationFrame(this.raf);
      this.raf = 0;
    }

    frame(now) {
      if (!this.running) return;
      if (document.hidden) { this.running = false; return; }
      const dt = Math.min((now - this.last) / 1000, 0.05);
      this.last = now;
      this.update(dt); this.draw();
      this.raf = window.requestAnimationFrame(this._frame);
    }

    update(dt) {
      const w = this.w, h = this.h, t = this.t += dt;
      for (const p of this.particles) {
        if (p.type === 'rain') {
          p.x += p.vy * p.slant * dt; p.y += p.vy * dt;
          if (p.y > h + 14 || p.x > w + 70) {
            if (p.y > h - 80 && p.y < h + 14 && Math.random() < (this.kind === 'drizzle' ? 0.16 : 0.42) && this.ripples.length < 26) {
              this.ripples.push({ x: p.x, y: h - 4 - Math.random() * 13, age: 0, life: 0.62 + Math.random() * 0.3 });
            }
            p.x = Math.random() * (w + 170) - 100; p.y = -22 - Math.random() * 80;
          }
        } else if (p.type === 'snow') {
          p.x += (p.vx + Math.sin(t * 0.72 + p.phase) * p.wobble) * dt; p.y += p.vy * dt; p.spin += dt * 0.6;
          if (p.y > h + 16) { p.y = -14; p.x = Math.random() * w; }
          if (p.x > w + 18) p.x = -18; else if (p.x < -18) p.x = w + 18;
        } else if (p.type === 'mote') {
          p.x += p.vx * dt; p.vy -= 0.35 * dt; p.y += p.vy * dt;
          if (p.y < -12) { p.y = h * 0.84 + Math.random() * h * 0.1; p.x = Math.random() * w; p.vy = -7 + Math.random() * 5; }
          if (p.x > w + 12) p.x = -12;
        }
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i]; r.age += dt;
        if (r.age >= r.life) this.ripples.splice(i, 1);
      }
      for (const p of this.puffs) {
        p.x += p.vx * dt;
        if (p.x - p.rx > w + 40) p.x = -p.rx - 40;
      }
      for (const g of this.gusts) {
        g.x += g.vx * dt;
        if (g.x > w + 220) { g.x = -g.len - 80; g.y = h * (0.13 + Math.random() * 0.63); }
      }
      if (!this.isDay && (this.kind === 'clear' || this.kind === 'partly')) {
        this.nextShoot -= dt;
        if (!this.shooting && this.nextShoot <= 0) {
          this.shooting = { x: w * (0.12 + Math.random() * 0.48), y: h * (0.06 + Math.random() * 0.2), vx: 360 + Math.random() * 170, vy: 135 + Math.random() * 95, age: 0, life: 0.78 };
          this.nextShoot = 5 + Math.random() * 8;
        }
      }
      if (this.shooting) {
        this.shooting.age += dt; this.shooting.x += this.shooting.vx * dt; this.shooting.y += this.shooting.vy * dt;
        if (this.shooting.age >= this.shooting.life) this.shooting = null;
      }
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const b = this.bolts[i]; b.age += dt;
        if (b.age >= b.life) this.bolts.splice(i, 1);
      }
      if (this.kind === 'thunder' && !this.reduced) {
        this.nextFlash -= dt;
        if (this.nextFlash <= 0) { this.triggerLightning(); this.nextFlash = 6 + Math.random() * 7; }
      }
    }

    triggerLightning() {
      const w = this.w, h = this.h;
      const startX = w * (0.2 + Math.random() * 0.6);
      const points = [{ x: startX, y: -10 }];
      let x = startX;
      const segments = 7;
      for (let i = 1; i <= segments; i++) {
        x += (Math.random() - 0.5) * 62;
        points.push({ x, y: (h * 0.62 * i) / segments });
      }
      const branchFrom = points[3 + Math.floor(Math.random() * 2)];
      const branch = [{ x: branchFrom.x, y: branchFrom.y }, { x: branchFrom.x + 34 + Math.random() * 30, y: branchFrom.y + 34 }, { x: branchFrom.x + 64 + Math.random() * 42, y: branchFrom.y + 82 }];
      this.bolts.push({ points, branch, age: 0, life: 0.62 });
      const flash = $('skyFlash');
      if (flash) { flash.classList.remove('is-flashing'); void flash.offsetWidth; flash.classList.add('is-flashing'); }
    }

    draw() {
      const ctx = this.ctx, w = this.w, h = this.h, t = this.t;
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      // 薄雾与云气
      for (const p of this.puffs) {
        const a = p.alpha * (0.78 + 0.22 * Math.sin(t * 0.32 + p.phase));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rx);
        g.addColorStop(0, `rgba(231,241,249,${a.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(231,241,249,${(a * 0.42).toFixed(3)})`);
        g.addColorStop(1, 'rgba(231,241,249,0)');
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, p.ry / p.rx); ctx.translate(-p.x, -p.y);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      // 风的形状
      for (const g of this.gusts) {
        const a = g.alpha * (0.55 + 0.45 * Math.sin(t * 0.6 + g.phase));
        ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; ctx.lineWidth = 1.15; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.bezierCurveTo(g.x + g.len * 0.30, g.y - 10, g.x + g.len * 0.58, g.y + 7, g.x + g.len, g.y - 4); ctx.stroke();
      }
      // 星星
      if (this.stars.length) {
        for (const s of this.stars) {
          const a = s.alpha * (0.68 + 0.32 * Math.sin(t * s.speed + s.phase));
          ctx.fillStyle = `rgba(232,240,255,${clamp(a, 0, 1).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
          if (s.r > 1.35) {
            ctx.strokeStyle = `rgba(232,240,255,${(a * 0.42).toFixed(3)})`; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x + 4, s.y); ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x, s.y + 4); ctx.stroke();
          }
        }
      }
      if (this.shooting) {
        const s = this.shooting, k = 1 - s.age / s.life;
        const tailX = s.x - s.vx * 0.105, tailY = s.y - s.vy * 0.105;
        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255,247,220,${(0.9 * k).toFixed(3)})`); grad.addColorStop(1, 'rgba(255,247,220,0)');
        ctx.strokeStyle = grad; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tailX, tailY); ctx.stroke();
      }
      // 光尘
      for (const p of this.particles) {
        if (p.type !== 'mote') continue;
        const a = p.alpha * (0.55 + 0.45 * Math.sin(t * 0.7 + p.phase));
        ctx.fillStyle = `rgba(255,225,170,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        if (p.r > 2) { ctx.fillStyle = `rgba(255,230,185,${(a * 0.22).toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2); ctx.fill(); }
      }
      // 雨
      ctx.lineCap = 'round';
      for (const p of this.particles) {
        if (p.type !== 'rain') continue;
        ctx.strokeStyle = `rgba(199,231,255,${p.alpha.toFixed(3)})`; ctx.lineWidth = p.width;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * p.slant, p.y - p.len); ctx.stroke();
      }
      for (const r of this.ripples) {
        const k = r.age / r.life, rx = 3 + k * (24 + this.intensity * 10), ry = rx * 0.27;
        ctx.strokeStyle = `rgba(212,237,255,${((1 - k) * 0.35).toFixed(3)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 雪
      for (const p of this.particles) {
        if (p.type !== 'snow') continue;
        ctx.fillStyle = `rgba(246,251,255,${p.alpha.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        if (p.r > 2.7) {
          ctx.strokeStyle = `rgba(246,251,255,${(p.alpha * 0.7).toFixed(3)})`; ctx.lineWidth = 0.9;
          const c = Math.cos(p.spin) * p.r * 1.75, s = Math.sin(p.spin) * p.r * 1.75;
          ctx.beginPath(); ctx.moveTo(p.x - c, p.y - s); ctx.lineTo(p.x + c, p.y + s);
          ctx.moveTo(p.x + s, p.y - c); ctx.lineTo(p.x - s, p.y + c); ctx.stroke();
        }
      }
      // 闪电
      if (this.bolts.length) {
        ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(188,203,255,.95)'; ctx.shadowBlur = 20;
        for (const b of this.bolts) {
          const k = clamp(1 - b.age / b.life, 0, 1), a = (0.5 + 0.5 * Math.sin(b.age * 46)) * k;
          ctx.strokeStyle = `rgba(233,237,255,${clamp(a + 0.22, 0, 1).toFixed(3)})`; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(b.points[0].x, b.points[0].y);
          for (let i = 1; i < b.points.length; i++) ctx.lineTo(b.points[i].x, b.points[i].y);
          ctx.stroke();
          ctx.lineWidth = 1.05; ctx.beginPath(); ctx.moveTo(b.branch[0].x, b.branch[0].y);
          for (let i = 1; i < b.branch.length; i++) ctx.lineTo(b.branch[i].x, b.branch[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /* ---------- 页面状态 ---------- */
  const state = {
    city: normalizeCity(DEFAULT_CITY),
    data: null, air: null, fetchedAt: 0, nextRefreshAt: 0,
    inFlight: false, requestId: 0, usingCache: false,
    currentDayKey: '', currentMinuteKey: '', themeKey: '',
    quoteData: null, quotePoolKey: '', quoteText: '', quoteRequestId: 0, quoteAbort: null,
    searchResults: [], searchTimer: 0, searchAbort: null, toastTimer: 0
  };
  let skyFx = null;

  function getTimezone() { return state.city.timezone || (state.data && state.data.timezone) || 'Asia/Shanghai'; }

  function friendlyTimeZoneLabel(timeZone) {
    const tz = timeZone || 'Asia/Shanghai';
    if (tz === 'Asia/Shanghai') return '北京时间 · UTC+8';
    try {
      const now = new Date();
      const namePart = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, timeZoneName: 'long' })
        .formatToParts(now).find((part) => part.type === 'timeZoneName');
      const offsetPart = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
        .formatToParts(now).find((part) => part.type === 'timeZoneName');
      const localizedName = namePart && namePart.value ? namePart.value : tz.replace(/_/g, ' ');
      const offsetText = offsetPart && offsetPart.value ? offsetPart.value.replace(/^GMT/, 'UTC') : '';
      return offsetText ? `${localizedName} · ${offsetText}` : localizedName;
    } catch (err) {
      return tz.replace(/_/g, ' ');
    }
  }

  function isDayAt(d) {
    if (!d) return true;
    const now = zonedParts(new Date(), getTimezone());
    const nowMin = now.hour * 60 + now.minute;
    const sr = timeToMinutes(d.daily.sunrise[0]);
    const ss = timeToMinutes(d.daily.sunset[0]);
    if (Number.isFinite(sr) && Number.isFinite(ss) && sr < ss) return nowMin >= sr && nowMin < ss;
    return d.current.is_day === 1;
  }

  function findCurrentHourIndex(d) {
    const target = String(d.current.time || '').slice(0, 13);
    const idx = d.hourly.time.findIndex((t) => String(t).slice(0, 13) === target);
    return idx >= 0 ? idx : 0;
  }

  function renderCityLabels() {
    const label = regionLabel(state.city);
    const cityName = shortCityName(state.city.name) || '合肥';
    setText('headerCity', label);
    setText('heroRegion', label);
    const btn = $('cityButton');
    if (btn) btn.setAttribute('aria-label', `当前城市 ${label}，点击切换城市`);
    setText('pageTitle', `${cityName}天气 · 当前天气与十五日预报`);
    document.title = `${cityName}天气 · 朝暮天气`;
  }

  function quotePoolKey(data) {
    return `${data && data.date ? data.date : ''}|${data && data.generatedAt ? data.generatedAt : ''}`;
  }

  function isValidQuotePool(data) {
    if (!data || !Array.isArray(data.quotes) || data.quotes.length === 0) return false;
    return data.quotes.every((quote) => quote && typeof quote.text === 'string' && quote.text.trim());
  }

  function readQuoteCache() {
    try {
      const raw = storageGet(QUOTE_CACHE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return isValidQuotePool(data) ? data : null;
    } catch (err) { return null; }
  }

  function pickRandomQuote(pool, avoidText) {
    if (!Array.isArray(pool) || !pool.length) return null;
    let candidates = pool;
    if (avoidText) {
      const alternatives = pool.filter((quote) => quote.text !== avoidText);
      if (alternatives.length) candidates = alternatives;
    }
    let index = 0;
    try {
      const buffer = new Uint32Array(1);
      window.crypto.getRandomValues(buffer);
      index = buffer[0] % candidates.length;
    } catch (err) {
      index = Math.floor(Math.random() * candidates.length);
    }
    return candidates[index];
  }

  function showQuote(quote) {
    if (!quote) return;
    state.quoteText = quote.text;
    setText('quoteText', quote.text);
    const author = String(quote.author || '').trim();
    const source = String(quote.source || '').trim();
    setText('quoteSource', [author, source].filter(Boolean).join('') || '朝暮 · 每日诗笺');
  }

  function applyQuoteData(data, opts = {}) {
    if (!isValidQuotePool(data)) return false;
    const previousKey = state.quotePoolKey;
    const nextKey = quotePoolKey(data);
    const changed = previousKey !== nextKey;
    state.quoteData = data;
    state.quotePoolKey = nextKey;
    if (opts.randomize || !state.quoteText || changed) {
      const quote = pickRandomQuote(data.quotes, state.quoteText);
      if (quote) showQuote(quote);
    }
    return true;
  }

  async function loadQuoteData(opts = {}) {
    const requestId = ++state.quoteRequestId;
    if (state.quoteAbort) { try { state.quoteAbort.abort(); } catch (err) {} }
    const controller = new AbortController();
    state.quoteAbort = controller;
    const timer = window.setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${QUOTE_URL}?v=${Date.now()}`, {
        signal: controller.signal, cache: 'no-store', headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (requestId !== state.quoteRequestId) return;
      if (!isValidQuotePool(data)) throw new Error('每日一言语料池为空');
      applyQuoteData(data, { randomize: !!opts.randomize });
      storageSet(QUOTE_CACHE_KEY, JSON.stringify(data));
    } catch (err) {
      if (requestId !== state.quoteRequestId || controller.signal.aborted) return;
      console.warn('[朝暮天气] 每日一言语料池加载失败：', err);
      if (state.quoteData) {
        if (opts.randomize) {
          const quote = pickRandomQuote(state.quoteData.quotes, state.quoteText);
          if (quote) showQuote(quote);
        }
      } else {
        const cached = readQuoteCache();
        if (cached) applyQuoteData(cached, { randomize: !!opts.randomize });
        else {
          setText('quoteText', '今日的句子还在路上，请稍后刷新。');
          setText('quoteSource', '朝暮 · 每日诗笺');
        }
      }
    } finally {
      window.clearTimeout(timer);
      if (state.quoteAbort === controller) state.quoteAbort = null;
    }
  }

  function renderHoliday(dateKey) {
    const bar = $('holidayBar');
    if (!bar) return;
    const api = window.ZhaomuHolidays;
    if (!api || typeof api.getHolidayInfo !== 'function') {
      bar.dataset.kind = 'none';
      setText('holidayLabel', '今日');
      setText('holidayName', '节日日历暂不可用');
      setText('holidayNext', '');
      return;
    }
    const info = api.getHolidayInfo(dateKey);
    if (info.today.length) {
      bar.dataset.kind = info.todayKind;
      setText('holidayLabel', info.todayKind === 'solar-term' ? '今日节气' : '今日节日');
      setText('holidayName', info.todayNames.join(' · '));
    } else {
      bar.dataset.kind = 'none';
      setText('holidayLabel', '今日');
      setText('holidayName', '无节日');
    }
    setText('holidayNext', info.next ? `下一个：${info.next.label} · ${info.next.daysUntil} 天后` : '');
  }

  function tickClock(force = false) {
    const now = new Date();
    const tz = getTimezone();
    const parts = zonedParts(now, tz);
    const dateKey = dateKeyOf(parts);
    setText('clockTime', `${pad2(parts.hour)}:${pad2(parts.minute)}`);
    setText('clockSeconds', `:${pad2(parts.second)}`);
    setText('clockDate', `${parts.month}月${parts.day}日 · ${WEEKDAYS[weekdayIndexFromParts(parts)]}`);
    if (dateKey !== state.currentDayKey || force) {
      state.currentDayKey = dateKey;
      renderHoliday(dateKey);
    }
    const lunar = lunarLabel(dateKey, now, tz);
    const lunarEl = $('lunarDate');
    if (lunarEl) { lunarEl.textContent = lunar; lunarEl.hidden = !lunar; }
    const minuteKey = `${dateKey}T${pad2(parts.hour)}:${pad2(parts.minute)}`;
    if (minuteKey !== state.currentMinuteKey || force) {
      state.currentMinuteKey = minuteKey;
      setText('clockZone', friendlyTimeZoneLabel(tz));
      if (state.data) { updateSunPosition(); updateTheme(); }
    }
  }

  function updateCountdown() {
    const el = $('nextRefresh');
    if (!el) return;
    if (state.inFlight) { el.textContent = '正在更新天气…'; return; }
    if (!state.nextRefreshAt) { el.textContent = '刷新倒计时 --:--'; return; }
    const remainMs = Math.max(0, state.nextRefreshAt - Date.now());
    const total = Math.ceil(remainMs / 1000);
    el.textContent = `刷新倒计时 ${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }

  function updateDataTag() {
    const tag = $('dataTag'), text = $('dataTagText');
    if (!tag || !text) return;
    text.textContent = state.usingCache ? '缓存数据' : '实时';
    tag.classList.toggle('is-cache', !!state.usingCache);
  }

  function setRefreshBusy(busy) {
    const btn = $('refreshButton');
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle('is-spinning', !!busy);
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
    updateCountdown();
  }

  function updateTheme() {
    if (!state.data) return;
    const isDay = isDayAt(state.data);
    const info = getWeatherInfo(state.data.current.weather_code);
    const wind = finite(state.data.current.wind_speed_10m) || 0;
    document.body.dataset.weather = info.kind;
    document.body.dataset.time = isDay ? 'day' : 'night';
    setText('clockPeriod', isDay ? '白昼' : '夜间');
    const key = `${info.kind}|${isDay ? 'day' : 'night'}`;
    if (key !== state.themeKey) {
      state.themeKey = key;
      const color = getComputedStyle(document.body).getPropertyValue('--theme-color').trim();
      if (color) $('themeColor').setAttribute('content', color);
    }
    if (skyFx) skyFx.set(info.kind, isDay, { wind, intensity: effectIntensity(state.data.current.weather_code) });
    updateSunPosition();
  }

  /* ---------- 此刻天气 ---------- */
  function renderCurrent() {
    const d = state.data, cur = d.current;
    const high = d.daily.temperature_2m_max[0], low = d.daily.temperature_2m_min[0];
    const info = getWeatherInfo(cur.weather_code);
    const isDay = isDayAt(d);
    $('currentIcon').innerHTML = weatherIcon(cur.weather_code, isDay);
    setText('currentTemp', fmtInt(cur.temperature_2m));
    setText('currentText', info.label);
    setText('currentFeels', `体感 ${fmtTemp(cur.apparent_temperature)}`);
    setText('currentHigh', fmtTemp(high));
    setText('currentLow', fmtTemp(low));
    setText('currentWindShort', `${windLabel(cur.wind_direction_10m)} ${fmtInt(cur.wind_speed_10m)}`);
    setText('currentPrecip', `${fmtOne(cur.precipitation)} mm`);
    setText('currentHumidity', `${fmtInt(cur.relative_humidity_2m)}%`);
    setText('currentCloud', `${fmtInt(cur.cloud_cover)}%`);
    updateDataTag();
  }

  /* ---------- 今日详情 ---------- */
  function renderMetrics() {
    const d = state.data, cur = d.current;
    const idx = findCurrentHourIndex(d);
    const visibility = finite(d.hourly.visibility ? d.hourly.visibility[idx] : null);
    const uv = finite(d.hourly.uv_index ? d.hourly.uv_index[idx] : null);
    const uvMax = finite(d.daily.uv_index_max ? d.daily.uv_index_max[0] : null);
    const visKm = visibility === null ? null : visibility / 1000;

    $('metricFeels').innerHTML = `${fmtInt(cur.apparent_temperature)}<small>°C</small>`;
    setText('metricFeelsNote', feelsNote(cur.apparent_temperature, cur.temperature_2m));
    $('metricHumidity').innerHTML = `${fmtInt(cur.relative_humidity_2m)}<small>%</small>`;
    setText('metricHumidityNote', humidityNote(cur.relative_humidity_2m));
    $('metricWind').innerHTML = `${fmtInt(cur.wind_speed_10m)}<small>km/h</small>`;
    const windLevel = beaufort(cur.wind_speed_10m);
    setText('metricWindNote', `${windLabel(cur.wind_direction_10m)} · ${windLevel === null ? '--' : windLevel} 级`);
    $('metricGust').innerHTML = `${fmtInt(cur.wind_gusts_10m)}<small>km/h</small>`;
    const gustLevel = beaufort(cur.wind_gusts_10m);
    setText('metricGustNote', `短时阵风${gustLevel === null ? '' : ` ${gustLevel} 级`}`);
    $('metricPrecip').innerHTML = `${fmtOne(cur.precipitation)}<small>mm</small>`;
    setText('metricPrecipNote', '近 15 分钟累计');
    $('metricPressure').innerHTML = `${fmtInt(cur.pressure_msl)}<small>hPa</small>`;
    setText('metricPressureNote', pressureNote(cur.pressure_msl));
    $('metricVisibility').innerHTML = `${fmtOne(visKm)}<small>km</small>`;
    setText('metricVisibilityNote', visibilityNote(visKm));
    $('metricUv').innerHTML = `${uv === null ? '--' : (uv >= 10 ? fmtInt(uv) : fmtOne(uv))}`;
    setText('metricUvNote', uvMax === null ? '今日最高 --' : `今日最高 ${fmtOne(uvMax)} · ${uvLevel(uvMax).label}`);

    const airCur = state.air && state.air.current ? state.air.current : null;
    const aqi = airCur ? finite(airCur.us_aqi) : null;
    const aqiMeta = aqiInfo(aqi);
    const pill = $('aqiPill');
    pill.textContent = aqiMeta.label;
    pill.dataset.level = aqiMeta.level;
    setText('aqiValue', aqi === null ? '--' : fmtInt(aqi));
    setText('aqiTag', aqi === null ? '空气质量 · 暂无数据' : `空气质量 · ${aqiMeta.label}`);
    const pm = airCur ? finite(airCur.pm2_5) : null;
    setText('aqiPm', `PM2.5 ${pm === null ? '--' : fmtInt(pm)} μg/m³`);
    const marker = $('aqiMarker');
    if (marker) marker.style.left = aqi === null ? '0%' : `${clamp((aqi / 300) * 100, 1.5, 98.5).toFixed(1)}%`;
  }

  function renderSun() {
    const d = state.data;
    const sr = timeToMinutes(d.daily.sunrise[0]), ss = timeToMinutes(d.daily.sunset[0]);
    setText('sunriseTime', clockTextFromIso(d.daily.sunrise[0]));
    setText('sunsetTime', clockTextFromIso(d.daily.sunset[0]));
    let daylight = finite(d.daily.daylight_duration ? d.daily.daylight_duration[0] : null);
    if (daylight === null && Number.isFinite(sr) && Number.isFinite(ss)) daylight = (ss - sr) * 60;
    setText('sunDaylight', `日照 ${fmtDaylight(daylight)}`);
    setText('solarNoon', `太阳正午 ${Number.isFinite(sr) && Number.isFinite(ss) ? fmtMinutes((sr + ss) / 2) : '--:--'}`);
    updateSunPosition();
  }

  function updateSunPosition() {
    const d = state.data;
    if (!d) return;
    const tz = getTimezone();
    const now = zonedParts(new Date(), tz);
    const nowMin = now.hour * 60 + now.minute;
    const sr = timeToMinutes(d.daily.sunrise[0]), ss = timeToMinutes(d.daily.sunset[0]);
    const valid = Number.isFinite(sr) && Number.isFinite(ss) && ss > sr;
    const inside = valid && nowMin >= sr && nowMin < ss;
    let ratio = 0;
    if (valid) ratio = inside ? (nowMin - sr) / (ss - sr) : (nowMin < sr ? 0 : 1);
    const theta = Math.PI * (1 - clamp(ratio, 0, 1));
    const x = 200 - 158 * Math.cos(theta);
    const y = 200.5 - 168.5 * Math.sin(theta);
    const dot = $('sunDot');
    if (dot) {
      dot.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      dot.setAttribute('opacity', inside ? '1' : '0.28');
    }
    let note = '';
    if (valid && inside) {
      note = `今天还有 ${durationWords(ss - nowMin)} 的日光，日落于 ${fmtMinutes(ss)}。`;
    } else if (valid && nowMin < sr) {
      note = `距离日出还有 ${durationWords(sr - nowMin)}，天就快亮了。`;
    } else if (valid) {
      const nextSr = timeToMinutes(d.daily.sunrise[1]);
      note = `太阳已经落山了，明天日出 ${fmtMinutes(nextSr)}。`;
    } else {
      note = '正在计算今天的日照时光…';
    }
    setText('sunNote', note);
  }

  function outfitAdviceFor(d) {
    const hi = finite(d.daily.temperature_2m_max[0]);
    const lo = finite(d.daily.temperature_2m_min[0]);
    const h = hi === null ? finite(d.current.temperature_2m) : hi;
    const l = lo === null ? h : lo;
    if (h === null || l === null) {
      return { level: '—', title: '正在搭配今天的衣着…', text: '稍等片刻，马上为你整理好。', chips: [], tip: '—', wet: false, avg: null };
    }
    const avg = (h + l) / 2, diff = h - l;
    const info = getWeatherInfo(d.current.weather_code);
    const pop = finite(d.daily.precipitation_probability_max ? d.daily.precipitation_probability_max[0] : null) || 0;
    const windMax = finite(d.daily.wind_speed_10m_max ? d.daily.wind_speed_10m_max[0] : null) || 0;
    const uvMax = finite(d.daily.uv_index_max ? d.daily.uv_index_max[0] : null) || 0;
    let base;
    if (avg >= 30) base = { level: '炎热', title: '清凉透气，认真防晒', text: '短袖、短裤或轻薄裙装，让身体自在呼吸。', chips: ['短袖', '短裤 / 裙装', '遮阳帽', '太阳镜'], tip: '尽量避开正午暴晒，随身带水，及时补充水分。' };
    else if (avg >= 26) base = { level: '偏热', title: '轻薄夏装，室内备件薄衫', text: '短袖配薄长裤，空调房里加一件薄开衫刚刚好。', chips: ['短袖', '薄长裤', '薄开衫', '太阳镜'], tip: '午后紫外线较强，出门记得做好防晒。' };
    else if (avg >= 21) base = { level: '舒适', title: '长袖单衣，早晚搭件薄外套', text: '长袖 T 恤或薄衬衫，配一条舒适的长裤。', chips: ['长袖 T 恤', '薄外套', '休闲长裤', '运动鞋'], tip: '温度宜人，轻薄叠穿方便随时增减。' };
    else if (avg >= 16) base = { level: '微凉', title: '针织衫加轻薄外套', text: '薄针织或卫衣打底，外搭风衣，早晚会更从容。', chips: ['针织衫', '风衣', '休闲长裤', '运动鞋'], tip: '早晚体感偏凉，出门别只穿一件单衣。' };
    else if (avg >= 11) base = { level: '偏冷', title: '毛衣叠穿大衣，保暖不臃肿', text: '毛衣配长裤，外搭呢大衣或厚夹克，护住肩颈。', chips: ['毛衣', '大衣', '保暖长裤', '围巾'], tip: '风起时体感会更冷，围巾可以派上用场。' };
    else if (avg >= 5) base = { level: '冷', title: '厚外套加保暖内搭', text: '棉服或薄羽绒服，内搭毛衣，下装选保暖长裤。', chips: ['棉服 / 薄羽绒', '毛衣', '保暖长裤', '围巾'], tip: '手部和耳朵容易受凉，怕冷的话带上手套。' };
    else base = { level: '寒冷', title: '羽绒服与保暖三件套', text: '厚羽绒服、保暖内衣和加绒长裤，把暖意留在身边。', chips: ['厚羽绒服', '保暖内衣', '加绒长裤', '帽子手套'], tip: '出门前喝杯热水，脖子和脚踝都要护好。' };

    const chips = base.chips.slice();
    const add = (c) => { if (!chips.includes(c)) chips.push(c); };
    const kind = info.kind;
    const rainy = ['rain', 'drizzle', 'thunder'].includes(kind);
    const snowy = kind === 'snow' || kind === 'sleet';
    const wet = rainy || snowy || pop >= 40 || (finite(d.current.precipitation) || 0) > 0;
    if (wet) { add('折叠伞'); add('防水鞋'); }
    if (snowy || l <= 0) { add('防滑靴'); add('手套'); }
    if (diff >= 10 && avg >= 3) add('叠穿薄外套');
    if (windMax >= 28) add('防风外套');

    let tip;
    if (wet && snowy) tip = '有雨雪天气，带好雨具，鞋子选防滑保暖的款式，慢慢走。';
    else if (wet) tip = pop >= 40 ? `降水概率约 ${fmtInt(pop)}%，记得带伞，鞋子选防滑防水的款式。` : '可能有降水，带好雨具，鞋子选防滑防水的款式。';
    else if (diff >= 10) tip = `昼夜温差约 ${Math.round(diff)}°C，建议洋葱式叠穿，早晚加一件外套。`;
    else if (uvMax >= 7) tip = '紫外线较强，出门记得涂防晒、戴帽子或墨镜。';
    else if (windMax >= 28) tip = '阵风较明显，外层选防风材质，骑行和户外活动注意安全。';
    else tip = base.tip;
    return { level: base.level, title: base.title, text: base.text, chips: chips.slice(0, 6), tip, wet, avg };
  }

  function renderOutfit() {
    const d = state.data;
    const advice = outfitAdviceFor(d);
    setText('outfitTag', advice.avg === null ? '—' : `${advice.level} · 均温 ${Math.round(advice.avg)}°`);
    setText('outfitTitle', advice.title);
    setText('outfitText', advice.text);
    setText('outfitTip', advice.tip);
    $('outfitIllustration').innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-${advice.wet ? 'umbrella' : 'shirt'}"/></svg>`;
    $('outfitChips').innerHTML = advice.chips.map((chip) => `<span class="outfit-chip">${escapeHtml(chip)}</span>`).join('');
    const hi = finite(d.daily.temperature_2m_max[0]), lo = finite(d.daily.temperature_2m_min[0]);
    const info = getWeatherInfo(d.current.weather_code);
    setText('todaySummary', hi !== null && lo !== null
      ? `今日 ${fmtInt(lo)}–${fmtInt(hi)}°C，以${info.label}为主；${advice.title}。`
      : '正在为你整理今天的天气重点。');
  }

  /* ---------- 明天：逐小时详情 ---------- */
  function collectHours(date) {
    const h = state.data.hourly;
    const idx = [];
    for (let i = 0; i < h.time.length; i++) if (String(h.time[i]).slice(0, 10) === date) idx.push(i);
    const pick = (arr, conv) => idx.map((i) => {
      const v = arr ? arr[i] : null;
      return conv ? conv(v) : (finite(v) === null ? 0 : Number(v));
    });
    return {
      idx,
      time: pick(h.time, (v) => v),
      temps: pick(h.temperature_2m),
      rh: pick(h.relative_humidity_2m),
      pop: pick(h.precipitation_probability),
      codes: pick(h.weather_code, (v) => (finite(v) === null ? 0 : Number(v))),
      winds: pick(h.wind_speed_10m),
      dirs: pick(h.wind_direction_10m),
      isDay: pick(h.is_day, (v) => Number(v) === 1)
    };
  }

  function smoothLine(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2;
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function renderTomorrowChart(h) {
    const el = $('tomorrowChart');
    const n = h.temps.length;
    if (n < 2) {
      el.innerHTML = '<div class="data-empty data-empty--chart">逐小时数据不足，无法绘制曲线。</div>';
      el.setAttribute('aria-label', '逐小时数据不足');
      return;
    }
    const W = 920, H = 248, left = 36, right = 20, top = 34, bottom = 30;
    const baseY = H - bottom;                       // 218：降水柱的基线
    const popMaxH = 42;
    const tempTop = top, tempBottom = baseY - popMaxH - 16; // 160：气温曲线区域
    const plotW = W - left - right;
    const step = plotW / (n - 1);
    const minT = Math.min(...h.temps), maxT = Math.max(...h.temps);
    const pad = Math.max(1, (maxT - minT) * 0.2);
    const yMin = minT - pad, yMax = maxT + pad;
    const xOf = (i) => left + step * i;
    const yOf = (v) => tempBottom - ((v - yMin) / (yMax - yMin)) * (tempBottom - tempTop);
    const points = h.temps.map((v, i) => ({ x: xOf(i), y: yOf(v), v }));
    const linePath = smoothLine(points);
    const areaPath = `${linePath} L${points[n - 1].x.toFixed(1)} ${baseY} L${points[0].x.toFixed(1)} ${baseY} Z`;
    const minIdx = h.temps.indexOf(minT), maxIdx = h.temps.indexOf(maxT);
    const slot = plotW / n, barW = Math.max(4, slot * 0.36);

    let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">` +
      `<defs><linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.26"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>`;

    // 温度水平参考线
    for (let g = 0; g < 4; g++) {
      const frac = g / 3, value = yMax - (yMax - yMin) * frac, y = tempTop + (tempBottom - tempTop) * frac;
      svg += `<line class="chart-grid-line" x1="${left}" y1="${y.toFixed(1)}" x2="${W - right}" y2="${y.toFixed(1)}"/>` +
        `<text class="chart-axis-label" x="${left - 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${Math.round(value)}°</text>`;
    }

    // 降水概率细柱
    for (let i = 0; i < n; i++) {
      const pop = clamp(h.pop[i], 0, 100);
      if (pop <= 0) continue;
      const bh = Math.max(1, (pop / 100) * popMaxH);
      const bx = left + slot * i + (slot - barW) / 2;
      svg += `<rect class="chart-rain-bar ${pop >= 30 ? 'is-notable' : ''}" x="${bx.toFixed(1)}" y="${(baseY - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.2"/>`;
    }

    svg += `<path class="chart-temp-area" d="${areaPath}"/><path class="chart-temp-line" d="${linePath}"/>`;

    // 数据点与温度标注
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const big = i % 3 === 0 || i === n - 1;
      if (big) {
        const extra = i === minIdx ? ' chart-point--min' : '';
        svg += `<circle class="chart-point${extra}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === minIdx || i === maxIdx ? 4.2 : 3.3}"/>`;
      } else {
        svg += `<circle class="chart-point" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.6" opacity=".7"/>`;
      }
    }
    for (let i = 0; i < n; i++) {
      const big = i % 3 === 0 || i === n - 1;
      if (!big) continue;
      const p = points[i];
      const anchor = i === 0 ? 'start' : i >= n - 3 ? 'end' : 'middle';
      const labelY = clamp(p.y - 12, 14, tempBottom - 8);
      svg += `<text class="chart-temp-label" x="${p.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${anchor}">${Math.round(p.v)}°</text>`;
    }

    // 时间轴
    const labelHours = new Set([0, 3, 6, 9, 12, 15, 18, 21, n - 1]);
    for (let i = 0; i < n; i++) {
      if (!labelHours.has(i)) continue;
      const anchor = i === 0 ? 'start' : i >= n - 3 ? 'end' : 'middle';
      const hourLabel = String(h.time[i]).slice(11, 16);
      svg += `<text class="chart-axis-label" x="${xOf(i).toFixed(1)}" y="${H - 8}" text-anchor="${anchor}">${hourLabel}</text>`;
    }
    svg += '</svg>';
    el.innerHTML = svg;
    const maxPop = Math.round(Math.max(...h.pop));
    el.setAttribute('aria-label', `明天 24 小时气温曲线：最低 ${Math.round(minT)} 度，最高 ${Math.round(maxT)} 度，最高降水概率 ${maxPop}%。`);
  }

  function renderTomorrowHours(date, hours) {
    const track = $('tomorrowHoursTrack');
    if (!hours.idx.length) {
      track.innerHTML = '<div class="data-empty">逐小时数据暂时无法获取。</div>';
      return;
    }
    track.innerHTML = hours.idx.map((_, i) => {
      const time = String(hours.time[i]).slice(11, 16);
      const info = getWeatherInfo(hours.codes[i]);
      const dir = windLabel(hours.dirs[i]);
      return `<article class="hour-card" aria-label="${escapeHtml(`${time}，${info.label}，${fmtInt(hours.temps[i])} 度，降水概率 ${fmtInt(hours.pop[i])}%`)}">` +
        `<div class="hour-card__time"><span>${time}</span>${i === 0 ? '<small>明天</small>' : ''}</div>` +
        weatherIcon(hours.codes[i], hours.isDay[i], 'hour-card__icon') +
        `<strong class="hour-card__temp">${fmtTemp(hours.temps[i])}</strong>` +
        `<span class="hour-card__weather">${escapeHtml(info.label)}</span>` +
        `<div class="hour-card__detail"><span>降水</span><b>${fmtInt(hours.pop[i])}%</b></div>` +
        `<div class="hour-card__detail"><span>湿度</span><b>${fmtInt(hours.rh[i])}%</b></div>` +
        `<div class="hour-card__detail"><span>${escapeHtml(dir)}</span><b>${fmtInt(hours.winds[i])} km/h</b></div>` +
        `</article>`;
    }).join('');
    const viewport = $('tomorrowHours');
    if (viewport) viewport.scrollLeft = 0;
    const chartScroll = $('tomorrowChartScroll');
    if (chartScroll) chartScroll.scrollLeft = 0;
  }

  function tomorrowStory(d, info, lo, hi, diff, pop, windMax) {
    const parts = [`明天${info.label}，气温 ${fmtInt(lo)}–${fmtInt(hi)}°C，昼夜温差约 ${Math.round(diff)}°C。`];
    if (pop >= 50) parts.push(`降水概率 ${fmtInt(pop)}%，出门记得带伞。`);
    else if (pop >= 20) parts.push(`有 ${fmtInt(pop)}% 的降水可能，不妨备一把折叠伞。`);
    else parts.push('降水可能性不大，可以轻装出门。');
    if (windMax >= 35) parts.push(`阵风可达 ${fmtInt(windMax)} km/h，骑行和户外活动注意防风。`);
    else if (windMax >= 24) parts.push(`风有些明显，最大约 ${fmtInt(windMax)} km/h。`);
    return parts.join('');
  }

  function renderTomorrow() {
    const d = state.data, i = 1;
    if (!d.daily.time[i]) return;
    const date = d.daily.time[i];
    const code = d.daily.weather_code[i];
    const info = getWeatherInfo(code);
    const hi = finite(d.daily.temperature_2m_max[i]) ?? 0;
    const lo = finite(d.daily.temperature_2m_min[i]) ?? 0;
    const diff = hi - lo;
    const fMax = finite(d.daily.apparent_temperature_max ? d.daily.apparent_temperature_max[i] : null);
    const fMin = finite(d.daily.apparent_temperature_min ? d.daily.apparent_temperature_min[i] : null);
    const popRaw = finite(d.daily.precipitation_probability_max ? d.daily.precipitation_probability_max[i] : null);
    const pop = popRaw === null ? 0 : popRaw;
    const precipSum = finite(d.daily.precipitation_sum ? d.daily.precipitation_sum[i] : null);
    const windMaxRaw = finite(d.daily.wind_speed_10m_max ? d.daily.wind_speed_10m_max[i] : null);
    const windMax = windMaxRaw === null ? 0 : windMaxRaw;
    const windDir = d.daily.wind_direction_10m_dominant ? d.daily.wind_direction_10m_dominant[i] : null;
    const uvMax = finite(d.daily.uv_index_max ? d.daily.uv_index_max[i] : null);
    const sr = d.daily.sunrise[i], ss = d.daily.sunset[i];

    setText('tomorrowDate', `明天 · ${monthDay(date)} · ${weekdayFromDateKey(date)}`);
    $('tomorrowIcon').innerHTML = weatherIcon(code, true);
    setText('tomorrowHigh', fmtTemp(hi));
    setText('tomorrowLow', fmtTemp(lo));
    setText('tomorrowText', info.label);
    setText('tomorrowSentence', tomorrowStory(d, info, lo, hi, diff, pop, windMax));
    setText('tomorrowFeels', `${fmtTemp(fMax)} / ${fmtTemp(fMin)}`);
    setText('tomorrowPop', popRaw === null ? '--%' : `${fmtInt(popRaw)}%`);
    setText('tomorrowPrecipSum', `累计 ${fmtOne(precipSum)} mm`);
    setText('tomorrowWind', `${fmtInt(windMaxRaw)} km/h`);
    const wLevel = beaufort(windMaxRaw);
    setText('tomorrowWindNote', `${windLabel(windDir)}${wLevel === null ? '' : ` · ${wLevel} 级`}`);
    const uv = uvLevel(uvMax);
    setText('tomorrowUv', uvMax === null ? '--' : (uvMax >= 10 ? fmtInt(uvMax) : fmtOne(uvMax)));
    setText('tomorrowUvNote', `${uv.label} · ${uv.advice}`);
    setText('tomorrowSunrise', clockTextFromIso(sr));
    setText('tomorrowSunset', clockTextFromIso(ss));
    setText('tomorrowSunriseBig', clockTextFromIso(sr));
    setText('tomorrowSunsetBig', clockTextFromIso(ss));
    setText('tomorrowSwing', `${Math.round(diff)}°C`);
    setText('tomorrowSwingNote', diff >= 12 ? '早晚温差大，带件外套' : diff >= 7 ? '适时增减衣物' : '温差不大，穿搭从容');

    let daylight = finite(d.daily.daylight_duration ? d.daily.daylight_duration[i] : null);
    if (daylight === null) daylight = (timeToMinutes(ss) - timeToMinutes(sr)) * 60;
    setText('tomorrowDaylight', `白昼 ${fmtDaylight(daylight)}`);
    const daylightBar = $('tomorrowDaylightBar');
    if (daylightBar && Number.isFinite(daylight)) daylightBar.style.width = `${clamp(daylight / 86400 * 100, 5, 100).toFixed(1)}%`;
    setText('tomorrowLead', `明天${info.label}，${fmtInt(lo)}–${fmtInt(hi)}°C，${diff >= 10 ? '早晚温差较大，记得带件外套。' : '温度起伏不大，安排好出行即可。'}`);

    const hours = collectHours(date);
    renderTomorrowChart(hours);
    renderTomorrowHours(date, hours);
  }

  /* ---------- 七日与十五日 ---------- */
  function renderWeek() {
    const d = state.data;
    const count = Math.min(7, d.daily.time.length - 1);
    if (count <= 0) return;
    const days = [];
    for (let i = 1; i <= count; i++) {
      days.push({
        date: d.daily.time[i], code: d.daily.weather_code[i],
        high: finite(d.daily.temperature_2m_max[i]) ?? 0, low: finite(d.daily.temperature_2m_min[i]) ?? 0
      });
    }
    const weekMin = Math.min(...days.map((x) => x.low)), weekMax = Math.max(...days.map((x) => x.high));
    const span = Math.max(1, weekMax - weekMin);
    const range = (low, high) => {
      let start = ((low - weekMin) / span) * 100, end = ((high - weekMin) / span) * 100;
      if (end - start < 9) { end = Math.min(100, start + 9); start = Math.max(0, end - 9); }
      return `--range-start:${start.toFixed(1)}%;--range-end:${end.toFixed(1)}%`;
    };
    $('weekGrid').innerHTML = days.map((day, index) => {
      const info = getWeatherInfo(day.code);
      const isTomorrow = index === 0;
      return `<article class="card week-card${isTomorrow ? ' is-tomorrow' : ''}" aria-label="${escapeHtml(`${monthDay(day.date)} ${weekdayFromDateKey(day.date)}，${info.label}，最高 ${fmtInt(day.high)} 度，最低 ${fmtInt(day.low)} 度`)}">` +
        `<div class="week-card__head"><span>${weekdayFromDateKey(day.date)}</span>${isTomorrow ? '<span class="week-card__today">明天</span>' : ''}</div>` +
        `<span class="week-card__date">${shortMonthDay(day.date)}</span>` +
        weatherIcon(day.code, true, 'week-card__icon') +
        `<span class="week-card__weather">${escapeHtml(info.label)}</span>` +
        `<div class="week-card__temps"><strong>${fmtInt(day.high)}°</strong><span>${fmtInt(day.low)}°</span></div>` +
        `<div class="week-card__range" style="${range(day.low, day.high)}"><i></i></div>` +
        `</article>`;
    }).join('');
  }

  function renderLong() {
    const d = state.data;
    const count = Math.min(15, d.daily.time.length - 1);
    if (count <= 0) return;
    const rows = [];
    for (let i = 1; i <= count; i++) {
      rows.push({
        date: d.daily.time[i], code: d.daily.weather_code[i],
        high: finite(d.daily.temperature_2m_max[i]) ?? 0, low: finite(d.daily.temperature_2m_min[i]) ?? 0
      });
    }
    $('longGrid').innerHTML = rows.map((day, index) => {
      const info = getWeatherInfo(day.code);
      const isTomorrow = index === 0;
      return `<div class="long-day${isTomorrow ? ' is-tomorrow' : ''}" role="listitem" aria-label="${escapeHtml(`${monthDay(day.date)} ${weekdayFromDateKey(day.date)}，${info.label}，最高 ${fmtInt(day.high)} 度，最低 ${fmtInt(day.low)} 度`)}">` +
        `<span class="long-day__date"><strong>${shortMonthDay(day.date)}</strong><small>${weekdayFromDateKey(day.date)}</small></span>` +
        weatherIcon(day.code, true, 'long-day__icon') +
        `<span class="long-day__weather">${escapeHtml(info.label)}</span>` +
        `<span class="long-day__temps"><strong>${fmtInt(day.high)}°</strong><span>${fmtInt(day.low)}°</span></span>` +
        `</div>`;
    }).join('');
  }

  /* ---------- 加载 / 错误状态 ---------- */
  function skeletonWeek() {
    return Array.from({ length: 7 }, () => '<div class="card week-card skeleton" aria-hidden="true"><span class="sk sk--line sk--w40"></span><span class="sk sk--circle"></span><span class="sk sk--line sk--w70"></span><span class="sk sk--line sk--w55"></span></div>').join('');
  }
  function skeletonLong() {
    return Array.from({ length: 9 }, () => '<div class="long-day skeleton" aria-hidden="true"><span class="sk sk--line sk--w80"></span><span class="sk sk--round-sm"></span><span class="sk sk--line sk--w70"></span><span class="sk sk--line sk--w80"></span></div>').join('');
  }
  function skeletonHours() {
    return Array.from({ length: 6 }, () => '<div class="hour-card skeleton" aria-hidden="true"><span class="sk sk--line sk--w55"></span><span class="sk sk--round-sm"></span><span class="sk sk--line sk--w50"></span><span class="sk sk--line sk--w80"></span><span class="sk sk--line sk--w70"></span></div>').join('');
  }

  function resetWeatherView() {
    document.body.dataset.state = 'loading';
    document.body.classList.add('is-loading');
    setText('currentTemp', '--'); setText('currentText', '正在读取天空…'); setText('currentFeels', '体感 --°');
    setText('currentHigh', '--°'); setText('currentLow', '--°'); setText('currentWindShort', '--');
    setText('currentPrecip', '-- mm'); setText('currentHumidity', '--%'); setText('currentCloud', '--%');
    $('currentIcon').innerHTML = weatherIcon(2, true);
    $('dataTag').classList.remove('is-cache'); setText('dataTagText', '更新中');
    setText('todaySummary', '正在为你整理今天的天气重点。');
    const metricUnit = { metricFeels: '°C', metricHumidity: '%', metricWind: 'km/h', metricGust: 'km/h', metricPrecip: 'mm', metricPressure: 'hPa', metricVisibility: 'km' };
    for (const id of ['metricFeels', 'metricHumidity', 'metricWind', 'metricGust', 'metricPrecip', 'metricPressure', 'metricVisibility']) {
      $(id).innerHTML = `--<small>${metricUnit[id]}</small>`;
    }
    setText('metricUv', '--');
    for (const id of ['metricFeelsNote', 'metricHumidityNote', 'metricWindNote', 'metricGustNote', 'metricPrecipNote', 'metricPressureNote', 'metricVisibilityNote', 'metricUvNote']) setText(id, '加载中');
    setText('aqiValue', '--'); setText('aqiTag', '空气质量 · 读取中'); setText('aqiPill', '读取中'); $('aqiPill').dataset.level = 'unknown'; setText('aqiPm', 'PM2.5 -- μg/m³'); $('aqiMarker').style.left = '0%';
    setText('sunriseTime', '--:--'); setText('sunsetTime', '--:--'); setText('sunDaylight', '日照 --'); setText('solarNoon', '太阳正午 --:--'); setText('sunNote', '正在计算今天的日照时光…');
    const dot = $('sunDot'); if (dot) { dot.setAttribute('transform', 'translate(200 142)'); dot.setAttribute('opacity', '0.28'); }
    setText('outfitTag', '—'); setText('outfitTitle', '正在搭配今天的衣着…'); setText('outfitText', '稍等片刻，马上为你整理好。'); setText('outfitTip', '—'); $('outfitChips').innerHTML = ''; $('outfitIllustration').innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-shirt"/></svg>';
    setText('tomorrowLead', '从清晨到深夜，把明天的天气读透。'); setText('tomorrowDate', '明天 · --月--日'); setText('tomorrowHigh', '--°'); setText('tomorrowLow', '--°'); setText('tomorrowText', '正在读取明天的天气…'); setText('tomorrowSentence', '稍等片刻，逐小时的细节正在赶来。');
    setText('tomorrowFeels', '--° / --°'); setText('tomorrowPop', '--%'); setText('tomorrowPrecipSum', '累计 -- mm'); setText('tomorrowWind', '--'); setText('tomorrowWindNote', '--'); setText('tomorrowUv', '--'); setText('tomorrowUvNote', '--'); setText('tomorrowSunrise', '--:--'); setText('tomorrowSunset', '--:--'); setText('tomorrowSunriseBig', '--:--'); setText('tomorrowSunsetBig', '--:--'); setText('tomorrowSwing', '--°C'); setText('tomorrowSwingNote', '留意早晚凉意'); setText('tomorrowDaylight', '白昼 -- 小时');
    $('tomorrowIcon').innerHTML = weatherIcon(2, true);
    $('tomorrowChart').innerHTML = '<div class="data-empty data-empty--chart"><span class="sk sk--line sk--chart"></span><span>正在整理逐小时曲线…</span></div>';
    $('tomorrowChart').setAttribute('aria-label', '正在加载明天 24 小时气温曲线');
    $('tomorrowHoursTrack').innerHTML = skeletonHours();
    $('weekGrid').innerHTML = skeletonWeek();
    $('longGrid').innerHTML = skeletonLong();
    updateCountdown();
  }

  function renderUnavailable() {
    document.body.dataset.state = 'error';
    document.body.classList.remove('is-loading');
    setText('currentTemp', '--'); setText('currentText', '天气暂时走丢了'); setText('currentFeels', '请稍后再试');
    setText('currentHigh', '--°'); setText('currentLow', '--°'); setText('currentWindShort', '--'); setText('currentPrecip', '-- mm'); setText('currentHumidity', '--%'); setText('currentCloud', '--%');
    setText('todaySummary', '天气服务暂时没有回应，页面会在两分钟后自动重试。');
    setText('dataTagText', '暂不可用'); $('dataTag').classList.remove('is-cache');
    setText('outfitTitle', '暂时无法生成穿衣建议'); setText('outfitText', '等天气数据回来后，会第一时间重新计算。'); setText('outfitTip', '也可以点击右上角的刷新按钮重试。'); $('outfitChips').innerHTML = ''; setText('outfitTag', '—');
    setText('tomorrowText', '暂时无法获取明天的天气'); setText('tomorrowSentence', '网络恢复后，数据会自动回来。'); setText('tomorrowHigh', '--°'); setText('tomorrowLow', '--°');
    $('tomorrowChart').innerHTML = '<div class="data-empty data-empty--chart">24 小时曲线暂时无法获取，稍后再试。</div>';
    $('tomorrowHoursTrack').innerHTML = '<div class="data-empty">逐小时数据暂时无法获取。</div>';
    $('weekGrid').innerHTML = '<div class="card data-empty">未来七天数据暂时无法获取</div>';
    $('longGrid').innerHTML = '<div class="data-empty">十五日数据暂时无法获取</div>';
    setText('updatedText', '天气数据暂时未更新');
  }

  function showErrorBanner(message) {
    const banner = $('errorBanner');
    if (!banner) return;
    setText('errorText', message || '请检查网络连接后再试一次。');
    banner.hidden = false;
  }
  function hideErrorBanner() { const banner = $('errorBanner'); if (banner) banner.hidden = true; }

  function showToast(message, duration = 2800) {
    const el = $('toast');
    if (!el) return;
    window.clearTimeout(state.toastTimer);
    el.textContent = message;
    el.classList.add('is-visible');
    state.toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), duration);
  }

  /* ---------- 天气数据请求 ---------- */
  function forecastUrl(city) {
    const params = new URLSearchParams({
      latitude: String(city.latitude), longitude: String(city.longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant',
      timezone: 'auto', forecast_days: '16', wind_speed_unit: 'kmh'
    });
    return `${FORECAST_URL}?${params.toString()}`;
  }
  function airUrl(city) {
    const params = new URLSearchParams({
      latitude: String(city.latitude), longitude: String(city.longitude),
      current: 'us_aqi,pm10,pm2_5', timezone: 'auto'
    });
    return `${AIR_URL}?${params.toString()}`;
  }
  async function fetchJSON(url, timeoutMs = 13000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`天气服务返回 HTTP ${res.status}`);
      return await res.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  function makeCacheKey(city) { return CACHE_PREFIX + String(city.id); }
  function readWeatherCache(city) {
    try {
      const raw = storageGet(makeCacheKey(city));
      if (!raw) return null;
      const cached = JSON.parse(raw);
      if (!cached || !cached.data || !cached.data.current || !cached.data.daily) return null;
      if (Date.now() - Number(cached.savedAt || 0) > CACHE_MAX_AGE) return null;
      return cached;
    } catch (err) { return null; }
  }
  function saveWeatherCache() {
    if (!state.data) return;
    const payload = { city: state.city, data: state.data, air: state.air, savedAt: state.fetchedAt };
    storageSet(makeCacheKey(state.city), JSON.stringify(payload));
    storageSet(CITY_KEY, JSON.stringify(state.city));
  }
  function formatLocalNow() {
    const p = zonedParts(new Date(), getTimezone());
    return `${pad2(p.hour)}:${pad2(p.minute)}`;
  }
  function formatTimeInZone(timestamp, timeZone) {
    const p = zonedParts(new Date(timestamp), timeZone || getTimezone());
    return `${pad2(p.hour)}:${pad2(p.minute)}`;
  }

  function applyWeatherState() {
    if (!state.data) return;
    document.body.dataset.state = 'ready';
    document.body.classList.remove('is-loading');
    renderCityLabels();
    renderCurrent();
    renderMetrics();
    renderSun();
    renderOutfit();
    renderTomorrow();
    renderWeek();
    renderLong();
    hideErrorBanner();
    tickClock(true);
    updateCountdown();
  }

  async function loadWeather(rawCity, opts = {}) {
    const city = normalizeCity(rawCity);
    if (!isValidCity(city)) { showToast('城市信息不完整，请重新选择'); return; }
    const rid = ++state.requestId;
    state.inFlight = true;
    setRefreshBusy(true);
    hideErrorBanner();
    try {
      const [weatherResult, airResult] = await Promise.allSettled([
        fetchJSON(forecastUrl(city), 14000),
        fetchJSON(airUrl(city), 10000)
      ]);
      if (rid !== state.requestId) return;
      if (weatherResult.status !== 'fulfilled') throw (weatherResult.reason || new Error('天气数据获取失败'));
      const data = weatherResult.value;
      if (!data || !data.current || !data.daily || !Array.isArray(data.daily.time)) throw new Error('天气数据格式不完整');
      const air = airResult.status === 'fulfilled' ? airResult.value : null;
      city.timezone = data.timezone || city.timezone || 'Asia/Shanghai';
      state.city = city; state.data = data; state.air = air;
      state.fetchedAt = Date.now(); state.usingCache = false; state.inFlight = false;
      state.nextRefreshAt = Date.now() + REFRESH_MS;
      saveWeatherCache();
      setText('updatedText', `更新于 ${formatLocalNow()} · 每 15 分钟自动更新`);
      applyWeatherState();
      if (opts.reason === 'manual') showToast(`天气已更新 · ${formatLocalNow()}`);
      else if (opts.reason === 'city') showToast(`已切换到 ${regionLabel(city)}`);
    } catch (err) {
      if (rid !== state.requestId) return;
      console.warn('[朝暮天气] 天气加载失败：', err);
      state.inFlight = false;
      if (state.data) {
        state.usingCache = true; state.nextRefreshAt = Date.now() + RETRY_MS;
        setText('updatedText', `上次更新 ${formatTimeInZone(state.fetchedAt, getTimezone())} · 网络波动，显示缓存`);
        updateDataTag();
        showToast('网络有些波动，先为你保留上一次的天气');
      } else {
        state.nextRefreshAt = Date.now() + RETRY_MS;
        renderUnavailable();
        showErrorBanner(err && err.name === 'AbortError' ? '连接天气服务超时，请稍后再试。' : '请检查网络连接后再试一次。');
      }
    } finally {
      if (rid === state.requestId) {
        state.inFlight = false;
        setRefreshBusy(false);
        document.body.classList.remove('is-loading');
        updateCountdown();
      }
    }
  }

  async function switchCity(rawCity, opts = {}) {
    const city = normalizeCity(rawCity);
    if (!isValidCity(city)) { showToast('城市信息不完整，请重新选择'); return; }
    state.city = city; state.themeKey = '';
    renderCityLabels();
    const cached = readWeatherCache(city);
    if (cached) {
      state.data = cached.data; state.air = cached.air || null; state.fetchedAt = Number(cached.savedAt) || Date.now();
      state.usingCache = true;
      setText('updatedText', `更新于 ${formatTimeInZone(state.fetchedAt, getTimezone())} · 正在获取最新天气`);
      applyWeatherState();
    } else {
      state.data = null; state.air = null; state.fetchedAt = 0; state.usingCache = false; state.currentMinuteKey = ''; state.currentDayKey = '';
      document.body.dataset.weather = 'partly'; document.body.dataset.time = 'day'; setText('clockPeriod', '当地');
      if (skyFx) skyFx.set('partly', true, { wind: 0, intensity: 0.6 });
      resetWeatherView();
      tickClock(true);
    }
    await loadWeather(city, { reason: opts.reason || 'city' });
  }

  function refreshWeather(reason = 'manual') {
    if (reason === 'manual') void loadQuoteData({ randomize: true });
    if (state.inFlight) {
      if (reason === 'manual') showToast('正在更新中，请稍候');
      return Promise.resolve();
    }
    return loadWeather(state.city, { reason });
  }

  /* ---------- 城市搜索、定位与弹层 ---------- */
  function populateQuickCities() {
    const currentLat = state.city.latitude, currentLon = state.city.longitude;
    $('cityQuick').innerHTML = QUICK_CITIES.map((city) => {
      const current = (city.id === state.city.id) || (Math.abs(city.latitude - currentLat) < 0.12 && Math.abs(city.longitude - currentLon) < 0.12);
      const shortName = shortCityName(city.name);
      let sub = shortAdmin(city.admin1) || city.country || '';
      if (current) sub = '当前';
      else if (sub === shortName) sub = ['北京', '上海', '天津', '重庆'].includes(shortName) ? '直辖市' : (city.country || '');
      return `<button class="quick-city${current ? ' is-current' : ''}" type="button" data-city-id="${escapeHtml(city.id)}"><span>${escapeHtml(shortName)}</span><small>${escapeHtml(sub)}</small></button>`;
    }).join('');
  }

  function openCityDialog() {
    const dialog = $('cityDialog');
    if (!dialog) return;
    populateQuickCities();
    $('citySearchInput').value = '';
    $('cityResults').innerHTML = '';
    $('searchResultsWrap').hidden = true;
    $('cityQuickWrap').hidden = false;
    $('geoButton').disabled = false;
    setText('searchStatus', '输入城市名开始搜索，支持中文与英文。');
    window.clearTimeout(state.searchTimer);
    if (state.searchAbort) { try { state.searchAbort.abort(); } catch (err) {} state.searchAbort = null; }
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute('open', '');
    document.body.classList.add('city-open');
    window.setTimeout(() => { try { $('citySearchInput').focus(); } catch (err) {} }, 60);
  }

  function closeCityDialog() {
    const dialog = $('cityDialog');
    if (!dialog) return;
    window.clearTimeout(state.searchTimer);
    if (state.searchAbort) { try { state.searchAbort.abort(); } catch (err) {} state.searchAbort = null; }
    document.body.classList.remove('city-open');
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  function mapPlace(result) {
    return normalizeCity({
      id: result.id != null ? `geo-${result.id}` : undefined,
      name: result.name, admin1: result.admin1 || '', country: result.country || '',
      country_code: result.country_code || '', latitude: result.latitude, longitude: result.longitude,
      timezone: result.timezone || ''
    });
  }

  function renderSearchResults(results) {
    state.searchResults = results;
    $('searchResultsWrap').hidden = false;
    $('cityQuickWrap').hidden = true;
    if (!results.length) {
      $('cityResults').innerHTML = '<li><div class="city-result city-result--message">没有找到匹配的城市，换个关键词再试试。</div></li>';
      return;
    }
    $('cityResults').innerHTML = results.map((city, index) => {
      const subParts = [];
      const admin = shortAdmin(city.admin1), name = shortCityName(city.name);
      if (admin && admin !== name) subParts.push(city.admin1);
      if (city.country) subParts.push(city.country);
      return `<li><button class="city-result" type="button" data-result-index="${index}">` +
        `<span class="city-result__main"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(subParts.join(' · '))}</span></span>` +
        `<span class="city-result__side">选择 <svg class="icon icon--small" aria-hidden="true"><use href="#i-chevron"/></svg></span>` +
        `</button></li>`;
    }).join('');
  }

  async function searchCitiesNow() {
    const input = $('citySearchInput');
    const query = input.value.trim();
    window.clearTimeout(state.searchTimer);
    if (state.searchAbort) { try { state.searchAbort.abort(); } catch (err) {} state.searchAbort = null; }
    if (!query) { resetCitySearch(); return; }
    const controller = new AbortController();
    state.searchAbort = controller;
    setText('searchStatus', '正在寻找这座城市…');
    try {
      const params = new URLSearchParams({ name: query, count: '8', language: 'zh', format: 'json' });
      const res = await fetch(`${GEO_URL}?${params.toString()}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (controller.signal.aborted) return;
      const seen = new Set();
      const results = [];
      for (const item of (data.results || [])) {
        const city = mapPlace(item);
        if (!isValidCity(city) || seen.has(city.id)) continue;
        seen.add(city.id); results.push(city);
      }
      renderSearchResults(results);
      setText('searchStatus', results.length ? `找到 ${results.length} 个地点，点选即可切换。` : '没有找到匹配的城市，换个关键词试试。');
    } catch (err) {
      if (controller.signal.aborted) return;
      $('searchResultsWrap').hidden = true;
      $('cityQuickWrap').hidden = false;
      setText('searchStatus', '搜索服务暂时没有回应，可以直接选择下方热门城市。');
    } finally {
      if (state.searchAbort === controller) state.searchAbort = null;
    }
  }

  function resetCitySearch() {
    window.clearTimeout(state.searchTimer);
    if (state.searchAbort) { try { state.searchAbort.abort(); } catch (err) {} state.searchAbort = null; }
    $('searchResultsWrap').hidden = true;
    $('cityQuickWrap').hidden = false;
    $('cityResults').innerHTML = '';
    setText('searchStatus', '输入城市名开始搜索，支持中文与英文。');
  }

  function scheduleCitySearch() {
    window.clearTimeout(state.searchTimer);
    const query = $('citySearchInput').value.trim();
    if (!query) { resetCitySearch(); return; }
    setText('searchStatus', '正在输入…');
    state.searchTimer = window.setTimeout(searchCitiesNow, 340);
  }

  function chooseCity(city, reason = 'city') {
    closeCityDialog();
    switchCity(city, { reason });
  }

  function locateUser() {
    const geoBtn = $('geoButton');
    if (!('geolocation' in navigator)) { setText('searchStatus', '当前浏览器不支持定位，请直接搜索城市。'); return; }
    geoBtn.disabled = true;
    setText('searchStatus', '正在获取你的位置…');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const coords = pos.coords;
      const lat = Number(coords.latitude), lon = Number(coords.longitude);
      const city = normalizeCity({ id: `geo-${lat.toFixed(3)},${lon.toFixed(3)}`, name: '我的位置', admin1: '', country: '', country_code: '', latitude: lat, longitude: lon, timezone: '' });
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 6500);
      try {
        const params = new URLSearchParams({ latitude: String(lat), longitude: String(lon), localityLanguage: 'zh' });
        const res = await fetch(`${REVERSE_URL}?${params.toString()}`, { headers: { Accept: 'application/json' }, signal: controller.signal });
        if (res.ok) {
          const rev = await res.json();
          const placeName = rev.city || rev.locality || rev.principalSubdivision || '';
          if (placeName) city.name = placeName;
          if (rev.principalSubdivision) city.admin1 = rev.principalSubdivision;
          if (rev.countryName) city.country = rev.countryName;
          if (rev.countryCode) city.country_code = rev.countryCode;
          if (rev.timeZone && rev.timeZone.ianaTimeId) city.timezone = rev.timeZone.ianaTimeId;
        }
      } catch (err) { /* 反向地理编码失败时仍然使用坐标查询天气 */ }
      finally { window.clearTimeout(timer); }
      geoBtn.disabled = false;
      chooseCity(city, 'city');
    }, (err) => {
      geoBtn.disabled = false;
      const code = err && err.code;
      setText('searchStatus', code === 1 ? '没有获得定位权限，可以直接搜索或点选热门城市。' : code === 2 ? '暂时无法取得位置，请稍后再试，或直接搜索城市。' : '定位超时了，请再试一次，或直接搜索城市。');
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  /* ---------- 事件绑定与启动 ---------- */
  function createStarsDom() {
    const wrap = $('skyStars');
    if (!wrap) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 46; i++) {
      const star = document.createElement('i');
      star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      star.style.top = `${(Math.random() * 64).toFixed(2)}%`;
      star.style.setProperty('--size', `${(0.8 + Math.random() * 1.8).toFixed(1)}px`);
      star.style.setProperty('--o', (0.28 + Math.random() * 0.62).toFixed(2));
      star.style.setProperty('--d', `${(2.4 + Math.random() * 4.2).toFixed(1)}s`);
      star.style.setProperty('--delay', `${(-Math.random() * 5).toFixed(1)}s`);
      frag.appendChild(star);
    }
    wrap.appendChild(frag);
  }

  function bindEvents() {
    $('cityButton').addEventListener('click', openCityDialog);
    $('cityClose').addEventListener('click', closeCityDialog);
    const dialog = $('cityDialog');
    dialog.addEventListener('close', () => document.body.classList.remove('city-open'));
    dialog.addEventListener('cancel', () => document.body.classList.remove('city-open'));
    dialog.addEventListener('click', (event) => { if (event.target === dialog) closeCityDialog(); });
    $('citySearchForm').addEventListener('submit', (event) => { event.preventDefault(); searchCitiesNow(); });
    $('citySearchInput').addEventListener('input', scheduleCitySearch);
    $('citySearchInput').addEventListener('search', () => { if (!$('citySearchInput').value.trim()) resetCitySearch(); });
    $('geoButton').addEventListener('click', locateUser);
    $('cityQuick').addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-city-id]');
      if (!btn) return;
      const city = QUICK_CITIES.find((item) => item.id === btn.dataset.cityId);
      if (city) chooseCity(city, 'city');
    });
    $('cityResults').addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-result-index]');
      if (!btn) return;
      const city = state.searchResults[Number(btn.dataset.resultIndex)];
      if (city) chooseCity(city, 'city');
    });
    $('refreshButton').addEventListener('click', () => refreshWeather('manual'));
    $('errorRetry').addEventListener('click', () => {
      if (state.data) refreshWeather('manual');
      else switchCity(state.city, { reason: 'auto' });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.nextRefreshAt && Date.now() >= state.nextRefreshAt && !state.inFlight) {
        loadWeather(state.city, { reason: 'auto' });
        loadQuoteData({ randomize: false });
      }
    });
    window.addEventListener('online', () => {
      if (!state.data || state.usingCache) {
        refreshWeather('auto');
        loadQuoteData({ randomize: false });
      }
    });
  }

  function init() {
    installWeatherDefs();
    createStarsDom();
    skyFx = new SkyFX($('fxCanvas'));
    bindEvents();
    tickClock(true);
    updateCountdown();
    resetWeatherView();
    void loadQuoteData({ randomize: true });
    const saved = loadSavedCity();
    switchCity(saved || DEFAULT_CITY, { reason: 'initial' });
    window.setInterval(() => {
      tickClock();
      updateCountdown();
      if (!state.inFlight && state.nextRefreshAt && Date.now() >= state.nextRefreshAt) {
        loadWeather(state.city, { reason: 'auto' });
        loadQuoteData({ randomize: false });
      }
    }, 1000);
    // 供调试与自动化测试使用的小接口
    window.zhaomuWeather = {
      getState: () => state,
      refresh: () => refreshWeather('manual'),
      refreshQuote: () => loadQuoteData({ randomize: true }),
      holidayFor: (dateKey) => window.ZhaomuHolidays ? window.ZhaomuHolidays.getHolidayInfo(dateKey) : null,
      selectCity: (city, reason) => switchCity(city, { reason: reason || 'city' })
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
