// 機械の「きまり」の計算。画面には触らない(tests/rules.test.js で単体テストする)
// きまりの形: {t:"num"|"pass", k:種類, n:数, m:2つ目の数(betweenだけ)}
// 保存データに使う形なので、k の名前や意味を変えるときは移行処理を入れる。
(function (root) {
  const MIN = 0, MAX = 20, EXTRA_MAX = 30;

  // 種類ごとの計算、言い方、部品で選べる範囲、問題に出す範囲
  const KINDS = {
    add:     { t: "num",  part: "たす",       f: (x, r) => x + r.n,          say: r => `${r.n}を たす`,            n: [1, 10],  quiz: [1, 10], w: 4 },
    sub:     { t: "num",  part: "ひく",       f: (x, r) => x < r.n ? null : x - r.n, say: r => `${r.n}を ひく`,    n: [1, 10],  quiz: [1, 5],  w: 3 },
    mul:     { t: "num",  part: "ばいにする", f: (x, r) => x * r.n,          say: r => `${r.n}ばいに する`,        n: [2, 5],   quiz: [2, 3],  w: 2 },
    from:    { t: "num",  part: "その数からひく", f: (x, r) => x > r.n ? null : r.n - x, say: r => `${r.n}から 入れた数を ひく`, n: [10, 30], quiz: [20, 20], w: 1 },
    same:    { t: "num",  part: "いつも同じ", f: (x, r) => r.n,              say: r => `何を入れても ${r.n}`,      n: [0, 20],  quiz: [0, 10], w: 1 },
    even:    { t: "pass", part: "ぐう数",     f: x => x % 2 === 0,           say: () => "ぐう数だけ 通す (0、2、4、6...)",                                     w: 2 },
    odd:     { t: "pass", part: "き数",       f: x => x % 2 === 1,           say: () => "き数だけ 通す (1、3、5、7...)",                                       w: 2 },
    ge:      { t: "pass", part: "より大きい方", f: (x, r) => x >= r.n,       say: r => `${r.n}と、それより大きい数だけ 通す`, n: [1, 20], quiz: [4, 16], w: 2 },
    le:      { t: "pass", part: "より小さい方", f: (x, r) => x <= r.n,       say: r => `${r.n}と、それより小さい数だけ 通す`, n: [0, 19], quiz: [4, 16], w: 2 },
    between: { t: "pass", part: "あいだの数", f: (x, r) => x >= r.n && x <= r.m, say: r => `${r.n}から ${r.m}までの数だけ 通す`, n: [0, 19], m: [1, 20], quiz: [3, 10], w: 2 },
    step:    { t: "pass", part: "とびの数",   f: (x, r) => x % r.n === 0,    say: r => `0から ${r.n}とびの数だけ 通す (0、${r.n}、${r.n * 2}...)`, n: [3, 10], quiz: [[3, 5]], w: 2 },
    digit:   { t: "pass", part: "がつく数",   f: (x, r) => String(x).includes(String(r.n)), say: r => `${r.n}が つく数だけ 通す`, n: [0, 9], quiz: [1, 1], w: 1 },
  };

  const run = (r, x) => KINDS[r.k].f(x, r);
  const say = r => KINDS[r.k].say(r);
  const isInt = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;

  function valid(r) {
    if (!r || typeof r !== "object" || !Object.prototype.hasOwnProperty.call(KINDS, r.k)) return false;
    const K = KINDS[r.k];
    if (r.t !== K.t || (K.n && !isInt(r.n, K.n))) return false;
    return !K.m || (isInt(r.m, K.m) && r.n < r.m);
  }

  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const intIn = ([a, b], rnd) => a + Math.floor(rnd() * (b - a + 1));
  const shuffle = (a, rnd) => a.map(v => [rnd(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);

  function make(t, rnd = Math.random) {
    const bag = Object.keys(KINDS).filter(k => KINDS[k].t === t).flatMap(k => Array(KINDS[k].w).fill(k));
    const k = pick(bag, rnd), K = KINDS[k], r = { t, k };
    if (K.quiz) r.n = Array.isArray(K.quiz[0]) ? pick(K.quiz[0], rnd) : intIn(K.quiz, rnd);
    if (k === "between") r.m = r.n + intIn([4, 7], rnd);
    return r;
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
    if (r.t === "num") return pool.slice(0, 3);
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
      else for (let n = K.n[0]; n <= K.n[1]; n++) {
        if (!K.m) own.push({ t, k, n });
        else for (let m = n + 1; m <= K.m[1]; m++) own.push({ t, k, n, m });
      }
      own.forEach(r => out.push([r, 1 / own.length])); // 種類ごとに同じ重み
    }
    return out;
  }
  function hint(t, tried) {
    const alive = allRules(t).filter(([r]) => [...tried].every(([x, y]) => run(r, x) === y));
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
