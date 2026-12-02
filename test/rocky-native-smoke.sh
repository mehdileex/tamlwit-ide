#!/usr/bin/env bash
set -euo pipefail
bundle=$(cd -- "${1:?Supply an assembled Linux bundle}" && pwd -P)
docker build --platform linux/amd64 -t tamlwit-rocky-smoke - <<'DOCKERFILE'
FROM rockylinux:9
RUN dnf install -y alsa-lib at-spi2-atk gtk3 libdrm libgbm libsecret libxkbcommon libXScrnSaver mesa-dri-drivers nss xorg-x11-server-Xvfb xorg-x11-xauth && dnf clean all
DOCKERFILE
docker run --rm --platform linux/amd64 --network none --user 1000:1000 \
  -e HOME=/tmp -v "$bundle:/app:ro" tamlwit-rocky-smoke bash -euc '
    test "$(getconf GNU_LIBC_VERSION)" = "glibc 2.34"
    /app/resources/t3/t3 --version
    /app/bin/tamlwit-oss --version
    Xvfb :99 -screen 0 1280x800x24 &
    display=$!
    trap "kill $display" EXIT
    export DISPLAY=:99
    set +e
    timeout 20s /app/tamlwit-oss --no-sandbox --disable-gpu --disable-dev-shm-usage \
      --user-data-dir=/tmp/profile --extensions-dir=/tmp/extensions > /tmp/start.log 2>&1
    result=$?
    set -e
    cat /tmp/start.log
    test "$result" -eq 124
    test -d /tmp/profile/logs
    if grep -Eq "GLIBC(XX)?_[0-9.]+.*not found|error while loading shared libraries|Cannot find module.*[.]node" /tmp/start.log; then
      exit 1
    fi
  '
