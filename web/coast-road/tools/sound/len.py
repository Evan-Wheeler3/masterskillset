import re
exec(open('snd/bake.py').read())
# loop length = file length less the two .15 s ends; the encoder keeps the exact count in the file header
def n(f):
    r=subprocess.run(['ffprobe','-v','error','-select_streams','a','-count_packets','-show_entries','stream=duration_ts,time_base:packet_side_data','-of','default=nk=1:nw=1',f],capture_output=True,text=True).stdout
    return len(np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32))
v={k:(n(f'game/a/{f}.mp3')-2*PAD)/SR for k,f in(('roll','roll'),('skid','skid'),('gravel','gravel'),('wind','wind'),('sea','sea'),('cloth','cloth'),('car','car'),('easy','m_easy'),('synth','m_synth'),('rock','m_rock'),('dreamy','m_dreamy'))};print(v)
s=open('game/js/audio.js').read();s=s.replace('LENCAR',f"{v['car']:.5f}").replace('LENEASY',f"{v['easy']:.5f}").replace('LENSYNTH',f"{v['synth']:.5f}");open('game/js/audio.js','w').write(s)
