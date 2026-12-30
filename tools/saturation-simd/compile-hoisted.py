import ctypes as c
from pathlib import Path
L=c.CDLL('/usr/lib/x86_64-linux-gnu/libLLVM-19.so')
P=c.c_void_p; S=c.c_char_p; I=c.c_int
def f(name,ret,*args):
 fn=getattr(L,name);fn.restype=ret;fn.argtypes=args;return fn
for n in ['TargetInfo','Target','TargetMC','AsmPrinter']: getattr(L,'LLVMInitializeWebAssembly'+n)()
ctx=f('LLVMContextCreate',P)()
ir=Path(__file__).with_name('hoisted.ll').read_bytes()
buf=f('LLVMCreateMemoryBufferWithMemoryRangeCopy',P,S,c.c_size_t,S)(ir,len(ir),b'IR')
m=P();err=S()
assert f('LLVMParseIRInContext',I,P,P,c.POINTER(P),c.POINTER(S))(ctx,buf,c.byref(m),c.byref(err))==0,err.value
target=P();assert f('LLVMGetTargetFromTriple',I,S,c.POINTER(P),c.POINTER(S))(b'wasm32-unknown-unknown',c.byref(target),c.byref(err))==0
tm=f('LLVMCreateTargetMachine',P,P,S,S,S,I,I,I)(target,b'wasm32-unknown-unknown',b'generic',b'+simd128',3,0,0)
opts=f('LLVMCreatePassBuilderOptions',P)()
e=f('LLVMRunPasses',P,P,S,P,P)(m,b'default<O3>',tm,opts);assert not e
out=P();assert f('LLVMTargetMachineEmitToMemoryBuffer',I,P,P,I,c.POINTER(S),c.POINTER(P))(tm,m,1,c.byref(err),c.byref(out))==0,err.value
start=f('LLVMGetBufferStart',P,P)(out);length=f('LLVMGetBufferSize',c.c_size_t,P)(out); data=c.string_at(start,length)
Path(__file__).with_name('hoisted.o').write_bytes(data)
print(len(data))
