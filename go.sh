#!/bin/bash
cd /root && rm -rf gyeotanbu-main && curl -fsSL https://github.com/hanvit1042/gyeotanbu/archive/refs/heads/main.tar.gz | tar xz && bash gyeotanbu-main/install.sh 101.79.27.26 2>&1 | tee /root/install_result.txt
