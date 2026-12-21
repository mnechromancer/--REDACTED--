// The fourth playtest's bugs (2026-12-21), the parts that need no DOM.
import { describe, it, expect, beforeEach } from 'vitest';
import { routeKey, isCiteTail, typedTail, typeUnderOverlay, takeTypedUnder } from '../ui.svelte.ts';
import { MAILBOX, mailText } from '../mail.svelte.ts';

/** Type `keys` off the line; what ran as a hotkey, and what reached the command line. */
function type(keys: string[]) {
  const ran: string[] = [];
  let line = '';
  for (const k of keys) {
    const r = routeKey(k);
    if (r.to === 'line') {
      line += (r.lead ?? '') + k;
      break; // the line has the keyboard from here on
    }
    if (r.to === 'hotkey' || (r.to === 'none' && k === 'Enter')) ran.push(k);
  }
  return { ran, line };
}

beforeEach(() => {
  typedTail.lead = '';
  typedTail.rest = null;
  takeTypedUnder();
});

describe('commands typed off the command line', () => {
  it('cite and next run once, as the hotkey they begin with', () => {
    expect(type([...'cite', 'Enter'])).toEqual({ ran: ['c'], line: '' });
    expect(type([...'next', 'Enter'])).toEqual({ ran: ['n'], line: '' });
  });
  it('a bare hotkey keeps its meaning, and so does the ENTER after it', () => {
    expect(type(['c', 'Enter'])).toEqual({ ran: ['c', 'Enter'], line: '' });
    expect(type(['j', 'j', 'k'])).toEqual({ ran: ['j', 'j', 'k'], line: '' });
    expect(type(['n', 'n'])).toEqual({ ran: ['n', 'n'], line: '' });
  });
  it('any other command goes to the line from its first letter', () => {
    expect(type([...'open'])).toEqual({ ran: [], line: 'o' });
    expect(type([...'note'])).toEqual({ ran: ['n'], line: 'no' });
  });
  it('the WORD box knows the rest of `cite` from a word', () => {
    routeKey('c');
    expect(isCiteTail('ite', '')).toBe(true);
    expect(isCiteTail('ite', '')).toBe(false); // once
    routeKey('c');
    expect(isCiteTail('Eucliite', 'Eucli')).toBe(true);
    routeKey('c');
    expect(isCiteTail('Euclid', '')).toBe(false);
    expect(isCiteTail('ite', '')).toBe(false);
  });
});

describe('letters typed under the overlay', () => {
  it('are kept for the line, up to ENTER, and handed over once', () => {
    for (const k of ['Shift', 'm', 'a', 'x', 'Backspace', 'i', 'l', ' ', '2', 'Enter', 'z', 'Escape']) typeUnderOverlay(k);
    expect(takeTypedUnder()).toBe('mail 2');
    expect(takeTypedUnder()).toBe('');
  });
});

describe('mailText', () => {
  it('joins hard-wrapped lines and keeps paragraphs and sign-offs', () => {
    expect(mailText('one\ntwo — three\n\nfour\nfive\n— R.')).toBe('one two — three\n\nfour five\n— R.');
  });
  it('changes nothing but line breaks in any message', () => {
    for (const m of MAILBOX) {
      const t = mailText(m.body);
      expect(t.replace(/\s+/g, ' ')).toBe(m.body.replace(/\s+/g, ' '));
      expect(t.split('\n\n').length).toBe(m.body.split('\n\n').length);
      if (/\n— \S+$/.test(m.body)) expect(t).toMatch(/\n— \S+$/);
    }
  });
});
