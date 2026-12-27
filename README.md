# Second Look

Someone sent you an ASL video about money. Check it before you pay.

Second Look reads a signed video with Sign-Speak IRIS 5, marks the moments that match known
warning signs of fraud, and gives you questions to ask, in English and in ASL.

## Why

The SEC charged Imperia Invest in 2010 with raising more than $7 million from about 14,000
investors. More than half of the money came from Deaf investors in the United States
([SEC](https://www.sec.gov/news/press/2010/2010-184.htm)). The scam checkers we found read text,
links or voice. We found none that reads signing.

## How it works

1. `POST /v1/files`, then `POST /v1/sign/translations` turn the video into timed English lines.
   The video is read twice, by `iris.5.view` and `iris.5.gaze`. If only the second reading shows a
   warning sign, the page says so and asks you to watch that moment.
2. `public/rules.js` looks for seven kinds of warning signs. These are plain rules, so every flag
   shows the exact words and time that caused it.
3. The viewer can fix any line the AI read wrongly. The check runs again at once.
4. `POST /v1/sign/generations` (`slg.3.md`) signs the questions to ask.
5. The upload is deleted from Sign-Speak after the check.

## Run it

Needs Node 20 or newer. No packages to install.

```
npm test      # no network
npm start     # http://localhost:8090
```

"See the sample" works without a key. To check your own video, paste a Sign-Speak **publishable**
key, or open the page as `/#k=YOUR_PUBLISHABLE_KEY`.

`npm run sample` makes the real sample (avatar video, IRIS 5 reading, signed questions). It needs
`SIGN_SPEAK_API_KEY` in `.env` and uses API credit.

## What we measured

Seven invented avatar videos (`npm run eval`), 13 warning signs, on December 27, 2026:

| Read by | Found |
|---|---|
| `iris.5.glance` | 11 of 13 |
| `iris.5.gaze` | 12 of 13 |
| `iris.5.view` | 13 of 13 |
| `view` and `gaze` together | 13 of 13 |

Neither ordinary video was flagged. Readings change between runs: in one other run of the sample, both
readings lost "ends tonight" and we widened that rule afterwards. In four later runs `view` found
5, 5, 5 and 4 of 5 signs, `gaze` 4, 3, 4 and 5, and both together all 5 each time. This is a small test
with an avatar, not with Deaf signers, so real videos will do worse.

We also signed each question and read it back. Some long questions came back with another meaning, so
we replaced them with short ones. Signing also varies between runs: the "pay first" question kept its
meaning in one of four takes, and that take is the one in the app.

## Limits

- It finds warning signs in words. It cannot say that an offer is a scam, or that it is safe.
- IRIS 5 can misread signing, and the rules only know the phrases written in them.
- ASL to English only.
- Built with AI coding help. No Deaf person has tested it yet.
