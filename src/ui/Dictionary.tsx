import { Lock, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { Term } from "../../shared/types.ts";
import { normalize } from "../round.ts";
import { MathText } from "./MathText.tsx";

interface Props {
  terms: Term[];
  topics: string[];
  unlocked: readonly Term[]; // playable now; the rest show a lock
}

export function Dictionary({ terms, topics, unlocked }: Props) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("French");
  const playable = new Set(unlocked.map((t) => t.id));
  const search = normalize(useDeferredValue(query));
  const languages = [...new Set(terms.flatMap((t) => Object.keys(t.translations)))].sort();
  const shown = terms.filter(
    (t) =>
      (!topic || t.topic === topic) &&
      (!search ||
        normalize(t.word).includes(search) ||
        Object.values(t.translations).some((x) => x.word && normalize(x.word).includes(search))),
  );

  return (
    <section className="dictionary">
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search terms"
            aria-label="Search terms"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Translation language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {languages.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <p className="count">
        {shown.length} {shown.length === 1 ? "term" : "terms"}
      </p>
      <ul className="entries">
        {shown.map((term) => {
          const translation = term.translations[language];
          return (
            <li key={term.id}>
              <details>
                <summary>
                  {term.thumbnail ? (
                    <img className="thumb" src={term.thumbnail} alt="" loading="lazy" />
                  ) : (
                    <span className="thumb blank" />
                  )}
                  <strong>{term.word}</strong>
                  <span className="tag">{term.topic}</span>
                  <span className={playable.has(term.id) ? "tag" : "tag locked"}>
                    {!playable.has(term.id) && <Lock size={12} />} Difficulty {term.level}
                  </span>
                </summary>
                <div className="entry">
                  {term.image && (
                    <img src={term.image} alt={`Illustration of ${term.word}`} loading="lazy" />
                  )}
                  <div>
                    <p>
                      <MathText text={term.definition} />
                    </p>
                    {term.example && (
                      <p className="example">
                        <em>Example:</em> <MathText text={term.example} />
                      </p>
                    )}
                    {translation ? (
                      <p
                        className="translation"
                        lang={language === "Chinese (Simplified)" ? "zh" : undefined}
                      >
                        <em>{language}:</em>{" "}
                        {translation.word && <strong>{translation.word} — </strong>}
                        {translation.definition}
                      </p>
                    ) : (
                      <p className="muted">No {language} translation yet.</p>
                    )}
                    {term.courses.length > 0 && (
                      <p className="muted">Used in {term.courses.join(", ")}</p>
                    )}
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
