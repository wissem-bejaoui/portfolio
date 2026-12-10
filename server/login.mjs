/* Public sign-in shell: no professional data, tokens or account details. */
const messages={
 "AUTH-01": "Your sign-in session is missing or expired. Start again in the same browser tab.",
 "AUTH-02": "Google sign-in was cancelled or denied.",
 "AUTH-03": "The sign-in request could not be verified. Start again.",
 "AUTH-04": "Google rejected the OAuth client credentials. Check the client ID and client secret.",
 "AUTH-05": "Google rejected the authorization code. Start again and check the registered redirect URI.",
 "AUTH-06": "The Google token exchange is unavailable. Try again.",
 "AUTH-07": "The Google identity could not be verified.",
 "AUTH-08": "This Google account is not authorized. Select the approved account.",
 "AUTH-09": "The Google signing keys are unavailable. Try again.",
 "AUTH-10": "The secure session could not be created. Try again.",
 "AUTH-11": "Google returned an unexpected redirect. The connection was blocked for security."
};
export const errorCode=value=>Object.hasOwn(messages,value)?value:'AUTH-10';
export function loginPage(error=false){
 const code=error?errorCode(error):null;
 return '<!doctype html><html lang="en" data-page="admin"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Portfolio Manager · Sign in</title><script src="/core/theme.js"></script><link rel="stylesheet" href="/styles/theme.css"><link rel="stylesheet" href="/styles/base.css"><link rel="stylesheet" href="/styles/admin.css"></head><body class="manager-login"><main class="manager-login-card"><span class="manager-mark" aria-hidden="true">WB</span><h1>Portfolio Manager</h1><p>Manage your portfolio and CV in one place.</p>'+(code?'<p class="manager-login-error" role="alert">'+messages[code]+' <strong>['+code+']</strong></p>':'')+'<form method="post" action="/auth/start"><button type="submit" class="manager-google"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.8 6-15.4z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.2a12.4 12.4 0 0 1-18.4-6.5H5.5v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.4 27.4a12 12 0 0 1 0-6.8v-5.3H5.5a20 20 0 0 0 0 17.4z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3l5.8-5.7A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.5 15.3l6.9 5.3A12 12 0 0 1 24 12z"/></svg>Continue with Google</button></form><small>Private workspace</small></main></body></html>';
}
