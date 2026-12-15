"""离线回归测试，使用现有 Edge 与 Playwright。"""
import base64
import json
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from server import PreviewHandler

EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'


class QuietHandler(PreviewHandler):
    def log_message(self, *args):
        pass


def run():
    with ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as pw:
                exercise(pw, f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
            thread.join()


def exercise(pw, site):
    browser = pw.chromium.launch(executable_path=EDGE, headless=True)
    errors=[]
    def page(width=390,height=844):
        context=browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True)
        p=context.new_page();p.on('pageerror',lambda error:errors.append(str(error)));p.set_default_timeout(8000);return p
    maker=page();maker.goto(site);maker.tap('#start');maker.tap('#openDecor');maker.tap('[data-category="paint"]')
    maker.fill('#colorHex','#a65ac8');maker.locator('#colorHex').blur();maker.tap('#tintTree');assert maker.evaluate('state.tint')=='#a65ac8'
    maker.tap('#startPaint');box=maker.locator('#scene').bounding_box()
    maker.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);maker.mouse.down();maker.mouse.move(box['x']+box['width']/2+35,box['y']+box['height']/2+55,steps=10);maker.mouse.up()
    assert maker.evaluate('state.strokes.length')==1
    maker.tap('#paintUndo');assert maker.evaluate('state.strokes.length')==0
    maker.evaluate('redo()');assert maker.evaluate('state.strokes.length')==1
    maker.tap('#paintDone');maker.tap('#snow')
    for key,value in [('snowSize','2.5'),('snowDensity','1.4'),('snowSpeed','0.5')]:
        maker.locator('#'+key).fill(value);maker.locator('#'+key).dispatch_event('input');maker.locator('#'+key).dispatch_event('change')
    maker.tap('#snowDialog .icon-button');assert maker.evaluate('state.snowSize')==2.5
    maker.tap('#openDecor');maker.tap('[data-category="photo"]')
    # 由浏览器创建无外部依赖的测试图片。
    photo=maker.evaluate('''()=>{const c=document.createElement('canvas');c.width=120;c.height=80;const g=c.getContext('2d');g.fillStyle='#db8378';g.fillRect(0,0,120,80);g.fillStyle='#fbf1dc';g.fillRect(20,20,80,40);return c.toDataURL('image/png').split(',')[1]}''')
    maker.locator('#photoFile').set_input_files(dict(name='memory.png',mimeType='image/png',buffer=base64.b64decode(photo)))
    maker.wait_for_function('state.ornaments.length===1');maker.tap('[data-action="rotate"]');maker.fill('#angleNumber','136');maker.tap('#rotateDialog .icon-button')
    assert round(maker.evaluate('state.ornaments[0].rotation*180/Math.PI'))==136
    maker.tap('#undo');assert maker.evaluate('state.ornaments[0].rotation')==0
    maker.tap('#redo');maker.tap('[data-action="message"]');maker.fill('#memoText','照片里的冬天🎄\n一起看雪');maker.tap('#memoForm [value="save"]')
    maker.evaluate("addDecoration('ornament','heart',80,420,.8);state.ornaments.at(-1).memo='第二件独立的心意';commit()")
    maker.tap('#finish');maker.fill('#recipient','朋友');maker.fill('#wish','愿你平安喜乐');maker.fill('#sender','小松');maker.tap('#share');maker.wait_for_function('!document.querySelector("#shareUrl").hidden')
    link=maker.input_value('#shareUrl')
    assert '#tree=v3.' in link and maker.locator('#myWorks,#replyForm,#replies').count()==0
    assert len(link)<1800 and maker.evaluate('state.ornaments[0].image.length')>0
    print('单图链接长度',len(link))
    recipient=page()
    requests=[]
    recipient.on('request',lambda req:requests.append((req.method,req.url)))
    recipient.goto(site)
    recipient.evaluate("localStorage.setItem(storageKey,JSON.stringify({...defaultState,tree:'pink'}))")
    draft=recipient.evaluate('localStorage.getItem(storageKey)')
    recipient.goto('about:blank');recipient.goto(link);recipient.wait_for_selector('.memo-pin')
    gift=recipient.evaluate('async()=>await loadGift()');scene=gift['scene']
    assert gift['recipient']=='朋友' and gift['sender']=='小松' and gift['wish']=='愿你平安喜乐'
    assert scene['tint']=='#a65ac8' and scene['strokes'] and scene['snowSize']==2.5
    assert scene['snowDensity']==1.4 and scene['snowSpeed']==0.5
    assert scene['ornaments'][0]['frame']=='circle' and round(scene['ornaments'][0]['rotation']*180/3.14159)==136
    assert recipient.evaluate('photoCache.size===1 && [...photoCache.values()][0].naturalWidth>0')
    assert recipient.locator('#replyForm,#replies,#myWorks').count()==0
    for i,text in enumerate(['照片里的冬天🎄\n一起看雪','第二件独立的心意']):
        recipient.locator('.memo-pin').nth(i).tap()
        assert recipient.inner_text('#viewerMessage')==text
        recipient.tap('.viewer-close')
    recipient.reload();recipient.wait_for_selector('.memo-pin')
    assert recipient.evaluate('localStorage.getItem(storageKey)')==draft
    assert all(method=='GET' and '/api/' not in url and '#tree=' not in url for method,url in requests)
    for width,height in [(320,568),(375,667),(390,844),(430,932),(568,320),(844,390),(768,1024),(1440,900)]:
        recipient.set_viewport_size(dict(width=width,height=height));recipient.wait_for_timeout(50)
        assert recipient.evaluate('giftPage.scrollWidth<=giftPage.clientWidth+1'),(width,height)
        recipient.locator('#readNotes').click()
        assert recipient.evaluate('memoViewer.scrollWidth<=memoViewer.clientWidth+1')
        recipient.locator('.viewer-close').click()
    maker.tap('#shareDialog .icon-button')
    with maker.expect_download() as download:maker.tap('#download')
    assert download.value.suggested_filename.endswith('.png')
    maker.tap('#close');maker.reload();maker.tap('#start')
    assert maker.evaluate('state.ornaments[0].category')=='photo'
    # 相框和局部染色的像素级检查。
    assert maker.evaluate('''()=>{
      const c=document.createElement('canvas');c.width=554;c.height=800;const g=c.getContext('2d');g.translate(277,0);
      const base={...state,tint:null,strokes:[]};drawPaintedFir(g,base);const before=g.getImageData(0,0,554,800).data;
      g.clearRect(-277,0,554,800);drawPaintedFir(g,{...base,strokes:[{color:'#ff0000',erase:false,size:80,opacity:1,points:[-250,350,250,350]}]});const after=g.getImageData(0,0,554,800).data;
      let changed=0;for(let i=0;i<after.length;i+=4){if(before[i+3]===0&&after[i+3]!==0)return false;if(before[i]!==after[i])changed++;}return changed>100;
    }''')
    # 重复照片只编码一次，10 张照片和 5 种相框都能恢复。
    multi=maker.evaluate("""async()=>{
      const photo=state.ornaments[0];state.ornaments=[];
      for(let i=0;i<10;i++){
        const c=document.createElement('canvas');c.width=240;c.height=180;
        const g=c.getContext('2d');const image=g.createImageData(c.width,c.height);
        for(let j=0;j<image.data.length;j+=4){image.data[j]=Math.random()*255;image.data[j+1]=i*24;image.data[j+2]=Math.random()*255;image.data[j+3]=255;}
        g.putImageData(image,0,0);
        state.ornaments.push({...photo,frame:['circle','polaroid','heart','original','star'][i%5],image:i===9?state.ornaments[0].image:c.toDataURL('image/webp',.8)});
      }
      return publishGift();
    }""")
    assert len(multi.split('#tree=')[1].split('.'))==12
    print('多图链接长度',len(multi))
    check=page();check.goto(multi);check.wait_for_selector('.memo-pin')
    assert check.locator('.memo-pin').count()==10 and check.evaluate('photoCache.size')==9
    check.goto(multi[:-9]);check.wait_for_function('document.querySelector("#giftTitle").textContent.includes("没有送完整")')
    # 无压缩流的浏览器也能生成和还原普通链接。
    plain=maker.evaluate("""async()=>{window.CompressionStream=undefined;state.ornaments=[];return publishGift()}""")
    assert '#tree=v3.u' in plain
    check.goto('about:blank');check.goto(plain);check.wait_for_function('document.querySelector("#giftWish").textContent==="愿你平安喜乐"')
    assert check.locator('#giftNotes').is_hidden()
    # 旧 v1 二进制和 v2 JSON 各用一条已知格式链接。
    v1=bytes([1,0,0,0,0,3,0,0,0,0,1,9,10,90,13,172,80,0,2,104,105])
    v2=json.dumps(dict(scene=scene,recipient='旧友',wish='冬日',sender='小冬')).encode()
    for version,raw,expected in [('',v1,'hi'),('v2.',v2,'照片里的冬天🎄\n一起看雪')]:
        check.goto('about:blank');check.goto(site+'#tree='+version+base64.urlsafe_b64encode(raw).decode().rstrip('='))
        check.wait_for_selector('.memo-pin');check.locator('.memo-pin').first.click();assert check.inner_text('#viewerMessage')==expected
    assert not errors,errors
    browser.close()
    print('通过：涂色、旋转、飘雪、照片、PNG、跨浏览器留言、草稿隔离、8 种尺寸、截断提示、旧链接兼容')


if __name__=='__main__':
    run()
