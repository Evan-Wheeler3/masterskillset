"""Every line in script.js must appear word for word, with the right speaker, in STORY.md. python3 tools/check-script.py"""
import re,os,sys
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s=re.sub(r'\*\([^)]*\)\*','',open(D+'/STORY.md').read());said=set()
for m in re.finditer(r'^> \*\*([A-Z ]+)\*\*\s*:\s*(.+)$',s,re.M): said.add((m[1].strip(),m[2].strip()))
L=re.findall(r'''(\w+):\['(\w+)',"((?:[^"\\]|\\.)*)"\]''',open(D+'/script.js').read());bad=[x for x in L if (x[1],x[2]) not in said]
for x in bad: print('not in STORY.md:',*x)
print(len(L),'lines,',len(bad),'missing');sys.exit(bool(bad))
