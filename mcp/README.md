# 月账本地 MCP Server（方案一：GitHub 私有库同步 + 本机 stdio）

- **纯本机 `stdio` 通信**：不监听任何网络端口，不暴露公网服务。
- **数据与代码彻底分离**：前端网页托管在公开仓库的 GitHub Pages，个人账本数据保存在私有仓库 `2yzc7y4kvp-maker/jizhang-data/ledger.json`。
- **Token 安全**：绝不写入仓库代码，也绝不包含在导出备份中。

---

## 一、手机端开启云同步（一次性操作）

1. 在 GitHub 打开 [Fine-grained Personal Access Tokens](https://github.com/settings/personal-access-tokens/new)：
   - **Repository access**：选 `Only select repositories` → 只勾选 **`jizhang-data`**（私有库）；
   - **Repository permissions** → **Contents**：选 **`Read and write`**；
   - 生成并复制 `github_pat_...` 开头的 Token。
2. 在手机打开 https://2yzc7y4kvp-maker.github.io/jizhang/ → 底部「**设置**」→「**云同步（GitHub 私有库）**」→ 点「**配置**」：
   - 开启「自动云同步」
   - 私有仓库保持 `2yzc7y4kvp-maker/jizhang-data`
   - 粘贴刚才生成的 Token → 点「**保存并立即同步**」。

> Token 仅保存在你手机浏览器的本地存储（独立于账本数据），不会上传到代码仓库。

---

## 二、电脑端接入本地 MCP（Antigravity / Claude Desktop / Cursor / Codex）

本机已登录 `gh` CLI 时，MCP Server 会自动调用 `gh auth token` 获取私有仓库访问凭据，无需明文保存 Token；也可通过环境变量 `JIZHANG_GITHUB_TOKEN` 指定。

### MCP 配置示例

```json
{
  "mcpServers": {
    "jizhang": {
      "command": "C:\\Users\\hjx66\\AppData\\Local\\CodexDreamSkin\\hiyuki-launcher-runtime\\runtime\\node\\node.exe",
      "args": [
        "C:\\Users\\hjx66\\.gemini\\antigravity\\scratch\\jizhang\\mcp\\server.js"
      ],
      "env": {
        "JIZHANG_GITHUB_REPO": "2yzc7y4kvp-maker/jizhang-data",
        "JIZHANG_LEDGER_PATH": "ledger.json"
      }
    }
  }
}
```

---

## 三、支持的工具清单

| 工具名 | 作用 |
|---|---|
| `get_month_summary` | 查询月度生活费、预算剩余、每日可用、三大类分布、储值卡与心愿单 |
| `list_transactions` | 按月/大类/关键词查询账单（区分生活费与不计生活费的刷卡消费） |
| `quick_add` | 自然语言快速记账（拆单、充值计入生活费、刷卡记账单不扣生活费、心愿攒钱） |
| `add_transaction` | 精确添加一笔生活费或储值卡刷卡消费 |
| `card_recharge` | 储值卡充值（计入生活费 + 加卡余额） |
| `card_reconcile` | 校准储值卡余额（仅对平余额，不重复计生活费） |
| `update_transaction` | 修改单笔账单（同步联动储值卡余额） |
| `delete_transaction` | 删除单笔账单（强制 `confirm: true`，同步退回/扣回卡余额） |
| `wish_save` | 心愿攒一笔或转入某月未用完生活费（超额不扣） |

> 安全约束：不提供任何“清空账本”工具；每次写入在 GitHub 私有仓库都会自动保留 Git 提交历史，可随时回滚。

> 记账口径：`initialize` 会随 `instructions` 下发《月账》完整记账规则（预算只按日常生活费；三大类与具体备注；储值卡充值计生活费、刷卡不计；大额/订阅/心愿攒钱不计；超额结余按 0、永不倒扣心愿单）。客户端重启后重新连接即可拿到最新规则。
