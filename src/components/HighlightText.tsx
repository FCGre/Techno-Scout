interface HighlightTextProps {
  text: string;
  query?: string;
}

export function HighlightText({ text, query }: HighlightTextProps) {
  const trimmed = query?.trim();
  if (!trimmed || trimmed.length < 2) {
    return <>{text}</>;
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const parts: Array<{ value: string; match: boolean }> = [];
  let cursor = 0;

  while (cursor < text.length) {
    const idx = lowerText.indexOf(lowerQuery, cursor);
    if (idx === -1) {
      parts.push({ value: text.slice(cursor), match: false });
      break;
    }
    if (idx > cursor) {
      parts.push({ value: text.slice(cursor, idx), match: false });
    }
    parts.push({ value: text.slice(idx, idx + trimmed.length), match: true });
    cursor = idx + trimmed.length;
  }

  return (
    <>
      {parts.map((part, i) =>
        part.match ? (
          <mark
            key={i}
            className="rounded-[3px] bg-[#005FB8]/16 dark:bg-[#60CDFF]/22 px-0.5 text-[#004A94] dark:text-[#AEE5FF]"
          >
            {part.value}
          </mark>
        ) : (
          <span key={i}>{part.value}</span>
        )
      )}
    </>
  );
}
