# /fix — 根据 QA 报告修复问题

读取最新的 QA 报告，按优先级修复所有问题。

## 执行步骤

1. 读取 `artifacts/qa-report.md`
2. 提取所有 CRITICAL 和 HIGH 级别的 bug
3. 按优先级逐一修复：
   - 先修 CRITICAL（阻断主流程的 bug）
   - 再修 HIGH（影响主要功能）
   - 时间允许时修 MEDIUM
4. 每修复一个 bug，在 `artifacts/build-status.md` 中记录
5. Git commit: `fix: [bug描述]`

## 修复原则

- 不要为了修复一个 bug 引入新功能
- 修复后验证不会 break 其他功能
- 如果某个 bug 修复成本过高，记录原因并标记为 KNOWN_ISSUE

## 完成后

输出修复摘要，使用 /qa 重新测试。
