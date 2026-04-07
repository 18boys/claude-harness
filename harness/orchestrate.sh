#!/bin/bash
# ============================================================
# orchestrate.sh — Planner → Generator ←→ Evaluator 主控脚本
# 用法: ./harness/orchestrate.sh "你的需求描述"
# ============================================================
set -e

CONTINUE_MODE=false
if [ "$1" = "--continue" ] || [ "$1" = "-c" ]; then
  CONTINUE_MODE=true
  shift
fi

PROMPT="${1:-}"
MAX_ITERATIONS="${MAX_ITERATIONS:-3}"
PASS_THRESHOLD="${PASS_THRESHOLD:-7}"
PORT="${PORT:-3000}"
ARTIFACTS_DIR="artifacts"

# ── 颜色输出 ─────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

log_info()    { echo -e "${BLUE}ℹ️  $1${NC}"; }
log_success() { echo -e "${GREEN}✅ $1${NC}"; }
log_warn()    { echo -e "${YELLOW}⚠️  $1${NC}"; }
log_error()   { echo -e "${RED}❌ $1${NC}"; }
log_step()    { echo -e "\n${CYAN}━━━ $1 ━━━${NC}"; }

# ── 前置检查 ─────────────────────────────────────────────────
check_dependencies() {
  if ! command -v claude &> /dev/null; then
    log_error "未找到 claude 命令。请先安装 Claude Code: npm install -g @anthropic-ai/claude-code"
    exit 1
  fi

  if [ "$CONTINUE_MODE" = true ]; then
    if [ ! -f "$ARTIFACTS_DIR/spec.md" ]; then
      log_error "--continue 模式需要已存在的 artifacts/spec.md，但未找到"
      exit 1
    fi
    log_info "--continue 模式：跳过 Planner，使用已有 spec.md"
    # 从 spec.md 恢复 PROMPT 摘要（仅用于日志显示）
    PROMPT="$(head -1 "$ARTIFACTS_DIR/spec.md" | sed 's/^# //')"
  elif [ -z "$PROMPT" ]; then
    log_error "请提供需求描述"
    echo "用法: $0 \"你的需求描述\""
    echo "      $0 --continue        # 跳过 Planner，继续已有 spec.md"
    echo "示例: $0 \"构建一个带用户认证的任务管理系统\""
    exit 1
  fi
}

