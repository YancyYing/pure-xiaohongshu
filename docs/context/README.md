# 项目长期上下文

<code>docs/context/</code> 是 Pure Xiaohongshu 的跨会话事实层，供 Codex、Claude Code、Workbuddy 等协作 Agent 与人工维护者共同使用。

它保存“当前产品是什么”“自动化实际做过什么”“哪些选择由人确认”三类不同事实。它不是聊天记录、遥测系统或原始 prompt 仓库，也不会进入扩展运行包。

本地 Agent / Human ledger 可以保存维护所需的完整执行与决策历史；公开 GitHub 候选必须通过 <code>npm run public:snapshot</code> 替换为 <code>scripts/public-ledger-templates/</code> 中的公开安全版本。公开版本记录已经公开的工程执行事实、人工决定与授权边界，但不包含本地目录、迁移与备份过程、账号信息、发布凭据、完整 prompt 或其他私有执行历史。<code>PRODUCT_LEDGER.md</code> 可作为真实产品合同公开。不得直接 push 含本地完整 ledger 历史的私有工作仓库。

## 每次任务的最小读取顺序

1. 仓库根目录 <code>AGENTS.md</code>。
2. 本文件。
3. <code>PRODUCT_LEDGER.md</code> 的 <code>## 顶部摘要</code>。
4. <code>AGENT_LEDGER.md</code> 的 <code>## 顶部摘要</code>。
5. <code>HUMAN_DECISION_LEDGER.md</code> 的 <code>## 顶部摘要</code>。
6. 只有边界、来源、状态、术语或 ledger 关系不清楚时才阅读全文。

## 文件职责

| 文件 | 唯一职责 | 典型内容 |
| --- | --- | --- |
| <code>PRODUCT_LEDGER.md</code> | 记录当前产品真相 | 定位、用户问题、范围、隐私、验收口径 |
| <code>AGENT_LEDGER.md</code> | 记录可验证的执行事实 | 改动、验证命令、产物、未完成风险 |
| <code>HUMAN_DECISION_LEDGER.md</code> | 记录人工决策与授权边界 | 已确认选择、待确认事项、外部发布授权 |
| <code>DESIGN.md</code> | 记录耐久界面系统 | 380×540 布局、颜色、排版、交互和无障碍 |

## 写入规则

- 三本 ledger 使用中文，技术标识可保留英文。
- 完成真实操作后才写记录，不把计划写成已完成。
- 更新正文时同步更新该文件的 <code>## 顶部摘要</code> 和目录。
- 新事实放入唯一负责的 ledger；必要时用相对链接引用，避免复制后漂移。
- 不记录 secrets、raw API key、raw <code>.env</code>、完整 prompt、原始模型回复、账号数据或个人浏览内容。
- 没有人工明确确认，不把“建议”改写成“已决定”，也不执行 push、Release 或商店提交。

## 冲突处理

当文档冲突时：

1. 运行代码与可复现测试说明“当前实现”；
2. <code>HUMAN_DECISION_LEDGER.md</code> 说明“人工已授权的方向”；
3. <code>PRODUCT_LEDGER.md</code> 说明“对外产品承诺”；
4. <code>AGENT_LEDGER.md</code> 说明“执行与验证证据”。

发现冲突后应停止扩大改动，在 ledger 中明确标注并请求人工决策。
