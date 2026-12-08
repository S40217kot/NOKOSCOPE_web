# NOKOSCOPE

給食を食べた人数、料理ごとの残食、未配膳の余りを記録し、献立や曜日ごとの傾向を振り返る「給食の観察ノート」です。このプロジェクトは全国情報教育コンテスト（全情コン）の審査員が登録なしで操作できる独立した静的体験版です。

学校向け本体は認証、学校・クラス・担当者の管理、サーバー保存を備えます。体験版は一つの架空クラスから始まり、記録と写真を利用中のブラウザに保存します。画面上のスコアは観察の手がかりです。架空データによる集計を残食削減の実績として扱うことはできません。

## 起動とビルド

Node.js 24 と npm を用意し、このディレクトリで次を実行します。

```sh
npm ci
npm run dev
```

ターミナルに表示されたローカルURLを開きます。最初はダッシュボードの「最近の給食記録」から料理ごとのスコアを確認できます。新しい日の入力は「献立管理」で料理を保存し、「この日の給食記録」から人数・残食・写真を登録します。

```sh
npm run typecheck
npm run build
npm run preview
```

プレビュー用のURLで仕上がりを確認できます。配信するファイルは `dist/` にまとまります。ビルド後は静的HTTPサーバーのみで動作します。Vite の相対ベース `./` とハッシュによる画面遷移を採用しているため、リポジトリ配下の `/NOKOSCOPE_web/#analysis` などを直接開いたり再読み込みしたりできます。

## 構成とサンプルデータ

| 場所 | 内容 |
| --- | --- |
| `src/main.tsx`、`src/LunchArt.tsx`、CSS | ヘッダー、画面遷移、ダッシュボード、既存の給食イラストと配色 |
| `src/Forms.tsx` | 献立と記録の追加・編集・削除、写真の縮小、設定、バックアップ |
| `src/Analysis.tsx` | 期間・料理・曜日別集計、給食人数と未配膳の関係、改善のヒント |
| `src/data.ts`、`src/schema.ts` | 架空データ生成、IndexedDB、保存時の競合検出、バックアップ検証 |
| `src/Observations.tsx`、`public/sample-data/`、`public/sample-photos/` | 開発者が配布する読み取り専用の観察記録と料理写真 |
| `.github/workflows/pages.yml` | 手動実行のビルドとPages公開 |

`src/data.ts` の `menusOfWeek` は料理名、`sample()` は人数・採点・未配膳量、`sampleSchoolDay()` は架空の学校で給食を行う日の設定です。初回起動日より前から、土日・祝日周辺・長期休業を避けた設定期間内の20日分を作ります。初回起動日が実施日なら当日の献立も用意します。データの生成条件の変更を既存ブラウザで試すときは「設定 → サンプルを初期化」を選びます。自分の入力を残す場合は先にJSONを書き出してください。

架空の初期記録は `origin: "sample"`、利用者が作成・編集して保存した記録は `origin: "visitor"` です。この2種類が体験用の集計対象です。公開観察記録は別枠で表示します。

## 実際の残食写真を1日分追加する

初期状態の `public/sample-data/observed-record.json` は `{"observations":[]}` です。観察記録が空のときは、公開観察記録の欄も画像のリクエストもありません。

1. 学校にインターネット上での一般公開の許可を取り、個人の顔・名札・氏名・学校やクラスを特定する掲示物などの写り込みを確認してください。公開用コピーからGPS位置情報、撮影機器などの不要なEXIFメタデータを削除してください。
2. 公開用画像を `public/sample-photos/` に置きます。ファイル名は半角英数字・ハイフン・アンダースコアと拡張子を使えます。JPEG、PNG、WebPに対応します。例は `lunch-rice-01.jpg` です。
3. 次の形式で `public/sample-data/observed-record.json` を編集します。下の値は書式例です。日付・人数・料理・スコアを実際の観察値に置き換えてください。

