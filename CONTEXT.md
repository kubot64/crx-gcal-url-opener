# Domain Glossary

## Calendar Event
Google Calendar API から取得するイベント。all-day イベントは除外し、`dateTime` を持つ時刻指定イベントのみ扱う。

## Meeting URL
カレンダーイベントから抽出するビデオ会議の URL。Zoom, Teams, WebEx, Chime, Lark, Slack Huddle, Google Meet の 8 パターンに対応。抽出優先度: description 内 URL > conferenceData > hangoutLink。

## Scheduler
カレンダーイベント一覧と現在のアラーム状態から、適用すべきパッチ（upsert / remove）を計算する純粋ロジック。Chrome API には依存しない。

## Patch
Scheduler が出力するアクション記述子。`upsert`（アラーム作成/更新 + イベント永続化）と `remove`（アラーム削除 + イベント削除）の 2 種。upsert には Meet URL 書き換え済みの ScheduledEvent と再通知フラグを含む。

## Re-notification (再通知)
イベントの開始時刻または Meeting URL が変更された場合、既に開いた URL を再度開く仕組み。opened フラグをリセットすることで実現する。判定は Scheduler が行い、storage は永続化のみ担当する。

## ScheduledEvent
アラーム発火時にタブを開くために storage に永続化するイベント情報。id, title, startsAt, endsAt, url を持つ。

## Opened Flag
Meeting URL を既に開いたかどうかを追跡するフラグ。アラーム発火時に二重オープンを防ぐ。Re-notification 条件を満たすとリセットされる。
