#!/bin/sh
# test/all.sh [seeds=40]   every daily seed on every course and craft, three at a time; prints failures and a summary
cd "$(dirname "$0")/.." && mkdir -p shots/all && rm -f shots/all/*.txt; n=${1:-40}; s=1; { while [ $s -le $n ]; do for c in reef river sea; do echo "$c $s"; done; s=$((s+1)); done; } | nice xargs -P 3 -L 1 sh -c 'node test/core.test.js 1 $1 $0 > shots/all/$0_$1.txt 2>&1'
cat shots/all/*.txt | grep -E "BAD|Error" ; cat shots/all/*.txt | awk '/ time /{k=$1" "$3; n[k]++; ok[k]+=($4=="ok"); p[k]=p[k]" "$7; w[k]+=(substr($7,2)<4); t[k]+=$6} END{for(k in n) print k, ok[k]"/"n[k], "podium", w[k], "mean", t[k]/n[k]}'
