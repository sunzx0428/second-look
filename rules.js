// The warning-sign check. Plain rules, no model: every flag points at the exact
// words that caused it, and the same transcript always gives the same answer.
// A flag means "ask about this", never "this is a scam".

const CHECKLIST = 'https://www.investor.gov/protect-your-investments/fraud/how-avoid-fraud/red-flags-investment-fraud-checklist';
const AFFINITY = 'https://www.investor.gov/additional-resources/news-alerts/alerts-bulletins/investor-alert-affinity-fraud';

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
      /\brisk[- ]free\b/i,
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
      /\b(?:only|just) (?:today|tonight|until (?:today|tonight|tomorrow|midnight))\b/i,
      /\b(?:today|tonight) only\b/i,
      /\b(?:ends?|closes?|expires?) (?:(?:at|by|on|before|in) )?(?:the end of )?(?:the |this )?(?:today|tonight|tomorrow|soon|midnight|day|night|week)\b/i,
      /\b(?:before|by) (?:midnight|tonight)\b/i,
      /\b(?:act|join|send|pay|sign up|decide) (?:now|fast|quickly|immediately|right away|today|tonight)\b/i,
      /\b(?:hurry|last chance|don't wait|do not wait)\b/i,
      /\b(?:only|just) (?:\d+|a few|one|two|three|four|five|ten) (?:spots?|places?|seats?|slots?)\b/i,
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
      /\b(?:pay|send|deposit|wire|transfer) (?:me |us |him |her |them )?(?:a |an |the |your |only |just |first )*\$? ?\d[\d,]*/i,
      /\b(?:pay|send) (?:me |us |a |an |the |your |small |processing |activation |registration |delivery )*(?:fees?|deposit|taxes)\b/i,
      /\b(?:processing|activation|registration|release|delivery|upfront|up-front) fees?\b/i,
      /\b(?:pay|send money|deposit) first\b/i,
    ],
  },
  {
    id: 'trustus',
    title: 'Uses community trust as proof',
    why: 'Some past frauds were spread by Deaf people to Deaf people. Sharing a language or a friend is not proof that an offer is real.',
    question: 'Do you have a license? Please show me.',
    source: AFFINITY,
    patterns: [
      /\b(?:i am|i'm|we are|we're) (?:also )?deaf (?:too|like you|the same|same as you)\b/i,
      /\b(?:deaf|same) (?:like|as) you\b/i,
      /\btrust (?:me|us)\b/i,
      /\b(?:only|just|special|exclusive(?:ly)?) (?:for )?(?:the |our )?deaf (?:people|community|friends|members)\b/i,
      /\b(?:many|lots of|hundreds of|thousands of|all my|\d[\d,]*) (?:other )?deaf (?:people|friends|families|members)\b/i,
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
      /\b(?:don't|do not|never) (?:tell|show|share|inform|talk to|ask) (?:this (?:to|with) )?(?:anyone|anybody|your|the|other|hearing|people|family|police)\b/i,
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
      /\b(?:social security|ssn|passwords?|pin (?:number|code)|bank account|routing number|account number|verification code|security code|(?:credit|debit) card number)\b/i,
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
      /\b(?:bring|invite|recruit|refer|sign up) (?:in )?(?:your |more |other |new |\d+ |two |three |five |ten )*(?:friends?|people|members|families|family)\b/i,
      /\b(?:for each|for every|per) (?:new )?(?:friend|person|member|referral)\b/i,
    ],
  },
];

// Words that turn a phrase into advice AGAINST the thing ("never send gift cards").
const REVERSED = /\b(?:never|not|no|don't|do not|doesn't|isn't|aren't|won't|cannot|can't|without|avoid|beware(?: of)?|nobody|stop)\s+(?!(?:miss|wait|worry|lose|forget|hesitate)\b)(?:\w+\s+){0,3}$/i;
// Rules whose own wording is negative ("do not tell anyone", "no risk").
const NEGATIVE_BY_NATURE = new Set(['secret']);

function reversed(rule, text, index) {
  if (NEGATIVE_BY_NATURE.has(rule.id)) return false;
  // Only look back inside the same sentence or clause.
  const before = text.slice(0, index).split(/[.!?;,]/).pop();
  return REVERSED.test(before);
}

const clean = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/\s/g, ' ');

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
    for (const pattern of rule.patterns) {
      for (const m of full.matchAll(new RegExp(pattern.source, 'gi'))) {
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
