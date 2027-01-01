"""Deterministically generate freestanding SIMD + portable scalar WASM saturation kernels.
No compiler dependency. Ring memory and coefficient offsets are explicitly exported in JS integration.
"""
import struct,sys
from pathlib import Path
N=int(sys.argv[1]) if len(sys.argv)>1 else 4
SCALAR='scalar' in sys.argv
halves=[64,24,12,8] if N==4 else [64,24,12,6,4]
assert N in (4,5)
W,DRY,CURVE,SHARP,INPUT,DRIVES,WET,DRYOUT=(75000,76000,78000,111000,112000,114048,116096,118144) if N==4 else (91000,92000,94000,127000,128000,130048,132096,134144)
def u(n):
 out=[]
 while True:
  b=n&127;n>>=7
  out.append(b|(128 if n else 0))
  if not n:return bytes(out)
def s(n):
 out=[]
 while True:
  b=n&127;n>>=7;done=(n==0 and not(b&64))or(n==-1 and b&64)
  out.append(b|(0 if done else 128))
  if done:return bytes(out)
def vec(items):return u(len(items))+b''.join(items)
def sec(n,d):return bytes([n])+u(len(d))+d
def name(x):b=x.encode();return u(len(b))+b
I32=0x7f;F64=0x7c;V=F64 if SCALAR else 0x7b
def typ(ps,rs):return b'\x60'+vec([bytes([x]) for x in ps])+vec([bytes([x]) for x in rs])
def op(x):return bytes([x])
def sim(n,extra=b''):return b'\xfd'+u(n)+extra
def icon(n):return b'\x41'+s(n)
def fcon(n):return b'\x44'+struct.pack('<d',n)
def get(i):return b'\x20'+u(i)
def set_(i):return b'\x21'+u(i)
def gget(i):return b'\x23'+u(i)
def gset(i):return b'\x24'+u(i)
def call(i):return b'\x10'+u(i)
def fload(off=0):return b'\x2b'+u(3)+u(off)
def vload(off=0):return fload(off) if SCALAR else sim(0,u(4)+u(off))
def vstore(off=0):return b'\x39'+u(3)+u(off) if SCALAR else sim(11,u(4)+u(off))
def wsplat(off):return icon(off)+(fload() if SCALAR else sim(10,u(3)+u(0)))
def vadd():return op(0xa0) if SCALAR else sim(240)
def vmul():return op(0xa2) if SCALAR else sim(242)
def vzero():return fcon(0) if SCALAR else sim(12,b'\0'*16)
def vsplat():return b'' if SCALAR else sim(20)
CH=2*N+1
def channel():return gget(CH)+op(0x6a) if SCALAR else b''
def memory_ptr(gidx,base):return gget(gidx)+icon(4)+op(0x74)+icon(base+4096)+op(0x6a)+channel()
def load_at(ptr,shift):return get(ptr)+icon(shift*16)+op(0x6a)+vload()
def store_ring(ptr,value,shift=0):
 return get(ptr)+get(value)+vstore(shift*16)+get(ptr)+icon(-4096+shift*16)+op(0x6a)+get(value)+vstore()
def advance(idx,n):return gget(idx)+icon(n)+op(0x6a)+icon(255)+op(0x71)+gset(idx)
def code(locals_,body):
 groups=[]
 for t in locals_:
  if groups and groups[-1][1]==t:groups[-1]=(groups[-1][0]+1,t)
  else:groups.append((1,t))
 d=vec([u(n)+bytes([t]) for n,t in groups])+body+b'\x0b'
 return u(len(d))+d
