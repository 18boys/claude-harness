#!/bin/bash
# ============================================================
# minimal-loop.sh — 最小可行版：Generator + Evaluator 两步分离
# 用法: ./harness/minimal-loop.sh "你的任务描述"
#
# 适用场景：
#   - 单个功能/组件的快速迭代
#   - 不需要 Planner 展开规格的简单任务
#   - 验证 Generator-Evaluator 分离效果
# ============================================================

set -e

TASK="$1"
OUTPUT_DIR="artifacts/minimal"

RED='\033[0;31m'; GREEN='\033[0;32m'; CYAN='\033[0;36m'; NC='\033[0m'

if [ -z "$TASK" ]; then
  echo "用法: $0 \"任务描述\""
  echo "示例: $0 \"实现一个 React 登录表单，含验证逻辑\""
  exit 1
fi

mkdir -p "$OUTPUT_DIR"

echo -e "${CYAN}━━━ Step 1: Generator ━━━${NC}"
echo "任务: $TASK"
echo ""

# Generator：专注实现，明确告知不要自评
claude --print \
  "你是一个专注的工程师。请实现以下任务，输出完整可运行的代码。
不要进行任何自我评估或质量总结。只管交付最好的实现。

任务：$TASK

输出格式：
1. 文件结构说明
2. 每个文件的完整代码
3. 启动/运行方式" \
  > "$OUTPUT_DIR/implementation.md"

echo -e "${GREEN}✅ Generator 完成 → $OUTPUT_DIR/implementation.md${NC}"
echo ""

echo -e "${CYAN}━━━ Step 2: Evaluator (独立实例) ━━━${NC}"
echo ""

# Evaluator：独立实例，明确要求严格挑剔
claude --print \
  "你是一个严格的 Code Reviewer。你的工作是找问题，不是给好评。

以下是一个实现，请进行严格的代码评审：

原始任务：$TASK

实现内容：
$(cat "$OUTPUT_DIR/implementation.md")

请按以下格式输出评审结果：

OVERALL_SCORE: [1-10]

## 优点
[客观列出]

## 问题（按严重程度）
### CRITICAL
- [问题 + 修复建议]

### HIGH
- [问题 + 修复建议]

### MEDIUM / LOW
- [问题 + 修复建议]

## 必须修改的代码
[给出具体的修改建议，附代码片段]" \
  > "$OUTPUT_DIR/review.md"

echo -e "${GREEN}✅ Evaluator 完成 → $OUTPUT_DIR/review.md${NC}"
echo ""

# 提取分数
SCORE=$(grep -oP "OVERALL_SCORE:\s*\K[0-9]+" "$OUTPUT_DIR/review.md" 2>/dev/null | head -1 || echo "N/A")

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  评审得分: $SCORE / 10"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📄 实现文件: $OUTPUT_DIR/implementation.md"
echo "📋 评审报告: $OUTPUT_DIR/review.md"
echo ""
echo "--- 评审摘要 ---"
head -40 "$OUTPUT_DIR/review.md"
