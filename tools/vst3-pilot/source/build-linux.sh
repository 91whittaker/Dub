#!/bin/sh
set -eu
cd "$(dirname "$0")"
c++ -std=c++17 -O2 -Wall -Wextra -Ivendor player.cpp -ldl -o dub-vst3-player
