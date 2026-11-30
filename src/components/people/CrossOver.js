"use client";

import { useEffect, useMemo, useState } from "react";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import PickList, { togglePick } from "./PickList";

const NO_PC = "No pledge class";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const groupByPc = (people, target) => {
  const groups = new Map();
  people.forEach((p) => {
    const key = p.pledgeClass || NO_PC;
    groups.set(key, [...(groups.get(key) || []), { ...p, meta: [p.email] }]);
  });
  const rank = (key) => (key === target ? 0 : key === NO_PC ? 2 : 1);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || b.localeCompare(a))
    .map(([key, list]) => ({ key, label: key === NO_PC ? key : `PC ${key}`, people: list }));
};

export default function CrossOver({ onDone, onCancel }) {
  const [plan, setPlan] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pick = togglePick(setSelected);

  useEffect(() => {
    usersAPI
      .crossoverPreview()
      .then(({ data }) => {
        setPlan(data.data);
        setSelected(new Set(data.data.people.filter((p) => p.selected).map((p) => String(p.id))));
      })
      .catch((err) => setError(err.response?.data?.message || "Couldn't load pledges. Try again."));
  }, []);

  const groups = useMemo(() => (plan ? groupByPc(plan.people, plan.pledgeClass) : []), [plan]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { data } = await usersAPI.crossOver([...selected]);
      onDone(`${plural(data.data.crossed, "pledge")} crossed over. Their resumes are on the Brothers page now.`);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't cross them over. Try again.");
      setSaving(false);
    }
  };

  if (!plan) return <div className="p-6">{error ? <Notice tone="error">{error}</Notice> : <Spinner />}</div>;

  return (
    <div className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      {plan.people.length ? (
        <>
          <p className="text-sm text-ink-soft">
            Everyone you check becomes a brother. Their accounts, resumes, and photos stay; their resumes move from Pledges to Brothers.
            {plan.pledgeClass && ` PC ${plan.pledgeClass} is checked to start.`}
          </p>
          <PickList groups={groups} selected={selected} onToggle={pick.one} onToggleGroup={pick.group} disabled={saving} />
        </>
      ) : (
        <p className="text-sm text-ink-soft">There are no active pledges right now.</p>
      )}
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button size="sm" onClick={save} disabled={saving || !selected.size}>
          {saving ? "Crossing over..." : `Cross over ${plural(selected.size, "pledge")}`}
        </Button>
      </div>
    </div>
  );
}
