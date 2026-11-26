import React from 'react';
import { useQuery, gql } from '@apollo/client';
export const INSURANCE_PACKAGES = gql`
  query GET_INSURANCE_PACKAGES {
    packages(
      filters: { categories: { Category: { contains: "Travel Insurance" } } }
      pagination: { limit: 24 }
      sort: ["cost:asc"]
    ) {
      data {
        id
        attributes {
          title
          description
          includes
          excludes
          cost
          duration
          Slug
          itinerary
        }
      }
    }
  }
`;

function money(n) {
  if (n == null || Number.isNaN(Number(n))) return 'Quote on request';
  return `from USD ${Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function lines(text) {
  if (!text) return [];
  return String(text)
    .replace(/\\n/g, '\n')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseCoverageArea(itinerary, description) {
  const blob = `${itinerary || ''}\n${description || ''}`.replace(/\\n/g, '\n');
  const m = blob.match(/coverage\s*area\s*[:\-–]\s*([^\n]+)/i);
  if (m) return m[1].trim();
  return '';
}

export function planSummaryText(plan) {
  if (!plan) return '';
  const price =
    plan.cost != null && !Number.isNaN(Number(plan.cost))
      ? `Indicative price from USD ${Number(plan.cost).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
      : 'Indicative price on request';
  const bits = [
    `Selected cover: ${plan.title}`,
    price,
    plan.coverageArea ? `Coverage area: ${plan.coverageArea}` : null,
    plan.duration ? `Duration: ${plan.duration}` : null,
    plan.description || null,
  ].filter(Boolean);
  return bits.join('\n');
}

/** CMS-driven insurance products for the Travel Insurance service page */
export default function InsuranceCmsPlans() {
  const { data, loading, error } = useQuery(INSURANCE_PACKAGES);
  const rows = data?.packages?.data || [];

  if (loading) {
    return (
      <div className="ss-copy">
        <h2 className="ss-copy__heading">Cover products</h2>
        <p>Loading cover plans…</p>
      </div>
    );
  }

  if (error || rows.length === 0) {
    return (
      <div className="ss-copy">
        <h2 className="ss-copy__heading">Cover products</h2>
        <p>
          Insurance products are managed in Strapi. Add packages in category{' '}
          <strong>Travel Insurance</strong> to show plans and prices here.
        </p>
      </div>
    );
  }

  return (
    <div className="ss-ins-cms" id="ss-ins-plans">
      <div className="ss-copy">
        <h2 className="ss-copy__heading">Cover products</h2>
        <p>
          Products and indicative prices below. Final premium is confirmed on your proposal.
          An enquiry is not a policy.
        </p>
      </div>
      <div className="ss-ins-cms__grid">
        {rows.map((node) => {
          const a = node.attributes || {};
          const coverLines = lines(a.includes).slice(0, 6);
          return (
            <article key={node.id} className="ss-ins-cms__card">
              <h3 className="ss-ins-cms__title">{a.title}</h3>
              <p className="ss-ins-cms__price">{money(a.cost)}</p>
              {a.duration ? <p className="ss-ins-cms__meta">Duration: {a.duration}</p> : null}
              {a.description ? <p className="ss-ins-cms__desc">{a.description}</p> : null}
              {coverLines.length > 0 && (
                <ul className="ss-ins-cms__list">
                  {coverLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              <a
                href="#ss-enquire"
                className="ss-btn ss-btn--primary ss-ins-cms__cta"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('ss-insurance-plan', {
                      detail: { slug: a.Slug || String(node.id) },
                    })
                  );
                }}
              >
                Propose this cover
              </a>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Options for the proposal form select — same CMS source */
export function useInsurancePlanOptions() {
  const { data, loading } = useQuery(INSURANCE_PACKAGES);
  const rows = data?.packages?.data || [];
  const options = rows.map((node) => {
    const a = node.attributes || {};
    const price =
      a.cost != null && !Number.isNaN(Number(a.cost))
        ? ` · from USD ${Number(a.cost).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
        : '';
    return {
      value: a.Slug || String(node.id),
      label: `${a.title}${price}`,
      id: node.id,
      title: a.title,
      cost: a.cost,
      duration: a.duration,
      description: a.description || '',
      includes: a.includes || '',
      itinerary: a.itinerary || '',
      coverageArea: parseCoverageArea(a.itinerary, a.description),
    };
  });
  return { options, loading };
}
