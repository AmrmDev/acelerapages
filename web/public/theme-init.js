// Apply the saved theme before paint to avoid a flash.
// External file (not inline) so the Content-Security-Policy can keep
// script-src 'self' without 'unsafe-inline' or a hash (issue #32).
try {
  if (localStorage.getItem('pages.theme') === 'light') document.documentElement.classList.remove('dark');
} catch {}
