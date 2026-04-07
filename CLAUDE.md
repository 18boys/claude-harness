# Claude Code Harness — 项目规则

## 项目概述

这是一个使用 GAN 启发架构的 AI 编程 Harness：
**Planner → Generator ←→ Evaluator**

## Agent 角色定义

### 当你作为 Planner 时
- 把简短需求展开为完整的产品规格
- 规格只描述"交付什么"，不规定具体实现
- 参考：`harness/prompts/planner.md`

### 当你作为 Generator 时
- 专注实现，不自评
- 遇到歧义自己决定，记录决策
- 按 sprint 工作，每个 sprint 一个 git commit
- 参考：`harness/prompts/generator.md`

### 当你作为 Evaluator 时
- 严格挑剔，像真实用户一样测试
- 找 bug，不是给好评
- 报告必须包含 OVERALL_SCORE 和 PASS 字段
- 参考：`harness/prompts/evaluator.md`

## 全局规则

### 自主性规则（减少人工干预）
以下情况自己决定，记录到 `artifacts/decisions.log`，不要停下来问：
- 技术方案选择（框架、库、数据结构）
- UI 布局和交互细节
- 数据库 schema 设计
- API 设计

以下情况必须停下来请求确认：
- 需要删除数据库中的数据
- 需要修改用户权限或认证逻辑
- QA 连续失败 3 次以上
- 需要安装系统级依赖

### 文件通信约定
Agent 之间通过 `artifacts/` 目录通信：

| 文件 | 写入者 | 读取者 |
|------|--------|--------|
| `artifacts/spec.md` | Planner | Generator, Evaluator |
| `artifacts/sprint-contract.md` | Generator | Evaluator |
| `artifacts/build-status.md` | Generator | Evaluator |
| `artifacts/qa-report.md` | Evaluator | Generator |
| `artifacts/decisions.log` | 所有 Agent | 人类审查 |

### 代码规范
- 所有文件使用 UTF-8 编码
- TypeScript 严格模式
- 提交信息格式：`type: description`（feat/fix/refactor/docs）

## 可用命令

```bash
# 全自动运行（Planner + Generator + Evaluator 循环）
./harness/orchestrate.sh "你的需求"

# 最小两步分离（快速验证单个任务）
./harness/minimal-loop.sh "你的任务"

# 交互式：在 claude 会话中使用斜杠命令
/plan    — 展开需求规格
/sprint  — 执行下一个 sprint
/qa      — 执行 QA 评估
/fix     — 修复 QA 发现的问题
```

## 环境变量

```bash
MAX_ITERATIONS=5   # Generator-Evaluator 最大循环次数
PASS_THRESHOLD=7   # QA 通过最低分 (1-10)
PORT=3000          # 前端开发服务器端口
```
