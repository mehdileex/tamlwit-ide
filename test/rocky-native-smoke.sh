#!/usr/bin/env bash
set -euo pipefail
bundle=$(cd -- "${1:?Supply an assembled Linux bundle}" && pwd -P)
node_binary=$(node -p 'process.execPath')
probe=$(cd -- "$(dirname -- "$0")" && pwd)/rocky-workbench.cjs
docker build --platform linux/amd64 -t tamlwit-rocky-smoke - <<'DOCKERFILE'
FROM rockylinux:9
RUN dnf install -y alsa-lib at-spi2-atk gtk3 libdrm libgbm libsecret libxkbcommon libXScrnSaver mesa-dri-drivers nss xorg-x11-server-Xvfb xorg-x11-xauth && dnf clean all
DOCKERFILE
docker run --rm --platform linux/amd64 --network none --user 1000:1000 \
  -e HOME=/tmp -v "$bundle:/app:ro" -v "$node_binary:/probe-node:ro" -v "$probe:/probe.cjs:ro" tamlwit-rocky-smoke bash -euc '
    test "$(getconf GNU_LIBC_VERSION)" = "glibc 2.34"
    /app/resources/t3/t3 --version
    /app/bin/tamlwit-oss --version
    registry=/tmp/profile/User/globalStorage/tamlwit.tamlwit
    mkdir -p "$registry" /tmp/fixture
    /probe-node -e "console.log(JSON.stringify([{id:\"rocky-fixture\",name:\"Rocky fixture\",root:\"/tmp/fixture\",group:\"\",pinned:false,urls:[],tasks:[]}]))" > "$registry/projects.json"
    Xvfb :99 -screen 0 1280x800x24 &
    display=$!
    export DISPLAY=:99
    /app/tamlwit-oss --no-sandbox --disable-gpu --disable-dev-shm-usage --disable-workspace-trust \
      --remote-debugging-port=9222 --user-data-dir=/tmp/profile --extensions-dir=/tmp/extensions /tmp/fixture > /tmp/start.log 2>&1 &
    app=$!
    trap "kill $app $display 2>/dev/null || true" EXIT
    /probe-node /probe.cjs || { cat /tmp/start.log; exit 1; }
    if grep -Eq "GLIBC(XX)?_[0-9.]+.*not found|error while loading shared libraries|Cannot find module.*[.]node" /tmp/start.log; then
      cat /tmp/start.log
      exit 1
    fi
  '
