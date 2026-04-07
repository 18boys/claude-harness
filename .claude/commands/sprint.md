# /sprint — 执行下一个 Sprint

读取 `artifacts/spec.md`，找到下一个未完成的 sprint 并执行。

## 执行流程

### Phase 1: Sprint Contract（编码前）
1. 读取 `artifacts/spec.md` 确定下一个 sprint
2. 将 Sprint Contract 写入 `artifacts/sprint-contract.md`：
   - 本次实现的功能列表
   - 具体的验收测试用例（对应规格验收标准）
   - 不在本次范围内的功能
3. 等待确认（或在 `artifacts/.auto-qa-enabled` 文件存在时自动继续）

### Phase 2: Implementation
1. 按 contract 实现所有功能
2. 确保 `npm run dev` 可正常启动
3. 运行 `npm test`（如有测试）
4. Git commit: `feat: sprint [N] - [sprint名称]`

### Phase 3: Self-check
1. 检查所有 contract 中的验收标准是否满足
2. 更新 `artifacts/build-status.md`

## 规则
- 遇到技术选择，自己决定，写入 build-status.md 的决策记录
- 不要在编码中途停下来询问
- 只有需要删除数据或修改权限时才停下来请求确认
