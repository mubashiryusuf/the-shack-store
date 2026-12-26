/** sessionStorage key holding the last OrderConfirmationDTO (see docs/CONTRACT.md). */
export const LAST_ORDER_KEY = "the-shack:last-order";

/** Major Pakistani cities for the checkout dropdown; "Other" reveals a text box. */
export const MAJOR_CITIES = [
  "Lahore",
  "Karachi",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Gujranwala",
  "Sialkot",
  "Peshawar",
  "Quetta",
  "Hyderabad",
  "Bahawalpur",
  "Sargodha",
  "Sukkur",
  "Abbottabad",
  "Gujrat",
  "Sahiwal",
  "Sheikhupura",
  "Rahim Yar Khan",
  "Mardan",
  "Okara",
  "Kasur",
  "Jhelum",
  "Mirpur (AJK)",
] as const;

export const OTHER_CITY = "Other";
