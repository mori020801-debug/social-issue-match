"""Run with the local Auth + Firestore emulators only. No real project credentials."""
import os, json, urllib.request, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

PROJECT = 'demo-social-issue-match'
base = 'http://127.0.0.1:8765/index.html'
sdk = Path(__file__).parent/'node_modules/firebase'
email = uuid.uuid4().hex+'@example.test'
password = 'Local-test-9876'
def request(url, body, method='POST', headers=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method=method,
        headers={'Content-Type':'application/json',**(headers or {})})
    return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req))
uid = request('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{'email':email,'password':password,'returnSecureToken':True})['localId']
request(f'http://127.0.0.1:8080/v1/projects/{PROJECT}/databases/(default)/documents/teachers/{uid}',{'fields':{'active':{'booleanValue':True}}},'PATCH',{'Authorization':'Bearer owner'})
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--no-sandbox'])
    def context():
        c=b.new_context(viewport={'width':390,'height':844})
        c.add_init_script("window.FIREBASE_CONFIG={apiKey:'demo-key',authDomain:'localhost',projectId:'demo-social-issue-match'}")
        def route(r):
            name=r.request.url.split('/')[-1]
            js=(sdk/name).read_text()
            if name=='firebase-firestore-compat.js':
                js += """
;const emulatorInit=firebase.initializeApp;
firebase.initializeApp=function(...args){
 const app=emulatorInit.apply(this,args);
 app.auth().useEmulator('http://127.0.0.1:9099',{disableWarnings:true});
 app.firestore().useEmulator('127.0.0.1',8080);
 return app;
};
"""
            r.fulfill(body=js,content_type='application/javascript')
        c.route('https://www.gstatic.com/firebasejs/**',route)
        return c
    def click(page,op):
        page.wait_for_function("typeof busy !== 'undefined' && !busy")
        page.locator('[data-do="'+op+'"]').first.click()
        page.wait_for_function('!busy')
    teacher=context().new_page();teacher.on('dialog',lambda d:d.accept())
    teacher.goto(base+'?mode=live&view=teacher')
    teacher.locator('#mail').fill(email);teacher.locator('#pass').fill(password);click(teacher,'login')
    teacher.locator('#room').fill('同期検証');teacher.locator('#cap').fill('2');click(teacher,'new')
    teacher.wait_for_selector('#dash');invite=teacher.evaluate('sharedURL()')
    cs=[context(),context()];students=[]
    for c in cs:
        p=c.new_page();students.append(p);p.goto(invite);p.locator('#nick').fill('同名');assert p.locator('#firstJoin').is_checked()
        if len(students)==1:
            p.evaluate("()=>{window.realCalibrate=calibrate;calibrate=async()=>{throw Error('test clock unavailable')}}")
        click(p,'join')
        expect(p.get_by_text('参加登録が完了しました',exact=True)).to_be_visible()
        assert p.locator('#nick').count()==0
        expect(p.locator('main')).not_to_contain_text('参加番号')
    a,z=students
    a.evaluate('()=>{calibrate=window.realCalibrate}')
    expect(teacher.locator('#roster')).to_contain_text('同名の登録あり')
    click(a,'refresh');click(a,'showSupport');expect(a.locator('dialog')).to_contain_text('参加番号 '+str(a.evaluate('my.num')));code=a.locator('dialog strong').inner_text();click(a,'dismiss')
    click(z,'showSupport');click(teacher,'start')
    expect(z.locator('dialog')).not_to_be_visible()
    for p in students:
        expect(p.get_by_role('heading',name='社会課題の探索',exact=True)).to_be_visible()
        assert p.locator('#nick,#search').count()==0 and p.locator('.category').count()==12
        expect(p.locator('main')).not_to_contain_text('参加番号')
    assert teacher.evaluate('listed().filter(p=>completed(p,0)).length')==2
    click(teacher,'pause')
    for p in students:expect(p.get_by_text('一時停止中',exact=True)).to_be_visible()
    left=a.evaluate('session.left');click(teacher,'extend:30');a.wait_for_function('session.left === '+str(left+30000));click(teacher,'pause')
    click(a,'group:0');click(a,'issue:Q01');assert a.locator('dialog a').count()==0
    click(a,'pick:issues:Q01');click(a,'ready');a.wait_for_function("!dirty && my.issues.includes('Q01')")
    original=a.evaluate('my.num');a.close();a=cs[0].new_page();a.goto(invite);a.wait_for_function("typeof my!='undefined' && my?.issues.includes('Q01') && !!draft");assert a.evaluate('my.num')==original
    cs[0].set_offline(True);click(teacher,'next');cs[0].set_offline(False)
    expect(a.get_by_role('heading',name='アプローチ',exact=True)).to_be_visible(timeout=20000)
    a.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    for step in range(3,7):
        click(teacher,'next');teacher.wait_for_function('session.step === '+str(step))
    expect(a.locator('[data-do="submit"]')).to_be_visible();click(a,'submit')
    expect(a.get_by_text('回答を受け付けました',exact=True)).to_be_visible()
    teacher.locator('summary').filter(has_text='参加者・代理入力').click()
    teacher.locator('#supportCode').fill('0'*24);click(teacher,'findSupport');expect(teacher.locator('#notice')).to_contain_text('該当する控えがありません')
    teacher.locator('#supportCode').evaluate("n=>n.value=''");teacher.locator('#supportCode').fill(code);click(teacher,'findSupport');expect(teacher.locator('dialog')).to_contain_text('参加番号 '+str(original));click(teacher,'dismiss')
    teacher.locator('summary').filter(has_text='学生用URL・受付設定').click()
    click(teacher,'extra');expect(teacher.locator('#seatCapacity')).to_have_text('3')
    late=context().new_page();late.goto(invite);late.locator('#nick').fill('遅刻テスト');click(late,'join')
    expect(late.locator('[data-do="submit"]')).to_be_visible()
    assert late.locator('#nick').count()==0 and late.evaluate('current().i')==6
    click(teacher,'exclude:'+late.evaluate('key'))
    zid=z.evaluate('key');click(teacher,'exclude:'+zid);expect(teacher.locator('#liveProgress')).to_contain_text(' / 1人')
    click(teacher,'exclude:'+zid);expect(teacher.locator('#liveProgress')).to_contain_text(' / 2人')
    teacher.locator('#partial').check();expect(teacher.locator('#targetCount')).to_contain_text('編成対象 1人')
    teacher.locator('#partial').uncheck()
    click(teacher,'lock');click(teacher,'match');click(teacher,'publish')
    expect(a.get_by_text('1番テーブルへ')).to_be_visible()
    a.reload();expect(a.get_by_text('1番テーブルへ')).to_be_visible()
    fresh=context().new_page();fresh.goto(invite);expect(fresh.locator('#firstJoin')).to_be_visible();assert fresh.locator('#firstJoin').is_checked() is True
    # Destroy only the session's auth state in the original browser. Local marker must prevent allocation.
    a.evaluate('auth.signOut()');a.reload();expect(a.get_by_text('以前の参加記録があります',exact=True)).to_be_visible()
    assert teacher.evaluate('listed().length')==3
    click(teacher,'end')
    z.wait_for_function("session.stage === 'ended'")
    expect(z.get_by_text('先生に確認してください',exact=True)).to_be_visible()
    print('PASS two independent browser clients: Auth + Firestore, start, pause, resume, extension, reconnect, close/rejoin, publish, support check, lost auth and session end.')
    b.close()
