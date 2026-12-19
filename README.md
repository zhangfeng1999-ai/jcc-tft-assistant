# 金铲铲阵容助手（iPhone 网页版）

目标：iPhone Safari 打开网页，自动读取云端每日抓取的 OP.GG 阵容统计；抓取失败时保留上一份有效数据。

## 文件结构

```text
jcc-tft-assistant/
├── index.html                 # iPhone 网页
├── app.css                    # 移动端样式
├── app.js                     # 读取 data/comps.json、筛选、排序、收藏、复制阵容码
├── data/
│   ├── comps.json             # 每日自动生成的阵容数据
│   └── comps.last-good.json   # 最近一次有效数据备份
├── scripts/
│   └── fetch_tft.py           # OP.GG 抓取、校验、失败保留旧数据
└── .github/workflows/
    └── daily-fetch.yml        # 每天北京时间 08:10 自动运行
```

## 一、本地测试

在项目目录启动静态服务：

```bash
python3 -m http.server 8000
```

iPhone 和电脑在同一 Wi-Fi 时，用电脑局域网 IP 访问：

```text
http://电脑IP:8000
```

也可以直接打开 `index.html`，但部分浏览器对本地 `fetch("data/comps.json")` 有限制；推荐用静态服务器或部署到 GitHub Pages。

## 二、部署到 GitHub Pages

1. 新建 GitHub 仓库，把本目录所有文件上传。
2. 仓库 `Settings → Pages`。
3. Source 选择 `Deploy from a branch`。
4. Branch 选择 `main`，目录选择 `/root`。
5. 等待 Pages 生成地址，例如：

```text
https://你的用户名.github.io/jcc-tft-assistant/
```

手机 Safari 打开该地址即可。建议在 Safari 分享菜单选择“添加到主屏幕”，像 App 一样使用。

## 三、每日自动抓取

GitHub Actions 已配置：

- 定时：`10 0 * * *` UTC，即北京时间每天 `08:10`
- 支持手动运行：`Actions → Daily TFT fetch → Run workflow`
- 抓取成功：校验 JSON，提交 `data/comps.json`
- 抓取失败：保留 `data/comps.last-good.json`，不覆盖有效数据

如果 GitHub 定时任务偶尔延迟，属于平台调度问题；网页打开时仍会读取最近一次成功数据。

## 四、数据口径

当前自动字段：

- `name`：阵容名
- `avg`：平均名次
- `winRate`：第一名率
- `top4`：前四率
- `pick`：挑选率
- `games`：样本局数
- `board`：页面可见的主要弈子
- `source`：OP.GG 来源链接
- `generatedAt`：抓取时间
- `version`：页面版本/赛季参数

当前尚未自动补齐：

- 国服游戏内阵容码
- 装备、海克斯、神器、强化符文
- 前期/中期/后期运营文字
- 国服专属数据和实时登场率

这些内容建议由人工审核后写入 `data/manual.json`，再由网页合并；不要把未经确认的阵容码直接当成游戏内可导入码。

## 五、更新脚本时注意

OP.GG 页面结构可能变化。若抓取结果少于 5 套、样本量异常或字段缺失，脚本会判定失败并保留旧数据。排查顺序：

1. 手动运行 workflow，查看日志。
2. 用浏览器打开 OP.GG 页面，确认是否出现 Cloudflare、登录墙或验证码。
3. 检查 `scripts/fetch_tft.py` 的 `deckId=`、统计字段和弈子解析规则。
4. 若 OP.GG 限制服务器访问，可改为 Cloudflare Worker、浏览器自动化服务或官方/第三方数据接口。

## 六、合规提醒

仅用于个人学习和阵容数据展示。不要使用自动挂机、读取游戏内存、注入客户端或绕过反作弊的方式获取实时对局数据。游戏版本、阵容码和导入结果以游戏客户端实际显示为准。
