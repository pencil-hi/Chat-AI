import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Link2, Mail, Trash2, Unlink, X } from 'lucide-react';
import {
  getUserInitials,
  validateDisplayName,
  validateEmail,
  validateProfilePhotoUrl,
  type LinkedProviderStatus,
} from '../shared/formatters';
import {
  AVATAR_PRESETS,
  renderPresetAvatarDataUrl,
  resizeAvatarImageFile,
} from '../utils/avatarImage';
import { UserAvatar } from './UserAvatar';

export type LinkableOAuthProvider = 'google' | 'apple';
export type AuthProviderId = 'google.com' | 'apple.com' | 'password';

interface ProfileSettingsModalProps {
  open: boolean;
  email: string;
  displayName: string;
  photoUrl: string;
  linkedProviders: LinkedProviderStatus;
  onClose: () => void;
  onSaveProfile: (next: { displayName: string; photoUrl: string }) => Promise<void>;
  onLinkOAuth: (provider: LinkableOAuthProvider) => Promise<void>;
  onLinkEmailPassword: (email: string, password: string) => Promise<void>;
  onUnlinkProvider: (providerId: AuthProviderId) => Promise<void>;
}

export function ProfileSettingsModal({
  open,
  email,
  displayName,
  photoUrl,
  linkedProviders,
  onClose,
  onSaveProfile,
  onLinkOAuth,
  onLinkEmailPassword,
  onUnlinkProvider,
}: ProfileSettingsModalProps) {
  const [nameDraft, setNameDraft] = useState(displayName);
  const [photoDraft, setPhotoDraft] = useState(photoUrl);
  const [photoUrlInput, setPhotoUrlInput] = useState(
    photoUrl.startsWith('https://') ? photoUrl : ''
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [busyAuthAction, setBusyAuthAction] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [showEmailLinkForm, setShowEmailLinkForm] = useState(false);
  const [linkEmail, setLinkEmail] = useState(email);
  const [linkPassword, setLinkPassword] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setNameDraft(displayName);
    setPhotoDraft(photoUrl);
    setPhotoUrlInput(photoUrl.startsWith('https://') ? photoUrl : '');
    setProfileError(null);
    setProfileNotice(null);
    setAuthError(null);
    setAuthNotice(null);
    setShowEmailLinkForm(false);
    setLinkEmail(email);
    setLinkPassword('');
  }, [open, displayName, photoUrl, email]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const linkedCount =
    Number(linkedProviders.google) +
    Number(linkedProviders.apple) +
    Number(linkedProviders.password);
  const initials = getUserInitials(nameDraft || displayName, email);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError(null);
    setProfileNotice(null);
    try {
      const compactDataUrl = await resizeAvatarImageFile(file);
      setPhotoDraft(compactDataUrl);
      setPhotoUrlInput('');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handlePhotoUrlApply = (rawVal: string) => {
    setPhotoUrlInput(rawVal);
    setProfileError(null);
    setProfileNotice(null);
    const trimmed = rawVal.trim();
    if (!trimmed) {
      if (photoDraft.startsWith('https://')) {
        setPhotoDraft('');
      }
      return;
    }
    const check = validateProfilePhotoUrl(trimmed);
    if (check.valid) {
      setPhotoDraft(check.normalized);
    }
  };

  const handlePresetPick = (index: number) => {
    const preset = AVATAR_PRESETS[index];
    if (!preset) return;
    setProfileError(null);
    setProfileNotice(null);
    try {
      const generated = renderPresetAvatarDataUrl(preset, initials);
      setPhotoDraft(generated);
      setPhotoUrlInput('');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not apply preset picture.');
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const nameCheck = validateDisplayName(nameDraft);
    if (!nameCheck.valid) {
      setProfileError(nameCheck.error || 'Please enter a valid name.');
      return;
    }

    const effectivePhoto = photoUrlInput.trim() ? photoUrlInput.trim() : photoDraft;
    const photoCheck = validateProfilePhotoUrl(effectivePhoto);
    if (!photoCheck.valid) {
      setProfileError(photoCheck.error || 'Please choose a valid profile picture.');
      return;
    }

    setIsSavingProfile(true);
    try {
      await onSaveProfile({
        displayName: nameCheck.normalized,
        photoUrl: photoCheck.normalized,
      });
      setNameDraft(nameCheck.normalized);
      setPhotoDraft(photoCheck.normalized);
      setProfileNotice('Profile updated.');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Could not save profile settings right now.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleOAuthLink = async (provider: LinkableOAuthProvider) => {
    setBusyAuthAction(provider);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await onLinkOAuth(provider);
      setAuthNotice(
        `${provider === 'google' ? 'Google' : 'Apple'} is now linked to your account.`
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not link sign-in method.');
    } finally {
      setBusyAuthAction(null);
    }
  };

  const handleEmailLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    const emailCheck = validateEmail(linkEmail);
    if (!emailCheck.valid) {
      setAuthError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }
    if (linkPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setBusyAuthAction('password');
    try {
      await onLinkEmailPassword(emailCheck.normalized, linkPassword);
      setShowEmailLinkForm(false);
      setLinkPassword('');
      setAuthNotice('Email and password sign-in is now linked to your account.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not link email sign-in.');
    } finally {
      setBusyAuthAction(null);
    }
  };

  const handleUnlink = async (providerId: AuthProviderId, label: string) => {
    if (linkedCount <= 1) {
      setAuthError('Keep at least one sign-in method linked so you can access your account.');
      return;
    }
    setBusyAuthAction(`unlink:${providerId}`);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await onUnlinkProvider(providerId);
      setAuthNotice(`${label} was unlinked from your account.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : `Could not unlink ${label}.`);
    } finally {
      setBusyAuthAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="fixed inset-0 bg-slate-900/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-settings-title"
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E2E5EC] rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E5EC] sticky top-0 bg-white z-10">
          <div>
            <h2 id="account-settings-title" className="text-base font-semibold text-slate-900">
              Account settings
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account settings"
            className="p-2 -mr-2 text-slate-500 hover:text-slate-900 hover:bg-[#F5F6F8] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-7">
          <form onSubmit={(e) => void handleSubmitProfile(e)} className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Profile</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize your profile picture and display name.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <UserAvatar
                photoUrl={photoDraft}
                displayName={nameDraft || displayName}
                email={email}
                size="lg"
              />
              <div className="space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                    aria-label="Upload profile picture file"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSavingProfile}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
                    <span>Upload picture</span>
                  </button>

                  {photoDraft && (
                    <button
                      type="button"
                      disabled={isSavingProfile}
                      onClick={() => {
                        setPhotoDraft('');
                        setPhotoUrlInput('');
                        setProfileError(null);
                        setProfileNotice(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 border border-[#E2E5EC] rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2" role="group" aria-label="Preset avatar colors">
                  <span className="text-xs text-slate-500">Presets:</span>
                  {AVATAR_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetPick(idx)}
                      aria-label={`Use ${preset.label} avatar`}
                      title={preset.label}
                      className="w-6 h-6 rounded-full border border-white ring-1 ring-slate-300 hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                      style={{
                        background: `linear-gradient(135deg, ${preset.bgStart}, ${preset.bgEnd})`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-photo-url-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Or paste an image URL (optional)
              </label>
              <input
                id="profile-photo-url-input"
                type="url"
                value={photoUrlInput}
                disabled={isSavingProfile}
                onChange={(e) => handlePhotoUrlApply(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="w-full px-3 py-2 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-display-name-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Display name
              </label>
              <input
                id="profile-display-name-input"
                type="text"
                maxLength={120}
                value={nameDraft}
                disabled={isSavingProfile}
                onChange={(e) => {
                  setNameDraft(e.target.value);
                  if (profileError) setProfileError(null);
                  if (profileNotice) setProfileNotice(null);
                }}
                placeholder="Your name"
                className="w-full px-3 py-2 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            {profileError && (
              <p
                role="alert"
                className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {profileError}
              </p>
            )}

            {profileNotice && (
              <p
                role="status"
                className="text-xs text-[#1E3A5F] bg-[#F0F4F8] border border-[#C7D5E5] rounded-lg px-3 py-2"
              >
                {profileNotice}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{isSavingProfile ? 'Saving...' : 'Save profile'}</span>
              </button>
            </div>
          </form>

          <div className="border-t border-[#E2E5EC] pt-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Linked sign-in methods</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Link multiple sign-in providers so you can sign into this same account with any of them later.
              </p>
            </div>

            <div className="divide-y divide-[#E2E5EC] border border-[#E2E5EC] rounded-lg">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">Google</p>
                  <p className="text-xs text-slate-500">
                    {linkedProviders.google ? 'Linked to your account' : 'Not linked'}
                  </p>
                </div>
                {linkedProviders.google ? (
                  <button
                    type="button"
                    disabled={busyAuthAction !== null || linkedCount <= 1}
                    onClick={() => void handleUnlink('google.com', 'Google')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{busyAuthAction === 'unlink:google.com' ? 'Unlinking...' : 'Unlink'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAuthAction !== null}
                    onClick={() => void handleOAuthLink('google')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{busyAuthAction === 'google' ? 'Linking...' : 'Link Google'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">Apple</p>
                  <p className="text-xs text-slate-500">
                    {linkedProviders.apple ? 'Linked to your account' : 'Not linked'}
                  </p>
                </div>
                {linkedProviders.apple ? (
                  <button
                    type="button"
                    disabled={busyAuthAction !== null || linkedCount <= 1}
                    onClick={() => void handleUnlink('apple.com', 'Apple')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{busyAuthAction === 'unlink:apple.com' ? 'Unlinking...' : 'Unlink'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAuthAction !== null}
                    onClick={() => void handleOAuthLink('apple')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{busyAuthAction === 'apple' ? 'Linking...' : 'Link Apple'}</span>
                  </button>
                )}
              </div>

              <div className="px-4 py-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">Email &amp; Password</p>
                    <p className="text-xs text-slate-500">
                      {linkedProviders.password ? 'Linked to your account' : 'Not linked'}
                    </p>
                  </div>
                  {linkedProviders.password ? (
                    <button
                      type="button"
                      disabled={busyAuthAction !== null || linkedCount <= 1}
                      onClick={() => void handleUnlink('password', 'Email & Password')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {busyAuthAction === 'unlink:password' ? 'Unlinking...' : 'Unlink'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyAuthAction !== null}
                      onClick={() => {
                        setShowEmailLinkForm((prev) => !prev);
                        setAuthError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
                      <span>{showEmailLinkForm ? 'Cancel' : 'Link Email'}</span>
                    </button>
                  )}
                </div>

                {!linkedProviders.password && showEmailLinkForm && (
                  <form
                    onSubmit={(e) => void handleEmailLinkSubmit(e)}
                    noValidate
                    className="pt-2 border-t border-[#E2E5EC] space-y-2.5"
                  >
                    <div>
                      <label
                        htmlFor="link-email-input"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Email address
                      </label>
                      <input
                        id="link-email-input"
                        type="email"
                        value={linkEmail}
                        disabled={busyAuthAction !== null}
                        onChange={(e) => setLinkEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-1.5 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="link-password-input"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Password
                      </label>
                      <input
                        id="link-password-input"
                        type="password"
                        value={linkPassword}
                        disabled={busyAuthAction !== null}
                        onChange={(e) => setLinkPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full px-3 py-1.5 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busyAuthAction !== null}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-60"
                      >
                        {busyAuthAction === 'password' ? 'Linking...' : 'Link Email & Password'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {authError && (
              <p
                role="alert"
                className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {authError}
              </p>
            )}

            {authNotice && (
              <p
                role="status"
                className="text-xs text-[#1E3A5F] bg-[#F0F4F8] border border-[#C7D5E5] rounded-lg px-3 py-2"
              >
                {authNotice}
              </p>
            )}

            <p className="text-xs text-slate-500">
              Keep at least one sign-in method linked so you can always access your saved chats.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
