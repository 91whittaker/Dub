from pathlib import Path
import re,struct
D=Path(__file__).parent
# Node memory: rings 0..6 8192 bytes each, constants+curve next, block IO.
# all offsets bytes, vectors interleaved Float64 channels.
R=[128+8192*i for i in range(7)]; C=57600; K=58112; CV=60000; IN=94000; DR=96048; WET=98096; DRY=100144; POS=102192
ir=['target triple = "wasm32-unknown-unknown"','define void @run(i32 %n) {','entry:','br label %loop','loop:','%i = phi i32 [0,%entry],[%next,%loop]']
cnt=0
def tmp(expr):
 global cnt
 cnt+=1;name=f'%v{cnt}'; ir.append(f' {name} = {expr}');return name
def mul(a,b):return tmp(f'fmul <2 x double> {a}, {b}')
def add(a,b):return tmp(f'fadd <2 x double> {a}, {b}')
def splat(a):return tmp(f'shufflevector <2 x double> {tmp(f"insertelement <2 x double> poison, double {a}, i32 0")}, <2 x double> poison, <2 x i32> zeroinitializer')
def addr(base,i=None,stride=16):
 a=str(base)
 if i!=None:a=tmp(f'add i32 {base}, {tmp(f"mul i32 {i}, {stride}")}')
 return tmp(f'inttoptr i32 {a} to ptr')
def load(base,i=None):return tmp(f'load <2 x double>, ptr {addr(base,i)}, align 8')
def store(v,base,i=None):ir.append(f' store <2 x double> {v}, ptr {addr(base,i)}, align 8')
def scalar(base,i=None):return tmp(f'load double, ptr {addr(base,i,8)}, align 8')
def off(p,n):return tmp(f'add i32 {p}, {n}') if n else p
def ringp(factor,offset):return tmp(f'and i32 {off(tmp(f"mul i32 %frame, {factor}"),offset)}, 255')
def push(r,p,x):store(x,r,p);store(x,r,off(p,256))
def ri(r,p,n):return load(r,off(p,256-n))
prelude=[]
def hoisted_scalar(offset):
 saved=len(ir)
 a=splat(scalar(offset))
 prelude.extend(ir[saved:]);del ir[saved:]
 return a
ws=[[hoisted_scalar(C+({0:0,1:32*8,2:44*8}[stage])+8*i) for i in range([32,12,8][stage])] for stage in range(3)]
ks=[hoisted_scalar(K+i*8) for i in range(81)]
def weights(stage,i):return ws[stage][i]
def up(stage,factor,offset,x):
 p=ringp(factor,offset);r=R[stage];push(r,p,x);h=[64,24,16][stage]
 a=ri(r,p,h//2);v='zeroinitializer'
 for i in range(h//2):v=add(v,mul(weights(stage,i),add(ri(r,p,i),ri(r,p,h-1-i))))
 return [a,mul(v,'<double 2.0,double 2.0>')]
def down(stage,factor,offset,x):
 p=ringp(factor,offset);r=R[3+stage];push(r,p,x)
 if offset%2:return None
 h=[64,24,16][stage];v=mul(ri(r,p,h),'<double 0.5,double 0.5>')
 for i in range(h//2):v=add(v,mul(weights(stage,i),add(ri(r,p,2*i+1),ri(r,p,2*h-(2*i+1)))))
 return v
# original curve lookup scalar each lane; NaN input sanitized by existing app normal path.
def curve(x):
 vals=[]
 for j in range(2):
  v=tmp(f'extractelement <2 x double> {x}, i32 {j}')
  v=tmp(f'select i1 {tmp(f"fcmp ogt double {v}, 1.0")}, double 1.0, double {v}')
  v=tmp(f'select i1 {tmp(f"fcmp olt double {v}, -1.0")}, double -1.0, double {v}')
  t=tmp(f'fmul double {tmp(f"fadd double {v}, 1.0")}, 2048.0'); n=tmp(f'fptoui double {t} to i32')
  a=scalar(CV,n); b=scalar(CV,off(n,1)) # table has extra duplicated endpoint
  u=tmp(f'fsub double {t}, {tmp(f"uitofp i32 {n} to double")}')
  vals.append(tmp(f'fadd double {a}, {tmp(f"fmul double {tmp(f'fsub double {b}, {a}')}, {u}")}'))
 v=tmp(f'insertelement <2 x double> poison, double {vals[0]}, i32 0')
 return tmp(f'insertelement <2 x double> {v}, double {vals[1]}, i32 1')
# position passed as stored i32 frame counter; only low bits needed
pos=tmp(f'load i32, ptr {addr(POS)}, align 4');ir.append(f' %frame = add i32 {pos}, %i')
x=load(IN,'%i');drive=splat(scalar(DR,'%i'))
wet=None
for i,a in enumerate(up(0,1,0,x)):
 for j,b in enumerate(up(1,2,i,a)):
  for k,v in enumerate(up(2,4,2*i+j,b)):
   z=down(2,8,4*i+2*j+k,curve(mul(v,drive)))
   if z is not None:
    z=down(1,4,2*i+j,z)
    if z is not None:
     z=down(0,2,i,z)
     if z is not None:wet=z
store(wet,WET,'%i')
p=ringp(1,0);push(R[6],p,x)
dry=mul(ri(R[6],p,80),ks[80])
for j in range(80):dry=add(dry,mul(ks[j],add(ri(R[6],p,j),ri(R[6],p,160-j))))
store(dry,DRY,'%i')
ir+=[' %next = add i32 %i, 1',' %done = icmp eq i32 %next, %n',' br i1 %done, label %end, label %loop','end:',f' %newpos = add i32 {pos}, %n',f' store i32 %newpos, ptr inttoptr (i32 {POS} to ptr), align 4',' ret void','}']
(D/'hoisted.ll').write_text('\n'.join(ir[:3]+prelude+ir[3:]))
