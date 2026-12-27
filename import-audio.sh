#!/bin/zsh
# The distributable source already includes these ready-to-play, original clips.
# This optional step is for the local workspace containing uncompressed Sound exports.
set -eu
cd "$(dirname "$0")"
for k in blades cinder glacier storm nether beast bell; do
    test -s "raw/sound/$k.wav"
    ffmpeg -v error -y -i "raw/sound/$k.wav" -filter:a 'silenceremove=start_periods=1:start_silence=0.008:start_threshold=-56dB' -ar 44100 -codec:a libmp3lame -b:a 160k "art/fx$k.mp3"
done
