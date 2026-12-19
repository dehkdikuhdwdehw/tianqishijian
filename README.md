# 朝暮天气 · Weather Diary

一个已部署到 **GitHub Pages** 的纯静态天气网页：默认展示 **安徽合肥** 的实时天气，也可以手动搜索、点选热门城市或使用浏览器定位切换地区。页面所有天气数据来自 Open-Meteo，不需要 API Key，也不需要后端。

> 在线地址：<https://dehkdikuhdwdehw.github.io/tianqishijian/>

![朝暮天气桌面端预览](screenshots/preview-desktop.webp)

## 功能一览

- **当前天气**：实时气温、体感温度、今日最高 / 最低、天气状况、降水、湿度、云量、风速风向、阵风、气压、能见度、紫外线与空气质量（US AQI、PM2.5）。
- **当前时间**：按所选城市时区显示大号时间、秒钟、日期、星期与农历，下方显示本地化时区与 UTC 偏移（合肥为“北京时间 · UTC+8”，不再直接显示 `Asia/Shanghai`）；磨砂玻璃卡片搭配高斯模糊与柔光。
- **今日节日**：时间下方显示今天是什么节日；若今天没有节日，则显示“今日无节日”以及距离下一个节日 / 节气还有几天。覆盖元旦、春节、元宵节、清明节、劳动节、端午节、七夕节、中秋节、重阳节、国庆节、腊八节、除夕等传统与法定节日，以及冬至节气和妇女节、教师节、圣诞节等常见公历节日。
- **每日一言**：GitHub Actions 每天北京时间 00:05 运行 `scripts/crawl-quotes.mjs`，从公开的古诗词语料库抓取《全唐诗》《全宋诗》《全宋词》并随机抽取 24 句，写入 `data/quotes.json`；打开页面或手动刷新时从当天语料池随机换一句。不保存已用句子，也不做跨天去重。与时钟一起放在高斯模糊玻璃区域内。
- **天气驱动背景**：晴、多云、阴、雾、毛毛雨、雨、雷暴、雪、雨夹雪分别对应不同的天空配色与粒子效果；白昼 / 夜晚再切换一轮主题。下雨有雨丝与涟漪，雷暴有闪电，雪天有飘雪，晴天有光尘与日晕，夜晚有星星和偶发流星。
- **今日详情**：体感与空气指标网格、日出日落弧线、太阳正午、剩余白昼时间、穿衣建议与防雨 / 防风 / 保暖提示。
- **明天最详细**：明日概况、体感范围、降水概率与累计降水量、最大风速、紫外线、日出日落、昼夜温差、24 小时气温曲线（叠加降水概率细柱）和逐小时 24 张详情卡。
- **未来七天**：从明天起 7 天，每张卡片只保留日期、星期、天气图标和天气文字、最高 / 最低气温及由温度推导的范围条。
- **未来十五天**：从明天起 15 天，每项只保留日期、星期、天气图标和天气文字、最高 / 最低气温。
- **手动切换地区**：中文 / 英文城市搜索（Open-Meteo Geocoding）、20 个热门城市、浏览器定位；选择会写入 `localStorage`，下次打开仍保留。
- **自动刷新**：成功加载后每 15 分钟自动重新获取数据，页面底部显示倒计时；支持右上角手动刷新；网络失败时自动重试，并最多保留 3 小时内的最近一次缓存作为离线兜底。
- **响应式**：桌面、平板与手机布局；横向预报区域支持触摸滑动；遵循 `prefers-reduced-motion`，减少动效偏好下不播放循环动画。

## 本地预览

项目没有构建步骤与第三方运行时依赖。由于浏览器定位需要安全上下文，建议用任意静态服务器打开：

```bash
cd tianqishijian
python -m http.server 8080
# 打开 http://localhost:8080/
```

请通过 HTTP 服务器访问。直接双击 `index.html` 时，浏览器会拦截对 `data/quotes.json` 的本地读取，导致“每日一言”无法加载。

