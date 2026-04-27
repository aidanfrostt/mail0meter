import { UploadClient } from "./upload-client";

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Upload or paste</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Upload a CSV or paste the same data below. Full export columns:{" "}
          <strong>Business Name</strong>, <strong>Website</strong>, <strong>Primary Type</strong>,{" "}
          <strong>Types</strong>, <strong>Outreach Segment</strong>, <strong>Website Scheme</strong>,{" "}
          <strong>Reachable</strong>, <strong>Contact Method</strong> (e.g.{" "}
          <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">email</code>), <strong>Details</strong> (email
          address when method is email). You can also paste simple rows: one email per line, or{" "}
          <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">email, business</code> / tab-separated with
          optional website. Rows <span className="text-amber-800 dark:text-amber-300">without</span> a valid email are
          skipped.
        </p>
      </div>
      <UploadClient />
    </div>
  );
}
