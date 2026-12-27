#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
bt=${BT:-$ANDROID_HOME/build-tools/35.0.0}
jar=${PLATFORM_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}
: "${KEYSTORE:?set KEYSTORE to private PKCS12 path}" "${AR_PASSWORD:?set AR_PASSWORD}"
mkdir -p out/{assets,classes,res/drawable-nodpi,dex}
cp ../icon-192.png out/res/drawable-nodpi/mountain.png
python3 prepare.py
"$bt/aapt2" compile --dir out/res -o out/res.zip
"$bt/aapt2" link --manifest AndroidManifest.xml -I "$jar" -A out/assets -o out/app.apk out/res.zip
java com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$bt/core-lambda-stubs.jar:$jar" -d out/classes MainActivity.java
"$bt/d8" --min-api 29 --lib "$jar" --output out/dex out/classes/jp/kenji1963/mountainar/*.class
python3 -c "import zipfile;zipfile.ZipFile('out/app.apk','a').write('out/dex/classes.dex','classes.dex')"
"$bt/zipalign" -f 4 out/app.apk out/aligned.apk
"$bt/apksigner" sign --ks "$KEYSTORE" --ks-pass env:AR_PASSWORD --out out/Mineshirube-1.4.apk out/aligned.apk
"$bt/apksigner" verify --verbose out/Mineshirube-1.4.apk

