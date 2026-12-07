import ReactMarkdown from 'react-markdown';

const components = { a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> };

export default function Md({ children, className = '' }) {
  if (!children) return null;
  return <div className={`text-[15px] leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[.85em] [&_li]:mb-1.5 [&_p:last-child]:mb-0 [&_p]:mb-3 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 ${className}`}>
    <ReactMarkdown components={components}>{children}</ReactMarkdown>
  </div>;
}