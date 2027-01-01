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
   shows the words that caused it and the time of their line. When IRIS returns one long line, the app
   cuts it into sentences where it can and labels the estimated times "about".
3. The viewer can fix any line the AI read wrongly. The check runs again at once.
4. The questions are also in ASL. We made these videos ahead with `POST /v1/sign/generations`
   (`slg.3.md`), read each one back with IRIS, and replaced the ones that came back with another meaning.
5. The app asks Sign-Speak to delete the upload after the check. Their documents say they may hold a
   deleted file for up to 14 days.

## Run it

Needs Node 20.12 or newer. No packages to install. Making new videos also needs `ffmpeg`.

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
readings lost "ends tonight" and we widened that rule afterwards. In four runs on December 28 `view`
found all 5 signs each time, `gaze` 4, 4, 4 and 3, and both together all 5. This is a small test with an
avatar, not with Deaf signers, and its wording is close to our rules. We do not know how it does on real videos, and expect worse.

To test the rules on wording they had not seen, another AI model wrote 28 scam lines and 28 ordinary
lines without seeing the rules. The rules named the right warning sign in **20 of 28** scam lines and
wrongly flagged **2 of 28** ordinary ones. We then widened some rules, so those lines are no longer a
fair test. Expect the app to miss some warning signs.

We also signed each question and read it back. Some long questions came back with another meaning, so
we replaced them with short ones. Signing also varies between runs: the "pay first" question kept its
meaning in one of four takes, and that take is the one in the app.

## Limits

- It finds warning signs in words. It cannot say that an offer is a scam, or that it is safe.
- IRIS 5 can misread signing, and the rules only know the phrases written in them.
- ASL to English only.
- Built with AI coding help, and reviewed by a second AI model. No Deaf person has tested it yet.
