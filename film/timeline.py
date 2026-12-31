"""Edit decision list shared by picture and sound."""
import re,os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'shots.py')).read()
DUR={n:float(d) for d,n in re.findall(r"@shot\(([\d.]+)\)\ndef (\w+)",src)}
CARDS=[('K1',6.0),('K2',4.0)]; END=('KE',15.0)
OVER={'C11':1.5}   # dissolve into shot
T=[];t=0
for n,d in CARDS+[(n,DUR[n]) for n in DUR]+[END]:
    t-=OVER.get(n,0); T.append((n,t,d)); t+=d
START={n:s for n,s,_ in T}; LEN={n:d for n,_,d in T}; TOTAL=t
if __name__=='__main__':
    for x in T: print(*x)
    print(TOTAL, int(TOTAL//60), TOTAL%60)