```json
{
  "observations": [
    {
      "date": "2026-12-01",
      "studentCount": 30,
      "attendanceCount": 28,
      "dishes": [
        {
          "category": "主食",
          "name": "ごはん",
          "amountLevel": 1,
          "photoFile": "lunch-rice-01.jpg"
        },
        {
          "category": "飲み物",
          "name": "牛乳",
          "amountLevel": null
        }
      ]
    }
  ]
}
```

日付は1日につき1件です。未来の観察日は表示を保留します。料理区分は「主食・主菜・副菜・汁物・飲み物・その他」、スコアは0（なし）・1（少量）・2（中量）・3（大量）です。測っていない料理は `null`、写真がない料理は `photoFile` を省略します。画像は各料理名の直下に表示します。ファイルが欠けた場合も記録本文は読めます。

4. `npm run build`、`npm run preview` を実行します。ダッシュボード下部の「実際の観察記録」と「給食の記録」で同日を選んだ画面で、料理名と写真の対応を確認します。
5. 確認済みのJSONと画像を体験版リポジトリに反映し、下記の公開ワークフローを再実行します。既存利用者にも次回のページ読み込みで反映されます。日付が利用者の入力と重なっても、公開記録は別欄のため初期化や取り込み操作は不要です。

## 保存とプライバシー

Dexie.js 経由で、クラス設定、献立、日々の記録、添付写真を IndexedDB に保存します。ブラウザのプロファイル、配信元、配信パスごとに保存先が分かれます。同じ端末・同じブラウザプロファイルを共用すると同じ記録が見えます。ブラウザのサイトデータ消去やプライベートウィンドウの終了で入力が失われる場合があります。

利用者の写真は File API で読み取り、Canvas API で長辺最大960ピクセルのJPEGに縮小して保存します。アップロード処理はありません。設定画面のJSON書き出しには利用者の写真も含まれるため、保管先と共有先に注意してください。読み込みと初期化は確認後に現在の端末内データを置き換えます。保存容量不足時は添付写真を減らして再保存してください。複数タブの保存が競合した場合は、再読み込みしてから入力し直してください。

公開用フォルダーに置いた画像とJSONは誰でもダウンロードできます。学校向け本体のデータベース、バックアップ、環境変数ファイル、認証情報、許可のない写真をリポジトリや配信物に含めないでください。

## GitHub Pagesへの公開

1. 開発者の公開確認後、このプロジェクト専用のGitHubリポジトリを作成し、ソース、ロックファイル、`public/`、ワークフローを既定ブランチに登録します。
2. リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を指定します。
3. **Actions → Publish NOKOSCOPE demo → Run workflow** で公開するブランチを確認し、実行します。
4. ワークフローはチェックアウト、Node.js設定、`npm ci`、型チェック、静的ビルドを実行し、成功した `dist/` をPagesにデプロイします。完了後、ワークフローの `github-pages` 環境のURLを開き、分析画面で再読み込みしてください。

公開は手動実行です。設定の詳細は [GitHub Pagesのカスタムワークフロー](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) を参照してください。

## 使用技術とライセンス

実際のバージョンは `package-lock.json` に固定しています。配信に組み込まれる依存パッケージの表示事項はビルド時に `dist/THIRD-PARTY-LICENSES.md` に出力します。

| ライブラリ | 用途 | ライセンス |
| --- | --- | --- |
| React、React DOM | UI | MIT |
| Chart.js、react-chartjs-2 | グラフ | MIT |
| Dexie.js | IndexedDB | Apache-2.0 |
| lucide-react | アイコン | ISC（同梱図案の表示事項はライセンス本文参照） |
| Tailwind CSS、@tailwindcss/vite | スタイル | MIT |
| Vite、@vitejs/plugin-react | 開発・ビルド | MIT |
| TypeScript | 型チェック | Apache-2.0 |
| @types/react、@types/react-dom、@types/node | 開発用型定義 | MIT |

IndexedDB、File API、Canvas API はブラウザ標準機能です。
