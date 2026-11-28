"use client";

import { useEffect, useState } from "react";
import { resumeAPI, usersAPI } from "@/lib/api";
import { Label, Select } from "@/components/ui/Field";

export default function ResumeOwner({ resumeId }) {
  const [owner, setOwner] = useState("");
  const [people, setPeople] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([resumeAPI.getById(resumeId), usersAPI.list()])
      .then(([resume, users]) => {
        if (!active) return;
        setOwner(resume.data.data.owner ? String(resume.data.data.owner.id) : "");
        setPeople(users.data.data.filter((person) => person.isActive));
      })
      .catch(() => active && setError("Couldn't load members."));
    return () => {
      active = false;
    };
  }, [resumeId]);

  const change = async (userId) => {
    setSaving(true);
    setError("");
    try {
      await resumeAPI.setOwner(resumeId, userId || null);
      setOwner(userId);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't link this resume.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Label htmlFor={`owner-${resumeId}`} hint="They can edit it on their profile">
        Linked member
      </Label>
      <Select
        id={`owner-${resumeId}`}
        value={owner}
        onChange={(e) => change(e.target.value)}
        disabled={!people || saving}
        className="py-2 text-sm"
      >
        <option value="">{people ? "Not linked" : "Loading..."}</option>
        {(people || []).map((person) => (
          <option key={person.id} value={String(person.id)}>
            {person.firstName} {person.lastName} · {person.email}
          </option>
        ))}
      </Select>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
