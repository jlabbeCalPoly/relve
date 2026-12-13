// Injected into the job page by the popup (browser.scripting.executeScript).
// WXT bundles this and everything it imports into one file, /scrape.js, and the
// value returned here becomes the injection's `result` in the popup.
import { scrapeDocument } from '@/utils/scrape';

export default defineUnlistedScript(() => scrapeDocument(document, location.href));
