#!/usr/bin/env node
/**
 * 每日一言爬虫
 *
 * 每天从公开的中华古诗词 JSON 语料库抓取诗句，随机抽取一批，写入 data/quotes.json。
 * 不保存已用句子，不做跨天去重；只保证本次生成的当天语料池里没有重复文本。
 *
 * 语料来源：
 *   - chinese-poetry-zhCN（chinese-poetry 的简体转换版）poet.tang.* / poet.song.*
 *   - chinese-poetry 主库 宋词/ci.song.*
 * 两个上游仓库均为 MIT 许可，详见 README。
 */
import { randomInt } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(HERE, '..', 'data', 'quotes.json');
const PER_SOURCE = 8;
const MAX_FILES_PER_SOURCE = 8;
const MAX_PER_AUTHOR = 2;
const MIN_HAN = 8;
const MAX_HAN = 26;
const MAX_TITLE_LENGTH = 14;
const FETCH_TIMEOUT_MS = 18000;
const UNSUITABLE_CHARS = /[死尸蛇病疟癌血杀鬼哭溘丧墓坟狱囚斩屠奸淫妓裸臀乳厕屎尿屁]/u;

// 从语料库中优先挑选常见诗人的作品，避免把过于生僻或不成篇的残句放进“每日一言”。
// 这只是筛选范围，不代表已经人工审校过每一条；页面每次会从当天池中随机取一句。
export const FAMOUS_AUTHORS = new Set([
  '李白', '杜甫', '王维', '白居易', '孟浩然', '王昌龄', '王勃', '杨炯', '卢照邻', '骆宾王',
  '陈子昂', '张九龄', '贺知章', '张若虚', '王之涣', '崔颢', '王翰', '高适', '岑参', '李颀',
  '杜牧', '李商隐', '刘禹锡', '韩愈', '柳宗元', '元稹', '温庭筠', '韦庄', '李贺', '张继',
  '张祜', '许浑', '罗隐', '皮日休', '陆龟蒙', '司空图', '韦应物', '刘长卿', '钱起', '郎士元',
  '李益', '戴叔伦', '王建', '张籍', '朱庆馀', '贾岛', '姚合', '赵嘏', '马戴', '薛涛',
  '鱼玄机', '宋之问', '沈佺期', '张说', '苏味道', '李峤', '杜审言', '李频',
  '苏轼', '陆游', '杨万里', '王安石', '黄庭坚', '范成大', '欧阳修', '梅尧臣', '陈师道', '张耒',
  '晁补之', '秦观', '曾巩', '司马光', '邵雍', '程颢', '程颐', '朱熹', '辛弃疾', '李清照',
  '柳永', '周邦彦', '姜夔', '晏殊', '晏几道', '贺铸', '张先', '范仲淹', '吴文英', '王沂孙',
  '张炎', '蒋捷', '周密', '张孝祥', '叶梦得', '朱敦儒', '吕本中', '陈与义', '岳飞', '韩元吉',
  '刘克庄', '刘辰翁', '史达祖', '高观国', '卢祖皋', '毛滂', '谢逸', '晁冲之', '文天祥', '汪元量',
  '林升', '叶绍翁', '翁卷', '赵师秀', '徐玑', '戴复古', '刘过', '张辑', '黄机', '葛长庚',
  '方岳', '吴潜', '李曾伯', '陈允平', '王炎', '魏了翁', '洪咨夔', '楼钥', '周必大', '杨无咎',
  '曹组', '万俟咏', '田为', '徐俯', '王安中', '李之仪', '舒亶', '王观', '张舜民', '魏夫人',
  '严蕊', '朱淑真', '唐婉', '蔡伸', '周紫芝', '李纲', '赵鼎', '向子諲', '蔡襄'
]);

