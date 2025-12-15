# 变更分析（ChangeAnalysis）测试用例

目的
---
为 `analyzePatch`（以及变更分析相关功能）准备一套全面且可执行的测试用例，用于回归测试、正确性验证和边界情况检测。该文档包含：单元测试用例、集成测试建议、测试数据（fixtures）说明、运行步骤与验收准则。

目录
- 概览
- 运行测试命令
- 单元测试用例清单（已实现）
- 建议补充单元测试用例（优先级）
- 集成/端到端测试用例
- 测试数据与 fixtures（如何组织）
- 验收准则
- 常见失败模式与排查建议

概览
---
当前变更分析器基于 `src/patchAnalyzer.ts` 中的 `analyzePatch(patchText, startCommit?, patchPath?, targetFilePath?)`。它以 git diff/patch 文本为输入，输出包含：新增/删除行数、按类型统计（style/template/types/logic/import/other）、函数/props/imports/class usage/component tags 统计、以及 hunk 列表。

运行测试命令
---
在仓库根目录：

```powershell
npm install
npm test
```

（测试使用 Jest + ts-jest，测试文件位于 `src/__tests__/changeAnalysis.test.ts`。）

单元测试用例清单（已实现）
---
下面是当前已实现并在 `changeAnalysis.test.ts` 中覆盖的测试用例：

1) 基本新增/删除/类型检测
- 目的：验证 `analyzePatch` 能正确统计新增/删除行、识别 class/style、组件标签和 import 行。
- 输入（概要）：包含一个 diff，包含 template 中按钮 class 由 old->new 的改动、添加 `MyComponent` 标签、添加 import 行、添加注释。
- 期望：addedLines >= 4、removedLines >=3、classUsageAdded >=1、componentTagsAdded >=1、importsAdded >=1。

2) 样式 vs 类型区分
- 目的：验证 `style` 与 `types` 分类不会互相干扰（例如 CSS 属性被识别为 style，而 interface/type 被识别为 types）。
- 输入（概要）：替换 `color: blue;` 为 `color: red;`，并修改 `interface Foo { ... }`。
- 期望：addedByType['style'] >= 1、addedByType['types'] >= 1。

3) 多 hunk 与空行处理
- 目的：验证多个 hunk 被正确解析且空行不引起崩溃。
- 输入：包含两个 @@ hunk header，一个替换行，一个增加空白/新行。
- 期望：hunks.length === 2、totalChangedLines >= 3。

4) 函数新增/删除检测
- 目的：检测 `functionsAdded` / `functionsRemoved` 的计数
- 输入：包含函数行的替换与新增（function/=>/class 等）。
- 期望：functionsAdded >=1、functionsRemoved >=1。

5) Vue props 检测
- 目的：检测对 props / defineProps/props: 的增加统计
- 输入：包含 `props: {...}` 或 `defineProps({...})` 的新增行。
- 期望：propsAdded >=1。

建议补充单元测试用例（优先级排序）
---
为提高鲁棒性，建议添加以下测试项：

A) 文件名/路径对分类的影响（高）
- 场景：当 target filename 带有 `.css`、`.scss` 或路径在 patchPath 中时，某些行应更倾向于被归类为 `style`。
- 输入：模拟 patch，其中行内容可能模糊（例如 `box-sizing: border-box;`），同时分别传入 `targetFilePath` 为 `styles/foo.css` 与 `Component.vue`。
- 期望：当 filename 指向 CSS 时，classification 返回 `style` 的计数上升。

B) 针对 template 中 class 属性的多样写法（高）
- 场景：HTML 属性中有 `class="..."`、`:class="..."`、`className`、`classList.add` 等。
- 输入：若干新增/删除行，覆盖常见写法。
- 期望：classUsageAdded/Removed 能捕获这些场景。

C) 识别 import/require 的更复杂写法（中）
- 场景：多行 import、动态 import、require(...) 嵌套。
- 期望：importsAdded/Removed 统计正确，不误判为其他类型。

D) Edge: 二进制 patch 与文件重命名/删除（中）
- 场景：git diff 包含 `Binary files` 或 `rename from` / `delete mode` 信息。
- 期望：analyzePatch 不应崩溃，能返回合理的结果（例如 zero counts 或标记 hunks 为 0），并且不会抛异常。

E) 大型补丁性能测试（中）
- 场景：对一个大型补丁（数千行更改）进行统计。
- 期望：内存使用合理、运行时间可接受（例如 < 3s 对于 10k 行 patch，视本地平台而定）。

