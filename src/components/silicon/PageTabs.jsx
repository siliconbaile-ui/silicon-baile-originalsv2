import { Link } from '@tanstack/react-router';
export default function PageTabs({ items, active, label, className = '', search }) {
  return <nav className={`sb-tabs ${className}`} aria-label={label}>{items.map(([title, to]) => (
    <Link key={to} to={to} search={search} activeOptions={{ exact: true }} activeProps={{ 'aria-current': title === active ? 'page' : undefined }} inactiveProps={{ 'aria-current': title === active ? 'page' : undefined }}>{title}</Link>
  ))}</nav>;
}