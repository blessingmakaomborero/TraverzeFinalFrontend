import "./App.scss";
import { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { ApolloClient, InMemoryCache, ApolloProvider } from "@apollo/client";
import Navbar from "./components/navbar/Navbar copy";
import Home from "./components/Pages/Home/Home";
import Flights_booking from "./components/Pages/Flights_estimates/Flights_estimates";
import About from "./components/Pages/About/About";
import { BACKEND_URL } from "./customHooks/helper";
import Travel_updates from "./components/Pages/Travel-Updates/Travel_updates";
import Holiday_Packages from "./components/Pages/Holiday_Packages/Holiday_packages";
import Hotel from "./components/Pages/Holiday_Packages/hotel/Hotel";
import { navlinks } from "./data/travigodata";
import BlogSingle from "./components/Pages/Travel-Updates/Blog/blog-single-page/BlogSingle";
import SingleService from "./components/services/Singleservice";
import Contact from "./components/Pages/contact/Contact";
import TravelChat from "./components/Pages/Home/support_chat/TravelChat/TravelChat";
import SupportAdmin from "./components/Pages/Home/support_chat/SupportAdmin";
import SinglePage from "./components/Pages/Travel-Updates/Blog/singlePage/SinglePage";
import Account from "./components/Pages/Account/Account";
import Dashboard from "./components/Pages/Dashboard/Dashboard";
import BookingConfirmed from "./components/Pages/Booking/BookingConfirmed";
import AgentDesk from "./components/Pages/Agent/AgentDesk";
import MyTrips from "./components/Pages/Trips/MyTrips";
import { AuthProvider } from "./context/AuthContext";

const client = new ApolloClient({
  uri: `${BACKEND_URL}/graphql`,
  cache: new InMemoryCache(),
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  const { pathname } = useLocation();
  const hideCustomerChat = pathname.startsWith('/agent');
  return (
    <ApolloProvider client={client}>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route
            path="*"
            element={
              <main>
                <Navbar navlinks={navlinks} />
                <h1 style={{ marginTop: "3rem", color: "rgb(26, 55, 58)" }}>
                  404 NOT FOUND
                </h1>
              </main>
            }
          />
          <Route path="/"                  element={<Home />} />
          <Route path="flights"            element={<Flights_booking />} />
          <Route path="Holiday_Packages"   element={<Holiday_Packages />} />
          <Route path="Travel_updates"     element={<Travel_updates />} />
          <Route path="about"              element={<About />} />
          <Route path="About"              element={<About />} />
          <Route path="enquiry"            element={<Contact />} />
          <Route path="/hotels/:slug"        element={<Hotel />} />
          <Route path="/singlepage/:slug"    element={<SinglePage />} />
          <Route path="/blogsingle/:slug"    element={<BlogSingle />} />
          <Route path="/servicesingle/:slug" element={<SingleService />} />
          <Route path="/account"           element={<Account />} />
          <Route path="/dashboard"         element={<Dashboard />} />
          <Route path="/trips"             element={<MyTrips />} />
          <Route path="/booking/confirmed/:ref" element={<BookingConfirmed />} />

          <Route path="/agent"             element={<SupportAdmin />} />
          <Route path="/agent/desk"        element={<AgentDesk />} />
        </Routes>

        {!hideCustomerChat && <TravelChat />}
      </AuthProvider>
    </ApolloProvider>
  );
}

export default App;
