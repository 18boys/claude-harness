#!/bin/bash
# Hook: 文件写入后触发
# 用于记录 Agent 的文件操作，方便 debug

TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
LOG_FILE="artifacts/.hook-log.txt"

mkdir -p artifacts

echo "[$TIMESTAMP] FILE_WRITE hook triggered" >> "$LOG_FILE"

# 如果 Generator 写入了 build-status.md，记录里程碑
if echo "$CLAUDE_TOOL_INPUT" | grep -q "build-status" 2>/dev/null; then
  echo "[$TIMESTAMP] 📦 build-status.md updated — Generator may have finished a sprint" >> "$LOG_FILE"
fi
