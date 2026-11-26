import { gql } from '@apollo/client';

// Generic contact enquiry (kept for other forms that may use it)
const CREATEENQUIRY = gql`
  mutation CreateEnquiry($name: String, $surname: String, $phone_number: String, $message: String, $email: String) {
    createEnquiry(
      data: {
        name: $name
        surname: $surname
        phone_number: $phone_number
        message: $message
        email: $email
      }
    ) {
      data {
        attributes {
          name
          surname
          phone_number
          message
        }
      }
    }
  }
`;

// Flight-specific enquiry mutation
const CREATEFLIGHTENQUIRY = gql`
  mutation CreateEnquiriesAboutFlight(
    $FirstName: String
    $LastName: String
    $Email: String
    $PhoneNumber: Long
    $Message: String
    $Children: Int
    $Adults: Int
    $TripType: String
    $FlightClass: String
    $SecondFilghtClass: String
    $DepartureAirport: String
    $ArrivalAirport: String
    $SecondDepartureAirport: String
    $SecondArrivalAirport: String
    $DepartureDate: Date
    $ReturnDate: Date
    $SecondDepartureDate: Date
    $OtherCitiies: String
    $Terms_Conditions: Boolean
  ) {
    createEnquiriesAboutFlight(
      data: {
        FirstName: $FirstName
        LastName: $LastName
        Email: $Email
        PhoneNumber: $PhoneNumber
        Message: $Message
        Children: $Children
        Adults: $Adults
        TripType: $TripType
        FlightClass: $FlightClass
        SecondFilghtClass: $SecondFilghtClass
        DepartureAirport: $DepartureAirport
        ArrivalAirport: $ArrivalAirport
        SecondDepartureAirport: $SecondDepartureAirport
        SecondArrivalAirport: $SecondArrivalAirport
        DepartureDate: $DepartureDate
        ReturnDate: $ReturnDate
        SecondDepartureDate: $SecondDepartureDate
        OtherCitiies: $OtherCitiies
        Terms_Conditions: $Terms_Conditions
      }
    ) {
      data {
        id
        attributes {
          FirstName
          LastName
          Email
          TripType
        }
      }
    }
  }
`;

export { CREATEENQUIRY, CREATEFLIGHTENQUIRY };
