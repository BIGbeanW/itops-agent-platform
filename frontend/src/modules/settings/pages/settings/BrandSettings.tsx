import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { brandLogoSrc, useBrand } from '../../../../contexts/BrandContext';

export default function BrandSettings() {
  const brand = useBrand();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const [title, setTitle] = useState(brand.title);
  const [subtitle, setSubtitle] = useState(brand.subtitle);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(brand.title);
    setSubtitle(brand.subtitle);
  }, [brand.title, brand.subtitle, brand.logoVersion]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['branding'] });

  const save = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (file) {
        const form = new FormData();
        form.append('logo', file);
        await api.post('/settings/branding/logo', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setFile(null);
      }
      await api.put('/settings/branding', { title: title.trim(), subtitle: subtitle.trim() });
      await refresh();
      setMessage('已保存');
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const resetLogo = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.delete('/settings/branding/logo');
      setFile(null);
      await refresh();
      setMessage('已恢复默认 Logo');
    } catch (err) {
      setError(err instanceof Error ? err.message : '恢复失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h3 className="text-lg font-semibold text-text-primary mb-1">系统信息</h3>
        <p className="text-sm text-text-secondary">修改左上角 Logo、系统标题和副标题。登录页使用同一套设置。</p>
      </div>

      <div className="flex items-center gap-4">
        <img
          src={preview || brandLogoSrc(brand)}
          alt="Logo"
          className="w-16 h-16 rounded-xl object-contain bg-background border border-border"
        />
        {isAdmin && (
          <div className="space-y-2">
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <div>
              <button
                type="button"
                onClick={resetLogo}
                disabled={saving || !brand.hasLogo}
                className="text-sm text-text-secondary hover:text-text-primary disabled:opacity-40"
              >
                恢复默认 Logo
              </button>
            </div>
          </div>
        )}
      </div>

      <label className="block space-y-1">
        <span className="text-sm text-text-secondary">系统标题</span>
        <input
          value={title}
          disabled={!isAdmin}
          maxLength={40}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="AIOps Agent Platform"
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-text-primary"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm text-text-secondary">副标题</span>
        <input
          value={subtitle}
          disabled={!isAdmin}
          maxLength={40}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="留空则使用默认副标题"
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-text-primary"
        />
      </label>

      {!isAdmin && <p className="text-sm text-text-secondary">只有管理员可以修改。</p>}
      {error && <p className="text-sm text-red-500">{error}</p>}
      {message && <p className="text-sm text-green-600">{message}</p>}

      {isAdmin && (
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-primary text-white text-sm disabled:opacity-50"
        >
          {saving ? '保存中...' : '保存'}
        </button>
      )}
    </div>
  );
}
