from pathlib import Path
D=Path(__file__).parent
b=(D/'hoisted.o').read_bytes();p=8;sections={}
def leb(a,p):
 v=0;s=0
 while True:
  c=a[p];p+=1;v|=(c&127)<<s;s+=7
  if c<128:return v,p
def enc(x):
 a=[]
 while x>=128:a.append((x&127)|128);x>>=7
 return bytes(a+[x])
def section(t,data):return bytes([t])+enc(len(data))+data
while p<len(b):
 id=b[p];n,p=leb(b,p+1);d=b[p:p+n];p+=n
 if id:sections[id]=d
 else:
  n,q=leb(d,0); name=d[q:q+n]; assert name in {b'linking',b'target_features'}, name
print('sections',[(k,len(v)) for k,v in sections.items()]);print('imports',sections[2].hex())
# Accept only known memory import: no calls/globals/symbol relocations allowed.
assert set(sections)=={1,2,3,10},sections.keys()
assert sections[2]==b'\x01\x03env\x0f__linear_memory\x02\x00\x00'
exp=b'\x02\x03run\x00\x00\x06memory\x02\x00'
mod=b[:8]+section(1,sections[1])+section(3,sections[3])+section(5,b'\x01\x00\x02')+section(7,exp)+section(10,sections[10])
(D/'hoisted.wasm').write_bytes(mod)
