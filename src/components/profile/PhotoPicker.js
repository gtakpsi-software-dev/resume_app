"use client";

import { useRef, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import { profileAPI } from "@/lib/api";

const OUTPUT_SIZE = 512;
const QUALITY = 0.88;
const ACCEPT = "image/jpeg,image/png,image/webp";

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    image.src = url;
  });

const squareJpeg = async (file) => {
  const image = await loadImage(file);
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const size = Math.min(OUTPUT_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), "image/jpeg", QUALITY)
  );
};

export default function PhotoPicker({ name, photoUrl, onChange, onNotice }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const run = async (task, success, fallback) => {
    setBusy(true);
    onNotice(null);
    try {
      const { data } = await task();
      onChange(data.data.photoUrl);
      onNotice({ tone: "success", text: success });
    } catch (err) {
      onNotice({ tone: "error", text: err.response?.data?.message || fallback });
    } finally {
      setBusy(false);
    }
  };

  const choose = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    let blob;
    try {
      blob = await squareJpeg(file);
    } catch {
      onNotice({ tone: "error", text: "Couldn't read that image. Try a JPEG or PNG." });
      return;
    }
    run(() => profileAPI.uploadPhoto(blob), "Your photo was updated.", "Couldn't save your photo. Try again.");
  };

  const remove = () => run(profileAPI.removePhoto, "Your photo was removed.", "Couldn't remove your photo. Try again.");

  const action = "flex min-h-11 items-center font-display text-xs uppercase tracking-[0.18em] text-paper/85 hover:text-paper disabled:opacity-50 sm:min-h-0";

  return (
    <div className="flex items-center gap-5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={photoUrl ? "Change photo" : "Add photo"}
        className="flex rounded-full ring-2 ring-gold/50 transition hover:ring-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright disabled:opacity-60"
      >
        <Avatar name={name} photoUrl={photoUrl} size="xl" tone="gold" />
      </button>
      <div className="flex flex-col items-start gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className={action}>
          {busy ? "Saving..." : photoUrl ? "Change photo" : "Add photo"}
        </button>
        {photoUrl && !busy && (
          <button type="button" onClick={remove} className={action}>
            Remove photo
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={ACCEPT} onChange={choose} className="hidden" />
    </div>
  );
}
