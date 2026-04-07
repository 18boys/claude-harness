#!/bin/bash
# Hook: Claude Code session 结束时触发
# 可在这里自动触发下一步（如自动 QA）

TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
LOG_FILE="artifacts/.hook-log.txt"

mkdir -p artifacts
echo "[$TIMESTAMP] SESSION_END hook triggered" >> "$LOG_FILE"

# 检查是否处于自动 QA 模式
if [ -f "artifacts/.auto-qa-enabled" ] && [ -f "artifacts/build-status.md" ]; then
  echo "[$TIMESTAMP] Auto QA mode enabled, triggering evaluator..." >> "$LOG_FILE"

  # 自动触发 Evaluator（仅在 build-status 存在且已更新时）
  BUILD_MODIFIED=$(stat -c %Y artifacts/build-status.md 2>/dev/null || echo 0)
  NOW=$(date +%s)
  DIFF=$((NOW - BUILD_MODIFIED))

  if [ "$DIFF" -lt 300 ]; then  # 5分钟内刚更新过
    echo "[$TIMESTAMP] Running auto QA..." >> "$LOG_FILE"
    claude --print \
      --system-prompt "$(cat harness/prompts/evaluator.md 2>/dev/null || echo '你是严格的QA工程师')" \
      "请测试 http://localhost:3000 并输出 QA 报告" \
      >> artifacts/qa-report.md 2>&1 &
    echo "[$TIMESTAMP] Auto QA launched (PID: $!)" >> "$LOG_FILE"
  fi
fi
