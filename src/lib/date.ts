const fmt = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtDate = (d: Date) => fmt.format(d);
