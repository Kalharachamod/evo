/** Countries a farmer can choose at registration (treatment advice follows that country's rules). */
export const COUNTRIES = [
  { name: 'Sri Lanka', flag: '🇱🇰' },
  { name: 'India', flag: '🇮🇳' },
  { name: 'Bangladesh', flag: '🇧🇩' },
  { name: 'Pakistan', flag: '🇵🇰' },
  { name: 'Nepal', flag: '🇳🇵' },
  { name: 'Maldives', flag: '🇲🇻' },
  { name: 'Thailand', flag: '🇹🇭' },
  { name: 'Vietnam', flag: '🇻🇳' },
  { name: 'Indonesia', flag: '🇮🇩' },
  { name: 'Malaysia', flag: '🇲🇾' },
  { name: 'Philippines', flag: '🇵🇭' },
  { name: 'China', flag: '🇨🇳' },
  { name: 'Japan', flag: '🇯🇵' },
  { name: 'Australia', flag: '🇦🇺' },
  { name: 'New Zealand', flag: '🇳🇿' },
  { name: 'Kenya', flag: '🇰🇪' },
  { name: 'Nigeria', flag: '🇳🇬' },
  { name: 'Ghana', flag: '🇬🇭' },
  { name: 'Ethiopia', flag: '🇪🇹' },
  { name: 'Tanzania', flag: '🇹🇿' },
  { name: 'Uganda', flag: '🇺🇬' },
  { name: 'South Africa', flag: '🇿🇦' },
  { name: 'Egypt', flag: '🇪🇬' },
  { name: 'United Arab Emirates', flag: '🇦🇪' },
  { name: 'United Kingdom', flag: '🇬🇧' },
  { name: 'Germany', flag: '🇩🇪' },
  { name: 'France', flag: '🇫🇷' },
  { name: 'Italy', flag: '🇮🇹' },
  { name: 'Spain', flag: '🇪🇸' },
  { name: 'United States', flag: '🇺🇸' },
  { name: 'Canada', flag: '🇨🇦' },
  { name: 'Mexico', flag: '🇲🇽' },
  { name: 'Brazil', flag: '🇧🇷' },
  { name: 'Argentina', flag: '🇦🇷' },
];

/** International dialling codes (for the phone-number login). */
export const DIAL: Record<string, string> = {
  'Sri Lanka': '94', India: '91', Bangladesh: '880', Pakistan: '92', Nepal: '977', Maldives: '960', Thailand: '66', Vietnam: '84',
  Indonesia: '62', Malaysia: '60', Philippines: '63', China: '86', Japan: '81', Australia: '61', 'New Zealand': '64', Kenya: '254',
  Nigeria: '234', Ghana: '233', Ethiopia: '251', Tanzania: '255', Uganda: '256', 'South Africa': '27', Egypt: '20', 'United Arab Emirates': '971',
  'United Kingdom': '44', Germany: '49', France: '33', Italy: '39', Spain: '34', 'United States': '1', Canada: '1', Mexico: '52',
  Brazil: '55', Argentina: '54',
};

/** The 25 districts of Sri Lanka. */
export const SL_DISTRICTS = [
  'Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna', 'Kalutara',
  'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala', 'Mullaitivu', 'Nuwara Eliya',
  'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya',
];
