# 月账

一个离线可用的单文件记账 App —— 手机浏览器打开就能用，不联网、不注册，数据只存在浏览器本地（`localStorage`）。

- **在线地址**：https://2yzc7y4kvp-maker.github.io/jizhang/（静态页面，账单数据仅存于各自设备浏览器本地，不会上传到 GitHub）
- **离线单文件**：本地直接打开 `记账.html` / `index.html` 也能用。
- 没有云端账号：换浏览器 / 清缓存 = 空账本，记得用设置里的「导出备份 / 恢复备份」搬家。

## 功能

- **首页预算**：中文月份切换、剩余预算主数字、进度条、每日可用、待扣订阅、KFC 换算
- **快速记账**：自然语言输入并支持自动拆单（例如：`晚饭 35 零食 12`），保留「详细记账」完整表单
- **账单**：紧凑单行布局，支持按月切换与大额 / 支付方式筛选，点击编辑或删除
- **订阅**：月度 / 季度 / 年度，按天均摊到每个月；扣款日按周期起始日
- **统计**：总支出 / 日均、订阅均摊、异常提醒、支付方式占比、分类前六、总结文字、封存
- **设置**：底部独立 Tab，统一管理月度预算、KFC 换算单价、大额阈值、JSON 导出/恢复备份、CSV 导出
- 浅色 / 深色墨绿主题跟随系统

## 目录

| 文件 | 说明 |
|---|---|
| `记账.html` / `index.html` | 构建出来的单文件 App（`index.html` 供 GitHub Pages 根路径使用） |
| `src/core.js` | 纯逻辑：日期、摊销、统计、预算、快速记账解析、总结文字、数据指纹 |
| `src/app.js` | 界面与交互（hash 路由） |
| `src/style.css` | 样式（墨绿极简浅色 / 深色） |
| `src/index.template.html` | HTML 模板 |
| `build.js` | 把 src 内联成单文件，`node build.js` |
| `test/core.test.js` | 逻辑单测 69 条 |
| `test/ui.test.js` | Edge + CDP 真点击测试 38 条（Windows） |
| `shots/` | UI 截图 |
| `使用说明.md` | 完整使用说明 |

## 自己改

```bash
node build.js            # 重新生成 记账.html 和 index.html
node test/core.test.js   # 69 条逻辑测试
node test/ui.test.js     # 需要 Edge（Windows），38 条
```

详细用法、订阅口径、数据备份见 [使用说明.md](使用说明.md)。
