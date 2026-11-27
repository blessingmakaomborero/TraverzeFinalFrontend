import React from 'react';
import { LONGTERMS } from '../../../../utils/Queries';
import PackageGrid from './PackageGrid';

const Longterm = () => (
  <PackageGrid query={LONGTERMS} categoryLabel="Long Term Slow Travel" />
);

export default Longterm;
