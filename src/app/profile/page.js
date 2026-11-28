"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import ProtectedRoute from "@/components/ProtectedRoute";
import ProfileForm from "@/components/profile/ProfileForm";
import ResumeDropzone from "@/components/profile/ResumeDropzone";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import Tag from "@/components/ui/Tag";
import { profileAPI } from "@/lib/api";

const PdfViewer = dynamic(() => import("@/components/resume/PdfViewer"), { ssr: false, loading: () => <Spinner /> });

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
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);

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

  const remove = async () => {
    setRemoving(true);
    try {
      await profileAPI.deleteResume();
      setProfile((current) => ({ ...current, resume: null }));
      setNotice({ tone: "success", text: "Your resume was removed from the resume book." });
      setConfirming(false);
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't remove it. Try again." });
      setConfirming(false);
    } finally {
      setRemoving(false);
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
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-paper/60">{ROLE_LABELS[user.role] || "Member"}</p>
          <h1 className="mt-2 font-display text-2xl uppercase tracking-[0.12em] sm:text-3xl">
            {user.firstName} {user.lastName}
          </h1>
          <p className="mt-2 text-sm text-paper/70">{user.email}</p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        {notice && <Notice tone={notice.tone} className="mb-6">{notice.text}</Notice>}

        {resume ? (
          <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
            <div className="space-y-6">
              <div className="rounded-[30px] bg-paper p-6">
                <h2 className="mb-5 font-display uppercase tracking-[0.08em]">Resume details</h2>
                <ProfileForm key={resume.file} resume={resume} onSave={save} />
              </div>
              <div className="space-y-5 rounded-[30px] bg-paper p-6">
                <ResumeDropzone onFile={upload} busy={uploading} title="Replace PDF" compact />
                <TagList title="Experience" items={resume.companies} />
                <TagList title="Skills" items={resume.keywords} />
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>
                  Remove my resume
                </Button>
              </div>
            </div>
            <div className="min-h-[60vh] rounded-[30px] bg-paper p-4 lg:h-[calc(100vh-10rem)]">
              <PdfViewer key={resume.file} pdfUrl={`/resumes/${resume.id}/file`} fileName={`${resume.name}.pdf`} />
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl rounded-[30px] bg-paper p-6 sm:p-10">
            <h2 className="font-display text-lg uppercase tracking-[0.08em]">Add your resume</h2>
            <p className="mb-6 mt-2 text-muted">
              Brothers and pledges can find it in the resume book. We pull your major, graduation year, experience, and skills from the PDF, and you can fix anything after.
            </p>
            <ResumeDropzone onFile={upload} busy={uploading} title="Upload your resume" />
          </div>
        )}
      </section>

      <Modal open={confirming} onClose={() => !removing && setConfirming(false)} title="Remove resume">
        <div className="space-y-5 p-6">
          <p className="text-ink-soft">Take your resume out of the resume book? You can upload a new one any time.</p>
          <div className="flex justify-end gap-3">
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={removing}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={remove} disabled={removing}>
              {removing ? "Removing..." : "Remove"}
            </Button>
          </div>
        </div>
      </Modal>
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
