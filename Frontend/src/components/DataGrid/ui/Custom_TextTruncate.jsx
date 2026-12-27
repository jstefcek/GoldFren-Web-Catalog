import { useState } from "react";

export function TextTruncate({ text, t, maxRows = 3, lineHeight = 1.5, className = "" }) {
  if (!text) return <span className={className}>—</span>;
  if (text.length <= maxRows * 40 && text.split("\n").length <= maxRows) {
    return <div className={`${className} whitespace-pre-line mt-2`}>{text}</div>;
  }
  return <ExpandableText text={text} t={t} className={className} maxHeight={maxRows * lineHeight + "rem"} />;
}

function ExpandableText({ text, t, className, maxHeight }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={className}>
      <div
        className={expanded ? "" : "overflow-hidden"}
        style={{ maxHeight: expanded ? "none" : maxHeight }}
      >
        <div className="whitespace-pre-line mt-2">
          {text}
        </div>
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="text-red-600 hover:text-red-700 text-sm font-medium px-2 py-0.5 transition-colors cursor-pointer"
      >
        {expanded ? t("datagrid.show_less") : t("datagrid.show_more")}
      </button>
    </div>
  );
}
