# Changelog

## 1.1.0 — 2026-12-15

### 日本語

グループを開く操作と、登録内容を確認する操作を分けました。グループ名を押すと一括で開き、隣の「一覧」を押すとページを読み込まずにURLを編集できます。

#### 新機能と改善

- グループを名前で検索できます。一覧では名前・URL・メモで絞り込み、検索結果だけを開けます。同時に開けるタブは40件です。
- 閲覧中に「☆ 保存」を押すと、現在のページのタイトルとURLを取り込み、保存先を選べます。ページ全体を読み直さずにURLが変わるサイトにも対応しました。
- 左右の矢印やマウスホイールでタブをスクロールできます。複数のタブをまとめて閉じる前には確認画面が出ます。

#### 主な修正

- グループ作成後に前のグループが選択されたままになる問題を修正しました。作成したグループに続けてURLを追加できます。
- 管理画面でアドレスを入力すると、ページが手前に表示されます。開いているURLは既存のタブを再利用し、一覧でタブを閉じても管理画面に留まります。
- 重複URLなどのエラーを入力欄の下に表示します。検索中や名前順の表示中は、意図しない並べ替えを防ぐため移動ボタンを無効にしました。
- ポート番号付きのドメイン、検索条件に別のURLを含むアドレス、BOM付きUTF-8のバックアップを読み込めるようにしました。
- 復旧時に正常な予備データを保持します。未対応の保存形式や読み込みエラーを検出した場合は、元のデータを上書きしません。

### English

You can now review a group without opening every page. Click the group name to open its links, or choose **一覧** (List) to edit them without loading any sites.

#### What's new

- Search groups by name. Within a group, filter by title, URL, or note and open only the matches. You can have up to 40 tabs open at once.
- Choose **☆ 保存** (Save) to capture the current page title and URL and pick a destination group. This also works when a site changes the URL without reloading the page.
- Scroll through tabs with the arrow buttons or the mouse wheel. BoxLinkBox asks for confirmation before closing multiple tabs at once.

#### Fixes

- Creating a group now selects it immediately, so your next link goes into the group you just created.
- Entering an address in the link manager brings the page into view. Reopening a URL switches to its existing tab. Closing a tab while managing links keeps the list visible.
- Duplicate URL errors appear below the input fields. Manual reordering is disabled when the list is filtered or sorted by name.
- BoxLinkBox now accepts domains with port numbers, addresses with another URL in the query string, and UTF-8 backups with a byte order mark.
- Recovery preserves the last good copy. An unsupported data format or a read error no longer causes the original data to be overwritten.

## 1.0.0 — 2026-10-09
- LinkNestからBoxLinkBoxを独立したオープンソース版として分離
- 名前、アイコン、ローカル保存先、内部プロトコルを変更
- 独自コード・素材にMIT Licenseを追加、第三者通知を保持
- Store識別情報とStore向けパッケージ・共通契約を除外
- 基本機能とJSON互換性を維持

### English

- Released BoxLinkBox as an independent MIT-licensed project based on LinkNest, with its own icon, data folder and internal protocol.
- Kept JSON backup compatibility and third-party notices. Removed Store packaging and identifiers.