## 预览

桌面端首屏（1440 × 1000）：

![首屏：时间、每日一言与此刻天气](screenshots/preview-desktop.webp)

完整长页（包含今日详情、明日详情、七日与十五日）：

![朝暮天气完整长页](screenshots/preview-full.webp)

天气联动主题——雨、雪、晴；以及手机端首屏：

| 雨天 · 罗马 | 雪夜 · 安克雷奇 | 晴天 · 迪拜 |
| --- | --- | --- |
| ![雨天主题](screenshots/preview-rain.webp) | ![雪夜主题](screenshots/preview-snow.webp) | ![晴天主题](screenshots/preview-clear.webp) |

| 手机端 · 合肥 |
| --- |
| <img src="screenshots/preview-mobile.webp" width="300" alt="朝暮天气手机端首屏"> |

## GitHub Pages 部署

仓库：<https://github.com/dehkdikuhdwdehw/tianqishijian>

项目已发布，当前 Pages 配置为 **Deploy from a branch → main → / (root)**。更新 `main` 分支后会自动重新构建并发布。

如需从 fork 或其他副本重新部署：

1. 把本目录中的文件提交到仓库 `main` 分支的根目录（`index.html` 必须在根目录）。
2. 打开仓库 **Settings → Pages**。
3. **Build and deployment → Source** 选择 **Deploy from a branch**，Branch 选择 **main**，目录选择 **/ (root)**，保存。
4. 等待约 1–2 分钟，访问 <https://dehkdikuhdwdehw.github.io/tianqishijian/>。

`.nojekyll` 已加入，GitHub Pages 会原样发布静态文件，不会经过 Jekyll 处理。所有资源都使用相对路径，因此部署在 `/tianqishijian/` 子路径下也能正常加载。

## 数据与隐私

