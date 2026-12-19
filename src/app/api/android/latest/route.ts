import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  try {
    const versionCode = process.env.ANDROID_LATEST_VERSION_CODE
      ? parseInt(process.env.ANDROID_LATEST_VERSION_CODE, 10)
      : 1;

    const release = {
      versionCode: isNaN(versionCode) ? 1 : versionCode,
      versionName: process.env.ANDROID_LATEST_VERSION_NAME || '1.0.0',
      apkUrl: process.env.ANDROID_LATEST_APK_URL || '',
      sha256: process.env.ANDROID_LATEST_SHA256 || '',
      releaseNotes:
        process.env.ANDROID_LATEST_RELEASE_NOTES ||
        "Version initiale d'ETORF Android",
      publishedAt: new Date().toISOString(),
      minimumSupportedVersionCode: 1,
    };

    return apiSuccess({
      release,
      platform: 'android',
      minSdk: 22,
      targetSdk: 34,
    });
  } catch (error: any) {
    console.error('Erreur API Android Latest:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
