---
name: scratch-ir
description: Scratch .sb3 プロジェクトとインデントベース DSL テキスト(.dsb) の間を双方向変換する scratch-ir CLI を操作するためのスキル
---

# scratch-ir スキル

Scratch `.sb3` プロジェクトとインデントベース DSL テキスト(`.dsb`) の間を双方向変換する `scratch-ir` CLI を操作するためのスキルです。

## このスキルを追加する

このスキルを自分の Kilo 環境に追加するには、以下を実行してください。

```bash
npx skills add scratch-ir
# またはリポジトリを直接指定
npx skills add ryotagtagtag-wq/scratch-ir
```

スキルが追加されると、`scratch-ir` コマンドの操作方法や `.dsb` 形式の仕様が参照できるようになります。

## インストール

```bash
# ローカル開発
npm install
npm run build

# グローバルインストール（システムワイドで scratch-ir / sr コマンドを使う）
bash scripts/install.sh
# インストール後、scratch-ir または sr コマンドが使用可能になります
```

## コマンド

| コマンド | 説明 |
|---------|------|
| `scratch-ir import <input.sb3> -o <output.dsb>` | `.sb3` → `.dsb` 変換（AI 読み取り・編集用） |
| `scratch-ir export <input.dsb> -o <output.sb3>` | `.dsb` → `.sb3` 変換（Scratch で開ける決定論的出力） |
| `scratch-ir validate <file.dsb\|file.sb3>` | ファイルの構造検証 |
| `sr <サブコマンド>` | `scratch-ir` の短縮コマンド（同じ操作） |

### 使用例

```bash
# Scratch プロジェクトを IR テキストに変換
scratch-ir import project.sb3 -o project.dsb

# IR テキストを Scratch で開ける .sb3 に変換
scratch-ir export project.dsb -o project2.sb3

# 検証
scratch-ir validate project.dsb
scratch-ir validate project2.sb3

# 短縮コマンド sr も使用可能
sr import project.sb3 -o project.dsb
sr export project.dsb -o project2.sb3
```

## `.dsb` 形式

- インデント（2 スペース）でブロックの入れ子を表現
- ハットブロックはトップレベル、スタックブロックはインデントで子ブロック
- C ブロック（`if`/`forever`/`repeat` 等）は `end` で閉じる
- `else` は `if` の第 2 本体に切り替える
- 変数・リスト・マイブロック名は `[名前 v]` 形式（Scratch 互換）
- 複数スプライトの場合は `sprite "名前"` で区切る

```
when green flag clicked
  forever
    move 10 steps
    if <touching [edge v]?>
      turn 15 degrees
    end
  end
when this sprite clicked
  play sound [meow v] until done
```

## スクリプト

| スクリプト | 説明 |
|-----------|------|
| `npm run build` | tsup で `dist/` に ESM ビルド |
| `npm run typecheck` | `tsc --noEmit` で型チェック |
| `npm run lint` | `eslint src --ext .ts` でリンター実行 |
| `npm run test` | `vitest run` でテスト実行（往復テストなど） |

## 注意

- `dist/` はビルド生成物です。変更後は `npm run build` で再ビルドしてください。
- `npm publish` は `npm login` が必要です（2FA が有効な場合は OTP 認証も必要）。
- `sr` は `scratch-ir` と同じシェルスクリプトラッパーです。

Co-authored-by: kai <kai@ryopc.org>
