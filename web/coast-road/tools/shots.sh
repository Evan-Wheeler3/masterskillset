cd /tmp/claude-0/s/745248263526/scratchpad/scene; mkdir -p ../app/store/shots
export SAVE='{"v":1,"cash":4250,"taught":true,"stars":{"c1":[1,1,1],"c2":[1,1,1],"c3":[1,1,0],"c4":[1,1,1],"f1":[1,1,1],"f2":[1,1,0],"f3":[1,1,1],"f4":[1,0,1],"d1":[1,1,1],"d2":[1,1,0],"d3":[1,1,1],"d4":[1,1,1],"a1":[1,1,1]}}'
AP=$(cat ap.txt)
# rides on until a car is close ahead, then takes the picture
ride(){ node play.js 440x956x3 1 "await game.play(game.byId('$2'));game.setQ(1);$AP;R($3-1,0);const G=game.gfx.frame;game.gfx.frame=()=>{};for(let i=0;i<500&&game.mode==='ride'&&!game.ride.cars.some(c=>{const q=c.s-game.ride.s;return q>9&&q<17});i++){const a=autopilot(game.ride);game.key.KeyA=a.steer<-.12?1:0;game.key.KeyD=a.steer>.12?1:0;game.tick(1/30)}game.gfx.frame=G;const p=\$('pop');p.classList.remove('on');for(let i=0;i<2;i++)game.gfx.frame(game.ride,.004,3);return [game.mode,game.ride.s,game.ride.v]" "shot:$1"; }
"$@"
[ -z "$1" ] && node play.js 440x956x3 1 "game.ui.go('garage');T(3,.5)" "shot:s6" "document.querySelectorAll('#slots button')[3].click();T(3,.5)" "shot:s7"

