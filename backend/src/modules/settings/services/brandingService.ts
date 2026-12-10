/**
 * 平台品牌：系统标题、副标题、Logo。
 * 文本存在 settings 表，Logo 文件存在上传目录，登录页通过公开接口读取。
 */
import fs from 'fs';
import path from 'path';
import { settingsRepository } from '../../../repositories';

const TITLE_KEY = 'brand_title';
const SUBTITLE_KEY = 'brand_subtitle';
const LOGO_KEY = 'brand_logo';
const LOGO_VERSION_KEY = 'brand_logo_version';
const DEFAULT_TITLE = 'AIOps Agent Platform';
const MAX_LEN = 40;

function brandingDir(): string {
  const base = process.env.UPLOAD_DIR || path.join(process.cwd(), 'data', 'uploads');
  return path.resolve(base, 'branding');
}

function storedLogoName(): string {
  return (settingsRepository.getValue(LOGO_KEY) || '').trim();
}

export const brandingService = {
  get() {
    const title = (settingsRepository.getValue(TITLE_KEY) || '').trim();
    const subtitle = (settingsRepository.getValue(SUBTITLE_KEY) || '').trim();
    const logoName = storedLogoName();
    const file = logoName ? path.join(brandingDir(), path.basename(logoName)) : '';
    const hasLogo = Boolean(logoName && file && fs.existsSync(file));
    return {
      title: title || DEFAULT_TITLE,
      subtitle,
      hasLogo,
      logoVersion: hasLogo ? (settingsRepository.getValue(LOGO_VERSION_KEY) || '1') : null,
    };
  },

  updateText(title: unknown, subtitle: unknown): { success: true } | { success: false; error: string } {
    const nextTitle = String(title ?? '').trim();
    const nextSubtitle = String(subtitle ?? '').trim();
    if (nextTitle.length > MAX_LEN || nextSubtitle.length > MAX_LEN) {
      return { success: false, error: '标题和副标题不能超过 40 个字符' };
    }
    settingsRepository.upsert(TITLE_KEY, nextTitle);
    settingsRepository.upsert(SUBTITLE_KEY, nextSubtitle);
    return { success: true };
  },

  logoPath(): string | null {
    const logoName = storedLogoName();
    if (!logoName) return null;
    const file = path.join(brandingDir(), path.basename(logoName));
    return fs.existsSync(file) ? file : null;
  },

  saveLogo(buffer: Buffer, ext: string): void {
    const dir = brandingDir();
    fs.mkdirSync(dir, { recursive: true });
    for (const name of fs.readdirSync(dir)) {
      if (name.startsWith('logo.')) fs.unlinkSync(path.join(dir, name));
    }
    const filename = `logo${ext}`;
    fs.writeFileSync(path.join(dir, filename), buffer);
    settingsRepository.upsert(LOGO_KEY, filename);
    settingsRepository.upsert(LOGO_VERSION_KEY, String(Date.now()));
  },

  clearLogo(): void {
    const dir = brandingDir();
    if (fs.existsSync(dir)) {
      for (const name of fs.readdirSync(dir)) {
        if (name.startsWith('logo.')) fs.unlinkSync(path.join(dir, name));
      }
    }
    settingsRepository.upsert(LOGO_KEY, '');
    settingsRepository.upsert(LOGO_VERSION_KEY, '');
  },
};
