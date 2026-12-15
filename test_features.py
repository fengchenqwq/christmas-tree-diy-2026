"""运行 python test_features.py。使用已安装的 Playwright 和 Edge，不安装依赖。"""
import base64
import json
from pathlib import Path
import tempfile
import threading
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright
from server import Server, Store

EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

def run():
    with tempfile.TemporaryDirectory(prefix='tree-tests-') as folder:
        database = Path(folder)/'test.sqlite3'
        server = Server(('127.0.0.1', 0), Store(database))
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        site = f'http://127.0.0.1:{server.server_port}/'
        def request(path, data=None, headers=None):
            raw = None if data is None else json.dumps(data).encode()
            req = Request(site+path, data=raw, headers={'Content-Type':'application/json',**(headers or {})})
            try:
                with urlopen(req,timeout=10) as response: return response.status, json.load(response)
            except HTTPError as error: return error.code, json.load(error)
        try:
            with sync_playwright() as pw:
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
                link=maker.input_value('#shareUrl');assert '#gift=' in link
                gift_id=link.split('#gift=')[1]
                status,gift=request('api/gifts/'+gift_id);assert status==200
                assert gift['scene']['tint']=='#a65ac8' and gift['scene']['snowSize']==2.5 and gift['scene']['strokes']
                assert gift['scene']['ornaments'][0]['image'].startswith('data:image/')
                recipient=page();recipient.goto(site);recipient.evaluate("localStorage.setItem(storageKey,JSON.stringify({...defaultState,tree:'pink'}))")
                draft=recipient.evaluate('localStorage.getItem(storageKey)');recipient.goto(link);recipient.wait_for_selector('.memo-pin');recipient.locator('.memo-pin').first.tap()
                assert recipient.inner_text('#viewerMessage')=='照片里的冬天🎄\n一起看雪'
                recipient.fill('#replyName','<朋友>');recipient.fill('#replyText','收到啦❤️\n<script>window.hacked=1</script>');recipient.tap('#sendReply')
                recipient.wait_for_function('document.querySelector("#replyList").textContent.includes("收到啦")')
                assert recipient.evaluate('window.hacked') is None
                recipient.tap('.viewer-close');recipient.locator('.memo-pin').nth(1).tap();recipient.wait_for_function('!document.querySelector("#replyStatus").textContent.includes("正在")')
                assert recipient.locator('#replyList article').count()==0
                recipient.tap('.viewer-close');recipient.reload();recipient.wait_for_selector('.memo-pin');recipient.locator('.memo-pin').first.tap();recipient.wait_for_selector('#replyList article')
                assert recipient.evaluate('localStorage.getItem(storageKey)')==draft
                # 同一作品制作人端也能看到回复。
                owner=page();owner.goto(link);owner.wait_for_selector('.memo-pin');owner.locator('.memo-pin').first.tap();owner.wait_for_selector('#replyList article');assert '收到啦' in owner.inner_text('#replyList')
                owner.tap('.viewer-close')
                for width,height in [(320,568),(375,667),(390,844),(430,932),(568,320),(844,390),(768,1024),(1440,900)]:
                    owner.set_viewport_size(dict(width=width,height=height));owner.wait_for_timeout(50)
                    assert owner.evaluate('giftPage.scrollWidth<=giftPage.clientWidth+1'),(width,height)
                    owner.locator('.memo-pin').first.click();assert owner.evaluate('memoViewer.scrollWidth<=memoViewer.clientWidth+1')
                    owner.locator('.viewer-close').click()
                maker.tap('#shareDialog .icon-button')
                with maker.expect_download() as download:maker.tap('#download')
                assert download.value.suggested_filename.endswith('.png')
                maker.tap('#close');maker.tap('#brand');maker.tap('#myWorks');assert maker.locator('.work-entry').count()==1;maker.tap('#worksDialog .icon-button');maker.reload()
                maker.tap('#start');assert maker.evaluate('state.ornaments[0].category')=='photo'
                # 相框和局部染色的像素级检查。
                assert maker.evaluate('''()=>{
                  const c=document.createElement('canvas');c.width=554;c.height=800;const g=c.getContext('2d');g.translate(277,0);
                  const base={...state,tint:null,strokes:[]};drawPaintedFir(g,base);const before=g.getImageData(0,0,554,800).data;
                  g.clearRect(-277,0,554,800);drawPaintedFir(g,{...base,strokes:[{color:'#ff0000',erase:false,size:80,opacity:1,points:[-250,350,250,350]}]});const after=g.getImageData(0,0,554,800).data;
                  let changed=0;for(let i=0;i<after.length;i+=4){if(before[i+3]===0&&after[i+3]!==0)return false;if(before[i]!==after[i])changed++;}return changed>100;
                }''')
                # 保留 v1 旧链接。
                legacy=maker.evaluate("()=>{state.ornaments=state.ornaments.filter(o=>o.category!=='photo');return makeLegacyLink()}")
                old=page();old.goto(legacy);old.wait_for_selector('.memo-pin');old.locator('.memo-pin').first.tap();assert old.locator('#replyForm').is_hidden()
                old.goto(site+'#tree=v2.invalid');old.wait_for_function('document.querySelector("#giftTitle").textContent.includes("没有送完整")')
                # 未开通云端时诚实降级为只读链接，并保留新设置。
                static=page();static.route('**/*',lambda route:route.continue_())
                html=(Path('index.html')).read_text(encoding='utf-8');html=html.replace('content=""','content=""',1)
                static.goto(Path('index.html').resolve().as_uri());static.tap('#start');static.evaluate("addDecoration('ornament','heart',0,350,.8);state.ornaments[0].memo='静态留言';state.snowSize=2;state.tint='#22aa77';commit()")
                static.tap('#finish');static.tap('#share');static.wait_for_function('!document.querySelector("#shareUrl").hidden');v2=static.input_value('#shareUrl');assert '#tree=v2.' in v2
                static.goto(Path('index.html').resolve().as_uri()+'#'+v2.split('#')[1]);static.wait_for_selector('.memo-pin');assert static.evaluate('async()=> (await loadGift()).scene.snowSize')==2
                assert not errors,errors
                browser.close()
            # 不信任客户端，拒绝异常类型、跨域写入和私有文件请求。
            assert request('api/gifts',gift,{'Origin':'https://not-allowed.example'})[0]==403
            assert request('server.py')[0]==404
            bad=json.loads(json.dumps(gift));bad['scene']['snowSize']=100;assert request('api/gifts',bad)[0]==400
            bad=json.loads(json.dumps(gift));bad['scene']['ornaments'][0]['image']='data:image/svg+xml;base64,AAAA';assert request('api/gifts',bad)[0]==400
            assert request('api/gifts/'+gift_id+'/replies',dict(item=999,name='x',text='y'))[0]==400
            restored=Store(database)
            with restored.connect() as db:
                assert db.execute('SELECT COUNT(*) FROM gifts').fetchone()[0]>=1
                assert db.execute('SELECT COUNT(*) FROM replies').fetchone()[0]==1
            print('PASS: 编辑、照片、涂色蒙版、撤销、精确旋转、雪花、保存、双端回复、刷新、草稿隔离、8尺寸、图片下载、v1/v2链接、安全校验、数据库重开')
        finally:
            server.shutdown();server.server_close();thread.join()

if __name__=='__main__':run()
