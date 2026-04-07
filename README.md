# Claude Code Harness

**Planner → Generator ←→ Evaluator** 自动化编程循环

受 Anthropic 工程博客 [Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps) 启发。

---

## 前置要求

```bash
# 安装 Claude Code
npm install -g @anthropic-ai/claude-code

# 验证安装
claude --version
```

---

## 快速开始

### 方式 1：全自动运行（推荐）

```bash
# 1. 进入你的项目目录
cd your-project

# 2. 复制 harness 文件
cp -r path/to/claude-harness/.claude .
cp -r path/to/claude-harness/harness .
cp path/to/claude-harness/CLAUDE.md .

# 3. 给脚本执行权限
chmod +x harness/orchestrate.sh harness/minimal-loop.sh
chmod +x .claude/hooks/*.sh

# 4. 运行
./harness/orchestrate.sh "构建一个带用户认证的任务管理系统"
```

### 方式 2：最小两步分离（快速验证）

```bash
./harness/minimal-loop.sh "实现一个 React 登录表单，含邮箱验证"
```

### 方式 3：交互式斜杠命令

```bash
# 进入 Claude Code 交互模式
claude

# 使用斜杠命令
> /plan 构建一个博客系统，支持 Markdown 编辑和标签分类
> /sprint
> /qa
> /fix
> /sprint  # 继续下一个 sprint
```

---

## 目录结构

```
你的项目/
├── .claude/
│   ├── commands/
│   │   ├── plan.md      # /plan 命令
│   │   ├── sprint.md    # /sprint 命令
│   │   ├── qa.md        # /qa 命令
│   │   └── fix.md       # /fix 命令
│   ├── hooks/
│   │   ├── on-file-write.sh   # 文件写入后触发
│   │   ├── on-session-end.sh  # Session 结束后触发
│   │   └── on-bash-pre.sh     # Bash 命令前安全检查
│   └── settings.json    # Hooks 配置
├── harness/
│   ├── orchestrate.sh   # 主控脚本（全自动）
│   ├── minimal-loop.sh  # 最小两步分离脚本
│   └── prompts/
│       ├── planner.md   # Planner Agent prompt
│       ├── generator.md # Generator Agent prompt
│       └── evaluator.md # Evaluator Agent prompt
├── artifacts/           # Agent 间通信（自动创建）
│   ├── spec.md          # Planner 输出的产品规格
│   ├── sprint-contract.md
│   ├── build-status.md
│   ├── qa-report.md
│   └── summary.md
└── CLAUDE.md            # 项目规则 + Agent 角色定义
```

---

## 配置选项

### 环境变量

```bash
# 修改默认参数
export MAX_ITERATIONS=8    # 最大迭代次数（默认 5）
export PASS_THRESHOLD=8    # QA 通过最低分（默认 7，范围 1-10）
export PORT=3001           # 前端端口（默认 3000）

./harness/orchestrate.sh "你的需求"
```

### 开启自动 QA 模式

```bash
# 创建这个文件后，Session 结束时会自动触发 Evaluator
touch artifacts/.auto-qa-enabled

# 关闭自动 QA
rm artifacts/.auto-qa-enabled
```

---

## 工作原理

```
用户一句话需求
      ↓
  [Planner]
  展开为完整规格 + sprint 计划
      ↓
  [Generator]  ←──────────────┐
  按规格实现代码               │
      ↓                       │
  [Evaluator]                 │
  像真实用户一样测试           │
  严格评分 (1-10)             │
      ↓                       │
  PASS? ─── NO ──── 反馈 bug ─┘
    │
   YES
    ↓
  完成！
```

**关键设计决策：**

1. **Generator 和 Evaluator 永远是独立实例** — 避免"自评偏差"（模型给自己打高分）

2. **文件通信而非交互** — Agent 通过 `artifacts/` 目录传递状态，支持异步、可中断、可审查

3. **Sprint Contract** — 编码前先协商"完成"的定义，避免规格歧义导致的反复返工

4. **只在真正需要时停下来** — 95% 的技术决策由 Agent 自主完成，只有破坏性操作需要人工确认

---

## 调试技巧

```bash
# 查看 Hook 日志
tail -f artifacts/.hook-log.txt

# 查看最新 QA 报告
cat artifacts/qa-report.md

# 查看所有产物
ls -la artifacts/

# 中途重启（保留规格，重新执行 Generator-Evaluator 循环）
rm artifacts/build-status.md artifacts/qa-report.md
./harness/orchestrate.sh "$(cat artifacts/spec.md | head -5)"
```

---

## 常见问题

**Q: 脚本执行报 "claude: command not found"**
```bash
npm install -g @anthropic-ai/claude-code
# 或
export PATH="$PATH:$(npm root -g)/.bin"
```

**Q: QA 报告没有 OVERALL_SCORE**

检查 Evaluator prompt 是否正确加载：
```bash
cat harness/prompts/evaluator.md | head -5
```

**Q: 想跳过 Planner，直接用自己写的规格**

```bash
# 手动写规格
cat > artifacts/spec.md << 'EOF'
# 你的产品规格
...
EOF

# 直接运行 Generator-Evaluator 循环（跳过 Planner）
# 在 orchestrate.sh 中注释掉 run_planner 这行
```

---

## 参考资料

- [Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [Claude Code 文档](https://docs.anthropic.com/claude-code)
