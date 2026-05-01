# Founder Radar

日本の未調達起業家候補を発掘・スコアリング・レビューするWebアプリ。

## ローカル起動

### 必要条件

- Node.js 20+
- Playwright用ブラウザ (X scraping時のみ)

### セットアップ

```bash
# 1. 依存インストール
npm install

# 2. DBスキーマ適用
npm run db:push

# 3. サンプルデータ投入 (任意)
npm run db:seed

# 4. 開発サーバー起動
npm run dev
```

http://localhost:3000 にアクセス → 自動的に `/inbox` にリダイレクト

---

## 収集の実行

### UIから実行

Inbox画面右上の「Connpass 収集」「X 収集」ボタン。
事前に Strategy Console でアクティブな戦略を1つ以上作成しておくこと。

### コマンドラインから実行

```bash
# Connpass収集 (デフォルト)
npm run collect

# X収集 (要: npx playwright install chromium)
npm run collect:x

# 特定の戦略IDを指定
npm run collect -- connpass <strategyId>
```

### Cron設定例 (毎日深夜2時)

```cron
0 2 * * * cd /path/to/founder-radar && npm run collect >> logs/collect.log 2>&1
0 3 * * * cd /path/to/founder-radar && npm run collect:x >> logs/collect.log 2>&1
```

---

## 機能

| ページ | URL | 内容 |
|--------|-----|------|
| Inbox | `/inbox` | 候補一覧・スコア・クイックレビュー |
| Detail | `/candidates/:id` | プロフィール・スコア詳細・レビュー |
| Strategy | `/strategy` | 収集戦略の作成・編集 |
| Dashboard | `/dashboard` | 収集統計・レビュー分布 |
| History | `/history` | レビュー履歴 |

---

## 収集ソース

### Connpass (推奨・安定)

公式APIを使用。イベント参加者のプロフィールを収集。
Strategy で `source: connpass` を選択。

### X (軽量スクレイピング)

Playwright (headless Chrome) で公開プロフィールを取得。
初回のみブラウザインストールが必要:

```bash
npx playwright install chromium
```

Strategy で `source: x` を選択。

---

## スコアリング

| 特徴量 | デフォルト重み |
|--------|--------------|
| 技術キーワード数 | 5.0 |
| 起業家キーワードヒット | 10.0 |
| ハッカソン参加数 | 8.0 |
| GitHub有り | 10.0 |
| 最近の投稿数 (÷10) | 3.0 |
| 市場マッチ (乗数) | 15.0 |
| 除外キーワードヒット | 失格 |

レビューが累計20件を超えるたびにフィードバック学習が走り、重みが自動調整される。

---

## コスト試算

| 項目 | 月額 |
|------|------|
| Hetzner CX22 VPS | ~700円 |
| 外部API | 0円 |
| **合計** | **~700円** |

---

## ディレクトリ構成

```
.
├── app/                    # Next.js App Router (UI + API)
│   ├── api/               # API routes
│   ├── inbox/             # 候補一覧
│   ├── candidates/[id]/   # 候補詳細
│   ├── strategy/          # 戦略設定
│   ├── dashboard/         # ダッシュボード
│   └── history/           # レビュー履歴
├── collectors/            # データ取得層 (差し替え可能)
├── normalizers/           # 正規化層
├── scorer/                # スコアリング
├── ranker/                # ランキング
├── feedback/              # フィードバック学習
├── lib/                   # DB client, pipeline
├── prisma/                # schema + seed
└── scripts/               # 手動収集スクリプト
```
