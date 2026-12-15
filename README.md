# Social Issue Match

関心でつながり、違いを力にする。愛知淑徳大学 CCCスタートアップ講座向けの授業用Webアプリ。

**最初に guide.html を開いてください。** PCでZIPを展開して index.html を開くと、設定なしで学生・教員デモが動きます。通信障害時は offline.html と docs/paper.pdf を使います。

| 目的 | 開くファイル |
|---|---|
| 授業準備、公開設定、当日の操作 | guide.html |
| デモ・本番の共通入口 | index.html |
| オフラインでCSV編成 | offline.html |
| 紙で回答 | docs/paper.pdf |
| Formsの設問・選択肢、CSVの説明 | docs/questions.html、docs/fallback.html |
| 60人の架空回答・CSVテンプレート | data フォルダー |
| 技術仕様、無料枠の試算 | docs/developer.html |
| 検証結果と未確認事項 | docs/tests.html、tests/benchmark.csv |

本番用Firebase設定は空です。教員が管理するSparkプロジェクトとGitHub Pagesに設定・公開し、架空回答で確認してから使用してください。サービスアカウント鍵や学生データは配布物に含めません。生成AI APIは使用しません。
