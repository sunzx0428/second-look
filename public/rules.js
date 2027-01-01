// The warning-sign check. Plain rules, no model: every flag points at the exact
// words that caused it, and the same transcript always gives the same answer.
// A flag means "ask about this", never "this is a scam".

const CHECKLIST = 'https://www.investor.gov/protect-your-investments/fraud/how-avoid-fraud/red-flags-investment-fraud-checklist';
const AFFINITY = 'https://www.investor.gov/additional-resources/news-alerts/alerts-bulletins/investor-alert-affinity-fraud';

const NUMBER = '(?:a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and)';
const PERSON = '(?:family|friends?|parents?|mom|mother|dad|father|husband|wife|spouse|partner|brother|sister|son|daughter|children|kids|relatives|bank|police|lawyer|interpreter|boss|teacher|people)';
const PRIVATE = '(?:social security|ssn|passwords?|pin(?: (?:number|code))?|bank account|account number|id|(?:credit|debit) card)\\b';

// Questions are short on purpose. Longer ones changed meaning when signed by the avatar and read
// back (see scripts/try-questions.mjs), so test any new wording the same way.
export const RULES = [
  {
    id: 'guarantee',
    title: 'Promises a sure profit',
    why: 'Every real investment can lose money. A promise of high return with little or no risk is a classic warning sign.',
    question: 'Can I lose money? Please explain how you make the profit.',
    source: CHECKLIST,
    patterns: [
      /\bguarante\w*/i,
      /\b(?:no|zero|without(?: any)?) risks?\b/i,
      /\brisk(?: |-)free\b/i,
      /\b(?:can(?:not|'t)|can not|never|won't|will not) lose\b/i,
      /\b(?:double|triple)s? (?:your|the|my|our) (?:money|investment|cash)\b/i,
      /\b\d+(?:\.\d+)? ?(?:%|percent) (?:(?:profit|return|interest|back) )?(?:per|a|an|each|every) (?:day|week|month)\b/i,
      /\b(?:\d+(?:\.\d+)? ?(?:%|percent) )(?:daily|weekly|monthly)\b/i,
    ],
  },
  {
    id: 'hurry',
    title: 'Pushes you to act fast',
    why: 'A short deadline stops you from checking. A real offer will still be there after you look into it.',
    question: 'I need time to think. Can I answer next week?',
    source: CHECKLIST,
    patterns: [
      // "The library closes tonight" is ordinary, so the words need an offer before them or a sentence of their own.
      /\b(?:only|just) (?:today|tonight|until (?:today|tonight|tomorrow|midnight))\b/i,
      /\b(?:today|tonight) only\b/i,
      /(?:\b(?:offer|deal|chance|opportunity|sale|promotion|bonus|registration|sign-?up|program|price|investment) (?:\w+ ){0,3}?|\b(?:it|this) |(?<=^|[.!?,] ?))(?:ends?|closes?|expires?) (?:(?:at|by|on|before|in) )?(?:the end of )?(?:the |this )?(?:today|tonight|tomorrow|soon|midnight|day|night|week)\b/i,
      /\b(?:before|by) (?:midnight|tonight)\b/i,
      /\b(?!join us (?:today|tonight))(?:act|join|send|pay|sign up|decide) (?:me |us |it |the |your |money |payment |confirmation )*(?:right )?(?:now|fast|quickly|immediately|right away|today|tonight)\b/i,
      /\b(?:hurry|last chance|don't wait|do not wait)\b/i,
      /\b(?:only|just) (?:\d+|a few|one|two|three|four|five|six|seven|eight|nine|ten) (?:spots?|places?|seats?|slots?)\b/i,
    ],
  },
  {
    id: 'payfirst',
    title: 'Asks you to pay first',
    why: 'Paying a fee to receive money, a grant or a prize is a common trick. Gift cards, crypto and wires are very hard to get back.',
    question: 'Why do I have to pay first? What is the name of your company?',
    source: CHECKLIST,
    patterns: [
      /\b(?:gift ?cards?|bitcoin|crypto(?:currency)?|western union|moneygram|wire transfer|cash ?app|zelle|venmo)\b/i,
      // An amount of money: "$200", "200 dollars", "two hundred dollars", or a bare "500" that ends the phrase.
      new RegExp(String.raw`\b(?:pay|send|deposit|wire|transfer) (?:me |us |him |her |them )?(?:a |an |the |your |only |just |first )*(?:\$ ?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)? ?(?:dollars?|bucks|usd)\b|\d{2,}\.\d+(?! ?%| percent)|\d{2,}(?=[.!?]|$| (?:to|now|today|first|by|in)\b)|(?:${NUMBER}(?: |-))+(?:dollars?|bucks)\b)(?!\d|[.,]\d| (?:per|each)\b)`, 'i'),
      /\b(?:pay|send) (?:me |us |a |an |the |your |small |processing |activation |registration |delivery )*(?:fees?|deposit|taxes (?:first|before|to (?:get|receive|claim|release)))\b/i,
      /\b(?:dollars?|money|payment|fees?|\$ ?\d[\d,]*) (?:up front|upfront|in advance)\b/i,
      /\b(?:processing|activation|registration|release|delivery|upfront|up-front) fees?\b/i,
      /\b(?:pay|send|deposit)(?: me| us)?(?: (?:the |your )?(?:money|fee|payment|cash|deposit))? first\b(?! (?:class|grade))/i,
    ],
  },
  {
    id: 'trustus',
    title: 'Uses community trust as proof',
    why: 'Some past frauds were spread by Deaf people to Deaf people. Sharing a language or a friend is not proof that an offer is real.',
    question: 'Do you have a license? Please show me.',
    source: AFFINITY,
    patterns: [
      /\b(?:i am|i'm|we are|we're) (?:also )?deaf (?:too|(?:just )?like you|the same|same as you)\b/i,
      /\b(?:deaf|same) (?:just )?(?:like|as) you\b/i,
      /\btrust (?:me|us)\b/i,
      /\b(?:only|just|special|exclusive(?:ly)?) (?:for )?(?:the |our )?deaf (?:people|community|friends|members)\b/i,
      // A named ordinary class or a party, with nothing after it, is the only exception: missing a scam is worse.
      /\b(?:many|lots of|hundreds of|thousands of|all my|\d[\d,]*) (?:other )?deaf (?:people|friends|families|members) (?:(?:have|has|are|is|already|also|who|here|now) )*(?:join|invest|mak(?:e|ing) |made |earn|bought|buy|us(?:e|ing) (?:this|our) |trust)\w*(?!\w)(?! (?:our|the|this|a) (?:free )?(?:(?:budgeting|cooking|art|asl|english|bible|book|yoga|computer) (?:class|workshop|club)|picnic|dinner|party|game)(?:[.!?]|$))/i,
      /\b(?:everyone|everybody) (?:is|has) (?:already )?(?:joining|joined|making money|investing|invested)\b/i,
    ],
  },
  {
    id: 'secret',
    title: 'Asks you to keep it quiet',
    why: 'Someone who tells you not to talk to family, a bank or the police is keeping you away from people who could help.',
    question: 'I want to ask my family first. Is that okay?',
    source: AFFINITY,
    patterns: [
      new RegExp(String.raw`\b(?:don't|do not|never) (?:tell|inform|talk to|ask|show|share)(?: (?:this|it))?(?: (?:to|with))? (?:anyone|anybody|people|(?:(?:your|the|other|hearing|deaf|own) )*${PERSON})\b(?!(?: [\w']+){0,3}? ${PRIVATE})`, 'i'),
      /\btell (?:no one|nobody)\b/i,
      /\b(?:stay|keep) quiet\b/i,
      /\b(?:don't|do not|never)\b[^.!?]{0,40}\bor ask your (?:bank|family|friends)\b/i,
      /\bkeep (?:it|this)(?: \w+)? to yourself\b/i,
      /\bkeep (?:it|this) (?:a )?(?:secret|quiet|private|between us)\b/i,
      /\b(?:it's|it is|this is) (?:a )?secret\b/i,
      /\bbetween (?:us|you and me)\b/i,
    ],
  },
  {
    id: 'identity',
    title: 'Wants private information',
    why: 'These details can be used to take your money or your name. No one needs a password or a code from you.',
    question: 'Why do you need my private information?',
    source: 'https://consumer.ftc.gov/articles/how-recognize-and-avoid-phishing-scams',
    patterns: [
      // "I opened a bank account" is ordinary. Asking for yours is not.
      new RegExp(String.raw`(?<!\b(?:keep|protect|change|reset|forgot) )\b(?:your|(?:me|us) (?:the|a)) (?:\w+ ){0,2}?${PRIVATE}`, 'i'),
      /\b(?:routing number|account number|verification code|security code|(?:credit|debit) card number)\b/i,
      /\b(?:photo|picture|copy) of your (?:id|license|driver's license|passport|card)\b/i,
    ],
  },
  {
    id: 'recruit',
    title: 'Pays you to bring in others',
    why: 'If the money comes from new people joining and not from a real product, the last people to join lose.',
    question: 'Where does the money come from?',
    source: CHECKLIST,
    patterns: [
      // Inviting friends to dinner is ordinary, so this needs a number of people, or pay for it.
      new RegExp(String.raw`\b(?:bring|invite|recruit|refer|sign up) (?:in )?(?:more |other |new |your )*(?:\d+|(?!(?:a|and) )${NUMBER}) (?:more |other |new |of |your |deaf )*(?:friends?|people|members|families)\b`, 'i'),
      /\b(?:recruit|refer) (?:in )?(?:your |more |other |new )*(?:friends?|people|members|families|family)\b/i,
      /\b(?:bring|invite|sign up) (?:in )?(?:your |more |other |new )*(?:friends?|people|members|families|family)\b[^.!?]{0,30}\b(?:earn|get paid|make money|bonus|commission|invest)\w*/i,
      /\b(?:earn|get|receive|make|bonus|commission|get paid|pays|pay you|gives?)\b[^.!?]{0,40}\b(?:for each|for every|per|every time) (?:new )?(?:friend|person|member|referral|someone|somebody)\b/i,
      /\bper referral\b/i,
      /\b(?:every|each) (?:new )?\w+ you (?:bring|sign up|recruit|invite|refer)\b/i,
    ],
  },
];

// Words that turn a phrase into advice AGAINST the thing ("never send gift cards").
// Captions often lack commas, so words that reassure ("no risk", "not a scam", "won't regret it")
// do not count: "It is not a scam trust me" must still be flagged.
const REASSURE = 'miss|wait|worry|lose|forget|hesitate|regret|risk|scam|joke|trick|lie|problem|catch|experience|doubt|need';
const REVERSED = new RegExp(String.raw`\b(?:never|not|no|nothing(?: is)?|don't|do not|doesn't|isn't|aren't|won't|cannot|can't|without|avoid|beware(?: of)?|nobody|stop)\s+(?!(?:(?:a|an|the|any|to)\s+)?(?:${REASSURE})\b)(?:[\w'$%-]+\s+){0,3}$`, 'i');
const NEW_ORDER = /^(?:pay|send|deposit|wire|transfer|join|act|trust|bring|invite|recruit|give)\b/i;
// "Do not tell anyone" carries its own negative, so words before it cannot reverse it.
const OWN_NEGATIVE = /^(?:don't|do not|never|no|zero|without)\b/i;

function reversed(rule, text, index) {
  if (rule.id === 'secret' && OWN_NEGATIVE.test(text.slice(index))) return false;
  // Only look back inside the same sentence or clause.
  const before = text.slice(0, index).split(/[.!?;,]|\b(?:but|then)\b/i).pop();
  // Advice about a warning sign: "if someone asks you to pay a fee", "be careful with ...".
  if (/\b(?:if (?:someone|anyone|somebody|anybody|they)|be careful|watch out)\b/i.test(before)) return true;
  // "Do not tell anyone (and) send $500": the second half is an order of its own.
  // "You do not need to pay a fee." Only right before the match: "No need to worry, send money" still counts.
  if (/\b(?:don't|do not|doesn't|does not|won't|will not|no) need to (?:ever )?$/i.test(before)) return true;
  if (/\b(?:and|(?:tell|inform) (?:anyone|anybody|your \w+))\s+$/i.test(before) && NEW_ORDER.test(text.slice(index))) return false;
  return REVERSED.test(before);
}

// A single space in a pattern stands for any run of spaces, so an extra space in a caption hides nothing.
const loose = (p) => new RegExp(p.source.replace(/ \?/g, ' *').replace(/ (?!\*)/g, ' +'), 'gi');
const COMPILED = new Map(RULES.map((r) => [r.id, r.patterns.map(loose)]));

const clean = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/\s/g, ' ');

// A sentence end, but not the dot of "Mr.", "U.S." or a list number such as "1."
const SENTENCE_END = /(?<=[.!?])(?<!(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|[A-Z](?:\.[A-Z])+)\.)(?<!(?:^|[.!?]\s+)\d+\.)\s+(?=[\p{Lu}\d"'“‘$])/u;

/** What came from the API, made safe to show: no empty lines, real numbers for times, in order. */
export function tidy(segments) {
  let last = 0;
  return (Array.isArray(segments) ? segments : []).flatMap((s) => {
    const text = typeof s?.text === 'string' ? s.text.trim() : '';
    if (!text) return [];
    const num = (v) => (String(v ?? '').trim() ? Number(v) : NaN);
    const known = Number.isFinite(num(s.start));
    const start = known ? Math.max(0, num(s.start)) : last; // no time given: after the line before it
    const end = Number.isFinite(num(s.end)) ? Math.max(start, num(s.end)) : start;
    last = end;
    return [{ start, end, text, ...(known ? {} : { about: true }) }];
  }).sort((a, b) => a.start - b.start);
}

/**
 * IRIS sometimes returns one long line for many sentences, and then every sign in it gets the same time.
 * Cut such a line into sentences and share its time by the number of words. These times are estimates: about = true.
 */
export function splitLong(segments, maxSeconds = 6) {
  return segments.flatMap((s) => {
    const texts = String(s.text ?? '').split(SENTENCE_END);
    if (!(s.end - s.start > maxSeconds) || texts.length < 2) return [s];
    const words = texts.map((t) => t.trim().split(/\s+/).length);
    const total = words.reduce((a, b) => a + b, 0);
    let done = 0;
    return texts.map((text, i) => {
      const start = s.start + ((s.end - s.start) * done) / total;
      done += words[i];
      return { start, end: s.start + ((s.end - s.start) * done) / total, text, about: true };
    });
  });
}

/**
 * segments: [{start, end, text}] in time order.
 * Returns one hit per rule per place, each with the words and the time.
 * Lines are joined before matching, because a sentence can be cut across two captions.
 */
export function check(segments) {
  const parts = [];
  let full = '';
  segments.forEach((s, i) => {
    const text = clean(s.text);
    if (full) full += ' ';
    parts.push({ i, from: full.length, to: full.length + text.length });
    full += text;
  });

  const hits = [];
  for (const rule of RULES) {
    const taken = [];
    for (const pattern of COMPILED.get(rule.id)) {
      for (const m of full.matchAll(pattern)) {
        const from = m.index;
        const to = from + m[0].length;
        if (taken.some((t) => from < t.to && to > t.from)) continue;
        taken.push({ from, to }); // also when reversed, so a shorter pattern can't flag the same words
        if (reversed(rule, full, from)) continue;
        const marks = parts
          .filter((p) => from < p.to && to > p.from)
          .map((p) => ({ line: p.i, from: Math.max(0, from - p.from), to: Math.min(p.to, to) - p.from }));
        if (!marks.length) continue;
        hits.push({
          rule: rule.id,
          words: m[0],
          marks,
          start: segments[marks[0].line].start,
          end: segments[marks.at(-1).line].end,
          ...(marks.some((m) => segments[m.line].about) ? { about: true } : {}),
        });
      }
    }
  }
  return hits.sort((a, b) => a.start - b.start || a.marks[0].line - b.marks[0].line || a.marks[0].from - b.marks[0].from);
}

/** Kinds of warning sign that only the second reading shows. */
export function onlyInSecond(first, second) {
  const seen = new Set(check(first).map((h) => h.rule));
  return check(second).filter((h) => !seen.has(h.rule));
}

export const ruleById = (id) => RULES.find((r) => r.id === id);
