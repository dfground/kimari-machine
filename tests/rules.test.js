// 実行: node tests/rules.test.js
const assert = require("assert");
const R = require("../app/src/main/assets/rules.js");

for (const t of ["num", "pass"]) {
  for (const [r] of R.allRules(t)) assert(R.valid(r), JSON.stringify(r));
  for (let i = 0; i < 5000; i++) {
    const r = R.make(t);
    assert(R.valid(r), JSON.stringify(r));
    assert(["add", "sub", "mul", "cycle", "step", "skip", "even", "odd"].includes(r.k), r.k);
    if (r.k === "add" || r.k === "sub") assert(r.n >= 7 && r.n !== 10);
    const tried = new Map();
    for (let x = 0; x <= 20; x++) if (Math.random() < i / 5000) tried.set(x, R.run(r, x));
    const q = R.questions(r, tried);
    assert.strictEqual(new Set(q).size, 3, JSON.stringify([r, q]));
    for (const x of q) {
      if (tried.has(x)) assert(tried.size > 17, "試した数を使うのは最後だけ");
      const y = R.run(r, x);
      if (t === "num") assert(Number.isInteger(y) && y >= 0); else assert.strictEqual(typeof y, "boolean");
    }
    const h = R.hint(t, tried);
    assert(h === null || !tried.has(h));
  }
}
// 部品で作れるきまりは、どれでも3問出せる(一つも試していないとき)
for (const t of ["num", "pass"]) for (const [r] of R.allRules(t)) assert.strictEqual(R.questions(r, new Map()).length, 3, JSON.stringify(r));

// ヒントどおりに試せば、少ない回数で見分けがつく
for (const t of ["num", "pass"]) {
  let max = 0;
  for (const [r] of R.allRules(t)) {
    const tried = new Map();
    const old = !!R.KINDS[r.k].old;
    for (let x; (x = R.hint(t, tried, old)) !== null;) tried.set(x, R.run(r, x));
    max = Math.max(max, tried.size);
    const alive = R.allRules(t).filter(([q]) => old || !R.KINDS[q.k].old).filter(([q]) => [...tried].every(([x, y]) => R.run(q, x) === y));
    for (const [q] of alive) for (let x = 0; x <= 20; x++) if (!tried.has(x)) assert.strictEqual(R.run(q, x), R.run(r, x));
  }
  console.log(t, "ヒントの最大回数", max);
}
// 出題するたす・ひくの予想には、くり上がり・くり下がりが必ず入る
for (const k of ["add", "sub"]) for (const { n } of R.KINDS[k].quiz) for (let i = 0; i < 200; i++) {
  const q = R.questions({ t: "num", k, n }, new Map());
  assert(q.some(x => k === "add" ? x % 10 + n % 10 > 9 : x % 10 < n % 10), JSON.stringify([k, n, q]));
}
assert(!R.valid({ t: "num", k: "add", n: 0 }));
assert(!R.valid({ t: "pass", k: "add", n: 1 }));
assert(!R.valid({ t: "pass", k: "between", n: 5, m: 5 }));
assert(!R.valid({ t: "num", k: "toString" }));
assert.strictEqual(R.run({ t: "num", k: "sub", n: 3 }, 2), null);
assert(!R.valid({ t: "pass", k: "skip", n: 3, m: 3 }));
assert.deepStrictEqual([0, 1, 2, 3, 4, 7].map(x => R.run({ t: "pass", k: "skip", n: 3, m: 1 }, x)), [false, true, false, false, true, true]);
assert.deepStrictEqual([0, 2, 3, 7].map(x => R.run({ t: "num", k: "cycle", n: 3 }, x)), [0, 2, 0, 1]);
// 前の版で保存できた範囲のきまりは、今も読める
for (const r of [{ k: "ge", n: 1 }, { k: "le", n: 19 }, { k: "between", n: 2, m: 7 }]) assert(R.valid({ t: "pass", ...r }));
console.log("OK");