funcs=[];typeids=[]
def add(typ,locals_,body):typeids.append(typ);funcs.append(code(locals_,body))
def make_up(gidx,base,half,wOff):
 body=memory_ptr(gidx,base)+set_(1)+store_ring(1,0)+vzero()+set_(2)
 for j in range(half//2):
  body+=get(2)+load_at(1,-j)+load_at(1,-(half-1-j))+vadd()+wsplat(wOff+8*j)+vmul()+vadd()+set_(2)
 body+=advance(gidx,1)+load_at(1,-half//2)+get(2)+get(2)+vadd()
 add(0,[I32,V],body)
offsets=[];offset=W
for g,h in enumerate(halves):offsets.append(offset);make_up(g,g*8192,h,offset);offset+=h//2*8
def make_down(gidx,base,half,wOff,sharp=False):
 body=memory_ptr(gidx,base)+set_(2)+store_ring(2,0)+store_ring(2,1,1)
 body+=load_at(2,-half)+(wsplat(wOff+half*8) if sharp else fcon(.5)+vsplat())+vmul()+set_(3)
 count=half if sharp else half//2
 for j in range(count):
  at=j if sharp else 2*j+1
  body+=get(3)+load_at(2,-at)+load_at(2,-(2*half-at))+vadd()+wsplat(wOff+8*j)+vmul()+vadd()+set_(3)
 body+=advance(gidx,2)+get(3)
 add(1,[I32,V],body)
for g,i in enumerate(reversed(range(N)),N):make_down(g,g*8192,halves[i],SHARP if i==0 else offsets[i],i==0)
# Nonlinear scalar lookup; duplicate last table entry allows branch-free interpolation.
NON=2*N
body=get(0)+get(1)+op(0xa2)+fcon(1)+op(0xa4)+fcon(-1)+op(0xa5)+fcon(1)+op(0xa0)+fcon(2048)+op(0xa2)+set_(2)
body+=get(2)+op(0xaa)+set_(3)
def cv(off=0):return get(3)+icon(3)+op(0x74)+icon(CURVE)+op(0x6a)+fload(off)
body+=cv()+cv(8)+cv()+op(0xa1)+get(2)+get(3)+op(0xb7)+op(0xa1)+op(0xa2)+op(0xa0)
add(2,[F64,I32],body)
body=get(0)+get(1)+call(NON) if SCALAR else get(0)+sim(33,b'\x00')+get(1)+call(NON)+sim(20)+get(0)+sim(33,b'\x01')+get(1)+call(NON)+sim(34,b'\x01')
add(3,[],body)
DG=2*N
body=memory_ptr(DG,DG*8192)+set_(1)+store_ring(1,0)+load_at(1,-80)+wsplat(DRY+80*8)+vmul()+set_(2)
for j in range(80):body+=get(2)+load_at(1,-j)+load_at(1,-(160-j))+vadd()+wsplat(DRY+8*j)+vmul()+vadd()+set_(2)
body+=advance(DG,1)+get(2)
add(4,[I32,V],body)
# Recursive compile-time unrolling of all up/down stages; two locals per stage for outputs,
# and two locals per downstage for accumulated pair. No JS/wasm boundary inside the audio block.
def addr(base,shift):return get(1)+icon(shift)+op(0x74)+icon(base)+op(0x6a)+(channel() if shift==4 else b'')
up=lambda level,lane:4+2*level+lane
down=lambda level,lane:4+2*N+2*level+lane
def stage(level,input_local):
 out=get(input_local)+call(level)+set_(up(level,1))+set_(up(level,0))
 if level==N-1:
  out+=get(up(level,0))+get(2)+call(NON+1)+get(up(level,1))+get(2)+call(NON+1)+call(N)
 else:
  for lane in range(2):out+=stage(level+1,up(level,lane))+set_(down(level,lane))
  out+=get(down(level,0))+get(down(level,1))+call(2*N-1-level)
 return out
body=icon(0)+set_(1)+b'\x02\x40\x03\x40'+get(1)+get(0)+op(0x4f)+b'\x0d\x01'
body+=addr(DRIVES,3)+fload()+set_(2)+addr(INPUT,4)+vload()+set_(3)
body+=addr(DRYOUT,4)+get(3)+call(NON+2)+vstore()
body+=addr(WET,4)+stage(0,3)+vstore()+get(1)+icon(1)+op(0x6a)+set_(1)+b'\x0c\x00\x0b\x0b'
add(5,[I32,F64]+[V]*(1+4*N),body)
runidx=NON+3
if SCALAR:
 body=b''
 for g in range(CH):body+=gget(g)+set_(g+1)
 body+=icon(0)+gset(CH)+get(0)+call(runidx)
 for g in range(CH):body+=get(g+1)+gset(g)
 body+=icon(8)+gset(CH)+get(0)+call(runidx)
 add(5,[I32]*CH,body);runidx+=1
types=[typ([V],[V,V]),typ([V,V],[V]),typ([F64,F64],[F64]),typ([V,F64],[V]),typ([V],[V]),typ([I32],[])]
globals_=vec([bytes([I32,1])+icon(0)+b'\x0b' for _ in range(CH+int(SCALAR))])
pages=2 if N==4 else 3
module=b'\0asm\x01\0\0\0'+sec(1,vec(types))+sec(3,vec([u(t) for t in typeids]))+sec(5,vec([b'\x00'+u(pages)]))+sec(6,globals_)+sec(7,vec([name('run')+b'\x00'+u(runidx),name('memory')+b'\x02'+u(0)]))+sec(10,vec(funcs))
file=Path(f'saturation{2**N}x-{"scalar" if SCALAR else "simd"}.wasm')
file.write_bytes(module);print(file,len(module))
