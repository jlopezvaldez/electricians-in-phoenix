/**
 * "Add your company" submissions, stored by Netlify Forms.
 *
 * Runs in the browser, so keep this file free of imports from ./listings.js.
 *
 * Netlify finds forms by scanning static HTML at deploy time, and /submit is
 * server-rendered, so public/__forms.html holds a static copy of the form.
 * Posting to that file (not to /submit) also keeps the request away from the
 * SSR function, which answers every other path. If you add or rename a field,
 * change it in public/__forms.html too or Netlify will drop it.
 */
export const FORM_NAME = 'submit-listing';
export const FORM_ENDPOINT = '/__forms.html';

/**
 * Send one submission. Resolves to the submitted fields, or undefined if it
 * didn't go through. `botField` is the honeypot and is empty for real people.
 */
export async function createElectricians({
    companyName, href, phone, address, city, zip, userEmail, botField = '',
}) {
    if (import.meta.env.DEV) {
        console.warn('[submit] Netlify Forms only exists on the deployed site; nothing was sent.');
        return undefined;
    }

    const fields = { companyName, website: href, phone, address, city, zip, userEmail };
    try {
        const res = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                'form-name': FORM_NAME,
                'bot-field': botField,
                ...fields,
            }).toString(),
        });
        if (!res.ok) throw new Error(`Netlify Forms answered ${res.status}`);
        // Netlify strips this attribute from forms it has registered. If it's
        // still there we only got the static file back and nothing was saved.
        if ((await res.text()).includes('netlify-honeypot=')) {
            throw new Error('Form detection is not enabled for this Netlify site');
        }
        return fields;
    } catch (e) {
        console.error('[submit] failed:', e);
        return undefined;
    }
}
