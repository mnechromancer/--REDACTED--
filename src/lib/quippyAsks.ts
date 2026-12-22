// What each blank is asking for, in Quippy's words (B-8). This is its showcase: it has
// understood the record, not just matched a slot. Pure data, one noun phrase per inbound
// field, written to follow "102 is missing …". It paraphrases the sentence around the
// bar and never carries the field's word or its lure (tested).
import type { SlotType } from './corpus.ts';
import { anchorOf } from './game.svelte.ts';

export const QUIPPY_ASKS: Record<string, string> = {
  'SCP-41B-101#a1': "the lot's class",
  'SCP-41B-102#a1': "the acting archivist's surname",
  'SCP-41B-103#a1': 'the new hazard type',
  'SCP-41B-104#a1': 'the number of copies on file',
  'SCP-41B-201#a1': "the lot's class",
  'SCP-41B-202#a1': "the surname of the parent site's signer",
  'SCP-41B-202#a2': 'the office on the return stamp',
  'SCP-41B-203#a1': 'the number of copies on file',
  'SCP-41B-203#a2': 'the hazard type',
  'SCP-41B-204#a1': "the founding records officer's surname",
  'SCP-41B-204#a2': "the founding officer's new posting",
  'SCP-41B-205#a1': "the book's hazard type",
  'SCP-41B-301#a1': "the lot's class",
  'SCP-41B-302#a1': 'the place the stock is assigned to',
  'SCP-41B-303#a1': 'the mineral in the claim',
  'SCP-41B-303#a2': "the junior clerk's surname",
  'SCP-41B-303#a3': 'the place the boxes came from',
  'SCP-41B-304#a1': 'the 1968 custody event',
  'SCP-41B-304#a2': "the liaison's surname",
  'SCP-41B-305#a1': 'the office being paid',
  'SCP-41B-305#a2': "the founding officer's posting",
  'SCP-41B-306#a1': 'the kind of ink',
  'SCP-41B-306#a2': 'the point of cancelling a record',
};

const BY_TYPE: Record<SlotType, string> = {
  object: 'a word',
  agent: 'a name',
  location: 'a place',
  outcome: 'an outcome',
};

export function quippyAsk(ref: string): string {
  return QUIPPY_ASKS[ref] ?? BY_TYPE[anchorOf(ref).slot_type];
}
