#!/bin/sh
# Certificat local pour l'iPhone. La clé reste sur le Pi.
set -eu
cd "$(dirname "$0")"
mkdir -p certs
umask 077

if [ ! -f certs/ca.key ]; then
  openssl req -x509 -new -nodes -newkey rsa:2048 -days 3650 \
    -keyout certs/ca.key -out certs/ca.crt \
    -subj "/CN=MonitoLove" \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign"
fi

host_name="$(hostname)"
ip_address="$(hostname -I | awk '{print $1}')"
san="DNS:${host_name},DNS:${host_name}.local,DNS:localhost,IP:127.0.0.1"
if [ -n "$ip_address" ]; then
  san="${san},IP:${ip_address}"
fi

openssl req -new -nodes -newkey rsa:2048 \
  -keyout certs/server.key -out certs/server.csr \
  -subj "/CN=${host_name}.local"

ext="certs/server.ext"
cat > "$ext" <<EOF
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=${san}
EOF

openssl x509 -req -in certs/server.csr -CA certs/ca.crt -CAkey certs/ca.key -CAcreateserial \
  -out certs/server.crt -days 825 -extfile "$ext"
cat certs/server.crt certs/ca.crt > certs/fullchain.crt

b64="$(openssl x509 -in certs/ca.crt -outform DER | openssl base64 -A)"
payload="$(cat /proc/sys/kernel/random/uuid)"
profile="$(cat /proc/sys/kernel/random/uuid)"
cat > certs/monitolove.mobileconfig <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadCertificateFileName</key>
      <string>monitolove-ca.crt</string>
      <key>PayloadContent</key>
      <data>${b64}</data>
      <key>PayloadDescription</key>
      <string>Autorise MonitoLove sur ce réseau.</string>
      <key>PayloadDisplayName</key>
      <string>MonitoLove</string>
      <key>PayloadIdentifier</key>
      <string>local.monitolove.ca</string>
      <key>PayloadType</key>
      <string>com.apple.security.root</string>
      <key>PayloadUUID</key>
      <string>${payload}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>MonitoLove</string>
  <key>PayloadIdentifier</key>
  <string>local.monitolove.profile</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${profile}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
EOF
chmod 644 certs/ca.crt certs/server.crt certs/fullchain.crt certs/monitolove.mobileconfig
echo "Certificat prêt pour ${san}"
