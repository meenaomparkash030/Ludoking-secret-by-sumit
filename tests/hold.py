from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(args=['--allow-file-access-from-files','--mute-audio'])
 page=b.new_page(viewport={'width':360,'height':640},has_touch=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto((Path(__file__).resolve().parents[1]/'assets/index.html').as_uri())
 ev=page.evaluate;cdp=page.context.new_cdp_session(page);w=page.wait_for_timeout
 def press(a):page.locator('[data-act="'+a+'"]').tap()
 def touch(kind,pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
 def hold(n,ms,pts=[(90,300),(180,330),(270,300)]):
  touch('touchStart',pts[:n]);w(ms);touch('touchEnd',[])
 press('local');press('chooserNext');press('play');w(1200)
 hold(3,500);w(100);assert ev('g.lucky===-1&&g.rolls===0'),'short hold'
 hold(2,2300);assert ev('g.lucky===-1&&g.rolls===0')
 hold(3,1200);assert ev('g.lucky===0&&g.face[0]===6'),ev('[g.lucky,g.face,stage]')
 w(900);assert page.locator('.cloud').count()==1
 page.screenshot(path='/home/claude/cloud.png')
 hold(3,1200);assert ev('g.lucky===0')
 hold(2,1200);assert ev('g.lucky===0'),'needs 2 s'
 hold(2,2300);assert ev('g.lucky===-1'),'off'
 assert page.locator('.cloud').count()==0
 page.reload();press('resume');w(500)
 bb=ev("()=>{const r=$('die'+g.turn).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
 n=ev('g.rolls');page.touchscreen.tap(*bb);w(1200);assert ev('g.rolls')==n+1,'normal tap'
 assert not errors,errors
 print('PASS gesture')
 b.close()
