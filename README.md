# scratch-IR

Bidirectional compiler between Scratch `.sb3` projects and the indent-based `.dsb` intermediate representation (IR), designed for AI-friendly reading and editing of Scratch projects.

## Install

### ローカル開発
```bash
npm install
npm run build
```

### グローバルインストール（システムワイドで `scratch-ir` / `sr` コマンドを使う）
```bash
npm install -g scratch-ir
# または GitHub から直接
npm install -g github:ryotagtagtag-wq/scratch-ir
```

インストール後、`scratch-ir` または `sr` コマンドが使用可能になります。


## このスキルを Kilo に追加する

このスキルを自分の Kilo 環境に追加するには、以下を実行してください。

```bash
# リポジトリを直接指定
npx skills add ryotagtagtag-wq/scratch-ir
```

スキルが追加されると、`scratch-ir` コマンドの操作方法や `.dsb` 形式の仕様が参照できるようになります。

## CLI

```
scratch-ir import <input.sb3> -o <output.dsb>
scratch-ir export <input.dsb> -o <output.sb3>
scratch-ir validate <file.dsb|file.sb3>
# または短縮コマンド sr
sr import <input.sb3> -o <output.dsb>
sr export <input.dsb> -o <output.sb3>
sr validate <file.dsb|file.sb3>
```

Examples:

```bash
# Scratch project -> editable IR text
scratch-ir import project.sb3 -o project.dsb

# Edit project.dsb, then back to a Scratch-runnable .sb3
scratch-ir export project.dsb -o project2.sb3

# Validate a file
scratch-ir validate project.dsb
```

## `.dsb` format

- Indentation (2 spaces) expresses block nesting.
- Hat blocks are top-level; stack blocks follow indented under a hat or C-block.
- C-blocks (`forever`, `repeat`, `if`, `if/else`, `repeat until`) close with `end`.
- `else` switches an `if` to its second body.
- Variable/list/myth-block references use `[名前 v]` Scratch-compatible form.

```
when green flag clicked
  forever
    move 10 steps
    if <touching [edge v]?>
      turn 15 degrees
    end
  end
```

## Scripts

- `npm run build` — bundle with tsup
- `npm run test` — run vitest
- `npm run lint` — run eslint
- `npm run typecheck` — run tsc --noEmit
- `npm run dev` — tsup watch mode

## Repository

Types: `src/types/sb3-types.ts` (Scratch `project.json` schema + Zod validation), `src/types/ir-types.ts` (flat IR block graph).

Parser: `src/parser/index.ts` (indent-based `.dsb` <-> IR), `src/parser/opcodes.ts` (opcode render/parse registry), `src/parser/format.ts` (shared helpers).

Codecs: `src/codec/sb3.ts` (deterministic .sb3 ZIP import/export), `src/codec/normalize.ts` (SB3 -> flat IR), `src/codec/build-project-json.ts` (flat IR -> SB3 `project.json`).

CLI: `src/cli/index.ts` (commander-based import/export/validate).
