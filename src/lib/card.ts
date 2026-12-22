// The card on the monitor — the first-shift walkthrough (planning/onboarding.md).
//
// It is REDDING's, not AMBER's: a supervisor may say where to start, and AMBER still
// volunteers nothing (invariant 3). It never gives a word, and it never mentions the
// thing in the corner, which the station knows nothing about.
//
// There is no script position. `cardStep` looks at the terminal as it stands and says
// the one next thing, so a player who wanders off, reloads or does steps out of order
// still gets a card that is true. It covers the first two restored fields of day 1, the
// first by reading a shelf volume and the second by searching, then stays up until the
// shift ends with what to try when a search fails (new players stalled on the third blank).

export interface CardView {
  /** fields restored on a citation this run */
  commits: number;
  day: number;
  /** the supervisor's first message has been opened */
  briefRead: boolean;
  mailOpen: boolean;
  activeFile: string | null;
  /** record of the field under the cursor, when it is still blank */
  blankIn: string | null;
  /** record of the prepared field */
  preparedIn: string | null;
  /** the record of each citation ticked for the prepared field */
  citedFrom: string[];
  /** text is selected in the open record */
  selecting: boolean;
  word: string;
  /** why AMBER refused the word that is still in the box, or null */
  refused: string | null;
  /** hits in the current search listing */
  hits: number;
  /** minutes `open REF-01` will take now (0 once it has been read this shift) */
  primerCost: number;
  /** blanks left in the records on the desk */
  blanksToday: number;
}

/** What the card points at on screen. */
export type CardPoint = 'line' | 'prepare' | 'cite' | 'word' | 'initiate' | null;

export interface CardStep {
  id: string;
  part: 'BEFORE YOU START' | 'FIRST BLANK' | 'SECOND BLANK' | 'AFTER THAT';
  text: string;
  /** a command to press or type. `fill` puts it on the line for the player to finish. */
  command?: { line: string; fill?: boolean; note?: string };
  point: CardPoint;
}

export const FIRST_RECORD = 'SCP-41B-101';
export const PRIMER = 'REF-01';

