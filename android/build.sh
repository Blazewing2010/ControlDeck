#!/bin/sh
# Builds ../app/web/control-deck.apk. Needs: aapt, zipalign, apksigner, dalvik-exchange, libandroid-23-java, a JDK.
set -e
cd "$(dirname "$0")"; O=$(mktemp -d); J=$(dpkg -L libandroid-23-java | grep 'android.*\.jar$' | head -1)
[ -f deck.keystore ] || { umask 077; head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > deck.pass; keytool -genkeypair -keystore deck.keystore -storepass:file deck.pass -alias deck -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=Control Deck"; }
cp ../app/web/icon.png res/mipmap/icon.png
javac -nowarn -source 8 -target 8 -bootclasspath "$J" -d "$O/c" src/deck/control/*.java
dalvik-exchange --dex --min-sdk-version=24 --output="$O/classes.dex" "$O/c"
aapt package -f -0 arsc -M AndroidManifest.xml -S res -I "$J" -F "$O/a.apk"
(cd "$O" && aapt add a.apk classes.dex >/dev/null)
zipalign -f -p 4 "$O/a.apk" "$O/b.apk"
apksigner sign --ks deck.keystore --ks-pass file:deck.pass --min-sdk-version 24 --out ../app/web/control-deck.apk "$O/b.apk"
rm -f ../app/web/control-deck.apk.idsig; apksigner verify --verbose --min-sdk-version 24 ../app/web/control-deck.apk | head -5; aapt dump badging ../app/web/control-deck.apk | head -4; zipalign -c -p 4 ../app/web/control-deck.apk && echo aligned; rm -r "$O"
