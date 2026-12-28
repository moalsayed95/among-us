/** Change text only when it is different. Touching the page costs time. */
export function setText(element: Element, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}
