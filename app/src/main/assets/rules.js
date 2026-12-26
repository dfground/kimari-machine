// 機械の「きまり」の計算。画面には触らない(tests/rules.test.js で単体テストする)
// きまりの形: {t:"num"|"pass", k:種類, n:数, m:2つ目の数(betweenだけ)}
// 保存データに使う形なので、k の名前や意味を変えるときは移行処理を入れる。
(function (root) {
  const MIN = 0, MAX = 20, EXTRA_MAX = 30;
  const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // 種類ごとの計算(f)、言い方(say)、部品で選べる範囲(n, m)、問題に出すきまり(quiz)、出る割合(w)
  // quiz のない種類は出題しない。old は作る部品にも出さず、前に保存した機械のためだけに残す
  const KINDS = {
    add:     { t: "num",  part: "たす",       f: (x, r) => x + r.n,          say: r => `${r.n}を たす`,            n: [1, 20],  quiz: [7, 8, 9, 11, 12, 13, 14, 15].map(n => ({ n })), w: 2 },
    sub:     { t: "num",  part: "ひく",       f: (x, r) => x < r.n ? null : x - r.n, say: r => `${r.n}を ひく`,    n: [1, 20],  quiz: [7, 8, 9, 11, 12].map(n => ({ n })), w: 2 },
    mul:     { t: "num",  part: "ばいにする", f: (x, r) => x * r.n,          say: r => `${r.n}ばいに する`,        n: [2, 5],   quiz: seq(2, 3).map(n => ({ n })),  w: 1 },
    cycle:   { t: "num",  part: "くり返す",   f: (x, r) => x % r.n,          say: r => `${seq(0, r.n - 1).join("、")}を くり返す`, n: [2, 10], quiz: seq(3, 6).map(n => ({ n })), w: 3 },
    from:    { t: "num",  part: "その数からひく", f: (x, r) => x > r.n ? null : r.n - x, say: r => `${r.n}から 入れた数を ひく`, n: [10, 30] },
    same:    { t: "num",  part: "いつも同じ", f: (x, r) => r.n,              say: r => `何を入れても ${r.n}`,      n: [0, 20] },
    even:    { t: "pass", part: "ぐう数",     f: x => x % 2 === 0,           say: () => "ぐう数だけ 通す (0、2、4、6...)", quiz: [{}], w: 1 },
    odd:     { t: "pass", part: "き数",       f: x => x % 2 === 1,           say: () => "き数だけ 通す (1、3、5、7...)", quiz: [{}], w: 1 },
    step:    { t: "pass", part: "とびの数",   f: (x, r) => x % r.n === 0,    say: r => `0から ${r.n}とびの数だけ 通す (0、${r.n}、${r.n * 2}...)`, n: [3, 10], quiz: seq(3, 6).map(n => ({ n })), w: 1 },
    skip:    { t: "pass", part: "ずれた とびの数", f: (x, r) => x % r.n === r.m, say: r => `${r.m}から ${r.n}とびの数だけ 通す (${r.m}、${r.m + r.n}、${r.m + r.n * 2}...)`, n: [3, 10], m: [1, 9], ok: r => r.m < r.n, quiz: seq(3, 6).flatMap(n => seq(1, n - 1).map(m => ({ n, m }))), w: 4 },
    digit:   { t: "pass", part: "がつく数",   f: (x, r) => String(x).includes(String(r.n)), say: r => `${r.n}が つく数だけ 通す`, n: [0, 9] },
    ge:      { t: "pass", part: "より大きい方", old: true, f: (x, r) => x >= r.n, say: r => `${r.n}と、それより大きい数だけ 通す`, n: [1, 20] },
    le:      { t: "pass", part: "より小さい方", old: true, f: (x, r) => x <= r.n, say: r => `${r.n}と、それより小さい数だけ 通す`, n: [0, 19] },
    between: { t: "pass", part: "あいだの数", old: true, f: (x, r) => x >= r.n && x <= r.m, say: r => `${r.n}から ${r.m}までの数だけ 通す`, n: [0, 19], m: [1, 20], ok: r => r.n < r.m },
  };

  const run = (r, x) => KINDS[r.k].f(x, r);
  const say = r => KINDS[r.k].say(r);
  const isInt = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;

  function valid(r) {
    if (!r || typeof r !== "object" || !Object.prototype.hasOwnProperty.call(KINDS, r.k)) return false;
    const K = KINDS[r.k];
    if (r.t !== K.t || (K.n && !isInt(r.n, K.n))) return false;
    return !K.m || (isInt(r.m, K.m) && K.ok(r));
  }

  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const shuffle = (a, rnd) => a.map(v => [rnd(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);

  function make(t, rnd = Math.random) {
    const bag = Object.keys(KINDS).filter(k => KINDS[k].t === t && KINDS[k].quiz).flatMap(k => Array(KINDS[k].w).fill(k));
    const k = pick(bag, rnd);
    return { t, k, ...pick(KINDS[k].quiz, rnd) };
  }

  // 予想の3問。まだ試していない数から選び、足りなければ21-30、それでも足りなければ試した数も使う
  function questions(r, tried, rnd = Math.random) {
    const free = (a, b, used = false) => {
      const out = [];
      for (let x = a; x <= b; x++) if (tried.has(x) === used && run(r, x) !== null) out.push(x);
      return shuffle(out, rnd);
    };
    const pool = [...free(MIN, MAX), ...free(MAX + 1, EXTRA_MAX)];
    if (pool.length < 3) pool.push(...free(MIN, MAX, true));
    if (r.t === "num") {
      // たす・ひくは、くり上がり・くり下がりのある数を優先する
      const carry = x => (r.k === "add" && x % 10 + r.n % 10 > 9) || (r.k === "sub" && x % 10 < r.n % 10);
      const top = pool.filter(x => x <= MAX && carry(x));
      return shuffle([...top, ...pool.filter(x => !top.includes(x))].slice(0, 3), rnd);
    }
    // 通る数と通らない数を少なくとも1つずつ。境目の数を優先する
    const edge = x => run(r, x) !== run(r, x + 1) || (x > MIN && run(r, x) !== run(r, x - 1));
    const inRange = pool.filter(x => x <= MAX), late = pool.filter(x => x > MAX);
    const order = [...inRange.filter(edge), ...inRange.filter(x => !edge(x)), ...late];
    const first = [order.find(x => run(r, x)), order.find(x => !run(r, x))].filter(x => x !== undefined);
    const rest = pool.filter(x => !first.includes(x));
    return shuffle([...first, ...rest].slice(0, 3), rnd);
  }

  // ヒント: 手がかりに合うきまりを全部並べ、それらを一番よく見分けられる数をすすめる。
  // 見分ける必要がもうなければ null
  function allRules(t) {
    const out = [];
    for (const k of Object.keys(KINDS)) {
      const K = KINDS[k];
      if (K.t !== t) continue;
      const own = [];
      if (!K.n) own.push({ t, k });
      else for (const n of seq(...K.n)) {
        if (!K.m) own.push({ t, k, n });
        else for (const m of seq(...K.m)) if (K.ok({ n, m })) own.push({ t, k, n, m });
      }
      own.forEach(r => out.push([r, 1 / own.length])); // 種類ごとに同じ重み
    }
    return out;
  }
  // old: 前に作った範囲のきまりの機械で遊んでいるときだけ true
  function hint(t, tried, old = false) {
    const alive = allRules(t).filter(([r]) => !KINDS[r.k].old || old).filter(([r]) => [...tried].every(([x, y]) => run(r, x) === y));
    let best = null, bestH = 1e-9;
    for (let x = MIN; x <= MAX; x++) {
      if (tried.has(x)) continue;
      const w = new Map(); let sum = 0;
      for (const [r, p] of alive) { const y = run(r, x); w.set(y, (w.get(y) || 0) + p); sum += p; }
      let h = 0;
      for (const p of w.values()) h -= p / sum * Math.log(p / sum);
      if (h > bestH) { bestH = h; best = x; }
    }
    return best;
  }

  const api = { MIN, MAX, EXTRA_MAX, KINDS, run, say, valid, make, questions, allRules, hint };
  if (typeof module !== "undefined") module.exports = api; else root.Rules = api;
})(this);
