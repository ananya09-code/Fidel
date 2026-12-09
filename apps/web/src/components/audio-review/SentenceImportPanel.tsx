import { useMutation } from '@tanstack/react-query'
import { FileUp, Loader2 } from 'lucide-react'
import { useId, useState } from 'react'

import { describeError, importSentenceCsv, type SentenceImportResult } from '@/lib/audioReviewApi'

const COLUMNS = 'language_code, sentence, meaning, meaning_amharic, words, other_orders'

const statusLabel = { ready: 'Ready', exists: 'Already added', problem: 'Needs a fix' } as const
const statusTone = {
  ready: 'text-emerald-700 dark:text-emerald-300',
  exists: 'text-[var(--sea-ink)]/60',
  problem: 'text-amber-700 dark:text-amber-300',
} as const

/** Upload a sentence CSV, preview every row against approved words, then import the ready rows as drafts. */
export default function SentenceImportPanel({ onImported }: { onImported: () => void }) {
  const inputId = useId()
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null)
  const [result, setResult] = useState<SentenceImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<number | null>(null)

  const check = useMutation({
    mutationFn: ({ csv, write }: { csv: string; write: boolean }) => importSentenceCsv(csv, write),
    onSuccess: (data, { write }) => {
      setResult(data)
      setError(null)
      if (write) {
        setImported(data.imported)
        onImported()
      }
    },
    onError: (cause) => setError(describeError(cause)),
  })

  async function choose(selected: File | undefined) {
    setResult(null)
    setImported(null)
    setError(null)
    if (!selected) return setFile(null)
    const csv = await selected.text()
    setFile({ name: selected.name, csv })
    check.mutate({ csv, write: false })
  }

  const rows = result ? [...result.rows].sort((a, b) => Number(b.status === 'problem') - Number(a.status === 'problem') || a.line - b.line) : []
  const busy = check.isPending

  return (
    <section aria-labelledby={`${inputId}-title`} className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 id={`${inputId}-title`} className="text-base font-semibold text-[var(--sea-ink)]/100">Add sentences from a file</h2>
          <p className="mt-1 text-sm text-[var(--sea-ink)]/75">
            Each sentence needs at least three approved words. Imported sentences stay hidden until you generate and approve their voice below.
          </p>
          <p className="mt-1 text-xs text-[var(--sea-ink)]/60">Columns: <code className="rounded bg-[var(--sand)] px-1 py-0.5">{COLUMNS}</code>. In <code className="rounded bg-[var(--sand)] px-1 py-0.5">words</code>, separate words with | and write <code className="rounded bg-[var(--sand)] px-1 py-0.5">dhugi=dhuguu</code> when the sentence uses a different form of a dictionary word.</p>
        </div>
        <label htmlFor={inputId} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] px-3 py-2 text-sm font-medium text-[var(--sea-ink)]/90 transition-colors focus-within:ring-2 focus-within:ring-[var(--lagoon-deep)] hover:bg-[var(--sand)]">
          <FileUp className="size-4" aria-hidden="true" />
          {file ? 'Choose another file' : 'Choose CSV file'}
          <input id={inputId} type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = '' }} />
        </label>
      </div>

      {busy && <p className="flex items-center gap-2 text-sm text-[var(--sea-ink)]/75" role="status"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Checking {file?.name}…</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
      {imported !== null && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">Added {imported} sentence{imported === 1 ? '' : 's'} as drafts. Start a batch below to generate their voice, then approve each one.</p>}

      {result && file && !busy && <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
          <p className="text-sm text-[var(--sea-ink)]/85">
            <span className="font-medium">{file.name}</span>: {result.ready} ready · {result.existing} already added · {result.problems} need a fix
          </p>
          {imported === null && <button type="button" disabled={result.ready === 0} onClick={() => check.mutate({ csv: file.csv, write: true })}
            className="rounded-lg bg-[var(--action)] px-3 py-2 text-sm font-medium text-white disabled:opacity-40">
            Import {result.ready} sentence{result.ready === 1 ? '' : 's'}
          </button>}
        </div>
        <div className="max-h-[420px] overflow-auto rounded-lg border border-[var(--line)]">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-[var(--sand)] text-xs uppercase tracking-wide text-[var(--sea-ink)]/65">
              <tr><th scope="col" className="px-3 py-2">Line</th><th scope="col" className="px-3 py-2">Sentence</th><th scope="col" className="px-3 py-2">Words</th><th scope="col" className="px-3 py-2">Status</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => <tr key={row.line} className="border-t border-[var(--line)] align-top">
                <td className="px-3 py-2 tabular-nums text-[var(--sea-ink)]/60">{row.line}</td>
                <td className="px-3 py-2"><span lang={row.language_code} className="font-medium text-[var(--sea-ink)]/100">{row.sentence}</span><span className="block text-[var(--sea-ink)]/65">{row.meaning}</span></td>
                <td className="px-3 py-2 text-[var(--sea-ink)]/75">{row.words.length}</td>
                <td className={`px-3 py-2 ${statusTone[row.status]}`}>{statusLabel[row.status]}{row.problems.length > 0 && <ul className="mt-1 space-y-0.5 text-xs">{row.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </>}
    </section>
  )
}
