// First-party deterministic VST3 gain fixture. Not a shipped effect.
#include "pluginterfaces/base/ipluginbase.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/vstspeaker.h"
#include <cstring>
#include <algorithm>
using namespace Steinberg;using namespace Steinberg::Vst;
static bool eq(const TUID a,const TUID b){return std::memcmp(a,b,16)==0;}
static const TUID cid=INLINE_UID(0xA03233CE,0x62A44F00,0x80108131,0xDE77CB21);
struct Gain final:IComponent,IAudioProcessor {
 uint32 refs=1;bool initialized=false,active=false,running=false;
 tresult PLUGIN_API queryInterface(const TUID x,void**p)override{*p=nullptr;if(eq(x,INLINE_UID_OF(FUnknown))||eq(x,INLINE_UID_OF(IComponent)))*p=static_cast<IComponent*>(this);else if(eq(x,INLINE_UID_OF(IAudioProcessor)))*p=static_cast<IAudioProcessor*>(this);else return kNoInterface;addRef();return kResultOk;}
 uint32 PLUGIN_API addRef()override{return ++refs;}
 uint32 PLUGIN_API release()override{auto n=--refs;if(!n)delete this;return n;}
 tresult PLUGIN_API initialize(FUnknown*h)override{initialized=h!=nullptr;return initialized?kResultOk:kResultFalse;}
 tresult PLUGIN_API terminate()override{initialized=false;return kResultOk;}
 tresult PLUGIN_API getControllerClassId(TUID c)override{std::memset(c,0,16);return kNotImplemented;}
 tresult PLUGIN_API setIoMode(IoMode)override{return kResultOk;}
 int32 PLUGIN_API getBusCount(MediaType t,BusDirection)override{return t==kAudio?1:0;}
 tresult PLUGIN_API getBusInfo(MediaType,BusDirection,int32,BusInfo&)override{return kNotImplemented;}
 tresult PLUGIN_API getRoutingInfo(RoutingInfo&,RoutingInfo&)override{return kNotImplemented;}
 tresult PLUGIN_API activateBus(MediaType,BusDirection,int32,TBool)override{return kResultOk;}
 tresult PLUGIN_API setActive(TBool x)override{active=x;return kResultOk;}
 tresult PLUGIN_API setState(IBStream*)override{return kNotImplemented;}
 tresult PLUGIN_API getState(IBStream*)override{return kNotImplemented;}
 tresult PLUGIN_API setBusArrangements(SpeakerArrangement*i,int32 ni,SpeakerArrangement*o,int32 no)override{return ni==1&&no==1&&*i==SpeakerArr::kStereo&&*o==SpeakerArr::kStereo?kResultOk:kResultFalse;}
 tresult PLUGIN_API getBusArrangement(BusDirection,int32,SpeakerArrangement&a)override{a=SpeakerArr::kStereo;return kResultOk;}
 tresult PLUGIN_API canProcessSampleSize(int32 s)override{return s==kSample32?kResultOk:kResultFalse;}
 uint32 PLUGIN_API getLatencySamples()override{return 0;}
 tresult PLUGIN_API setupProcessing(ProcessSetup&s)override{return s.processMode==kOffline&&s.maxSamplesPerBlock==512?kResultOk:kResultFalse;}
 tresult PLUGIN_API setProcessing(TBool x)override{running=x;return kResultOk;}
 tresult PLUGIN_API process(ProcessData&d)override{if(!(active&&initialized&&running&&d.numInputs==1&&d.numOutputs==1))return kResultFalse;for(int c=0;c<2;c++)for(int i=0;i<d.numSamples;i++)d.outputs[0].channelBuffers32[c][i]=.5f*d.inputs[0].channelBuffers32[c][i];return kResultOk;}
 uint32 PLUGIN_API getTailSamples()override{return 0;}
};
struct Factory final:IPluginFactory{
 uint32 refs=0;
 tresult PLUGIN_API queryInterface(const TUID x,void**p)override{*p=nullptr;if(!eq(x,INLINE_UID_OF(FUnknown))&&!eq(x,INLINE_UID_OF(IPluginFactory)))return kNoInterface;*p=static_cast<IPluginFactory*>(this);addRef();return kResultOk;}
 uint32 PLUGIN_API addRef()override{return ++refs;}
 uint32 PLUGIN_API release()override{return --refs;}
 tresult PLUGIN_API getFactoryInfo(PFactoryInfo*i)override{*i=PFactoryInfo{};return kResultOk;}
 int32 PLUGIN_API countClasses()override{return 1;}
 tresult PLUGIN_API getClassInfo(int32 n,PClassInfo*i)override{if(n!=0)return kInvalidArgument;*i=PClassInfo{};std::memcpy(i->cid,cid,16);std::strcpy(i->name,"Dub QA half-gain");std::strcpy(i->category,kVstAudioEffectClass);i->cardinality=PClassInfo::kManyInstances;return kResultOk;}
 tresult PLUGIN_API createInstance(FIDString c,FIDString i,void**p)override{
  *p=nullptr;if(!eq(c,cid)||!eq(i,INLINE_UID_OF(IComponent)))return kNoInterface;
  *p=static_cast<IComponent*>(new Gain);return kResultOk;
 }
};
#ifndef _WIN32
extern "C" bool ModuleEntry(void*){return true;}
extern "C" bool ModuleExit(){return true;}
#define DUB_EXPORT __attribute__((visibility("default")))
#else
#define DUB_EXPORT __declspec(dllexport)
#endif
extern "C" DUB_EXPORT IPluginFactory* PLUGIN_API GetPluginFactory(){static Factory f;f.addRef();return &f;}
