"use client";

import { useEffect, useState } from "react";
import { featuresAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import AdminWrapper from "@/components/ui/AdminWrapper";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const AUDIENCES = [
  { value: "off", label: "Off" },
  { value: "admins", label: "Admins only" },
  { value: "everyone", label: "Everyone" },
];

const changedLine = (feature) => {
  if (!feature.updatedAt) return `Default: ${AUDIENCES.find((a) => a.value === feature.defaultAudience)?.label}`;
  const when = new Date(feature.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `Changed ${when}${feature.updatedBy ? ` by ${feature.updatedBy}` : ""}`;
};

function FeatureRow({ feature, busy, onSet }) {
  return (
    <li className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="min-w-0">
        <p className="font-display text-sm uppercase tracking-[0.14em] text-ink">{feature.label}</p>
        <p className="mt-1 text-sm text-ink-soft">{feature.description}</p>
        <p className="mt-1 text-xs text-muted">{changedLine(feature)}</p>
      </div>
      <div role="radiogroup" aria-label={feature.label} className="flex shrink-0 gap-1.5">
        {AUDIENCES.map((a) => {
          const on = feature.audience === a.value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy || on}
              onClick={() => onSet(feature.key, a.value)}
              className={`min-h-11 rounded-full border px-4 text-xs transition-colors sm:min-h-9 ${
                on ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-ink disabled:opacity-50"
              }`}
            >
              {a.label}
            </button>
          );
        })}
      </div>
    </li>
  );
}

function FeaturesPage() {
  const { isOwner, refreshFeatures } = useAuth();
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOwner) return;
    featuresAPI
      .get()
      .then(({ data }) => setSettings(data.data.settings || []))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load features."));
  }, [isOwner]);

  const set = async (key, audience) => {
    setBusy(true);
    setError("");
    try {
      const { data } = await featuresAPI.set(key, audience);
      setSettings(data.data.settings);
      refreshFeatures();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save that change.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Owner</p>
          <h1 className="mt-2 font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">Features</h1>
          <p className="mt-3 max-w-2xl text-sm text-paper/85">
            Turn parts of the site off, or limit them to admins, without a redeploy. Changes reach everyone within about 30 seconds.
          </p>
        </div>
      </section>
      <section className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-8 sm:px-8">
        {!isOwner ? (
          <Notice tone="error">Only owners can change features.</Notice>
        ) : (
          <>
            {error && <Notice tone="error">{error}</Notice>}
            {!settings ? (
              <Spinner />
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
                {settings.map((feature) => (
                  <FeatureRow key={feature.key} feature={feature} busy={busy} onSet={set} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  );
}

export default function Features() {
  return (
    <AdminWrapper>
      <FeaturesPage />
    </AdminWrapper>
  );
}
