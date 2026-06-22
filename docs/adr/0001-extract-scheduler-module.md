# ADR-0001: Extract Scheduler module from background.ts

## Status
Accepted

## Context
background.ts はコードベースで最も複雑なモジュール（225行）だが、テストがゼロだった。インターフェースが Chrome のイベントリスナー（onMessage, onAlarm）そのものであるため、テストには Chrome ランタイム全体のモックが必要だった。

加えて以下の問題があった:
- `add` と `update` のパッチ適用が約20行の重複コード
- storage.ts の `upsertEvent` にスケジューリング判断（再通知ルール）が漏れていた
- `calendar.ts` の `conferenceData` が `any` 型で型安全性がなかった

## Decision
純粋なスケジューリングロジックを `src/scheduler.ts` に抽出する。

### reconcile インターフェース
```ts
reconcile(
  allEvents: CalendarAPIResponse[],
  currentAlarms: Map<string, { scheduledTime: number }>,
  openedIds: Set<string>,
  existingEvents: Map<string, ScheduledEvent>,
  email: string,
  config: Config
): { patches: Patch[], badgeCount: number }
```

### Patch 型
```ts
type Patch =
  | { type: "upsert"; id: string; when: number; event: ScheduledEvent; resetOpened: boolean }
  | { type: "remove"; id: string }
```

### 設計判断の詳細
- `add` / `update` を `upsert` に統合。`update` 固有の `alarms.clear` は background.ts 側で既存アラームの有無を見て判断する
- `noChange` は返さない（フィルタするだけなので最初から出力しない）
- `when` は `number`（ミリ秒エポック）。Date → getTime() の変換を caller に押し付けない
- Meet URL の authuser 書き換えは reconcile 内で行い、Patch の event.url に反映済みの状態で返す
- 再通知判定（opened フラグリセット）は reconcile が既存イベントと比較して `resetOpened` フラグで指示する
- 引数は6つ。オブジェクトにまとめない（全て異なる型で間違えにくい、呼び出し元は1箇所のみ）
- storage.ts に `resetOpened(id)` を追加、`upsertEvent` から比較ロジックを削除
- calendar.ts に `ConferenceData` / `ConferenceEntryPoint` 型を追加、`any` を排除

## Consequences
- Scheduler のロジックは全て純粋関数として単体テスト可能になる
- background.ts は Chrome API のグルーコード（アダプター）に専念する
- storage.ts は純粋な CRUD になり、ドメイン知識を持たない
- calendar.ts のアダプター境界が型安全になる
