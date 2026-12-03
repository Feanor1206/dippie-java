try {
  const dark = window.localStorage.getItem('dippie:theme') === 'dark';
  document.documentElement.classList.toggle('dark', dark);
} catch {}
