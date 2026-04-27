import type { LinkClickStatRow } from "@/lib/link-click-stats";

export function LinkClickStatsTable({ stats }: { stats: LinkClickStatRow[] }) {
  if (stats.length === 0) {
    return <p className="mt-1 text-sm text-zinc-500">No link clicks recorded for this campaign yet.</p>;
  }
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
          <tr>
            <th className="px-3 py-2 font-medium">Destination</th>
            <th className="px-3 py-2 font-medium">Recipients</th>
            <th className="px-3 py-2 font-medium">Total clicks</th>
            <th className="px-3 py-2 font-medium">Who clicked</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((row) => (
            <tr key={row.url} className="border-b border-zinc-100 dark:border-zinc-800">
              <td className="max-w-[280px] break-all px-3 py-2 font-mono text-xs">
                <a href={row.url} className="text-sky-700 underline dark:text-sky-400" target="_blank" rel="noreferrer">
                  {row.url}
                </a>
              </td>
              <td className="px-3 py-2 font-mono">{row.uniqueRecipients}</td>
              <td className="px-3 py-2 font-mono">{row.totalClicks}</td>
              <td className="px-3 py-2 text-xs">
                {row.recipientEmails.length > 0 ? (
                  <ul className="list-inside list-disc space-y-0.5 text-zinc-700 dark:text-zinc-300">
                    {row.recipientEmails.map((e) => (
                      <li key={e} className="break-all">
                        {e}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-zinc-500">
                    {row.uniqueRecipients} recipient(s) — contact names unavailable (e.g. queue row removed).
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