| 用途 | 服务 | 说明 |
| --- | --- | --- |
| 当前、逐小时与 16 天预报 | [Open-Meteo Forecast API](https://open-meteo.com/en/docs) | `forecast_days=16`，返回今天 + 未来 15 天；页面取索引 1–7 作为七日预报、索引 1–15 作为十五日预报。`timezone=auto`。 |
| 空气质量 | [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) | `us_aqi`、`pm10`、`pm2_5`。即使该接口失败，天气仍可正常显示。 |
| 城市搜索 | [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) | 仅点击搜索时请求，不需要 API Key。 |
| 定位后的地名 | [BigDataCloud Reverse Geocode](https://www.bigdatacloud.com/) | 仅点击“使用我的位置”后调用；失败时仍按坐标显示“我的位置”的天气。 |
| 每日一言 | GitHub Actions + 古诗词 JSON 语料库 | 每天定时运行 `scripts/crawl-quotes.mjs`，从 [chinese-poetry-zhCN](https://github.com/chinese-poetry/chinese-poetry-zhCN)（《全唐诗》《全宋诗》简体版）与 [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)（《全宋词》）抓取，随机生成当天的 24 句语料池。 |

- 不收集、不上传任何个人数据；你的城市选择、最近一次天气与最近一次语料池只保存在本机浏览器的 `localStorage` 中。
- 未使用统计脚本、Cookie、追踪像素或外部字体请求。字体使用系统字体栈，图标全部为本地内联 SVG。
- 浏览器 `localStorage` 不可用时（例如部分隐私模式）页面仍可使用，只是不保存所选城市与缓存。

## 项目结构

```text
tianqishijian/
├── index.html          # 页面结构、无障碍标签、SVG 图标符号
├── styles.css          # 玻璃视觉、天气主题、响应式与动效
├── app.js              # 数据请求、状态管理、渲染、Canvas 粒子引擎
├── holidays.js         # 节日日历：公历节日、农历节日、清明 / 冬至与倒计时
├── data/holiday-table.js # 2024–2050 年农历日期与节日表（由 lunar-javascript 生成）
├── data/quotes.json    # 爬虫生成的当天“每日一言”语料池（24 句）
├── scripts/crawl-quotes.mjs  # 古诗词爬虫：抓取、筛选、随机组池
├── .github/workflows/daily-quotes.yml  # 每天北京时间 00:05 的定时任务
├── favicon.svg         # 站点图标
├── .nojekyll           # GitHub Pages 配置
├── .gitignore
├── README.md
└── screenshots/        # README 预览图
```

无框架、无打包器、无生产依赖；爬虫只使用 Node.js 内置模块。

## 实现说明

### 天气主题

WMO 天气代码映射为 10 种 `kind`：`clear`、`partly`、`cloudy`、`overcast`、`fog`、`drizzle`、`rain`、`thunder`、`snow`、`sleet`。每个 `kind` 在 `styles.css` 中按白昼 / 夜晚定义 CSS 变量（天空渐变、光晕、山峦、强调色、玻璃透明度）；`body[data-weather]` 与 `body[data-time]` 负责切换。

`app.js` 里的 `SkyFX` 是纯 Canvas 2D 粒子引擎：

- 雨：斜向雨丝、落地涟漪，强度随 WMO 代码变化；
- 雷暴：雨丝 + 随机分叉闪电 + 天空闪白；
- 雪 / 雨夹雪：飘雪、旋转的细雪、混合雨滴；
- 晴 / 多云白昼：光尘与风的形状；
- 晴 / 多云夜晚：闪烁星星与偶发流星；
- 多云 / 阴 / 雾：流动的薄雾，CSS 层同时叠加低频云层与雾带。

页面隐藏时粒子引擎暂停，DPI 上限为 2；`prefers-reduced-motion: reduce` 时改为静态绘制。

### 玻璃与时间

`styles.css` 的 `.card`、`.quote`、`.clock-wrap::before` 和顶栏控件使用 `backdrop-filter: blur(...) saturate(...)` 与柔光叠加。`.clock-wrap::before` 在时间背后做高斯模糊光晕；`.quote` 是卡片内部的第二层高斯模糊玻璃块。时间为所选城市时区的当前时间，每秒更新，日期 / 星期 / 农历一并更新。

### 刷新策略

- 成功加载：`nextRefreshAt = now + 15min`；
- 页面底部每秒更新 `mm:ss` 倒计时，到期自动请求；
- 手动刷新按钮在请求期间旋转并禁用，避免重复提交；同时会从当前“每日一言”语料池中重新随机换一句；
- 自动刷新后会重新读取语料池：若日期或 `generatedAt` 变化（通常已跨到新一天），就自动换到新池并随机取句；同一池则保持当前句子；
- 请求失败但已有上一次数据：保留数据、标记为“缓存数据”，2 分钟后重试，并弹出轻提示；
- 首次加载失败：显示错误横幅与重试按钮，2 分钟后自动重试；
- 重新回到页面且已经超过刷新时间：立即补一次刷新；
- 断网后恢复：如果当前无数据或正在显示缓存，则自动刷新。

### 每日一言与爬虫

- **定时任务**：`.github/workflows/daily-quotes.yml` 每天 `16:05 UTC`（北京时间 00:05）运行，也支持在 Actions 页面手动触发。工作流提交新的 `data/quotes.json` 后会触发 GitHub Pages 重新发布。
- **爬虫来源**：`scripts/crawl-quotes.mjs` 每次随机挑选语料文件抓取，来源分别是 `chinese-poetry-zhCN` 的 `poet.tang.*`、`poet.song.*`（《全唐诗》《全宋诗》简体版）和 `chinese-poetry` 的 `ci.song.*`（《全宋词》）。先请求 jsDelivr CDN，失败时回退到 GitHub raw。
- **生成方式**：从三个来源各取 8 句，共 24 句；优先选择常见诗人的作品，过滤过长标题、过短 / 过长句子与不适宜字词，并尽量让作者分散。同一次生成的 24 句之间不重复。
- **不记录已用**：`data/quotes.json` 每次被整体覆盖，只保存最新一天的语料池，不保存历史、不做跨天去重；同一句未来仍可能再次被随机抽中。
- **随机刷新**：首次打开页面、重新加载页面或点击手动刷新时，`app.js` 用 `crypto.getRandomValues()` 从当前 24 句中随机抽取一句（尽量避免和当前句相同）。每 15 分钟自动刷新天气时，如果同一天语料池未变，当前句子保持不变。

### 节日日历

- `holidays.js` 根据页面显示的日期（所选城市时区）计算“今日节日”和下一个节日；跨过当地零点后会自动重新计算。
- 公历固定节日（元旦、劳动节、国庆节、妇女节、植树节、青年节、儿童节、建军节、教师节、圣诞节）直接按 `MM-DD` 匹配；清明与冬至由 21 世纪节气公式计算。
- 农历节日（春节、元宵节、清明节、端午节、七夕节、中秋节、重阳节、腊八节、除夕）使用 `data/holiday-table.js` 中的 2024–2050 年精确日期表。该表由 `lunar-javascript` 1.7.9（寿星天文历算法）生成，并核对了 2027 年春节为 2 月 6 日、除夕为 2 月 5 日等日期，避免浏览器内置农历在某些年份的偏差。同一份月首表也用于时间卡片右上角的农历日期显示。2051 年及以后回退到浏览器 `Intl` 农历计算。
- 当天是节气而非节日时，会显示“今日节气 · 冬至”；当天没有节日时，显示“今日 · 无节日”和“下一个：… · N 天后”。
- 只显示节日名称与倒计时，不包含调休、放假天数或地区性差异。

### 城市切换

搜索使用 340ms 防抖，输入为空立即回到热门城市。每个地点显示城市、行政区、国家，避免同名地点误选。定位成功后会先请求 BigDataCloud 提供中文地名，再使用坐标直接查询天气。城市 `id`（Open-Meteo 地点 ID / 默认城市 ID / 定位坐标）也是缓存键，因此切换城市不会误用旧城市的缓存。

### 日月与衣着

- 日出 / 日落直接来自每日预报。太阳轨迹是按当前当地时间在日出到日落之间的比例绘制的 SVG 圆弧；太阳正午取两者中点；“剩余日光”由日落时间减当前时间计算。
- 穿衣建议先按今日平均气温分 7 档（炎热 / 偏热 / 舒适 / 微凉 / 偏冷 / 冷 / 寒冷），再结合当前天气、降水概率、是否有雪、昼夜温差、最大风速与紫外线添加“折叠伞”“防水鞋”“防滑靴”“叠穿薄外套”“防风外套”等衣物并生成提醒。
- 明日详情取每日数组索引 1，并从逐小时数据中过滤出对应日期的 24 条记录。图表是本地 SVG 贝塞尔曲线，日间 / 夜间天气图标直接使用逐小时的 `is_day` 字段。

## 浏览器支持

面向现代浏览器（Chrome / Edge / Firefox / Safari 的较新版本）：

- `<dialog>`、`backdrop-filter`、CSS 自定义属性、`Intl.DateTimeFormat` 与 Canvas 2D；
- 农历与城市时区依赖 `Intl` 的时区 / 中国农历数据；不可用时农历标签会自动隐藏，不会影响其他功能；
- 无 `backdrop-filter` 的浏览器仍保留半透明背景，内容可读。

## 许可与致谢

- 天气、空气质量、地理编码数据由 [Open-Meteo](https://open-meteo.com/) 提供；请遵循其免费使用条款并保留署名。
- 反向地理编码由 [BigDataCloud](https://www.bigdatacloud.com/) 提供。
- 每日一言古诗词语料来自 [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) 与 [chinese-poetry-zhCN](https://github.com/chinese-poetry/chinese-poetry-zhCN)，上游项目采用 MIT 许可证；诗句本身均为公版古典作品，页面内已注明作者与篇名。
- 站点名称“朝暮”、图标与界面均为本项目原创。
