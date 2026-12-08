# BOAT RACE 公式単勝オッズ専用中継

- 取得元は https://www.boatrace.jp/owpc/pc/race/oddstf のみ。GET、hd/jcd/rnoを検証。外部URL指定、投票、保存、認証情報取得は不可。
- 返すのは6艇の単勝オッズ、公式更新時刻、締切時表示、対象レースと取得時刻だけ。0.0や欠損を正のオッズに補完しない。
- CORSは https://gomatoday.github.io のみに許可。公開ページから選択レース1件を取得。自動ポーリングなし。
- Cloudflare Workers Free プランを使用すること。GitHub Actions の Secrets に CLOUDFLARE_API_TOKEN (対象アカウントの Workers Scripts Edit) と CLOUDFLARE_ACCOUNT_ID を設定。値はコードやチャットに貼らない。
- Actions の Deploy BOAT RACE official odds proxy を実行。デプロイ先は boatrace-data-proxy の workers.dev URL。既存JRA Workerは変更しない。
- デプロイ後は /odds?hd=YYYYMMDD&jcd=15&rno=12 で確認。GitHub Pages の取得元表示と公式単勝表を照合する。
- 公式サイトの利用条件を尊重し、過剰取得やアクセス制限回避を行わない。上流が拒否・未発表の場合は取得不能として扱う。
