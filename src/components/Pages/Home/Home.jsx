import React from 'react';
import Navbar from '../../navbar/Navbar copy';
import { navlinks } from '../../../data/travigodata';
import Section1 from './Sections/Section1';
import Section2 from './Sections/Section2';
import Section3 from './Sections/Section3';
import Section4 from './Sections/Section4';
import Allservices from '../../services/Allservices';
import { FAQ } from './FAQ/FAQ';
import Gallery from './gallery/gallerys';
import Footer from './Sections/Footer';
import Year from './Sections/year';
import TrustStrip from './TrustStrip';

const Home = () => (
  <main>
    <Navbar navlinks={navlinks} />
    <Section1 />
    <TrustStrip />
    <Allservices />
    <Section2 />
    <Section3 />
    <Section4 />
    <FAQ />
    <Gallery />
    <Footer />
    <Year />
  </main>
);

export default Home;
