#!/bin/bash
# Trim the Freesound recordings (all CC0) into build/snd_*.mp3.
cd "$(dirname "$0")"; D=downloads/sound
c() { ffmpeg -v error -y -i $D/$2.mp3 -ss 0$3 -t $4 -af "$5loudnorm=I=$6:TP=-1.5,afade=t=out:st=0$(echo "$4-$7" | bc):d=0$7" -ac ${8:-1} -ar 44100 -b:a 96k build/snd_$1.mp3 & }
c shot shots 0.0 0.98 "" -12 .35; c echo shotfar 0 3.4 "" -16 1; c can silenced 1.0 1.4 "" -18 .5; c bolt bolt 1.0 1.9 "" -20 .2
c dirt impact 0.25 1.0 "" -17 .4; c dirt2 impact2 0.15 1.0 "" -17 .4; c metal ricochet 0 0.85 "" -17 .3
c wind wind 0 40 "" -24 .05 2; c grass grasswind 20 30 "" -28 .05 2; c steps steps 5 12 "" -22 .05; c crawl crawl 9 12 "" -22 .05
c heart heart 8 6 "" -20 .05; c inhale inhale 0 2.2 "" -22 .3; c bush bush 2 3 "" -22 .5; c engine engine .2 6.8 "" -20 .05; c siren siren 6 20 "" -20 3; c burst burst 0 1.9 "" -15 .3; c radio radio 0 2 "" -24 .3
wait
