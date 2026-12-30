// Dub Mix Stage VST3 Player — local one-effect WAV renderer (offline).
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivsthostapplication.h"
#include "pluginterfaces/vst/vstspeaker.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <iomanip>
#include <cwctype>
#include <stdexcept>
#include <string>
#include <vector>
#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#else
#include <dlfcn.h>
#endif
using namespace Steinberg;
using namespace Steinberg::Vst;
namespace fs=std::filesystem;
static void need(bool b,const char*m){if(!b)throw std::runtime_error(m);}
static bool iidEq(const TUID a,const TUID b){return std::memcmp(a,b,16)==0;}
struct Host final:IHostApplication{
 uint32 refs=1;
 tresult PLUGIN_API queryInterface(const TUID id,void** p) override{
  *p=nullptr;
  if(iidEq(id,INLINE_UID_OF(FUnknown))||iidEq(id,INLINE_UID_OF(IHostApplication))){*p=static_cast<IHostApplication*>(this);addRef();return kResultOk;}
  return kNoInterface;
 }
 uint32 PLUGIN_API addRef()override{return ++refs;}
 uint32 PLUGIN_API release()override{return --refs;}
 tresult PLUGIN_API getName(String128 s)override{const char *name="Dub Mix Stage Player";std::fill(s,s+128,0);for(unsigned i=0;name[i]&&i<127;i++)s[i]=name[i];return kResultOk;}
 tresult PLUGIN_API createInstance(TUID,TUID,void** p)override{*p=nullptr;return kNoInterface;}
};
struct Module{
#ifdef _WIN32
 HMODULE handle=nullptr;
#else
 void* handle=nullptr;
#endif
 bool inited=false;
 explicit Module(fs::path p){
  p=fs::canonical(p);
  if(fs::is_directory(p)){
#ifdef _WIN32
   p=p/"Contents"/"x86_64-win"/p.filename();
#else
   p=p/"Contents"/"x86_64-linux"/(p.stem().string()+".so");
#endif
  }
  need(fs::is_regular_file(p),"Plug-in binary not found in the selected bundle.");
#ifdef _WIN32
  handle=LoadLibraryExW(p.c_str(),nullptr,LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
  need(handle!=nullptr,"Windows could not load the VST3 binary or its dependencies.");
  if(auto init=symbol<bool(*)()>("InitDll")){if(!init()){FreeLibrary(handle);handle=nullptr;throw std::runtime_error("Plug-in initialization failed.");}inited=true;}
#else
  handle=dlopen(p.c_str(),RTLD_NOW|RTLD_LOCAL);
  if(!handle){const char*e=dlerror();throw std::runtime_error(e?e:"Could not load VST3 module.");}
  if(auto init=symbol<bool(*)(void*)>("ModuleEntry")){if(!init(handle)){dlclose(handle);handle=nullptr;throw std::runtime_error("Plug-in initialization failed.");}inited=true;}
#endif
 }
 Module(const Module&)=delete;Module& operator=(const Module&)=delete;
 template<class F>F symbol(const char*n){
#ifdef _WIN32
  return reinterpret_cast<F>(GetProcAddress(handle,n));
#else
  return reinterpret_cast<F>(dlsym(handle,n));
#endif
 }
 ~Module(){
  if(!handle)return;
#ifdef _WIN32
  if(inited)if(auto f=symbol<bool(*)()>("ExitDll"))f();
  FreeLibrary(handle);
#else
  if(inited)if(auto f=symbol<bool(*)()>("ModuleExit"))f();
  dlclose(handle);
#endif
 }
};
template<class T>struct Ptr{T* p=nullptr;~Ptr(){if(p)p->release();}T*operator->()const{return p;}};
struct Effect{
 Host host; Ptr<IPluginFactory> fac;Ptr<IComponent> comp;Ptr<IAudioProcessor> proc;
 bool initialized=false,active=false,processing=false;
 explicit Effect(Module&m){
  using Getter=IPluginFactory*(PLUGIN_API*)();
  auto get=m.symbol<Getter>("GetPluginFactory");need(get!=nullptr,"This file does not export a VST3 factory.");
  fac.p=get();need(fac.p!=nullptr,"The VST3 factory is unavailable.");
 }
 void select(int index){
  for(int i=0;i<fac->countClasses();i++){
   PClassInfo info{};if(fac->getClassInfo(i,&info)!=kResultOk||std::strncmp(info.category,kVstAudioEffectClass,sizeof(info.category))!=0)continue;
   if(index>=0&&i!=index)continue;
   need(fac->createInstance(info.cid,INLINE_UID_OF(IComponent),reinterpret_cast<void**>(&comp.p))==kResultOk&&comp.p,"Cannot create this effect.");
   need(comp->initialize(&host)==kResultOk,"The effect did not initialize. Check compatibility and its vendor activation message; this is not a license verdict.");
   initialized=true;
   need(comp->queryInterface(INLINE_UID_OF(IAudioProcessor),reinterpret_cast<void**>(&proc.p))==kResultOk&&proc.p,"This VST3 class has no audio processor.");
   std::cout<<"Loaded "<<info.name<<"\n";return;
  }
  throw std::runtime_error("No matching audio effect class. Use list to see class indexes.");
 }
 void setUp(uint32 rate){
  need(proc->canProcessSampleSize(kSample32)==kResultTrue,"Effect does not support 32-bit float audio.");
  need(comp->getBusCount(kAudio,kInput)==1&&comp->getBusCount(kAudio,kOutput)==1,"Prototype supports one stereo input and one stereo output; no sidechain or instrument.");
  SpeakerArrangement in=SpeakerArr::kStereo,out=SpeakerArr::kStereo;
  need(proc->setBusArrangements(&in,1,&out,1)==kResultTrue,"Effect did not accept stereo.");
  need(comp->activateBus(kAudio,kInput,0,true)==kResultOk&&comp->activateBus(kAudio,kOutput,0,true)==kResultOk,"Could not activate stereo buses.");
  ProcessSetup setup{kOffline,kSample32,512,double(rate)};
  need(proc->setupProcessing(setup)==kResultOk,"Effect rejected the render configuration.");
  need(comp->setActive(true)==kResultOk,"Could not activate effect.");active=true;
  need(proc->setProcessing(true)==kResultOk,"Could not start processing.");processing=true;
 }
 ~Effect(){if(processing)proc->setProcessing(false);if(active)comp->setActive(false);if(initialized)comp->terminate();}
};
struct Wav{uint32 rate=0;std::array<std::vector<float>,2>ch;};
uint32 readLE(const std::vector<unsigned char>&v,size_t i,int n){
 uint32 out=0;for(int k=0;k<n;k++)out|=uint32(v[i+k])<<(8*k);return out;
}
Wav readWav(const fs::path&path){
 const auto bytes=fs::file_size(path);need(bytes>=44&&bytes<=200000000,"Input WAV is too large or incomplete.");
 std::vector<unsigned char> v(bytes);std::ifstream f(path,std::ios::binary);need(bool(f.read(reinterpret_cast<char*>(v.data()),v.size())),"Could not read input WAV.");
 need(!std::memcmp(v.data(),"RIFF",4)&&!std::memcmp(v.data()+8,"WAVE",4),"Expected a RIFF WAV.");
 uint32 fmt=0,channels=0,rate=0,bits=0,align=0;size_t dataAt=0,len=0;
 for(size_t i=12;i+8<=v.size();){
  uint32 n=readLE(v,i+4,4);const size_t a=i+8;need(n<=v.size()-a,"Truncated WAV chunk.");
  if(!std::memcmp(v.data()+i,"fmt ",4)&&n>=16){fmt=readLE(v,a,2);channels=readLE(v,a+2,2);rate=readLE(v,a+4,4);align=readLE(v,a+12,2);bits=readLE(v,a+14,2);if(fmt==0xfffe&&n>=40)fmt=readLE(v,a+24,2);}
  if(!std::memcmp(v.data()+i,"data",4)&&!dataAt){dataAt=a;len=n;}
  i=a+n+(n&1u);
 }
 need((fmt==1&&(bits==16||bits==24||bits==32))||(fmt==3&&bits==32),"Use a PCM16/24/32 or float32 WAV.");
 need((channels==1||channels==2)&&rate>=8000&&rate<=192000&&align==channels*(bits/8)&&dataAt&&len>=align&&len%align==0,"Invalid mono/stereo WAV layout.");
 Wav out;out.rate=rate;size_t frames=len/align;
 for(auto &ch:out.ch)ch.resize(frames);
 for(size_t j=0;j<frames;j++)for(unsigned c=0;c<2;c++){
  size_t a=dataAt+j*align+std::min(c,channels-1)*bits/8;const uint32 u=readLE(v,a,bits/8);float x=0;
  if(fmt==3)std::memcpy(&x,&u,4);
  else {const int64_t n=(u&(uint32(1)<<(bits-1)))?int64_t(u)-(int64_t(1)<<bits):u;x=float(double(n)/double(int64_t(1)<<(bits-1)));}
  need(std::isfinite(x),"Input contains nonfinite audio.");out.ch[c][j]=x;
 }
 return out;
}
void writeWav(const fs::path&path,const Wav&w){
 need(!fs::exists(path),"Output already exists; choose a new filename.");
 const size_t n=w.ch[0].size();
 need(n<536870900,"Rendered WAV too large.");
 std::ofstream f(path,std::ios::binary);need(bool(f),"Cannot create output WAV.");
 auto le=[&](uint32 x,int k){for(int i=0;i<k;i++)f.put(char((x>>(i*8))&255u));};
 f.write("RIFF",4);le(uint32(36+n*8),4);f.write("WAVEfmt ",8);le(16,4);le(3,2);le(2,2);le(w.rate,4);le(w.rate*8,4);le(8,2);le(32,2);f.write("data",4);le(uint32(n*8),4);
 for(size_t i=0;i<n;i++)for(int c=0;c<2;c++){uint32 u;std::memcpy(&u,&w.ch[c][i],4);le(u,4);}
 need(bool(f.flush()),"Writing the WAV failed.");
}
Wav render(Effect&e,const Wav&w){
 Wav o;o.rate=w.rate;const size_t frames=w.ch[0].size(),latency=e.proc->getLatencySamples();
 need(latency<=w.rate*30u,"Reported latency exceeds this prototype’s 30-second limit.");
 for(auto& c:o.ch)c.resize(frames);
 std::array<std::array<float,512>,2>in{},out{};
 float*inChannels[]={in[0].data(),in[1].data()},*outChannels[]={out[0].data(),out[1].data()};
 AudioBusBuffers a{},b{};a.numChannels=b.numChannels=2;a.channelBuffers32=inChannels;b.channelBuffers32=outChannels;
 ProcessData pd{};pd.processMode=kOffline;pd.symbolicSampleSize=kSample32;pd.numInputs=pd.numOutputs=1;pd.inputs=&a;pd.outputs=&b;
 for(size_t p=0;p<frames+latency;p+=512){
  const size_t n=std::min<size_t>(512,frames+latency-p);pd.numSamples=int32(n);a.silenceFlags=0;b.silenceFlags=0;
  for(int c=0;c<2;c++){in[c].fill(0);out[c].fill(0);if(p<frames)std::copy_n(w.ch[c].data()+p,std::min(n,frames-p),in[c].data());}
  need(e.proc->process(pd)==kResultOk,"Effect failed while processing audio.");
  for(size_t j=0;j<n;j++)if(p+j>=latency)for(int c=0;c<2;c++){const float x=(b.silenceFlags&(1u<<c))?0:out[c][j];need(std::isfinite(x),"Effect produced nonfinite audio.");o.ch[c][p+j-latency]=x;}
 }
 return o;
}
#ifdef _WIN32
int wmain(int argc,wchar_t** argv){
 const auto pathArg=[&](size_t i){return fs::path(argv[i]);};
#else
int main(int argc,char** argv){
 const auto pathArg=[&](size_t i){return fs::u8path(argv[i]);};
#endif
 try{
  if(argc==1){std::cout<<"Dub Mix Stage VST3 Player\n  list <trusted.vst3>\n  probe <trusted.vst3> [class-index]\n  render <trusted.vst3> <input.wav> <new.wav> [class-index]\n";return 0;}
  const auto action=pathArg(1).u8string();
  need((action=="list"&&argc==3)||(action=="probe"&&(argc==3||argc==4))||
       (action=="render"&&(argc==5||argc==6)),"Usage: list, probe, or render.");
  const auto path=pathArg(2);
  auto ext=path.extension().wstring();
  std::transform(ext.begin(),ext.end(),ext.begin(),[](wchar_t c){return std::towlower(c);});
  need(ext==L".vst3","Select the owner's installed .vst3 bundle or binary.");
  const auto classIndex=[&](int i){
   if(i>=argc)return -1;
   const auto content=pathArg(i).u8string();size_t used=0;const int n=std::stoi(content,&used);
   need(n>=0&&used==content.size(),"Use an effect class index returned by list.");return n;
  };
  Module m(path);Effect e(m);
  if(action=="list"){for(int32 i=0;i<e.fac->countClasses();i++){PClassInfo x{};if(e.fac->getClassInfo(i,&x)==kResultOk)std::cout<<i<<"  "<<x.name<<"  ["<<x.category<<"]\n";}return 0;}
  if(action=="probe"){
   const uint32 rate=48000;Wav w;w.rate=rate;
   for(auto& c:w.ch)c.resize(rate/2);
   for(size_t i=0;i<w.ch[0].size();i++){const auto v=std::sin(6.283185307179586*1000*i/rate);w.ch[0][i]=float(.25*v);w.ch[1][i]=float(.1*v);}
   e.select(classIndex(3));e.setUp(rate);const auto o=render(e,w);
   std::cout<<std::fixed<<std::setprecision(6)<<"Audio processing completed at 48 kHz. Peak L/R ";
   for(int c=0;c<2;c++){float peak=0;for(float x:o.ch[c])peak=std::max(peak,std::abs(x));std::cout<<peak<<(c==0?" / ":"\n");}
   std::cout<<"Check the vendor activation status; a completed render does not certify licensing or rule out trial silence.\n";return 0;
  }
  auto in=readWav(pathArg(3));e.select(classIndex(5));e.setUp(in.rate);
  auto out=render(e,in);writeWav(pathArg(4),out);std::cout<<"Wrote "<<out.ch[0].size()<<" frames at "<<out.rate<<" Hz.\n";return 0;
 }catch(const std::exception&e){std::cerr<<e.what()<<"\n";return 1;}
}
