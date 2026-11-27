import React from 'react';
import { HOLIDAY_PACKAGES_CARDS } from '../../../../utils/Queries';
import PackageGrid from './PackageGrid';

const Holidaypackage = () => (
  <PackageGrid query={HOLIDAY_PACKAGES_CARDS} categoryLabel="Holiday Package" />
);

export default Holidaypackage;
