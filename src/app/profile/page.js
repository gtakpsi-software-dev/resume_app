"use client";

import { useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import MemberSettings from "@/components/profile/MemberSettings";
import DirectoryCard from "@/components/profile/DirectoryCard";
import OneOnOneToggle from "@/components/profile/OneOnOneToggle";
import YourBig from "@/components/bigs/YourBig";
import LineageSection from "@/components/tree/LineageSection";
import ProfileForm from "@/components/profile/ProfileForm";
import PhotoPicker from "@/components/profile/PhotoPicker";
import ResumeDropzone from "@/components/profile/ResumeDropzone";
import ResumePreviewCard from "@/components/resume/ResumePreviewCard";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import Tag from "@/components/ui/Tag";
import { profileAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { pledgeClassLabel } from "@/lib/pledgeClass";

const ROLE_LABELS = { pledge: "Pledge", brother: "Brother", admin: "Admin" };

function TagList({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Tag key={item}>{item}</Tag>
        ))}
      </div>
    </div>
  );
}

function ProfilePage() {
  const { setPhotoUrl, hasFeature, user: me } = useAuth();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    profileAPI
      .get()
      .then(({ data }) => setProfile(data.data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load your profile. Try again."));
  }, []);

  const upload = async (file) => {
    setUploading(true);
    setNotice(null);
    try {
      const { data } = await profileAPI.uploadResume(file);
      const replaced = Boolean(profile.resume);
      setProfile(data.data);
      setNotice({ tone: "success", text: replaced ? "Your resume was replaced." : "Your resume is in the resume book." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Upload failed. Try again." });
    } finally {
      setUploading(false);
    }
  };

  const save = async (details) => {
    const { data } = await profileAPI.update(details);
    setProfile(data.data);
    return data.data.resume;
  };

  const setOpen = (openToOneOnOnes) =>
    setProfile((current) => ({ ...current, user: { ...current.user, openToOneOnOnes } }));

  const settingsCard = (
    <div className="space-y-5 rounded-[30px] bg-paper p-6">
      <h2 className="font-display uppercase tracking-[0.08em]">Membership</h2>
      {profile?.user && profile.user.openToOneOnOnes !== null && (
        <OneOnOneToggle open={profile.user.openToOneOnOnes} onChange={setOpen} />
      )}
      <MemberSettings user={profile?.user || {}} resume={profile?.resume} onSave={save} />
    </div>
  );

  const directoryCard = profile?.user?.fromDirectory && <DirectoryCard user={profile.user} onNotice={setNotice} />;

  const bigCard = hasFeature("familyTree") && profile?.user && profile.user.role !== "pledge" && (
    <YourBig>
      <LineageSection kind="user" id={me?.id ? String(me.id) : null} />
    </YourBig>
  );

  const changePhoto = (photoUrl) => {
    setProfile((current) => ({ ...current, user: { ...current.user, photoUrl } }));
    setPhotoUrl(photoUrl);
  };

  const remove = async () => {
    try {
      await profileAPI.deleteResume();
      setProfile((current) => ({ ...current, resume: null }));
      setNotice({ tone: "success", text: "Your resume was removed from the resume book." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't remove it. Try again." });
    }
  };

  if (error) {
    return (
      <div className="mx-auto w-full max-w-2xl flex-1 px-5 py-16 sm:px-8">
        <Notice tone="error">{error}</Notice>
      </div>
    );
  }
  if (!profile) return <Spinner className="flex-1 items-center" />;

  const { user, resume } = profile;

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 pb-6 pt-6 sm:px-8 sm:pb-10 sm:pt-12">
          <div className="min-w-0">
            <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">
              {[ROLE_LABELS[user.role] || "Member", user.pledgeClass && `PC ${pledgeClassLabel(user.pledgeClass)}`, user.standing]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <h1 className="mt-2 font-display text-2xl uppercase tracking-[0.12em] sm:text-3xl">
              {user.firstName} {user.lastName}
            </h1>
            <p className="mt-2 break-all text-sm text-paper/85">{user.email}</p>
          </div>
          <PhotoPicker name={`${user.firstName} ${user.lastName}`} photoUrl={user.photoUrl} onChange={changePhoto} onNotice={setNotice} />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">
        {notice && <Notice tone={notice.tone} className="mb-6">{notice.text}</Notice>}

        {resume ? (
          <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
            <div className="space-y-6">
              {settingsCard}
              {bigCard}
              {directoryCard}
              <div className="rounded-[30px] bg-paper p-6">
                <h2 className="mb-5 font-display uppercase tracking-[0.08em]">Resume details</h2>
                <ProfileForm key={resume.file} resume={resume} onSave={save} />
              </div>
              {(resume.companies.length > 0 || resume.keywords.length > 0) && (
                <div className="space-y-5 rounded-[30px] bg-paper p-6">
                  <TagList title="Experience" items={resume.companies} />
                  <TagList title="Skills" items={resume.keywords} />
                </div>
              )}
            </div>
            <ResumePreviewCard
              resume={resume}
              fileName={`${resume.name}.pdf`}
              onReplace={upload}
              onRemove={remove}
              busy={uploading}
              removeLabel="Take your resume out of the resume book?"
              viewerProps={{ pagesClassName: "lg:h-[calc(100vh-19rem)] lg:overflow-y-auto" }}
              className="min-h-[60vh] self-start"
            />
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-6">
            {settingsCard}
            {bigCard}
            {directoryCard}
            <div className="rounded-[30px] bg-paper p-6 sm:p-10">
              <h2 className="font-display text-lg uppercase tracking-[0.08em]">Add your resume</h2>
              <p className="mb-6 mt-2 text-muted">
                Brothers and pledges can find it in the resume book. We pull your major, graduation year, experience, and skills from the PDF, and you can fix anything after.
              </p>
              <ResumeDropzone onFile={upload} busy={uploading} title="Upload your resume" />
            </div>
          </div>
        )}
      </section>

    </>
  );
}

export default function Profile() {
  return (
    <ProtectedRoute>
      <ProfilePage />
    </ProtectedRoute>
  );
}
