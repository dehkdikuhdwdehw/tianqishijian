/*!
 * 朝暮天气 · 节日日历
 * 按公历日期 + 中国农历 + 清明 / 冬至两个节气计算“今日节日”与下一个节日。
 * 无第三方依赖；既可在浏览器中通过 window.ZhaomuHolidays 使用，也可在 Node 中 require。
 */
(function (root, factory) {
  const festivalTable = root && root.ZHAOMU_LUNAR_FESTIVALS ? root.ZHAOMU_LUNAR_FESTIVALS : null;
  const lunarYearTable = root && root.ZHAOMU_LUNAR_YEARS ? root.ZHAOMU_LUNAR_YEARS : null;
  const api = factory(festivalTable, lunarYearTable);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ZhaomuHolidays = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (lunarFestivalTable, lunarYearTable) {
  'use strict';

  const LUNAR_MONTHS = {
    '正月': 1, '一月': 1, '二月': 2, '三月': 3, '四月': 4, '五月': 5, '六月': 6,
    '七月': 7, '八月': 8, '九月': 9, '十月': 10, '十一月': 11, '冬月': 11,
    '十二月': 12, '腊月': 12
  };
  const LUNAR_DAYS = {
    '初一': 1, '初二': 2, '初三': 3, '初四': 4, '初五': 5,
    '初六': 6, '初七': 7, '初八': 8, '初九': 9, '初十': 10,
    '十一': 11, '十二': 12, '十三': 13, '十四': 14, '十五': 15,
    '十六': 16, '十七': 17, '十八': 18, '十九': 19, '二十': 20,
    '廿一': 21, '廿二': 22, '廿三': 23, '廿四': 24, '廿五': 25,
    '廿六': 26, '廿七': 27, '廿八': 28, '廿九': 29, '三十': 30
  };

  // 只看公历月日、每年固定出现的节日。
  const SOLAR_FESTIVALS = {
    '01-01': ['元旦'],
    '03-08': ['妇女节'],
    '03-12': ['植树节'],
    '05-01': ['劳动节'],
    '05-04': ['青年节'],
    '06-01': ['儿童节'],
    '08-01': ['建军节'],
    '09-10': ['教师节'],
    '10-01': ['国庆节'],
    '12-25': ['圣诞节']
  };

  // 只看农历月日（非闰月）的节日。
  const LUNAR_FESTIVALS = {
    '1-1': '春节',
    '1-15': '元宵节',
    '5-5': '端午节',
    '7-7': '七夕节',
    '8-15': '中秋节',
    '9-9': '重阳节',
    '12-8': '腊八节'
  };

  // 2024–2050 年间用预先生成的精确日期表；范围之外才回退到 Intl 农历。
  const LUNAR_TABLE = lunarFestivalTable && typeof lunarFestivalTable === 'object' ? lunarFestivalTable : null;
  const LUNAR_YEAR_TABLE = lunarYearTable && typeof lunarYearTable === 'object' ? lunarYearTable : null;
  let lunarTableStart = '', lunarTableEnd = '';
  if (LUNAR_TABLE) {
    const keys = Object.keys(LUNAR_TABLE).sort();
    if (keys.length) {
      lunarTableStart = `${keys[0].slice(0, 4)}-01-01`;
      lunarTableEnd = `${keys[keys.length - 1].slice(0, 4)}-12-31`;
    }
  }

  let lunarFormatter = null;
  try {
    lunarFormatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric'
    });
  } catch (err) {
    lunarFormatter = null;
  }

  const infoCache = new Map();

  function pad2(n) { return String(n).padStart(2, '0'); }

  function parseDateKey(dateKey) {
    const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { year, month, day };
  }

  function addDays(dateKey, amount) {
    const p = parseDateKey(dateKey);
    if (!p) return dateKey;
    return new Date(Date.UTC(p.year, p.month - 1, p.day + amount)).toISOString().slice(0, 10);
  }

  function getLunarInfo(dateKey) {
    const p = parseDateKey(dateKey);
    if (!p) return null;
    // 2024–2050 年直接查由寿星天文历算法生成的月首表，避免浏览器内置农历的个别日期偏差。
    const yearData = LUNAR_YEAR_TABLE ? LUNAR_YEAR_TABLE[String(p.year)] : null;
    if (yearData && Array.isArray(yearData.start) && Array.isArray(yearData.starts)) {
      const doy = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 86400000);
      let monthEntry = null;
      for (const entry of yearData.starts) {
        if (!Array.isArray(entry) || !Number.isFinite(Number(entry[0]))) continue;
        if (Number(entry[0]) <= doy) monthEntry = entry;
        else break;
      }
      let signedMonth;
      let day;
      if (monthEntry) {
        signedMonth = Number(monthEntry[1]);
        day = doy - Number(monthEntry[0]) + 1;
      } else {
        signedMonth = Number(yearData.start[0]);
        day = Number(yearData.start[1]) + doy;
      }
      if (Number.isFinite(signedMonth) && signedMonth !== 0 && Number.isFinite(day) && day >= 1 && day <= 30) {
        return { month: Math.abs(signedMonth), day, leap: signedMonth < 0, rawMonth: '', rawDay: '' };
      }
    }
    if (!lunarFormatter) return null;
    try {
      // 用北京时间当天中午做格式化，避免 UTC 与东八区换日造成的偏差。
      const parts = lunarFormatter.formatToParts(new Date(Date.UTC(p.year, p.month - 1, p.day, 4)));
      const rawMonth = (parts.find((part) => part.type === 'month') || {}).value || '';
      const rawDay = (parts.find((part) => part.type === 'day') || {}).value || '';
      const leap = /^闰/.test(rawMonth);
      const cleanMonth = rawMonth.replace(/^闰/, '').trim();
      let month = LUNAR_MONTHS[cleanMonth];
      if (!month) {
        const numericMonth = cleanMonth.match(/^(\d{1,2})月?$/);
        if (numericMonth) month = Number(numericMonth[1]);
      }
      let day = LUNAR_DAYS[rawDay];
      if (!day) {
        const numericDay = parseInt(rawDay, 10);
        if (Number.isFinite(numericDay)) day = numericDay;
      }
      if (!month || !day) return null;
      return { month, day, leap, rawMonth, rawDay };
    } catch (err) {
      return null;
    }
  }

  /**
   * 21 世纪通用的节气日期近似公式：Y×0.2422 + C − floor(Y/4)。
   * 只用于清明（C=4.81）与冬至（C=21.94），返回当月公历日。
   */
  function solarTermDay(year, term) {
    if (year < 2000 || year > 2099) return null;
    const y = year % 100;
    const c = term === '清明' ? 4.81 : term === '冬至' ? 21.94 : null;
    if (c === null) return null;
    return Math.floor(y * 0.2422 + c - Math.floor(y / 4));
  }

  function todayFestivals(dateKey) {
    const p = parseDateKey(dateKey);
    if (!p) return [];
    const found = [];
    const seen = new Set();
    function add(name, kind) {
      if (!name || seen.has(name)) return;
      seen.add(name);
      found.push({ name, kind });
    }

    const md = `${pad2(p.month)}-${pad2(p.day)}`;
    for (const name of (SOLAR_FESTIVALS[md] || [])) add(name, 'festival');

    if (LUNAR_TABLE && dateKey >= lunarTableStart && dateKey <= lunarTableEnd) {
      const names = Array.isArray(LUNAR_TABLE[dateKey]) ? LUNAR_TABLE[dateKey] : [];
      for (const name of names) add(name, 'festival');
    } else {
      const lunar = getLunarInfo(dateKey);
      if (lunar && !lunar.leap) {
        const lunarName = LUNAR_FESTIVALS[`${lunar.month}-${lunar.day}`];
        if (lunarName) add(lunarName, 'festival');
        if (lunar.month === 12) {
          const nextLunar = getLunarInfo(addDays(dateKey, 1));
          if (nextLunar && !nextLunar.leap && nextLunar.month === 1 && nextLunar.day === 1) add('除夕', 'festival');
        }
      }
    }

    const qingmingDay = solarTermDay(p.year, '清明');
    if (qingmingDay && md === `04-${pad2(qingmingDay)}`) add('清明节', 'festival');
    const winterDay = solarTermDay(p.year, '冬至');
    if (winterDay && md === `12-${pad2(winterDay)}`) add('冬至', 'solar-term');

    return found;
  }

  function nextFestival(dateKey) {
    let cursor = dateKey;
    for (let offset = 1; offset <= 400; offset++) {
      cursor = addDays(cursor, 1);
      const list = todayFestivals(cursor);
      if (!list.length) continue;
      const festivals = list.filter((item) => item.kind === 'festival');
      const chosen = festivals.length ? festivals : list;
      const kind = festivals.length ? 'festival' : 'solar-term';
      const names = chosen.map((item) => item.name);
      return {
        date: cursor,
        daysUntil: offset,
        kind,
        names,
        label: kind === 'solar-term' ? `${names.join(' · ')}（节气）` : names.join(' · ')
      };
    }
    return null;
  }

  /**
   * 获取某一天（YYYY-MM-DD）的节日信息。
   * @returns {{date:string, today:Array<{name:string,kind:string}>, todayKind:'festival'|'solar-term'|'none', todayNames:string[], next:null|{date:string,daysUntil:number,kind:string,names:string[],label:string}}}
   */
  function getHolidayInfo(dateKey) {
    if (!parseDateKey(dateKey)) {
      return { date: dateKey, today: [], todayKind: 'none', todayNames: [], next: null };
    }
    if (infoCache.has(dateKey)) return infoCache.get(dateKey);
    const today = todayFestivals(dateKey);
    const hasFestival = today.some((item) => item.kind === 'festival');
    const info = {
      date: dateKey,
      today,
      todayKind: hasFestival ? 'festival' : today.length ? 'solar-term' : 'none',
      todayNames: today.map((item) => item.name),
      next: nextFestival(dateKey)
    };
    if (infoCache.size > 600) infoCache.clear();
    infoCache.set(dateKey, info);
    return info;
  }

  return { getHolidayInfo, todayFestivals, nextFestival, getLunarInfo, solarTermDay, addDays };
});
