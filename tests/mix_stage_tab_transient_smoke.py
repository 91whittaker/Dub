from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
url=sys.argv[1]
addon="""
window.qaTab=()=>{
 const a=new OfflineAudioContext(1,10,48000), b=a.createBuffer(1,48000*3,48000), d=b.getChannelData(0);
 for(const at of [.12,.5,1.2,2.25])for(let i=0;i<1400;i++)d[Math.round(at*48000)+i]=.65*Math.sin(.29*i)*Math.exp(-i/300);
 tracks[0].clips.push({name:'Transient QA',buffer:b,at:3,from:.3,length:1.3});
 tracks[1].clips.push({name:'Other track',buffer:b,at:1,from:0,length:3});
 active=tracks[0].id;stripOverride=null;setEditCursor(3,false,false);draw();
 $('scroll').setAttribute('tabindex','-1');$('scroll').focus();
 return sourceTransients(b);
};
window.qaTabRead=()=>({editCursor,position:audiblePosition(),running,focus:document.activeElement?.id});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 q=b.new_page()
 js=q.request.get(url+"studio-muse-ready.js").text()+addon
 q.route('**/studio-muse-ready.js?*',lambda r:r.fulfill(body=js,content_type='application/javascript'))
 q.goto(url,wait_until='domcontentloaded')
 q.wait_for_function('typeof qaTab==="function"')
 print('Decoded onsets',q.evaluate('qaTab()'))
 for expected in [3.200,3.900]:
  q.keyboard.press('Tab');q.wait_for_function(f'Math.abs(qaTabRead().editCursor-{expected})<.001')
  timings=q.evaluate('qaTabRead()');assert timings['position']==0;print(timings)
 q.keyboard.press('Tab');q.wait_for_function("document.querySelector('#status').textContent.includes('No later transient')")
 assert abs(q.evaluate('qaTabRead().editCursor')-3.900)<.001
 q.keyboard.press('Alt+Tab');q.wait_for_function('Math.abs(qaTabRead().editCursor-3.200)<.001');assert q.evaluate('qaTabRead().position')==0
 q.keyboard.press('Alt+Tab');q.wait_for_function("document.querySelector('#status').textContent.includes('No earlier transient')");assert abs(q.evaluate('qaTabRead().editCursor')-3.200)<.001
 q.keyboard.press('Tab');q.wait_for_function('Math.abs(qaTabRead().editCursor-3.900)<.001');print('Option+Tab moves backward on selected trimmed clip, playback untouched')
 q.evaluate("document.querySelector('#bpm').focus()");q.keyboard.press('Tab')
 assert abs(q.evaluate('qaTabRead().editCursor')-3.900)<.001 and q.evaluate('qaTabRead().focus')!='bpm'
 q.evaluate("qaTab();document.querySelector('#play').click()");q.wait_for_function("qaTabRead().running")
 q.evaluate("document.querySelector('#scroll').focus()")
 q.keyboard.press('Tab');q.wait_for_function("Math.abs(qaTabRead().editCursor-3.200)<.001")
 timings=q.evaluate('qaTabRead()');assert 0<=timings["position"]<3.15 and timings['running'];print('During playback',timings)
