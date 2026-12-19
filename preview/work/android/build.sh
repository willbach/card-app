set -eu
cd "$(dirname "$0")"
export JAVA_HOME="$PWD/$(echo jdk-*/Contents/Home)"
export PATH="$JAVA_HOME/bin:$PWD/android-16:$PATH"
cp ../../outputs/Fold-and-Keep.html assets/index.html
javac --release 8 -cp android-36/android.jar -d classes src/*.java
d8 --min-api 30 --lib android-36/android.jar --output dex classes/app/foldandkeep/pixelpreview/*.class
aapt2 compile --dir res -o resources.zip
aapt2 link -I android-36/android.jar --manifest AndroidManifest.xml -R resources.zip -A assets -o unsigned.apk
(cd dex && zip -q ../unsigned.apk classes.dex)
zipalign -f 4 unsigned.apk aligned.apk
if ! test -f preview.p12; then
  umask 077
  openssl rand -hex 18 >pass.txt
  keytool -genkeypair -alias preview -keystore preview.p12 -storepass:file pass.txt -dname "CN=Fold and Keep Preview" -keyalg RSA -keysize 2048 -validity 3650
fi
apksigner sign --ks preview.p12 --ks-pass file:pass.txt --out signed.apk aligned.apk
apksigner verify --verbose signed.apk
aapt2 dump badging signed.apk | head -15
unzip -p signed.apk assets/index.html | cmp - ../../outputs/Fold-and-Keep.html
cp signed.apk ../../outputs/Fold-and-Keep.apk
