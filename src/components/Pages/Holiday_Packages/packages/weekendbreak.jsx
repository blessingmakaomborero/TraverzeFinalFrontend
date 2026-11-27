import React from 'react';
import { WEEKENDBREAKS } from '../../../../utils/Queries';
import PackageGrid from './PackageGrid';

const Weekendbreaks = () => (
  <PackageGrid query={WEEKENDBREAKS} categoryLabel="Weekend Break" />
);

export default Weekendbreaks;
