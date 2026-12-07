# Loon Adblock 插件编写与发布规范

本仓库（`https://github.com/aoomee/Loon-Adblock`，分支 `main`）专用于维护 **Loon 去广告插件**。新增、改写或更新插件时必须严格遵循以下规范。

## 1. 目录结构

```text
.
├── AGENTS.md
├── README.md
├── plugins/
│   └── <Name>.lpx          # Loon 插件
└── scripts/
    └── <Name>.loon.js      # 配套 Loon 适配脚本（如插件需要脚本）
```

## 2. 插件元数据与参数规范（`plugins/*.lpx`）

- `#!name`：统一使用简短命名 `XX去广告`（例如 `京东去广告`、`拼多多去广告`）。
- `#!desc`：一句话精简概括核心去广告与精简能力，不堆砌版本号、更新日志或长段落。
- `#!icon`：必须配置高清 App 图标，并在提交前用 `curl -fsI` 验证返回 `HTTP 200`（`image/png`）；优先选用 `https://raw.githubusercontent.com/luestr/IconResource/main/App_icon/120px/<App>.png`。
- `#!homepage`：统一填写 `https://github.com/aoomee/Loon-Adblock`。
- `#!tag`：统一填写 `去广告`。
- `#!loon_version`：建议标注 `3.2.1`（或实际所需的最低 Loon 版本）。
- `[Argument]`：每个 `switch` / `select` 的 `tag` 与 `desc` 保持单行精简、直观可读。

## 3. Surge 模块转 Loon 插件硬性规则

- **`[Rule]`**：
  - 删除 Surge 专有修饰符 `extended-matching`、`pre-matching`。
  - 拦截策略统一使用 Loon 原生 `REJECT`（不要照搬 Surge 的 `REJECT-NO-DROP`）。
  - 针对核心网关的 `NOT,((PROTOCOL,HTTPS))` 私有非 TLS 拦截必须仅限于已纳入 `[MitM]` 的核心域名并配合 `REJECT`，且需实机验证登录态；严禁扩大到整域。
  - 具体拦截规则（如广告域名、拉流域名）必须置于对应 `DOMAIN-SUFFIX,...,DIRECT` 规则**之前**。
- **`[Rewrite]`**：
  - 合并 Surge 的 `[Header Rewrite]` 与 `[Map Local]`。
  - 同域名删除多个请求头使用 Loon 单行多参数语法：`header-del h1 h2 ...`（不要拆成多行同正则）。
  - 空 200 响应、空 JSON `{}`、1×1 透明图优先使用 Loon 原生动作 `reject-200`、`reject-dict`、`reject-img`。
  - 自定义 JSON 本地应答优先改用 `[Script]` `http-request`（`requires-body=false`）通过 `$done({ response: { status: 200, headers: { "Content-Type": "application/json" }, body: "..." } })` 返回，避免内联 `mock-response-body` 转义兼容问题。
  - JSON 节点精修可使用 Loon 原生 `response-body-json-jq`。
- **`[Script]`**：
  - 使用 Loon 格式：`http-response <regex> script-path=..., requires-body=true, timeout=10, argument={arg1,arg2}, tag=...`。
  - 删除 Surge 专有字段 `max-size`、`engine`、`script-update-interval`。
  - `script-path` 统一指向本仓库直链：`https://raw.githubusercontent.com/aoomee/Loon-Adblock/main/scripts/<Name>.loon.js`（脚本实质改动时可附 `?v=N` 穿透缓存）。
- **`[MitM]`**：
  - 移除 `%APPEND%`，确认 `[Rewrite]` 与 `[Script]` 命中的所有主机名均已包含。

## 4. 配套脚本适配规范（`scripts/*.loon.js`）

- `$argument` 解析必须同时兼容：
  1. Loon `[Argument]` 传入的对象格式（包含 `boolean` 开关与 `select` 选项值）；
  2. 传统 `&` 键值对字符串格式与 JSON 字符串格式（兼容 `true`/`false`/`1`/`0`）。
  3. 忽略未展开的 `{...}`、`${...}`、`{{{...}}}` 占位符，安全回退默认值。
- 删除本地持久化键时统一调用 `$persistentStore.write(null, key)`（避免写入空字符串残留）。
- 若脚本包含内嵌设置页或客户端提示文案，通过 `typeof $loon !== "undefined"` 自动识别并显示 `Loon`。
- 保留异常 `try / catch` 兜底（出错直接 `$done({})` 放行原响应）以及原脚本的长整数无损解析、防误杀逻辑。

## 5. 首页规范（`README.md`）

首页必须保持极简居中风格，**禁止添加徽章、折叠详情、目录树、使用说明或任何多余文字**：

```markdown
<div align="center">

# Loon Adblock

去广告插件

<br />

| 软件名 | 说明 | 安装 |
| :---: | :---: | :---: |
| [**软件名**](./plugins/<Name>.lpx) | 一句话精简说明 | [一键安装](https://www.nsloon.com/openloon/import?plugin=<URL编码后的Raw直链>) |

</div>
```

- 新增插件时仅在表格中追加一行。
- 一键安装链接统一使用 `https://www.nsloon.com/openloon/import?plugin=` + URL 编码后的 `https://raw.githubusercontent.com/aoomee/Loon-Adblock/main/plugins/<Name>.lpx`。

## 6. 提交前校验清单

1. 检查 `.lpx` 无 Surge 残留语法（`%APPEND%`、`extended-matching`、`pre-matching`、`engine=`、`max-size=`、`script-update-interval`、`{{{`、`[Header Rewrite]`、`[Map Local]`）。
2. 校验所有正则可编译、内联 `mock-response-body` JSON 合法、`[MitM]` 主机名完整、`#!icon` 返回 `HTTP 200`。
3. 使用 macOS 内置 `JavaScriptCore`（`/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`）验证脚本参数解析与核心逻辑。
4. 更新 `README.md` 表格后，以 `aoomee` 提交并推送到 `origin/main`。
