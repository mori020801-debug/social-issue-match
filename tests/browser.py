"""Run against a static server. BASE_URL and CHROMIUM are optional."""
import os, re
from playwright.sync_api import sync_playwright
base=os.environ.get("BASE_URL","http://127.0.0.1:8765/index.html")
with sync_playwright() as driver:
 browser=driver.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,args=["--no-sandbox"])
 ctx=browser.new_context(viewport={"width":390,"height":844})
 errors=[];p=ctx.new_page();p.on("pageerror",lambda e:errors.append(str(e)))
 def button(p,name):return p.get_by_role("button",name=re.compile("^"+re.escape(name)+"(?:$|\\s)"))
 def click(p,name):button(p,name).click(timeout=4000)
 p.goto(base);click(p,"学生として体験");p.locator("#nick").fill("架空A");click(p,"授業に参加する");p.locator("#browser").wait_for();assert p.locator("#nick,#search").count()==0
 for width in (320,375,390,430):
  p.set_viewport_size({"width":width,"height":700});assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert p.locator(".category").count()==12
 p.locator('[data-do="group:0"]').click();click(p,"子どもの貧困")
 p.locator('dialog [data-do="issue:Q02"]').click();click(p,"この課題を選ぶ")
 click(p,"子どもの貧困");click(p,"この課題を選ぶ");click(p,"← 分野一覧に戻る");assert p.locator(".category").count()==12
 p.locator("#countPick").click();p.locator('[data-do="up:1"]').click();assert p.evaluate("draft.issues[0]")== "Q01";click(p,"閉じる");p.reload()
 p.locator("#countPick").click();assert "第1希望" in p.locator("dialog").inner_text();click(p,"閉じる")
 click(p,"保存して次へ")
 for x in ["直接支援","情報発信・啓発","調査・研究","イベント・体験"]:click(p,x)
 assert "最大3" in p.locator("#notice").inner_text()
 click(p,"保存して次へ");click(p,"配慮");click(p,"保存して次へ");click(p,"料理");click(p,"人の話を聞く");click(p,"保存して次へ")
 button(p,"調べる").first.click()
 assert p.locator(".axis").count()==5 and p.evaluate("draft.style.every(n=>n===0)")
 for width in (320,375,390,430):
  p.set_viewport_size({"width":width,"height":700});assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  for axis in p.locator(".axis").all():
   buttons=axis.locator("button");assert buttons.count()==5
   def positions():return buttons.evaluate_all("bs=>bs.map(b=>[b.offsetLeft,b.offsetTop,b.offsetWidth,b.offsetHeight])")
   before=positions();assert max(v[2] for v in before)-min(v[2] for v in before)<=1 and len(set(v[1] for v in before))==1
   ends=axis.locator(".ends span").all();assert ends[0].bounding_box()["x"]<ends[1].bounding_box()["x"]
   buttons.nth(2).click();assert buttons.nth(2).get_attribute("aria-pressed")=="true" and positions()==before
   buttons.nth(2).click();assert buttons.nth(2).get_attribute("aria-pressed")=="false"
 p.locator("fieldset").first.get_by_role("button",name="3",exact=True).click();click(p,"保存して次へ")
 click(p,"価値観を修正");click(p,"信頼");click(p,"確認画面に戻る");assert "信頼" in p.locator("main").inner_text()
 click(p,"確認して回答を送信");assert "回答を受け付けました" in p.locator("main").inner_text()
 sid=p.evaluate("sid");a=ctx.new_page();a.on("pageerror",lambda e:errors.append(str(e)));a.on("dialog",lambda d:d.accept())
 a.goto(base+"?mode=demo&view=teacher&s="+sid);click(a,"回答を締め切る");click(a,"自動編成を実行");click(a,"確認して確定・公開");p.get_by_text("1番テーブルへ").wait_for();assert not p.locator("#clock").count()
 click(a,"授業一覧");click(a,"水曜日2限を作成");click(a,"架空の回答を追加");click(a,"回答開始");click(a,"＋30秒");click(a,"一時停止／再開");assert a.evaluate("session.paused");click(a,"一時停止／再開");click(a,"次のステップ");assert a.evaluate("current().i")==2
 click(a,"回答を締め切る");click(a,"自動編成を実行");a.get_by_text("学生の移動・交換").click();a.locator("#swapId").select_option(index=8);click(a,"交換");assert a.evaluate("new Set(plan.teams.flat()).size")==60
 assert a.evaluate("document.documentElement.scrollWidth <= innerWidth");a.goto(base+"?view=offline");click(a,"架空の60人で試す");click(a,"チーム編成")
 with a.expect_download():click(a,"結果CSVを保存")
 assert not errors,errors
 print("PASS mobile Chromium: registration, 7 steps, limit, draft reload, edit, submit, teacher lock/match/swap/publish, student result, timer, offline CSV")
 browser.close()