/** The next thing to do, or null when the card has nothing left to teach. */
export function cardStep(v: CardView): CardStep | null {
  if (v.day > 1) return null;
  if (v.blanksToday === 0) {
    return {
      id: 'end',
      part: 'AFTER THAT',
      text: 'Nothing left on the desk. end closes the shift, and the next batch is in at 0400. You will not need this card tomorrow.',
      command: { line: 'end' },
      point: null,
    };
  }
  if (v.commits >= 2) {
    return {
      id: 'done',
      part: 'AFTER THAT',
      text: 'The rest go the same way. Search the words around the box. If that gets you nowhere, look down the shelf for a title that fits and read that one. At 1600, type end.',
      command: { line: 'ls shelf' },
      point: null,
    };
  }

  const part = v.commits === 0 ? 'FIRST BLANK' : 'SECOND BLANK';

  if (!v.preparedIn) {
    if (v.commits === 0 && !v.briefRead) {
      return {
        id: 'mail',
        part: 'BEFORE YOU START',
        text: 'Morning. Commands go on the amber> line at the bottom. Type the green one below and press ENTER, or click it.',
        command: { line: 'mail 1' },
        point: 'line',
      };
    }
    if (v.commits === 0 && (v.mailOpen || (v.activeFile !== FIRST_RECORD && !v.blankIn))) {
      return {
        id: 'first-record',
        part,
        text: 'When you are done with my message, open the cover slip.',
        command: { line: `open ${FIRST_RECORD}` },
        point: 'line',
      };
    }
    if (v.blankIn && v.blankIn !== v.activeFile && !v.mailOpen) {
      return {
        id: 'prepare',
        part,
        text: 'First press the PREPARE UNREDACTION button below, so the terminal knows which blank you are working on.',
        command: { line: 'prepare' },
        point: 'prepare',
      };
    }
    if (v.blankIn && !v.mailOpen) {
      return {
        id: 'prepare',
        part,
        text:
          v.commits === 0
            ? `See the empty box${v.blankIn === FIRST_RECORD ? ' on line 6' : ''}? A word is missing. You are going to put it back. Press the PREPARE UNREDACTION button below.`
            : 'That one is done and 1600 cannot touch it. Here is another blank. PREPARE it.',
        command: { line: 'prepare' },
        point: 'prepare',
      };
    }
    return {
      id: 'next',
      part,
      text: v.commits === 0 ? 'next takes you to a blank.' : 'That one is done and 1600 cannot touch it. next takes you to another blank.',
      command: { line: 'next' },
      point: 'line',
    };
  }

  const usable = v.citedFrom.filter((item) => item !== v.preparedIn).length;
  const primer = v.preparedIn === FIRST_RECORD;

  if (v.refused === 'wrong-word') {
    return {
      id: 'wrong-word',
      part,
      text: primer
        ? 'Wrong word. It cost you 30 minutes and nothing else. Check line 7 of the slip again, then cite a different class.'
        : 'Wrong word. It cost you 30 minutes and nothing else. Try another line, or search for something else.',
      command: primer
        ? { line: `open ${v.activeFile === PRIMER ? FIRST_RECORD : PRIMER}`, note: 'no charge the second time' }
        : { line: 'xref ', fill: true, note: '10 min' },
      point: null,
    };
  }
  if (v.refused) {
    return {
      id: 'no-proof',
      part,
      text: 'The word is right. The line you cited does not have it. Cite a line in another record that does, then press ENTER in the WORD box again.',
      point: null,
    };
  }

  if (v.selecting && !usable) {
    return { id: 'cite', part, text: 'Now press ENTER to cite what you selected.', point: 'cite' };
  }

  if (usable) {
    if (!v.word.trim()) {
      return {
        id: 'word',
        part,
        text: primer
          ? 'That is your proof. Type the same word in the WORD box.'
          : 'Look at the line you cited. If the missing word is in it, type the word in the WORD box. If not, that line is no use. Try another number.',
        point: 'word',
      };
    }
    return { id: 'initiate', part, text: 'Press ENTER, or INITIATE UNREDACTION. A wrong word costs 30 minutes.', point: 'initiate' };
  }

  if (primer) {
    if (v.activeFile === PRIMER) {
      return {
        id: 'pick',
        part,
        text: 'Safe, Euclid, Keter. One of them is described on line 7 of the slip. Double-click that word on this page.',
        command: { line: `open ${FIRST_RECORD}`, note: 'to check line 7, no charge' },
        point: null,
      };
    }
    return {
      id: 'primer',
      part,
      text: 'The missing word is the class of this shipment. Line 7, just under the box, describes it without naming it. Then open the volume on classes. Opening things takes time off your shift.',
      command: { line: `open ${PRIMER}`, note: v.primerCost ? `${v.primerCost} min` : 'no charge' },
      point: 'line',
    };
  }

  if (v.citedFrom.length > 0) {
    return {
      id: 'own-record',
      part,
      text: 'That line is from the record with the blank in it, so it does not count. Pick a number from a different record.',
      command: { line: 'xref ', fill: true },
      point: 'line',
    };
  }
  if (v.hits > 0) {
    return {
      id: 'hits',
      part,
      text: 'Those are all the places it turns up. Pick one from a different record. xref and its number opens that record and cites the line.',
      command: { line: 'xref ', fill: true, note: 'then a number' },
      point: 'line',
    };
  }
  return {
    id: 'search',
    part,
    text: `The missing word is printed in some other record. xref searches them all. Take a word or two written near the box and search for that${v.preparedIn === 'SCP-41B-102' ? '. A job title, say' : ''}.`,
    command: { line: 'xref ', fill: true, note: 'then the words, 10 min' },
    point: 'line',
  };
}
