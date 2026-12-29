import React from "react";
import { SegmentedTabs } from "../../accounts/components/ui";
import Decisions from "./Decisions";
import Forms from "./Forms";
import ReadReport from "./ReadReport";
import Reports from "./Reports";
import Risks from "./Risks";
import WriteReport from "./WriteReport";

/** Weekly and monthly reports, decisions and risks. What is open is kept in the address, so messages can link to it. */
const Management = ({ params, go, all, reviews }) => {
  const tabs = [
    { value: "reports", label: "Reports" },
    reviews && { value: "decisions", label: "Decisions" },
    all && { value: "risks", label: "Risks and backup" },
    all && { value: "forms", label: "Set up" },
  ].filter(Boolean);
  const tab = tabs.find((t) => t.value === params.get("tab"))?.value || "reports";
  const [template, from, subject] = ["template", "from", "subject"].map((k) => params.get(k));
  const write = (r) => go({ template: r.template, from: r.from, subject: r.subject, report: "" });
  return (
    <div className="space-y-4">
      {tabs.length > 1 && <SegmentedTabs tabs={tabs} value={tab} onChange={(v) => go({ tab: v })} />}
      {tab === "reports" && <Reports onWrite={write} onOpen={(id) => go({ report: id })} />}
      {tab === "decisions" && <Decisions />}
      {tab === "risks" && <Risks />}
      {tab === "forms" && <Forms />}
      <WriteReport target={template && from && subject ? { template, from, subject } : null} onClose={() => go({ template: "", from: "", subject: "" })} />
      <ReadReport id={params.get("report")} onClose={() => go({ report: "" })} onCorrect={write} />
    </div>
  );
};

export default Management;
