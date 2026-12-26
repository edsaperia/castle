/**
 * How alike two rows of numbers are: 1 when one rises and falls just as the other does, 0 when they have nothing to do
 * with each other, -1 when one rises where the other falls. (Pearson's correlation.)
 */
export function likeness(a: readonly number[], b: readonly number[]): number {
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const [middleA, middleB] = [mean(a), mean(b)];
  const together = (x: readonly number[], mx: number, y: readonly number[], my: number) => x.reduce((sum, value, i) => sum + (value - mx) * (y[i] - my), 0);
  return together(a, middleA, b, middleB) / Math.sqrt(together(a, middleA, a, middleA) * together(b, middleB, b, middleB));
}
