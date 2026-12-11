import { Logger } from '@nestjs/common';
import { readFileSync } from 'fs';
import { isAbsolute, join } from 'path';
import { publicAssetUrl } from '../notifications/templates/layout';

/**
 * The annual growth template everyone who asks for a one-on-one is sent, so
 * they arrive with something to say. The same Word file lives in two places: the
 * backend's assets (attached to the "request sent" email, so it arrives even
 * before the site has deployed) and the site's public folder (the link in
 * emails and on the request pages).
 */
export const PREP_GUIDE_FILENAME = 'Annual-Growth-Template.docx';
export const PREP_GUIDE_ASSET = 'assets/one-on-one/annual-growth-template.docx';
export const PREP_GUIDE_PUBLIC_PATH = 'resources/annual-growth-template.docx';

export const prepGuideUrl = (): string => publicAssetUrl(PREP_GUIDE_PUBLIC_PATH);

const logger = new Logger('OneOnOnePrepGuide');
let cached: Buffer | null | undefined;

/** The template, read once. Null if the file is missing: the email then goes out with the link alone. */
export function prepGuidePdf(path: string = PREP_GUIDE_ASSET): Buffer | null {
  if (cached !== undefined) return cached;
  try {
    cached = readFileSync(isAbsolute(path) ? path : join(process.cwd(), path));
  } catch (err) {
    logger.warn(`One-on-one preparation template not found at ${path}; sending the link only (${(err as Error).message})`);
    cached = null;
  }
  return cached;
}

/** For tests: forget the cached file. */
export function resetPrepGuideCache(): void {
  cached = undefined;
}
