'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Upload,
  X,
  Loader2,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { SUPPORTED_COUNTRY_CODES } from 'gym-portal-db/phone';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_MEMBER_PHOTO_BYTES,
  MAX_RAW_UPLOAD_INPUT_BYTES,
} from 'gym-portal-db/validation';
import { getTodayDateString } from 'gym-portal-db/dates';
import { compressImageToMaxBytes } from 'gym-portal-db/image-compress';
import { parseJsonSafe } from '@/lib/fetch-json';
import MembershipDatesSelector from './MembershipDatesSelector';

export default function AddMemberModal({
  open,
  onClose,
  activePlans,
  businessTimezone = 'Asia/Kolkata',
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [planId, setPlanId] = useState(activePlans[0]?.id || '');
  const [startDate, setStartDate] = useState(() => getTodayDateString(businessTimezone));
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);

  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const previewUrlRef = useRef('');
  const [photoInfo, setPhotoInfo] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedPlan = activePlans.find((p) => p.id === planId) || null;

  function revokePreviewUrl() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    }
  }

  useEffect(() => {
    if (open) {
      setFullName('');
      setEmail('');
      setCountryCode('+91');
      setMobileNumber('');
      setPlanId(activePlans[0]?.id || '');
      setStartDate(getTodayDateString(businessTimezone));
      setPaymentMethod('cash');
      setPaymentConfirmed(false);
      setError('');
      setCameraError('');
      setCameraOpen(false);
      setSubmitting(false);
      revokePreviewUrl();
      setPhotoFile(null);
      setPreviewUrl('');
      setPhotoInfo('');
    }
    return () => {
      stopCameraStream();
      revokePreviewUrl();
    };
  }, [open, activePlans, businessTimezone]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !submitting) closeAll();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting]);

  function stopCameraStream() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }

  function closeAll() {
    stopCameraStream();
    setCameraOpen(false);
    revokePreviewUrl();
    setPhotoFile(null);
    setPreviewUrl('');
    setPhotoInfo('');
    onClose();
  }

  async function processPhotoFile(file) {
    setError('');
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      setError('Only JPEG, PNG, and WebP photographs are supported.');
      return;
    }
    if (file.size > MAX_RAW_UPLOAD_INPUT_BYTES) {
      setError('Input photograph must be under 25 MB before compression.');
      return;
    }

    setCompressing(true);
    try {
      const result = await compressImageToMaxBytes(file, MAX_MEMBER_PHOTO_BYTES);
      revokePreviewUrl();
      const nextUrl = URL.createObjectURL(result.file);
      previewUrlRef.current = nextUrl;
      setPhotoFile(result.file);
      setPreviewUrl(nextUrl);
      const compressedKb = Math.max(1, Math.round(result.compressedSize / 1024));
      const originalKb = Math.max(1, Math.round(result.originalSize / 1024));
      setPhotoInfo(
        result.wasCompressed
          ? `${compressedKb} KB (compressed from ${originalKb} KB)`
          : `${compressedKb} KB`
      );
    } catch (err) {
      setError(err.message || 'Could not compress photograph under 500 KB.');
    } finally {
      setCompressing(false);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    processPhotoFile(file);
    e.target.value = '';
  }

  function removePhoto() {
    revokePreviewUrl();
    setPhotoFile(null);
    setPreviewUrl('');
    setPhotoInfo('');
  }

  async function openCamera() {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera is unavailable in this browser. Upload from device instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError('Camera access denied or unavailable. You can upload a file instead.');
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          setError('Could not capture photograph.');
          return;
        }
        const captured = new File([blob], 'member-capture.jpg', { type: 'image/jpeg' });
        stopCameraStream();
        setCameraOpen(false);
        await processPhotoFile(captured);
      },
      'image/jpeg',
      0.9
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || compressing) return;
    setError('');
    setSubmitting(true);

    try {
      let profileImageKey = null;

      if (photoFile) {
        const presignRes = await fetch('/api/uploads/member-presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType: photoFile.type,
            fileSize: photoFile.size,
          }),
        });
        const presignData = await parseJsonSafe(presignRes);
        if (!presignRes.ok) {
          throw new Error(presignData.error || 'Could not initialize photo upload.');
        }

        const putRes = await fetch(presignData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': photoFile.type },
          body: photoFile,
        });
        if (!putRes.ok) {
          throw new Error('Failed to upload member photograph.');
        }

        profileImageKey = presignData.key;
      }

      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          countryCode,
          mobileNumber,
          profileImageKey,
          planId,
          paymentMethod,
          startDate,
          paymentConfirmed,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not create active member.');
      }

      closeAll();
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) closeAll();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-borderdark bg-charcoal p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-borderdark pb-4">
          <div className="flex items-center gap-2.5">
            <UserPlus className="h-5 w-5 text-accent" />
            <div>
              <h2 className="text-lg font-bold text-white">Add New Active Member</h2>
              <p className="text-xs text-zinc-400">
                Creates an immediately active membership record after in-person payment verification.
              </p>
            </div>
          </div>
          <button type="button" onClick={closeAll} className="p-1 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="mt-4 border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Full Name *
              </label>
              <input
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Email Address *
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Mobile Number *
            </label>
            <div className="grid gap-3 sm:grid-cols-[190px_1fr]">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              >
                {SUPPORTED_COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                required
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="9876543210"
                className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="border border-borderdark bg-obsidian p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Member Photograph (Optional, auto-compressed ≤ 500 KB)
              </span>
              {!previewUrl && !cameraOpen ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={openCamera}
                    className="inline-flex items-center gap-1.5 border border-borderdark bg-charcoal px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 border border-borderdark bg-charcoal px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                  </button>
                </div>
              ) : null}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />

            {cameraError ? <p className="mt-2 text-xs text-amber-300">{cameraError}</p> : null}

            {compressing ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-zinc-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                Compressing photograph under 500 KB...
              </p>
            ) : null}

            {cameraOpen ? (
              <div className="mt-3 space-y-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="mx-auto max-h-56 w-full max-w-xs border border-borderdark bg-black object-cover"
                />
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="bg-accent px-4 py-1.5 text-xs font-semibold uppercase text-white"
                  >
                    Capture
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCameraStream();
                      setCameraOpen(false);
                    }}
                    className="border border-borderdark bg-charcoal px-3 py-1.5 text-xs text-zinc-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {previewUrl ? (
              <div className="mt-3 flex items-center gap-4">
                <img
                  src={previewUrl}
                  alt="Member preview"
                  className="h-20 w-20 border border-borderdark object-cover"
                />
                <div className="space-y-2 text-xs">
                  <p className="text-zinc-300">{photoInfo}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 border border-borderdark bg-charcoal px-2.5 py-1 text-zinc-200"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-rose-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Membership Plan *
            </label>
            <select
              required
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
            >
              {activePlans.length === 0 ? (
                <option value="">No active plans available</option>
              ) : (
                activePlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — ₹{Number(plan.price).toLocaleString('en-IN')} ({plan.durationValue}{' '}
                    {plan.durationUnit})
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedPlan ? (
            <div className="grid grid-cols-2 gap-3 border border-borderdark bg-obsidian p-3 text-xs">
              <div>
                <span className="text-zinc-400">Authoritative Fee</span>
                <p className="mt-0.5 text-base font-bold text-white">
                  ₹{Number(selectedPlan.price).toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <span className="text-zinc-400">Duration</span>
                <p className="mt-0.5 text-base font-bold text-white">
                  {selectedPlan.durationValue} {selectedPlan.durationUnit}
                </p>
              </div>
            </div>
          ) : null}

          <MembershipDatesSelector
            startDate={startDate}
            onStartDateChange={setStartDate}
            selectedPlan={selectedPlan}
          />

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              In-Person Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="other">Other</option>
            </select>
          </div>

          <label className="flex items-start gap-2.5 border border-borderdark bg-obsidian p-3 text-xs text-zinc-200">
            <input
              type="checkbox"
              checked={paymentConfirmed}
              onChange={(e) => setPaymentConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-rose-600"
            />
            <span>
              I confirm the member has been verified in person and full payment has been received.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeAll}
              disabled={submitting}
              className="border border-borderdark bg-obsidian px-4 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || compressing || !planId || !paymentConfirmed}
              className="inline-flex items-center gap-2 bg-emerald-600 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
              {submitting ? 'Creating Member...' : 'Create Active Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
