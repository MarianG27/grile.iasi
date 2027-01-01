// Ce verificăm pe orice ecran, al elevului sau al administratorului.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from './helpers';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

export /** Rulează în pagină și întoarce ce nu este în regulă. */
const inspect = (page: Page, touch: boolean) => page.evaluate((touchScreen) => {
  const problems: string[] = [];
  const say = (e: Element) => `${e.tagName.toLowerCase()} „${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}”`;
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) problems.push(`pagina are ${document.documentElement.scrollWidth}px pe un ecran de ${width}px`);
  const shown = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, [class*="sr-only"]') && e.getBoundingClientRect().width > 0);
  for (const e of shown) {
    const box = e.getBoundingClientRect();
    const scrolls = e.closest('ul')?.scrollWidth !== undefined && e.closest('ul')!.scrollWidth > e.closest('ul')!.clientWidth + 1 && getComputedStyle(e.closest('ul')!).overflowX === 'auto';
    if (!scrolls && (box.left < -1 || box.right > width + 1)) problems.push(`iese din ecran: ${say(e)}`);
    const style = getComputedStyle(e);
    if (['hidden', 'clip'].includes(style.overflowX) && e.scrollWidth > e.clientWidth + 1) problems.push(`text tăiat: ${say(e)}`);
    if (e.childElementCount === 0 && e.textContent!.trim() && parseFloat(style.fontSize) < (e.matches('sub, sup') ? 10 : 11)) problems.push(`text prea mic: ${say(e)}`);
  }
  if (touchScreen) for (const e of shown.filter((x) => x.matches('main a, main button, main label, header nav a, [data-bar] button'))) {
    const box = e.getBoundingClientRect();
    // Linkurile din text și cercurile de progres au voie să fie mai mici, dar nu sub 24px.
    const small = e.matches('p a, ol button, [data-sheet] a');
    if (box.height < (small ? 21 : 40) || box.width < (small ? 24 : 40)) problems.push(`greu de atins (${Math.round(box.width)}×${Math.round(box.height)}): ${say(e)}`);
  }
  // La capătul paginii, bara fixă nu acoperă nimic.
  const bar = document.querySelector('[data-bar]');
  if (bar?.checkVisibility() && getComputedStyle(bar).position === 'fixed') {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const last = document.querySelector('footer p:last-child')!.getBoundingClientRect();
    if (last.bottom > bar.getBoundingClientRect().top) problems.push('bara de jos acoperă subsolul');
    window.scrollTo(0, 0);
  }
  return [...new Set(problems)];
}, touch);

/** Problemele de accesibilitate, după WCAG 2.2 AA. */
export async function violations(page: Page) {
  await page.evaluate(axe);
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: { run: (o: object) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary: string }[] }[] }> } }).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
    return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.failureSummary.slice(0, 200)}`));
  });
}
