const P: Record<string, React.ReactNode> = {
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  kit: <><rect x="3.5" y="4" width="17" height="16" rx="3" /><path d="M7.5 9h5M7.5 13h9M7.5 16.5h6" /></>,
  license: <><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5z" /><path d="M9.5 14l2 2 3.5-4" /></>,
  library: <><path d="M4 8h16l-1 11.5H5z" /><path d="M8.5 8a3.5 3.5 0 0 1 7 0" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  user: <><circle cx="12" cy="8.5" r="3.7" /><path d="M5 19.5c.8-3.4 3.500-5 7-5s6.200 1.600 7 5" /></>,
  card: <><rect x="3.5" y="6" width="17" height="12.500" rx="2.500" /><path d="M3.500 10h17M7 15h3.500" /></>,
  down: <path d="M6 9.5l6 6 6-6" />,
};
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>;
}
