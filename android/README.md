# AR山ナビ Android 1.0

Android 10以上、最新のAndroid System WebView推奨。android ブランチのルートの v6.4 とアイコンをビルド時に内蔵します。main の公開サイトとは別のアプリです。

## ビルド

Linux、JDK 21、Python 3、Android SDK platform 35、build-tools 35.0.0 を用意します。ANDROID_HOME、KEYSTORE（非公開の署名用 PKCS12 の絶対パス）、AR_PASSWORD（パスワード）を環境変数に設定して、リポジトリルートで bash android/build.sh を実行します。出力先は android/out/MountainAR-1.0.apk です。署名鍵やパスワードはコミットしないでください。更新時は同じ鍵を使用し、versionCode を増やしてください。

## 実機確認

1. カメラと位置情報を許可し、AR開始後に映像・山名・稜線を確認。
2. 設定のアプリ情報・センサーで磁気などの取得を確認。未校正値は表示のみで、八の字補正の入力にはAndroidの校正済み三軸磁気を使用。
3. 画角の自動校正、再起動後の保持、写真の保存を確認。
4. 事前保存後に機内モードで再起動し、対象山域の読込を確認。地図と標高データは初回取得に通信が必要。Web版の保存データは引き継ぎません。

端末のセンサーとWebViewに依存します。方位や稜線は参考表示です。
