#!/bin/bash
# Hook: Bash 命令执行前触发
# 用于记录 Agent 执行的命令，方便 debug 和安全审计

TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
LOG_FILE="artifacts/.hook-log.txt"

mkdir -p artifacts
echo "[$TIMESTAMP] BASH_PRE: $CLAUDE_TOOL_INPUT" >> "$LOG_FILE"

# 安全检查：阻止危险命令（可根据需要扩展）
DANGEROUS_PATTERNS=("rm -rf /" "dd if=" ":(){ :|:& };:")

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$CLAUDE_TOOL_INPUT" | grep -qF "$pattern" 2>/dev/null; then
    echo "[$TIMESTAMP] ⚠️  BLOCKED dangerous command: $pattern" >> "$LOG_FILE"
    echo "BLOCKED: 检测到危险命令模式" >&2
    exit 1
  fi
done
