"use client";

import { useRef, useState } from "react";
import { saveSettings } from "@/app/admin/(signed-in)/settings/actions";
import { settingKeys, settingTexts, type SettingKey } from "@/lib/settings";
import { dayText, sriLankanDay } from "@/lib/time";
import type { SavedSettings } from "@/server/admin/settings";
import { buttonStyles } from "../ui/button";
import { SelectField } from "../ui/form";
import { useTask } from "./media/use-task";
import { useUnsavedWarning } from "./use-unsaved-warning";

type Edit = { value: string; confirmed: boolean };

/** Remount it when the revision changes. */
function SettingsForm({
  saved,
  onSaved,
}: {
  saved: SavedSettings;
  onSaved: () => void;
}) {
  const { pending, error, run } = useTask();
  const [edits, setEdits] = useState<Partial<Record<SettingKey, Edit>>>({});
  const start = (key: SettingKey): Edit => ({
    value: saved.values[key],
    confirmed: saved.confirmedAt[key] !== null,
  });
  const current = (key: SettingKey) => edits[key] ?? start(key);
  const dirty = settingKeys.some((key) => {
    const { value, confirmed } = start(key);
    return current(key).value !== value || current(key).confirmed !== confirmed;
  });
  useUnsavedWarning(dirty);
  const collect = <T,>(read: (edit: Edit) => T) =>
    Object.fromEntries(settingKeys.map((key) => [key, read(current(key))]));

  return (
    <form
      noValidate
      aria-label="Settings"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const input = {
          values: collect(({ value }) => value),
          confirmed: collect(({ confirmed }) => confirmed),
        };
        run(() => saveSettings(saved.revision, input), onSaved);
      }}
      className="mt-4 flex max-w-2xl flex-col gap-8"
    >
      {settingKeys.map((key) => {
        const { label, hint, choices } = settingTexts[key];
        const { value, confirmed } = current(key);
        const confirmedAt = value === saved.values[key] ? saved.confirmedAt[key] : null;
        return (
          <div key={key} className="flex flex-col gap-2 border-b border-line pb-6">
            <SelectField
              label={label}
              hint={hint}
              name={key}
              value={value}
              options={Object.entries(choices).map(([option, text]) => ({
                value: option,
                label: text as string,
              }))}
              // A confirmation was given for the other choice, not for this one.
              onChange={(event) =>
                setEdits({ ...edits, [key]: { value: event.target.value, confirmed: false } })
              }
            />
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name={`${key}Confirmed`}
                checked={confirmed}
                onChange={(event) =>
                  setEdits({ ...edits, [key]: { value, confirmed: event.target.checked } })
                }
                className="size-5 flex-none accent-navy"
              />
              <span>
                Confirmed by the owner
                <span className="text-slate">
                  {confirmed && confirmedAt
                    ? ` on ${dayText(sriLankanDay(new Date(confirmedAt)))}`
                    : confirmed
                      ? ""
                      : " (not yet, this is a provisional choice)"}
                </span>
              </span>
            </label>
          </div>
        );
      })}
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !dirty}
        className={`${buttonStyles.primary} self-start`}
      >
        Save settings
      </button>
    </form>
  );
}

/** Keeps the message while the form starts again from the saved version. */
export function SettingsEditor({ saved }: { saved: SavedSettings }) {
  const status = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState("");
  return (
    <>
      <p ref={status} role="status" tabIndex={-1} className="mt-6 min-h-6 font-semibold">
        {message}
      </p>
      <SettingsForm
        key={saved.revision}
        saved={saved}
        onSaved={() => {
          setMessage("Settings saved. They are in use now.");
          status.current?.focus();
        }}
      />
    </>
  );
}
