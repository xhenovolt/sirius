"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clearanceCardPresets } from "@/lib/cardTemplateSchema";
import QrCards from "./QrCards";

const cardTabs = [
  { type: "permanent", label: "Clearance cards" },
  { type: "temporary", label: "Temporary clearance slips" },
];

function templatesForType(templates, type) {
  const matchingTemplates = templates
    .filter((item) => item.template.cardType === type)
    .sort((left, right) => {
      const byDate = new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
      return byDate || right.version - left.version;
    });
  if (matchingTemplates.length) return matchingTemplates;
  const preset = clearanceCardPresets.find((item) => item.template.cardType === type);
  return preset
    ? [{
      id: `builtin-${type}`,
      name: preset.name,
      version: 1,
      template: preset.template,
      createdAt: "1970-01-01T00:00:00.000Z",
    }]
    : [];
}

export default function CardProductionClient({ students, selection, filters, school, templates }) {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const [search, setSearch] = useState(filters.search);
  const activeType = filters.type;
  const [selectedIds, setSelectedIds] = useState(() => Object.fromEntries(
    cardTabs.map(({ type }) => [type, templatesForType(templates, type)[0]?.id || ""]),
  ));
  const availableTemplates = templatesForType(templates, activeType);
  const template = availableTemplates.find((item) => item.id === selectedIds[activeType])
    || availableTemplates[0];

  function selectTemplate(id) {
    setSelectedIds((current) => ({ ...current, [activeType]: id }));
  }

  // Any change other than the page itself goes back to the first page.
  function show(changes) {
    const next = { ...filters, page: 1, ...changes };
    const params = new URLSearchParams();
    if (next.type !== "permanent") params.set("type", next.type);
    if (next.className) params.set("class", next.className);
    if (next.stream) params.set("stream", next.stream);
    if (next.search) params.set("search", next.search);
    if (next.page > 1) params.set("page", String(next.page));
    const query = params.toString();
    startLoading(() => router.push(query ? `/cards?${query}` : "/cards"));
  }

  function clearFilters() {
    setSearch("");
    show({ className: "", stream: "", search: "" });
  }

  const filtered = Boolean(filters.className || filters.stream || filters.search);

  return (
    <section className="card-production" aria-busy={loading}>
      <div className="card-production-tabs" role="tablist" aria-label="Card type">
        {cardTabs.map(({ type, label }) => (
          <button
            key={type}
            id={`card-tab-${type}`}
            type="button"
            role="tab"
            aria-selected={activeType === type}
            aria-controls="card-production-panel"
            className={activeType === type ? "active" : ""}
            onClick={() => show({ type })}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        id="card-production-panel"
        role="tabpanel"
        aria-labelledby={`card-tab-${activeType}`}
        className="card-production-panel"
      >
        {availableTemplates.length === 0 ? (
          <div className="empty-state">
            <strong>No {activeType === "temporary" ? "temporary slip" : "clearance card"} template has been saved.</strong>
            <p>Create a matching template in the separate designer before issuing cards.</p>
            <a className="button button-primary" href="/cards/designer">Open card designer</a>
          </div>
        ) : (
          <>
            {availableTemplates.length > 1 && (
              <label className="card-production-template">
                Saved card template
                <select value={template.id} onChange={(event) => selectTemplate(event.target.value)}>
                  {availableTemplates.map((item) => (
                    <option key={item.id} value={item.id}>{item.name} · v{item.version}</option>
                  ))}
                </select>
              </label>
            )}
            <form className="card-production-filters" onSubmit={(event) => { event.preventDefault(); show({ search: search.trim() }); }}>
              <label>Class
                <select value={filters.className} onChange={(event) => show({ className: event.target.value, stream: "" })} disabled={loading}>
                  <option value="">All classes</option>
                  {selection.classes.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label>Stream
                <select value={filters.stream} onChange={(event) => show({ stream: event.target.value })} disabled={loading}>
                  <option value="">All streams</option>
                  {selection.streams.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label>Name or account number
                <input type="search" value={search} maxLength={200} onChange={(event) => setSearch(event.target.value)} />
              </label>
              <button className="button button-light" type="submit" disabled={loading}>Search</button>
              {filtered && <button className="button button-light" type="button" onClick={clearFilters} disabled={loading}>Clear filters</button>}
            </form>
            {selection.pageCount > 1 && (
              <nav className="card-production-pages" aria-label="Card pages">
                <span role="status">
                  {loading ? "Loading cards..." : `Students ${selection.from}–${selection.to} of ${selection.total}. Print or export each page separately, or filter by class.`}
                </span>
                <div>
                  <button className="button button-light" type="button" onClick={() => show({ page: selection.page - 1 })} disabled={loading || selection.page <= 1}>Previous</button>
                  <span>Page {selection.page} of {selection.pageCount}</span>
                  <button className="button button-light" type="button" onClick={() => show({ page: selection.page + 1 })} disabled={loading || selection.page >= selection.pageCount}>Next</button>
                </div>
              </nav>
            )}
            {selection.total === 0 ? (
              <div className="empty-state">
                <strong>{filtered ? "No students match these filters." : "No students match this card type."}</strong>
                <p>Temporary slips are for students currently allowed by a permission or threshold. Clearance cards are for students marked CLEARED.</p>
              </div>
            ) : students.length > 0 && <QrCards
              key={template.id}
              students={students}
              school={school}
              templates={availableTemplates}
              canManage={false}
              selectedTemplateId={template.id}
              productionOnly
            />}
          </>
        )}
      </div>
    </section>
  );
}
