// The real-world credits, shown at the login and on every ending. Out of fiction on
// purpose: AMBER and Quippy never refer to them. Authors are as the SCP Wiki's own
// citation boxes name them (checked 2027-01-01). Add an article here when its canon or
// its shape goes into the game.

export interface Source {
  title: string;
  author: string;
  url: string;
}

export const SCP_WIKI = 'https://scp-wiki.wikidot.com/';
export const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/3.0/';

export const SOURCES: Source[] = [
  {
    title: 'There Is No Antimemetics Division',
    author: 'qntm',
    url: 'https://scp-wiki.wikidot.com/antimemetics-division-hub',
  },
  { title: 'SCP-055', author: 'qntm and CptBellman', url: 'https://scp-wiki.wikidot.com/scp-055' },
  { title: 'SCP-2256', author: 'qntm', url: 'https://scp-wiki.wikidot.com/scp-2256' },
  { title: 'SCP-3125', author: 'qntm', url: 'https://scp-wiki.wikidot.com/scp-3125' },
  { title: 'SCP-2111', author: 'sirpudding', url: 'https://scp-wiki.wikidot.com/scp-2111' },
];
