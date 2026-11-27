import React from 'react';
import { useQuery } from '@apollo/client';
import { PropagateLoader } from 'react-spinners';
import Card from '../../../card/Card';
import { BACKEND_URL } from '../../../../customHooks/helper';
import styles from '../Holiday_packages.module.scss';

/**
 * Shared package card grid with safe empty/error/image handling.
 */
export default function PackageGrid({ query, categoryLabel }) {
  const { loading, data, error } = useQuery(query);
  const packages = data?.packages?.data || [];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0', background: '#FAF7F2' }}>
        <PropagateLoader color="#C9A84C" size={16} />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 24px', background: '#FAF7F2', color: '#0A1628' }}>
        <p>Unable to load {categoryLabel || 'packages'} right now.</p>
      </div>
    );
  }

  if (!packages.length) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 24px', background: '#FAF7F2', color: '#0A1628' }}>
        <p>No {categoryLabel || 'packages'} published yet. Browse All Packages or enquire for a custom trip.</p>
      </div>
    );
  }

  return (
    <div style={{ background: '#FAF7F2', minHeight: '40vh' }}>
      <div className={styles.cards}>
        {packages.map((Package) => {
          const a = Package.attributes || {};
          const img = a.preview_image?.data?.attributes?.url
            ? `${BACKEND_URL}${a.preview_image.data.attributes.url}`
            : '/images/popular/pop1.jpg';
          return (
            <Card
              key={Package.id}
              secondClass={styles.card}
              info={{
                title: a.title || 'Package',
                Category: categoryLabel || 'Package',
                imageSource: img,
                City: a.location?.data?.attributes?.City || 'Africa',
                neighbourhood: a.Neighbourhood || '',
                street: a.Street || '',
                PeopleSharing: a.PeopleSharing || '',
                meals: a.meals || '',
                flights: a.flights || '',
                duration: a.duration || '',
                cost: `${a.cost ?? ''}`,
                id: `${Package.id}`,
                slug: a.Slug || '',
              }}
              showInfo={{ cost: true, rent: false }}
            />
          );
        })}
      </div>
    </div>
  );
}
