/** Something of the page that is there from the start (index.html). */
export const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
