# Build a sentence content

Sentences are written as a CSV file, one sentence per row, and imported from the admin **Audio review** page (choose **Sentences** under Record, then **Choose CSV file**). The page checks every row against the approved dictionary before anything is written. The same file can be checked from the command line:

```
uv run python scripts/import_sentences.py --file data/sentences/oromo_first_50.csv          # file checks only
uv run python scripts/import_sentences.py --file data/sentences/oromo_first_50.csv --write  # check words and import
```

## Columns

| Column | Required | Notes |
| --- | --- | --- |
| `language_code` | yes | `am`, `om` or `ti` |
| `sentence` | yes | Exactly as it is spoken and shown, with punctuation |
| `meaning` | yes | English meaning |
| `meaning_amharic` | yes | Amharic meaning |
| `words` | yes | The sentence's words in the correct order, separated by `\|`. When a word appears in a different form from its dictionary entry, write `shown=dictionary`, for example `dhugi=dhuguu`. Dictionary words match without regard to capitals |
| `other_orders` | no | More correct orders as 1-based positions, separated by `;`, for example `2 1 3 4` |

```csv
language_code,sentence,meaning,meaning_amharic,words,other_orders
om,"Koottu, buna dhugi.",Come and drink coffee.,ና፣ ቡና ጠጣ።,Koottu|buna|dhugi=dhuguu,
om,"Ani kaleessa magaalaa deeme.",I went to the city yesterday.,ትናንት ወደ ከተማ ሄድኩ።,Ani|kaleessa|magaalaa|deeme=deemuu,2 1 3 4
```

## Rules

- Every sentence has **at least three words** (at most twelve). The learner API also leaves out any older sentence with fewer than three words.
- Every dictionary word must already be an approved word in that language.
- A row that fails a check is listed with the reason and left out; the other rows can still be imported.
- Importing never changes an existing sentence. Changing one needs an editorial review and a separate update.
- Imported sentences are drafts. Generate their voice in Audio review and approve each recording; only then can a learner see the sentence, and only once they have learned every word in it.

## Files

- `oromo_first_50.csv`: the first 50 Afaan Oromoo sentences, built only from words in `../vocabulary/afaan_oromoo_vocabulary.csv`. They were drafted for Fidel and **need a fluent speaker's check** before their audio is approved.
- `starter_sentences.json`: the two original two-word Oromo exercises in the older JSON format. They are below the three-word minimum, so learners no longer see them.