# ── 初始化 artifacts ─────────────────────────────────────────
init_artifacts() {
  mkdir -p "$ARTIFACTS_DIR"
  rm -f "$ARTIFACTS_DIR"/*.md  # 清理上次运行的产物

  cat > "$ARTIFACTS_DIR/build-status.md" << 'EOF'
# Build Status
Status: NOT_STARTED
EOF

  log_info "Artifacts 目录初始化完成"
}

# ── Step 1: Planner ──────────────────────────────────────────
run_planner() {
  log_step "Step 1: Planner — 展开需求规格"

  claude --print \
    --system-prompt "$(cat harness/prompts/planner.md)" \
    "请将以下需求展开为完整的产品规格和 sprint 计划：

$PROMPT" \
    > "$ARTIFACTS_DIR/spec.md"

  if [ ! -s "$ARTIFACTS_DIR/spec.md" ]; then
    log_error "Planner 输出为空，退出"
    exit 1
  fi

  log_success "规格文档已生成: artifacts/spec.md"
  echo ""
  echo "--- 生成的产品规格预览 ---"
  head -30 "$ARTIFACTS_DIR/spec.md"
  echo "..."
  echo ""
}

# ── Step 2: Generator + Evaluator 循环 ───────────────────────
run_generator_evaluator_loop() {
  log_step "Step 2: Generator ←→ Evaluator 迭代循环"

  local iteration=1
  local qa_passed=false
  local dev_pid=""

  while [ "$iteration" -le "$MAX_ITERATIONS" ] && [ "$qa_passed" = false ]; do
    echo ""
    log_info "🔄 Iteration $iteration / $MAX_ITERATIONS"

    # ── Generator ────────────────────────────────────────────
    log_info "⚙️  Running Generator..."

    local context=""
    if [ -f "$ARTIFACTS_DIR/qa-report.md" ] && [ "$iteration" -gt 1 ]; then
      context="## 上一轮 QA 反馈（必须修复以下问题）：
$(cat "$ARTIFACTS_DIR/qa-report.md")

---

"
    fi

    claude --print --dangerously-skip-permissions \
      --system-prompt "$(cat harness/prompts/generator.md)" \
      "${context}## 产品规格
$(cat "$ARTIFACTS_DIR/spec.md")

## 当前任务
这是第 $iteration 轮构建。请按规格实现所有功能。" \
      > "$ARTIFACTS_DIR/build-status.md"

    log_success "Generator 完成"

    # ── 启动 Dev Server ───────────────────────────────────────
    # 动态查找 package.json（排除 node_modules），取第一个
    local pkg_json
    pkg_json=$(find . -name "package.json" \
      -not -path "*/node_modules/*" \
      -not -path "./harness/*" \
      -not -path "./artifacts/*" \
      -maxdepth 4 | head -1)

    if [ -n "$pkg_json" ]; then
      local pkg_dir
      pkg_dir=$(dirname "$pkg_json")
      log_info "启动开发服务器 (目录: $pkg_dir)..."
      # 杀掉上一轮的 dev server
      if [ -n "$dev_pid" ]; then
        kill "$dev_pid" 2>/dev/null || true
        sleep 2
      fi
      (cd "$pkg_dir" && npm run dev) &
      dev_pid=$!
      log_info "等待服务启动 (8秒)..."
      sleep 8
    else
      log_warn "未找到 package.json，跳过 dev server 启动"
    fi

    # ── Evaluator (新实例，避免自评偏差) ─────────────────────
    log_info "🔍 Running Evaluator (独立实例)..."

    claude --print --dangerously-skip-permissions \
      --system-prompt "$(cat harness/prompts/evaluator.md)" \
      "## 产品规格（验收依据）
$(cat "$ARTIFACTS_DIR/spec.md")

## Generator 构建报告
$(cat "$ARTIFACTS_DIR/build-status.md")

## 任务
请访问 http://localhost:$PORT，像真实用户一样完整测试应用，
然后按规格进行严格评分。" \
      > "$ARTIFACTS_DIR/qa-report.md"

    log_success "Evaluator 完成"

    # ── 解析 QA 结果 ──────────────────────────────────────────
    local score
    score=$(grep -oP "OVERALL_SCORE:\s*\K[0-9]+" "$ARTIFACTS_DIR/qa-report.md" 2>/dev/null | head -1 || echo "0")
    local pass_flag
    pass_flag=$(grep -oP "PASS:\s*\K(YES|NO)" "$ARTIFACTS_DIR/qa-report.md" 2>/dev/null | head -1 || echo "NO")

    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  Iteration $iteration 结果"
    echo "  Score: $score / 10"
    echo "  Pass:  $pass_flag"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

    if [ "$pass_flag" = "YES" ] || [ "${score:-0}" -ge "$PASS_THRESHOLD" ]; then
      qa_passed=true
      log_success "QA 通过！停止迭代。"
    else
      log_warn "QA 未通过，进行下一轮迭代..."
      echo ""
      echo "--- QA 主要问题 ---"
      grep -A 20 "## 发现的 Bug" "$ARTIFACTS_DIR/qa-report.md" | head -25 || true
      echo ""
    fi

    iteration=$((iteration + 1))
  done

  # 清理 dev server
  if [ -n "$dev_pid" ]; then
    kill "$dev_pid" 2>/dev/null || true
  fi

  if [ "$qa_passed" = false ]; then
    log_warn "已达到最大迭代次数 ($MAX_ITERATIONS)，停止。请查看 artifacts/qa-report.md"
  fi
}

# ── 生成最终报告 ──────────────────────────────────────────────
generate_summary() {
  log_step "生成最终报告"

  cat > "$ARTIFACTS_DIR/summary.md" << EOF
# Harness 执行报告
生成时间: $(date)
原始需求: $PROMPT

## 产物文件
- artifacts/spec.md         — 产品规格
- artifacts/build-status.md — 最终构建状态
- artifacts/qa-report.md    — 最终 QA 报告

## QA 最终结论
$(grep -E "OVERALL_SCORE:|PASS:" "$ARTIFACTS_DIR/qa-report.md" 2>/dev/null || echo "无 QA 数据")
EOF

  log_success "报告已写入: artifacts/summary.md"
}

# ── Main ──────────────────────────────────────────────────────
main() {
  echo ""
  echo -e "${CYAN}╔════════════════════════════════════════╗${NC}"
  echo -e "${CYAN}║   Claude Code Harness Orchestrator     ║${NC}"
  echo -e "${CYAN}║   Planner → Generator ←→ Evaluator    ║${NC}"
  echo -e "${CYAN}╚════════════════════════════════════════╝${NC}"
  echo ""
  log_info "需求: $PROMPT"
  log_info "最大迭代: $MAX_ITERATIONS | 通过阈值: $PASS_THRESHOLD/10"
  echo ""

  check_dependencies
  if [ "$CONTINUE_MODE" = true ]; then
    log_info "继续模式：保留已有 artifacts，直接进入 Generator 循环"
  else
    init_artifacts
    run_planner
  fi
  run_generator_evaluator_loop
  generate_summary

  echo ""
  log_success "🎉 Harness 执行完毕！"
  echo ""
  echo "查看报告: cat artifacts/summary.md"
  echo "查看规格: cat artifacts/spec.md"
  echo "查看 QA:  cat artifacts/qa-report.md"
}

main
