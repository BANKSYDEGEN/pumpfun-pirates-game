// [usa250] BANKSY t2761u-t2763u: the $USA250 / USA250 Digital Impact Network building (village lot #23, across Powder Lane from the
// Outfit Store). Pure data, no three.js / DOM (tests + map read it). EVERY line below is shortened from the projects' own pages,
// read 2026-11-29: usa250din.com (/, /about, /how-it-works, /participate, /recipients/apply, /contributors/apply),
// usa250coin.com (the Source-of-Truth page), x.com/USA250DIN and x.com/USA250_COIN. Nothing invented: no stats, no prices, no promises.
// NO pump.fun / referral link (the referral only goes on the pump.fun app signs) and NO DexScreener link (BANKSY rule).
export const USA250_LOT = 23;   // js/island/village.js VILLAGE_LOTS n (lx -93.5..-76.6, lz -47..-27.4, door on Powder Lane, side on the plaza)
// $USA250: Official Mint Address as published on usa250coin.com ("Source-of-Truth") and in the @USA250_COIN X bio.
export const USA250 = Object.freeze({ sym: 'USA250', title: '$USA250', ca: '3FPVPJ1ymLmmdfh24p9Zeu6uWyvbPYBRhUqABppxpump', logo: 'assets/tokens/usa250.png', color: '#c8102e' });
export const DIN_LOGO = 'assets/usa250/din-logo.jpg';   // usa250din.com/brand/logo-square.png (the site's own logo)
// brand colours, sampled from the official logos (navy field, flag red, white, gold lettering)
export const BRAND = Object.freeze({ navy: '#14234f', navyD: '#0b1533', red: '#c8102e', white: '#f4efe6', gold: '#eeb069', goldD: '#bd7941' });
export const BRAND_HEX = Object.freeze({ navy: 0x14234f, navyD: 0x0b1533, red: 0xb5162b, white: 0xf1ebe0, gold: 0xe0a85e, goldD: 0xa86a32 });
export const LINKS = Object.freeze({
  site: 'https://usa250din.com/',
  participate: 'https://usa250din.com/participate',
  recipient: 'https://usa250din.com/recipients/apply',
  contributor: 'https://usa250din.com/contributors/apply',
  howItWorks: 'https://usa250din.com/how-it-works',
  directory: 'https://usa250din.com/directory',
  phantom: 'https://usa250din.com/phantom-wallet',
  xDin: 'https://x.com/USA250DIN',
  coinSite: 'https://usa250coin.com/',
  xCoin: 'https://x.com/USA250_COIN',
});
// only these hosts may ever be opened from the building (tests check every link)
export const LINK_HOSTS = Object.freeze(['usa250din.com', 'usa250coin.com', 'x.com']);
export const safeLink = (u) => { try { const p = new URL(u); return p.protocol === 'https:' && LINK_HOSTS.includes(p.hostname) ? p.href : null; } catch { return null; } };
// the 3-step walkthrough (BANKSY t2763u "walk people through what it is and how to sign up and why to sign up")
export const STEPS = Object.freeze([
  Object.freeze({ id: 'what', n: 1, title: 'WHAT IT IS', lead: 'USA250 DIGITAL IMPACT NETWORK',
    lines: Object.freeze([
      'A non-custodial community-support network, launched July 4, 2026 for America\u2019s 250th.',
      'Support goes directly, wallet-to-wallet, to recipients \u2014 never to the Network.',
      'No platform fee. Every transfer is publicly verifiable on-chain.',
      'Anyone can take part: as a contributor, a recipient, or both.',
    ]) }),
  Object.freeze({ id: 'why', n: 2, title: 'WHY SIGN UP', lead: 'RECIPIENTS + CONTRIBUTORS',
    lines: Object.freeze([
      'Recipients: list a wallet in the public Directory and receive direct support.',
      'Listed recipients may be introduced on a livestream, with consent.',
      'Flatiron Solutions may also distribute its own assets to selected recipients at documented, livestreamed events.',
      'Contributors: optionally self-report and appear in the public contributor list. Sending anonymously needs no sign-up.',
    ]) }),
  Object.freeze({ id: 'how', n: 3, title: 'HOW TO SIGN UP', lead: 'USA250DIN.COM \u203a PARTICIPATE',
    lines: Object.freeze([
      'Get a self-custody Solana wallet (Phantom is recommended, not required).',
      'Open usa250din.com \u203a Participate and pick Register as a Recipient or Register as a Contributor.',
      'Enter your SOL wallet address, a display name or nickname, an impact category and a short description.',
      'Tip: use a dedicated wallet \u2014 your address is public. Verify addresses only on usa250din.com.',
    ]) }),
]);
export const DISCLAIMER = 'USA250DIN is an independent project of Flatiron Solutions LLC. Not a token offering or an investment. Not affiliated with the U.S. government. Not financial advice.';
export const COIN_NOTE = '$USA250 is a separate commemorative coin (usa250coin.com). Holding it is not required for USA250DIN and gives no DIN benefit.';
export const CA_NOTE = 'Official mint address from usa250coin.com \u00b7 always verify it there before interacting.';

// Key hook: js/island/areas/usa250.js installs one window capture listener at module load (before the dock's walker listener), and the
// walkthrough UI points this at its handler while open, so arrows / Enter / Space reach the modal instead of the walker.
export const KEY_HOOK = { down: null, up: null };
