import katex from "katex";
import { Fragment } from "react";

// Workbook text marks inline math with $...$, where \$ is a literal dollar sign.
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$(?:\\.|[^$\\])+\$)/).map((part, i) =>
        part.length > 2 && part.startsWith("$") && part.endsWith("$") ? (
          <span
            key={i}
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(part.slice(1, -1), {
                throwOnError: false,
                strict: false,
              }),
            }}
          />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
