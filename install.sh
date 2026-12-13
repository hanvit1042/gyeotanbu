#!/bin/bash
# 곁안부 설치 (Rocky Linux 8). 다시 실행하면 프로그램만 갱신하고 기록과 가입코드는 그대로 둡니다.
set -euo pipefail
trap 'echo; echo "[실패] 위 마지막 줄에서 멈췄습니다. 이 파일을 그대로 보내 주세요."' ERR
SRC="$(cd "$(dirname "$0")" && pwd)"
APP=/opt/gyeotanbu
DATA=/var/lib/gyeotanbu
ENVF=/etc/gyeotanbu.env
IP="${1:?server ip}"
HOST="$IP.sslip.io"

echo "== 1. 다른 프로그램과 겹치는지 확인"
if ss -ltnp | grep -E ':(80|443)\s' | grep -vq caddy; then
  ss -ltnp | grep -E ':(80|443)\s'; echo "[중단] 80/443 포트를 다른 프로그램이 쓰고 있습니다."; exit 1
fi
if ss -ltnp | grep -E ':8000\s' | grep -q . && ! systemctl is-active --quiet gyeotanbu; then
  echo "[중단] 8000 포트를 다른 프로그램이 쓰고 있습니다."; exit 1
fi
if [ -f /etc/caddy/Caddyfile ] && systemctl is-active --quiet caddy && ! grep -q gyeotanbu /etc/caddy/Caddyfile; then
  echo "[중단] 이미 다른 웹 설정이 있습니다."; exit 1
fi

echo "== 2. 필요한 프로그램 설치"
dnf install -y python3.11 python3.11-pip 'dnf-command(copr)'
dnf copr enable -y @caddy/caddy
dnf install -y caddy

echo "== 3. 곁안부 복사"
id gyeot >/dev/null 2>&1 || useradd --system --no-create-home --shell /sbin/nologin gyeot
mkdir -p "$APP" "$DATA/backup"
rm -rf "$APP/backend" "$APP/dist"
cp -r "$SRC/backend" "$SRC/dist" "$SRC/requirements.txt" "$SRC/backup.py" "$APP/"
python3.11 -m venv "$APP/.venv"
"$APP/.venv/bin/pip" install --quiet -r "$APP/requirements.txt"
chmod -R a+rX "$APP"
chown -R gyeot:gyeot "$DATA"; chmod 700 "$DATA"

if [ ! -f "$ENVF" ]; then
  CODE=$(python3.11 -c "import secrets;print(secrets.token_hex(4).upper())")
  printf 'CARE_DB_PATH=%s/app.db\nCARE_HTTPS_ONLY=1\nCARE_SIGNUP_CODE=%s\n' "$DATA" "$CODE" > "$ENVF"
  chmod 600 "$ENVF"
fi

echo "== 4. 자동 시작 등록 (서버를 껐다 켜도 저절로 켜짐)"
cat > /etc/systemd/system/gyeotanbu.service <<UNIT
[Unit]
Description=gyeotanbu
After=network.target

[Service]
User=gyeot
WorkingDirectory=$APP
EnvironmentFile=$ENVF
ExecStart=$APP/.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --proxy-headers
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/gyeotanbu-backup.service <<UNIT
[Unit]
Description=gyeotanbu daily backup

[Service]
Type=oneshot
User=gyeot
ExecStart=/usr/bin/python3.11 $APP/backup.py $DATA/app.db $DATA/backup
UNIT
cat > /etc/systemd/system/gyeotanbu-backup.timer <<UNIT
[Unit]
Description=gyeotanbu daily backup

[Timer]
OnCalendar=*-*-* 03:10:00 Asia/Seoul
Persistent=true

[Install]
WantedBy=timers.target
UNIT
cat > /etc/caddy/Caddyfile <<CADDY
# gyeotanbu
$HOST {
    reverse_proxy 127.0.0.1:8000
}
CADDY
setsebool -P httpd_can_network_connect 1 2>/dev/null || true
if systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-service=http --add-service=https; firewall-cmd --reload
fi
systemctl daemon-reload
systemctl enable gyeotanbu gyeotanbu-backup.timer caddy
systemctl restart gyeotanbu gyeotanbu-backup.timer caddy

echo "== 5. 확인"
sleep 4
curl -fsS http://127.0.0.1:8000/api/health; echo
OK=no
for i in $(seq 1 30); do
  if curl -fsS "https://$HOST/api/health" >/dev/null 2>&1; then OK=yes; break; fi
  sleep 4
done
echo
echo "========================================"
echo " 앱 상태      : $(systemctl is-active gyeotanbu)"
echo " 웹 상태      : $(systemctl is-active caddy)"
if [ "$OK" = yes ]; then echo " 접속 확인    : 성공"; else
  echo " 접속 확인    : 실패 (보안 인증서 발급 기록 아래)"; journalctl -u caddy -n 20 --no-pager || true; fi
echo " 접속 주소    : https://$HOST"
echo " 가입코드     : $(grep CARE_SIGNUP_CODE "$ENVF" | cut -d= -f2)"
echo "========================================"
