"use client";

import { useState } from "react";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { currentPledgeClass } from "@/lib/pledgeClass";
import PledgeClassSelect from "./PledgeClassSelect";

const blank = () => ({ firstName: "", lastName: "", email: "", role: "pledge", pledgeClass: currentPledgeClass() });

export default function AddPerson({ onDone, onCancel }) {
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const changeRole = (e) => {
    const role = e.target.value;
    setForm((prev) => ({ ...prev, role, pledgeClass: role === "pledge" && !prev.pledgeClass ? currentPledgeClass() : prev.pledgeClass }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await usersAPI.add(form);
      onDone(`Added ${form.firstName} ${form.lastName}. They can sign up with ${form.email}.`);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't add them. Try again.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" required value={form.firstName} onChange={update("firstName")} />
        </div>
        <div>
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" required value={form.lastName} onChange={update("lastName")} />
        </div>
      </div>
      <div>
        <Label htmlFor="personEmail">Email</Label>
        <Input id="personEmail" type="email" required value={form.email} onChange={update("email")} placeholder="name@gatech.edu" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="personRole">Role</Label>
          <Select id="personRole" value={form.role} onChange={changeRole}>
            <option value="pledge">Pledge</option>
            <option value="brother">Brother</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="personPc">Pledge class</Label>
          <PledgeClassSelect
            id="personPc"
            value={form.pledgeClass}
            placeholder="Not set"
            onChange={(pledgeClass) => setForm((prev) => ({ ...prev, pledgeClass }))}
          />
        </div>
      </div>
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Adding..." : "Add"}</Button>
      </div>
    </form>
  );
}
