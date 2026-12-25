# Lesson results

These screenshots use sample answers and simulated API responses. The web columns show the lesson component in Chromium at 1100 and 390 pixels. The mobile column shows the app’s lesson components through React Native Web at 390 pixels. Native audio, haptics and the animated teacher are stubbed in that preview. No physical device was used. The preview sets Amharic directly for this flow. The mobile language picker still offers English only.

To reproduce the web sample, run `node tests/pass-mark-preview.mjs` from `apps/web` and open `http://127.0.0.1:4176/?score=6&am`. Add `&cleared=3&error&dark` for the interrupted retry or remove `&am` for English.

## Below 70%

The first score stays at 6/10. Four words need another try before this session counts.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Below 70% on desktop](desktop-required.png) | ![Below 70% on phone](phone-required.png) | ![Below 70% on mobile](mobile-required.png)
አማርኛ | ![Below 70% in Amharic on desktop](desktop-am-required.png) | ![Below 70% in Amharic on phone](phone-am-required.png) | ![Below 70% in Amharic on mobile](mobile-am-required.png)

## Returning to a retry

Three words have been saved. Only the last one remains.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Returning to a retry on desktop](desktop-resumed.png) | ![Returning to a retry on phone](phone-resumed.png) | ![Returning to a retry on mobile](mobile-resumed.png)
አማርኛ | ![Returning to a retry in Amharic on desktop](desktop-am-resumed.png) | ![Returning to a retry in Amharic on phone](phone-am-resumed.png) | ![Returning to a retry in Amharic on mobile](mobile-am-resumed.png)

## Retry question

Choose the word matching the English and Amharic meanings.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Retry question on desktop](desktop-retry.png) | ![Retry question on phone](phone-retry.png) | ![Retry question on mobile](mobile-retry.png)
አማርኛ | ![Retry question in Amharic on desktop](desktop-am-retry.png) | ![Retry question in Amharic on phone](phone-am-retry.png) | ![Retry question in Amharic on mobile](mobile-am-retry.png)

## Interrupted save

A simulated save failure leaves the answer in place so the learner can submit it again.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Interrupted save on desktop](desktop-save-error.png) | ![Interrupted save on phone](phone-save-error.png) | ![Interrupted save on mobile](mobile-save-error.png)
አማርኛ | ![Interrupted save in Amharic on desktop](desktop-am-save-error.png) | ![Interrupted save in Amharic on phone](phone-am-save-error.png) | ![Interrupted save in Amharic on mobile](mobile-am-save-error.png)

## Retry complete

All four words are fixed. Coverage advances to 10 of 16 and the first score stays at 60%.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Retry complete on desktop](desktop-cleared.png) | ![Retry complete on phone](phone-cleared.png) | ![Retry complete on mobile](mobile-cleared.png)
አማርኛ | ![Retry complete in Amharic on desktop](desktop-am-cleared.png) | ![Retry complete in Amharic on phone](phone-am-cleared.png) | ![Retry complete in Amharic on mobile](mobile-am-cleared.png)

## Session passed

At 8/10 the learner can continue or practise the two missed words.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Session passed on desktop](desktop-passed.png) | ![Session passed on phone](phone-passed.png) | ![Session passed on mobile](mobile-passed.png)
አማርኛ | ![Session passed in Amharic on desktop](desktop-am-passed.png) | ![Session passed in Amharic on phone](phone-am-passed.png) | ![Session passed in Amharic on mobile](mobile-am-passed.png)

## Lesson complete

This example uses a ten-word lesson. Full coverage unlocks the completion message and a reminder to keep reviewing.

Language | Desktop web | Narrow web | Mobile preview
--- | --- | --- | ---
English | ![Lesson complete on desktop](desktop-complete.png) | ![Lesson complete on phone](phone-complete.png) | ![Lesson complete on mobile](mobile-complete.png)
አማርኛ | ![Lesson complete in Amharic on desktop](desktop-am-complete.png) | ![Lesson complete in Amharic on phone](phone-am-complete.png) | ![Lesson complete in Amharic on mobile](mobile-am-complete.png)
