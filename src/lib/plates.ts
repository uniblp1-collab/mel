export const discs = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5, 0.25];
export const standardRack = { bar: 20, pairs: [2, 4, 2, 2, 1, 1, 1, 0, 0, 0] };
export function validRack(r: typeof standardRack) {
  return (
    !!r &&
    Number.isFinite(r.bar) &&
    r.bar > 0 &&
    r.bar <= 100 &&
    Array.isArray(r.pairs) &&
    r.pairs.length === discs.length &&
    r.pairs.every((n) => Number.isInteger(n) && n >= 0 && n <= 20)
  );
}

// Each pair adds an integer number of half kilograms. Traverse backwards so a pair is used only once.
export function plateOptions(pairs: number[]) {
  const choices: number[][] = [[]];
  for (const [i, count] of pairs.entries()) {
    const ticks = discs[i] * 4;
    for (let n = 0; n < count; n++) {
      for (let j = choices.length - 1; j >= 0; j--) {
        const old = choices[j + ticks];
        if (choices[j] && (!old || old.length > choices[j].length + 1))
          choices[j + ticks] = [...choices[j], discs[i]];
      }
    }
  }
  return choices;
}

export function loadBar(options: number[][], bar: number, target: number) {
  let lower = 0;
  for (let i = 0; i < options.length; i++) {
    if (!options[i]) continue;
    const weight = +(bar + i / 2).toFixed(3);
    if (weight === target) return [{ weight, side: options[i] }];
    if (weight > target)
      return [
        { weight: +(bar + lower / 2).toFixed(3), side: options[lower] },
        { weight, side: options[i] },
      ];
    lower = i;
  }
  return [{ weight: +(bar + lower / 2).toFixed(3), side: options[lower] }];
}
