import React from 'react';
import { ALL_PACKAGES } from '../../../../utils/Queries';
import PackageGrid from './PackageGrid';

const Allpackages = () => (
  <PackageGrid query={ALL_PACKAGES} categoryLabel="All Packages" />
);

export default Allpackages;
