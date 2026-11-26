import React from 'react';
import { GROUPTOURS } from '../../../../utils/Queries';
import PackageGrid from './PackageGrid';

const Grouptours = () => (
  <PackageGrid query={GROUPTOURS} categoryLabel="Group Tour" />
);

export default Grouptours;
