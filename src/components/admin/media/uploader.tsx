"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  cancelUpload,
  finishUpload,
  requestUpload,
} from "@/app/admin/(signed-in)/media/actions";
import { formatFileSize, mediaRules, type AssetKind } from "@/lib/media";
import { buttonStyles } from "../../ui/button";
import { sendFile } from "./send-file";

type Upload = {
  key: number;
  file: File;
  status: "waiting" | "sending" | "checking" | "done" | "failed" | "cancelled";
  percent: number;
  message: string;
  /** Set once the server has opened a record for it. */
  id: string | null;
  /** The whole file has left the browser, so only the check may need repeating. */
  sent: boolean;
};

const MAX_FILES = 20;
const busy = ({ status }: Upload) =>
  status === "waiting" || status === "sending" || status === "checking";
const LOST =
  "The upload was interrupted. Check your connection, and reload the page if you were signed out.";

/** Sends the chosen files one after another. */
export function Uploader({
  kind,
  gem = null,
  replaces = null,
  label = `Add: ${mediaRules[kind].label.toLowerCase()}`,
}: {
  kind: AssetKind;
  gem?: string | null;
  replaces?: string | null;
  label?: string;
}) {
  const id = useId();
  const rules = mediaRules[kind];
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [notice, setNotice] = useState("");
  const queue = useRef<Upload[]>([]);
  const running = useRef(false);
  const nextKey = useRef(0);
  const current = useRef<{ key: number; controller: AbortController } | null>(null);

  const change = (key: number, update: Partial<Upload>) =>
    setUploads((all) =>
      all.map((upload) => (upload.key === key ? { ...upload, ...update } : upload)),
    );

  const active = uploads.some(busy);
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
  useEffect(
    () => () => {
      queue.current = [];
      current.current?.controller.abort();
    },
    [],
  );

  async function send(upload: Upload) {
    const { key, file } = upload;
    const controller = new AbortController();
    current.current = { key, controller };
    let { id: record, sent } = upload;
    try {
      if (!sent) {
        change(key, { status: "sending", percent: 0, message: "" });
        // The earlier attempt may have left a file behind; start a new record.
        if (record) await cancelUpload(record);
        const request = await requestUpload({
          kind,
          fileName: file.name.slice(-200),
          type: file.type as never,
          size: file.size,
          gem,
          replaces,
        });
        if (!request.ok) {
          return change(key, { status: "failed", message: request.message, id: null });
        }
        record = request.value.id;
        change(key, { id: record });
        await sendFile(
          record,
          request.value.grant,
          file,
          (percent) => change(key, { percent }),
          controller.signal,
        );
        sent = true;
      }
      change(key, { status: "checking", percent: 100, sent, message: "" });
      const result = await finishUpload(record!);
      if (!result.ok) return change(key, { status: "failed", message: result.message });
      const { state, problem } = result.value;
      if (state === "quarantined" || state === "approved") {
        change(key, { status: "done", message: problem ?? "Uploaded. Waiting for your review." });
      } else {
        // A refused or missing file has to be sent again in full.
        change(key, { status: "failed", sent: false, message: problem ?? LOST });
      }
    } catch {
      if (!controller.signal.aborted) {
        return change(key, { status: "failed", message: LOST });
      }
      change(key, { status: "cancelled", message: "Cancelled." });
      if (record) await cancelUpload(record).catch(() => {});
    } finally {
      current.current = null;
    }
  }

  async function run() {
    if (running.current) return;
    running.current = true;
    for (let next; (next = queue.current.shift()); ) await send(next);
    running.current = false;
  }

  function add(files: File[]) {
    const accepted = files.slice(0, replaces ? 1 : MAX_FILES).map((file) => {
      const problem = !rules.types.includes(file.type as never)
        ? "This file type is not accepted here."
        : file.size > rules.maxBytes
          ? `The file is larger than ${formatFileSize(rules.maxBytes)}.`
          : "";
      return {
        key: nextKey.current++,
        file,
        status: problem ? "failed" : "waiting",
        percent: 0,
        message: problem,
        id: null,
        sent: false,
      } satisfies Upload;
    });
    setNotice(
      files.length > accepted.length
        ? `Only the first ${accepted.length} files were added. Add the rest afterwards.`
        : "",
    );
    setUploads((all) => [...all, ...accepted]);
    queue.current.push(...accepted.filter(busy));
    void run();
  }

  function cancel(upload: Upload) {
    if (current.current?.key === upload.key) return current.current.controller.abort();
    queue.current = queue.current.filter(({ key }) => key !== upload.key);
    change(upload.key, { status: "cancelled", message: "Cancelled." });
  }

  function retry(upload: Upload) {
    change(upload.key, { status: "waiting", message: "" });
    queue.current.push(upload);
    void run();
  }

  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <p id={`${id}-hint`} className="mt-1 max-w-prose text-slate">
        {rules.hint}
      </p>
      <input
        id={id}
        type="file"
        accept={rules.types.join(",")}
        multiple={!replaces}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          add([...(event.target.files ?? [])]);
          // Lets the same file be chosen again.
          event.target.value = "";
        }}
        className="mt-3 block w-full cursor-pointer border border-dashed border-control p-3 file:mr-4 file:min-h-11 file:cursor-pointer file:border file:border-navy file:bg-white file:px-4 file:font-semibold"
      />
      {notice && (
        <p role="alert" className="mt-2">
          {notice}
        </p>
      )}
      {uploads.length > 0 && (
        <ul aria-label="Uploads" className="mt-4 border-t border-line">
          {uploads.map((upload) => (
            <li
              key={upload.key}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-3"
            >
              <div className="min-w-0 flex-1 basis-60">
                <p className="wrap-anywhere">
                  {upload.file.name}{" "}
                  <span className="text-slate">({formatFileSize(upload.file.size)})</span>
                </p>
                {upload.status === "sending" && (
                  <progress
                    aria-label={`Uploading ${upload.file.name}`}
                    max={100}
                    value={upload.percent}
                    className="mt-1 h-2 w-full accent-navy"
                  />
                )}
                <p
                  role="status"
                  className={upload.status === "failed" ? "font-semibold text-danger" : "text-slate"}
                >
                  {upload.message ||
                    { waiting: "Waiting", sending: "Uploading", checking: "Checking the file" }[
                      upload.status as "waiting"
                    ]}
                </p>
              </div>
              {(upload.status === "waiting" || upload.status === "sending") && (
                <button
                  type="button"
                  onClick={() => cancel(upload)}
                  className={buttonStyles.secondary}
                >
                  Cancel<span className="sr-only"> {upload.file.name}</span>
                </button>
              )}
              {(upload.status === "failed" || upload.status === "cancelled") && (
                <button
                  type="button"
                  onClick={() => retry(upload)}
                  className={buttonStyles.secondary}
                >
                  Try again<span className="sr-only"> with {upload.file.name}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The library's version, where any kind of file may be added. */
export function LibraryUploader() {
  const [kind, setKind] = useState<AssetKind>("photo");
  const id = useId();
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <fieldset>
        <legend className="font-semibold">Kind of file</legend>
        {(Object.keys(mediaRules) as AssetKind[]).map((value) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name={id}
              value={value}
              checked={kind === value}
              onChange={() => setKind(value)}
              className="size-5 flex-none accent-navy"
            />
            {mediaRules[value].label}
          </label>
        ))}
      </fieldset>
      {/* Every kind keeps its own list, so switching does not stop an upload. */}
      {(Object.keys(mediaRules) as AssetKind[]).map((value) => (
        <div key={value} hidden={kind !== value} className="lg:col-start-2 lg:row-start-1">
          <Uploader kind={value} />
        </div>
      ))}
    </div>
  );
}
