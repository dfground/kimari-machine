# きまりマシン(Androidアプリ)

数を入れると何かが出てくる機械の「きまり」を、試しながら見つけるアプリです。
ネット接続なしで動きます。

## ダウンロード

タブレットのブラウザで次のリンクを開くと、最新版のAPKをダウンロードできます。

https://github.com/dfground/kimari-machine/releases/latest/download/kimari-machine.apk

<img src="docs/apk-qr.png" alt="最新版APKのQRコード" width="240">

ホーム画面では「きまり機」と表示されます。

## 作った機械の書き出しと取り込み

最初の画面の「おとなの人へ」で、作った機械を文字として書き出し、取り込めます。
アプリをアンインストールすると作った機械も消えるので、その前に書き出してください。

## 署名鍵

Settings > Secrets and variables > Actions に次の2つを登録します。登録するまで、mainの最新版APKは作られません。

- `SIGNING_KEYSTORE_BASE64`: keystoreファイルをbase64にした文字列
- `SIGNING_STORE_PASSWORD`

仕様は [CLAUDE.md](CLAUDE.md) にあります。