export const SOURCES = [
  {
    key: 'tang',
    dynasty: '唐',
    label: '全唐诗（简体）',
    cdnBase: 'https://cdn.jsdelivr.net/gh/chinese-poetry/chinese-poetry-zhCN@master/poetry/',
    rawBase: 'https://raw.githubusercontent.com/chinese-poetry/chinese-poetry-zhCN/master/poetry/',
    webBase: 'https://github.com/chinese-poetry/chinese-poetry-zhCN/blob/master/poetry/',
    prefix: 'poet.tang',
    count: 58,
    step: 1000,
    repo: 'https://github.com/chinese-poetry/chinese-poetry-zhCN'
  },
  {
    key: 'song',
    dynasty: '宋',
    label: '全宋诗（简体）',
    cdnBase: 'https://cdn.jsdelivr.net/gh/chinese-poetry/chinese-poetry-zhCN@master/poetry/',
    rawBase: 'https://raw.githubusercontent.com/chinese-poetry/chinese-poetry-zhCN/master/poetry/',
    webBase: 'https://github.com/chinese-poetry/chinese-poetry-zhCN/blob/master/poetry/',
    prefix: 'poet.song',
    count: 255,
    step: 1000,
    repo: 'https://github.com/chinese-poetry/chinese-poetry-zhCN'
  },
  {
    key: 'ci',
    dynasty: '宋',
    label: '全宋词',
    cdnBase: 'https://cdn.jsdelivr.net/gh/chinese-poetry/chinese-poetry@master/%E5%AE%8B%E8%AF%8D/',
    rawBase: 'https://raw.githubusercontent.com/chinese-poetry/chinese-poetry/master/%E5%AE%8B%E8%AF%8D/',
    webBase: 'https://github.com/chinese-poetry/chinese-poetry/blob/master/%E5%AE%8B%E8%AF%8D/',
    prefix: 'ci.song',
    count: 22,
    step: 1000,
    repo: 'https://github.com/chinese-poetry/chinese-poetry'
  }
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function shanghaiDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function normalizeHan(text) {
  return String(text || '').normalize('NFKC').replace(/[^\p{Script=Han}]/gu, '');
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function cleanTitle(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().replace(/^[《「『]+|[》」』]+$/g, '').trim();
}

function polishSentence(value) {
  let text = String(value || '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/,/g, '，').replace(/\./g, '。').replace(/;/g, '；')
    .replace(/:/g, '：').replace(/\?/g, '？').replace(/!/g, '！')
    .replace(/。{2,}/g, '。')
    .replace(/[，；：、]+$/g, '');
  if (!text) return '';
  if (!/[。！？]$/.test(text)) text += '。';
  return text;
}

/**
 * 从一首诗的段落中提取适合作为“每日一言”的候选句。
 * 规则：仅中文与常用标点、含分句标点、汉字数 8–26，排除含占位符、注释与拉丁字符的句子。
 */
export function extractCandidates(poem, source, originInfo = {}) {
  if (!poem || typeof poem !== 'object' || !Array.isArray(poem.paragraphs)) return [];
  const author = String(poem.author || '佚名').replace(/\s+/g, ' ').trim().slice(0, 30) || '佚名';
  if (!FAMOUS_AUTHORS.has(author)) return [];
  const rawTitle = cleanTitle(poem.title || poem.rhythmic || '无题');
  if (!rawTitle || Array.from(rawTitle).length > MAX_TITLE_LENGTH) return [];
  const title = rawTitle;
  const sourceName = `《${title}》`;
  const seen = new Set();
  const candidates = [];

  for (const paragraph of poem.paragraphs) {
    if (typeof paragraph !== 'string') continue;
    const normalized = paragraph.normalize('NFKC').replace(/\s+/g, '')
      .replace(/,/g, '，').replace(/\./g, '。').replace(/;/g, '；')
      .replace(/:/g, '：').replace(/\?/g, '？').replace(/!/g, '！');
    // 按句末标点拆分，保留标点本身。
    const sentences = normalized.split(/(?<=[。！？])/u).filter(Boolean);
    for (const sentence of sentences) {
      const text = polishSentence(sentence);
      if (!text || !/^[\p{Script=Han}，。！？；：、]+$/u.test(text)) continue;
      if (/^[，。！？；：、]/.test(text)) continue;
      const han = normalizeHan(text);
      if (han.length < MIN_HAN || han.length > MAX_HAN) continue;
      if (UNSUITABLE_CHARS.test(text)) continue;
      if (!/[，；：]/.test(text)) continue;
      if (seen.has(han)) continue;
      seen.add(han);
      candidates.push({
        text,
        author,
        source: sourceName,
        dynasty: source.dynasty,
        origin: `${source.key}/${originInfo.filename || ''}`,
        sourceUrl: originInfo.sourceUrl || ''
      });
    }
  }
  return candidates;
}

async function fetchJson(url, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'zhaomu-weather-daily-quotes/1.0' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastError = err;
      if (attempt < attempts - 1) await sleep(700 * (attempt + 1));
    }
  }
  throw lastError;
}

async function fetchPoems(source, filename) {
  const urls = [`${source.cdnBase}${filename}`, `${source.rawBase}${filename}`];
  let lastError;
  for (const url of urls) {
    try {
      const poems = await fetchJson(url, 1);
      if (!Array.isArray(poems)) throw new Error('语料文件不是数组');
      return poems;
    } catch (err) {
      lastError = err;
      console.warn(`[crawler] ${source.key}: ${new URL(url).hostname} failed for ${filename}: ${err.message}`);
    }
  }
  throw lastError || new Error('语料抓取失败');
}

async function collectFromSource(source, quota, globalUsedTexts, globalAuthorCounts) {
  const selected = [];
  const files = shuffle(Array.from({ length: source.count }, (_, i) => i));
  const fetchedFiles = [];
  for (let attempt = 0; attempt < MAX_FILES_PER_SOURCE && selected.length < quota; attempt++) {
    const fileIndex = files[attempt] * source.step;
    const filename = `${source.prefix}.${fileIndex}.json`;
    const sourceUrl = `${source.webBase}${filename}`;
    try {
      const poems = await fetchPoems(source, filename);
      fetchedFiles.push(filename);
      const shuffledPoems = shuffle(poems.slice());
      const candidates = [];
      for (const poem of shuffledPoems) {
        const found = extractCandidates(poem, source, { filename, sourceUrl });
        if (found.length) candidates.push(found[randomInt(found.length)]);
      }
      shuffle(candidates);
      const preferred = candidates.filter((candidate) => FAMOUS_AUTHORS.has(candidate.author));
      const passes = [
        { pool: preferred, authorCap: MAX_PER_AUTHOR },
        { pool: candidates, authorCap: MAX_PER_AUTHOR },
        { pool: candidates, authorCap: Infinity }
      ];
      for (const pass of passes) {
        for (const candidate of pass.pool) {
          if (selected.length >= quota) break;
          const normalized = normalizeHan(candidate.text);
          if (!normalized || globalUsedTexts.has(normalized)) continue;
          const authorCount = globalAuthorCounts.get(candidate.author) || 0;
          if (authorCount >= pass.authorCap) continue;
          globalUsedTexts.add(normalized);
          globalAuthorCounts.set(candidate.author, authorCount + 1);
          selected.push(candidate);
        }
      }
      console.log(`[crawler] ${source.key}: fetched ${filename}, candidates=${candidates.length} (preferred=${preferred.length}), selected=${selected.length}/${quota}`);
    } catch (err) {
      console.warn(`[crawler] ${source.key}: failed ${filename}: ${err.message}`);
    }
  }
  if (selected.length < quota) {
    throw new Error(`${source.label} 仅取得 ${selected.length}/${quota} 条，语料抓取失败`);
  }
  return { selected, fetchedFiles };
}

export async function buildPool(targetDate = shanghaiDateKey()) {
  const usedTexts = new Set();
  const authorCounts = new Map();
  const quotes = [];
  const fetchedFiles = [];
  for (const source of SOURCES) {
    const { selected, fetchedFiles: files } = await collectFromSource(source, PER_SOURCE, usedTexts, authorCounts);
    quotes.push(...selected);
    fetchedFiles.push(...files);
  }
  if (quotes.length !== PER_SOURCE * SOURCES.length) throw new Error('语料池数量不符合预期');
  if (new Set(quotes.map((quote) => normalizeHan(quote.text))).size !== quotes.length) throw new Error('当天语料池中出现重复句子');
  shuffle(quotes);
  return {
    version: 2,
    date: targetDate,
    timezone: 'Asia/Shanghai',
    generatedAt: new Date().toISOString(),
    generator: 'scripts/crawl-quotes.mjs',
    mode: 'daily-random-pool',
    poolSize: quotes.length,
    credits: SOURCES.map((source) => ({ name: source.label, repository: source.repo, license: 'MIT' })),
    fetchedFiles,
    quotes
  };
}

async function main() {
  // 允许 --date=YYYY-MM-DD 覆盖日期，便于本地预览或补跑。
  const dateArg = process.argv.find((arg) => arg.startsWith('--date='));
  const targetDate = dateArg ? dateArg.slice('--date='.length) : shanghaiDateKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) throw new Error('日期格式应为 YYYY-MM-DD');
  const payload = await buildPool(targetDate);
  await mkdir(path.dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[crawler] wrote ${OUT_PATH}`);
  console.log(`[crawler] date=${payload.date}, poolSize=${payload.poolSize}, files=${payload.fetchedFiles.join(', ')}`);
  for (const quote of payload.quotes.slice(0, 4)) console.log(`  ${quote.author}${quote.source} — ${quote.text}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => { console.error(err); process.exitCode = 1; });
}
