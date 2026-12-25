import { useState, type FormEvent } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

export function ProfilePage() {
  const { user, token, updatePassword, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [nameMsg, setNameMsg] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    setNameMsg('');
    setNameErr('');
    setSavingName(true);
    try {
      await apiFetch('/api/me', token!, {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim() }),
      });
      await refreshProfile();
      setNameMsg('Name updated.');
    } catch (err) {
      setNameErr(err instanceof Error ? err.message : 'Failed to update name');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPassword.length < 8) {
      setPwErr('Password must be at least 8 characters.');
      return;
    }
    setSavingPw(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setPwMsg('Password updated.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold text-[#16213A]">Profile</h1>
      <p className="mt-1 text-sm text-[#5A6478]">Manage your account details.</p>

      <form
        onSubmit={handleSaveName}
        className="mt-6 space-y-4 rounded-[4px] border border-[#D9DEE8] bg-white p-5"
      >
        <div>
          <label htmlFor="profile-email" className="block text-sm font-medium text-[#16213A]">
            Email
          </label>
          <input
            id="profile-email"
            type="email"
            readOnly
            value={user?.email ?? ''}
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-[#F7F9FC] px-3 text-sm text-[#5A6478]"
          />
        </div>
        <div>
          <label htmlFor="profile-name" className="block text-sm font-medium text-[#16213A]">
            Name
          </label>
          <input
            id="profile-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        {nameErr && <p className="text-sm text-[#B3261E]">{nameErr}</p>}
        {nameMsg && <p className="text-sm text-[#2F6690]">{nameMsg}</p>}
        <button
          type="submit"
          disabled={savingName}
          className="min-h-[44px] rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {savingName ? 'Saving...' : 'Save name'}
        </button>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="mt-6 space-y-4 rounded-[4px] border border-[#D9DEE8] bg-white p-5"
      >
        <h2 className="text-base font-semibold text-[#16213A]">Change password</h2>
        <div>
          <label htmlFor="profile-new-pw" className="block text-sm font-medium text-[#16213A]">
            New password (min 8 characters)
          </label>
          <input
            id="profile-new-pw"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          />
        </div>
        {pwErr && <p className="text-sm text-[#B3261E]">{pwErr}</p>}
        {pwMsg && <p className="text-sm text-[#2F6690]">{pwMsg}</p>}
        <button
          type="submit"
          disabled={savingPw}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-4 text-sm font-medium text-[#16213A] hover:bg-[#F7F9FC] disabled:opacity-60"
        >
          {savingPw ? 'Updating...' : 'Change password'}
        </button>
      </form>
    </div>
  );
}
