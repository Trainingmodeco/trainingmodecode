/* A small forest of decision trees, trained offline (motion-lab/scripts/train.py) and stored as plain JSON. About 0.02 ms per technique,
   and it runs only when a limb reaches its peak, never per frame. Output: a score per class that sums to 1. It is a score, not a promise. */
export function createClassifier(model, featureNames) {
  if (!model) return null;
  if (model.features.join() !== featureNames.join()) throw new Error('This model was trained for other features. Rebuild it with motion-lab/scripts/train.py.');
  const n = model.classes.length;
  return { classes: model.classes, score(x) {
    const p = new Array(n).fill(0);
    for (const tr of model.trees) { let i = 0; while (tr.f[i] >= 0) i = x[tr.f[i]] <= tr.t[i] ? tr.l[i] : tr.r[i]; const q = tr.v[i]; for (let k = 0; k < n; k++) p[k] += q[k]; }
    const s = p.reduce((a, b) => a + b, 0) || 1; return p.map(v => v / s);
  } };
}
