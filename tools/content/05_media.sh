#!/bin/bash
# 把素材压成要发布的大小，放进 media/。已经有的跳过，可以随时停、随时接着跑。
# us/uk 单词原样；ex 例句 32kbps；thumb 转灰度小图（报纸网点风，由样式再加工）
cd "$(dirname "$0")/../.." || exit 1
A=content/raw/word-atlas/public/atlas; M=media; mkdir -p $M/us $M/uk $M/ex $M/pic
[ -d "$A/audio/us" ] && cp -n $A/audio/us/*.mp3 $M/us/ 2>/dev/null; cp -n $A/audio/uk/*.mp3 $M/uk/ 2>/dev/null
END=$((SECONDS + ${1:-240}))
ls $A/audio/ex | while read -r f; do [ -f "$M/ex/$f" ] || echo "$f"; done > /tmp/hz_ex.txt
ls $A/thumb | while read -r f; do [ -f "$M/pic/$f" ] || echo "$f"; done > /tmp/hz_pic.txt
echo "待转 例句 $(wc -l < /tmp/hz_ex.txt) 图 $(wc -l < /tmp/hz_pic.txt)"
export A M END
head -n ${2:-2200} /tmp/hz_ex.txt | xargs -P 6 -I{} sh -c 'ffmpeg -v error -y -i "$A/audio/ex/{}" -ac 1 -ar 24000 -c:a libmp3lame -b:a 32k "$M/ex/.{}.tmp.mp3" < /dev/null && mv "$M/ex/.{}.tmp.mp3" "$M/ex/{}"'
head -n ${3:-2200} /tmp/hz_pic.txt | xargs -P 6 -I{} sh -c 'magick "$A/thumb/{}" -colorspace Gray -resize 220x220 -quality 58 "$M/pic/{}"'
echo "完成 ex $(ls $M/ex | wc -l) pic $(ls $M/pic | wc -l)"
