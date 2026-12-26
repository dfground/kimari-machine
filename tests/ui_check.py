"""画面の確認。実行: python3 tests/ui_check.py [画像の保存先]
エラーがないこと、幅360pxで見切れないこと、遊ぶ・作る・保存の保護が動くことを見る。"""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../app/src/main/assets")
OUT = sys.argv[1] if len(sys.argv) > 1 else None
KEY = "kimari.machines.v1"

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/index.html"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
    for name, w, h in [("phone", 360, 740), ("portrait", 800, 1232), ("landscape", 1280, 752)]:
        ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="no-preference" if name == "landscape" else "reduce")
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in m.location.get("url", "") else None)

        def look(tag):
            over = pg.evaluate("""() => [...document.querySelectorAll('#app *')].filter(e => !e.closest('svg') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1 || (e.matches('button,.key i') && e.scrollWidth > e.clientWidth + 1))).map(e => e.outerHTML.slice(0, 90))""")
            assert not over, (name, tag, over)
            assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), (name, tag)
            if OUT: pg.screenshot(path=f"{OUT}/{name}_{tag}.png", full_page=name == "phone")
        def idle(x): pg.wait_for_selector(f'.key.new[data-x="{x}"]')
        def play_rule(rule, wrong_first):
            """保存した機械を遊ぶ。答えは rules.js で計算する"""
            f = lambda x: pg.evaluate("([r,x]) => Rules.run(r,x)", [rule, x])
            for x in (3, 8, 0): pg.click(f'.key[data-x="{x}"]'); idle(x)
            pg.click("#hint"); look(rule["k"] + "_try")
            q = lambda: int("".join(c for c in pg.text_content("#inText") if c.isdigit()))
            for first in ([True, False] if wrong_first else [False]):
                pg.click("#goGuess"); look(rule["k"] + "_guess")
                for i in range(1 if first else 3):
                    x = q(); y = f(x)
                    if rule["t"] == "num":
                        for c in str(y + (1 if first else 0)): pg.click(f'[data-n="{c}"]')
                        pg.click("#ok")
                    else: pg.click("#yes" if y != first else "#no")
                    if first: idle(x); assert "ちがった" in pg.inner_text(".say")
                    elif i < 2: pg.wait_for_function("n => document.querySelectorAll('.dots b.ok').length === n", arg=i + 1)
            pg.wait_for_selector("#end"); assert "当たり" in pg.inner_text(".say"); look(rule["k"] + "_won")
            pg.click("#end")

        pg.goto(URL); look("home0")
        for t in ("#goNum", "#goPass"):
            pg.click(t); pg.click('.key[data-x="5"]'); idle(5); pg.evaluate("appBack()")
        # 作る: 全部の部品を順に選ぶ
        pg.click("#goMake")
        for t in ("num", "pass"):
            pg.click(f'[data-t="{t}"]')
            for k in pg.eval_on_selector_all("[data-k]", "a => a.map(e => e.dataset.k)"):
                pg.click(f'[data-k="{k}"]'); pg.click('.key[data-x="4"]'); idle(4); look("make_" + k)
        assert pg.locator('[data-k="between"]').count() == 0
        pg.click('[data-k="skip"]'); pg.click("#mUp"); pg.click("#nUp"); pg.fill("#name", "<b>ねずみ&号"); pg.click("#save")
        pg.click("#goMake"); pg.click('[data-k="sub"]'); pg.click("#nUp"); pg.fill("#name", "ひくひくマシン"); pg.click("#save")
        look("home2")
        saved = json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["items"]
        assert [m["name"] for m in saved] == ["<b>ねずみ&号", "ひくひくマシン"], saved
        pg.reload(); assert pg.locator("[data-play]").count() == 2
        for i, m in enumerate(saved): pg.click(f'[data-play="{i}"]'); play_rule(m["rule"], True)
        # 前の版で保存した範囲のきまりの機械も、消えずに遊べて直せる
        old = saved + [{"id": "old1", "name": "前の機械", "rule": {"t": "pass", "k": "between", "n": 2, "m": 7}}]
        pg.evaluate("([k,v]) => localStorage.setItem(k,v)", [KEY, json.dumps({"v": 1, "items": old})]); pg.reload()
        pg.click('[data-play="2"]'); play_rule(old[2]["rule"], False)
        pg.click('[data-edit="2"]'); pg.click("#mUp"); look("old_edit"); pg.click("#save")
        now = json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["items"]
        assert now[:2] == saved and now[2]["rule"]["m"] == 8, now
        pg.click('[data-edit="2"]'); pg.click("#kill")
        # すてる -> 元にもどす
        pg.click('[data-edit="0"]'); pg.click("#kill"); assert pg.locator("[data-play]").count() == 1
        pg.click("#toastBtn"); assert json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["items"] == saved
        # 書き出しと取り込み
        pg.click("#goAdult"); pg.click("#copy"); text = pg.input_value("#io"); assert json.loads(text)["items"] == saved; look("adult")
        pg.click("#take"); assert "0台" in pg.inner_text("#ioMsg")
        pg.fill("#io", "こわれた"); pg.click("#take"); assert "読み取れません" in pg.inner_text("#ioMsg")
        assert json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["items"] == saved
        # 読めないデータは上書きしない
        bad = text[:-5]
        pg.evaluate("([k,v]) => localStorage.setItem(k,v)", [KEY, bad]); pg.reload(); look("broken")
        pg.click("#goMake"); assert pg.is_disabled("#save"); pg.evaluate("appBack()")
        assert pg.evaluate(f"localStorage.getItem('{KEY}')") == bad
        pg.click("#goAdult"); pg.fill("#io", text); pg.click("#take"); assert "2台" in pg.inner_text("#ioMsg")
        assert pg.evaluate("localStorage.getItem('kimari.machines.broken')") == bad
        pg.click("#back"); assert pg.locator("[data-play]").count() == 2
        assert pg.evaluate("appBack()") is False
        assert not errs, (name, errs)
        print(name, "OK"); ctx.close()
    b.close()