F) 注释行与上下文行处理（高）
- 场景：git diff 的上下文行（不以 + 或 - 开头）与注释嵌入。确认 `blank` / `comment` 不计入 added/removed。

G) 语法敏感场景：Type 注释 vs CSS 行冲突（高）
- 场景：检测并避免把 `color: string;`（TypeScript 类型）误判为 CSS，或将 CSS 属性误判为 types。
- 期望：通过更严格的 types 正则和 CSS 属性识别规则，把二者区分清楚。

集成 / 端到端测试用例
---
1) 从真实 git 仓库运行：
- 准备：创建一个临时 Git 仓库（fixture），包含若干 commits，每次 commit 修改目标文件（例如 `components/Button.vue`）的 template、script、style。
- 步骤：使用 `git format-patch` / `git log -p <start>..HEAD -- <file>` 生成 patch 文件，保存为 `.impact-history/<file>-<start>.patch`，然后调用 `ComponentImpactAnalyzer.analyze()`（或通过 CLI 触发）并验证最终 `summary.changeAnalysis` 中的字段与预期一致。
- 验收：报告中存在 `changeAnalysis`，其 `addedLines/removedLines` 与用 `wc -l` 简单计数结果匹配，并且按类型的主要计数（style/import/template）在合理范围内。

2) GUI 路径完整性测试（中）
- 步骤：在 Neutralino GUI 中选择 demo 项目、选择文件、加载提交、运行分析并确认浏览器打开报告，报告中显示提交列表与变更统计。

测试数据与 fixtures（如何组织）
---
推荐在仓库中新增 `test/fixtures/patches/`（或 `__fixtures__`）目录，包含：

- `small-template.patch` — 小型 template 改动（用于快速单元测试）。
- `style_vs_types.patch` — 混合 CSS / TS 类型片段，验证分类。
- `multi_hunk.patch` — 包含多个 hunks 的 patch。
- `binary_rename.patch` — 包含 binary/rename/delete 信息的 patch。
- `large.patch` — 较大的合并/补丁用于性能测试（可选放入 CI 大文件存放或生成脚本）。

每个 fixture 文件应在测试中被读取并传入 `analyzePatch`，并包含注释说明该 fixture 的预期计数值或范围（例如头部注释）。

验收准则
---
每个测试用例的通过条件为：

- 单元测试：Jest 所有断言通过，无未捕获异常。
- 集成测试：生成的 `summary.changeAnalysis` 至少包含 `addedLines`/`removedLines`/`hunks` 并且主要类型计数（style/import/template）在预期范围（±1 或 ±2）内。
- 回归检测：对之前出现问题（如 CSS 被误判为 types）的用例添加专门断言，确保未来改动不会回归。

常见失败模式与排查建议
---
- 测试抛出异常（例如解析 diff 时）
  - 检查输入 patch 是否符合 git `-p` 输出格式（hunk header 使用 `@@`）。
  - 在测试前打印 patch 或写入临时文件以人工检查格式。

- 分类不准确（style vs types）
  - 调整 `patchAnalyzer` 中的正则优先级：确保 CSS 属性识别（如 `^[a-z-]+:\s*[^;]+;?$`）优先于 types 注释的匹配，且 types 的正则需要 `interface|type` 等关键词或 `: Type` 注释的上下文。

- import/require 检测漏判
  - 在测试中加入更复杂的 import 变体并逐步补充识别逻辑及相关单元测试。

附录：如何把 fixtures 集成到现有测试
---
在 `src/__tests__/changeAnalysis.test.ts` 内使用 `fs.readFileSync(path.join(__dirname, '../../test/fixtures/patches/small-template.patch'), 'utf8')` 读取 fixture 并传入 `analyzePatch`，用更精确的断言替代当前的模糊判定（例如 assert addedLines === 4）。

结束语
---
这份文档旨在为变更分析模块的验证提供一套清晰、可执行的测试策略。下一步我可以：

- 帮你把推荐的 fixtures 文件加入到仓库并更新单元测试以使用这些 fixtures（我可以立即创建 `test/fixtures/patches/*` 并修改 `changeAnalysis.test.ts`）。
- 将部分重要的集成用例自动化（创建一个临时 git 仓库的脚本，在 CI 中运行）。

你希望我现在做哪一步？（我推荐先把 fixtures 加入并把单元测试改为使用确切的断言。）
