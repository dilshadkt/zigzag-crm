import React, { useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { FiExternalLink, FiPlus, FiUpload } from "react-icons/fi";
import { Card, btnGhost, btnPrimary, btnSmall, inputCls, selectCls } from "../../accounts/components/ui";
import { openHrFile } from "../api/hrApi";
import { errorMessage, dayKey, fmtDay } from "../utils";
import { GROUP_LABELS, OWNER_LABELS } from "./shared";

const Item = ({ item, data, write, staff }) => {
  const [open, setOpen] = useState(false);
  const fileRef = useRef(null);
  const path = `/checklist/${item._id}`;
  const change = (body) => write.mutate({ path, body });
  const done = item.status !== "pending";
  const manage = data.access.manage;

  return (
    <li className="rounded-xl border border-slate-100 px-3 py-2">
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          className="mt-1"
          checked={item.status === "done"}
          disabled={!item.canUpdate || item.status === "not_applicable"}
          onChange={(e) => change({ status: e.target.checked ? "done" : "pending" })}
        />
        <button type="button" className="flex-1 min-w-0 text-left" onClick={() => setOpen(!open)}>
          <p className={`text-sm ${done ? "text-slate-400 line-through" : "text-slate-700"}`}>{item.label}</p>
          <p className="text-[11px] text-slate-400">
            {data.people[item.owner] || OWNER_LABELS[item.ownerRole]}
            {item.dueDate ? ` · due ${fmtDay(item.dueDate)}` : ""}
            {item.status === "done" && item.at ? ` · done ${fmtDay(item.at)}${data.people[item.by] ? ` by ${data.people[item.by]}` : ""}` : ""}
            {item.status === "not_applicable" ? " · not applicable" : ""}
            {item.evidence ? ` · ${item.evidence}` : ""}
          </p>
        </button>
        {item.fileName && (
          <button
            type="button"
            className={btnSmall}
            title={item.fileName}
            onClick={() =>
              openHrFile(`/lifecycle/${data.employee._id}${path}/file`, { fileName: item.fileName }).catch((e) => toast.error(errorMessage(e)))
            }
          >
            <FiExternalLink /> Proof
          </button>
        )}
      </div>
      {open && item.canUpdate && (
        <div className="mt-2 pl-6 grid gap-2 md:grid-cols-2">
          <input
            className={inputCls}
            placeholder="Evidence / note"
            defaultValue={item.evidence}
            onBlur={(e) => e.target.value !== item.evidence && change({ evidence: e.target.value })}
          />
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const form = new FormData();
                form.append("file", file);
                write.mutate({ path: `${path}/file`, method: "post", body: form });
              }}
            />
            <button type="button" className={btnSmall} onClick={() => fileRef.current?.click()}>
              <FiUpload /> {item.fileName ? "Replace proof" : "Add proof"}
            </button>
          </div>
          {manage && (
            <>
              <input
                type="date"
                className={inputCls}
                defaultValue={item.dueDate ? dayKey(item.dueDate) : ""}
                onBlur={(e) => e.target.value !== (item.dueDate ? dayKey(item.dueDate) : "") && change({ dueDate: e.target.value })}
                aria-label="Due date"
              />
              <select className={selectCls} value={item.owner || ""} onChange={(e) => change({ owner: e.target.value })} aria-label="Owner">
                <option value="">No named owner</option>
                {staff.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                className={inputCls}
                placeholder="Private HR note"
                defaultValue={item.hrNote}
                onBlur={(e) => e.target.value !== (item.hrNote || "") && change({ hrNote: e.target.value })}
              />
              <button type="button" className={btnSmall} onClick={() => change({ status: item.status === "not_applicable" ? "pending" : "not_applicable" })}>
                {item.status === "not_applicable" ? "Mark applicable" : "Not applicable"}
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
};

const Checklist = ({ data, write, staff }) => {
  const [label, setLabel] = useState("");
  const { access, checklist } = data;
  if (!checklist.length && !access.manage && !access.self) return null;

  return (
    <Card
      title="Onboarding checklist"
      subtitle={checklist.length ? `${checklist.filter((i) => i.status !== "pending").length} of ${checklist.length} done` : undefined}
      actions={
        access.manage &&
        !data.checklistStarted &&
        !data.employee.isArchived && (
          <button className={btnPrimary} onClick={() => write.mutate({ path: "/onboarding", method: "post" })}>
            Start checklist
          </button>
        )
      }
    >
      {!checklist.length && <p className="text-xs text-slate-400">No onboarding has been recorded.</p>}
      {Object.entries(GROUP_LABELS).map(([group, title]) => {
        const items = checklist.filter((i) => i.group === group);
        if (!items.length) return null;
        return (
          <div key={group} className="mb-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">{title}</p>
            <ul className="space-y-1.5">
              {items.map((i) => (
                <Item key={i._id} item={i} data={data} write={write} staff={staff} />
              ))}
            </ul>
          </div>
        );
      })}
      {access.manage && data.checklistStarted && (
        <div className="flex gap-2 mt-2">
          <input className={inputCls} placeholder="Add an item for the first week" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button
            className={btnGhost}
            disabled={!label.trim()}
            aria-label="Add item"
            onClick={() => write.mutate({ path: "/checklist", method: "post", body: { label } }, { onSuccess: () => setLabel("") })}
          >
            <FiPlus />
          </button>
        </div>
      )}
    </Card>
  );
};

export default Checklist;
